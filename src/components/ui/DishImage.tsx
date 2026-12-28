import React from "react";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/format";

export function DishImage({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  if (src) {
    return (
      <div
        className={cn(
          "relative overflow-hidden bg-slate-100",
          className
        )}
      >
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#E9EEEC] via-[#F4F6F5] to-[#DCE7E2] text-[#065F46]/45",
        className
      )}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 shadow-xs">
        <UtensilsCrossed className="h-5 w-5 text-[#065F46]/70" />
      </div>
    </div>
  );
}
