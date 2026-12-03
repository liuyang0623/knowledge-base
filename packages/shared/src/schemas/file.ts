import { z } from "zod";

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
] as const;

export type AllowedUploadMimeType = (typeof ALLOWED_UPLOAD_MIME_TYPES)[number];

/** Default max upload size (5 MiB). Server may override via env. */
export const DEFAULT_MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const FILE_STATUSES = ["pending", "ready"] as const;
export type FileStatus = (typeof FILE_STATUSES)[number];

export const presignFileSchema = z.object({
  mimeType: z.enum(ALLOWED_UPLOAD_MIME_TYPES),
  /** Absolute ceiling checked again on the server against `S3_MAX_UPLOAD_BYTES`. */
  sizeBytes: z.number().int().positive().max(50 * 1024 * 1024),
  filename: z.string().trim().min(1).max(255).optional(),
});

export type PresignFileInput = z.infer<typeof presignFileSchema>;
