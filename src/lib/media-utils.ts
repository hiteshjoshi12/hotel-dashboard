const VIDEO_EXTENSIONS = [
  ".mp4",
  ".mov",
  ".webm",
  ".m4v",
  ".3gp",
  ".mkv",
  ".avi",
  ".ogv",
];

const IMAGE_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".heic",
  ".heif",
  ".avif",
  ".gif",
];

export function detectMediaKind(file: File): "image" | "video" | null {
  const mime = (file.type || "").toLowerCase();
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("image/")) return "image";

  const name = (file.name || "").toLowerCase();
  if (VIDEO_EXTENSIONS.some((ext) => name.endsWith(ext))) return "video";
  if (IMAGE_EXTENSIONS.some((ext) => name.endsWith(ext))) return "image";

  return null;
}

export function sanitizeUploadFileName(
  file: File,
  kind: "image" | "video"
): string {
  const raw = (file.name || "").trim();
  const safeBase = raw.replace(/[^a-zA-Z0-9._-]/g, "_") || `media-${Date.now()}`;
  const hasExt = /\.[a-zA-Z0-9]{2,5}$/.test(safeBase);
  if (hasExt) return safeBase;
  return `${safeBase}${kind === "video" ? ".mp4" : ".jpg"}`;
}
