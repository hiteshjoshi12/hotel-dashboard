import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Table } from "@/models/Table";
import { requireRole } from "@/lib/api-auth";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("all") === "true";

    const filter = includeInactive ? {} : { active: true };
    const tables = await Table.find(filter).sort({ tableNumber: 1 }).lean();
    return NextResponse.json({ tables });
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
    const body = await request.json();
    const tableNumber = Number(body.tableNumber);
    const capacity = Number(body.capacity || 4);
    const label = String(body.label || "Main Hall").trim();

    if (!Number.isInteger(tableNumber) || tableNumber < 1) {
      return NextResponse.json(
        { error: "Valid positive table number is required." },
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
      label,
      capacity: Number.isInteger(capacity) && capacity > 0 ? capacity : 4,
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
