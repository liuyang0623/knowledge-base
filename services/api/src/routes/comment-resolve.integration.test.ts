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

type Comment = {
  id: string;
  parentId: string | null;
  resolvedAt: string | null;
  resolvedBy: { id: string; displayName: string } | null;
};
type Thread = Comment & { replies: Comment[] };

describe.runIf(hasDb)("comment resolve integration (T-94)", () => {
  const stamp = Date.now();
  const emails = {
    admin: `cr_admin_${stamp}@example.com`,
    editor: `cr_ed_${stamp}@example.com`,
    viewerA: `cr_va_${stamp}@example.com`,
    viewerB: `cr_vb_${stamp}@example.com`,
    outsider: `cr_out_${stamp}@example.com`,
  };
  const allEmails = Object.values(emails);
  const password = "password123";
  let app: Awaited<ReturnType<typeof buildServer>>;
  const cookie: Record<keyof typeof emails, string> = {
    admin: "",
    editor: "",
    viewerA: "",
    viewerB: "",
    outsider: "",
  };
  const ids: Record<keyof typeof emails, string> = { ...cookie };
  let spaceId = "";
  let pageId = "";

  const inject = (method: "GET" | "POST", url: string, who: keyof typeof emails, payload?: object) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      headers: { cookie: cookie[who] },
      ...(payload ? { payload: payload as Record<string, unknown> } : {}),
    });

  const post = async (who: keyof typeof emails, body: string, parentId?: string) => {
    const res = await inject("POST", `/pages/${pageId}/comments`, who, {
      body,
      ...(parentId ? { parentId } : {}),
    });
    expect(res.statusCode).toBe(201);
    return res.json().comment.id as string;
  };

  const resolve = (who: keyof typeof emails, id: string) =>
    inject("POST", `/comments/${id}/resolve`, who);
  const reopen = (who: keyof typeof emails, id: string) =>
    inject("POST", `/comments/${id}/reopen`, who);

  const threads = async () => {
    const res = await inject("GET", `/pages/${pageId}/comments`, "viewerB");
    expect(res.statusCode).toBe(200);
    return res.json().comments as Thread[];
  };

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    app = await buildServer();
    await app.ready();

    const passwordHash = await hashPassword(password);
    for (const [who, email] of Object.entries(emails) as [keyof typeof emails, string][]) {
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

    const space = await inject("POST", "/spaces", "admin", {
      name: "Resolve Space",
      slug: `comment-resolve-${stamp}`,
    });
    expect(space.statusCode).toBe(201);
    spaceId = space.json().space.id;
    for (const [who, role] of [
      ["editor", "editor"],
      ["viewerA", "viewer"],
      ["viewerB", "viewer"],
    ] as const) {
      const res = await inject("POST", `/spaces/${spaceId}/members`, "admin", {
        email: emails[who],
        role,
      });
      expect(res.statusCode).toBeLessThan(300);
    }
    const page = await inject("POST", `/spaces/${spaceId}/pages`, "admin", { title: "Resolve" });
    expect(page.statusCode).toBe(201);
    pageId = page.json().page.id;
  });

  afterAll(async () => {
    if (pageId) await prisma.comment.deleteMany({ where: { pageId } });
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

  it("viewer resolves own thread; list shows resolution on root only", async () => {
    const root = await post("viewerA", "viewer A thread");
    const reply = await post("editor", "a reply", root);

    const res = await resolve("viewerA", root);
    expect(res.statusCode).toBe(200);
    expect(res.json().comment.resolvedAt).not.toBeNull();
    expect(res.json().comment.resolvedBy).toEqual({ id: ids.viewerA, displayName: "viewerA" });

    const thread = (await threads()).find((t) => t.id === root)!;
    expect(thread.resolvedAt).not.toBeNull();
    expect(thread.resolvedBy?.id).toBe(ids.viewerA);
    const listedReply = thread.replies.find((r) => r.id === reply)!;
    expect(listedReply.resolvedAt).toBeNull();
    expect(listedReply.resolvedBy).toBeNull();
  });

  it("editor and admin may resolve others' threads; other viewers may not", async () => {
    const root = await post("viewerA", "needs editor");

    const forbidden = await resolve("viewerB", root);
    expect(forbidden.statusCode).toBe(403);
    expect((await threads()).find((t) => t.id === root)!.resolvedAt).toBeNull();

    expect((await resolve("editor", root)).statusCode).toBe(200);
    expect((await reopen("viewerB", root)).statusCode).toBe(403);
    expect((await reopen("admin", root)).statusCode).toBe(200);
    expect((await threads()).find((t) => t.id === root)!.resolvedAt).toBeNull();
  });

  it("is idempotent and keeps the first resolver", async () => {
    const root = await post("editor", "idempotent");
    const first = (await resolve("editor", root)).json().comment;
    const again = await resolve("admin", root);
    expect(again.statusCode).toBe(200);
    expect(again.json().comment.resolvedAt).toBe(first.resolvedAt);
    expect(again.json().comment.resolvedBy.id).toBe(ids.editor);

    expect((await reopen("editor", root)).json().comment.resolvedAt).toBeNull();
    const reopenedAgain = await reopen("editor", root);
    expect(reopenedAgain.statusCode).toBe(200);
    expect(reopenedAgain.json().comment.resolvedBy).toBeNull();
  });

  it("rejects replies (400), non-members and unknown ids (404)", async () => {
    const root = await post("editor", "root");
    const reply = await post("viewerA", "reply", root);

    const onReply = await resolve("editor", reply);
    expect(onReply.statusCode).toBe(400);
    expect(onReply.json().error.code).toBe("NOT_THREAD_ROOT");

    expect((await resolve("outsider", root)).statusCode).toBe(404);
    expect((await resolve("editor", "00000000-0000-4000-8000-000000000000")).statusCode).toBe(404);
    expect((await resolve("editor", "not-a-uuid")).statusCode).toBe(404);
  });

  it("a reply from a non-author viewer reopens a resolved thread", async () => {
    const root = await post("viewerA", "will be reopened");
    expect((await resolve("viewerA", root)).statusCode).toBe(200);

    await post("viewerB", "I still have a question", root);
    const thread = (await threads()).find((t) => t.id === root)!;
    expect(thread.resolvedAt).toBeNull();
    expect(thread.resolvedBy).toBeNull();
    expect(thread.replies).toHaveLength(1);
  });

  it("404 after the page is soft-deleted", async () => {
    const root = await post("editor", "on doomed page");
    expect((await resolve("editor", root)).statusCode).toBe(200);
    await prisma.page.update({ where: { id: pageId }, data: { deletedAt: new Date() } });
    try {
      expect((await reopen("editor", root)).statusCode).toBe(404);
    } finally {
      await prisma.page.update({ where: { id: pageId }, data: { deletedAt: null } });
    }
  });
});
