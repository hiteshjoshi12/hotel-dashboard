import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Settings } from "@/models/Settings";
import { requireRole } from "@/lib/api-auth";
import { isSafeHttpUrl, parseJsonBody } from "@/lib/validation";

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
    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    const hotelName = String(body.hotelName || "")
      .trim()
      .slice(0, 100);
    if (hotelName.length < 2) {
      return NextResponse.json(
        { error: "Hotel / Restaurant name is required (min 2 chars)." },
        { status: 400 }
      );
    }

    const currencyCode = String(body.currencyCode || "")
      .trim()
      .toUpperCase()
      .slice(0, 8);
    const currencySymbol = String(body.currencySymbol || "")
      .trim()
      .slice(0, 8);
    if (!currencyCode || !currencySymbol) {
      return NextResponse.json(
        { error: "Currency code and symbol are required." },
        { status: 400 }
      );
    }

    const rawPct = body.reviewDiscountPercent;
    const reviewDiscountPercent =
      rawPct !== undefined && rawPct !== "" && rawPct !== null
        ? Number(rawPct)
        : Number.NaN;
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

    const instagramUrl = String(body.instagramUrl || "").trim();
    const googleReviewUrl = String(body.googleReviewUrl || "").trim();
    if (!isSafeHttpUrl(instagramUrl) || !isSafeHttpUrl(googleReviewUrl)) {
      return NextResponse.json(
        { error: "Instagram and Google Review URLs must start with http:// or https://." },
        { status: 400 }
      );
    }

    const updated = await Settings.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          hotelName,
          tagline: String(body.tagline || "")
            .trim()
            .slice(0, 140),
          currencyCode,
          currencySymbol,
          reviewDiscountPercent,
          instagramUrl,
          googleReviewUrl,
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
