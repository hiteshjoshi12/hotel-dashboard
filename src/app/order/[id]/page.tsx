import { notFound } from "next/navigation";
import { ensureSeeded } from "@/lib/seed";
import { Order } from "@/models/Order";
import { Review } from "@/models/Review";
import { Settings } from "@/models/Settings";
import { OrderTrackerClient } from "@/components/customer/OrderTrackerClient";
import type { OrderDTO, ReviewDTO, SettingsDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  await ensureSeeded();

  let order: OrderDTO | null = null;
  let review: Partial<ReviewDTO> | null = null;
  let settings: SettingsDTO = {
    _id: "default",
    hotelName: "Saffron & Stone Bistro",
    tagline: "Crafted Kitchen & Table Dining",
    currencyCode: "INR",
    currencySymbol: "₹",
    reviewDiscountPercent: 5,
    instagramUrl: "https://www.instagram.com/",
    googleReviewUrl: "https://www.google.com/maps",
  };

  try {
    const [dbOrder, dbSettings] = await Promise.all([
      Order.findById(id).lean(),
      Settings.findOne({ key: "default" }).lean(),
    ]);
    if (!dbOrder) notFound();

    const dbReview = await Review.findOne({ orderId: dbOrder._id }).lean();

    const maskedPhone =
      dbOrder.customerPhone.length <= 4
        ? dbOrder.customerPhone
        : `••••${dbOrder.customerPhone.slice(-4)}`;

    order = JSON.parse(
      JSON.stringify({ ...dbOrder, customerPhone: maskedPhone })
    );
    review = dbReview
      ? JSON.parse(
          JSON.stringify({
            _id: dbReview._id,
            status: dbReview.status,
            mediaType: dbReview.mediaType,
            mediaUrl: dbReview.mediaUrl,
            rating: dbReview.rating,
            appliedDiscountPercent: dbReview.appliedDiscountPercent,
            createdAt: dbReview.createdAt,
          })
        )
      : null;
    if (dbSettings) {
      settings = JSON.parse(JSON.stringify(dbSettings));
    }
  } catch {
    notFound();
  }

  if (!order) notFound();

  return (
    <OrderTrackerClient
      initialOrder={order}
      initialReview={review}
      settings={settings}
    />
  );
}
