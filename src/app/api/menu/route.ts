import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { MenuItem } from "@/models/MenuItem";
import { requireRole } from "@/lib/api-auth";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const availableOnly = searchParams.get("available") === "true";
    const category = searchParams.get("category");

    const filter: Record<string, unknown> = {};
    if (availableOnly) filter.available = true;
    if (category && category !== "All") filter.category = category;

    const items = await MenuItem.find(filter)
      .sort({ category: 1, featured: -1, name: 1 })
      .lean();

    return NextResponse.json({ items });
  } catch (err) {
    console.error("GET /api/menu error:", err);
    return NextResponse.json(
      { error: "Failed to load menu" },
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
    const name = String(body.name || "").trim();
    const category = String(body.category || "").trim();
    const price = Number(body.price);

    if (!name || !category || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "Name, category, and valid price are required." },
        { status: 400 }
      );
    }

    const dietary =
      body.dietary === "non-veg" || body.dietary === "vegan"
        ? body.dietary
        : "veg";

    const item = await MenuItem.create({
      name,
      description: String(body.description || "").trim(),
      category,
      price,
      dietary,
      prepTimeMins: Math.max(1, Number(body.prepTimeMins || 15)),
      imageUrl: String(body.imageUrl || "").trim(),
      available: body.available !== false,
      featured: Boolean(body.featured),
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    console.error("POST /api/menu error:", err);
    return NextResponse.json(
      { error: "Failed to create menu item" },
      { status: 500 }
    );
  }
}
