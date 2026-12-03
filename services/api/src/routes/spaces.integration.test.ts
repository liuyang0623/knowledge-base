import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";

const hasDb = Boolean(process.env.DATABASE_URL);

function cookieHeader(setCookie: string | string[] | undefined): string {
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (!raw) return "";
  return raw.split(";")[0]!;
}

describe.runIf(hasDb)("spaces integration", () => {
  const email = `space_${Date.now()}@example.com`;
  const password = "password123";
  const slug = `space-${Date.now()}`;
  let app: Awaited<ReturnType<typeof buildServer>>;
  let cookie = "";
  let spaceId = "";

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    app = await buildServer();
    await app.ready();

    await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email, password, displayName: "Space Tester" },
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date() },
    });

    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email, password },
    });
    expect(login.statusCode).toBe(200);
    cookie = cookieHeader(login.headers["set-cookie"]);
    expect(cookie).toContain("kb_session=");
  });

  afterAll(async () => {
    await prisma.spaceMember.deleteMany({
      where: { user: { email } },
    });
    await prisma.space.deleteMany({ where: { slug } });
    if (spaceId) {
      await prisma.space.deleteMany({ where: { id: spaceId } });
    }
    await prisma.emailVerificationChallenge.deleteMany({ where: { email } });
    await prisma.session.deleteMany({ where: { user: { email } } });
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
    await prisma.$disconnect();
  });

  it("create → list → update → archive → list empty", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie },
      payload: { name: "Alpha", slug, description: "d1" },
    });
    expect(create.statusCode).toBe(201);
    const created = create.json().space;
    spaceId = created.id;
    expect(created.slug).toBe(slug);
    expect(created.archivedAt).toBeNull();

    const dup = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie },
      payload: { name: "Dup", slug },
    });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().error.code).toBe("SLUG_TAKEN");

    const list = await app.inject({
      method: "GET",
      url: "/api/v1/spaces",
      headers: { cookie },
    });
    expect(list.statusCode).toBe(200);
    const listed = list.json().spaces as Array<{ id: string; role: string }>;
    expect(listed.some((s) => s.id === spaceId && s.role === "admin")).toBe(true);

    const get = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}`,
      headers: { cookie },
    });
    expect(get.statusCode).toBe(200);

    const patch = await app.inject({
      method: "PATCH",
      url: `/api/v1/spaces/${spaceId}`,
      headers: { cookie },
      payload: { name: "Alpha Renamed" },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json().space.name).toBe("Alpha Renamed");

    const archive = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/archive`,
      headers: { cookie },
    });
    expect(archive.statusCode).toBe(200);
    expect(archive.json().space.archivedAt).toBeTruthy();

    const listAfter = await app.inject({
      method: "GET",
      url: "/api/v1/spaces",
      headers: { cookie },
    });
    expect(
      (listAfter.json().spaces as Array<{ id: string }>).some((s) => s.id === spaceId),
    ).toBe(false);

    const listArchived = await app.inject({
      method: "GET",
      url: "/api/v1/spaces?includeArchived=true",
      headers: { cookie },
    });
    expect(
      (listArchived.json().spaces as Array<{ id: string }>).some((s) => s.id === spaceId),
    ).toBe(true);
  });

  it("unauthenticated create → 401", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      payload: { name: "X", slug: `x-${Date.now()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it("archive with JSON content-type and empty body does not 500", async () => {
    const create = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie },
      payload: { name: "EmptyBody", slug: `empty-${Date.now()}` },
    });
    expect(create.statusCode).toBe(201);
    const id = create.json().space.id as string;

    // Mirrors buggy clients that set Content-Type without a body.
    const archive = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${id}/archive`,
      headers: { cookie, "content-type": "application/json" },
      // no payload
    });
    // After API harden: 400; after client fix path (no content-type): 200.
    // Bodyless + JSON content-type must not be 500.
    expect(archive.statusCode).not.toBe(500);
    expect([200, 400]).toContain(archive.statusCode);

    await prisma.spaceMember.deleteMany({ where: { spaceId: id } });
    await prisma.space.deleteMany({ where: { id } });
  });
});
