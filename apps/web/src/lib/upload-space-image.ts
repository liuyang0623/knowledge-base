import {
  ALLOWED_UPLOAD_MIME_TYPES,
  DEFAULT_MAX_UPLOAD_BYTES,
  type AllowedUploadMimeType,
} from "@kb/shared";
import type { UploadImageResult } from "@kb/editor";
import { api } from "@/lib/api";

const allowed = new Set<string>(ALLOWED_UPLOAD_MIME_TYPES);

export function assertUploadableImage(
  file: File,
  maxBytes = DEFAULT_MAX_UPLOAD_BYTES,
): asserts file is File {
  if (!allowed.has(file.type)) {
    throw new Error("仅支持 JPEG / PNG / GIF / WebP 图片");
  }
  if (file.size <= 0 || file.size > maxBytes) {
    throw new Error(`图片不能超过 ${Math.floor(maxBytes / (1024 * 1024))} MB`);
  }
}

/** presign → PUT → complete → short-lived read URL */
export async function uploadSpaceImage(
  spaceId: string,
  file: File,
): Promise<UploadImageResult> {
  assertUploadableImage(file);
  const mimeType = file.type as AllowedUploadMimeType;

  const presign = await api.presignFile(spaceId, {
    mimeType,
    sizeBytes: file.size,
    filename: file.name,
  });

  const put = await fetch(presign.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": mimeType,
      ...presign.headers,
    },
    body: file,
  });
  if (!put.ok) {
    throw new Error(`上传到对象存储失败（${put.status}）`);
  }

  await api.completeFile(presign.file.id);
  const read = await api.getFileUrl(presign.file.id);
  return {
    src: read.url,
    fileId: presign.file.id,
    alt: file.name,
  };
}
