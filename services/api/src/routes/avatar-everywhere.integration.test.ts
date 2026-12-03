import { randomUUID } from "node:crypto";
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

type Who = "custom" | "github" | "none";
type Author = { id: string; displayName: string; avatarUrl: string | null };

describe.runIf(hasDb)("author avatarUrl in comments and versions (T-13)", () => {
  const stamp = Date.now();
  const emails: Record<Who, string> = {
    custom: `av_c_${stamp}@example.com`,
    github: `av_g_${stamp}@example.com`,
    none: `av_n_${stamp}@example.com`,
  };
  const allEmails = Object.values(emails);
  const githubAvatar = "https://avatars.githubusercontent.com/u/42";
  const password = "password123";
  let app: Awaited<ReturnType<typeof buildServer>>;
  const cookie = {} as Record<Who, string>;
  const ids = {} as Record<Who, string>;
  const expected = {} as Record<Who, string | null>;
  let spaceId = "";
  let pageId = "";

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

  const saveContent = async (who: Who, text: string) => {
    const res = await inject("PATCH", `/pages/${pageId}`, who, {
      contentJson: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      },
    });
    expect(res.statusCode).toBe(200);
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
        create: {
          email,
          passwordHash,
          displayName: who,
          emailVerifiedAt: new Date(),
          avatarUrl: who === "github" ? githubAvatar : null,
        },
        update: {
          passwordHash,
          displayName: who,
          emailVerifiedAt: new Date(),
          avatarUrl: who === "github" ? githubAvatar : null,
          avatarKey: null,
        },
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

    // Custom avatar set directly (upload flow is covered by profile tests).
    const version = randomUUID();
    await prisma.user.update({
      where: { id: ids.custom },
      data: { avatarKey: `users/${ids.custom}/avatar/${version}.png` },
    });
    expected.custom = `/api/v1/users/${ids.custom}/avatar?v=${version}`;
    expected.github = githubAvatar;
    expected.none = null;

    const space = await inject("POST", "/spaces", "custom", {
      name: "Avatar Space",
      slug: `avatar-everywhere-${stamp}`,
    });
    expect(space.statusCode).toBe(201);
    spaceId = space.json().space.id;
    for (const who of ["github", "none"] as const) {
      const res = await inject("POST", `/spaces/${spaceId}/members`, "custom", {
        email: emails[who],
        role: "editor",
      });
      expect(res.statusCode).toBeLessThan(300);
    }
    const page = await inject("POST", `/spaces/${spaceId}/pages`, "custom", { title: "Avatars" });
    expect(page.statusCode).toBe(201);
    pageId = page.json().page.id;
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

  it("comment authors (roots and replies) carry avatarUrl", async () => {
    const root = await inject("POST", `/pages/${pageId}/comments`, "custom", { body: "root" });
    expect(root.statusCode).toBe(201);
    expect(root.json().comment.author.avatarUrl).toBe(expected.custom);
    const rootId = root.json().comment.id as string;

    for (const who of ["github", "none"] as const) {
      const reply = await inject("POST", `/pages/${pageId}/comments`, who, {
        body: `reply by ${who}`,
        parentId: rootId,
      });
      expect(reply.statusCode).toBe(201);
    }

    const list = await inject("GET", `/pages/${pageId}/comments`, "none");
    const thread = list.json().comments.find((t: { id: string }) => t.id === rootId);
    expect(thread.author.avatarUrl).toBe(expected.custom);
    const byAuthor = new Map<string, Author>(
      thread.replies.map((r: { author: Author }) => [r.author.id, r.author]),
    );
    expect(byAuthor.get(ids.github)?.avatarUrl).toBe(expected.github);
    expect(byAuthor.get(ids.none)?.avatarUrl).toBeNull();

    // resolve response carries the same author shape
    const resolved = await inject("POST", `/comments/${rootId}/resolve`, "custom");
    expect(resolved.json().comment.author.avatarUrl).toBe(expected.custom);
  });

  it("version authors carry avatarUrl in list and detail; unknown author is null", async () => {
    await saveContent("custom", "v1 by custom");
    await saveContent("github", "v2 by github");
    // A snapshot whose author no longer resolves.
    const orphan = await prisma.pageVersion.create({
      data: { pageId, title: "orphan", contentJson: {}, createdById: randomUUID() },
    });

    const list = await inject("GET", `/pages/${pageId}/versions`, "none");
    expect(list.statusCode).toBe(200);
    const versions = list.json().versions as Array<{ id: string; createdBy: Author }>;
    const authorOf = (userId: string) => versions.find((v) => v.createdBy.id === userId)?.createdBy;
    expect(authorOf(ids.custom)?.avatarUrl).toBe(expected.custom);
    expect(authorOf(ids.github)?.avatarUrl).toBe(expected.github);
    const orphanItem = versions.find((v) => v.id === orphan.id)!;
    expect(orphanItem.createdBy.avatarUrl).toBeNull();
    expect(orphanItem.createdBy.displayName).toBe("未知用户");

    const customVersion = versions.find((v) => v.createdBy.id === ids.custom)!;
    const detail = await inject("GET", `/pages/${pageId}/versions/${customVersion.id}`, "none");
    expect(detail.statusCode).toBe(200);
    expect(detail.json().version.createdBy.avatarUrl).toBe(expected.custom);
  });

  it("changing the avatar changes every author entry", async () => {
    const next = randomUUID();
    await prisma.user.update({
      where: { id: ids.custom },
      data: { avatarKey: `users/${ids.custom}/avatar/${next}.webp` },
    });
    const list = await inject("GET", `/pages/${pageId}/comments`, "github");
    const mine = list
      .json()
      .comments.filter((t: { author: Author }) => t.author.id === ids.custom);
    expect(mine.length).toBeGreaterThan(0);
    for (const t of mine) {
      expect(t.author.avatarUrl).toBe(`/api/v1/users/${ids.custom}/avatar?v=${next}`);
    }
  });
});
