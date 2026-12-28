import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { Order } from "@/models/Order";
import { Settings } from "@/models/Settings";
import { StaffKitchenClient } from "@/components/staff/StaffKitchenClient";
import type { OrderDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login?redirect=/staff");
  }

  await ensureSeeded();
  const [dbOrders, dbSettings] = await Promise.all([
    Order.find({
      status: { $in: ["pending", "preparing", "ready", "served"] },
    })
      .sort({ createdAt: 1 })
      .lean(),
    Settings.findOne({ key: "default" }).lean(),
  ]);

  const orders: OrderDTO[] = JSON.parse(JSON.stringify(dbOrders));
  const hotelName = dbSettings?.hotelName || "Saffron & Stone Bistro";

  return (
    <StaffKitchenClient
      initialOrders={orders}
      hotelName={hotelName}
      user={{ name: session.name, role: session.role }}
    />
  );
}
