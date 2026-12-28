import Link from "next/link";
import { redirect } from "next/navigation";
import {
  UtensilsCrossed,
  ShieldCheck,
  ChefHat,
  QrCode,
  ArrowUpRight,
} from "lucide-react";
import { ensureSeeded } from "@/lib/seed";
import { getSession } from "@/lib/auth";
import { Settings } from "@/models/Settings";
import { LoginPanelClient } from "@/components/auth/LoginPanelClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();
  if (session) {
    redirect(session.role === "admin" ? "/admin" : "/staff");
  }

  let hotelName = "Saffron & Stone Bistro";
  let tagline = "Crafted Kitchen & Table Dining";
  let dbError = false;

  try {
    await ensureSeeded();
    const settings = await Settings.findOne({ key: "default" }).lean();
    if (settings) {
      hotelName = settings.hotelName;
      tagline = settings.tagline;
    }
  } catch {
    dbError = true;
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#F4F6F5] text-slate-900">
      {/* Subtle architectural background accents */}
      <div className="pointer-events-none absolute -top-40 right-0 h-96 w-96 rounded-full bg-emerald-700/8 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 -left-32 h-80 w-80 rounded-full bg-teal-600/8 blur-3xl" />

      <header className="relative z-10 border-b border-[#DBE3DF] bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#065F46] text-white shadow-xs">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-xl font-semibold tracking-tight text-slate-900">
                {hotelName}
              </p>
              <p className="text-[11px] text-slate-500">{tagline}</p>
            </div>
          </div>

          <Link
            href="/menu"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D4DDD8] bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-[#065F46]/40 hover:text-[#065F46]"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Guest Menu</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-10 sm:px-6">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12">
          {/* Left Branding & Role Overview */}
          <div className="lg:col-span-6 animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#065F46]">
              Staff & Management Portal
            </span>
            <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
              Run your floor and kitchen from one place.
            </h1>
            <p className="mt-3.5 max-w-md text-sm leading-relaxed text-slate-600 sm:text-base">
              Sign in to access your role workspace—live kitchen order tickets
              for staff, or full menu, table QR, and review discount controls
              for administrators.
            </p>

            {dbError && (
              <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
                MongoDB is not reachable on{" "}
                <code className="font-mono">127.0.0.1:27017</code>. Start your
                local MongoDB service or update{" "}
                <code className="font-mono">MONGODB_URI</code> in{" "}
                <code className="font-mono">.env.local</code>.
              </div>
            )}

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#DBE3DF] bg-white/85 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#065F46]">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <h2 className="mt-3 text-sm font-semibold text-slate-900">
                  Admin Dashboard
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Manage dishes & photos, table QR codes, desk orders, review
                  discounts, and currency.
                </p>
              </div>

              <div className="rounded-2xl border border-[#DBE3DF] bg-white/85 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-800">
                  <ChefHat className="h-4 w-4" />
                </div>
                <h2 className="mt-3 text-sm font-semibold text-slate-900">
                  Kitchen Display
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Real-time table tickets with dish quantities, prep notes, and
                  status updates.
                </p>
              </div>
            </div>
          </div>

          {/* Right Integrated Sign-In Card */}
          <div className="lg:col-span-6">
            <LoginPanelClient />
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-[#DBE3DF] bg-white/60 py-3.5 text-center text-xs text-slate-500">
        <span>{hotelName} — Hospitality Operations Suite</span>
      </footer>
    </div>
  );
}
