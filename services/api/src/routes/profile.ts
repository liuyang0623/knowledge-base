import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import {
  AVATAR_EXTENSIONS,
  AVATAR_MAX_BYTES,
  AVATAR_MIME_TYPES,
  avatarCompleteSchema,
  avatarPresignSchema,
  updateProfileSchema,
  type AvatarMimeType,
  type AvatarPresignResult,
} from "@kb/shared";
import { AppError } from "../lib/errors.js";
import { config } from "../lib/config.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../lib/session.js";
import { assertStorageConfigured } from "../lib/storage.js";
import { mimeEssentials } from "../lib/mime.js";
import { parseAvatarKey, toPublicUser } from "../lib/public-user.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Browser cache for the avatar redirect; must stay below the signed URL TTL. */
const AVATAR_REDIRECT_MAX_AGE_SEC = 300;

const MIME_BY_EXT = Object.fromEntries(
  Object.entries(AVATAR_EXTENSIONS).map(([mime, ext]) => [ext, mime]),
) as Record<string, AvatarMimeType>;

/** T-12: own profile (display name) and custom avatar, stored per user (not in `files`). */
export async function profileRoutes(app: FastifyInstance) {
  app.patch("/auth/me", async (request) => {
    const user = await requireUser(request);
    const body = updateProfileSchema.parse(request.body ?? {});
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { displayName: body.displayName },
    });
    return { user: toPublicUser(updated) };
  });

  app.post("/auth/me/avatar/presign", async (request, reply) => {
    const user = await requireUser(request);
    const body = avatarPresignSchema.parse(request.body ?? {});

    const storage = assertStorageConfigured();
    await storage.ensureBucket();

    const key = `users/${user.id}/avatar/${randomUUID()}.${AVATAR_EXTENSIONS[body.mimeType]}`;
    const expiresIn = config.s3.uploadUrlTtlSec;
    const uploadUrl = await storage.presignPut({
      key,
      mimeType: body.mimeType,
      expiresIn,
    });

    const result: AvatarPresignResult = {
      key,
      uploadUrl,
      headers: { "Content-Type": body.mimeType },
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    };
    return reply.status(201).send(result);
  });

  app.post("/auth/me/avatar/complete", async (request) => {
    const user = await requireUser(request);
    const { key } = avatarCompleteSchema.parse(request.body ?? {});

    // Only keys under the caller's own prefix — never claim someone else's object.
    const parsed = parseAvatarKey(key);
    if (!parsed || parsed.userId !== user.id) {
      throw new AppError("INVALID_KEY", "Avatar key does not belong to you", 400);
    }

    const storage = assertStorageConfigured();
    const head = await storage.headObject(key);
    if (!head) {
      throw new AppError(
        "UPLOAD_INCOMPLETE",
        "Object not found in storage; upload may have failed",
        400,
      );
    }
    // Presigned PUT does not cap size; enforce the real limit here.
    if (head.contentLength === undefined || head.contentLength > AVATAR_MAX_BYTES) {
      throw new AppError(
        "FILE_TOO_LARGE",
        `Avatar exceeds limit of ${AVATAR_MAX_BYTES} bytes`,
        400,
      );
    }
    const expectedMime = MIME_BY_EXT[parsed.ext];
    const actualMime = head.contentType ? mimeEssentials(head.contentType) : "";
    if (
      !expectedMime ||
      actualMime !== expectedMime ||
      !(AVATAR_MIME_TYPES as readonly string[]).includes(actualMime)
    ) {
      throw new AppError(
        "MIME_MISMATCH",
        "Uploaded avatar type is not allowed or does not match",
        400,
      );
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { avatarKey: key },
    });
    return { user: toPublicUser(updated) };
  });

  app.delete("/auth/me/avatar", async (request) => {
    const user = await requireUser(request);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { avatarKey: null },
    });
    return { user: toPublicUser(updated) };
  });

  app.get<{ Params: { id: string } }>("/users/:id/avatar", async (request, reply) => {
    await requireUser(request);
    if (!UUID_RE.test(request.params.id)) {
      throw new AppError("NOT_FOUND", "Avatar not found", 404);
    }
    const target = await prisma.user.findUnique({
      where: { id: request.params.id },
      select: { avatarKey: true },
    });
    if (!target?.avatarKey) {
      throw new AppError("NOT_FOUND", "Avatar not found", 404);
    }

    const storage = assertStorageConfigured();
    const url = await storage.presignGet({
      key: target.avatarKey,
      expiresIn: config.s3.readUrlTtlSec,
    });
    reply.header(
      "Cache-Control",
      `private, max-age=${Math.min(AVATAR_REDIRECT_MAX_AGE_SEC, config.s3.readUrlTtlSec)}`,
    );
    return reply.redirect(url, 302);
  });
}
