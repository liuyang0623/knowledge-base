/**
 * Horizontal authz matrix (T-70 / NF-03).
 *
 * Status convention (see space-auth):
 * - Non-member reads/writes space-scoped resources → 404 (NOT_FOUND, no leak)
 * - Member without role (viewer writing) → 403
 * - Cross-user notifications → 404 on others' ids
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";
import { hashPassword } from "../lib/password.js";
import { createNotification } from "../lib/notifications.js";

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

describe.runIf(hasDb)("authz horizontal isolation", () => {
  const stamp = Date.now();
  const password = "password123";
  const ownerEmail = `az_owner_${stamp}@example.com`;
  const outsiderEmail = `az_out_${stamp}@example.com`;
  const otherOwnerEmail = `az_other_${stamp}@example.com`;

  let app: Awaited<ReturnType<typeof buildServer>>;
  let ownerCookie = "";
  let outsiderCookie = "";
  let otherOwnerCookie = "";
  let spaceAId = "";
  let spaceBId = "";
  let pageAId = "";
  let ownerId = "";
  let outsiderId = "";
  let otherOwnerId = "";
  let nOtherId = "";

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    process.env.NOTIFICATION_EMAIL_DISABLED = "1";
    app = await buildServer();
    await app.ready();

    const owner = await ensureUser(ownerEmail, password, "Owner A");
    const outsider = await ensureUser(outsiderEmail, password, "Outsider");
    const other = await ensureUser(otherOwnerEmail, password, "Owner B");
    ownerId = owner.id;
    outsiderId = outsider.id;
    otherOwnerId = other.id;

    const login = async (email: string) => {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email, password },
      });
      expect(res.statusCode).toBe(200);
      return cookieHeader(res.headers["set-cookie"]);
    };

    ownerCookie = await login(ownerEmail);
    outsiderCookie = await login(outsiderEmail);
    otherOwnerCookie = await login(otherOwnerEmail);

    const spaceA = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie: ownerCookie },
      payload: { name: "Authz A", slug: `az-a-${stamp}` },
    });
    expect(spaceA.statusCode).toBe(201);
    spaceAId = spaceA.json().space.id;

    const spaceB = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie: otherOwnerCookie },
      payload: { name: "Authz B", slug: `az-b-${stamp}` },
    });
    expect(spaceB.statusCode).toBe(201);
    spaceBId = spaceB.json().space.id;

    const page = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceAId}/pages`,
      headers: { cookie: ownerCookie },
      payload: { title: "Secret page" },
    });
    expect(page.statusCode).toBe(201);
    pageAId = page.json().page.id;

    const n = await createNotification({
      userId: otherOwnerId,
      type: "system",
      title: "B only",
    });
    nOtherId = n.id;
  });

  afterAll(async () => {
    const emails = [ownerEmail, outsiderEmail, otherOwnerEmail];
    const users = await prisma.user.findMany({
      where: { email: { in: emails } },
      select: { id: true },
    });
    const userIds = users.map((u) => u.id);
    if (userIds.length) {
      await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.notificationPreference.deleteMany({
        where: { userId: { in: userIds } },
      });
    }
    for (const sid of [spaceAId, spaceBId].filter(Boolean)) {
      await prisma.comment.deleteMany({
        where: { page: { spaceId: sid } },
      });
      await prisma.page.deleteMany({ where: { spaceId: sid } });
      await prisma.spaceMember.deleteMany({ where: { spaceId: sid } });
      await prisma.space.deleteMany({ where: { id: sid } });
    }
    await prisma.session.deleteMany({
      where: { user: { email: { in: emails } } },
    });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
    await prisma.$disconnect();
  });

  it("spaces: outsider cannot read or manage space A", async () => {
    const get = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceAId}`,
      headers: { cookie: outsiderCookie },
    });
    expect(get.statusCode).toBe(404);

    const members = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceAId}/members`,
      headers: { cookie: outsiderCookie },
    });
    expect(members.statusCode).toBe(404);

    const add = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceAId}/members`,
      headers: { cookie: outsiderCookie },
      payload: { email: outsiderEmail, role: "viewer" },
    });
    expect([403, 404]).toContain(add.statusCode);
  });

  it("pages: outsider cannot list/get/create/patch/delete", async () => {
    const list = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceAId}/pages`,
      headers: { cookie: outsiderCookie },
    });
    expect(list.statusCode).toBe(404);

    const get = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageAId}`,
      headers: { cookie: outsiderCookie },
    });
    expect(get.statusCode).toBe(404);

    const create = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceAId}/pages`,
      headers: { cookie: outsiderCookie },
      payload: { title: "Hack" },
    });
    expect(create.statusCode).toBe(404);

    const patch = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageAId}`,
      headers: { cookie: outsiderCookie },
      payload: { title: "Hacked" },
    });
    expect(patch.statusCode).toBe(404);

    const del = await app.inject({
      method: "DELETE",
      url: `/api/v1/pages/${pageAId}`,
      headers: { cookie: outsiderCookie },
    });
    expect(del.statusCode).toBe(404);

    const still = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageAId}`,
      headers: { cookie: ownerCookie },
    });
    expect(still.statusCode).toBe(200);
    expect(still.json().page.title).toBe("Secret page");
  });

  it("comments: outsider cannot list or post", async () => {
    const list = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageAId}/comments`,
      headers: { cookie: outsiderCookie },
    });
    expect(list.statusCode).toBe(404);

    const post = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageAId}/comments`,
      headers: { cookie: outsiderCookie },
      payload: { body: "nope" },
    });
    expect(post.statusCode).toBe(404);
  });

  it("search: outsider cannot search space A", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceAId}/search?q=Secret`,
      headers: { cookie: outsiderCookie },
    });
    expect(res.statusCode).toBe(404);
  });

  it("notifications: cannot mark others' notification read", async () => {
    const res = await app.inject({
      method: "POST",
      url: `/api/v1/notifications/${nOtherId}/read`,
      headers: { cookie: ownerCookie },
    });
    expect(res.statusCode).toBe(404);

    const row = await prisma.notification.findUniqueOrThrow({
      where: { id: nOtherId },
    });
    expect(row.readAt).toBeNull();
    expect(row.userId).toBe(otherOwnerId);
  });

  it("cross-space: space B owner is outsider to space A pages", async () => {
    const get = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageAId}`,
      headers: { cookie: otherOwnerCookie },
    });
    expect(get.statusCode).toBe(404);

    const search = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceAId}/search?q=Secret`,
      headers: { cookie: otherOwnerCookie },
    });
    expect(search.statusCode).toBe(404);

    // silence unused fixture ids in typecheck-friendly way
    expect(outsiderId).toBeTruthy();
    expect(ownerId).toBeTruthy();
    expect(spaceBId).toBeTruthy();
  });
});
