import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";
import { hashPassword } from "../lib/password.js";

const hasDb = Boolean(process.env.DATABASE_URL);

function cookieHeader(setCookie: string | string[] | undefined): string {
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (!raw) return "";
  return raw.split(";")[0]!;
}

async function ensureUser(email: string, password: string, displayName: string) {
  const passwordHash = await hashPassword(password);
  return prisma.user.upsert({
    where: { email },
    create: { email, passwordHash, displayName, emailVerifiedAt: new Date() },
    update: { passwordHash, displayName, emailVerifiedAt: new Date() },
  });
}

const doc = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

type Item = { id: string; title: string; spaceId: string; spaceName: string; at: string };

describe.runIf(hasDb)("home integration", () => {
  const stamp = Date.now();
  const aEmail = `home_a_${stamp}@example.com`;
  const bEmail = `home_b_${stamp}@example.com`;
  const oEmail = `home_o_${stamp}@example.com`;
  const emails = [aEmail, bEmail, oEmail];
  const password = "password123";
  let app: Awaited<ReturnType<typeof buildServer>>;
  let aCookie = "";
  let bCookie = "";
  let oCookie = "";
  let aUserId = "";
  const spaceIds: string[] = [];

  const login = async (email: string) => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email, password },
    });
    expect(res.statusCode).toBe(200);
    return cookieHeader(res.headers["set-cookie"]);
  };

  const createSpace = async (cookie: string, name: string) => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie },
      payload: { name, slug: `home-${name.toLowerCase()}-${stamp}` },
    });
    expect(res.statusCode).toBe(201);
    const id = res.json().space.id as string;
    spaceIds.push(id);
    return id;
  };

  const addMember = async (cookie: string, spaceId: string, email: string) => {
    const res = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie },
      payload: { email, role: "editor" },
    });
    expect(res.statusCode).toBeLessThan(300);
  };

  const createPage = async (cookie: string, spaceId: string, title: string) => {
    const res = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie },
      payload: { title: `${title}-${stamp}` },
    });
    expect(res.statusCode).toBe(201);
    return res.json().page.id as string;
  };

  const saveContent = async (cookie: string, pageId: string, text: string) => {
    const res = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie },
      payload: { contentJson: doc(text) },
    });
    expect(res.statusCode).toBe(200);
  };

  const comment = async (cookie: string, pageId: string, body: string, parentId?: string) => {
    const res = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie },
      payload: { body, ...(parentId ? { parentId } : {}) },
    });
    expect(res.statusCode).toBe(201);
    return res.json().comment.id as string;
  };

  const home = async (cookie: string) => {
    const res = await app.inject({ method: "GET", url: "/api/v1/home", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    return res.json() as { recentPages: Item[]; commentedPages: Item[] };
  };

  const ids = (items: Item[]) => items.map((i) => i.id);

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    app = await buildServer();
    await app.ready();
    aUserId = (await ensureUser(aEmail, password, "A")).id;
    await ensureUser(bEmail, password, "B");
    await ensureUser(oEmail, password, "O");
    aCookie = await login(aEmail);
    bCookie = await login(bEmail);
    oCookie = await login(oEmail);
  });

  afterAll(async () => {
    if (spaceIds.length) {
      await prisma.page.deleteMany({ where: { spaceId: { in: spaceIds } } });
      await prisma.spaceMember.deleteMany({ where: { spaceId: { in: spaceIds } } });
      await prisma.space.deleteMany({ where: { id: { in: spaceIds } } });
    }
    await prisma.notification.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.session.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
    await prisma.$disconnect();
  });

  it("requires login", async () => {
    const res = await app.inject({ method: "GET", url: "/api/v1/home" });
    expect(res.statusCode).toBe(401);
  });

  it("recent edits follow my own activity only", async () => {
    const s1 = await createSpace(aCookie, "S1");
    await addMember(aCookie, s1, bEmail);

    // Created but never edited → appears.
    const created = await createPage(aCookie, s1, "Created");
    expect(ids((await home(aCookie)).recentPages)).toContain(created);

    // Page created and edited only by B → not in A's list.
    const othersOnly = await createPage(bCookie, s1, "OthersOnly");
    await saveContent(bCookie, othersOnly, "by b");
    expect(ids((await home(aCookie)).recentPages)).not.toContain(othersOnly);

    // A edits a page B created, then B edits again → still in A's list with A's time.
    const shared = await createPage(bCookie, s1, "Shared");
    await saveContent(aCookie, shared, "by a");
    const aVersion = await prisma.pageVersion.findFirstOrThrow({
      where: { pageId: shared, createdById: aUserId },
      orderBy: { createdAt: "desc" },
    });
    await new Promise((r) => setTimeout(r, 20));
    await saveContent(bCookie, shared, "by b later");

    const recent = (await home(aCookie)).recentPages;
    const item = recent.find((i) => i.id === shared);
    expect(item).toBeDefined();
    // Activity time is the version's last write (T-103).
    expect(item!.at).toBe(aVersion.updatedAt.toISOString());
    expect(item!.spaceName).toBe("S1");
    // Ordered by my activity, newest first.
    const sorted = [...recent].sort((x, y) => y.at.localeCompare(x.at));
    expect(recent).toEqual(sorted);
  });

  it("merged saves use the latest save time (T-103)", async () => {
    const s3 = await createSpace(aCookie, "S3");
    await addMember(aCookie, s3, bEmail);
    const page = await createPage(bCookie, s3, "Merged");

    await saveContent(aCookie, page, "a first");
    await new Promise((r) => setTimeout(r, 20));
    await saveContent(aCookie, page, "a second"); // merged into the same version
    const merged = await prisma.pageVersion.findFirstOrThrow({
      where: { pageId: page, createdById: aUserId },
    });
    expect(merged.updatedAt.getTime()).toBeGreaterThan(merged.createdAt.getTime());

    await new Promise((r) => setTimeout(r, 20));
    await saveContent(bCookie, page, "b later"); // B is now the last editor

    const item = (await home(aCookie)).recentPages.find((i) => i.id === page);
    expect(item?.at).toBe(merged.updatedAt.toISOString());
  });

  it("commented pages count replies but not being mentioned", async () => {
    const s2 = await createSpace(aCookie, "S2");
    await addMember(aCookie, s2, bEmail);

    const replied = await createPage(bCookie, s2, "Replied");
    const root = await comment(bCookie, replied, "root by b");
    await comment(aCookie, replied, "reply by a", root);

    const onlyOthers = await createPage(bCookie, s2, "OnlyOthers");
    await comment(bCookie, onlyOthers, "@A please look");

    const commented = ids((await home(aCookie)).commentedPages);
    expect(commented).toContain(replied);
    expect(commented).not.toContain(onlyOthers);
    expect(commented.filter((id) => id === replied)).toHaveLength(1);
  });

  it("excludes left spaces, archived spaces and deleted pages", async () => {
    // Space owned by O; A edits + comments, then O removes A.
    const left = await createSpace(oCookie, "Left");
    await addMember(oCookie, left, aEmail);
    const leftPage = await createPage(aCookie, left, "LeftPage");
    await comment(aCookie, leftPage, "hi");

    // Space owned by A; edit + comment, then archive.
    const archived = await createSpace(aCookie, "Archived");
    const archivedPage = await createPage(aCookie, archived, "ArchivedPage");
    await comment(aCookie, archivedPage, "hi");

    // Live space; edit + comment, then soft-delete the page.
    const live = await createSpace(aCookie, "Live");
    const deletedPage = await createPage(aCookie, live, "DeletedPage");
    await comment(aCookie, deletedPage, "hi");

    const before = await home(aCookie);
    for (const id of [leftPage, archivedPage, deletedPage]) {
      expect(ids(before.recentPages)).toContain(id);
      expect(ids(before.commentedPages)).toContain(id);
    }

    const remove = await app.inject({
      method: "DELETE",
      url: `/api/v1/spaces/${left}/members/${aUserId}`,
      headers: { cookie: oCookie },
    });
    expect(remove.statusCode).toBeLessThan(300);
    const archive = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${archived}/archive`,
      headers: { cookie: aCookie },
    });
    expect(archive.statusCode).toBeLessThan(300);
    const del = await app.inject({
      method: "DELETE",
      url: `/api/v1/pages/${deletedPage}`,
      headers: { cookie: aCookie },
    });
    expect(del.statusCode).toBe(204);

    const after = await home(aCookie);
    for (const id of [leftPage, archivedPage, deletedPage]) {
      expect(ids(after.recentPages)).not.toContain(id);
      expect(ids(after.commentedPages)).not.toContain(id);
    }
  });
});
