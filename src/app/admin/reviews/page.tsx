import { ensureSeeded } from "@/lib/seed";
import { Review } from "@/models/Review";
import { Settings } from "@/models/Settings";
import { AdminReviewsClient } from "@/components/admin/AdminReviewsClient";
import type { ReviewDTO, SettingsDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  await ensureSeeded();

  const [dbReviews, dbSettings] = await Promise.all([
    Review.find().sort({ createdAt: -1 }).lean(),
    Settings.findOne({ key: "default" }).lean(),
  ]);

  const reviews: ReviewDTO[] = JSON.parse(JSON.stringify(dbReviews));
  const settings: SettingsDTO = JSON.parse(
    JSON.stringify(
      dbSettings || {
        _id: "default",
        hotelName: "Saffron & Stone Bistro",
        tagline: "",
        currencyCode: "INR",
        currencySymbol: "₹",
        reviewDiscountPercent: 5,
        instagramUrl: "",
        googleReviewUrl: "",
      }
    )
  );

  return <AdminReviewsClient initialReviews={reviews} settings={settings} />;
}
