import type { Page } from "@prisma/client";
import type { PageDetail, PageSummary } from "@kb/shared";

export function toPageSummary(page: Page): PageSummary {
  return {
    id: page.id,
    spaceId: page.spaceId,
    parentId: page.parentId,
    title: page.title,
    status: page.status,
    sortOrder: page.sortOrder,
    createdById: page.createdById,
    updatedById: page.updatedById,
    createdAt: page.createdAt.toISOString(),
    updatedAt: page.updatedAt.toISOString(),
  };
}

export function toPageDetail(page: Page): PageDetail {
  return {
    ...toPageSummary(page),
    contentJson: page.contentJson,
  };
}
