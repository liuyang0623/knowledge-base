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

type Who = "a" | "b" | "c" | "e";

describe.runIf(hasDb)("page_commented notifications (T-93)", () => {
  const stamp = Date.now();
  const emails: Record<Who, string> = {
    a: `pcn_a_${stamp}@example.com`, // space admin, creates pages
    b: `pcn_b_${stamp}@example.com`, // editor, last modifier
    c: `pcn_c_${stamp}@example.com`, // editor, commenter
    e: `pcn_e_${stamp}@example.com`, // editor, later removed
  };
  const allEmails = Object.values(emails);
  const password = "password123";
  let app: Awaited<ReturnType<typeof buildServer>>;
  const cookie = {} as Record<Who, string>;
  const ids = {} as Record<Who, string>;
  let spaceId = "";

  const inject = (
    method: "GET" | "POST" | "PATCH" | "DELETE",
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

  const createPage = async (who: Who, title: string) => {
    const res = await inject("POST", `/spaces/${spaceId}/pages`, who, { title: `${title}-${stamp}` });
    expect(res.statusCode).toBe(201);
    return res.json().page.id as string;
  };

  const comment = async (
    who: Who,
    pageId: string,
    body: string,
    extra: Record<string, unknown> = {},
  ) => {
    const res = await inject("POST", `/pages/${pageId}/comments`, who, { body, ...extra });
    expect(res.statusCode).toBe(201);
    return res.json().comment.id as string;
  };

  const notes = (who: Who, pageId: string) =>
    prisma.notification.findMany({
      where: { userId: ids[who], payload: { path: ["pageId"], equals: pageId } },
      orderBy: { createdAt: "asc" },
    });

  const pageCommented = async (who: Who, pageId: string) =>
    (await notes(who, pageId)).filter((n) => n.type === "page_commented");

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    app = await buildServer();
    await app.ready();

    const passwordHash = await hashPassword(password);
    for (const who of Object.keys(emails) as Who[]) {
      const email = emails[who];
      const user = await prisma.user.upsert({
        where: { email },
        create: { email, passwordHash, displayName: who.toUpperCase(), emailVerifiedAt: new Date() },
        update: { passwordHash, displayName: who.toUpperCase(), emailVerifiedAt: new Date() },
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
      name: "PCN Space",
      slug: `page-commented-${stamp}`,
    });
    expect(space.statusCode).toBe(201);
    spaceId = space.json().space.id;
    for (const who of ["b", "c", "e"] as const) {
      const res = await inject("POST", `/spaces/${spaceId}/members`, "a", {
        email: emails[who],
        role: "editor",
      });
      expect(res.statusCode).toBeLessThan(300);
    }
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

  it("notifies creator and last editor on a new thread", async () => {
    const pageId = await createPage("a", "Owners");
    const edit = await inject("PATCH", `/pages/${pageId}`, "b", { title: `Owners-renamed-${stamp}` });
    expect(edit.statusCode).toBe(200);

    const commentId = await comment("c", pageId, "看起来不错");

    for (const who of ["a", "b"] as const) {
      const list = await pageCommented(who, pageId);
      expect(list).toHaveLength(1);
      expect(list[0]!.title).toBe(`C 评论了「Owners-renamed-${stamp}」`);
      expect(list[0]!.body).toBe("看起来不错");
      expect(list[0]!.payload).toEqual({ spaceId, pageId, commentId });
    }
    expect(await pageCommented("c", pageId)).toHaveLength(0);
  });

  it("sends one notification when creator is also last editor", async () => {
    const pageId = await createPage("a", "Solo");
    await comment("c", pageId, "hi");
    expect(await pageCommented("a", pageId)).toHaveLength(1);
  });

  it("does not notify the commenter about their own page", async () => {
    const pageId = await createPage("a", "Self");
    await comment("a", pageId, "note to self");
    expect(await pageCommented("a", pageId)).toHaveLength(0);
  });

  it("a mentioned owner gets only the mention", async () => {
    const pageId = await createPage("a", "Mentioned");
    await comment("c", pageId, "@A 请看", { mentionedUserIds: [ids.a] });
    const list = await notes("a", pageId);
    expect(list.map((n) => n.type)).toEqual(["mention"]);
  });

  it("replies do not notify page owners", async () => {
    const pageId = await createPage("a", "Reply");
    const root = await comment("c", pageId, "root");
    await comment("b", pageId, "reply", { parentId: root });
    // Only the root triggered page_commented for A.
    expect(await pageCommented("a", pageId)).toHaveLength(1);
  });

  it("former members are not notified", async () => {
    const pageId = await createPage("e", "Leaver");
    const remove = await inject("DELETE", `/spaces/${spaceId}/members/${ids.e}`, "a");
    expect(remove.statusCode).toBeLessThan(300);

    await comment("c", pageId, "after leaving");
    expect(await pageCommented("e", pageId)).toHaveLength(0);
  });
});
