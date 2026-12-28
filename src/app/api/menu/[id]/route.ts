import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { MenuItem } from "@/models/MenuItem";
import { requireRole } from "@/lib/api-auth";
import {
  isSafeMediaOrRelativeUrl,
  isValidObjectId,
  parseJsonBody,
} from "@/lib/validation";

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
      return NextResponse.json(
        { error: "Menu item not found" },
        { status: 404 }
      );
    }

    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    const update: Record<string, unknown> = {};
    if (body.name !== undefined) {
      const name = String(body.name).trim().slice(0, 120);
      if (!name) {
        return NextResponse.json(
          { error: "Dish name cannot be empty." },
          { status: 400 }
        );
      }
      update.name = name;
    }
    if (typeof body.description === "string")
      update.description = body.description.trim().slice(0, 500);
    if (body.category !== undefined) {
      const category = String(body.category).trim().slice(0, 60);
      if (!category) {
        return NextResponse.json(
          { error: "Category cannot be empty." },
          { status: 400 }
        );
      }
      update.category = category;
    }
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price < 0 || price > 1000000) {
        return NextResponse.json(
          { error: "Price must be a valid non-negative number." },
          { status: 400 }
        );
      }
      update.price = price;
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
      if (!Number.isFinite(prep) || prep < 1 || prep > 480) {
        return NextResponse.json(
          { error: "Prep time must be between 1 and 480 minutes." },
          { status: 400 }
        );
      }
      update.prepTimeMins = Math.round(prep);
    }
    if (typeof body.imageUrl === "string") {
      const img = body.imageUrl.trim();
      if (!isSafeMediaOrRelativeUrl(img)) {
        return NextResponse.json(
          { error: "Image URL must be a valid HTTP/HTTPS link or upload path." },
          { status: 400 }
        );
      }
      update.imageUrl = img;
    }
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
    if (!isValidObjectId(id)) {
      return NextResponse.json(
        { error: "Menu item not found" },
        { status: 404 }
      );
    }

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
