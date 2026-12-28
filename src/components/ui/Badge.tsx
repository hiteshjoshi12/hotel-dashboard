import React from "react";
import {
  Clock,
  ChefHat,
  BellRing,
  CheckCircle2,
  Receipt,
  XCircle,
  Sparkles,
  Hourglass,
  Ban,
} from "lucide-react";
import { cn } from "@/lib/format";
import type { DiscountStatus, OrderStatus, ReviewStatus } from "@/types";

type BadgeVariant =
  | "default"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "accent"
  | "outline";

const badgeVariants: Record<BadgeVariant, string> = {
  default: "bg-slate-100 text-slate-700 border-slate-200",
  success: "bg-emerald-50 text-emerald-800 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-rose-50 text-rose-800 border-rose-200",
  info: "bg-sky-50 text-sky-800 border-sky-200",
  accent: "bg-teal-50 text-[#065F46] border-teal-200",
  outline: "bg-white text-slate-700 border-[#D4DDD8]",
};

export function Badge({
  variant = "default",
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        badgeVariants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

const orderStatusConfig: Record<
  OrderStatus,
  {
    label: string;
    variant: BadgeVariant;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  pending: { label: "Pending", variant: "warning", icon: Clock },
  preparing: { label: "Preparing", variant: "info", icon: ChefHat },
  ready: { label: "Ready", variant: "accent", icon: BellRing },
  served: { label: "Served", variant: "success", icon: CheckCircle2 },
  paid: { label: "Paid", variant: "default", icon: Receipt },
  cancelled: { label: "Cancelled", variant: "danger", icon: XCircle },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cfg = orderStatusConfig[status] || orderStatusConfig.pending;
  const Icon = cfg.icon;
  return (
    <Badge variant={cfg.variant}>
      <Icon className="h-3 w-3 shrink-0" />
      <span>{cfg.label}</span>
    </Badge>
  );
}

export function DiscountStatusBadge({
  status,
  percent,
}: {
  status: DiscountStatus | ReviewStatus;
  percent?: number;
}) {
  if (status === "approved") {
    return (
      <Badge variant="success">
        <Sparkles className="h-3 w-3 shrink-0" />
        <span>{percent ? `${percent}% Discount Applied` : "Approved"}</span>
      </Badge>
    );
  }
  if (status === "pending_review" || status === "pending") {
    return (
      <Badge variant="warning">
        <Hourglass className="h-3 w-3 shrink-0" />
        <span>Review Pending Approval</span>
      </Badge>
    );
  }
  if (status === "rejected") {
    return (
      <Badge variant="danger">
        <Ban className="h-3 w-3 shrink-0" />
        <span>Review Declined</span>
      </Badge>
    );
  }
  return null;
}
