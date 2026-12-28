import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { MenuItem } from "@/models/MenuItem";
import { requireRole } from "@/lib/api-auth";
import { isSafeMediaOrRelativeUrl, parseJsonBody } from "@/lib/validation";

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
    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    const name = String(body.name || "")
      .trim()
      .slice(0, 120);
    const category = String(body.category || "")
      .trim()
      .slice(0, 60);
    const price =
      body.price !== undefined && body.price !== ""
        ? Number(body.price)
        : Number.NaN;
    const prepTimeMins =
      body.prepTimeMins !== undefined && body.prepTimeMins !== ""
        ? Number(body.prepTimeMins)
        : 15;
    const imageUrl = String(body.imageUrl || "").trim();

    if (
      !name ||
      !category ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 1000000
    ) {
      return NextResponse.json(
        { error: "Valid dish name, category, and non-negative price are required." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(prepTimeMins) || prepTimeMins < 1 || prepTimeMins > 480) {
      return NextResponse.json(
        { error: "Prep time must be between 1 and 480 minutes." },
        { status: 400 }
      );
    }

    if (!isSafeMediaOrRelativeUrl(imageUrl)) {
      return NextResponse.json(
        { error: "Image URL must be a valid HTTP/HTTPS link or upload path." },
        { status: 400 }
      );
    }

    const dietary =
      body.dietary === "non-veg" || body.dietary === "vegan"
        ? body.dietary
        : "veg";

    const item = await MenuItem.create({
      name,
      description: String(body.description || "")
        .trim()
        .slice(0, 500),
      category,
      price,
      dietary,
      prepTimeMins: Math.round(prepTimeMins),
      imageUrl,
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
