"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Minus,
  Search,
  Trash2,
  ClipboardList,
  RefreshCw,
  User,
  Phone,
  MapPin,
  Receipt,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Card, CardContent } from "@/components/ui/Card";
import { Drawer } from "@/components/ui/Modal";
import { OrderStatusBadge, DiscountStatusBadge } from "@/components/ui/Badge";
import { DietaryMark } from "@/components/ui/DietaryMark";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, formatCurrency, formatElapsed, formatTime } from "@/lib/format";
import type {
  MenuItemDTO,
  OrderDTO,
  OrderStatus,
  SettingsDTO,
  TableDTO,
} from "@/types";

const STATUS_OPTIONS: OrderStatus[] = [
  "pending",
  "preparing",
  "ready",
  "served",
  "paid",
  "cancelled",
];

const ACTIVE_STATUSES: OrderStatus[] = [
  "pending",
  "preparing",
  "ready",
  "served",
];

function findActiveOrderId(
  tableNum: number,
  ordersList: OrderDTO[],
  preferredOrderId?: string
): string {
  const active = ordersList.filter(
    (o) =>
      o.orderType !== "takeaway" &&
      o.tableNumber === tableNum &&
      ACTIVE_STATUSES.includes(o.status)
  );
  if (active.length === 0) return "";
  if (preferredOrderId && active.some((o) => o._id === preferredOrderId)) {
    return preferredOrderId;
  }
  return active[0]._id;
}

