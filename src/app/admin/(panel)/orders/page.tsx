import { ensureSeeded } from "@/lib/seed";
import { Order } from "@/models/Order";
import { MenuItem } from "@/models/MenuItem";
import { Table } from "@/models/Table";
import { Settings } from "@/models/Settings";
import { AdminOrdersClient } from "@/components/admin/AdminOrdersClient";
import type { MenuItemDTO, OrderDTO, SettingsDTO, TableDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string; orderId?: string; new?: string }>;
}) {
  const sp = await searchParams;
  await ensureSeeded();

  const [dbOrders, dbMenu, dbTables, dbSettings] = await Promise.all([
    Order.find().sort({ createdAt: -1 }).lean(),
    MenuItem.find().sort({ category: 1, name: 1 }).lean(),
    Table.find({ active: true }).sort({ tableNumber: 1 }).lean(),
    Settings.findOne({ key: "default" }).lean(),
  ]);

  const orders: OrderDTO[] = JSON.parse(JSON.stringify(dbOrders));
  const menuItems: MenuItemDTO[] = JSON.parse(JSON.stringify(dbMenu));
  const tables: TableDTO[] = JSON.parse(JSON.stringify(dbTables));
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

  return (
    <AdminOrdersClient
      initialOrders={orders}
      menuItems={menuItems}
      tables={tables}
      settings={settings}
      initialTableParam={sp.table ? Number(sp.table) : undefined}
      initialOrderIdParam={sp.orderId}
      openNewOnLoad={sp.new === "1"}
    />
  );
}
