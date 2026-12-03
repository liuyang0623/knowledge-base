import { z } from "zod";

/** Avatar formats: no GIF (animated) and no SVG (can carry script). T-12. */
export const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AvatarMimeType = (typeof AVATAR_MIME_TYPES)[number];

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

/** File extension stored in the object key for each avatar MIME type. */
export const AVATAR_EXTENSIONS: Record<AvatarMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(64),
  })
  .strict();

export const avatarPresignSchema = z.object({
  mimeType: z.enum(AVATAR_MIME_TYPES),
  sizeBytes: z.number().int().positive().max(AVATAR_MAX_BYTES),
});

export const avatarCompleteSchema = z.object({
  key: z.string().min(1).max(255),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AvatarPresignInput = z.infer<typeof avatarPresignSchema>;
export type AvatarCompleteInput = z.infer<typeof avatarCompleteSchema>;

export type AvatarPresignResult = {
  key: string;
  uploadUrl: string;
  headers: Record<string, string>;
  expiresAt: string;
};
