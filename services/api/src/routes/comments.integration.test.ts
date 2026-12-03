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

describe.runIf(hasDb)("comments integration", () => {
  const stamp = Date.now();
  const adminEmail = `cmt_admin_${stamp}@example.com`;
  const viewerEmail = `cmt_vw_${stamp}@example.com`;
  const outsiderEmail = `cmt_out_${stamp}@example.com`;
  const password = "password123";
  const slug = `comments-${stamp}`;
  let app: Awaited<ReturnType<typeof buildServer>>;
  let adminCookie = "";
  let viewerCookie = "";
  let outsiderCookie = "";
  let spaceId = "";
  let pageId = "";
  let rootCommentId = "";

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

    const createSpace = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie: adminCookie },
      payload: { name: "Comments Space", slug },
    });
    expect(createSpace.statusCode).toBe(201);
    spaceId = createSpace.json().space.id;

    await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: adminCookie },
      payload: { email: viewerEmail, role: "viewer" },
    });

    const createPage = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: adminCookie },
      payload: { title: "Commented page" },
    });
    expect(createPage.statusCode).toBe(201);
    pageId = createPage.json().page.id;
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({
      where: {
        email: { in: [adminEmail, viewerEmail, outsiderEmail] },
      },
      select: { id: true },
    });
    const userIds = users.map((u) => u.id);
    if (userIds.length) {
      await prisma.notification.deleteMany({
        where: { userId: { in: userIds } },
      });
    }
    if (pageId) {
      await prisma.comment.deleteMany({ where: { pageId } });
    }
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

  it("viewer can post root comment; list returns thread", async () => {
    const post = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: viewerCookie },
      payload: { body: "  第一条评论  " },
    });
    expect(post.statusCode).toBe(201);
    expect(post.json().comment.body).toBe("第一条评论");
    expect(post.json().comment.parentId).toBeNull();
    expect(post.json().comment.mentions).toEqual([]);
    rootCommentId = post.json().comment.id;

    const list = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: adminCookie },
    });
    expect(list.statusCode).toBe(200);
    const comments = list.json().comments;
    expect(comments).toHaveLength(1);
    expect(comments[0].id).toBe(rootCommentId);
    expect(comments[0].replies).toEqual([]);
    expect(comments[0].author.displayName).toBe("Viewer");
    expect(comments[0].mentions).toEqual([]);
  });

  it("reply attaches under root; nested reply rejected", async () => {
    const reply = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: adminCookie },
      payload: { body: "回复一下", parentId: rootCommentId },
    });
    expect(reply.statusCode).toBe(201);
    const replyId = reply.json().comment.id;

    const nested = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: adminCookie },
      payload: { body: "嵌套不行", parentId: replyId },
    });
    expect(nested.statusCode).toBe(400);
    expect(nested.json().error.code).toBe("INVALID_PARENT");

    const list = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: viewerCookie },
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().comments[0].replies).toHaveLength(1);
    expect(list.json().comments[0].replies[0].body).toBe("回复一下");
  });

  it("invalid parent and outsider get errors", async () => {
    const badParent = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: adminCookie },
      payload: {
        body: "x",
        parentId: "00000000-0000-4000-8000-000000000000",
      },
    });
    expect(badParent.statusCode).toBe(400);

    const out = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: outsiderCookie },
    });
    expect(out.statusCode).toBe(404);
  });

  it("stores member mentions; skips self and non-members", async () => {
    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: adminEmail },
    });
    const viewer = await prisma.user.findUniqueOrThrow({
      where: { email: viewerEmail },
    });
    const outsider = await prisma.user.findUniqueOrThrow({
      where: { email: outsiderEmail },
    });

    const post = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: adminCookie },
      payload: {
        body: `你好 @${viewer.displayName}`,
        mentionedUserIds: [
          viewer.id,
          admin.id,
          outsider.id,
          viewer.id,
          "00000000-0000-4000-8000-000000000000",
        ],
      },
    });
    expect(post.statusCode).toBe(201);
    const comment = post.json().comment;
    expect(comment.mentions).toHaveLength(1);
    expect(comment.mentions[0]).toEqual({
      id: viewer.id,
      displayName: "Viewer",
    });

    const list = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: viewerCookie },
    });
    expect(list.statusCode).toBe(200);
    const found = list
      .json()
      .comments.find((c: { id: string }) => c.id === comment.id);
    expect(found?.mentions).toEqual([
      { id: viewer.id, displayName: "Viewer" },
    ]);

    const viewerNotes = await prisma.notification.findMany({
      where: { userId: viewer.id, type: "mention" },
      orderBy: { createdAt: "desc" },
    });
    expect(viewerNotes.length).toBeGreaterThanOrEqual(1);
    expect(viewerNotes[0]!.title).toContain("提及");
    const payload = viewerNotes[0]!.payload as Record<string, unknown>;
    expect(payload.pageId).toBe(pageId);
    expect(payload.commentId).toBe(comment.id);
    expect(payload.spaceId).toBe(spaceId);

    const adminSelfMentions = await prisma.notification.count({
      where: { userId: admin.id, type: "mention" },
    });
    expect(adminSelfMentions).toBe(0);

    const outsiderMentions = await prisma.notification.count({
      where: { userId: outsider.id, type: "mention" },
    });
    expect(outsiderMentions).toBe(0);
  });

  it("reply notifies parent author; self-reply does not", async () => {
    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: adminEmail },
    });
    const viewer = await prisma.user.findUniqueOrThrow({
      where: { email: viewerEmail },
    });

    const before = await prisma.notification.count({
      where: { userId: viewer.id, type: "comment_reply" },
    });

    const reply = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: adminCookie },
      payload: { body: "回复通知测试", parentId: rootCommentId },
    });
    expect(reply.statusCode).toBe(201);

    const after = await prisma.notification.findMany({
      where: { userId: viewer.id, type: "comment_reply" },
      orderBy: { createdAt: "desc" },
    });
    expect(after.length).toBe(before + 1);
    expect(after[0]!.title).toContain("回复");
    const payload = after[0]!.payload as Record<string, unknown>;
    expect(payload.commentId).toBe(reply.json().comment.id);

    const adminRoot = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: adminCookie },
      payload: { body: "admin 自己的根评论" },
    });
    expect(adminRoot.statusCode).toBe(201);
    const adminRootId = adminRoot.json().comment.id;

    const beforeSelf = await prisma.notification.count({
      where: { userId: admin.id, type: "comment_reply" },
    });
    const selfReply = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: adminCookie },
      payload: { body: "自己回自己", parentId: adminRootId },
    });
    expect(selfReply.statusCode).toBe(201);
    const afterSelf = await prisma.notification.count({
      where: { userId: admin.id, type: "comment_reply" },
    });
    expect(afterSelf).toBe(beforeSelf);
  });
});
