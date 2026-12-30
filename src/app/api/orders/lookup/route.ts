import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Order } from "@/models/Order";
import {
  attachGuestOrderCookie,
  readGuestOrderIds,
} from "@/lib/guest-orders";
import { parseJsonBody } from "@/lib/validation";

function maskPhone(phone: string): string {
  const cleaned = phone.trim();
  if (cleaned.length <= 4) return cleaned;
  return `••••${cleaned.slice(-4)}`;
}

function phonesMatch(phoneA: string, phoneB: string): boolean {
  const digitsA = phoneA.replace(/\D/g, "");
  const digitsB = phoneB.replace(/\D/g, "");
  if (!digitsA || !digitsB) return false;
  if (digitsA === digitsB) return true;
  if (digitsA.length >= 10 && digitsB.length >= 10) {
    return digitsA.slice(-10) === digitsB.slice(-10);
  }
  return false;
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    const orderNumber = String(body.orderNumber || "")
      .trim()
      .toUpperCase();
    const phone = String(body.phone || "").trim();
    const phoneDigits = phone.replace(/\D/g, "");

    if (!orderNumber && phoneDigits.length < 7) {
      return NextResponse.json(
        {
          error:
            "Enter your Order # (e.g. ORD-1001) or your Phone Number (min 7 digits).",
        },
        { status: 400 }
      );
    }

    let matchedOrders: Array<{
      _id: { toString(): string };
      customerPhone: string;
      [key: string]: unknown;
    }> = [];

    if (orderNumber) {
      const found = await Order.findOne({
        orderNumber,
        status: { $ne: "cancelled" },
      }).lean();
      if (found) matchedOrders = [found];
    } else {
      const since = new Date(Date.now() - 1000 * 60 * 60 * 24);
      const recent = await Order.find({
        status: { $ne: "cancelled" },
        createdAt: { $gte: since },
      })
        .sort({ createdAt: -1 })
        .limit(80)
        .lean();

      matchedOrders = recent
        .filter((o) => phonesMatch(phone, o.customerPhone))
        .slice(0, 5);
    }

    if (matchedOrders.length === 0) {
      return NextResponse.json(
        { error: "No matching active or recent order found." },
        { status: 404 }
      );
    }

    const safeOrders = matchedOrders.map((o) => ({
      ...o,
      customerPhone: maskPhone(o.customerPhone),
    }));

    const existingCookieIds = await readGuestOrderIds();
    const response = NextResponse.json({ orders: safeOrders });
    attachGuestOrderCookie(
      response,
      existingCookieIds,
      matchedOrders[0]._id.toString()
    );
    return response;
  } catch (err) {
    console.error("POST /api/orders/lookup error:", err);
    return NextResponse.json(
      { error: "Failed to look up order." },
      { status: 500 }
    );
  }
}
