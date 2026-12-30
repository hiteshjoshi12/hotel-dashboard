import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { isValidObjectId } from "./validation";

export const GUEST_ORDERS_COOKIE = "hd_guest_orders";
const MAX_GUEST_ORDERS = 5;

export function parseGuestOrderCookieValue(raw?: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((v) => String(v))
      .filter((id) => isValidObjectId(id))
      .slice(0, MAX_GUEST_ORDERS);
  } catch {
    return [];
  }
}

export async function readGuestOrderIds(): Promise<string[]> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GUEST_ORDERS_COOKIE)?.value;
  return parseGuestOrderCookieValue(raw);
}

export function attachGuestOrderCookie(
  response: NextResponse,
  existingIds: string[],
  orderId: string
): void {
  if (!isValidObjectId(orderId)) return;
  const nextIds = [
    orderId,
    ...existingIds.filter((id) => id !== orderId),
  ].slice(0, MAX_GUEST_ORDERS);

  response.cookies.set(GUEST_ORDERS_COOKIE, JSON.stringify(nextIds), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12, // 12 hours
  });
}
