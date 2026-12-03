import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  presignFileSchema,
} from "@kb/shared";
import { AppError } from "../lib/errors.js";
import { config } from "../lib/config.js";
import { prisma } from "../lib/prisma.js";
import { toPublicFile, sanitizeFilename } from "../lib/public-file.js";
import { requireUser } from "../lib/session.js";
import {
  requireSpaceEditor,
  requireSpaceMember,
} from "../lib/space-auth.js";
import { assertStorageConfigured } from "../lib/storage.js";
import { mimeTypesMatch } from "../lib/mime.js";

export async function filesRoutes(app: FastifyInstance) {
  app.post<{ Params: { spaceId: string } }>(
    "/spaces/:spaceId/files/presign",
    async (request, reply) => {
      const user = await requireUser(request);
      await requireSpaceEditor(request.params.spaceId, user.id);

      const body = presignFileSchema.parse(request.body ?? {});
      if (
        !(ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(body.mimeType)
      ) {
        throw new AppError("INVALID_MIME", "MIME type is not allowed", 400);
      }
      if (body.sizeBytes > config.s3.maxUploadBytes) {
        throw new AppError(
          "FILE_TOO_LARGE",
          `File exceeds limit of ${config.s3.maxUploadBytes} bytes`,
          400,
        );
      }

      const storage = assertStorageConfigured();
      await storage.ensureBucket();

      const fileId = randomUUID();
      const safeName = sanitizeFilename(body.filename);
      const key = `spaces/${request.params.spaceId}/${fileId}/${safeName}`;

      const file = await prisma.fileObject.create({
        data: {
          id: fileId,
          spaceId: request.params.spaceId,
          key,
          mimeType: body.mimeType,
          sizeBytes: body.sizeBytes,
          status: "pending",
          uploadedById: user.id,
        },
      });

      const expiresIn = config.s3.uploadUrlTtlSec;
      const uploadUrl = await storage.presignPut({
        key,
        mimeType: body.mimeType,
        expiresIn,
      });
      const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

      return reply.status(201).send({
        file: toPublicFile(file),
        uploadUrl,
        headers: { "Content-Type": body.mimeType },
        expiresAt,
      });
    },
  );

  app.post<{ Params: { fileId: string } }>(
    "/files/:fileId/complete",
    async (request) => {
      const user = await requireUser(request);
      const existing = await prisma.fileObject.findUnique({
        where: { id: request.params.fileId },
      });
      if (!existing) {
        throw new AppError("NOT_FOUND", "File not found", 404);
      }
      await requireSpaceEditor(existing.spaceId, user.id);

      if (existing.status === "ready") {
        return { file: toPublicFile(existing) };
      }

      const storage = assertStorageConfigured();
      const head = await storage.headObject(existing.key);
      if (!head) {
        throw new AppError(
          "UPLOAD_INCOMPLETE",
          "Object not found in storage; upload may have failed",
          400,
        );
      }
      if (
        head.contentLength !== undefined &&
        head.contentLength !== existing.sizeBytes
      ) {
        throw new AppError(
          "SIZE_MISMATCH",
          "Uploaded object size does not match the declared size",
          400,
        );
      }
      if (!mimeTypesMatch(existing.mimeType, head.contentType)) {
        throw new AppError(
          "MIME_MISMATCH",
          "Uploaded object Content-Type does not match the declared MIME type",
          400,
        );
      }

      const file = await prisma.fileObject.update({
        where: { id: existing.id },
        data: { status: "ready" },
      });
      return { file: toPublicFile(file) };
    },
  );

  app.get<{ Params: { fileId: string } }>(
    "/files/:fileId/url",
    async (request) => {
      const user = await requireUser(request);
      const existing = await prisma.fileObject.findUnique({
        where: { id: request.params.fileId },
      });
      if (!existing || existing.status !== "ready") {
        throw new AppError("NOT_FOUND", "File not found", 404);
      }
      await requireSpaceMember(existing.spaceId, user.id);

      const storage = assertStorageConfigured();
      const expiresIn = config.s3.readUrlTtlSec;
      const url = await storage.presignGet({
        key: existing.key,
        expiresIn,
      });
      return {
        url,
        expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
      };
    },
  );
}
