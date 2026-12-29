import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { Settings } from "@/models/Settings";
import { LoginPanelClient } from "@/components/auth/LoginPanelClient";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const session = await getSession();
  if (session) {
    redirect(session.role === "admin" ? "/admin" : "/staff");
  }

  const sp = await searchParams;
  let hotelName = "Saffron & Stone Bistro";
  try {
    await ensureSeeded();
    const settings = await Settings.findOne({ key: "default" }).lean();
    if (settings?.hotelName) hotelName = settings.hotelName;
  } catch {
    // fallback title
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6F5] px-4 py-10 text-slate-900">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#065F46] text-white shadow-xs">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              {hotelName}
            </h1>
            <p className="text-xs text-slate-500">
              Administrator Control Portal
            </p>
          </div>
        </div>

        <LoginPanelClient redirectPath={sp.redirect} portalRole="admin" />
      </div>
    </div>
  );
}
