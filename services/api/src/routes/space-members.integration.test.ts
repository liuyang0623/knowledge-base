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
  const user = await prisma.user.upsert({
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
  return user;
}

describe.runIf(hasDb)("space members integration", () => {
  const stamp = Date.now();
  const adminEmail = `admin_${stamp}@example.com`;
  const memberEmail = `member_${stamp}@example.com`;
  const outsiderEmail = `out_${stamp}@example.com`;
  const password = "password123";
  const slug = `rbac-${stamp}`;
  let app: Awaited<ReturnType<typeof buildServer>>;
  let adminCookie = "";
  let memberCookie = "";
  let outsiderCookie = "";
  let spaceId = "";
  let memberUserId = "";

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    app = await buildServer();
    await app.ready();

    await ensureUser(adminEmail, password, "Admin");
    const member = await ensureUser(memberEmail, password, "Member");
    memberUserId = member.id;
    await ensureUser(outsiderEmail, password, "Outsider");

    const loginAdmin = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: adminEmail, password },
    });
    expect(loginAdmin.statusCode).toBe(200);
    adminCookie = cookieHeader(loginAdmin.headers["set-cookie"]);

    const loginMember = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: memberEmail, password },
    });
    memberCookie = cookieHeader(loginMember.headers["set-cookie"]);

    const loginOut = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: outsiderEmail, password },
    });
    outsiderCookie = cookieHeader(loginOut.headers["set-cookie"]);

    const create = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie: adminCookie },
      payload: { name: "RBAC Space", slug },
    });
    expect(create.statusCode).toBe(201);
    spaceId = create.json().space.id;
  });

  afterAll(async () => {
    if (spaceId) {
      await prisma.spaceMember.deleteMany({ where: { spaceId } });
      await prisma.space.deleteMany({ where: { id: spaceId } });
    }
    await prisma.session.deleteMany({
      where: { user: { email: { in: [adminEmail, memberEmail, outsiderEmail] } } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [adminEmail, memberEmail, outsiderEmail] } },
    });
    await app.close();
    await prisma.$disconnect();
  });

  it("add → list → change role → cross-space 404 → last admin guard → remove", async () => {
    const add = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: adminCookie },
      payload: { email: memberEmail, role: "editor" },
    });
    expect(add.statusCode).toBe(201);
    expect(add.json().member.role).toBe("editor");
    expect(add.json().member.user.email).toBe(memberEmail);

    const dup = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: adminCookie },
      payload: { email: memberEmail, role: "viewer" },
    });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().error.code).toBe("ALREADY_MEMBER");

    const unknown = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: adminCookie },
      payload: { email: `missing_${stamp}@example.com`, role: "viewer" },
    });
    expect(unknown.statusCode).toBe(400);
    expect(unknown.json().error.code).toBe("USER_NOT_FOUND");

    const list = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: memberCookie },
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().members.length).toBe(2);

    const outsiderList = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: outsiderCookie },
    });
    expect(outsiderList.statusCode).toBe(404);

    const nonAdminAdd = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: memberCookie },
      payload: { email: outsiderEmail, role: "viewer" },
    });
    expect(nonAdminAdd.statusCode).toBe(403);

    const patch = await app.inject({
      method: "PATCH",
      url: `/api/v1/spaces/${spaceId}/members/${memberUserId}`,
      headers: { cookie: adminCookie },
      payload: { role: "viewer" },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json().member.role).toBe("viewer");

    const adminUser = await prisma.user.findUniqueOrThrow({
      where: { email: adminEmail },
    });
    const demoteLast = await app.inject({
      method: "PATCH",
      url: `/api/v1/spaces/${spaceId}/members/${adminUser.id}`,
      headers: { cookie: adminCookie },
      payload: { role: "editor" },
    });
    expect(demoteLast.statusCode).toBe(409);
    expect(demoteLast.json().error.code).toBe("LAST_ADMIN");

    const leaveLast = await app.inject({
      method: "DELETE",
      url: `/api/v1/spaces/${spaceId}/members/${adminUser.id}`,
      headers: { cookie: adminCookie },
    });
    expect(leaveLast.statusCode).toBe(409);
    expect(leaveLast.json().error.code).toBe("LAST_ADMIN");

    const remove = await app.inject({
      method: "DELETE",
      url: `/api/v1/spaces/${spaceId}/members/${memberUserId}`,
      headers: { cookie: adminCookie },
    });
    expect(remove.statusCode).toBe(204);

    const listAfter = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: adminCookie },
    });
    expect(listAfter.json().members).toHaveLength(1);
  });
});
