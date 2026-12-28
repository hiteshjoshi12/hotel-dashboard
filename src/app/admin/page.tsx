import { ensureSeeded } from "@/lib/seed";
import { Order } from "@/models/Order";
import { Table } from "@/models/Table";
import { Review } from "@/models/Review";
import { Settings } from "@/models/Settings";
import { AdminOverviewClient } from "@/components/admin/AdminOverviewClient";
import type { OrderDTO, SettingsDTO, TableDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await ensureSeeded();

  const [dbOrders, dbTables, pendingReviews, dbSettings] = await Promise.all([
    Order.find().sort({ createdAt: -1 }).limit(40).lean(),
    Table.find().sort({ tableNumber: 1 }).lean(),
    Review.countDocuments({ status: "pending" }),
    Settings.findOne({ key: "default" }).lean(),
  ]);

  const orders: OrderDTO[] = JSON.parse(JSON.stringify(dbOrders));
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
    <AdminOverviewClient
      orders={orders}
      tables={tables}
      pendingReviewsCount={pendingReviews}
      settings={settings}
    />
  );
}
