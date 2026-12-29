import { ensureSeeded } from "@/lib/seed";
import { Table } from "@/models/Table";
import { Settings } from "@/models/Settings";
import { AdminTablesClient } from "@/components/admin/AdminTablesClient";
import type { TableDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminTablesPage() {
  await ensureSeeded();

  const [dbTables, dbSettings] = await Promise.all([
    Table.find().sort({ tableNumber: 1 }).lean(),
    Settings.findOne({ key: "default" }).lean(),
  ]);

  const tables: TableDTO[] = JSON.parse(JSON.stringify(dbTables));
  const hotelName = dbSettings?.hotelName || "Saffron & Stone Bistro";

  return <AdminTablesClient initialTables={tables} hotelName={hotelName} />;
}
