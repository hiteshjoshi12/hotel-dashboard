import type { ImageKitScope } from "./imagekit";

export interface ImageKitUploadResult {
  url: string;
  fileId: string;
  filePath: string;
}

export async function uploadFileToImageKit(params: {
  file: File;
  scope: ImageKitScope;
  orderId?: string;
}): Promise<ImageKitUploadResult> {
  const query = new URLSearchParams({ scope: params.scope });
  if (params.orderId) {
    query.set("orderId", params.orderId);
  }

  const authRes = await fetch(`/api/imagekit/auth?${query.toString()}`, {
    method: "GET",
    cache: "no-store",
  });
  const authData = await authRes.json();
  if (!authRes.ok) {
    throw new Error(authData.error || "Unable to authorize ImageKit upload.");
  }

  const formData = new FormData();
  formData.append("file", params.file);
  formData.append("fileName", params.file.name || `upload-${Date.now()}`);
  formData.append("publicKey", authData.publicKey);
  formData.append("signature", authData.signature);
  formData.append("expire", String(authData.expire));
  formData.append("token", authData.token);
  formData.append("folder", authData.folder);
  formData.append("useUniqueFileName", "true");

  const uploadRes = await fetch(
    "https://upload.imagekit.io/api/v1/files/upload",
    {
      method: "POST",
      body: formData,
    }
  );
  const uploadData = await uploadRes.json();
  if (!uploadRes.ok || !uploadData.url) {
    throw new Error(uploadData.message || "ImageKit upload failed.");
  }

  return {
    url: uploadData.url as string,
    fileId: (uploadData.fileId as string) || "",
    filePath: (uploadData.filePath as string) || "",
  };
}
