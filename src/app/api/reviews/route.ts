import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Review } from "@/models/Review";
import { Order } from "@/models/Order";
import { requireRole } from "@/lib/api-auth";
import {
  getImageKitConfig,
  uploadBufferToImageKit,
} from "@/lib/imagekit";
import { detectMediaKind } from "@/lib/media-utils";
import {
  isSafeHttpUrl,
  isValidObjectId,
  isValidPhone,
  parseJsonBody,
} from "@/lib/validation";

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

function parseRating(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 5;
  return Math.min(5, Math.max(1, Math.round(num)));
}

export async function GET(request: Request) {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const filter: Record<string, unknown> = {};
    if (status && status !== "all") filter.status = status;

    const reviews = await Review.find(filter).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ reviews });
  } catch (err) {
    console.error("GET /api/reviews error:", err);
    return NextResponse.json(
      { error: "Failed to load reviews" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const contentType = request.headers.get("content-type") || "";

    let orderId = "";
    let orderNumberInput = "";
    let orderTypeInput: "dine_in" | "takeaway" = "dine_in";
    let tableNumberInput = 0;
    let customerNameInput = "";
    let customerPhoneInput = "";
    let rating = 5;
    let comment = "";
    let mediaUrl = "";
    let mediaFileId = "";
    let mediaType: "image" | "video" = "image";

    if (contentType.includes("application/json")) {
      const parsed = await parseJsonBody<Record<string, unknown>>(request);
      if ("error" in parsed) return parsed.error;
      const body = parsed.data;

      orderId = String(body.orderId || "").trim();
      orderNumberInput = String(body.orderNumber || "")
        .trim()
        .toUpperCase();
      orderTypeInput = body.orderType === "takeaway" ? "takeaway" : "dine_in";
      tableNumberInput = Number(body.tableNumber || 0);
      customerNameInput = String(body.customerName || "")
        .trim()
        .slice(0, 80);
      customerPhoneInput = String(body.customerPhone || "")
        .trim()
        .slice(0, 20);
      rating = parseRating(body.rating);
      comment = String(body.comment || "")
        .trim()
        .slice(0, 600);
      mediaUrl = String(body.mediaUrl || "").trim();
      mediaFileId = String(body.mediaFileId || "").trim();
      mediaType = body.mediaType === "video" ? "video" : "image";

      if (!mediaUrl.startsWith("https://") || !isSafeHttpUrl(mediaUrl)) {
        return NextResponse.json(
          { error: "Valid uploaded media URL is required." },
          { status: 400 }
        );
      }

      try {
        const { urlEndpoint } = getImageKitConfig();
        if (!mediaUrl.startsWith(`${urlEndpoint}/`)) {
          return NextResponse.json(
            { error: "Media must be uploaded via ImageKit." },
            { status: 400 }
          );
        }
      } catch {
        // Fallback when ImageKit endpoint check is bypassed
      }
    } else {
      const formData = await request.formData();
      orderId = String(formData.get("orderId") || "").trim();
      orderNumberInput = String(formData.get("orderNumber") || "")
        .trim()
        .toUpperCase();
      orderTypeInput =
        formData.get("orderType") === "takeaway" ? "takeaway" : "dine_in";
      tableNumberInput = Number(formData.get("tableNumber") || 0);
      customerNameInput = String(formData.get("customerName") || "")
        .trim()
        .slice(0, 80);
      customerPhoneInput = String(formData.get("customerPhone") || "")
        .trim()
        .slice(0, 20);
      rating = parseRating(formData.get("rating"));
      comment = String(formData.get("comment") || "")
        .trim()
        .slice(0, 600);
      const file = formData.get("file");

      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.json(
          { error: "Please upload an image or video for your review." },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: "File exceeds the 50 MB upload limit." },
          { status: 400 }
        );
      }

      const detected = detectMediaKind(file);
      if (!detected) {
        return NextResponse.json(
          { error: "Only image and video files are supported." },
          { status: 400 }
        );
      }

      mediaType = detected;
      const buffer = Buffer.from(await file.arrayBuffer());
      const uploaded = await uploadBufferToImageKit({
        buffer,
        fileName: file.name || `review-${Date.now()}`,
        mimeType:
          file.type || (detected === "video" ? "video/mp4" : "image/jpeg"),
        scope: detected === "video" ? "review_video" : "review_image",
      });
      mediaUrl = uploaded.url;
      mediaFileId = uploaded.fileId;
    }

    // Resolve linked order if provided by orderId, orderNumber, or active table order
    let linkedOrder = null;

    if (orderId) {
      if (!isValidObjectId(orderId)) {
        return NextResponse.json(
          { error: "Valid order reference is required." },
          { status: 400 }
        );
      }
      linkedOrder = await Order.findById(orderId);
      if (!linkedOrder) {
        return NextResponse.json(
          { error: "Order not found." },
          { status: 404 }
        );
      }
      if (linkedOrder.status === "cancelled") {
        return NextResponse.json(
          { error: "Reviews cannot be submitted for cancelled orders." },
          { status: 400 }
        );
      }
      const existing = await Review.findOne({
        orderId: linkedOrder._id,
      }).lean();
      if (existing) {
        return NextResponse.json(
          { error: "A review has already been submitted for this order." },
          { status: 409 }
        );
      }
    } else {
      const isTakeaway = orderTypeInput === "takeaway";
      if (
        !isTakeaway &&
        (!Number.isInteger(tableNumberInput) ||
          tableNumberInput < 1 ||
          tableNumberInput > 500)
      ) {
        return NextResponse.json(
          { error: "Please select a valid table number." },
          { status: 400 }
        );
      }
      if (isTakeaway) {
        tableNumberInput = 0;
      }
      if (customerNameInput.length < 2) {
        return NextResponse.json(
          { error: "Please enter your name (min 2 characters)." },
          { status: 400 }
        );
      }
      if (!isValidPhone(customerPhoneInput)) {
        return NextResponse.json(
          { error: "Please enter a valid phone number (7-15 digits)." },
          { status: 400 }
        );
      }

      if (orderNumberInput) {
        const found = await Order.findOne({
          orderNumber: orderNumberInput,
          status: { $ne: "cancelled" },
        });
        if (found) {
          const alreadyReviewed = await Review.exists({ orderId: found._id });
          if (!alreadyReviewed) {
            linkedOrder = found;
          }
        }
      } else {
        // Auto-link to an active unreviewed order on the same table if phone digits match
        const phoneDigits = customerPhoneInput.replace(/\D/g, "");
        const candidates = await Order.find({
          tableNumber: tableNumberInput,
          status: { $in: ["pending", "preparing", "ready", "served"] },
        })
          .sort({ createdAt: -1 })
          .limit(5);

        for (const cand of candidates) {
          const candDigits = cand.customerPhone.replace(/\D/g, "");
          if (
            candDigits &&
            phoneDigits &&
            (candDigits === phoneDigits ||
              candDigits.slice(-4) === phoneDigits.slice(-4))
          ) {
            const alreadyReviewed = await Review.exists({ orderId: cand._id });
            if (!alreadyReviewed) {
              linkedOrder = cand;
              break;
            }
          }
        }
      }
    }

    const review = await Review.create({
      ...(linkedOrder ? { orderId: linkedOrder._id } : {}),
      orderNumber: linkedOrder ? linkedOrder.orderNumber : "GALLERY",
      tableNumber: linkedOrder ? linkedOrder.tableNumber : tableNumberInput,
      customerName: linkedOrder ? linkedOrder.customerName : customerNameInput,
      customerPhone: linkedOrder
        ? linkedOrder.customerPhone
        : customerPhoneInput,
      rating,
      comment,
      mediaUrl,
      mediaFileId,
      mediaType,
      status: "pending",
      appliedDiscountPercent: 0,
    });

    if (linkedOrder) {
      linkedOrder.discountStatus = "pending_review";
      await linkedOrder.save();
    }

    return NextResponse.json(
      { review, order: linkedOrder },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/reviews error:", err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to upload review",
      },
      { status: 500 }
    );
  }
}
