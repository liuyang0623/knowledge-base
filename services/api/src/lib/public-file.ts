import type { FileObject } from "@prisma/client";
import type { PublicFile } from "@kb/shared";

export function toPublicFile(row: FileObject): PublicFile {
  return {
    id: row.id,
    spaceId: row.spaceId,
    key: row.key,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    status: row.status,
    uploadedById: row.uploadedById,
    createdAt: row.createdAt.toISOString(),
  };
}

export function sanitizeFilename(name: string | undefined): string {
  const base = (name ?? "upload").split(/[/\\]/).pop() ?? "upload";
  const cleaned = base.replace(/[^\w.\-()+ ]+/g, "_").trim() || "upload";
  return cleaned.slice(0, 180);
}
