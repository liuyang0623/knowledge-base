import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";
import { hashPassword } from "../lib/password.js";
import {
  EDIT_MERGE_WINDOW_MS,
  PAGE_VERSION_RETENTION,
  prunePageVersionsAcrossPages,
} from "../lib/page-versions.js";

const hasDb = Boolean(process.env.DATABASE_URL);

function cookieHeader(setCookie: string | string[] | undefined): string {
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (!raw) return "";
  return raw.split(";")[0]!;
}

type Who = "a" | "b";

const doc = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

describe.runIf(hasDb)("page version merge + retention (T-103)", () => {
  const stamp = Date.now();
  const emails: Record<Who, string> = {
    a: `pvr_a_${stamp}@example.com`,
    b: `pvr_b_${stamp}@example.com`,
  };
  const allEmails = Object.values(emails);
  const password = "password123";
  let app: Awaited<ReturnType<typeof buildServer>>;
  const cookie = {} as Record<Who, string>;
  const ids = {} as Record<Who, string>;
  let spaceId = "";

  const inject = (
    method: "GET" | "POST" | "PATCH",
    url: string,
    who: Who,
    payload?: Record<string, unknown>,
  ) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      headers: { cookie: cookie[who] },
      ...(payload ? { payload } : {}),
    });

  const createPage = async (title: string) => {
    const res = await inject("POST", `/spaces/${spaceId}/pages`, "a", { title: `${title}-${stamp}` });
    expect(res.statusCode).toBe(201);
    return res.json().page.id as string;
  };

  const save = async (who: Who, pageId: string, text: string) => {
    const res = await inject("PATCH", `/pages/${pageId}`, who, { contentJson: doc(text) });
    expect(res.statusCode).toBe(200);
  };

  const versions = (pageId: string) =>
    prisma.pageVersion.findMany({
      where: { pageId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

  /** Push every version of a page outside the merge window. */
  const ageAll = (pageId: string) =>
    prisma.pageVersion.updateMany({
      where: { pageId },
      data: { createdAt: new Date(Date.now() - EDIT_MERGE_WINDOW_MS - 60_000) },
    });

  /** Seed `n` old versions (days ago, author B) so new saves by A never merge into them. */
  const seed = async (pageId: string, n: number) => {
    const base = Date.now() - 7 * 24 * 3600 * 1000;
    await prisma.pageVersion.createMany({
      data: Array.from({ length: n }, (_, i) => ({
        pageId,
        title: `seed-${i}`,
        contentJson: doc(`seed-${i}`),
        createdById: ids.b,
        kind: "edit",
        createdAt: new Date(base + i * 1000),
        updatedAt: new Date(base + i * 1000),
      })),
    });
  };

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    app = await buildServer();
    await app.ready();
    const passwordHash = await hashPassword(password);
    for (const who of Object.keys(emails) as Who[]) {
      const email = emails[who];
      const user = await prisma.user.upsert({
        where: { email },
        create: { email, passwordHash, displayName: who, emailVerifiedAt: new Date() },
        update: { passwordHash, displayName: who, emailVerifiedAt: new Date() },
      });
      ids[who] = user.id;
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email, password },
      });
      expect(login.statusCode).toBe(200);
      cookie[who] = cookieHeader(login.headers["set-cookie"]);
    }
    const space = await inject("POST", "/spaces", "a", {
      name: "Retention",
      slug: `version-retention-${stamp}`,
    });
    expect(space.statusCode).toBe(201);
    spaceId = space.json().space.id;
    const add = await inject("POST", `/spaces/${spaceId}/members`, "a", {
      email: emails.b,
      role: "editor",
    });
    expect(add.statusCode).toBeLessThan(300);
  });

  afterAll(async () => {
    if (spaceId) {
      await prisma.page.deleteMany({ where: { spaceId } });
      await prisma.spaceMember.deleteMany({ where: { spaceId } });
      await prisma.space.deleteMany({ where: { id: spaceId } });
    }
    await prisma.notification.deleteMany({ where: { user: { email: { in: allEmails } } } });
    await prisma.session.deleteMany({ where: { user: { email: { in: allEmails } } } });
    await prisma.user.deleteMany({ where: { email: { in: allEmails } } });
    await app.close();
    await prisma.$disconnect();
  });

  it("merges same-author saves within the window", async () => {
    const pageId = await createPage("Merge");
    await save("a", pageId, "first");
    await new Promise((r) => setTimeout(r, 15));
    await save("a", pageId, "second");

    const rows = await versions(pageId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.kind).toBe("edit");
    expect(rows[0]!.contentJson).toEqual(doc("second"));
    expect(rows[0]!.updatedAt.getTime()).toBeGreaterThan(rows[0]!.createdAt.getTime());

    const list = await inject("GET", `/pages/${pageId}/versions`, "b");
    expect(list.json().versions[0].updatedAt).toBe(rows[0]!.updatedAt.toISOString());
  });

  it("window is anchored at creation; another author starts a new version", async () => {
    const pageId = await createPage("Window");
    await save("a", pageId, "one");
    await ageAll(pageId);
    await save("a", pageId, "two");
    expect(await versions(pageId)).toHaveLength(2);

    await save("b", pageId, "three by b");
    const rows = await versions(pageId);
    expect(rows).toHaveLength(3);
    expect(rows[0]!.createdById).toBe(ids.b);
    expect(rows[1]!.contentJson).toEqual(doc("two"));
  });

  it("publish adds a version, is never merged into, and edits after it add a new one", async () => {
    const pageId = await createPage("Publish");
    await save("a", pageId, "draft");
    const publish = await inject("PATCH", `/pages/${pageId}`, "a", { status: "published" });
    expect(publish.statusCode).toBe(200);
    await save("a", pageId, "after publish");

    const rows = await versions(pageId);
    expect(rows.map((r) => r.kind)).toEqual(["edit", "publish", "edit"]);
    expect(rows[1]!.contentJson).toEqual(doc("draft"));
  });

  it("restore writes two restore versions; the next edit is a new version", async () => {
    const pageId = await createPage("Restore");
    await save("a", pageId, "v1");
    const v1 = (await versions(pageId))[0]!;
    await ageAll(pageId);
    await save("a", pageId, "v2");

    const restore = await inject("POST", `/pages/${pageId}/versions/${v1.id}/restore`, "a");
    expect(restore.statusCode).toBe(200);
    await save("a", pageId, "after restore");

    const kinds = (await versions(pageId)).map((r) => r.kind);
    expect(kinds).toEqual(["edit", "restore", "restore", "edit", "edit"]);
  });

  it("keeps the newest 50 on insert; other pages untouched; merge does not prune", async () => {
    const pageId = await createPage("Cap");
    const other = await createPage("Other");
    await seed(pageId, PAGE_VERSION_RETENTION);
    await seed(other, PAGE_VERSION_RETENTION + 3);
    const oldest = (await versions(pageId)).at(-1)!;

    await save("a", pageId, "insert #51");
    let rows = await versions(pageId);
    expect(rows).toHaveLength(PAGE_VERSION_RETENTION);
    expect(rows.some((r) => r.id === oldest.id)).toBe(false);
    expect(rows[0]!.contentJson).toEqual(doc("insert #51"));
    expect(await prisma.pageVersion.count({ where: { pageId: other } })).toBe(
      PAGE_VERSION_RETENTION + 3,
    );

    // Merge into A's fresh snapshot: count unchanged, nothing else deleted.
    const before = rows.map((r) => r.id).sort();
    await save("a", pageId, "merged");
    rows = await versions(pageId);
    expect(rows.map((r) => r.id).sort()).toEqual(before);

    // Version list returns all kept versions.
    const list = await inject("GET", `/pages/${pageId}/versions`, "b");
    expect(list.json().versions).toHaveLength(PAGE_VERSION_RETENTION);
  });

  it("restore at the cap prunes once, removing exactly two", async () => {
    const pageId = await createPage("RestoreCap");
    await seed(pageId, PAGE_VERSION_RETENTION);
    const before = await versions(pageId);
    const target = before[10]!;

    const res = await inject("POST", `/pages/${pageId}/versions/${target.id}/restore`, "a");
    expect(res.statusCode).toBe(200);
    const after = await versions(pageId);
    expect(after).toHaveLength(PAGE_VERSION_RETENTION);
    const removed = before.filter((v) => !after.some((a) => a.id === v.id));
    expect(removed.map((v) => v.id)).toEqual(before.slice(-2).map((v) => v.id));
  });

  it("backfill prune: dry-run reports only, apply trims to 50 (scoped to test pages)", async () => {
    const big = await createPage("Big");
    const small = await createPage("Small");
    await seed(big, PAGE_VERSION_RETENTION + 7);
    await seed(small, 3);
    const scope = [big, small];

    const dry = await prunePageVersionsAcrossPages(prisma, { apply: false, pageIds: scope });
    expect(dry.pages).toEqual([{ pageId: big, total: PAGE_VERSION_RETENTION + 7, toDelete: 7 }]);
    expect(dry.totalToDelete).toBe(7);
    expect(dry.deleted).toBe(0);
    expect(await prisma.pageVersion.count({ where: { pageId: big } })).toBe(
      PAGE_VERSION_RETENTION + 7,
    );

    const applied = await prunePageVersionsAcrossPages(prisma, { apply: true, pageIds: scope });
    expect(applied.deleted).toBe(7);
    expect(await prisma.pageVersion.count({ where: { pageId: big } })).toBe(PAGE_VERSION_RETENTION);
    expect(await prisma.pageVersion.count({ where: { pageId: small } })).toBe(3);

    expect(
      (await prunePageVersionsAcrossPages(prisma, { apply: true, pageIds: [] })).deleted,
    ).toBe(0);
  });
});
