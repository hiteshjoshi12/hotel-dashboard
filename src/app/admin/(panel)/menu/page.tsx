import { ensureSeeded } from "@/lib/seed";
import { MenuItem } from "@/models/MenuItem";
import { Settings } from "@/models/Settings";
import { AdminMenuClient } from "@/components/admin/AdminMenuClient";
import type { MenuItemDTO, SettingsDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminMenuPage() {
  await ensureSeeded();

  const [dbMenu, dbSettings] = await Promise.all([
    MenuItem.find().sort({ category: 1, featured: -1, name: 1 }).lean(),
    Settings.findOne({ key: "default" }).lean(),
  ]);

  const items: MenuItemDTO[] = JSON.parse(JSON.stringify(dbMenu));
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

  return <AdminMenuClient initialItems={items} settings={settings} />;
}
