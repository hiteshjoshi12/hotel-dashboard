import { NextResponse } from "next/server";
import { requireRole } from "@/lib/api-auth";
import { uploadBufferToImageKit } from "@/lib/imagekit";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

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

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadBufferToImageKit({
      buffer,
      fileName: file.name || `dish-${Date.now()}.jpg`,
      mimeType: file.type,
      scope: "menu",
    });

    return NextResponse.json(
      { imageUrl: uploaded.url, fileId: uploaded.fileId },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/menu/upload error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to upload dish image.",
      },
      { status: 500 }
    );
  }
}
