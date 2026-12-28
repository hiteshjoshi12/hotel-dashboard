import { ensureSeeded } from "@/lib/seed";
import { Settings } from "@/models/Settings";
import { MenuItem } from "@/models/MenuItem";
import { Table } from "@/models/Table";
import { CustomerMenuClient } from "@/components/customer/CustomerMenuClient";
import type { MenuItemDTO, SettingsDTO, TableDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string }>;
}) {
  const resolvedParams = await searchParams;
  const initialTable = resolvedParams.table
    ? Number(resolvedParams.table)
    : undefined;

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
  let items: MenuItemDTO[] = [];
  let tables: TableDTO[] = [];
  let dbError = false;

  try {
    await ensureSeeded();
    const [dbSettings, dbItems, dbTables] = await Promise.all([
      Settings.findOne({ key: "default" }).lean(),
      MenuItem.find({ available: true })
        .sort({ category: 1, featured: -1, name: 1 })
        .lean(),
      Table.find({ active: true }).sort({ tableNumber: 1 }).lean(),
    ]);

    if (dbSettings) {
      settings = JSON.parse(JSON.stringify(dbSettings));
    }
    items = JSON.parse(JSON.stringify(dbItems));
    tables = JSON.parse(JSON.stringify(dbTables));
  } catch {
    dbError = true;
  }

  return (
    <CustomerMenuClient
      settings={settings}
      items={items}
      tables={tables}
      initialTable={
        initialTable && Number.isInteger(initialTable) && initialTable > 0
          ? initialTable
          : undefined
      }
      dbError={dbError}
    />
  );
}
