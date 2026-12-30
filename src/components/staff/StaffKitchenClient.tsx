"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChefHat,
  Clock,
  BellRing,
  CheckCircle2,
  RefreshCw,
  LogOut,
  LayoutDashboard,
  Utensils,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OrderStatusBadge } from "@/components/ui/Badge";
import { DietaryMark } from "@/components/ui/DietaryMark";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, formatElapsed, formatTime } from "@/lib/format";
import type { OrderDTO, OrderStatus } from "@/types";

export function StaffKitchenClient({
  initialOrders,
  hotelName,
  user,
}: {
  initialOrders: OrderDTO[];
  hotelName: string;
  user: { name: string; role: "admin" | "staff" };
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [orders, setOrders] = useState<OrderDTO[]>(initialOrders);
  const [filter, setFilter] = useState<"active" | OrderStatus>("active");
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchOrders = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch("/api/orders?activeOnly=true");
      if (!res.ok) return;
      const data = await res.json();
      if (data.orders) setOrders(data.orders);
    } catch {
      // silent retry
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => fetchOrders(true), 5000);
    return () => clearInterval(timer);
  }, [fetchOrders]);

  const counts = useMemo(() => {
    const c = { pending: 0, preparing: 0, ready: 0, served: 0 };
    for (const o of orders) {
      if (o.status in c) c[o.status as keyof typeof c]++;
    }
    return c;
  }, [orders]);

  const displayedOrders = useMemo(() => {
    if (filter === "active") {
      return orders.filter((o) =>
        ["pending", "preparing", "ready"].includes(o.status)
      );
    }
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  async function advanceStatus(orderId: string, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Failed to update status", "error");
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? data.order : o))
      );
      toast(`Order ${data.order.orderNumber} marked ${nextStatus}.`, "success");
    } catch {
      toast("Network error while updating order.", "error");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/staff/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#0D1412] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-emerald-950/80 bg-[#111B18]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#065F46] text-white">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                  Kitchen Order Display
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {hotelName} — {user.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchOrders(false)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {user.role === "admin" && (
              <Link
                href="/admin"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto border-t border-emerald-950/60 px-4 py-2.5 sm:px-6">
          {[
            {
              key: "active" as const,
              label: "Active Queue",
              count: counts.pending + counts.preparing + counts.ready,
            },
            { key: "pending" as const, label: "Pending", count: counts.pending },
            {
              key: "preparing" as const,
              label: "Preparing",
              count: counts.preparing,
            },
            { key: "ready" as const, label: "Ready", count: counts.ready },
            { key: "served" as const, label: "Served", count: counts.served },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer",
                filter === tab.key
                  ? "bg-[#065F46] text-white"
                  : "bg-slate-800/80 text-slate-300 hover:bg-slate-800"
              )}
            >
              <span>{tab.label}</span>
              <span className="font-mono-tabular rounded-md bg-black/25 px-1.5 py-0.5 text-[11px]">
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {displayedOrders.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111B18] p-8 text-center sm:p-12">
            <EmptyState
              icon={Utensils}
              title="No tickets in this queue"
              description="New orders placed by guests via QR code or by Admin will appear here automatically."
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {displayedOrders.map((order) => (
              <div
                key={order._id}
                className={cn(
                  "flex flex-col justify-between rounded-2xl border bg-[#131F1C] p-5 shadow-sm animate-fade-up",
                  order.status === "pending"
                    ? "border-amber-500/50"
                    : order.status === "preparing"
                      ? "border-sky-500/40"
                      : order.status === "ready"
                        ? "border-emerald-500/50"
                        : "border-slate-800"
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "font-mono-tabular rounded-xl px-3 py-1 text-base font-bold",
                            order.orderType === "takeaway" ||
                              order.tableNumber === 0
                              ? "bg-amber-400 text-slate-950"
                              : "bg-white text-slate-950"
                          )}
                        >
                          {order.orderType === "takeaway" ||
                          order.tableNumber === 0
                            ? "Takeaway"
                            : `Table ${order.tableNumber}`}
                        </span>
                        <span className="font-mono-tabular text-xs text-slate-400">
                          {order.orderNumber}
                        </span>
                      </div>
                      <p className="mt-2 text-xs font-medium text-slate-300">
                        Guest: {order.customerName}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <OrderStatusBadge status={order.status} />
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        {formatTime(order.createdAt)} (
                        {formatElapsed(order.createdAt)})
                      </span>
                    </div>
                  </div>

                  <ul className="mt-4 flex flex-col gap-2.5">
                    {order.items.map((item, idx) => (
                      <li
                        key={`${item.menuItemId}-${idx}`}
                        className="flex items-center justify-between rounded-xl bg-slate-900/70 px-3 py-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#065F46] text-xs font-bold text-white">
                            {item.quantity}
                          </span>
                          <DietaryMark type={item.dietary} />
                          <span className="truncate text-sm font-medium text-slate-100">
                            {item.name}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-950/30 px-3 py-2.5 text-xs text-amber-200">
                      <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>{order.notes}</span>
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-slate-800 pt-3.5">
                  {order.status === "pending" && (
                    <Button
                      className="w-full"
                      loading={updatingId === order._id}
                      onClick={() => advanceStatus(order._id, "preparing")}
                    >
                      <ChefHat className="h-4 w-4" />
                      <span>Start Preparing</span>
                    </Button>
                  )}
                  {order.status === "preparing" && (
                    <Button
                      variant="primary"
                      className="w-full bg-sky-700 hover:bg-sky-600"
                      loading={updatingId === order._id}
                      onClick={() => advanceStatus(order._id, "ready")}
                    >
                      <BellRing className="h-4 w-4" />
                      <span>Mark Ready to Serve</span>
                    </Button>
                  )}
                  {order.status === "ready" && (
                    <Button
                      variant="success"
                      className="w-full"
                      loading={updatingId === order._id}
                      onClick={() => advanceStatus(order._id, "served")}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Mark Served</span>
                    </Button>
                  )}
                  {order.status === "served" && (
                    <div className="flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {order.orderType === "takeaway" ||
                        order.tableNumber === 0
                          ? "Handed Over for Takeaway"
                          : `Delivered to Table ${order.tableNumber}`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
