import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import {
  Order,
  type IOrder,
  type IOrderItem,
  type OrderType,
} from "@/models/Order";
import { MenuItem } from "@/models/MenuItem";
import { Table } from "@/models/Table";
import { getSession } from "@/lib/auth";
import { requireRole } from "@/lib/api-auth";
import {
  attachGuestOrderCookie,
  readGuestOrderIds,
} from "@/lib/guest-orders";
import {
  isValidObjectId,
  isValidPhone,
  parseJsonBody,
} from "@/lib/validation";

const ACTIVE_ORDER_STATUSES = ["pending", "preparing", "ready", "served"];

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

function phonesMatch(phoneA: string, phoneB: string): boolean {
  const digitsA = phoneA.replace(/\D/g, "");
  const digitsB = phoneB.replace(/\D/g, "");
  if (!digitsA || !digitsB) return false;
  if (digitsA === digitsB) return true;
  if (digitsA.length >= 10 && digitsB.length >= 10) {
    return digitsA.slice(-10) === digitsB.slice(-10);
  }
  return false;
}

async function appendItemsToOrder(
  existingOrder: IOrder,
  normalizedItems: IOrderItem[],
  notes: string
): Promise<IOrder> {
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
  if (notes) {
    existingOrder.notes = existingOrder.notes
      ? `${existingOrder.notes} | ${notes}`.slice(0, 400)
      : notes;
  }

  await existingOrder.save();
  return existingOrder;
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
      filter.status = { $in: ACTIVE_ORDER_STATUSES };
    } else if (statusParam && statusParam !== "all") {
      filter.status = statusParam;
    }

    if (tableParam) {
      const tbl = Number(tableParam);
      if (Number.isInteger(tbl) && tbl >= 0) filter.tableNumber = tbl;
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
    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    const session = await getSession();
    const isAdmin = session?.role === "admin";
    const source =
      body.source === "admin" && isAdmin ? "admin" : "customer_qr";

    const orderType: OrderType =
      body.orderType === "takeaway" ? "takeaway" : "dine_in";

    let tableNumber = 0;
    if (orderType === "dine_in") {
      tableNumber = Number(body.tableNumber);
      if (
        !Number.isInteger(tableNumber) ||
        tableNumber < 1 ||
        tableNumber > 500
      ) {
        return NextResponse.json(
          { error: "Please select a valid table number (1-500)." },
          { status: 400 }
        );
      }

      if (source === "customer_qr") {
        const totalActiveTables = await Table.countDocuments({ active: true });
        if (totalActiveTables > 0) {
          const tableActive = await Table.exists({ tableNumber, active: true });
          if (!tableActive) {
            return NextResponse.json(
              { error: `Table ${tableNumber} is currently unavailable.` },
              { status: 400 }
            );
          }
        }
      }
    }

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return NextResponse.json(
        { error: "Please select at least one menu item." },
        { status: 400 }
      );
    }

    const qtyById = new Map<string, number>();
    for (const entry of rawItems as Array<{
      menuItemId?: unknown;
      quantity?: unknown;
    }>) {
      const id = String(entry?.menuItemId || "").trim();
      if (!isValidObjectId(id)) {
        return NextResponse.json(
          { error: "Invalid menu item reference." },
          { status: 400 }
        );
      }
      const qty = Number(entry?.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
        return NextResponse.json(
          { error: "Item quantity must be between 1 and 50." },
          { status: 400 }
        );
      }
      qtyById.set(id, Math.min(50, (qtyById.get(id) || 0) + qty));
    }

    const menuIds = Array.from(qtyById.keys());
    const dbItems = await MenuItem.find({ _id: { $in: menuIds } }).lean();
    const menuMap = new Map(dbItems.map((m) => [m._id.toString(), m]));

    const normalizedItems: IOrderItem[] = [];

    for (const [id, qty] of qtyById.entries()) {
      const dbItem = menuMap.get(id);
      if (!dbItem) {
        return NextResponse.json(
          { error: "One or more selected menu items no longer exist." },
          { status: 400 }
        );
      }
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

    const notes = String(body.notes || "")
      .trim()
      .slice(0, 400);

    const existingCookieIds =
      source === "customer_qr" ? await readGuestOrderIds() : [];

    // Explicit append to an existing open order (Admin OR same-session Guest via cookie)
    if (body.appendOrderId && (isAdmin || source === "customer_qr")) {
      const appendId = String(body.appendOrderId).trim();
      if (!isValidObjectId(appendId)) {
        return NextResponse.json(
          { error: "Invalid target order ID." },
          { status: 400 }
        );
      }

      if (!isAdmin && !existingCookieIds.includes(appendId)) {
        return NextResponse.json(
          {
            error:
              "Order session could not be verified. Enter your phone number to add items to your table order.",
          },
          { status: 403 }
        );
      }

      const existingOrder = await Order.findById(appendId);
      if (!existingOrder) {
        return NextResponse.json(
          { error: "Target order not found." },
          { status: 404 }
        );
      }
      if (
        existingOrder.status === "paid" ||
        existingOrder.status === "cancelled"
      ) {
        return NextResponse.json(
          {
            error: `Cannot add items to an order that is already ${existingOrder.status}.`,
          },
          { status: 400 }
        );
      }

      const updated = await appendItemsToOrder(
        existingOrder,
        normalizedItems,
        notes
      );
      const response = NextResponse.json(
        { order: updated, appended: true },
        { status: 200 }
      );
      if (source === "customer_qr") {
        attachGuestOrderCookie(
          response,
          existingCookieIds,
          updated._id.toString()
        );
      }
      return response;
    }

    const customerName =
      String(body.customerName || "").trim() ||
      (source === "admin" ? "Walk-in Guest" : "");
    const customerPhone =
      String(body.customerPhone || "").trim() ||
      (source === "admin" ? "Walk-in" : "");

    // Smart Table Lock applies only to Dine-In tables (Takeaway orders are independent)
    if (orderType === "dine_in") {
      const existingActiveOrder = await Order.findOne({
        orderType: { $ne: "takeaway" },
        tableNumber,
        status: { $in: ACTIVE_ORDER_STATUSES },
      }).sort({ createdAt: -1 });

      if (existingActiveOrder) {
        if (source === "admin") {
          return NextResponse.json(
            {
              error: `Table ${tableNumber} already has an active order (${existingActiveOrder.orderNumber}). Add items to the running order instead.`,
            },
            { status: 409 }
          );
        }

        const isSameSession = existingCookieIds.includes(
          existingActiveOrder._id.toString()
        );

        if (
          isSameSession ||
          phonesMatch(customerPhone, existingActiveOrder.customerPhone)
        ) {
          const updated = await appendItemsToOrder(
            existingActiveOrder,
            normalizedItems,
            notes
          );
          const response = NextResponse.json(
            { order: updated, appended: true },
            { status: 200 }
          );
          attachGuestOrderCookie(
            response,
            existingCookieIds,
            updated._id.toString()
          );
          return response;
        }

        return NextResponse.json(
          {
            error: `Table ${tableNumber} is currently occupied with an active order. Please check your table number or enter the phone number used on your table's order.`,
          },
          { status: 409 }
        );
      }
    }

    if (source === "customer_qr") {
      if (customerName.length < 2 || customerName.length > 80) {
        return NextResponse.json(
          { error: "Please enter a valid name (2-80 characters)." },
          { status: 400 }
        );
      }
      if (!isValidPhone(customerPhone)) {
        return NextResponse.json(
          { error: "Please enter a valid phone number (7-15 digits)." },
          { status: 400 }
        );
      }
    }

    const subtotal = normalizedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    const orderNumber = await generateOrderNumber();

    const order = await Order.create({
      orderNumber,
      orderType,
      tableNumber,
      customerName: customerName.slice(0, 80),
      customerPhone: customerPhone.slice(0, 20),
      notes,
      items: normalizedItems,
      subtotal,
      discountPercent: 0,
      discountAmount: 0,
      finalTotal: subtotal,
      discountStatus: "none",
      status: "pending",
      source,
    });

    const response = NextResponse.json(
      { order, appended: false },
      { status: 201 }
    );
    if (source === "customer_qr") {
      attachGuestOrderCookie(response, existingCookieIds, order._id.toString());
    }
    return response;
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return NextResponse.json(
      { error: "Failed to create order" },
      { status: 500 }
    );
  }
}
