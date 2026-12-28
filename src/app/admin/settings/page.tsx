import { ensureSeeded } from "@/lib/seed";
import { Settings } from "@/models/Settings";
import { User } from "@/models/User";
import { AdminSettingsClient } from "@/components/admin/AdminSettingsClient";
import type { SettingsDTO, UserDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await ensureSeeded();

  const [dbSettings, dbUsers] = await Promise.all([
    Settings.findOne({ key: "default" }).lean(),
    User.find().select("-passwordHash").sort({ createdAt: 1 }).lean(),
  ]);

  const settings: SettingsDTO = JSON.parse(
    JSON.stringify(
      dbSettings || {
        _id: "default",
        hotelName: "Saffron & Stone Bistro",
        tagline: "Crafted Kitchen & Table Dining",
        currencyCode: "INR",
        currencySymbol: "₹",
        reviewDiscountPercent: 5,
        instagramUrl: "https://www.instagram.com/",
        googleReviewUrl: "https://www.google.com/maps",
      }
    )
  );
  const users: UserDTO[] = JSON.parse(JSON.stringify(dbUsers));

  return (
    <AdminSettingsClient initialSettings={settings} initialUsers={users} />
  );
}
