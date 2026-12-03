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

describe.runIf(hasDb)("pages integration", () => {
  const stamp = Date.now();
  const adminEmail = `pg_admin_${stamp}@example.com`;
  const editorEmail = `pg_ed_${stamp}@example.com`;
  const viewerEmail = `pg_vw_${stamp}@example.com`;
  const outsiderEmail = `pg_out_${stamp}@example.com`;
  const password = "password123";
  const slug = `pages-${stamp}`;
  let app: Awaited<ReturnType<typeof buildServer>>;
  let adminCookie = "";
  let editorCookie = "";
  let viewerCookie = "";
  let outsiderCookie = "";
  let spaceId = "";
  let rootId = "";
  let childId = "";

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    app = await buildServer();
    await app.ready();

    await ensureUser(adminEmail, password, "Admin");
    await ensureUser(editorEmail, password, "Editor");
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
    editorCookie = await login(editorEmail);
    viewerCookie = await login(viewerEmail);
    outsiderCookie = await login(outsiderEmail);

    const create = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie: adminCookie },
      payload: { name: "Pages Space", slug },
    });
    expect(create.statusCode).toBe(201);
    spaceId = create.json().space.id;

    await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: adminCookie },
      payload: { email: editorEmail, role: "editor" },
    });
    await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: adminCookie },
      payload: { email: viewerEmail, role: "viewer" },
    });
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({
      where: {
        email: {
          in: [adminEmail, editorEmail, viewerEmail, outsiderEmail],
        },
      },
      select: { id: true },
    });
    const userIds = users.map((u) => u.id);
    if (userIds.length) {
      await prisma.notification.deleteMany({
        where: { userId: { in: userIds } },
      });
    }
    if (spaceId) {
      await prisma.page.deleteMany({ where: { spaceId } });
      await prisma.spaceMember.deleteMany({ where: { spaceId } });
      await prisma.space.deleteMany({ where: { id: spaceId } });
    }
    await prisma.session.deleteMany({
      where: {
        user: {
          email: { in: [adminEmail, editorEmail, viewerEmail, outsiderEmail] },
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        email: { in: [adminEmail, editorEmail, viewerEmail, outsiderEmail] },
      },
    });
    await app.close();
    await prisma.$disconnect();
  });

  it("create root/child → publish → list → soft-delete; viewer read-only", async () => {
    const createRoot = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: "Root" },
    });
    expect(createRoot.statusCode).toBe(201);
    rootId = createRoot.json().page.id;
    expect(createRoot.json().page.status).toBe("draft");
    expect(createRoot.json().page.contentJson).toEqual({});

    const badParent = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: "Bad", parentId: "00000000-0000-4000-8000-000000000000" },
    });
    expect(badParent.statusCode).toBe(400);
    expect(badParent.json().error.code).toBe("INVALID_PARENT");

    const createChild = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: "Child", parentId: rootId },
    });
    expect(createChild.statusCode).toBe(201);
    childId = createChild.json().page.id;
    expect(createChild.json().page.parentId).toBe(rootId);

    const viewerCreate = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: viewerCookie },
      payload: { title: "Nope" },
    });
    expect(viewerCreate.statusCode).toBe(403);

    const publish = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${rootId}`,
      headers: { cookie: editorCookie },
      payload: { status: "published" },
    });
    expect(publish.statusCode).toBe(200);
    expect(publish.json().page.status).toBe("published");

    const viewerPatch = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${rootId}`,
      headers: { cookie: viewerCookie },
      payload: { title: "Hacked" },
    });
    expect(viewerPatch.statusCode).toBe(403);

    const list = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: viewerCookie },
      });
    expect(list.statusCode).toBe(200);
    const pages = list.json().pages as Array<{ id: string; title: string }>;
    expect(pages.map((p) => p.id).sort()).toEqual([rootId, childId].sort());
    expect(pages[0]).not.toHaveProperty("contentJson");

    const get = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${childId}`,
      headers: { cookie: viewerCookie },
    });
    expect(get.statusCode).toBe(200);
    expect(get.json().page.contentJson).toEqual({});

    const outList = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: outsiderCookie },
    });
    expect(outList.statusCode).toBe(404);

    const delRoot = await app.inject({
      method: "DELETE",
      url: `/api/v1/pages/${rootId}`,
      headers: { cookie: editorCookie },
    });
    expect(delRoot.statusCode).toBe(409);
    expect(delRoot.json().error.code).toBe("HAS_CHILDREN");

    const delChild = await app.inject({
      method: "DELETE",
      url: `/api/v1/pages/${childId}`,
      headers: { cookie: editorCookie },
    });
    expect(delChild.statusCode).toBe(204);

    const getDeleted = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${childId}`,
      headers: { cookie: editorCookie },
    });
    expect(getDeleted.statusCode).toBe(404);

    const listAfter = await app.inject({
      method: "GET",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
    });
    expect(listAfter.json().pages.map((p: { id: string }) => p.id)).toEqual([
      rootId,
    ]);

    const delRootOk = await app.inject({
      method: "DELETE",
      url: `/api/v1/pages/${rootId}`,
      headers: { cookie: adminCookie },
    });
    expect(delRootOk.statusCode).toBe(204);
  });

  it("PATCH contentJson syncs page_links; title-only leaves links; skips invalid targets", async () => {
    const a = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: `LinkFrom-${stamp}` },
    });
    expect(a.statusCode).toBe(201);
    const fromId = a.json().page.id as string;

    const b = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: `LinkTo-${stamp}` },
    });
    expect(b.statusCode).toBe(201);
    const toId = b.json().page.id as string;

    const c = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: `LinkTo2-${stamp}` },
    });
    expect(c.statusCode).toBe(201);
    const toId2 = c.json().page.id as string;

    const ghostId = "00000000-0000-4000-8000-000000000099";

    const withLinks = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "pageLink",
              attrs: { pageId: toId, title: "T1" },
            },
            {
              type: "pageLink",
              attrs: { pageId: toId2, title: "T2" },
            },
            {
              type: "pageLink",
              attrs: { pageId: fromId, title: "self" },
            },
            {
              type: "pageLink",
              attrs: { pageId: ghostId, title: "ghost" },
            },
          ],
        },
      ],
    };

    const patchLinks = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${fromId}`,
      headers: { cookie: editorCookie },
      payload: { contentJson: withLinks },
    });
    expect(patchLinks.statusCode).toBe(200);

    let edges = await prisma.pageLink.findMany({
      where: { fromPageId: fromId },
      select: { toPageId: true },
    });
    expect(edges.map((e) => e.toPageId).sort()).toEqual([toId, toId2].sort());

    const titleOnly = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${fromId}`,
      headers: { cookie: editorCookie },
      payload: { title: `LinkFrom-renamed-${stamp}` },
    });
    expect(titleOnly.statusCode).toBe(200);
    edges = await prisma.pageLink.findMany({
      where: { fromPageId: fromId },
      select: { toPageId: true },
    });
    expect(edges.map((e) => e.toPageId).sort()).toEqual([toId, toId2].sort());

    const oneLink = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "pageLink",
              attrs: { pageId: toId, title: "T1 only" },
            },
          ],
        },
      ],
    };
    const patchOne = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${fromId}`,
      headers: { cookie: editorCookie },
      payload: { contentJson: oneLink },
    });
    expect(patchOne.statusCode).toBe(200);
    edges = await prisma.pageLink.findMany({
      where: { fromPageId: fromId },
      select: { toPageId: true },
    });
    expect(edges.map((e) => e.toPageId)).toEqual([toId]);

    // cleanup pages created in this case (links cascade)
    await prisma.page.deleteMany({
      where: { id: { in: [fromId, toId, toId2] } },
    });
  });

  it("GET backlinks: empty / populated / outsider 404", async () => {
    const target = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: `BlTarget-${stamp}` },
    });
    expect(target.statusCode).toBe(201);
    const targetId = target.json().page.id as string;

    const empty = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${targetId}/backlinks`,
      headers: { cookie: viewerCookie },
    });
    expect(empty.statusCode).toBe(200);
    expect(empty.json().backlinks).toEqual([]);

    const source = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: `BlSource-${stamp}` },
    });
    expect(source.statusCode).toBe(201);
    const sourceId = source.json().page.id as string;

    const patch = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${sourceId}`,
      headers: { cookie: editorCookie },
      payload: {
        contentJson: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "pageLink",
                  attrs: { pageId: targetId, title: "T" },
                },
              ],
            },
          ],
        },
      },
    });
    expect(patch.statusCode).toBe(200);

    const listed = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${targetId}/backlinks`,
      headers: { cookie: editorCookie },
    });
    expect(listed.statusCode).toBe(200);
    const backlinks = listed.json().backlinks as Array<{
      id: string;
      title: string;
      updatedAt: string;
    }>;
    expect(backlinks).toHaveLength(1);
    expect(backlinks[0]!.id).toBe(sourceId);
    expect(backlinks[0]!.title).toBe(`BlSource-${stamp}`);
    expect(backlinks[0]!.updatedAt).toBeTruthy();

    const denied = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${targetId}/backlinks`,
      headers: { cookie: outsiderCookie },
    });
    expect(denied.statusCode).toBe(404);

    await prisma.page.deleteMany({
      where: { id: { in: [targetId, sourceId] } },
    });
  });

  it("PATCH contentJson with new userMention notifies member once", async () => {
    const viewer = await prisma.user.findUniqueOrThrow({
      where: { email: viewerEmail },
    });
    const editor = await prisma.user.findUniqueOrThrow({
      where: { email: editorEmail },
    });

    const create = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: `MentionPage-${stamp}` },
    });
    expect(create.statusCode).toBe(201);
    const pageId = create.json().page.id as string;

    const before = await prisma.notification.count({
      where: { userId: viewer.id, type: "mention" },
    });

    const withMention = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "userMention",
              attrs: { userId: viewer.id, label: "Viewer" },
            },
            {
              type: "userMention",
              attrs: { userId: editor.id, label: "Editor" },
            },
          ],
        },
      ],
    };

    const patch1 = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: { contentJson: withMention },
    });
    expect(patch1.statusCode).toBe(200);

    const after1 = await prisma.notification.findMany({
      where: { userId: viewer.id, type: "mention" },
      orderBy: { createdAt: "desc" },
    });
    expect(after1.length).toBe(before + 1);
    expect(after1[0]!.title).toContain("页面中提及");
    const payload = after1[0]!.payload as Record<string, unknown>;
    expect(payload.pageId).toBe(pageId);
    expect(payload.spaceId).toBe(spaceId);

    const editorSelfMentions = await prisma.notification.count({
      where: {
        userId: editor.id,
        type: "mention",
        // self-mention on this page must not create a row
        payload: { path: ["pageId"], equals: pageId },
      },
    });
    expect(editorSelfMentions).toBe(0);

    const patch2 = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: { contentJson: withMention },
    });
    expect(patch2.statusCode).toBe(200);
    const after2 = await prisma.notification.count({
      where: { userId: viewer.id, type: "mention" },
    });
    expect(after2).toBe(before + 1);

    await prisma.page.deleteMany({ where: { id: pageId } });
  });

  it("PATCH contentJson / publish writes page_versions; title-only and re-publish do not", async () => {
    const create = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: `Ver-${stamp}` },
    });
    expect(create.statusCode).toBe(201);
    const pageId = create.json().page.id as string;
    const editor = await prisma.user.findUniqueOrThrow({
      where: { email: editorEmail },
    });

    const before = await prisma.pageVersion.count({ where: { pageId } });
    expect(before).toBe(0);

    const titleOnly = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: { title: `Ver-${stamp}-t` },
    });
    expect(titleOnly.statusCode).toBe(200);
    expect(await prisma.pageVersion.count({ where: { pageId } })).toBe(0);

    const content = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "snapshot body" }],
        },
      ],
    };
    const patchContent = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: { contentJson: content },
    });
    expect(patchContent.statusCode).toBe(200);
    const afterContent = await prisma.pageVersion.findMany({
      where: { pageId },
      orderBy: { createdAt: "asc" },
    });
    expect(afterContent).toHaveLength(1);
    expect(afterContent[0]!.title).toBe(`Ver-${stamp}-t`);
    expect(afterContent[0]!.contentJson).toEqual(content);
    expect(afterContent[0]!.createdById).toBe(editor.id);

    const publish = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: { status: "published" },
    });
    expect(publish.statusCode).toBe(200);
    expect(await prisma.pageVersion.count({ where: { pageId } })).toBe(2);

    const republish = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: { status: "published" },
    });
    expect(republish.statusCode).toBe(200);
    expect(await prisma.pageVersion.count({ where: { pageId } })).toBe(2);

    const viewerPatch = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: viewerCookie },
      payload: { contentJson: content },
    });
    expect(viewerPatch.statusCode).toBe(403);
    expect(await prisma.pageVersion.count({ where: { pageId } })).toBe(2);

    const both = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: {
        status: "draft",
        contentJson: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "again" }],
            },
          ],
        },
      },
    });
    expect(both.statusCode).toBe(200);
    // content change → one snapshot (status not draft→published)
    expect(await prisma.pageVersion.count({ where: { pageId } })).toBe(3);

    const publishAgain = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: {
        status: "published",
        contentJson: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "pub+content" }],
            },
          ],
        },
      },
    });
    expect(publishAgain.statusCode).toBe(200);
    // content + publish in one request → still one snapshot
    expect(await prisma.pageVersion.count({ where: { pageId } })).toBe(4);

    await prisma.page.deleteMany({ where: { id: pageId } });
  });

  it("GET versions list/detail; outsider 404; wrong version 404", async () => {
    const create = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: `Hist-${stamp}` },
    });
    expect(create.statusCode).toBe(201);
    const pageId = create.json().page.id as string;

    const empty = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/versions`,
      headers: { cookie: viewerCookie },
    });
    expect(empty.statusCode).toBe(200);
    expect(empty.json().versions).toEqual([]);

    const content = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "v1 body" }],
        },
      ],
    };
    const patch = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: { contentJson: content },
    });
    expect(patch.statusCode).toBe(200);

    const list = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/versions`,
      headers: { cookie: viewerCookie },
    });
    expect(list.statusCode).toBe(200);
    const versions = list.json().versions as Array<{
      id: string;
      title: string;
      createdBy: { displayName: string };
    }>;
    expect(versions).toHaveLength(1);
    expect(versions[0]!.title).toBe(`Hist-${stamp}`);
    expect(versions[0]!.createdBy.displayName).toBe("Editor");
    expect(versions[0]).not.toHaveProperty("contentJson");

    const detail = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/versions/${versions[0]!.id}`,
      headers: { cookie: viewerCookie },
    });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().version.contentJson).toEqual(content);
    expect(detail.json().version.pageId).toBe(pageId);

    const outList = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/versions`,
      headers: { cookie: outsiderCookie },
    });
    expect(outList.statusCode).toBe(404);

    const outDetail = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/versions/${versions[0]!.id}`,
      headers: { cookie: outsiderCookie },
    });
    expect(outDetail.statusCode).toBe(404);

    const wrong = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/versions/00000000-0000-4000-8000-000000000099`,
      headers: { cookie: editorCookie },
    });
    expect(wrong.statusCode).toBe(404);

    await prisma.page.deleteMany({ where: { id: pageId } });
  });

  it("POST restore: dual snapshots, viewer 403, outsider/wrong 404", async () => {
    const create = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: editorCookie },
      payload: { title: `Restore-${stamp}` },
    });
    expect(create.statusCode).toBe(201);
    const pageId = create.json().page.id as string;

    const v1 = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "restore-v1" }],
        },
      ],
    };
    const patch1 = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: { contentJson: v1 },
    });
    expect(patch1.statusCode).toBe(200);

    const list1 = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}/versions`,
      headers: { cookie: editorCookie },
    });
    const histId = (list1.json().versions as Array<{ id: string }>)[0]!.id;
    // Move v1 outside the 10-minute edit-merge window so the next save is a new version (T-103).
    await prisma.pageVersion.update({
      where: { id: histId },
      data: { createdAt: new Date(Date.now() - 11 * 60 * 1000) },
    });

    const v2 = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "restore-v2-current" }],
        },
      ],
    };
    const patch2 = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
      payload: { title: `Restore-${stamp}-tip`, contentJson: v2 },
    });
    expect(patch2.statusCode).toBe(200);

    const beforeCount = await prisma.pageVersion.count({ where: { pageId } });

    const viewerRestore = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/versions/${histId}/restore`,
      headers: { cookie: viewerCookie },
    });
    expect(viewerRestore.statusCode).toBe(403);

    const outRestore = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/versions/${histId}/restore`,
      headers: { cookie: outsiderCookie },
    });
    expect(outRestore.statusCode).toBe(404);

    const wrongRestore = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/versions/00000000-0000-4000-8000-000000000099/restore`,
      headers: { cookie: editorCookie },
    });
    expect(wrongRestore.statusCode).toBe(404);

    const restore = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/versions/${histId}/restore`,
      headers: { cookie: editorCookie },
    });
    expect(restore.statusCode).toBe(200);
    expect(restore.json().page.title).toBe(`Restore-${stamp}`);
    expect(restore.json().page.contentJson).toEqual(v1);

    const afterCount = await prisma.pageVersion.count({ where: { pageId } });
    expect(afterCount).toBe(beforeCount + 2);

    const histStill = await prisma.pageVersion.findUnique({
      where: { id: histId },
    });
    expect(histStill?.contentJson).toEqual(v1);

    const tipSnap = await prisma.pageVersion.findFirst({
      where: { pageId, title: `Restore-${stamp}-tip` },
      orderBy: { createdAt: "desc" },
    });
    expect(tipSnap?.contentJson).toEqual(v2);

    const get = await app.inject({
      method: "GET",
      url: `/api/v1/pages/${pageId}`,
      headers: { cookie: editorCookie },
    });
    expect(get.json().page.contentJson).toEqual(v1);

    await prisma.page.deleteMany({ where: { id: pageId } });
  });

  it("POST move: reorder, reparent, root, cycle/index/cross-space rejected, viewer 403, no version", async () => {
    const mk = async (title: string, parentId: string | null = null) => {
      const r = await app.inject({
        method: "POST",
        url: `/api/v1/spaces/${spaceId}/pages`,
        headers: { cookie: editorCookie },
        payload: { title: `${title}-${stamp}`, parentId },
      });
      expect(r.statusCode).toBe(201);
      return r.json().page.id as string;
    };
    const move = (id: string, payload: Record<string, unknown>, cookie = editorCookie) =>
      app.inject({
        method: "POST",
        url: `/api/v1/pages/${id}/move`,
        headers: { cookie },
        payload,
      });
    const childrenOf = async (parentId: string | null) =>
      (
        await prisma.page.findMany({
          where: { spaceId, parentId, deletedAt: null },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        })
      ).map((p) => p.id);

    const a = await mk("MvA");
    const b = await mk("MvB");
    const c = await mk("MvC");
    const d = await mk("MvD", a);

    // reorder among root siblings
    const front = await move(c, { parentId: null, index: 0 });
    expect(front.statusCode).toBe(200);
    expect((await childrenOf(null))[0]).toBe(c);

    // reparent B under A at index 0 → before D
    const under = await move(b, { parentId: a, index: 0 });
    expect(under.statusCode).toBe(200);
    expect(await childrenOf(a)).toEqual([b, d]);

    // append when index omitted
    const append = await move(c, { parentId: a });
    expect(append.statusCode).toBe(200);
    expect(await childrenOf(a)).toEqual([b, d, c]);

    // back to root
    const toRoot = await move(d, { parentId: null });
    expect(toRoot.statusCode).toBe(200);
    expect((await prisma.page.findUnique({ where: { id: d } }))?.parentId).toBeNull();

    // cycle: A under its descendant B (move + PATCH), and under itself
    for (const target of [b, a]) {
      const res = await move(a, { parentId: target });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("INVALID_PARENT");
    }
    const patchCycle = await app.inject({
      method: "PATCH",
      url: `/api/v1/pages/${a}`,
      headers: { cookie: editorCookie },
      payload: { parentId: b },
    });
    expect(patchCycle.statusCode).toBe(400);
    expect((await prisma.page.findUnique({ where: { id: a } }))?.parentId).toBeNull();

    // index out of range
    expect((await move(b, { parentId: a, index: 99 })).statusCode).toBe(400);
    expect((await move(b, { parentId: a, index: -1 })).statusCode).toBe(400);

    // parent in another space
    const other = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie: adminCookie },
      payload: { name: "Other", slug: `pages-other-${stamp}` },
    });
    expect(other.statusCode).toBe(201);
    const otherSpaceId = other.json().space.id as string;
    const adminUser = await prisma.user.findUniqueOrThrow({
      where: { email: adminEmail },
    });
    const foreign = await prisma.page.create({
      data: {
        spaceId: otherSpaceId,
        title: "foreign",
        createdById: adminUser.id,
        updatedById: adminUser.id,
      },
    });
    const cross = await move(b, { parentId: foreign.id });
    expect(cross.statusCode).toBe(400);
    expect(cross.json().error.code).toBe("INVALID_PARENT");
    await prisma.page.deleteMany({ where: { spaceId: otherSpaceId } });
    await prisma.spaceMember.deleteMany({ where: { spaceId: otherSpaceId } });
    await prisma.space.deleteMany({ where: { id: otherSpaceId } });

    // viewer 403, outsider 404
    expect((await move(b, { parentId: null }, viewerCookie)).statusCode).toBe(403);
    expect((await move(b, { parentId: null }, outsiderCookie)).statusCode).toBe(404);

    // move never writes version snapshots
    expect(
      await prisma.pageVersion.count({ where: { pageId: { in: [a, b, c, d] } } }),
    ).toBe(0);
  });
});
