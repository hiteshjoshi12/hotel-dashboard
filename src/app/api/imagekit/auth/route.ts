import { NextResponse } from "next/server";
import { requireRole } from "@/lib/api-auth";
import {
  createImageKitAuthParams,
  type ImageKitScope,
} from "@/lib/imagekit";
import { ensureSeeded } from "@/lib/seed";
import { Order } from "@/models/Order";
import { Review } from "@/models/Review";
import { isValidObjectId } from "@/lib/validation";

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
      const tableParam = searchParams.get("tableNumber");

      if (orderId) {
        if (!isValidObjectId(orderId)) {
          return NextResponse.json(
            { error: "Valid order reference is required for review uploads." },
            { status: 400 }
          );
        }
        await ensureSeeded();
        const order = await Order.findById(orderId).select("status").lean();
        if (!order) {
          return NextResponse.json(
            { error: "Order not found." },
            { status: 404 }
          );
        }
        if (order.status === "cancelled") {
          return NextResponse.json(
            { error: "Reviews cannot be submitted for cancelled orders." },
            { status: 400 }
          );
        }
        const existingReview = await Review.exists({ orderId });
        if (existingReview) {
          return NextResponse.json(
            { error: "A review has already been submitted for this order." },
            { status: 409 }
          );
        }
      } else {
        const orderType = searchParams.get("orderType");
        const tbl = Number(tableParam);
        const isTakeaway = orderType === "takeaway" || tbl === 0;
        if (!isTakeaway && (!Number.isInteger(tbl) || tbl < 1 || tbl > 500)) {
          return NextResponse.json(
            { error: "Please select a valid table number before uploading." },
            { status: 400 }
          );
        }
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
