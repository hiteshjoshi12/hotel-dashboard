"use client";

import React, { useState } from "react";
import {
  Star,
  UploadCloud,
  Camera,
  Video,
  User,
  Phone,
  MapPin,
  Hash,
  ShoppingBag,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/format";
import { detectMediaKind } from "@/lib/media-utils";
import { uploadFileToImageKit } from "@/lib/upload-imagekit";
import type { OrderDTO, OrderType, ReviewDTO, TableDTO } from "@/types";

const MAX_UPLOAD_MB = 50;

export function ReviewUploadForm({
  discountPercent,
  orderId,
  tables = [],
  defaultTableNumber = "",
  defaultOrderType = "dine_in",
  onSubmitted,
}: {
  discountPercent: number;
  orderId?: string;
  tables?: TableDTO[];
  defaultTableNumber?: string;
  defaultOrderType?: OrderType;
  onSubmitted: (result: {
    review: Partial<ReviewDTO>;
    order?: OrderDTO | null;
  }) => void;
}) {
  const { toast } = useToast();

  const [orderType, setOrderType] = useState<OrderType>(defaultOrderType);
  const [tableNumber, setTableNumber] = useState(defaultTableNumber);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderNumber, setOrderNumber] = useState("");

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedKind, setSelectedKind] = useState<"image" | "video" | null>(
    null
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const kind = detectMediaKind(file);
    if (!kind) {
      toast(
        "Unsupported file format. Please choose an image or video (MP4, MOV, WebM, JPG, PNG).",
        "error"
      );
      return;
    }

    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      toast(`File must be under ${MAX_UPLOAD_MB} MB.`, "error");
      return;
    }

    setSelectedFile(file);
    setSelectedKind(kind);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile || !selectedKind) {
      toast("Please choose a photo or video first.", "error");
      return;
    }

    let tblNum: number | undefined;
    if (!orderId) {
      if (orderType === "dine_in") {
        tblNum = Number(tableNumber);
        if (!Number.isInteger(tblNum) || tblNum < 1 || tblNum > 500) {
          toast("Please select your table number.", "error");
          return;
        }
      } else {
        tblNum = 0;
      }

      if (customerName.trim().length < 2) {
        toast("Please enter your name (at least 2 characters).", "error");
        return;
      }
      const digits = customerPhone.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) {
        toast("Please enter a valid phone number (7-15 digits).", "error");
        return;
      }
    }

    setUploading(true);
    setProgress(5);
    try {
      const uploaded = await uploadFileToImageKit({
        file: selectedFile,
        scope: selectedKind === "video" ? "review_video" : "review_image",
        orderId,
        orderType: !orderId ? orderType : undefined,
        tableNumber: tblNum,
        onProgress: (pct) => setProgress(pct),
      });

      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          orderType: !orderId ? orderType : undefined,
          orderNumber: orderNumber.trim() || undefined,
          tableNumber: tblNum,
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          rating,
          comment: comment.trim(),
          mediaUrl: uploaded.url,
          mediaFileId: uploaded.fileId,
          mediaType: selectedKind,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Failed to save review.", "error");
        setUploading(false);
        return;
      }

      toast(
        "Review uploaded. Waiting for admin approval to apply your discount.",
        "success"
      );
      onSubmitted({ review: data.review, order: data.order });
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : "Network error while uploading review.",
        "error"
      );
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {!orderId && (
        <>
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#DBE3DF] bg-[#F4F6F5] p-1">
            <button
              type="button"
              onClick={() => setOrderType("dine_in")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer",
                orderType === "dine_in"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <MapPin className="h-3.5 w-3.5 text-[#065F46]" />
              <span>Dine-In</span>
            </button>
            <button
              type="button"
              onClick={() => setOrderType("takeaway")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer",
                orderType === "takeaway"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#065F46]" />
              <span>Takeaway</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {orderType === "dine_in" &&
              (tables.length > 0 ? (
                <Select
                  label="Table Number"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  required
                >
                  <option value="">Select your table</option>
                  {tables.map((t) => (
                    <option key={t._id} value={String(t.tableNumber)}>
                      Table {t.tableNumber} — {t.label}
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
              ))}

            <Input
              label="Order # (Optional)"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. ORD-1005"
              leftIcon={<Hash className="h-4 w-4" />}
            />

            <Input
              label="Your Name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Enter your name"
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
          </div>
        </>
      )}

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
            {selectedKind === "video" ? (
              <video
                src={previewUrl}
                controls
                playsInline
                preload="metadata"
                className="max-h-52 w-full rounded-xl border border-[#DBE3DF] bg-black"
              />
            ) : (
              <img
                src={previewUrl}
                alt="Selected preview"
                className="max-h-52 rounded-xl border border-[#DBE3DF] object-contain"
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
              Choose or Record Photo / Video
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Supports JPG, PNG, MP4, MOV, WebM up to {MAX_UPLOAD_MB} MB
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

      {uploading && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#065F46]">
            <span>Uploading media...</span>
            <span className="font-mono-tabular">{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
            <div
              className="h-full rounded-full bg-[#065F46] transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <Button type="submit" loading={uploading} size="lg">
        <UploadCloud className="h-4 w-4" />
        <span>Submit Review for {discountPercent}% Off</span>
      </Button>
    </form>
  );
}
