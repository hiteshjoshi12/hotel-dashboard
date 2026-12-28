import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { MenuItem } from "@/models/MenuItem";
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
    if (typeof body.name === "string" && body.name.trim())
      update.name = body.name.trim();
    if (typeof body.description === "string")
      update.description = body.description.trim();
    if (typeof body.category === "string" && body.category.trim())
      update.category = body.category.trim();
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (Number.isFinite(price) && price >= 0) update.price = price;
    }
    if (
      body.dietary === "veg" ||
      body.dietary === "non-veg" ||
      body.dietary === "vegan"
    ) {
      update.dietary = body.dietary;
    }
    if (body.prepTimeMins !== undefined) {
      const prep = Number(body.prepTimeMins);
      if (Number.isFinite(prep) && prep > 0) update.prepTimeMins = prep;
    }
    if (typeof body.imageUrl === "string")
      update.imageUrl = body.imageUrl.trim();
    if (typeof body.available === "boolean") update.available = body.available;
    if (typeof body.featured === "boolean") update.featured = body.featured;

    const item = await MenuItem.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true }
    ).lean();

    if (!item) {
      return NextResponse.json(
        { error: "Menu item not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ item });
  } catch (err) {
    console.error("PATCH /api/menu/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update menu item" },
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
    const deleted = await MenuItem.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json(
        { error: "Menu item not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/menu/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete menu item" },
      { status: 500 }
    );
  }
}
