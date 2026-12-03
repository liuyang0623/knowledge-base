import type { Prisma, PrismaClient } from "@prisma/client";

type Tx = Prisma.TransactionClient | PrismaClient;

/** TipTap JSON node shape we care about (loose). */
type JsonNode = {
  type?: unknown;
  attrs?: Record<string, unknown> | null;
  content?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Recursively collect TipTap `pageLink` attrs.pageId values (deduped).
 * Ignores missing / non-string ids.
 */
export function extractPageLinkIds(contentJson: unknown): string[] {
  const ids = new Set<string>();

  const walk = (node: unknown) => {
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    if (!isRecord(node)) return;

    const n = node as JsonNode;
    if (n.type === "pageLink") {
      const pageId = n.attrs?.pageId;
      if (typeof pageId === "string" && pageId.length > 0) {
        ids.add(pageId);
      }
    }

    if (Array.isArray(n.content)) {
      for (const child of n.content) walk(child);
    }
  };

  walk(contentJson);
  return [...ids];
}

/**
 * Replace all outbound `page_links` for `fromPageId` with targets found in
 * contentJson. Skips self / missing / soft-deleted / other-space targets.
 */
export async function syncPageLinksFromContent(args: {
  fromPageId: string;
  spaceId: string;
  contentJson: unknown;
  tx: Tx;
}): Promise<void> {
  const { fromPageId, spaceId, contentJson, tx } = args;
  const rawIds = extractPageLinkIds(contentJson).filter((id) => id !== fromPageId);

  let validIds: string[] = [];
  if (rawIds.length > 0) {
    const pages = await tx.page.findMany({
      where: {
        id: { in: rawIds },
        spaceId,
        deletedAt: null,
      },
      select: { id: true },
    });
    validIds = pages.map((p) => p.id);
  }

  await tx.pageLink.deleteMany({ where: { fromPageId } });

  if (validIds.length === 0) return;

  await tx.pageLink.createMany({
    data: validIds.map((toPageId) => ({ fromPageId, toPageId })),
    skipDuplicates: true,
  });
}
