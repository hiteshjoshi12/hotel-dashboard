import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Order } from "@/models/Order";
import { MenuItem } from "@/models/MenuItem";
import { getSession } from "@/lib/auth";
import { requireRole } from "@/lib/api-auth";

async function generateOrderNumber(): Promise<string> {
  const count = await Order.countDocuments();
  const candidate = 1001 + count;
  for (let i = 0; i < 10; i++) {
    const code = `ORD-${candidate + i}`;
    const exists = await Order.exists({ orderNumber: code });
    if (!exists) return code;
  }
  return `ORD-${Date.now().toString().slice(-6)}`;
}

export async function GET(request: Request) {
  const auth = await requireRole(["admin", "staff"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const tableParam = searchParams.get("tableNumber");
    const activeOnly = searchParams.get("activeOnly") === "true";

    const filter: Record<string, unknown> = {};
    if (activeOnly) {
      filter.status = { $in: ["pending", "preparing", "ready", "served"] };
    } else if (statusParam && statusParam !== "all") {
      filter.status = statusParam;
    }

    if (tableParam) {
      const tbl = Number(tableParam);
      if (Number.isInteger(tbl)) filter.tableNumber = tbl;
    }

    const orders = await Order.find(filter)
      .sort(activeOnly ? { createdAt: 1 } : { createdAt: -1 })
      .lean();

    return NextResponse.json({ orders });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json(
      { error: "Failed to load orders" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const session = await getSession();
    const isAdmin = session?.role === "admin";

    const source =
      body.source === "admin" && isAdmin ? "admin" : "customer_qr";

    const tableNumber = Number(body.tableNumber);
    if (!Number.isInteger(tableNumber) || tableNumber < 1) {
      return NextResponse.json(
        { error: "Please select a valid table number." },
        { status: 400 }
      );
    }

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return NextResponse.json(
        { error: "Please select at least one menu item." },
        { status: 400 }
      );
    }

    const menuIds = rawItems.map((i: { menuItemId: string }) => i.menuItemId);
    const dbItems = await MenuItem.find({ _id: { $in: menuIds } }).lean();
    const menuMap = new Map(dbItems.map((m) => [m._id.toString(), m]));

    const normalizedItems: Array<{
      menuItemId: (typeof dbItems)[0]["_id"];
      name: string;
      price: number;
      quantity: number;
      dietary: "veg" | "non-veg" | "vegan";
    }> = [];

    for (const entry of rawItems) {
      const dbItem = menuMap.get(String(entry.menuItemId));
      const qty = Math.max(1, Math.floor(Number(entry.quantity || 1)));
      if (!dbItem) continue;
      if (!isAdmin && !dbItem.available) {
        return NextResponse.json(
          { error: `${dbItem.name} is currently unavailable.` },
          { status: 400 }
        );
      }
      normalizedItems.push({
        menuItemId: dbItem._id,
        name: dbItem.name,
        price: dbItem.price,
        quantity: qty,
        dietary: dbItem.dietary,
      });
    }

    if (normalizedItems.length === 0) {
      return NextResponse.json(
        { error: "No valid menu items found in your order." },
        { status: 400 }
      );
    }

    // Admin can append items to an existing active order
    if (isAdmin && body.appendOrderId) {
      const existingOrder = await Order.findById(body.appendOrderId);
      if (!existingOrder) {
        return NextResponse.json(
          { error: "Target order not found." },
          { status: 404 }
        );
      }

      for (const newItem of normalizedItems) {
        const existingIdx = existingOrder.items.findIndex(
          (i) => i.menuItemId.toString() === newItem.menuItemId.toString()
        );
        if (existingIdx >= 0) {
          existingOrder.items[existingIdx].quantity += newItem.quantity;
        } else {
          existingOrder.items.push(newItem);
        }
      }

      const subtotal = existingOrder.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );
      const discountAmount =
        existingOrder.discountStatus === "approved"
          ? Math.round((subtotal * existingOrder.discountPercent) / 100)
          : 0;

      existingOrder.subtotal = subtotal;
      existingOrder.discountAmount = discountAmount;
      existingOrder.finalTotal = Math.max(0, subtotal - discountAmount);
      if (typeof body.notes === "string" && body.notes.trim()) {
        existingOrder.notes = existingOrder.notes
          ? `${existingOrder.notes} | ${body.notes.trim()}`
          : body.notes.trim();
      }
      await existingOrder.save();

      return NextResponse.json({ order: existingOrder }, { status: 200 });
    }

    const customerName =
      String(body.customerName || "").trim() ||
      (source === "admin" ? "Walk-in Guest" : "");
    const customerPhone =
      String(body.customerPhone || "").trim() ||
      (source === "admin" ? "Walk-in" : "");

    if (!customerName || !customerPhone) {
      return NextResponse.json(
        { error: "Customer name and phone number are required." },
        { status: 400 }
      );
    }

    const subtotal = normalizedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    const orderNumber = await generateOrderNumber();

    const order = await Order.create({
      orderNumber,
      tableNumber,
      customerName,
      customerPhone,
      notes: String(body.notes || "").trim(),
      items: normalizedItems,
      subtotal,
      discountPercent: 0,
      discountAmount: 0,
      finalTotal: subtotal,
      discountStatus: "none",
      status: "pending",
      source,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return NextResponse.json(
      { error: "Failed to create order" },
      { status: 500 }
    );
  }
}
