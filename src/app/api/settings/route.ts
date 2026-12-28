import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Settings } from "@/models/Settings";
import { requireRole } from "@/lib/api-auth";

export async function GET() {
  try {
    await ensureSeeded();
    const settings = await Settings.findOne({ key: "default" }).lean();
    return NextResponse.json({ settings });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return NextResponse.json(
      { error: "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const body = await request.json();

    const reviewDiscountPercent = Number(body.reviewDiscountPercent);
    if (
      !Number.isFinite(reviewDiscountPercent) ||
      reviewDiscountPercent < 0 ||
      reviewDiscountPercent > 100
    ) {
      return NextResponse.json(
        { error: "Review discount must be between 0 and 100." },
        { status: 400 }
      );
    }

    const updated = await Settings.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          hotelName: String(body.hotelName || "Saffron & Stone Bistro").trim(),
          tagline: String(body.tagline || "").trim(),
          currencyCode: String(body.currencyCode || "INR").trim().toUpperCase(),
          currencySymbol: String(body.currencySymbol || "₹").trim(),
          reviewDiscountPercent,
          instagramUrl: String(body.instagramUrl || "").trim(),
          googleReviewUrl: String(body.googleReviewUrl || "").trim(),
        },
      },
      { new: true, upsert: true }
    ).lean();

    return NextResponse.json({ settings: updated });
  } catch (err) {
    console.error("PUT /api/settings error:", err);
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 }
    );
  }
}
