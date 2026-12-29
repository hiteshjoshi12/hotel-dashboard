import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Table } from "@/models/Table";
import { requireRole } from "@/lib/api-auth";
import { isValidObjectId, parseJsonBody } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    const update: Record<string, unknown> = {};
    if (body.tableNumber !== undefined) {
      const tableNumber = Number(body.tableNumber);
      if (
        !Number.isInteger(tableNumber) ||
        tableNumber < 1 ||
        tableNumber > 500
      ) {
        return NextResponse.json(
          { error: "Valid table number (1-500) is required." },
          { status: 400 }
        );
      }
      const conflict = await Table.exists({
        tableNumber,
        _id: { $ne: id },
      });
      if (conflict) {
        return NextResponse.json(
          { error: `Table ${tableNumber} already exists.` },
          { status: 409 }
        );
      }
      update.tableNumber = tableNumber;
    }
    if (typeof body.label === "string") {
      const label = body.label.trim().slice(0, 60);
      if (!label) {
        return NextResponse.json(
          { error: "Table label cannot be empty." },
          { status: 400 }
        );
      }
      update.label = label;
    }
    if (typeof body.active === "boolean") update.active = body.active;
    if (body.capacity !== undefined) {
      const cap = Number(body.capacity);
      if (!Number.isInteger(cap) || cap < 1 || cap > 30) {
        return NextResponse.json(
          { error: "Capacity must be between 1 and 30." },
          { status: 400 }
        );
      }
      update.capacity = cap;
    }

    const table = await Table.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true }
    ).lean();

    if (!table) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    return NextResponse.json({ table });
  } catch (err) {
    console.error("PATCH /api/tables/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update table" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const deleted = await Table.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/tables/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete table" },
      { status: 500 }
    );
  }
}
