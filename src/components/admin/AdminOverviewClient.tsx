"use client";

import React from "react";
import Link from "next/link";
import {
  ClipboardList,
  IndianRupee,
  Armchair,
  MessageSquareHeart,
  Plus,
  ArrowRight,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { OrderStatusBadge, DiscountStatusBadge } from "@/components/ui/Badge";
import { cn, formatCurrency, formatElapsed } from "@/lib/format";
import type { OrderDTO, SettingsDTO, TableDTO } from "@/types";

export function AdminOverviewClient({
  orders,
  tables,
  pendingReviewsCount,
  settings,
}: {
  orders: OrderDTO[];
  tables: TableDTO[];
  pendingReviewsCount: number;
  settings: SettingsDTO;
}) {
  const activeOrders = orders.filter((o) =>
    ["pending", "preparing", "ready", "served"].includes(o.status)
  );

  const revenueOrders = orders.filter((o) => o.status !== "cancelled");
  const totalRevenue = revenueOrders.reduce((sum, o) => sum + o.finalTotal, 0);

  const activeByTable = new Map<number, OrderDTO[]>();
  for (const order of activeOrders) {
    if (order.orderType === "takeaway" || order.tableNumber < 1) continue;
    const existing = activeByTable.get(order.tableNumber) || [];
    existing.push(order);
    activeByTable.set(order.tableNumber, existing);
  }

  const occupiedCount = activeByTable.size;

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Floor & Revenue Overview
          </h1>
          <p className="text-xs text-slate-500">
            Real-time snapshot across tables, kitchen orders, and guest reviews
          </p>
        </div>
        <Link
          href="/admin/orders?new=1"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#065F46] px-4 text-sm font-medium text-white transition-all hover:bg-[#064E3B] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Table Order</span>
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Card className="hover:shadow-md">
          <CardContent className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Active Orders
              </p>
              <p className="font-mono-tabular mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl">
                {activeOrders.length}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-800 sm:h-11 sm:w-11">
              <ClipboardList className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md">
          <CardContent className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Tracked Revenue
              </p>
              <p className="font-mono-tabular mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl">
                {formatCurrency(totalRevenue, settings.currencySymbol)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 sm:h-11 sm:w-11">
              <IndianRupee className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md">
          <CardContent className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Occupied Tables
              </p>
              <p className="font-mono-tabular mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl">
                {occupiedCount} / {tables.length}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-800 sm:h-11 sm:w-11">
              <Armchair className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Link href="/admin/reviews" className="block">
          <Card className="h-full transition-all hover:border-[#065F46]/40 hover:shadow-md">
            <CardContent className="flex items-center justify-between p-4 sm:p-5">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Pending Reviews
                </p>
                <p className="font-mono-tabular mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl">
                  {pendingReviewsCount}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#065F46] sm:h-11 sm:w-11">
                <MessageSquareHeart className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Floor Map */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Live Table Floor</CardTitle>
            <p className="text-xs text-slate-500">
              Tap any table to view orders or add items from the desk
            </p>
          </div>
          <Link
            href="/admin/tables"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#065F46] hover:underline"
          >
            <span>Tables & QR</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {tables.map((t) => {
              const tblOrders = activeByTable.get(t.tableNumber) || [];
              const isOccupied = tblOrders.length > 0;
              const tblTotal = tblOrders.reduce(
                (sum, o) => sum + o.finalTotal,
                0
              );

              return (
                <Link
                  key={t._id}
                  href={
                    isOccupied
                      ? `/admin/orders?table=${t.tableNumber}&orderId=${tblOrders[0]._id}&new=1`
                      : `/admin/orders?table=${t.tableNumber}&new=1`
                  }
                  className={cn(
                    "flex flex-col justify-between rounded-2xl border p-3.5 transition-all duration-200 hover:-translate-y-0.5 sm:p-4",
                    isOccupied
                      ? "border-[#065F46]/40 bg-emerald-50/40 hover:border-[#065F46]"
                      : "border-[#DBE3DF] bg-[#F4F6F5] hover:border-slate-400"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-tabular text-sm font-bold text-slate-900">
                      Table {t.tableNumber}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        isOccupied
                          ? "bg-[#065F46] text-white"
                          : "bg-slate-200/80 text-slate-600"
                      )}
                    >
                      {isOccupied ? (
                        <>
                          <Clock className="h-2.5 w-2.5" />
                          <span>Active</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          <span>Open</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {t.label} ({t.capacity} seats)
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-[#DBE3DF] pt-2.5 text-xs">
                    {isOccupied ? (
                      <>
                        <span className="text-slate-600">
                          {tblOrders.length}{" "}
                          {tblOrders.length === 1 ? "order" : "orders"}
                        </span>
                        <span className="font-mono-tabular font-bold text-slate-900">
                          {formatCurrency(tblTotal, settings.currencySymbol)}
                        </span>
                      </>
                    ) : (
                      <span className="font-medium text-[#065F46]">
                        + Add Order
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Recent Orders (Cards on mobile, Table on desktop) */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Orders</CardTitle>
            <p className="text-xs text-slate-500">
              Latest customer QR and desk-created orders
            </p>
          </div>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#065F46] hover:underline"
          >
            <span>All Orders</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {/* Mobile Card List */}
          <div className="divide-y divide-[#E9EEEC] md:hidden">
            {orders.slice(0, 8).map((order) => (
              <div key={order._id} className="flex flex-col gap-2 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "font-mono-tabular rounded-md px-2 py-0.5 text-xs font-semibold",
                        order.orderType === "takeaway" ||
                          order.tableNumber === 0
                          ? "bg-[#065F46] text-white"
                          : "bg-slate-900 text-white"
                      )}
                    >
                      {order.orderType === "takeaway" ||
                      order.tableNumber === 0
                        ? "Takeaway"
                        : `Table ${order.tableNumber}`}
                    </span>
                    <span className="font-mono-tabular text-xs font-semibold text-slate-700">
                      {order.orderNumber}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-slate-900">
                    {formatCurrency(order.finalTotal, settings.currencySymbol)}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {order.customerName} —{" "}
                  {order.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <OrderStatusBadge status={order.status} />
                  <DiscountStatusBadge
                    status={order.discountStatus}
                    percent={order.discountPercent}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E9EEEC] bg-[#F4F6F5] text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Table</th>
                  <th className="px-5 py-3">Guest</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EEEC]">
                {orders.slice(0, 8).map((order) => (
                  <tr key={order._id} className="hover:bg-[#F4F6F5]/70">
                    <td className="px-5 py-3.5">
                      <span className="font-mono-tabular font-semibold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <p className="text-[11px] text-slate-400">
                        {formatElapsed(order.createdAt)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-mono-tabular font-semibold text-slate-800">
                      {order.orderType === "takeaway" ||
                      order.tableNumber === 0
                        ? "Takeaway"
                        : `Table ${order.tableNumber}`}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">
                        {order.customerName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {order.customerPhone}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {order.items
                        .map((i) => `${i.quantity}x ${i.name}`)
                        .join(", ")}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <OrderStatusBadge status={order.status} />
                        <DiscountStatusBadge
                          status={order.discountStatus}
                          percent={order.discountPercent}
                        />
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono-tabular font-semibold text-slate-900">
                      {formatCurrency(
                        order.finalTotal,
                        settings.currencySymbol
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
