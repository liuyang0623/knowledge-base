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
    create: {
      email,
      passwordHash,
      displayName,
      emailVerifiedAt: new Date(),
    },
    update: {
      passwordHash,
      displayName,
      emailVerifiedAt: new Date(),
    },
  });
}

describe.runIf(hasDb)("search integration", () => {
  const stamp = Date.now();
  const adminEmail = `srch_admin_${stamp}@example.com`;
  const viewerEmail = `srch_vw_${stamp}@example.com`;
  const outsiderEmail = `srch_out_${stamp}@example.com`;
  const password = "password123";
  const slug = `search-${stamp}`;
  let app: Awaited<ReturnType<typeof buildServer>>;
  let adminCookie = "";
  let viewerCookie = "";
  let outsiderCookie = "";
  let spaceId = "";
  let titlePageId = "";
  let bodyPageId = "";
  let deletedPageId = "";

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    app = await buildServer();
    await app.ready();

    await ensureUser(adminEmail, password, "Admin");
    await ensureUser(viewerEmail, password, "Viewer");
    await ensureUser(outsiderEmail, password, "Outsider");

    const login = async (email: string) => {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email, password },
      });
      expect(res.statusCode).toBe(200);
      return cookieHeader(res.headers["set-cookie"]);
    };

    adminCookie = await login(adminEmail);
    viewerCookie = await login(viewerEmail);
    outsiderCookie = await login(outsiderEmail);

    const create = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie: adminCookie },
      payload: { name: "Search Space", slug },
    });
    expect(create.statusCode).toBe(201);
    spaceId = create.json().space.id;

    await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: adminCookie },
      payload: { email: viewerEmail, role: "viewer" },
    });

    const byTitle = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: adminCookie },
      payload: { title: "发版流程手册" },
    });
    expect(byTitle.statusCode).toBe(201);
    titlePageId = byTitle.json().page.id;

    const byBody = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: adminCookie },
      payload: {
        title: "其他页",
        contentJson: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "包含关键词蓝绿部署说明" }],
            },
          ],
        },
      },
    });
    expect(byBody.statusCode).toBe(201);
    bodyPageId = byBody.json().page.id;

    const doomed = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: adminCookie },
      payload: { title: "即将删除的唯一词XYZSEARCHDEL" },
    });
    expect(doomed.statusCode).toBe(201);
    deletedPageId = doomed.json().page.id;
    const del = await app.inject({
      method: "DELETE",
      url: `/api/v1/pages/${deletedPageId}`,
      headers: { cookie: adminCookie },
    });
    expect(del.statusCode).toBe(204);
  });

  afterAll(async () => {
    if (spaceId) {
      await prisma.page.deleteMany({ where: { spaceId } });
      await prisma.spaceMember.deleteMany({ where: { spaceId } });
      await prisma.space.deleteMany({ where: { id: spaceId } });
    }
    await prisma.session.deleteMany({
      where: {
        user: {
          email: { in: [adminEmail, viewerEmail, outsiderEmail] },
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        email: { in: [adminEmail, viewerEmail, outsiderEmail] },
      },
    });
    await app.close();
    await prisma.$disconnect();
  });

  it("empty q returns empty results", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/search?q=`,
      headers: { cookie: viewerCookie },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().results).toEqual([]);
  });

  it("member finds by title", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/search?q=${encodeURIComponent("发版流程")}`,
      headers: { cookie: viewerCookie },
    });
    expect(res.statusCode).toBe(200);
    const ids = res.json().results.map((r: { id: string }) => r.id);
    expect(ids).toContain(titlePageId);
    const hit = res
      .json()
      .results.find((r: { id: string }) => r.id === titlePageId);
    expect(hit.snippet).toBeNull();
  });

  it("member finds by body text", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/search?q=${encodeURIComponent("蓝绿部署")}`,
      headers: { cookie: viewerCookie },
    });
    expect(res.statusCode).toBe(200);
    const ids = res.json().results.map((r: { id: string }) => r.id);
    expect(ids).toContain(bodyPageId);
    const hit = res
      .json()
      .results.find((r: { id: string }) => r.id === bodyPageId);
    expect(hit.snippet).toBe("包含关键词蓝绿部署说明");
  });

  it("excludes soft-deleted pages", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/search?q=XYZSEARCHDEL`,
      headers: { cookie: adminCookie },
    });
    expect(res.statusCode).toBe(200);
    const ids = res.json().results.map((r: { id: string }) => r.id);
    expect(ids).not.toContain(deletedPageId);
  });

  it("non-member gets 404", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/search?q=发版`,
      headers: { cookie: outsiderCookie },
    });
    expect(res.statusCode).toBe(404);
  });

  it("title change updates search index", async () => {
    const unique = `TITLECHG_${stamp}`;
    const patch = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${bodyPageId}`,
      headers: { cookie: adminCookie },
      payload: { title: unique },
    });
    expect(patch.statusCode).toBe(200);

    const res = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/search?q=${unique}`,
      headers: { cookie: viewerCookie },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().results.map((r: { id: string }) => r.id)).toContain(
      bodyPageId,
    );
  });
});
