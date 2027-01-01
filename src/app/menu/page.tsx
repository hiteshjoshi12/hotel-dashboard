import { ensureSeeded } from "@/lib/seed";
import { Settings } from "@/models/Settings";
import { MenuItem } from "@/models/MenuItem";
import { Table } from "@/models/Table";
import { Order } from "@/models/Order";
import { readGuestOrderIds } from "@/lib/guest-orders";
import { CustomerMenuClient } from "@/components/customer/CustomerMenuClient";
import type { MenuItemDTO, OrderDTO, SettingsDTO, TableDTO } from "@/types";

export const dynamic = "force-dynamic";

function maskPhone(phone: string): string {
  const cleaned = phone.trim();
  if (cleaned.length <= 4) return cleaned;
  return `••••${cleaned.slice(-4)}`;
}

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string; mode?: string }>;
}) {
  const resolvedParams = await searchParams;
  const initialTable = resolvedParams.table
    ? Number(resolvedParams.table)
    : undefined;
  const initialMode =
    resolvedParams.mode === "takeaway" ? "takeaway" : "dine_in";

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
  let guestOrders: OrderDTO[] = [];
  let dbError = false;

  try {
    const [, guestOrderIds] = await Promise.all([
      ensureSeeded(),
      readGuestOrderIds(),
    ]);

    const [
      dbSettings,
      dbItems,
      dbTables,
      occupiedTableNumbers,
      dbGuestOrders,
    ] = await Promise.all([
      Settings.findOne({ key: "default" }).lean(),
      MenuItem.find({ available: true })
        .sort({ category: 1, featured: -1, name: 1 })
        .lean(),
      Table.find({ active: true }).sort({ tableNumber: 1 }).lean(),
      Order.distinct("tableNumber", {
        orderType: { $ne: "takeaway" },
        tableNumber: { $gte: 1 },
        status: { $in: ["pending", "preparing", "ready", "served"] },
      }),
      guestOrderIds.length > 0
        ? Order.find({
            _id: { $in: guestOrderIds },
            status: { $in: ["pending", "preparing", "ready", "served"] },
          })
            .sort({ createdAt: -1 })
            .limit(5)
            .lean()
        : Promise.resolve([]),
    ]);

    const occupiedSet = new Set<number>(occupiedTableNumbers);
    const enrichedTables = dbTables.map((t) => ({
      ...t,
      occupied: occupiedSet.has(t.tableNumber),
    }));

    if (dbSettings) {
      settings = JSON.parse(JSON.stringify(dbSettings));
    }
    items = JSON.parse(JSON.stringify(dbItems));
    tables = JSON.parse(JSON.stringify(enrichedTables));
    guestOrders = JSON.parse(
      JSON.stringify(
        dbGuestOrders.map((o) => ({
          ...o,
          customerPhone: maskPhone(o.customerPhone),
        }))
      )
    );
  } catch {
    dbError = true;
  }

  return (
    <CustomerMenuClient
      settings={settings}
      items={items}
      tables={tables}
      guestOrders={guestOrders}
      initialMode={initialMode}
      initialTable={
        initialTable && Number.isInteger(initialTable) && initialTable > 0
          ? initialTable
          : undefined
      }
      dbError={dbError}
    />
  );
}
