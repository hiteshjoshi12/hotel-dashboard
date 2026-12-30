import type { ImageKitScope } from "./imagekit";
import { detectMediaKind, sanitizeUploadFileName } from "./media-utils";

export interface ImageKitUploadResult {
  url: string;
  fileId: string;
  filePath: string;
}

export async function uploadFileToImageKit(params: {
  file: File;
  scope: ImageKitScope;
  orderId?: string;
  orderType?: "dine_in" | "takeaway";
  tableNumber?: number;
  onProgress?: (percent: number) => void;
}): Promise<ImageKitUploadResult> {
  const query = new URLSearchParams({ scope: params.scope });
  if (params.orderId) {
    query.set("orderId", params.orderId);
  } else {
    if (params.orderType) query.set("orderType", params.orderType);
    if (params.tableNumber !== undefined) {
      query.set("tableNumber", String(params.tableNumber));
    }
  }

  const authRes = await fetch(`/api/imagekit/auth?${query.toString()}`, {
    method: "GET",
    cache: "no-store",
  });
  const authData = await authRes.json();
  if (!authRes.ok) {
    throw new Error(authData.error || "Unable to authorize ImageKit upload.");
  }

  const detectedKind =
    detectMediaKind(params.file) ||
    (params.scope === "review_video" ? "video" : "image");
  const cleanFileName = sanitizeUploadFileName(params.file, detectedKind);

  const formData = new FormData();
  formData.append("file", params.file, cleanFileName);
  formData.append("fileName", cleanFileName);
  formData.append("publicKey", authData.publicKey);
  formData.append("signature", authData.signature);
  formData.append("expire", String(authData.expire));
  formData.append("token", authData.token);
  formData.append("folder", authData.folder);
  formData.append("useUniqueFileName", "true");

  return new Promise<ImageKitUploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "https://upload.imagekit.io/api/v1/files/upload", true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && params.onProgress) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        params.onProgress(pct);
      }
    };

    xhr.onload = () => {
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(xhr.responseText || "{}");
      } catch {
        // non-JSON error
      }

      if (xhr.status >= 200 && xhr.status < 300 && typeof parsed.url === "string") {
        if (params.onProgress) params.onProgress(100);
        resolve({
          url: parsed.url,
          fileId: typeof parsed.fileId === "string" ? parsed.fileId : "",
          filePath: typeof parsed.filePath === "string" ? parsed.filePath : "",
        });
      } else {
        const msg =
          typeof parsed.message === "string"
            ? parsed.message
            : `Upload failed (HTTP ${xhr.status}).`;
        reject(new Error(msg));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading media to ImageKit."));
    };

    xhr.send(formData);
  });
}
