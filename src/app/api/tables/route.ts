import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Table } from "@/models/Table";
import { Order } from "@/models/Order";
import { requireRole } from "@/lib/api-auth";
import { parseJsonBody } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("all") === "true";

    const filter = includeInactive ? {} : { active: true };
    const [tables, occupiedTableNumbers] = await Promise.all([
      Table.find(filter).sort({ tableNumber: 1 }).lean(),
      Order.distinct("tableNumber", {
        orderType: { $ne: "takeaway" },
        tableNumber: { $gte: 1 },
        status: { $in: ["pending", "preparing", "ready", "served"] },
      }),
    ]);

    const occupiedSet = new Set<number>(occupiedTableNumbers);
    const enrichedTables = tables.map((t) => ({
      ...t,
      occupied: occupiedSet.has(t.tableNumber),
    }));

    return NextResponse.json({ tables: enrichedTables });
  } catch (err) {
    console.error("GET /api/tables error:", err);
    return NextResponse.json(
      { error: "Failed to load tables" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    const tableNumber = Number(body.tableNumber);
    const capacity =
      body.capacity !== undefined && body.capacity !== ""
        ? Number(body.capacity)
        : 4;
    const label = String(body.label || "Main Hall")
      .trim()
      .slice(0, 60);

    if (!Number.isInteger(tableNumber) || tableNumber < 1 || tableNumber > 500) {
      return NextResponse.json(
        { error: "Valid table number (1-500) is required." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 30) {
      return NextResponse.json(
        { error: "Seating capacity must be between 1 and 30." },
        { status: 400 }
      );
    }

    const exists = await Table.findOne({ tableNumber }).lean();
    if (exists) {
      return NextResponse.json(
        { error: `Table ${tableNumber} already exists.` },
        { status: 409 }
      );
    }

    const table = await Table.create({
      tableNumber,
      label: label || "Main Hall",
      capacity,
      active: body.active !== false,
    });

    return NextResponse.json({ table }, { status: 201 });
  } catch (err) {
    console.error("POST /api/tables error:", err);
    return NextResponse.json(
      { error: "Failed to create table" },
      { status: 500 }
    );
  }
}
