import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { Review } from "@/models/Review";
import { Order } from "@/models/Order";
import { requireRole } from "@/lib/api-auth";
import {
  getImageKitConfig,
  uploadBufferToImageKit,
} from "@/lib/imagekit";
import {
  isSafeHttpUrl,
  isValidObjectId,
  parseJsonBody,
} from "@/lib/validation";

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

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
        // If ImageKit env isn't configured, https URL check still applies
      }
    } else {
      const formData = await request.formData();
      orderId = String(formData.get("orderId") || "").trim();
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
          { error: "File exceeds the 25 MB upload limit." },
          { status: 400 }
        );
      }

      const isImage = file.type.startsWith("image/");
      const isVideo = file.type.startsWith("video/");
      if (!isImage && !isVideo) {
        return NextResponse.json(
          { error: "Only image and video files are supported." },
          { status: 400 }
        );
      }

      mediaType = isVideo ? "video" : "image";
      const buffer = Buffer.from(await file.arrayBuffer());
      const uploaded = await uploadBufferToImageKit({
        buffer,
        fileName: file.name || `review-${Date.now()}`,
        mimeType: file.type,
        scope: isVideo ? "review_video" : "review_image",
      });
      mediaUrl = uploaded.url;
      mediaFileId = uploaded.fileId;
    }

    if (!orderId || !isValidObjectId(orderId)) {
      return NextResponse.json(
        { error: "Valid order reference is required." },
        { status: 400 }
      );
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (order.status === "cancelled") {
      return NextResponse.json(
        { error: "Reviews cannot be submitted for cancelled orders." },
        { status: 400 }
      );
    }

    const existing = await Review.findOne({ orderId: order._id }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "A review has already been submitted for this order." },
        { status: 409 }
      );
    }

    const review = await Review.create({
      orderId: order._id,
      orderNumber: order.orderNumber,
      tableNumber: order.tableNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      rating,
      comment,
      mediaUrl,
      mediaFileId,
      mediaType,
      status: "pending",
      appliedDiscountPercent: 0,
    });

    order.discountStatus = "pending_review";
    await order.save();

    return NextResponse.json({ review, order }, { status: 201 });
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
