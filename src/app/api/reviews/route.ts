import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { ensureSeeded } from "@/lib/seed";
import { Review } from "@/models/Review";
import { Order } from "@/models/Order";
import { requireRole } from "@/lib/api-auth";

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/heic": ".heic",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "video/ogg": ".ogv",
};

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
    const formData = await request.formData();

    const orderId = String(formData.get("orderId") || "").trim();
    const rating = Math.min(
      5,
      Math.max(1, Number(formData.get("rating") || 5))
    );
    const comment = String(formData.get("comment") || "").trim();
    const file = formData.get("file");

    if (!orderId) {
      return NextResponse.json(
        { error: "Order reference is required." },
        { status: 400 }
      );
    }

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

    const order = await Order.findById(orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const existing = await Review.findOne({ orderId: order._id }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "A review has already been submitted for this order." },
        { status: 409 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "reviews");
    await mkdir(uploadDir, { recursive: true });

    const fallbackExt = isVideo ? ".mp4" : ".jpg";
    const originalExt = path.extname(file.name || "").toLowerCase();
    const safeExt =
      ALLOWED_EXTENSIONS[file.type] ||
      (originalExt && originalExt.length <= 5 ? originalExt : fallbackExt);

    const filename = `${crypto.randomUUID()}${safeExt}`;
    const diskPath = path.join(uploadDir, filename);

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(diskPath, buffer);

    const mediaUrl = `/uploads/reviews/${filename}`;
    const mediaType = isVideo ? "video" : "image";

    const review = await Review.create({
      orderId: order._id,
      orderNumber: order.orderNumber,
      tableNumber: order.tableNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      rating,
      comment,
      mediaUrl,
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
      { error: "Failed to upload review" },
      { status: 500 }
    );
  }
}
