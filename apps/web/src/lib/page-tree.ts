import type { PageSummary } from "@kb/shared";

export type PageTreeRow = {
  page: PageSummary;
  depth: number;
  isLast: boolean;
  /** Whether each ancestor depth still has a continuing vertical rail. */
  ancestorContinues: boolean[];
  childCount: number;
};

function sortPages(a: PageSummary, b: PageSummary) {
  return (
    a.sortOrder - b.sortOrder ||
    a.createdAt.localeCompare(b.createdAt) ||
    a.title.localeCompare(b.title)
  );
}

/** Flatten pages into depth-first tree rows for sidebar / indented lists. */
export function buildPageTreeRows(pages: PageSummary[]): PageTreeRow[] {
  const byParent = new Map<string | null, PageSummary[]>();
  for (const page of pages) {
    const key = page.parentId;
    const list = byParent.get(key) ?? [];
    list.push(page);
    byParent.set(key, list);
  }
  for (const list of byParent.values()) {
    list.sort(sortPages);
  }

  const rows: PageTreeRow[] = [];
  const visit = (
    parentId: string | null,
    depth: number,
    ancestorContinues: boolean[],
  ) => {
    const children = byParent.get(parentId) ?? [];
    children.forEach((page, index) => {
      const isLast = index === children.length - 1;
      const nested = byParent.get(page.id) ?? [];
      rows.push({
        page,
        depth,
        isLast,
        ancestorContinues,
        childCount: nested.length,
      });
      visit(page.id, depth + 1, [...ancestorContinues, !isLast]);
    });
  };

  const ids = new Set(pages.map((p) => p.id));
  const roots = pages.filter((p) => !p.parentId || !ids.has(p.parentId));
  const rootIds = new Set(roots.map((r) => r.id));
  const orderedRoots = (byParent.get(null) ?? []).filter((p) =>
    rootIds.has(p.id),
  );
  const extraRoots = roots.filter(
    (p) => p.parentId && !orderedRoots.some((r) => r.id === p.id),
  );
  const allRoots = [...orderedRoots, ...extraRoots].sort(sortPages);

  allRoots.forEach((page, index) => {
    const isLast = index === allRoots.length - 1;
    const nested = byParent.get(page.id) ?? [];
    rows.push({
      page,
      depth: 0,
      isLast,
      ancestorContinues: [],
      childCount: nested.length,
    });
    visit(page.id, 1, [!isLast]);
  });

  return rows;
}

export function firstPageId(pages: PageSummary[]): string | null {
  const rows = buildPageTreeRows(pages);
  return rows[0]?.page.id ?? null;
}