export function AdminOrdersClient({
  initialOrders,
  menuItems,
  tables,
  settings,
  initialTableParam,
  initialOrderIdParam,
  openNewOnLoad,
}: {
  initialOrders: OrderDTO[];
  menuItems: MenuItemDTO[];
  tables: TableDTO[];
  settings: SettingsDTO;
  initialTableParam?: number;
  initialOrderIdParam?: string;
  openNewOnLoad?: boolean;
}) {
  const { toast } = useToast();
  const [orders, setOrders] = useState<OrderDTO[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const initialPosTableStr = initialTableParam
    ? String(initialTableParam)
    : tables[0]
      ? String(tables[0].tableNumber)
      : "1";

  const [drawerOpen, setDrawerOpen] = useState(Boolean(openNewOnLoad));
  const [posTable, setPosTable] = useState<string>(initialPosTableStr);
  const [appendOrderId, setAppendOrderId] = useState<string>(() =>
    findActiveOrderId(
      Number(initialPosTableStr),
      initialOrders,
      initialOrderIdParam
    )
  );
  const [loadingTableOrder, setLoadingTableOrder] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [posSearch, setPosSearch] = useState("");
  const [posCart, setPosCart] = useState<Record<string, number>>({});
  const [creating, setCreating] = useState(false);

  async function refreshOrders() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/orders");
      const data = await res.json();
      if (res.ok && data.orders) setOrders(data.orders);
    } finally {
      setRefreshing(false);
    }
  }

  const activeOrdersForSelectedTable = useMemo(() => {
    const tbl = Number(posTable);
    if (!Number.isInteger(tbl)) return [];
    return orders.filter(
      (o) =>
        o.tableNumber === tbl && ACTIVE_STATUSES.includes(o.status)
    );
  }, [orders, posTable]);

  const selectedActiveOrder = useMemo(
    () =>
      activeOrdersForSelectedTable.find((o) => o._id === appendOrderId) ||
      activeOrdersForSelectedTable[0] ||
      null,
    [activeOrdersForSelectedTable, appendOrderId]
  );

  useEffect(() => {
    if (!drawerOpen) return;
    const tbl = Number(posTable);
    if (!Number.isInteger(tbl) || tbl < 1) return;

    let cancelled = false;
    async function syncActiveTableOrders() {
      setLoadingTableOrder(true);
      try {
        const res = await fetch(
          `/api/orders?tableNumber=${tbl}&activeOnly=true`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !Array.isArray(data.orders)) return;

        const fetchedActive = data.orders as OrderDTO[];
        setOrders((prev) => {
          const map = new Map(prev.map((o) => [o._id, o]));
          for (const fo of fetchedActive) {
            map.set(fo._id, fo);
          }
          return Array.from(map.values()).sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });

        setAppendOrderId((currentId) =>
          findActiveOrderId(
            tbl,
            fetchedActive,
            currentId || initialOrderIdParam
          )
        );
      } catch {
        // silent fallback to already-loaded orders
      } finally {
        if (!cancelled) setLoadingTableOrder(false);
      }
    }

    syncActiveTableOrders();
    return () => {
      cancelled = true;
    };
  }, [drawerOpen, posTable, initialOrderIdParam]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (q) {
        const matches =
          o.orderNumber.toLowerCase().includes(q) ||
          ((o.orderType === "takeaway" || o.tableNumber === 0) &&
            "takeaway".includes(q)) ||
          (o.tableNumber > 0 && `table ${o.tableNumber}`.includes(q)) ||
          (o.tableNumber > 0 && String(o.tableNumber) === q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [orders, statusFilter, search]);

  const filteredMenu = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return menuItems.filter(
      (m) =>
        m.available &&
        (!q ||
          m.name.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q))
    );
  }, [menuItems, posSearch]);

  const posTotal = useMemo(() => {
    const map = new Map(menuItems.map((m) => [m._id, m]));
    return Object.entries(posCart).reduce((sum, [id, qty]) => {
      const item = map.get(id);
      return item ? sum + item.price * qty : sum;
    }, 0);
  }, [posCart, menuItems]);

  function updatePosQty(id: string, delta: number) {
    setPosCart((prev) => {
      const next = (prev[id] || 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  }

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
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
      toast(`Order updated to ${nextStatus}.`, "success");
    } catch {
      toast("Network error while updating order.", "error");
    }
  }

  async function handleDeleteOrder(orderId: string) {
    try {
      const res = await fetch(`/api/orders/${orderId}`, { method: "DELETE" });
      if (!res.ok) {
        toast("Could not delete order.", "error");
        return;
      }
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
      toast("Order deleted.", "info");
    } catch {
      toast("Network error.", "error");
    }
  }

  async function handleCreateAdminOrder(e: React.FormEvent) {
    e.preventDefault();
    const itemsPayload = Object.entries(posCart)
      .filter(([, qty]) => qty > 0)
      .map(([menuItemId, quantity]) => ({ menuItemId, quantity }));

    if (itemsPayload.length === 0) {
      toast("Select at least one menu item.", "error");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableNumber: Number(posTable),
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          notes: notes.trim(),
          items: itemsPayload,
          source: "admin",
          appendOrderId: selectedActiveOrder?._id || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not create order.", "error");
        setCreating(false);
        return;
      }

      if (selectedActiveOrder) {
        setOrders((prev) =>
          prev.map((o) => (o._id === data.order._id ? data.order : o))
        );
        toast(`Items added to ${data.order.orderNumber}.`, "success");
      } else {
        setOrders((prev) => [data.order, ...prev]);
        toast(`Created order ${data.order.orderNumber}.`, "success");
      }

      setPosCart({});
      setCustomerName("");
      setCustomerPhone("");
      setNotes("");
      setAppendOrderId(data.order._id);
      setDrawerOpen(false);
    } catch {
      toast("Network error.", "error");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Orders & Desk POS
          </h1>
          <p className="text-xs text-slate-500">
            Track live table orders, settle bills, or add items from the admin
            desk
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={refreshOrders} loading={refreshing}>
            <RefreshCw className="h-4 w-4" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            onClick={() => {
              setAppendOrderId(findActiveOrderId(Number(posTable), orders));
              setDrawerOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Add Order for Table</span>
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, table, guest..."
              className="h-9 w-full rounded-xl border border-[#D4DDD8] bg-[#F4F6F5] pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#065F46] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            {["all", ...STATUS_OPTIONS].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold capitalize whitespace-nowrap transition-colors cursor-pointer",
                  statusFilter === status
                    ? "bg-[#065F46] text-white"
                    : "bg-[#E9EEEC] text-slate-600 hover:bg-[#DCE4E0]"
                )}
              >
                {status}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {filteredOrders.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No orders match this filter"
          description="Try clearing the search bar or add a new table order directly."
        />
      ) : (
        <div className="grid gap-4">
          {filteredOrders.map((order) => (
            <Card key={order._id} className="hover:shadow-sm">
              <CardContent className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E9EEEC] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "font-mono-tabular rounded-lg px-2.5 py-1 text-xs font-bold text-white",
                          order.orderType === "takeaway" ||
                            order.tableNumber === 0
                            ? "bg-[#065F46]"
                            : "bg-slate-900"
                        )}
                      >
                        {order.orderType === "takeaway" ||
                        order.tableNumber === 0
                          ? "Takeaway"
                          : `Table ${order.tableNumber}`}
                      </span>
                      <span className="font-mono-tabular text-sm font-semibold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <OrderStatusBadge status={order.status} />
                      <DiscountStatusBadge
                        status={order.discountStatus}
                        percent={order.discountPercent}
                      />
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-500">
                        {order.source === "admin" ? "Desk POS" : "QR Scan"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">
                        {order.customerName}
                      </span>{" "}
                      ({order.customerPhone}) — {formatTime(order.createdAt)} (
                      {formatElapsed(order.createdAt)})
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Select
                      size="sm"
                      align="right"
                      value={order.status}
                      onChange={(e) =>
                        handleStatusChange(
                          order._id,
                          e.target.value as OrderStatus
                        )
                      }
                      className="min-w-[124px]"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </Select>
                    <button
                      type="button"
                      onClick={() => handleDeleteOrder(order._id)}
                      aria-label={`Delete ${order.orderNumber}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4DDD8] text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <div className="md:col-span-2">
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {order.items.map((item, idx) => (
                        <div
                          key={`${item.menuItemId}-${idx}`}
                          className="flex items-center justify-between rounded-xl bg-[#F4F6F5] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <DietaryMark type={item.dietary} />
                            <span className="font-mono-tabular font-semibold text-slate-500">
                              {item.quantity}x
                            </span>
                            <span className="truncate font-medium text-slate-900">
                              {item.name}
                            </span>
                          </div>
                          <span className="font-mono-tabular font-semibold text-slate-700">
                            {formatCurrency(
                              item.price * item.quantity,
                              settings.currencySymbol
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                    {order.notes && (
                      <p className="mt-2.5 text-xs text-amber-800">
                        Note: {order.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col justify-center rounded-xl border border-[#E9EEEC] bg-[#F4F6F5] p-3.5 text-xs">
                    <div className="flex justify-between text-slate-500">
                      <span>Subtotal</span>
                      <span className="font-mono-tabular">
                        {formatCurrency(
                          order.subtotal,
                          settings.currencySymbol
                        )}
                      </span>
                    </div>
                    {order.discountAmount > 0 && (
                      <div className="mt-1 flex justify-between font-medium text-emerald-700">
                        <span>Discount ({order.discountPercent}%)</span>
                        <span className="font-mono-tabular">
                          -
                          {formatCurrency(
                            order.discountAmount,
                            settings.currencySymbol
                          )}
                        </span>
                      </div>
                    )}
                    <div className="mt-2 flex justify-between border-t border-[#DBE3DF] pt-2 text-sm font-bold text-slate-900">
                      <span>Final Bill</span>
                      <span className="font-mono-tabular">
                        {formatCurrency(
                          order.finalTotal,
                          settings.currencySymbol
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          selectedActiveOrder
            ? `Add Items to Table ${posTable}`
            : `New Order for Table ${posTable}`
        }
        subtitle={
          selectedActiveOrder
            ? `Appending dishes to running order ${selectedActiveOrder.orderNumber}`
            : "Table is vacant — create a brand-new order"
        }
      >
        <form onSubmit={handleCreateAdminOrder} className="flex flex-col gap-4">
          <Select
            label="Table Number"
            value={posTable}
            onChange={(e) => {
              const nextTbl = e.target.value;
              setPosTable(nextTbl);
              setAppendOrderId(findActiveOrderId(Number(nextTbl), orders));
            }}
            required
          >
            {tables.length > 0 ? (
              tables.map((t) => (
                <option key={t._id} value={String(t.tableNumber)}>
                  Table {t.tableNumber} — {t.label}
                </option>
              ))
            ) : (
              <option value="1">Table 1</option>
            )}
          </Select>

          {loadingTableOrder && (
            <div className="flex items-center gap-2 rounded-xl border border-[#DBE3DF] bg-[#F4F6F5] px-3.5 py-2.5 text-xs text-slate-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#065F46]" />
              <span>Checking running order on Table {posTable}...</span>
            </div>
          )}

          {selectedActiveOrder ? (
            <div className="rounded-2xl border border-[#065F46]/30 bg-emerald-50/50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-[#065F46]" />
                  <span className="font-mono-tabular text-xs font-bold text-slate-900">
                    {selectedActiveOrder.orderNumber}
                  </span>
                </div>
                <OrderStatusBadge status={selectedActiveOrder.status} />
              </div>

              <p className="mt-1.5 text-xs text-slate-600">
                Guest:{" "}
                <span className="font-semibold text-slate-900">
                  {selectedActiveOrder.customerName}
                </span>{" "}
                ({selectedActiveOrder.customerPhone})
              </p>

              {activeOrdersForSelectedTable.length > 1 && (
                <div className="mt-2.5">
                  <Select
                    label="Select Running Order"
                    size="sm"
                    value={selectedActiveOrder._id}
                    onChange={(e) => setAppendOrderId(e.target.value)}
                  >
                    {activeOrdersForSelectedTable.map((o) => (
                      <option key={o._id} value={o._id}>
                        {o.orderNumber} — {o.customerName} (
                        {formatCurrency(o.finalTotal, settings.currencySymbol)})
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div className="mt-3 border-t border-emerald-200/70 pt-2.5">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#065F46]">
                  Currently Ordered Items
                </p>
                <ul className="flex flex-col gap-1 text-xs text-slate-700">
                  {selectedActiveOrder.items.map((item, idx) => (
                    <li
                      key={`${item.menuItemId}-${idx}`}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        <span className="font-mono-tabular font-semibold text-slate-900">
                          {item.quantity}x
                        </span>{" "}
                        {item.name}
                      </span>
                      <span className="font-mono-tabular shrink-0 font-medium text-slate-700">
                        {formatCurrency(
                          item.price * item.quantity,
                          settings.currencySymbol
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-center justify-between border-t border-emerald-200/70 pt-2 text-xs font-bold text-slate-900">
                  <span>Current Running Bill</span>
                  <span className="font-mono-tabular">
                    {formatCurrency(
                      selectedActiveOrder.finalTotal,
                      settings.currencySymbol
                    )}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Guest Name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in Guest"
                leftIcon={<User className="h-3.5 w-3.5" />}
              />
              <Input
                label="Phone (Optional)"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Walk-in"
                leftIcon={<Phone className="h-3.5 w-3.5" />}
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Select Menu Items
            </label>
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={posSearch}
                onChange={(e) => setPosSearch(e.target.value)}
                placeholder="Filter menu..."
                className="h-9 w-full rounded-xl border border-[#D4DDD8] bg-[#F4F6F5] pr-3 pl-8 text-xs focus:border-[#065F46] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="max-h-60 overflow-y-auto rounded-xl border border-[#DBE3DF] divide-y divide-[#E9EEEC]">
              {filteredMenu.map((item) => {
                const qty = posCart[item._id] || 0;
                return (
                  <div
                    key={item._id}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <DietaryMark type={item.dietary} />
                        <span className="truncate font-semibold text-slate-900">
                          {item.name}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-slate-500">
                        {formatCurrency(item.price, settings.currencySymbol)}
                      </span>
                    </div>
                    <div className="inline-flex items-center rounded-lg border border-[#D4DDD8] bg-white">
                      <button
                        type="button"
                        onClick={() => updatePosQty(item._id, -1)}
                        className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="font-mono-tabular min-w-[22px] text-center font-semibold">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updatePosQty(item._id, 1)}
                        className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Textarea
            label="Order Notes (Optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Special kitchen instructions..."
          />

          <div className="flex flex-col gap-1.5 rounded-xl border border-[#DBE3DF] bg-[#F4F6F5] px-4 py-3 text-sm font-bold text-slate-900">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#065F46]" />
                {selectedActiveOrder
                  ? "New Items to Add"
                  : `Table ${posTable} Total`}
              </span>
              <span className="font-mono-tabular">
                {formatCurrency(posTotal, settings.currencySymbol)}
              </span>
            </div>
            {selectedActiveOrder && posTotal > 0 && (
              <div className="flex items-center justify-between border-t border-[#DBE3DF] pt-1.5 text-xs font-semibold text-[#065F46]">
                <span>Updated Running Total</span>
                <span className="font-mono-tabular">
                  {(() => {
                    const nextSubtotal = selectedActiveOrder.subtotal + posTotal;
                    const nextDiscount =
                      selectedActiveOrder.discountStatus === "approved"
                        ? Math.round(
                            (nextSubtotal * selectedActiveOrder.discountPercent) /
                              100
                          )
                        : 0;
                    return formatCurrency(
                      Math.max(0, nextSubtotal - nextDiscount),
                      settings.currencySymbol
                    );
                  })()}
                </span>
              </div>
            )}
          </div>

          <Button type="submit" size="lg" loading={creating}>
            {selectedActiveOrder
              ? `Add Items to ${selectedActiveOrder.orderNumber}`
              : "Submit New Table Order"}
          </Button>
        </form>
      </Drawer>
    </div>
  );
}
