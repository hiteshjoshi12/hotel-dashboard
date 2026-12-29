"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  QrCode,
  MessageSquareHeart,
  Settings,
  ChefHat,
  ExternalLink,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders & POS", icon: ClipboardList },
  { href: "/admin/menu", label: "Menu Items", icon: UtensilsCrossed },
  { href: "/admin/tables", label: "Tables & QR", icon: QrCode },
  { href: "/admin/reviews", label: "Guest Reviews", icon: MessageSquareHeart },
  { href: "/admin/settings", label: "Settings & Staff", icon: Settings },
];

export function AdminShell({
  hotelName,
  adminName,
  pendingReviewCount = 0,
  children,
}: {
  hotelName: string;
  adminName: string;
  pendingReviewCount?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center justify-between border-b border-[#E9EEEC] px-5 py-4">
          <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#065F46] text-white">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-base font-semibold text-slate-900">
                {hotelName}
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                Admin Control
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex flex-col gap-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
                  active
                    ? "bg-[#065F46] text-white shadow-xs"
                    : "text-slate-700 hover:bg-[#F4F6F5] hover:text-slate-900"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.href === "/admin/reviews" && pendingReviewCount > 0 && (
                  <span
                    className={cn(
                      "font-mono-tabular rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-amber-100 text-amber-900"
                    )}
                  >
                    {pendingReviewCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mx-3 mt-3 border-t border-[#E9EEEC] pt-3">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Quick Views
          </p>
          <Link
            href="/staff"
            className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-[#F4F6F5] hover:text-slate-900"
          >
            <span className="flex items-center gap-2">
              <ChefHat className="h-3.5 w-3.5" />
              <span>Staff Kitchen View</span>
            </span>
            <ExternalLink className="h-3 w-3 opacity-60" />
          </Link>
          <Link
            href="/menu?table=1"
            target="_blank"
            className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-[#F4F6F5] hover:text-slate-900"
          >
            <span className="flex items-center gap-2">
              <QrCode className="h-3.5 w-3.5" />
              <span>Customer QR Menu</span>
            </span>
            <ExternalLink className="h-3 w-3 opacity-60" />
          </Link>
        </div>
      </div>

      <div className="border-t border-[#E9EEEC] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900">
              {adminName}
            </p>
            <p className="text-[11px] text-slate-500">Administrator</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D4DDD8] bg-[#F4F6F5] px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F6F5] text-slate-900">
      <aside className="hidden w-64 shrink-0 border-r border-[#DBE3DF] bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarContent}
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px] animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] border-r border-[#DBE3DF] bg-white shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#DBE3DF] bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D4DDD8] px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <Menu className="h-4 w-4" />
            <span>Menu</span>
          </button>
          <span className="truncate px-2 font-display text-base font-semibold text-slate-900">
            {hotelName}
          </span>
          <Link
            href="/staff"
            className="rounded-xl border border-[#D4DDD8] p-2 text-slate-700"
            aria-label="Kitchen View"
          >
            <ChefHat className="h-4 w-4" />
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
