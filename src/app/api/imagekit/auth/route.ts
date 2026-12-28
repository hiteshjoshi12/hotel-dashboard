import { NextResponse } from "next/server";
import { requireRole } from "@/lib/api-auth";
import {
  createImageKitAuthParams,
  type ImageKitScope,
} from "@/lib/imagekit";
import { ensureSeeded } from "@/lib/seed";
import { Order } from "@/models/Order";
import { Review } from "@/models/Review";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scopeParam = searchParams.get("scope") as ImageKitScope | null;

    if (
      scopeParam !== "menu" &&
      scopeParam !== "review_image" &&
      scopeParam !== "review_video"
    ) {
      return NextResponse.json(
        { error: "Invalid upload scope." },
        { status: 400 }
      );
    }

    if (scopeParam === "menu") {
      const auth = await requireRole(["admin"]);
      if ("error" in auth) return auth.error;
    } else {
      const orderId = String(searchParams.get("orderId") || "").trim();
      if (!orderId) {
        return NextResponse.json(
          { error: "Order reference is required for review uploads." },
          { status: 400 }
        );
      }
      await ensureSeeded();
      const orderExists = await Order.exists({ _id: orderId });
      if (!orderExists) {
        return NextResponse.json(
          { error: "Order not found." },
          { status: 404 }
        );
      }
      const existingReview = await Review.exists({ orderId });
      if (existingReview) {
        return NextResponse.json(
          { error: "A review has already been submitted for this order." },
          { status: 409 }
        );
      }
    }

    const authParams = createImageKitAuthParams(scopeParam);
    return NextResponse.json(authParams);
  } catch (err) {
    console.error("GET /api/imagekit/auth error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate ImageKit upload signature.",
      },
      { status: 500 }
    );
  }
}
