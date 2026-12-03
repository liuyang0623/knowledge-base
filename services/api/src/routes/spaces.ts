import type { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import { createSpaceSchema, updateSpaceSchema } from "@kb/shared";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../lib/session.js";
import { AppError, errorBody } from "../lib/errors.js";
import { requireSpaceAdmin, requireSpaceMember } from "../lib/space-auth.js";
import { toPublicSpace, toSpaceListItem } from "../lib/public-space.js";

function sendAppError(
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  err: unknown,
) {
  if (err instanceof AppError) {
    return reply.status(err.statusCode).send(errorBody(err.code, err.message));
  }
  throw err;
}

function isSlugConflict(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === "P2002" &&
    Array.isArray(err.meta?.target) &&
    (err.meta.target as string[]).includes("slug")
  );
}

export const spacesRoutes: FastifyPluginAsync = async (app) => {
  app.post("/spaces", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const body = createSpaceSchema.parse(request.body);

      try {
        const space = await prisma.$transaction(async (tx) => {
          const created = await tx.space.create({
            data: {
              name: body.name,
              slug: body.slug,
              description: body.description,
            },
          });
          await tx.spaceMember.create({
            data: {
              spaceId: created.id,
              userId: user.id,
              role: "admin",
            },
          });
          return created;
        });
        return reply.status(201).send({ space: toPublicSpace(space) });
      } catch (err) {
        if (isSlugConflict(err)) {
          throw new AppError("SLUG_TAKEN", "Space slug is already taken", 409);
        }
        throw err;
      }
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.get("/spaces", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const query = request.query as { includeArchived?: string };
      const includeArchived = query.includeArchived === "true";

      const memberships = await prisma.spaceMember.findMany({
        where: {
          userId: user.id,
          space: includeArchived ? undefined : { archivedAt: null },
        },
        include: { space: true },
        orderBy: { space: { createdAt: "desc" } },
      });

      return {
        spaces: memberships.map((m) => toSpaceListItem(m.space, m.role)),
      };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.get<{ Params: { id: string } }>("/spaces/:id", async (request, reply) => {
    try {
      const user = await requireUser(request);
      await requireSpaceMember(request.params.id, user.id);

      const space = await prisma.space.findUnique({
        where: { id: request.params.id },
      });
      if (!space) {
        throw new AppError("NOT_FOUND", "Space not found", 404);
      }
      return { space: toPublicSpace(space) };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.patch<{ Params: { id: string } }>("/spaces/:id", async (request, reply) => {
    try {
      const user = await requireUser(request);
      await requireSpaceAdmin(request.params.id, user.id);
      const body = updateSpaceSchema.parse(request.body);

      if (Object.keys(body).length === 0) {
        throw new AppError("VALIDATION_ERROR", "No fields to update", 400);
      }

      try {
        const space = await prisma.space.update({
          where: { id: request.params.id },
          data: {
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.slug !== undefined ? { slug: body.slug } : {}),
            ...(body.description !== undefined
              ? { description: body.description }
              : {}),
          },
        });
        return { space: toPublicSpace(space) };
      } catch (err) {
        if (isSlugConflict(err)) {
          throw new AppError("SLUG_TAKEN", "Space slug is already taken", 409);
        }
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2025"
        ) {
          throw new AppError("NOT_FOUND", "Space not found", 404);
        }
        throw err;
      }
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.post<{ Params: { id: string } }>(
    "/spaces/:id/archive",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        await requireSpaceAdmin(request.params.id, user.id);

        try {
          const space = await prisma.space.update({
            where: { id: request.params.id },
            data: { archivedAt: new Date() },
          });
          return { space: toPublicSpace(space) };
        } catch (err) {
          if (
            err instanceof Prisma.PrismaClientKnownRequestError &&
            err.code === "P2025"
          ) {
            throw new AppError("NOT_FOUND", "Space not found", 404);
          }
          throw err;
        }
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );
};
