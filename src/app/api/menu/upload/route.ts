import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { requireRole } from "@/lib/api-auth";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_IMAGE_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
};

export async function POST(request: Request) {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Please select an image file." },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Only image files are supported for dish photos." },
        { status: 400 }
      );
    }

    if (file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Dish image must be under 10 MB." },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "menu");
    await mkdir(uploadDir, { recursive: true });

    const originalExt = path.extname(file.name || "").toLowerCase();
    const safeExt =
      ALLOWED_IMAGE_EXT[file.type] ||
      (originalExt && originalExt.length <= 5 ? originalExt : ".jpg");

    const filename = `${crypto.randomUUID()}${safeExt}`;
    const diskPath = path.join(uploadDir, filename);

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(diskPath, buffer);

    return NextResponse.json(
      { imageUrl: `/uploads/menu/${filename}` },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/menu/upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload dish image." },
      { status: 500 }
    );
  }
}
