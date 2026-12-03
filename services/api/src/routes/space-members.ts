import type { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import {
  addSpaceMemberSchema,
  updateSpaceMemberRoleSchema,
  type SpaceMemberListItem,
} from "@kb/shared";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../lib/session.js";
import { AppError, errorBody } from "../lib/errors.js";
import {
  assertNotLastAdmin,
  getMembership,
  requireSpaceAdmin,
  requireSpaceMember,
} from "../lib/space-auth.js";
import { toPublicUser } from "../lib/public-user.js";

function sendAppError(
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  err: unknown,
) {
  if (err instanceof AppError) {
    return reply.status(err.statusCode).send(errorBody(err.code, err.message));
  }
  throw err;
}

function toMemberItem(
  row: {
    spaceId: string;
    userId: string;
    role: SpaceMemberListItem["role"];
    createdAt: Date;
    user: Parameters<typeof toPublicUser>[0];
  },
): SpaceMemberListItem {
  return {
    spaceId: row.spaceId,
    userId: row.userId,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
    user: toPublicUser(row.user),
  };
}

export const spaceMembersRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { spaceId: string } }>(
    "/spaces/:spaceId/members",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        await requireSpaceMember(request.params.spaceId, user.id);

        const rows = await prisma.spaceMember.findMany({
          where: { spaceId: request.params.spaceId },
          include: { user: true },
          orderBy: { createdAt: "asc" },
        });
        return { members: rows.map(toMemberItem) };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.post<{ Params: { spaceId: string } }>(
    "/spaces/:spaceId/members",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        await requireSpaceAdmin(request.params.spaceId, user.id);
        const body = addSpaceMemberSchema.parse(request.body);
        const email = body.email.trim().toLowerCase();

        const target = await prisma.user.findUnique({ where: { email } });
        if (!target?.emailVerifiedAt) {
          throw new AppError("USER_NOT_FOUND", "User not found or not eligible", 400);
        }

        const existing = await getMembership(request.params.spaceId, target.id);
        if (existing) {
          throw new AppError("ALREADY_MEMBER", "User is already a member", 409);
        }

        try {
          const row = await prisma.spaceMember.create({
            data: {
              spaceId: request.params.spaceId,
              userId: target.id,
              role: body.role,
            },
            include: { user: true },
          });
          return reply.status(201).send({ member: toMemberItem(row) });
        } catch (err) {
          if (
            err instanceof Prisma.PrismaClientKnownRequestError &&
            err.code === "P2002"
          ) {
            throw new AppError("ALREADY_MEMBER", "User is already a member", 409);
          }
          throw err;
        }
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.patch<{ Params: { spaceId: string; userId: string } }>(
    "/spaces/:spaceId/members/:userId",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        await requireSpaceAdmin(request.params.spaceId, user.id);
        const body = updateSpaceMemberRoleSchema.parse(request.body);

        const membership = await getMembership(
          request.params.spaceId,
          request.params.userId,
        );
        if (!membership) {
          throw new AppError("NOT_FOUND", "Member not found", 404);
        }

        await assertNotLastAdmin(
          request.params.spaceId,
          membership,
          body.role,
        );

        const row = await prisma.spaceMember.update({
          where: {
            spaceId_userId: {
              spaceId: request.params.spaceId,
              userId: request.params.userId,
            },
          },
          data: { role: body.role },
          include: { user: true },
        });
        return { member: toMemberItem(row) };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.delete<{ Params: { spaceId: string; userId: string } }>(
    "/spaces/:spaceId/members/:userId",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        const { spaceId, userId: targetUserId } = request.params;
        const isSelf = user.id === targetUserId;

        if (isSelf) {
          await requireSpaceMember(spaceId, user.id);
        } else {
          await requireSpaceAdmin(spaceId, user.id);
        }

        const membership = await getMembership(spaceId, targetUserId);
        if (!membership) {
          throw new AppError("NOT_FOUND", "Member not found", 404);
        }

        await assertNotLastAdmin(spaceId, membership);

        await prisma.spaceMember.delete({
          where: {
            spaceId_userId: { spaceId, userId: targetUserId },
          },
        });
        return reply.status(204).send();
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );
};
