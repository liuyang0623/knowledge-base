import { Prisma, type PrismaClient } from "@prisma/client";

type Tx = Prisma.TransactionClient | PrismaClient;

/** Versions kept per page; also the version-list limit (T-103, PRD F-VER-05). */
export const PAGE_VERSION_RETENTION = 50;

/** Same-author edit saves within this window of a snapshot's creation merge into it. */
export const EDIT_MERGE_WINDOW_MS = 10 * 60 * 1000;

export type PageVersionKind = "edit" | "publish" | "restore";

type SnapshotInput = {
  pageId: string;
  title: string;
  contentJson: unknown;
  userId: string;
};

/** Insert a new snapshot. Callers must call `prunePageVersions` after their inserts. */
export async function addPageVersion(
  tx: Tx,
  kind: PageVersionKind,
  input: SnapshotInput,
): Promise<void> {
  await tx.pageVersion.create({
    data: {
      pageId: input.pageId,
      title: input.title,
      contentJson: input.contentJson as Prisma.InputJsonValue,
      createdById: input.userId,
      kind,
    },
  });
}

/**
 * Content save: merge into the latest snapshot when it is the same author's `edit`
 * created less than `EDIT_MERGE_WINDOW_MS` ago (window does not slide); otherwise
 * insert a new `edit` and prune. Returns whether a new row was inserted.
 */
export async function writeEditSnapshot(
  tx: Tx,
  input: SnapshotInput,
  now: Date = new Date(),
): Promise<"merged" | "inserted"> {
  const latest = await tx.pageVersion.findFirst({
    where: { pageId: input.pageId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, kind: true, createdById: true, createdAt: true },
  });

  if (
    latest &&
    latest.kind === "edit" &&
    latest.createdById === input.userId &&
    now.getTime() - latest.createdAt.getTime() < EDIT_MERGE_WINDOW_MS
  ) {
    await tx.pageVersion.update({
      where: { id: latest.id },
      data: {
        title: input.title,
        contentJson: input.contentJson as Prisma.InputJsonValue,
        updatedAt: now,
      },
    });
    return "merged";
  }

  await addPageVersion(tx, "edit", input);
  await prunePageVersions(tx, input.pageId);
  return "inserted";
}

/**
 * Keep only the newest `PAGE_VERSION_RETENTION` versions of a page
 * (`created_at desc, id desc`). Returns the number of deleted rows.
 */
export async function prunePageVersions(tx: Tx, pageId: string): Promise<number> {
  return tx.$executeRaw(Prisma.sql`
    DELETE FROM page_versions
    WHERE page_id = ${pageId}::uuid
      AND id NOT IN (
        SELECT id FROM page_versions
        WHERE page_id = ${pageId}::uuid
        ORDER BY created_at DESC, id DESC
        LIMIT ${PAGE_VERSION_RETENTION}
      )
  `);
}

export type PruneReport = {
  pages: Array<{ pageId: string; total: number; toDelete: number }>;
  totalToDelete: number;
  deleted: number;
};

/**
 * Backfill cleanup for pages already over the limit. Dry-run unless `apply` is true.
 * `pageIds` limits the scope (tests must always pass it). Each page is pruned in its
 * own transaction.
 */
export async function prunePageVersionsAcrossPages(
  db: PrismaClient,
  { apply, pageIds }: { apply: boolean; pageIds?: string[] },
): Promise<PruneReport> {
  if (pageIds && pageIds.length === 0) {
    return { pages: [], totalToDelete: 0, deleted: 0 };
  }
  const scope = pageIds
    ? Prisma.sql`WHERE page_id IN (${Prisma.join(pageIds.map((id) => Prisma.sql`${id}::uuid`))})`
    : Prisma.empty;
  const rows = await db.$queryRaw<Array<{ page_id: string; total: bigint }>>(Prisma.sql`
    SELECT page_id, count(*) AS total
    FROM page_versions
    ${scope}
    GROUP BY page_id
    HAVING count(*) > ${PAGE_VERSION_RETENTION}
    ORDER BY count(*) DESC
  `);
  const pages = rows.map((r) => {
    const total = Number(r.total);
    return { pageId: r.page_id, total, toDelete: total - PAGE_VERSION_RETENTION };
  });
  const totalToDelete = pages.reduce((sum, p) => sum + p.toDelete, 0);

  let deleted = 0;
  if (apply) {
    for (const p of pages) {
      deleted += await db.$transaction((tx) => prunePageVersions(tx, p.pageId));
    }
  }
  return { pages, totalToDelete, deleted };
}
