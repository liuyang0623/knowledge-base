import type { PageVersion, User } from "@prisma/client";
import type { PageVersionDetail, PageVersionSummary } from "@kb/shared";
import { publicAvatarUrl } from "./public-user.js";

/** Fields loaded per version author (T-13 adds avatar columns). */
export type VersionAuthorRow = Pick<User, "id" | "displayName" | "avatarKey" | "avatarUrl">;

/** Prisma `select` for version authors. */
export const versionAuthorSelect = {
  id: true,
  displayName: true,
  avatarKey: true,
  avatarUrl: true,
} as const;

const UNKNOWN_AUTHOR_NAME = "未知用户";

function authorOf(createdById: string, usersById: Map<string, VersionAuthorRow>) {
  const u = usersById.get(createdById);
  if (!u) return { id: createdById, displayName: UNKNOWN_AUTHOR_NAME, avatarUrl: null };
  return { id: u.id, displayName: u.displayName, avatarUrl: publicAvatarUrl(u) };
}

export function toPageVersionSummary(
  row: PageVersion,
  usersById: Map<string, VersionAuthorRow>,
): PageVersionSummary {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    createdBy: authorOf(row.createdById, usersById),
  };
}

export function toPageVersionDetail(
  row: PageVersion,
  usersById: Map<string, VersionAuthorRow>,
): PageVersionDetail {
  return {
    ...toPageVersionSummary(row, usersById),
    pageId: row.pageId,
    contentJson: row.contentJson,
  };
}
