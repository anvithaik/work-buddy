import {
  IMAGE_FORMATS,
  WORKER_LIMITS,
  type UploadedImage,
  type UploadKind,
} from "@workbuddy/shared";
import { api } from "./api";

// "profile" | "portfolio" (worker form) | "chat" (photo in a chat) — from @workbuddy/shared.
export type { UploadKind };

// Why an upload failed — the component shows a translated message for each.
export class UploadError extends Error {
  constructor(public readonly reason: "type" | "size" | "failed") {
    super(`Upload failed: ${reason}`);
    this.name = "UploadError";
  }
}

interface SignatureResponse {
  signature: string;
  timestamp: number;
  folder: string;
  allowed_formats: string;
  apiKey: string;
  cloudName: string;
}

const ALLOWED_MIME = new Set(
  IMAGE_FORMATS.map((f) => `image/${f === "jpg" ? "jpeg" : f}`),
);

// Upload ONE image straight from the browser to Cloudinary (signed upload):
// 1. check type + size here (fast feedback, no wasted upload)
// 2. ask OUR API for a signature (the Cloudinary secret stays on the server)
// 3. send the file to Cloudinary with that signature
// Returns the image's link + id, which the form then sends to our API.
export async function uploadImage(
  file: File,
  kind: UploadKind,
): Promise<UploadedImage> {
  if (!ALLOWED_MIME.has(file.type)) throw new UploadError("type");
  if (file.size > WORKER_LIMITS.imageMaxBytes) throw new UploadError("size");

  const { data: sig } = await api.post<SignatureResponse>(
    "/uploads/signature",
    { kind },
  );

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.apiKey);
  form.append("timestamp", String(sig.timestamp));
  form.append("signature", sig.signature);
  form.append("folder", sig.folder);
  form.append("allowed_formats", sig.allowed_formats);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
    {
      method: "POST",
      body: form,
    },
  );
  if (!res.ok) {
    console.error(
      "[upload] Cloudinary refused the upload:",
      res.status,
      await res.text(),
    );
    throw new UploadError("failed");
  }
  const body = (await res.json()) as { secure_url: string; public_id: string };
  return { url: body.secure_url, publicId: body.public_id };
}

// Show a smaller, faster version of a Cloudinary image (resized by Cloudinary itself).
export function thumbnail(url: string, size = 400): string {
  return url.replace(
    "/image/upload/",
    `/image/upload/c_fill,w_${size},h_${size},q_auto,f_auto/`,
  );
}
