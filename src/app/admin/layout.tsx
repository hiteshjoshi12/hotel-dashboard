import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { Settings } from "@/models/Settings";
import { Review } from "@/models/Review";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login?redirect=/admin");
  }
  if (session.role !== "admin") {
    redirect("/staff");
  }

  await ensureSeeded();
  const [settings, pendingReviews] = await Promise.all([
    Settings.findOne({ key: "default" }).lean(),
    Review.countDocuments({ status: "pending" }),
  ]);

  return (
    <AdminShell
      hotelName={settings?.hotelName || "Saffron & Stone Bistro"}
      adminName={session.name}
      pendingReviewCount={pendingReviews}
    >
      {children}
    </AdminShell>
  );
}
