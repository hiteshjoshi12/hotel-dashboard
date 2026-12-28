import React from "react";
import type { DietaryType } from "@/types";
import { cn } from "@/lib/format";

export function DietaryMark({
  type,
  showLabel = false,
}: {
  type: DietaryType;
  showLabel?: boolean;
}) {
  const isNonVeg = type === "non-veg";
  const isVegan = type === "vegan";

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-label={type}
        className={cn(
          "inline-flex h-4 w-4 items-center justify-center rounded-[4px] border-[1.5px]",
          isNonVeg
            ? "border-red-700"
            : isVegan
              ? "border-teal-700"
              : "border-emerald-700"
        )}
      >
        {isNonVeg ? (
          <span className="h-0 w-0 border-x-[4px] border-b-[7px] border-x-transparent border-b-red-700" />
        ) : (
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              isVegan ? "bg-teal-700" : "bg-emerald-700"
            )}
          />
        )}
      </span>
      {showLabel && (
        <span className="text-[11px] font-medium uppercase tracking-wider text-stone-500">
          {type === "non-veg" ? "Non-Veg" : type === "vegan" ? "Vegan" : "Veg"}
        </span>
      )}
    </span>
  );
}
