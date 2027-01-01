"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  UtensilsCrossed,
  Clock,
  Award,
  MapPin,
  User,
  Phone,
  FileText,
  ArrowRight,
  Sparkles,
  Flame,
  Instagram,
  Camera,
  Star,
  ExternalLink,
  CheckCircle2,
  Receipt,
  Hash,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Drawer, Modal } from "@/components/ui/Modal";
import { OrderStatusBadge } from "@/components/ui/Badge";
import { DietaryMark } from "@/components/ui/DietaryMark";
import { DishImage } from "@/components/ui/DishImage";
import { EmptyState } from "@/components/ui/EmptyState";
import { ReviewUploadForm } from "@/components/customer/ReviewUploadForm";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, formatCurrency, formatElapsed } from "@/lib/format";
import type {
  DietaryType,
  MenuItemDTO,
  OrderDTO,
  OrderType,
  SettingsDTO,
  TableDTO,
} from "@/types";

export function CustomerMenuClient({
  settings,
  items,
  tables,
  guestOrders = [],
  initialMode = "dine_in",
  initialTable,
  dbError,
}: {
  settings: SettingsDTO;
  items: MenuItemDTO[];
  tables: TableDTO[];
  guestOrders?: OrderDTO[];
  initialMode?: OrderType;
  initialTable?: number;
  dbError?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [tablesState, setTablesState] = useState<TableDTO[]>(tables);
  const [recentOrders, setRecentOrders] = useState<OrderDTO[]>(guestOrders);
  const [orderType, setOrderType] = useState<OrderType>(initialMode);
  const [appendToTakeaway, setAppendToTakeaway] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [dietaryFilter, setDietaryFilter] = useState<"all" | DietaryType>("all");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activeDish, setActiveDish] = useState<MenuItemDTO | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [gallerySubmitted, setGallerySubmitted] = useState(false);
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);
  const [lookupOrderNumber, setLookupOrderNumber] = useState("");
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookingUp, setLookingUp] = useState(false);

  const [tableNumber, setTableNumber] = useState<string>(
    initialTable
      ? String(initialTable)
      : tables[0]
        ? String(tables[0].tableNumber)
        : ""
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!checkoutOpen) return;
    let active = true;
    fetch("/api/tables", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.tables)) {
          setTablesState(data.tables);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [checkoutOpen]);

  const selectedTableInfo = useMemo(
    () =>
      tablesState.find((t) => String(t.tableNumber) === String(tableNumber)),
    [tablesState, tableNumber]
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(items.map((i) => i.category)));
    return ["All", ...unique];
  }, [items]);

  const featuredItems = useMemo(
    () => items.filter((i) => i.featured),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory)
        return false;
      if (dietaryFilter !== "all" && item.dietary !== dietaryFilter)
        return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, selectedCategory, dietaryFilter, search]);

  const cartEntries = useMemo(() => {
    const itemMap = new Map(items.map((i) => [i._id, i]));
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const item = itemMap.get(id);
        return item ? { item, qty } : null;
      })
      .filter(Boolean) as Array<{ item: MenuItemDTO; qty: number }>;
  }, [cart, items]);

  const totalCount = cartEntries.reduce((sum, e) => sum + e.qty, 0);
  const subtotal = cartEntries.reduce(
    (sum, e) => sum + e.item.price * e.qty,
    0
  );

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.min(50, (prev[id] || 0) + delta);
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: nextQty };
    });
  };

  async function handleOrderLookup(e: React.FormEvent) {
    e.preventDefault();
    setLookingUp(true);
    try {
      const res = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: lookupOrderNumber.trim() || undefined,
          phone: lookupPhone.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Order not found.", "error");
        return;
      }
      if (Array.isArray(data.orders) && data.orders.length > 0) {
        setRecentOrders(data.orders);
        if (data.orders.length === 1) {
          setMyOrdersOpen(false);
          router.push(`/order/${data.orders[0]._id}`);
        } else {
          toast(`Found ${data.orders.length} matching orders.`, "success");
        }
      }
    } catch {
      toast("Network error while looking up order.", "error");
    } finally {
      setLookingUp(false);
    }
  }

  const contextOrders = useMemo(() => {
    const active = recentOrders.filter((o) =>
      ["pending", "preparing", "ready", "served"].includes(o.status)
    );
    if (orderType === "takeaway") {
      return active.filter(
        (o) => o.orderType === "takeaway" || o.tableNumber === 0
      );
    }
    const tbl = Number(tableNumber);
    if (!Number.isInteger(tbl) || tbl < 1) return [];
    return active.filter(
      (o) => o.orderType !== "takeaway" && o.tableNumber === tbl
    );
  }, [recentOrders, orderType, tableNumber]);

  const primaryRecentOrder = contextOrders[0] || null;
  const isAppendingOwnOrder = Boolean(
    primaryRecentOrder && (orderType === "dine_in" || appendToTakeaway)
  );

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (cartEntries.length === 0) return;

    let tbl = 0;
    if (orderType === "dine_in") {
      tbl = Number(tableNumber);
      if (!Number.isInteger(tbl) || tbl < 1 || tbl > 500) {
        toast("Please select a valid table number.", "error");
        return;
      }
    }

    if (!isAppendingOwnOrder) {
      if (customerName.trim().length < 2) {
        toast("Please enter your name (at least 2 characters).", "error");
        return;
      }
      const phoneDigits = customerPhone.replace(/\D/g, "");
      if (phoneDigits.length < 7 || phoneDigits.length > 15) {
        toast("Please enter a valid phone number (7-15 digits).", "error");
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderType,
          tableNumber: tbl,
          appendOrderId: isAppendingOwnOrder
            ? primaryRecentOrder?._id
            : undefined,
          customerName: isAppendingOwnOrder ? undefined : customerName.trim(),
          customerPhone: isAppendingOwnOrder ? undefined : customerPhone.trim(),
          notes: notes.trim(),
          items: cartEntries.map((entry) => ({
            menuItemId: entry.item._id,
            quantity: entry.qty,
          })),
          source: "customer_qr",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not place order.", "error");
        setSubmitting(false);
        return;
      }
      toast(
        data.appended
          ? `Added items to your running order ${data.order.orderNumber}.`
          : `Order ${data.order.orderNumber} sent to kitchen.`,
        "success"
      );
      router.push(`/order/${data.order._id}`);
    } catch {
      toast("Network error while placing order.", "error");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F6F5] pb-44 text-slate-900">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#DBE3DF] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#065F46] text-white shadow-xs">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-semibold leading-tight text-slate-900 sm:text-xl">
                {settings.hotelName}
              </h1>
              <p className="truncate text-[11px] text-slate-500">
                {settings.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Dine-In Table / Takeaway Switcher */}
            <div className="inline-flex items-center rounded-xl border border-[#DBE3DF] bg-[#F4F6F5] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  if (orderType === "dine_in") {
                    setCheckoutOpen(true);
                  } else {
                    setOrderType("dine_in");
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-all cursor-pointer",
                  orderType === "dine_in"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                <MapPin className="h-3.5 w-3.5 text-[#065F46]" />
                <span className="font-mono-tabular">
                  {tableNumber ? `Table ${tableNumber}` : "Dine-In"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setOrderType("takeaway")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-all cursor-pointer",
                  orderType === "takeaway"
                    ? "bg-[#065F46] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Takeaway</span>
              </button>
            </div>

            {/* My Order / Track Order Pill */}
            <button
              type="button"
              onClick={() => setMyOrdersOpen(true)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                primaryRecentOrder
                  ? "border-[#065F46]/35 bg-emerald-50 text-[#065F46] hover:bg-emerald-100/70"
                  : "border-[#DBE3DF] bg-white text-slate-700 hover:border-slate-300"
              )}
            >
              <Receipt className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {primaryRecentOrder
                  ? `My Order (${primaryRecentOrder.orderNumber})`
                  : "Track Order"}
              </span>
              <span className="sm:hidden">
                {primaryRecentOrder ? "My Order" : "Track"}
              </span>
            </button>
          </div>
        </div>

        {/* Search, Dietary & Category Bar */}
        <div className="mx-auto max-w-5xl border-t border-[#E9EEEC] px-4 py-2.5 sm:px-6">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes, drinks, desserts..."
                className="h-9 w-full rounded-xl border border-[#D4DDD8] bg-[#F4F6F5] pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#065F46] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {(["all", "veg", "vegan", "non-veg"] as const).map((diet) => (
                <button
                  key={diet}
                  type="button"
                  onClick={() => setDietaryFilter(diet)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-all cursor-pointer",
                    dietaryFilter === diet
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-[#DBE3DF] bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  {diet === "all"
                    ? "All"
                    : diet === "non-veg"
                      ? "Non-Veg"
                      : diet === "vegan"
                        ? "Vegan"
                        : "Veg"}
                </button>
              ))}
            </div>
          </div>

          <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer",
                  selectedCategory === cat
                    ? "bg-[#065F46] text-white shadow-xs"
                    : "bg-[#E9EEEC] text-slate-700 hover:bg-[#DCE4E0]"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
        {dbError && (
          <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            Database is not reachable right now. Ensure MongoDB is running and
            refresh this page.
          </div>
        )}

        {/* Engaging Welcome & Offer Banner */}
        <section className="mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#0F766E] p-5 text-white shadow-md sm:p-6 animate-fade-up">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-50 backdrop-blur-xs">
                <Sparkles className="h-3 w-3" />
                <span>Freshly Prepared to Order</span>
              </span>
              <h2 className="mt-2.5 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                Welcome to {settings.hotelName}
              </h2>
              <p className="mt-1 max-w-lg text-xs leading-relaxed text-emerald-100/90 sm:text-sm">
                Tap any dish to inspect details, customize your order, and send
                it straight to our kitchen{" "}
                <span className="font-semibold text-white">
                  {orderType === "takeaway"
                    ? "for Takeaway pickup"
                    : tableNumber
                      ? `from Table ${tableNumber}`
                      : "from your table"}
                </span>
                .
              </p>
            </div>

            {settings.reviewDiscountPercent > 0 && (
              <div className="shrink-0 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-xs sm:max-w-[220px]">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                  <Award className="h-4 w-4 shrink-0" />
                  <span>{settings.reviewDiscountPercent}% Guest Reward</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-emerald-50/90">
                  Upload a meal photo or video after ordering to unlock{" "}
                  {settings.reviewDiscountPercent}% off your bill.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Chef's Signature Carousel (shown on All + empty search) */}
        {selectedCategory === "All" &&
          dietaryFilter === "all" &&
          !search.trim() &&
          featuredItems.length > 0 && (
            <section className="mb-7 animate-fade-up">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-[#B45309]" />
                  <h3 className="text-sm font-bold tracking-tight text-slate-900">
                    Chef&apos;s Signatures
                  </h3>
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  Swipe to explore
                </span>
              </div>

              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
                {featuredItems.map((item) => {
                  const qty = cart[item._id] || 0;
                  return (
                    <div
                      key={`feat-${item._id}`}
                      className="group flex w-64 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[#DBE3DF] bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveDish(item)}
                        className="relative block w-full text-left cursor-pointer"
                      >
                        <DishImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-32 w-full"
                        />
                        <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-semibold text-amber-300 backdrop-blur-xs">
                          <Award className="h-3 w-3" />
                          Signature
                        </span>
                      </button>

                      <div className="flex flex-1 flex-col justify-between p-3.5">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <DietaryMark type={item.dietary} />
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              {item.category}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveDish(item)}
                            className="mt-1 block text-left text-sm font-semibold text-slate-900 hover:text-[#065F46] cursor-pointer"
                          >
                            {item.name}
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between pt-2">
                          <span className="font-mono-tabular text-sm font-bold text-slate-900">
                            {formatCurrency(
                              item.price,
                              settings.currencySymbol
                            )}
                          </span>
                          {qty === 0 ? (
                            <Button
                              size="sm"
                              onClick={() => updateQty(item._id, 1)}
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add
                            </Button>
                          ) : (
                            <div className="inline-flex items-center rounded-xl bg-[#065F46] text-white">
                              <button
                                type="button"
                                onClick={() => updateQty(item._id, -1)}
                                className="flex h-7 w-7 items-center justify-center rounded-l-xl hover:bg-[#064E3B] cursor-pointer"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="font-mono-tabular min-w-[20px] text-center text-xs font-semibold">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(item._id, 1)}
                                className="flex h-7 w-7 items-center justify-center rounded-r-xl hover:bg-[#064E3B] cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

        {/* Full Menu Grid */}
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold tracking-tight text-slate-900">
            {selectedCategory === "All" ? "Full Menu" : selectedCategory}
          </h3>
          <span className="text-xs text-slate-500">
            {filteredItems.length}{" "}
            {filteredItems.length === 1 ? "dish" : "dishes"}
          </span>
        </div>

        {filteredItems.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="No matching dishes"
            description="Try clearing your search or switching dietary and category filters."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedCategory("All");
                  setDietaryFilter("all");
                  setSearch("");
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filteredItems.map((item, idx) => {
              const qty = cart[item._id] || 0;
              return (
                <div
                  key={item._id}
                  style={{ animationDelay: `${Math.min(idx * 35, 280)}ms` }}
                  className={cn(
                    "group flex flex-col justify-between overflow-hidden rounded-2xl border bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md animate-fade-up",
                    qty > 0
                      ? "border-[#065F46]/60 ring-1 ring-[#065F46]/15"
                      : "border-[#DBE3DF] hover:border-slate-300"
                  )}
                >
                  <div className="flex gap-3.5 p-4">
                    <button
                      type="button"
                      onClick={() => setActiveDish(item)}
                      className="shrink-0 cursor-pointer"
                      aria-label={`View details for ${item.name}`}
                    >
                      <DishImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-24 w-24 rounded-xl border border-[#E9EEEC]"
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-2">
                          <DietaryMark type={item.dietary} />
                          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                            {item.category}
                          </span>
                        </div>
                        {item.featured && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                            <Award className="h-3 w-3" />
                            Pick
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveDish(item)}
                        className="mt-1.5 block text-left text-sm font-semibold text-slate-900 hover:text-[#065F46] cursor-pointer"
                      >
                        {item.name}
                      </button>

                      {item.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#F0F4F2] bg-[#FAFBFB] px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular text-base font-bold text-slate-900">
                        {formatCurrency(item.price, settings.currencySymbol)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        {item.prepTimeMins}m
                      </span>
                    </div>

                    {qty === 0 ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateQty(item._id, 1)}
                        className="border-[#065F46]/30 text-[#065F46] hover:bg-emerald-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add
                      </Button>
                    ) : (
                      <div className="inline-flex items-center rounded-xl border border-[#065F46] bg-[#065F46] text-white shadow-xs">
                        <button
                          type="button"
                          onClick={() => updateQty(item._id, -1)}
                          className="flex h-8 w-8 items-center justify-center rounded-l-xl hover:bg-[#064E3B] cursor-pointer"
                          aria-label={`Remove one ${item.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="font-mono-tabular min-w-[24px] text-center text-xs font-semibold">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item._id, 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-r-xl hover:bg-[#064E3B] cursor-pointer"
                          aria-label={`Add one ${item.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Fixed Bottom Dock: Cart Bar (when items > 0) + Persistent 3-Action Footer */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DBE3DF] bg-white/95 shadow-[0_-6px_24px_rgba(15,23,42,0.08)] backdrop-blur-md">
        {totalCount > 0 && (
          <div className="border-b border-[#E9EEEC] bg-white px-4 py-2.5 animate-slide-up">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    {totalCount} {totalCount === 1 ? "item" : "items"} ·{" "}
                    {orderType === "takeaway"
                      ? "Takeaway"
                      : tableNumber
                        ? `Table ${tableNumber}`
                        : "Dine-In"}
                  </p>
                  <p className="font-mono-tabular text-sm font-bold text-slate-900 sm:text-base">
                    {formatCurrency(subtotal, settings.currencySymbol)}
                  </p>
                </div>
              </div>
              <Button size="md" onClick={() => setCheckoutOpen(true)}>
                <span>Checkout</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        <div className="mx-auto grid max-w-5xl grid-cols-3 gap-2 px-3 py-2 sm:px-6">
          <a
            href={settings.instagramUrl || "https://www.instagram.com/"}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-center gap-2 rounded-xl border border-[#DBE3DF] bg-[#F4F6F5]/70 px-2.5 py-2 text-center transition-colors hover:border-[#065F46]/40 hover:bg-white sm:justify-between sm:px-3.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                <Instagram className="h-4 w-4" />
              </div>
              <div className="min-w-0 text-left">
                <p className="truncate text-xs font-semibold text-slate-900">
                  Instagram
                </p>
                <p className="hidden truncate text-[10px] text-slate-500 sm:block">
                  Follow & tag us
                </p>
              </div>
            </div>
            <ExternalLink className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-[#065F46] sm:block" />
          </a>

          <button
            type="button"
            onClick={() => {
              setGallerySubmitted(false);
              setGalleryOpen(true);
            }}
            className="group flex items-center justify-center gap-2 rounded-xl border border-[#065F46]/35 bg-emerald-50/70 px-2.5 py-2 text-center transition-colors hover:border-[#065F46] hover:bg-emerald-50 cursor-pointer sm:justify-between sm:px-3.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#065F46] text-white">
                <Camera className="h-4 w-4" />
              </div>
              <div className="min-w-0 text-left">
                <p className="truncate text-xs font-semibold text-slate-900">
                  Gallery
                </p>
                <p className="truncate text-[10px] font-medium text-[#065F46]">
                  {settings.reviewDiscountPercent}% off
                </p>
              </div>
            </div>
            <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-[#065F46] sm:block" />
          </button>

          <a
            href={settings.googleReviewUrl || "https://www.google.com/maps"}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-center gap-2 rounded-xl border border-[#DBE3DF] bg-[#F4F6F5]/70 px-2.5 py-2 text-center transition-colors hover:border-[#065F46]/40 hover:bg-white sm:justify-between sm:px-3.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                <Star className="h-4 w-4" />
              </div>
              <div className="min-w-0 text-left">
                <p className="truncate text-xs font-semibold text-slate-900">
                  Google
                </p>
                <p className="hidden truncate text-[10px] text-slate-500 sm:block">
                  Rate us on GMB
                </p>
              </div>
            </div>
            <ExternalLink className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-[#065F46] sm:block" />
          </a>
        </div>
      </div>

      {/* Dish Detail Preview Modal */}
      <Modal
        open={Boolean(activeDish)}
        onClose={() => setActiveDish(null)}
        title={activeDish?.name || "Dish Details"}
        subtitle={activeDish?.category}
      >
        {activeDish && (
          <div className="flex flex-col gap-4">
            <DishImage
              src={activeDish.imageUrl}
              alt={activeDish.name}
              className="h-52 w-full rounded-2xl border border-[#DBE3DF]"
            />
            <div className="flex items-center justify-between">
              <DietaryMark type={activeDish.dietary} showLabel />
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                Prep time ~{activeDish.prepTimeMins} mins
              </span>
            </div>
            {activeDish.description && (
              <p className="text-sm leading-relaxed text-slate-600">
                {activeDish.description}
              </p>
            )}
            <div className="flex items-center justify-between border-t border-[#E9EEEC] pt-4">
              <span className="font-mono-tabular text-xl font-bold text-slate-900">
                {formatCurrency(activeDish.price, settings.currencySymbol)}
              </span>
              <Button
                size="lg"
                onClick={() => {
                  updateQty(activeDish._id, 1);
                  toast(`Added ${activeDish.name} to order.`, "success");
                  setActiveDish(null);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>Add to Order</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* My Orders & DB Order Lookup Modal */}
      <Modal
        open={myOrdersOpen}
        onClose={() => setMyOrdersOpen(false)}
        title="Your Orders"
        subtitle="View your placed order status or find an order by Order # or Phone"
      >
        <div className="flex flex-col gap-5">
          {contextOrders.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {orderType === "takeaway"
                  ? "Your Active Takeaway Orders"
                  : `Active Order on Table ${tableNumber}`}
              </p>
              {contextOrders.map((ord) => (
                <Link
                  key={ord._id}
                  href={`/order/${ord._id}`}
                  onClick={() => setMyOrdersOpen(false)}
                  className="flex flex-col gap-2 rounded-2xl border border-[#DBE3DF] bg-[#F4F6F5] p-3.5 transition-colors hover:border-[#065F46]/50 hover:bg-emerald-50/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                        {ord.orderType === "takeaway" || ord.tableNumber === 0
                          ? "Takeaway"
                          : `Table ${ord.tableNumber}`}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-slate-800">
                        {ord.orderNumber}
                      </span>
                    </div>
                    <OrderStatusBadge status={ord.status} />
                  </div>
                  <p className="text-xs text-slate-600">
                    {ord.items
                      .map((i) => `${i.quantity}x ${i.name}`)
                      .join(", ")}
                  </p>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                    <span className="text-slate-500 font-normal">
                      {formatElapsed(ord.createdAt)}
                    </span>
                    <span className="font-mono-tabular inline-flex items-center gap-1 text-[#065F46]">
                      {formatCurrency(ord.finalTotal, settings.currencySymbol)}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}

          <form
            onSubmit={handleOrderLookup}
            className="flex flex-col gap-3 border-t border-[#E9EEEC] pt-4"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Find Order by Order # or Phone
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Order Number"
                value={lookupOrderNumber}
                onChange={(e) => setLookupOrderNumber(e.target.value)}
                placeholder="e.g. ORD-1001"
                leftIcon={<Hash className="h-3.5 w-3.5" />}
              />
              <Input
                label="Phone Number"
                type="tel"
                value={lookupPhone}
                onChange={(e) => setLookupPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                leftIcon={<Phone className="h-3.5 w-3.5" />}
              />
            </div>
            <Button type="submit" variant="outline" loading={lookingUp}>
              Find My Order
            </Button>
          </form>
        </div>
      </Modal>

      {/* Gallery Photo & Video Review Modal */}
      <Modal
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        title="Share Photo or Video Review"
        subtitle={`Upload a photo or video directly to management for ${settings.reviewDiscountPercent}% off`}
      >
        {gallerySubmitted ? (
          <div className="flex flex-col items-center py-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-[#065F46]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              Review Submitted
            </h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              Your photo or video has been sent to our manager for approval.
              Once approved, the {settings.reviewDiscountPercent}% discount
              applies to your table bill.
            </p>
            <Button
              className="mt-5"
              onClick={() => setGalleryOpen(false)}
            >
              Done
            </Button>
          </div>
        ) : (
          <ReviewUploadForm
            discountPercent={settings.reviewDiscountPercent}
            tables={tablesState}
            defaultTableNumber={tableNumber}
            defaultOrderType={orderType}
            onSubmitted={() => setGallerySubmitted(true)}
          />
        )}
      </Modal>

      {/* Checkout Drawer */}
      <Drawer
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title={
          orderType === "takeaway"
            ? "Complete Takeaway Order"
            : "Complete Your Table Order"
        }
        subtitle={
          orderType === "takeaway"
            ? "Confirm your dishes and contact details for counter pickup"
            : "Confirm your dishes, table number, and contact details"
        }
      >
        <form onSubmit={handlePlaceOrder} className="flex flex-col gap-5">
          {cartEntries.length > 0 ? (
            <div className="rounded-2xl border border-[#E9EEEC] bg-[#F4F6F5] p-3.5">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Order Summary
              </p>
              <div className="flex flex-col gap-2.5">
                {cartEntries.map(({ item, qty }) => (
                  <div
                    key={item._id}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <DietaryMark type={item.dietary} />
                      <span className="truncate font-medium text-slate-900">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="inline-flex items-center rounded-lg border border-[#D4DDD8] bg-white">
                        <button
                          type="button"
                          onClick={() => updateQty(item._id, -1)}
                          className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-tabular px-1.5 text-xs font-semibold">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item._id, 1)}
                          className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="font-mono-tabular w-16 text-right text-xs font-semibold text-slate-800">
                        {formatCurrency(
                          item.price * qty,
                          settings.currencySymbol
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#DBE3DF] pt-3 text-sm font-bold text-slate-900">
                <span>Subtotal</span>
                <span className="font-mono-tabular">
                  {formatCurrency(subtotal, settings.currencySymbol)}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#DBE3DF] bg-[#F4F6F5] p-4 text-xs text-slate-600">
              Select your table below, then add dishes from the menu to place
              your order.
            </div>
          )}

          {/* Order Mode Switcher inside Checkout */}
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#DBE3DF] bg-[#F4F6F5] p-1">
            <button
              type="button"
              onClick={() => setOrderType("dine_in")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer",
                orderType === "dine_in"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <MapPin className="h-3.5 w-3.5 text-[#065F46]" />
              <span>Dine-In (Table)</span>
            </button>
            <button
              type="button"
              onClick={() => setOrderType("takeaway")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer",
                orderType === "takeaway"
                  ? "bg-[#065F46] text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Takeaway</span>
            </button>
          </div>

          {orderType === "takeaway" ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3 rounded-xl border border-[#065F46]/25 bg-emerald-50/50 px-3.5 py-3 text-xs text-slate-700">
                <ShoppingBag className="h-4 w-4 shrink-0 text-[#065F46]" />
                <div>
                  <p className="font-semibold text-slate-900">
                    Takeaway Counter Pickup
                  </p>
                  <p className="text-slate-600">
                    No table reservation required. Your order goes directly to
                    our kitchen for packing.
                  </p>
                </div>
              </div>

              {primaryRecentOrder && (
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#DBE3DF] bg-[#F4F6F5] p-1">
                  <button
                    type="button"
                    onClick={() => setAppendToTakeaway(true)}
                    className={cn(
                      "rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer",
                      appendToTakeaway
                        ? "bg-white text-[#065F46] shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    Add to {primaryRecentOrder.orderNumber}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppendToTakeaway(false)}
                    className={cn(
                      "rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer",
                      !appendToTakeaway
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    New Takeaway Order
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {tablesState.length > 0 ? (
                <Select
                  label="Table Number"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  required
                >
                  <option value="">Select your table</option>
                  {tablesState.map((t) => (
                    <option key={t._id} value={String(t.tableNumber)}>
                      Table {t.tableNumber} — {t.label} ({t.capacity} seats)
                      {t.occupied ? " · Occupied" : ""}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  label="Table Number"
                  type="number"
                  min={1}
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder="e.g. 5"
                  leftIcon={<MapPin className="h-4 w-4" />}
                  required
                />
              )}

              {selectedTableInfo?.occupied && !isAppendingOwnOrder && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
                  <span className="font-semibold">
                    Table {selectedTableInfo.tableNumber} is currently occupied.
                  </span>{" "}
                  To add items to your running table order, enter the same phone
                  number used for the original order; otherwise please select
                  your own table.
                </div>
              )}
            </>
          )}

          {isAppendingOwnOrder && primaryRecentOrder && (
            <div className="rounded-2xl border border-[#065F46]/30 bg-emerald-50/60 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#065F46]">
                  Adding to Your Running Order ({primaryRecentOrder.orderNumber})
                </span>
                <OrderStatusBadge status={primaryRecentOrder.status} />
              </div>
              <ul className="mt-2 flex flex-col gap-1 text-slate-700">
                {primaryRecentOrder.items.map((item, idx) => (
                  <li
                    key={`${item.menuItemId}-${idx}`}
                    className="flex items-center justify-between"
                  >
                    <span>
                      <span className="font-mono-tabular font-semibold">
                        {item.quantity}x
                      </span>{" "}
                      {item.name}
                    </span>
                    <span className="font-mono-tabular">
                      {formatCurrency(
                        item.price * item.quantity,
                        settings.currencySymbol
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex items-center justify-between border-t border-emerald-200/80 pt-2 font-bold text-slate-900">
                <span>Current Bill</span>
                <span className="font-mono-tabular">
                  {formatCurrency(
                    primaryRecentOrder.finalTotal,
                    settings.currencySymbol
                  )}
                </span>
              </div>
            </div>
          )}

          {cartEntries.length > 0 && (
            <>
              {!isAppendingOwnOrder && (
                <>
                  <Input
                    label="Your Name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter your full name"
                    leftIcon={<User className="h-4 w-4" />}
                    required
                  />

                  <Input
                    label="Phone Number"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    leftIcon={<Phone className="h-4 w-4" />}
                    required
                  />
                </>
              )}

              <Textarea
                label="Kitchen Notes (Optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Spice preference, allergies, or serving order..."
              />

              <Button
                type="submit"
                size="lg"
                loading={submitting}
                disabled={cartEntries.length === 0}
              >
                <FileText className="h-4 w-4" />
                <span>
                  {isAppendingOwnOrder && primaryRecentOrder
                    ? `Add Items to ${primaryRecentOrder.orderNumber} (+${formatCurrency(subtotal, settings.currencySymbol)})`
                    : `Place Order (${formatCurrency(subtotal, settings.currencySymbol)})`}
                </span>
              </Button>
            </>
          )}
        </form>
      </Drawer>
    </div>
  );
}
