import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Review } from "@/models/Review";
import { Order } from "@/models/Order";
import { Settings } from "@/models/Settings";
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
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    const action = body.action;
    if (action !== "approve" && action !== "reject") {
      return NextResponse.json(
        { error: "Action must be approve or reject." },
        { status: 400 }
      );
    }

    const review = await Review.findById(id);
    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    const order = await Order.findById(review.orderId);
    if (!order) {
      return NextResponse.json(
        { error: "Linked order not found" },
        { status: 404 }
      );
    }

    if (action === "approve") {
      if (order.status === "cancelled") {
        return NextResponse.json(
          { error: "Cannot apply discount to a cancelled order." },
          { status: 400 }
        );
      }

      const settings = await Settings.findOne({ key: "default" }).lean();
      const defaultPct = settings?.reviewDiscountPercent ?? 5;

      let pct = defaultPct;
      if (body.discountPercent !== undefined && body.discountPercent !== "") {
        const candidate = Number(body.discountPercent);
        if (!Number.isFinite(candidate) || candidate < 0 || candidate > 100) {
          return NextResponse.json(
            { error: "Discount percentage must be between 0 and 100." },
            { status: 400 }
          );
        }
        pct = candidate;
      }

      const discountAmount = Math.round((order.subtotal * pct) / 100);
      const finalTotal = Math.max(0, order.subtotal - discountAmount);

      review.status = "approved";
      review.appliedDiscountPercent = pct;
      review.reviewedBy = auth.session.name;
      review.reviewedAt = new Date();
      await review.save();

      order.discountStatus = "approved";
      order.discountPercent = pct;
      order.discountAmount = discountAmount;
      order.finalTotal = finalTotal;
      await order.save();
    } else {
      review.status = "rejected";
      review.appliedDiscountPercent = 0;
      review.reviewedBy = auth.session.name;
      review.reviewedAt = new Date();
      await review.save();

      order.discountStatus = "rejected";
      order.discountPercent = 0;
      order.discountAmount = 0;
      order.finalTotal = order.subtotal;
      await order.save();
    }

    return NextResponse.json({ review, order });
  } catch (err) {
    console.error("PATCH /api/reviews/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to review submission" },
      { status: 500 }
    );
  }
}
