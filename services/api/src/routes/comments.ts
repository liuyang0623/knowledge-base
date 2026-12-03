import type { FastifyPluginAsync } from "fastify";
import { createCommentSchema } from "@kb/shared";
import type { CommentThread } from "@kb/shared";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../lib/session.js";
import { AppError, errorBody } from "../lib/errors.js";
import { requireSpaceMember } from "../lib/space-auth.js";
import { toPublicComment } from "../lib/public-comment.js";
import { emitCommentNotifications } from "../lib/notifications.js";

const authorSelect = {
  id: true,
  displayName: true,
  email: true,
} as const;

const mentionInclude = {
  mentions: {
    include: {
      user: { select: { id: true, displayName: true } },
    },
  },
} as const;

function sendAppError(
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  err: unknown,
) {
  if (err instanceof AppError) {
    return reply.status(err.statusCode).send(errorBody(err.code, err.message));
  }
  throw err;
}

async function loadActivePage(pageId: string) {
  const page = await prisma.page.findFirst({
    where: { id: pageId, deletedAt: null },
  });
  if (!page) {
    throw new AppError("NOT_FOUND", "Page not found", 404);
  }
  return page;
}

/** Dedupe, drop author, keep only space members. Illegal ids are ignored. */
async function resolveMentionUserIds(
  spaceId: string,
  authorId: string,
  rawIds: string[] | undefined,
): Promise<string[]> {
  if (!rawIds?.length) return [];
  const unique = [...new Set(rawIds)].filter((id) => id !== authorId);
  if (unique.length === 0) return [];

  const members = await prisma.spaceMember.findMany({
    where: { spaceId, userId: { in: unique } },
    select: { userId: true },
  });
  return members.map((m) => m.userId);
}

export const commentsRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { id: string } }>(
    "/pages/:id/comments",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        const page = await loadActivePage(request.params.id);
        await requireSpaceMember(page.spaceId, user.id);

        const roots = await prisma.comment.findMany({
          where: { pageId: page.id, parentId: null },
          include: {
            author: { select: authorSelect },
            ...mentionInclude,
            replies: {
              include: {
                author: { select: authorSelect },
                ...mentionInclude,
              },
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { createdAt: "asc" },
        });

        const comments: CommentThread[] = roots.map((root) => ({
          ...toPublicComment(root),
          replies: root.replies.map(toPublicComment),
        }));

        return { comments };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.post<{ Params: { id: string } }>(
    "/pages/:id/comments",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        const page = await loadActivePage(request.params.id);
        await requireSpaceMember(page.spaceId, user.id);

        const body = createCommentSchema.parse(request.body);
        const parentId = body.parentId ?? null;
        let parentAuthorId: string | null = null;

        if (parentId) {
          const parent = await prisma.comment.findFirst({
            where: { id: parentId, pageId: page.id },
          });
          if (!parent) {
            throw new AppError(
              "INVALID_PARENT",
              "Parent comment not found on this page",
              400,
            );
          }
          if (parent.parentId !== null) {
            throw new AppError(
              "INVALID_PARENT",
              "Only top-level comments can be replied to",
              400,
            );
          }
          parentAuthorId = parent.authorId;
        }

        const mentionUserIds = await resolveMentionUserIds(
          page.spaceId,
          user.id,
          body.mentionedUserIds,
        );

        const created = await prisma.$transaction(async (tx) => {
          const comment = await tx.comment.create({
            data: {
              pageId: page.id,
              authorId: user.id,
              body: body.body,
              parentId,
              ...(mentionUserIds.length > 0
                ? {
                    mentions: {
                      create: mentionUserIds.map((uid) => ({ userId: uid })),
                    },
                  }
                : {}),
            },
            include: {
              author: { select: authorSelect },
              ...mentionInclude,
            },
          });
          return comment;
        });

        await emitCommentNotifications({
          spaceId: page.spaceId,
          pageId: page.id,
          commentId: created.id,
          commentBody: created.body,
          authorId: user.id,
          authorDisplayName: user.displayName,
          mentionUserIds,
          parentAuthorId,
          log: request.log,
        });

        return reply.status(201).send({ comment: toPublicComment(created) });
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );
};
