"use client";

import React, { useMemo, useState } from "react";
import {
  MessageSquareHeart,
  Star,
  CheckCircle2,
  XCircle,
  Image as ImageIcon,
  Video as VideoIcon,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { DiscountStatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, formatTime } from "@/lib/format";
import type { ReviewDTO, ReviewStatus, SettingsDTO } from "@/types";

export function AdminReviewsClient({
  initialReviews,
  settings,
}: {
  initialReviews: ReviewDTO[];
  settings: SettingsDTO;
}) {
  const { toast } = useToast();
  const [reviews, setReviews] = useState<ReviewDTO[]>(initialReviews);
  const [filter, setFilter] = useState<"all" | ReviewStatus>("all");
  const [customDiscounts, setCustomDiscounts] = useState<
    Record<string, string>
  >({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === "all") return reviews;
    return reviews.filter((r) => r.status === filter);
  }, [reviews, filter]);

  async function handleAction(review: ReviewDTO, action: "approve" | "reject") {
    setProcessingId(review._id);
    const pctValue =
      customDiscounts[review._id] !== undefined
        ? Number(customDiscounts[review._id])
        : settings.reviewDiscountPercent;

    try {
      const res = await fetch(`/api/reviews/${review._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          discountPercent: action === "approve" ? pctValue : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not process review.", "error");
        return;
      }

      setReviews((prev) =>
        prev.map((r) => (r._id === review._id ? data.review : r))
      );
      toast(
        action === "approve"
          ? `Approved and applied ${data.review.appliedDiscountPercent}% discount to ${review.orderNumber}.`
          : `Declined review for ${review.orderNumber}.`,
        action === "approve" ? "success" : "info"
      );
    } catch {
      toast("Network error.", "error");
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Private Guest Reviews & Discounts
          </h1>
          <p className="text-xs text-slate-500">
            Inspect customer photo and video uploads and approve their{" "}
            {settings.reviewDiscountPercent}% bill discount
          </p>
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {(["all", "pending", "approved", "rejected"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={cn(
                "rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize whitespace-nowrap transition-colors cursor-pointer",
                filter === tab
                  ? "bg-[#065F46] text-white"
                  : "bg-[#E9EEEC] text-slate-700 hover:bg-[#DCE4E0]"
              )}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={MessageSquareHeart}
          title="No review submissions yet"
          description="When guests upload photos or videos from their order screen, they appear here privately for your approval."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((review) => {
            const pct =
              customDiscounts[review._id] ??
              String(settings.reviewDiscountPercent);

            return (
              <Card key={review._id} className="overflow-hidden">
                <div className="relative bg-slate-950">
                  {review.mediaType === "video" ? (
                    <video
                      src={review.mediaUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="h-60 w-full object-contain"
                    />
                  ) : (
                    <img
                      src={review.mediaUrl}
                      alt={`Review by ${review.customerName}`}
                      className="h-60 w-full object-cover"
                    />
                  )}
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                    {review.mediaType === "video" ? (
                      <VideoIcon className="h-3 w-3" />
                    ) : (
                      <ImageIcon className="h-3 w-3" />
                    )}
                    <span className="capitalize">{review.mediaType}</span>
                  </span>
                </div>

                <CardContent className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                          {review.tableNumber === 0
                            ? "Takeaway"
                            : `Table ${review.tableNumber}`}
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-slate-600">
                          {review.orderNumber === "GALLERY"
                            ? "Gallery Upload"
                            : review.orderNumber}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-slate-900">
                        {review.customerName}{" "}
                        <span className="font-normal text-slate-500">
                          ({review.customerPhone})
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Submitted at {formatTime(review.createdAt)}
                      </p>
                    </div>

                    <DiscountStatusBadge
                      status={review.status}
                      percent={review.appliedDiscountPercent}
                    />
                  </div>

                  <div className="mt-3 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={cn(
                          "h-4 w-4",
                          s <= review.rating
                            ? "fill-amber-500 text-amber-500"
                            : "text-slate-300"
                        )}
                      />
                    ))}
                  </div>

                  {review.comment && (
                    <p className="mt-2.5 rounded-xl border border-[#E9EEEC] bg-[#F4F6F5] px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
                      {review.comment}
                    </p>
                  )}

                  {review.status === "pending" && (
                    <div className="mt-4 flex flex-col gap-3 border-t border-[#E9EEEC] pt-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <Sparkles className="h-3.5 w-3.5 text-[#065F46]" />
                          Discount (%)
                        </span>
                        <div className="flex items-center gap-1.5">
                          {["5", "10"].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                setCustomDiscounts((prev) => ({
                                  ...prev,
                                  [review._id]: preset,
                                }))
                              }
                              className={cn(
                                "rounded-lg border px-2.5 py-1 font-mono-tabular text-xs font-semibold cursor-pointer",
                                pct === preset
                                  ? "border-[#065F46] bg-emerald-50 text-[#065F46]"
                                  : "border-[#D4DDD8] bg-white text-slate-600"
                              )}
                            >
                              {preset}%
                            </button>
                          ))}
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={pct}
                            onChange={(e) =>
                              setCustomDiscounts((prev) => ({
                                ...prev,
                                [review._id]: e.target.value,
                              }))
                            }
                            className="h-8 w-16 rounded-lg border border-[#D4DDD8] px-2 text-center font-mono-tabular text-xs font-semibold"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <Button
                          variant="outline"
                          onClick={() => handleAction(review, "reject")}
                          loading={processingId === review._id}
                        >
                          <XCircle className="h-4 w-4 text-rose-600" />
                          <span>Decline</span>
                        </Button>
                        <Button
                          variant="success"
                          onClick={() => handleAction(review, "approve")}
                          loading={processingId === review._id}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Approve ({pct}%)</span>
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
