"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  BellRing,
  Instagram,
  Star,
  ExternalLink,
  UploadCloud,
  Camera,
  Video,
  Sparkles,
  ArrowLeft,
  Receipt,
  Hourglass,
  Ban,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Input";
import { DietaryMark } from "@/components/ui/DietaryMark";
import {
  DiscountStatusBadge,
  OrderStatusBadge,
} from "@/components/ui/Badge";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, formatCurrency } from "@/lib/format";
import { uploadFileToImageKit } from "@/lib/upload-imagekit";
import type { OrderDTO, OrderStatus, ReviewDTO, SettingsDTO } from "@/types";

const STEPS: Array<{
  key: OrderStatus;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "pending", label: "Received", icon: Clock },
  { key: "preparing", label: "Preparing", icon: ChefHat },
  { key: "ready", label: "Ready", icon: BellRing },
  { key: "served", label: "Served", icon: CheckCircle2 },
];

export function OrderTrackerClient({
  initialOrder,
  initialReview,
  settings,
}: {
  initialOrder: OrderDTO;
  initialReview: Partial<ReviewDTO> | null;
  settings: SettingsDTO;
}) {
  const { toast } = useToast();
  const [order, setOrder] = useState<OrderDTO>(initialOrder);
  const [review, setReview] = useState<Partial<ReviewDTO> | null>(
    initialReview
  );

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${order._id}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.order) setOrder(data.order);
        if (data.review !== undefined) setReview(data.review);
      } catch {
        // silent poll retry
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [order._id]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      toast("Please choose an image or video file.", "error");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      toast("File must be under 25 MB.", "error");
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleReviewUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      toast("Please capture or select a photo or video first.", "error");
      return;
    }
    setUploading(true);
    try {
      const isVideo = selectedFile.type.startsWith("video/");
      const uploaded = await uploadFileToImageKit({
        file: selectedFile,
        scope: isVideo ? "review_video" : "review_image",
        orderId: order._id,
      });

      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order._id,
          rating,
          comment: comment.trim(),
          mediaUrl: uploaded.url,
          mediaFileId: uploaded.fileId,
          mediaType: isVideo ? "video" : "image",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Upload failed.", "error");
        setUploading(false);
        return;
      }
      setReview(data.review);
      setOrder(data.order);
      toast(
        "Review uploaded. Waiting for admin approval to apply your discount.",
        "success"
      );
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : "Network error while uploading review.",
        "error"
      );
    } finally {
      setUploading(false);
    }
  }

  const currentStepIdx = STEPS.findIndex((s) => s.key === order.status);
  const effectiveIdx =
    order.status === "paid" ? STEPS.length - 1 : currentStepIdx;

  return (
    <div className="min-h-screen bg-[#F4F6F5] pb-16 text-slate-900">
      <header className="border-b border-[#DBE3DF] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <Link
            href={`/menu?table=${order.tableNumber}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Menu</span>
          </Link>
          <span className="truncate font-display text-base font-semibold text-slate-900 sm:text-lg">
            {settings.hotelName}
          </span>
          <span className="font-mono-tabular shrink-0 rounded-lg border border-[#DBE3DF] bg-[#F4F6F5] px-2.5 py-1 text-xs font-semibold text-slate-800">
            Table {order.tableNumber}
          </span>
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6">
        <Card className="animate-fade-up">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                    {order.orderNumber}
                  </span>
                  <OrderStatusBadge status={order.status} />
                </div>
                <h1 className="mt-3 font-display text-2xl font-semibold text-slate-900">
                  Thank you, {order.customerName}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  Your order for Table {order.tableNumber} is synced live with
                  our kitchen.
                </p>
              </div>
              <DiscountStatusBadge
                status={order.discountStatus}
                percent={order.discountPercent}
              />
            </div>

            {order.status !== "cancelled" && (
              <div className="mt-6 grid grid-cols-4 gap-2">
                {STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  const active = idx <= effectiveIdx;
                  return (
                    <div key={step.key} className="flex flex-col items-center">
                      <div
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-xl border transition-all duration-300",
                          active
                            ? "border-[#065F46] bg-[#065F46] text-white shadow-xs"
                            : "border-[#DBE3DF] bg-[#F4F6F5] text-slate-400"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span
                        className={cn(
                          "mt-1.5 text-[11px] font-medium",
                          active ? "text-slate-900" : "text-slate-400"
                        )}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <section className="flex flex-col gap-4 animate-fade-up">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Share Your Experience
            </h2>
            <p className="text-xs text-slate-500">
              Connect with us or upload a dining photo/video to request{" "}
              {settings.reviewDiscountPercent}% off your bill
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <a
              href={settings.instagramUrl || "https://www.instagram.com/"}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between rounded-2xl border border-[#DBE3DF] bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#065F46]/40 hover:shadow-sm"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                  <Instagram className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Instagram
                  </p>
                  <p className="text-xs text-slate-500">
                    Follow & tag us in your story
                  </p>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-slate-400 group-hover:text-[#065F46]" />
            </a>

            <a
              href={settings.googleReviewUrl || "https://www.google.com/maps"}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between rounded-2xl border border-[#DBE3DF] bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#065F46]/40 hover:shadow-sm"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <Star className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Google Review (GMB)
                  </p>
                  <p className="text-xs text-slate-500">
                    Rate your visit on Google Maps
                  </p>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-slate-400 group-hover:text-[#065F46]" />
            </a>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#065F46]" />
                  <CardTitle>
                    Photo / Video Review ({settings.reviewDiscountPercent}%
                    Discount)
                  </CardTitle>
                </div>
                {review?.status && (
                  <DiscountStatusBadge
                    status={review.status}
                    percent={review.appliedDiscountPercent}
                  />
                )}
              </div>
            </CardHeader>
            <CardContent>
              {review ? (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="w-full overflow-hidden rounded-xl border border-[#DBE3DF] bg-slate-950 sm:w-44 shrink-0">
                    {review.mediaType === "video" ? (
                      <video
                        src={review.mediaUrl}
                        controls
                        className="h-36 w-full object-cover"
                      />
                    ) : (
                      <img
                        src={review.mediaUrl}
                        alt="Guest review upload"
                        className="h-36 w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1">
                    {review.status === "pending" && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                        <Hourglass className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-semibold">
                            Submitted for Admin Approval
                          </p>
                          <p className="mt-0.5 text-amber-800">
                            Our manager is reviewing your upload. Once approved,{" "}
                            {settings.reviewDiscountPercent}% will be deducted
                            from your bill automatically.
                          </p>
                        </div>
                      </div>
                    )}
                    {review.status === "approved" && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-semibold">
                            {review.appliedDiscountPercent}% Discount Applied
                          </p>
                          <p className="mt-0.5 text-emerald-800">
                            Thank you for sharing! You saved{" "}
                            {formatCurrency(
                              order.discountAmount,
                              settings.currencySymbol
                            )}{" "}
                            on this order.
                          </p>
                        </div>
                      </div>
                    )}
                    {review.status === "rejected" && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
                        <Ban className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-semibold">
                            Review Could Not Be Approved
                          </p>
                          <p className="mt-0.5 text-rose-800">
                            Please speak with our floor manager if you need
                            assistance with your submission.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleReviewUpload}
                  className="flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Your Rating
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className="p-1 cursor-pointer"
                        >
                          <Star
                            className={cn(
                              "h-5 w-5 transition-colors",
                              star <= rating
                                ? "fill-amber-500 text-amber-500"
                                : "text-slate-300"
                            )}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CFD9D4] bg-[#F4F6F5] px-4 py-6 text-center transition-colors hover:border-[#065F46]/50 hover:bg-emerald-50/40">
                    <input
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    {previewUrl && selectedFile ? (
                      <div className="flex w-full flex-col items-center gap-2">
                        {selectedFile.type.startsWith("video/") ? (
                          <video
                            src={previewUrl}
                            controls
                            className="max-h-48 rounded-xl border border-[#DBE3DF]"
                          />
                        ) : (
                          <img
                            src={previewUrl}
                            alt="Selected preview"
                            className="max-h-48 rounded-xl border border-[#DBE3DF] object-contain"
                          />
                        )}
                        <span className="text-xs font-medium text-[#065F46]">
                          {selectedFile.name} — tap to replace
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 text-slate-700">
                          <Camera className="h-5 w-5 text-[#065F46]" />
                          <Video className="h-5 w-5 text-[#065F46]" />
                        </div>
                        <p className="mt-2 text-sm font-semibold text-slate-800">
                          Capture or Upload Photo / Video
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Visible directly to management only. Max size 25 MB.
                        </p>
                      </>
                    )}
                  </label>

                  <Textarea
                    label="Short Note (Optional)"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Tell us what you enjoyed about your meal..."
                  />

                  <Button type="submit" loading={uploading} size="lg">
                    <UploadCloud className="h-4 w-4" />
                    <span>
                      Submit Review for {settings.reviewDiscountPercent}% Off
                    </span>
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </section>

        <Card className="animate-fade-up">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-slate-600" />
              <CardTitle>Order & Bill Summary</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {order.items.map((item, idx) => (
              <div
                key={`${item.menuItemId}-${idx}`}
                className="flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <DietaryMark type={item.dietary} />
                  <span className="font-mono-tabular text-xs font-semibold text-slate-500">
                    {item.quantity}x
                  </span>
                  <span className="truncate font-medium text-slate-900">
                    {item.name}
                  </span>
                </div>
                <span className="font-mono-tabular shrink-0 font-semibold text-slate-800">
                  {formatCurrency(
                    item.price * item.quantity,
                    settings.currencySymbol
                  )}
                </span>
              </div>
            ))}

            <div className="mt-2 flex flex-col gap-1.5 border-t border-[#E9EEEC] pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono-tabular">
                  {formatCurrency(order.subtotal, settings.currencySymbol)}
                </span>
              </div>
              {order.discountStatus === "approved" && (
                <div className="flex justify-between font-medium text-emerald-700">
                  <span>Review Discount ({order.discountPercent}%)</span>
                  <span className="font-mono-tabular">
                    -
                    {formatCurrency(
                      order.discountAmount,
                      settings.currencySymbol
                    )}
                  </span>
                </div>
              )}
              <div className="mt-1 flex justify-between border-t border-[#DBE3DF] pt-2 text-base font-bold text-slate-900">
                <span>Total Payable</span>
                <span className="font-mono-tabular">
                  {formatCurrency(order.finalTotal, settings.currencySymbol)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
