"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/format";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "success";

type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#065F46] text-white hover:bg-[#064E3B] active:bg-[#022C22] shadow-xs border border-transparent",
  secondary:
    "bg-slate-900 text-white hover:bg-slate-800 active:bg-slate-950 shadow-xs border border-transparent",
  outline:
    "bg-white text-slate-800 border border-[#D4DDD8] hover:bg-slate-50 hover:border-slate-300",
  ghost:
    "bg-transparent text-slate-700 hover:bg-slate-200/60 hover:text-slate-900 border border-transparent",
  danger:
    "bg-rose-700 text-white hover:bg-rose-800 active:bg-rose-900 border border-transparent",
  success:
    "bg-emerald-700 text-white hover:bg-emerald-800 active:bg-emerald-900 border border-transparent",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs font-medium rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm font-medium rounded-xl gap-2",
  lg: "h-12 px-6 text-sm font-semibold rounded-xl gap-2",
  icon: "h-9 w-9 rounded-lg justify-center",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065F46]/40 focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
