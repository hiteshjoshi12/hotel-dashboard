import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Table } from "@/models/Table";
import { requireRole } from "@/lib/api-auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = await request.json();

    const update: Record<string, unknown> = {};
    if (typeof body.label === "string") update.label = body.label.trim();
    if (typeof body.active === "boolean") update.active = body.active;
    if (body.capacity !== undefined) {
      const cap = Number(body.capacity);
      if (Number.isInteger(cap) && cap > 0) update.capacity = cap;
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
