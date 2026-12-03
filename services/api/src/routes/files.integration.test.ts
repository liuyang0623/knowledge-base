import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";
import { hashPassword } from "../lib/password.js";
import {
  setStorageDriverForTests,
  type StorageDriver,
} from "../lib/storage.js";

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

function memoryStorage(): StorageDriver & { objects: Map<string, { size: number; type: string }> } {
  const objects = new Map<string, { size: number; type: string }>();
  return {
    configured: true,
    objects,
    ensureBucket: async () => undefined,
    presignPut: async ({ key, mimeType }) => {
      // Client "uploads" by calling PUT against this fake URL — tests call putViaMemory
      return `memory://put/${encodeURIComponent(key)}?type=${encodeURIComponent(mimeType)}`;
    },
    presignGet: async ({ key }) => `memory://get/${encodeURIComponent(key)}`,
    headObject: async (key) => {
      const obj = objects.get(key);
      if (!obj) return null;
      return { contentLength: obj.size, contentType: obj.type };
    },
  };
}

describe.runIf(hasDb)("files integration", () => {
  const stamp = Date.now();
  const adminEmail = `fl_admin_${stamp}@example.com`;
  const editorEmail = `fl_ed_${stamp}@example.com`;
  const viewerEmail = `fl_vw_${stamp}@example.com`;
  const outsiderEmail = `fl_out_${stamp}@example.com`;
  const password = "password123";
  const slug = `files-${stamp}`;
  let app: Awaited<ReturnType<typeof buildServer>>;
  let adminCookie = "";
  let editorCookie = "";
  let viewerCookie = "";
  let outsiderCookie = "";
  let spaceId = "";
  let storage = memoryStorage();

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    process.env.S3_ENDPOINT = "http://localhost:9000";
    process.env.S3_ACCESS_KEY = "test";
    process.env.S3_SECRET_KEY = "test";
    process.env.S3_BUCKET = "test-bucket";
    process.env.S3_MAX_UPLOAD_BYTES = String(5 * 1024 * 1024);

    storage = memoryStorage();
    setStorageDriverForTests(storage);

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
      payload: { name: "Files Space", slug },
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
    setStorageDriverForTests(null);
    if (spaceId) {
      await prisma.fileObject.deleteMany({ where: { spaceId } });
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

  it("rejects viewer upload, bad MIME, oversized; editor can complete round-trip", async () => {
    const viewerDenied = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/files/presign`,
      headers: { cookie: viewerCookie },
      payload: {
        mimeType: "image/png",
        sizeBytes: 128,
        filename: "a.png",
      },
    });
    expect(viewerDenied.statusCode).toBe(403);

    const badMime = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/files/presign`,
      headers: { cookie: editorCookie },
      payload: {
        mimeType: "application/pdf",
        sizeBytes: 128,
      },
    });
    expect(badMime.statusCode).toBe(400);

    const tooBig = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/files/presign`,
      headers: { cookie: editorCookie },
      payload: {
        mimeType: "image/png",
        sizeBytes: 6 * 1024 * 1024,
      },
    });
    expect(tooBig.statusCode).toBe(400);
    expect(tooBig.json().error.code).toBe("FILE_TOO_LARGE");

    const outsider = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/files/presign`,
      headers: { cookie: outsiderCookie },
      payload: { mimeType: "image/png", sizeBytes: 64 },
    });
    expect(outsider.statusCode).toBe(404);

    const size = 64;
    const presign = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/files/presign`,
      headers: { cookie: editorCookie },
      payload: {
        mimeType: "image/png",
        sizeBytes: size,
        filename: "shot.png",
      },
    });
    expect(presign.statusCode).toBe(201);
    const body = presign.json();
    expect(body.file.status).toBe("pending");
    expect(body.uploadUrl).toContain("memory://put/");

    // Simulate successful PUT
    storage.objects.set(body.file.key, { size, type: "image/png" });

    const incomplete = await app.inject({
      method: "POST",
      url: `/api/v1/files/${body.file.id}/complete`,
      headers: { cookie: editorCookie },
    });
    expect(incomplete.statusCode).toBe(200);
    expect(incomplete.json().file.status).toBe("ready");

    const viewerUrl = await app.inject({
      method: "GET",
      url: `/api/v1/files/${body.file.id}/url`,
      headers: { cookie: viewerCookie },
    });
    expect(viewerUrl.statusCode).toBe(200);
    expect(viewerUrl.json().url).toContain("memory://get/");

    const outsiderUrl = await app.inject({
      method: "GET",
      url: `/api/v1/files/${body.file.id}/url`,
      headers: { cookie: outsiderCookie },
    });
    expect(outsiderUrl.statusCode).toBe(404);
  });

  it("complete rejects Content-Type mismatch from storage HEAD", async () => {
    const size = 32;
    const presign = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/files/presign`,
      headers: { cookie: editorCookie },
      payload: {
        mimeType: "image/png",
        sizeBytes: size,
        filename: "bad-type.png",
      },
    });
    expect(presign.statusCode).toBe(201);
    const fileId = presign.json().file.id as string;
    const key = presign.json().file.key as string;

    storage.objects.set(key, { size, type: "image/jpeg" });

    const complete = await app.inject({
      method: "POST",
      url: `/api/v1/files/${fileId}/complete`,
      headers: { cookie: editorCookie },
    });
    expect(complete.statusCode).toBe(400);
    expect(complete.json().error.code).toBe("MIME_MISMATCH");

    const row = await prisma.fileObject.findUnique({ where: { id: fileId } });
    expect(row?.status).toBe("pending");
  });
});
