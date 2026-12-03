import type { PageVersion, User } from "@prisma/client";
import type { PageVersionDetail, PageVersionSummary } from "@kb/shared";

const UNKNOWN_AUTHOR = { id: "00000000-0000-4000-8000-000000000000", displayName: "未知用户" };

function authorOf(
  createdById: string,
  usersById: Map<string, Pick<User, "id" | "displayName">>,
) {
  const u = usersById.get(createdById);
  if (!u) return { id: createdById, displayName: UNKNOWN_AUTHOR.displayName };
  return { id: u.id, displayName: u.displayName };
}

export function toPageVersionSummary(
  row: PageVersion,
  usersById: Map<string, Pick<User, "id" | "displayName">>,
): PageVersionSummary {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    createdBy: authorOf(row.createdById, usersById),
  };
}

export function toPageVersionDetail(
  row: PageVersion,
  usersById: Map<string, Pick<User, "id" | "displayName">>,
): PageVersionDetail {
  return {
    ...toPageVersionSummary(row, usersById),
    pageId: row.pageId,
    contentJson: row.contentJson,
  };
}
