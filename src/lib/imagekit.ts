import crypto from "crypto";

export type ImageKitScope = "menu" | "review_image" | "review_video";

export interface ImageKitConfig {
  publicKey: string;
  privateKey: string;
  urlEndpoint: string;
  rootFolder: string;
}

export function getImageKitConfig(): ImageKitConfig {
  const publicKey = (
    process.env.IMAGEKIT_PUBLIC_KEY ||
    process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY ||
    ""
  ).trim();
  const privateKey = (process.env.IMAGEKIT_PRIVATE_KEY || "").trim();
  const urlEndpoint = (
    process.env.IMAGEKIT_URL_ENDPOINT ||
    process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const rootFolder = (
    process.env.IMAGEKIT_ROOT_FOLDER || "/hotel-dashboard"
  )
    .trim()
    .replace(/\/+$/, "");

  if (!publicKey || !privateKey || !urlEndpoint) {
    throw new Error(
      "ImageKit is not configured. Set IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, and IMAGEKIT_URL_ENDPOINT."
    );
  }

  return { publicKey, privateKey, urlEndpoint, rootFolder };
}

export function resolveImageKitFolder(scope: ImageKitScope): string {
  const { rootFolder } = getImageKitConfig();
  switch (scope) {
    case "menu":
      return `${rootFolder}/menu-items`;
    case "review_image":
      return `${rootFolder}/reviews/images`;
    case "review_video":
      return `${rootFolder}/reviews/videos`;
  }
}

export function createImageKitAuthParams(scope: ImageKitScope) {
  const config = getImageKitConfig();
  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 300; // 5 minutes
  const signature = crypto
    .createHmac("sha1", config.privateKey)
    .update(`${token}${expire}`)
    .digest("hex");

  return {
    token,
    expire,
    signature,
    publicKey: config.publicKey,
    urlEndpoint: config.urlEndpoint,
    folder: resolveImageKitFolder(scope),
  };
}

export async function uploadBufferToImageKit(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  scope: ImageKitScope;
}): Promise<{ url: string; fileId: string; filePath: string }> {
  const config = getImageKitConfig();
  const folder = resolveImageKitFolder(params.scope);

  const formData = new FormData();
  const blob = new Blob([new Uint8Array(params.buffer)], {
    type: params.mimeType,
  });
  formData.append("file", blob, params.fileName);
  formData.append("fileName", params.fileName);
  formData.append("folder", folder);
  formData.append("useUniqueFileName", "true");

  const authHeader = Buffer.from(`${config.privateKey}:`).toString("base64");

  const res = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    headers: {
      Authorization: `Basic ${authHeader}`,
    },
    body: formData,
  });

  const data = await res.json();
  if (!res.ok || !data.url) {
    throw new Error(data.message || "ImageKit upload failed.");
  }

  return {
    url: data.url as string,
    fileId: (data.fileId as string) || "",
    filePath: (data.filePath as string) || "",
  };
}
