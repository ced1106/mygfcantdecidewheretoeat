import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export class UploadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function cloudinaryConfig(): { cloudName: string; apiKey: string; apiSecret: string } | null {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) return null;
  return { cloudName: CLOUDINARY_CLOUD_NAME, apiKey: CLOUDINARY_API_KEY, apiSecret: CLOUDINARY_API_SECRET };
}

type CloudinaryUploadResponse = { secure_url?: string; error?: { message: string } };

/** Signed server-side upload through Cloudinary's REST API (no SDK needed). */
async function uploadToCloudinary(
  file: File,
  cfg: { cloudName: string; apiKey: string; apiSecret: string },
): Promise<string> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const folder = "wheretoeat";
  // Signature = sha1 of the sorted params (excluding file/api_key) followed by the secret.
  const signature = createHash("sha1")
    .update(`folder=${folder}&timestamp=${timestamp}${cfg.apiSecret}`)
    .digest("hex");

  const body = new FormData();
  body.append("file", file);
  body.append("api_key", cfg.apiKey);
  body.append("timestamp", timestamp);
  body.append("folder", folder);
  body.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, { method: "POST", body });
  const json = (await res.json()) as CloudinaryUploadResponse;
  if (!res.ok || !json.secure_url) {
    throw new UploadError(json.error?.message ?? "Image upload failed", 502);
  }
  return json.secure_url;
}

/** Development fallback: write into public/uploads so Next serves it at /uploads/... */
async function saveLocally(file: File, ext: string): Promise<string> {
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${name}`;
}

/**
 * Validates and stores an image, returning a URL to save in the database.
 * Uses Cloudinary when CLOUDINARY_* env vars are set. Without them, files are
 * written to public/uploads in development only.
 */
export async function storeImage(file: File): Promise<string> {
  const ext = ALLOWED_IMAGE_TYPES[file.type];
  if (!ext) throw new UploadError("Use a JPEG, PNG, WebP or GIF image", 415);
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("Images must be 8 MB or smaller", 413);
  if (file.size === 0) throw new UploadError("That file is empty", 400);

  const cfg = cloudinaryConfig();
  if (cfg) return uploadToCloudinary(file, cfg);
  if (process.env.NODE_ENV !== "production") return saveLocally(file, ext);
  throw new UploadError("Photo uploads aren't configured on this server", 503);
}

/** Image URLs we accept on posts: our own uploads or Cloudinary. */
export function isAllowedImageUrl(url: string): boolean {
  if (url.startsWith("/uploads/") && !url.includes("..")) return true;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}
