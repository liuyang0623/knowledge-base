import type { FastifyPluginAsync } from "fastify";
import { createCommentSchema } from "@kb/shared";
import type { CommentThread } from "@kb/shared";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../lib/session.js";
import { AppError, errorBody } from "../lib/errors.js";
import { isSpaceEditor, requireSpaceMember } from "../lib/space-auth.js";
import { toPublicComment } from "../lib/public-comment.js";
import { emitCommentNotifications } from "../lib/notifications.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const authorSelect = {
  id: true,
  displayName: true,
  email: true,
  // For `author.avatarUrl` (T-13).
  avatarKey: true,
  avatarUrl: true,
} as const;

const resolverSelect = {
  id: true,
  displayName: true,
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
            resolvedBy: { select: resolverSelect },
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
        let parentResolved = false;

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
          parentResolved = parent.resolvedAt !== null;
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
          // Replying means the discussion continues: reopen the thread (T-94).
          if (parentId && parentResolved) {
            await tx.comment.update({
              where: { id: parentId },
              data: { resolvedAt: null, resolvedById: null },
            });
          }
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
          // New threads only; replies already notify the thread author (T-93).
          pageOwnerIds: parentId ? [] : [page.createdById, page.updatedById],
          pageTitle: page.title,
          log: request.log,
        });

        return reply.status(201).send({ comment: toPublicComment(created) });
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  for (const action of ["resolve", "reopen"] as const) {
    app.post<{ Params: { id: string } }>(
      `/comments/:id/${action}`,
      async (request, reply) => {
        try {
          const user = await requireUser(request);
          const root = await loadThreadRootForUpdate(request.params.id, user.id);

          // Idempotent: keep the first resolver/time; reopening an open thread is a no-op.
          const alreadyInState =
            action === "resolve" ? root.resolvedAt !== null : root.resolvedAt === null;
          const updated = alreadyInState
            ? root
            : await prisma.comment.update({
                where: { id: root.id },
                data:
                  action === "resolve"
                    ? { resolvedAt: new Date(), resolvedById: user.id }
                    : { resolvedAt: null, resolvedById: null },
                include: {
                  author: { select: authorSelect },
                  resolvedBy: { select: resolverSelect },
                  ...mentionInclude,
                },
              });
          return { comment: toPublicComment(updated) };
        } catch (err) {
          return sendAppError(reply, err);
        }
      },
    );
  }
};

/**
 * Load a thread root the caller may resolve/reopen (T-94).
 * 404 missing comment / deleted page / non-member → 400 reply → 403 not author and not editor.
 */
async function loadThreadRootForUpdate(commentId: string, userId: string) {
  if (!UUID_RE.test(commentId)) {
    throw new AppError("NOT_FOUND", "Comment not found", 404);
  }
  const comment = await prisma.comment.findFirst({
    where: { id: commentId, page: { deletedAt: null } },
    include: {
      page: { select: { spaceId: true } },
      author: { select: authorSelect },
      resolvedBy: { select: resolverSelect },
      ...mentionInclude,
    },
  });
  if (!comment) {
    throw new AppError("NOT_FOUND", "Comment not found", 404);
  }
  const membership = await requireSpaceMember(comment.page.spaceId, userId);
  if (comment.parentId !== null) {
    throw new AppError(
      "NOT_THREAD_ROOT",
      "Only top-level comments can be resolved or reopened",
      400,
    );
  }
  if (comment.authorId !== userId && !isSpaceEditor(membership.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Only the thread author or an editor/admin can do this",
      403,
    );
  }
  return comment;
}
