import {
  AVATAR_MAX_BYTES,
  AVATAR_MIME_TYPES,
  type AvatarMimeType,
  type PublicUser,
} from "@kb/shared";

import { api } from "@/lib/api";

/** Window event fired after the current user's profile changes (T-12). */
export const ME_UPDATED_EVENT = "kb:me-updated";

export function emitMeUpdated(user: PublicUser) {
  window.dispatchEvent(new CustomEvent<PublicUser>(ME_UPDATED_EVENT, { detail: user }));
}

/** Browser-side check before uploading; returns a user-facing error or null. */
export function avatarFileError(file: File): string | null {
  if (!(AVATAR_MIME_TYPES as readonly string[]).includes(file.type)) {
    return "头像仅支持 JPEG / PNG / WebP";
  }
  if (file.size <= 0 || file.size > AVATAR_MAX_BYTES) {
    return `头像不能超过 ${AVATAR_MAX_BYTES / (1024 * 1024)} MB`;
  }
  return null;
}

/** presign → PUT to object storage → complete. Throws on failure. */
export async function uploadAvatar(file: File): Promise<PublicUser> {
  const problem = avatarFileError(file);
  if (problem) throw new Error(problem);
  const mimeType = file.type as AvatarMimeType;

  const presign = await api.presignAvatar({ mimeType, sizeBytes: file.size });
  const put = await fetch(presign.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": mimeType, ...presign.headers },
    body: file,
  });
  if (!put.ok) {
    throw new Error(`上传到对象存储失败（${put.status}）`);
  }
  const done = await api.completeAvatar(presign.key);
  return done.user;
}
