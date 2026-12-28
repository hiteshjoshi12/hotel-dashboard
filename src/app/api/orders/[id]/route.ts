import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Order, type OrderStatus } from "@/models/Order";
import { Review } from "@/models/Review";
import { getSession } from "@/lib/auth";
import { requireRole } from "@/lib/api-auth";
import { isValidObjectId, parseJsonBody } from "@/lib/validation";

const STAFF_ALLOWED_STATUSES: OrderStatus[] = [
  "pending",
  "preparing",
  "ready",
  "served",
];
const ALL_STATUSES: OrderStatus[] = [
  "pending",
  "preparing",
  "ready",
  "served",
  "paid",
  "cancelled",
];

function maskPhone(phone: string): string {
  const cleaned = phone.trim();
  if (cleaned.length <= 4) return cleaned;
  return `••••${cleaned.slice(-4)}`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const session = await getSession();

    const order = await Order.findById(id).lean();
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const review = await Review.findOne({ orderId: order._id }).lean();

    const safeOrder =
      session && (session.role === "admin" || session.role === "staff")
        ? order
        : {
            ...order,
            customerPhone: maskPhone(order.customerPhone),
          };

    const safeReview = review
      ? session && session.role === "admin"
        ? review
        : {
            _id: review._id,
            status: review.status,
            mediaType: review.mediaType,
            mediaUrl: review.mediaUrl,
            rating: review.rating,
            appliedDiscountPercent: review.appliedDiscountPercent,
            createdAt: review.createdAt,
          }
      : null;

    return NextResponse.json({ order: safeOrder, review: safeReview });
  } catch (err) {
    console.error("GET /api/orders/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load order" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin", "staff"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    const isAdmin = auth.session.role === "admin";

    const order = await Order.findById(id);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (
      !isAdmin &&
      (order.status === "paid" || order.status === "cancelled")
    ) {
      return NextResponse.json(
        { error: `Order is already ${order.status} and cannot be modified.` },
        { status: 403 }
      );
    }

    if (typeof body.status === "string") {
      const nextStatus = body.status as OrderStatus;
      const validSet = isAdmin ? ALL_STATUSES : STAFF_ALLOWED_STATUSES;
      if (!validSet.includes(nextStatus)) {
        return NextResponse.json(
          { error: "Status change not permitted." },
          { status: 403 }
        );
      }
      order.status = nextStatus;
    }

    if (isAdmin) {
      if (body.tableNumber !== undefined) {
        const tbl = Number(body.tableNumber);
        if (!Number.isInteger(tbl) || tbl < 1 || tbl > 500) {
          return NextResponse.json(
            { error: "Valid table number (1-500) is required." },
            { status: 400 }
          );
        }
        order.tableNumber = tbl;
      }
      if (typeof body.notes === "string") {
        order.notes = body.notes.trim().slice(0, 400);
      }
    }

    await order.save();
    return NextResponse.json({ order });
  } catch (err) {
    console.error("PATCH /api/orders/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update order" },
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
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const deleted = await Order.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    await Review.deleteMany({ orderId: id });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/orders/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete order" },
      { status: 500 }
    );
  }
}
