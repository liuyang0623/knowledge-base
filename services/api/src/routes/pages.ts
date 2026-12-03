import type { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import { createPageSchema, movePageSchema, updatePageSchema } from "@kb/shared";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../lib/session.js";
import { AppError, errorBody } from "../lib/errors.js";
import {
  requireSpaceEditor,
  requireSpaceMember,
} from "../lib/space-auth.js";
import { toPageDetail, toPageSummary } from "../lib/public-page.js";
import {
  toPageVersionDetail,
  toPageVersionSummary,
  versionAuthorSelect,
} from "../lib/public-page-version.js";
import { syncPageLinksFromContent } from "../lib/page-links.js";
import {
  PAGE_VERSION_RETENTION,
  addPageVersion,
  prunePageVersions,
  writeEditSnapshot,
} from "../lib/page-versions.js";
import { buildPageSearchText } from "../lib/tiptap-plain-text.js";
import { safeCreateNotification } from "../lib/notifications.js";
import { diffUserMentionIds } from "../lib/user-mentions.js";

/** List limit equals retention, so every kept version is reachable (T-103). */
const PAGE_VERSIONS_LIST_LIMIT = PAGE_VERSION_RETENTION;

function sendAppError(
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  err: unknown,
) {
  if (err instanceof AppError) {
    return reply.status(err.statusCode).send(errorBody(err.code, err.message));
  }
  throw err;
}

async function assertValidParent(
  spaceId: string,
  parentId: string | null | undefined,
  selfId?: string,
) {
  if (parentId === undefined || parentId === null) return;
  if (selfId && parentId === selfId) {
    throw new AppError("INVALID_PARENT", "Page cannot be its own parent", 400);
  }
  const parent = await prisma.page.findFirst({
    where: { id: parentId, spaceId, deletedAt: null },
  });
  if (!parent) {
    throw new AppError("INVALID_PARENT", "Parent page not found in this space", 400);
  }
}

/** Reject moving a page under itself or any of its descendants (would create a cycle). */
async function assertNotDescendant(
  spaceId: string,
  pageId: string,
  newParentId: string | null | undefined,
) {
  let cursor: string | null | undefined = newParentId;
  for (let depth = 0; cursor && depth < 1000; depth++) {
    if (cursor === pageId) {
      throw new AppError(
        "INVALID_PARENT",
        "Page cannot be moved under itself or its descendants",
        400,
      );
    }
    const node: { parentId: string | null } | null = await prisma.page.findFirst({
      where: { id: cursor, spaceId, deletedAt: null },
      select: { parentId: true },
    });
    cursor = node?.parentId;
  }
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

export const pagesRoutes: FastifyPluginAsync = async (app) => {
  app.post<{ Params: { spaceId: string } }>(
    "/spaces/:spaceId/pages",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        await requireSpaceEditor(request.params.spaceId, user.id);
        const body = createPageSchema.parse(request.body);
        const parentId = body.parentId ?? null;

        await assertValidParent(request.params.spaceId, parentId);

        const contentJson =
          body.contentJson === undefined ? {} : body.contentJson;

        const page = await prisma.page.create({
          data: {
            spaceId: request.params.spaceId,
            title: body.title,
            parentId,
            status: body.status ?? "draft",
            contentJson: contentJson as Prisma.InputJsonValue,
            searchText: buildPageSearchText(body.title, contentJson),
            createdById: user.id,
            updatedById: user.id,
          },
        });
        return reply.status(201).send({ page: toPageDetail(page) });
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.get<{ Params: { spaceId: string } }>(
    "/spaces/:spaceId/pages",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        await requireSpaceMember(request.params.spaceId, user.id);

        const pages = await prisma.page.findMany({
          where: { spaceId: request.params.spaceId, deletedAt: null },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        });
        return { pages: pages.map(toPageSummary) };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.get<{ Params: { id: string } }>("/pages/:id", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const page = await loadActivePage(request.params.id);
      await requireSpaceMember(page.spaceId, user.id);
      return { page: toPageDetail(page) };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.get<{ Params: { id: string } }>(
    "/pages/:id/backlinks",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        const page = await loadActivePage(request.params.id);
        await requireSpaceMember(page.spaceId, user.id);

        const links = await prisma.pageLink.findMany({
          where: {
            toPageId: page.id,
            fromPage: {
              spaceId: page.spaceId,
              deletedAt: null,
            },
          },
          select: {
            fromPage: {
              select: {
                id: true,
                title: true,
                updatedAt: true,
              },
            },
          },
        });

        const backlinks = links
          .map((l) => l.fromPage)
          .sort((a, b) => {
            const byTitle = a.title.localeCompare(b.title, "zh");
            if (byTitle !== 0) return byTitle;
            return b.updatedAt.getTime() - a.updatedAt.getTime();
          })
          .map((p) => ({
            id: p.id,
            title: p.title,
            updatedAt: p.updatedAt.toISOString(),
          }));

        return { backlinks };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.get<{ Params: { id: string } }>(
    "/pages/:id/versions",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        const page = await loadActivePage(request.params.id);
        await requireSpaceMember(page.spaceId, user.id);

        const rows = await prisma.pageVersion.findMany({
          where: { pageId: page.id },
          // Same order as retention pruning.
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: PAGE_VERSIONS_LIST_LIMIT,
        });
        const userIds = [...new Set(rows.map((r) => r.createdById))];
        const users = userIds.length
          ? await prisma.user.findMany({
              where: { id: { in: userIds } },
              select: versionAuthorSelect,
            })
          : [];
        const usersById = new Map(users.map((u) => [u.id, u]));
        return {
          versions: rows.map((r) => toPageVersionSummary(r, usersById)),
        };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.get<{ Params: { id: string; versionId: string } }>(
    "/pages/:id/versions/:versionId",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        const page = await loadActivePage(request.params.id);
        await requireSpaceMember(page.spaceId, user.id);

        const row = await prisma.pageVersion.findFirst({
          where: { id: request.params.versionId, pageId: page.id },
        });
        if (!row) {
          throw new AppError("NOT_FOUND", "Version not found", 404);
        }
        const author = await prisma.user.findUnique({
          where: { id: row.createdById },
          select: versionAuthorSelect,
        });
        const usersById = new Map(
          author ? [[author.id, author] as const] : [],
        );
        return { version: toPageVersionDetail(row, usersById) };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.post<{ Params: { id: string; versionId: string } }>(
    "/pages/:id/versions/:versionId/restore",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        const existing = await loadActivePage(request.params.id);
        await requireSpaceEditor(existing.spaceId, user.id);

        const version = await prisma.pageVersion.findFirst({
          where: { id: request.params.versionId, pageId: existing.id },
        });
        if (!version) {
          throw new AppError("NOT_FOUND", "Version not found", 404);
        }

        const page = await prisma.$transaction(async (tx) => {
          await addPageVersion(tx, "restore", {
            pageId: existing.id,
            title: existing.title,
            contentJson: existing.contentJson,
            userId: user.id,
          });

          const updated = await tx.page.update({
            where: { id: existing.id },
            data: {
              title: version.title,
              contentJson: version.contentJson as Prisma.InputJsonValue,
              searchText: buildPageSearchText(
                version.title,
                version.contentJson,
              ),
              updatedById: user.id,
            },
          });

          await syncPageLinksFromContent({
            fromPageId: existing.id,
            spaceId: existing.spaceId,
            contentJson: version.contentJson,
            tx,
          });

          await addPageVersion(tx, "restore", {
            pageId: updated.id,
            title: updated.title,
            contentJson: updated.contentJson,
            userId: user.id,
          });
          // Both restore rows are in; prune once (T-103).
          await prunePageVersions(tx, updated.id);

          return updated;
        });

        return { page: toPageDetail(page) };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.post<{ Params: { id: string } }>(
    "/pages/:id/move",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        const existing = await loadActivePage(request.params.id);
        await requireSpaceEditor(existing.spaceId, user.id);
        const body = movePageSchema.parse(request.body);

        await assertValidParent(existing.spaceId, body.parentId, existing.id);
        await assertNotDescendant(existing.spaceId, existing.id, body.parentId);

        const pages = await prisma.$transaction(async (tx) => {
          const siblings = await tx.page.findMany({
            where: {
              spaceId: existing.spaceId,
              parentId: body.parentId,
              deletedAt: null,
              id: { not: existing.id },
            },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
          });
          const index = body.index ?? siblings.length;
          if (index > siblings.length) {
            throw new AppError("VALIDATION_ERROR", "index out of range", 400);
          }
          const ordered = [...siblings];
          ordered.splice(index, 0, existing);

          const changed: string[] = [];
          for (const [i, p] of ordered.entries()) {
            if (p.id === existing.id) {
              await tx.page.update({
                where: { id: p.id },
                data: { parentId: body.parentId, sortOrder: i, updatedById: user.id },
              });
              changed.push(p.id);
            } else if (p.sortOrder !== i) {
              await tx.page.update({
                where: { id: p.id },
                data: { sortOrder: i },
              });
              changed.push(p.id);
            }
          }
          return tx.page.findMany({
            where: { id: { in: changed } },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          });
        });
        return { pages: pages.map(toPageSummary) };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );

  app.patch<{ Params: { id: string } }>("/pages/:id", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const existing = await loadActivePage(request.params.id);
      await requireSpaceEditor(existing.spaceId, user.id);
      const body = updatePageSchema.parse(request.body);

      if (Object.keys(body).length === 0) {
        throw new AppError("VALIDATION_ERROR", "No fields to update", 400);
      }

      if (body.parentId !== undefined) {
        await assertValidParent(existing.spaceId, body.parentId, existing.id);
        await assertNotDescendant(existing.spaceId, existing.id, body.parentId);
      }

      const shouldRefreshSearch =
        body.title !== undefined || body.contentJson !== undefined;
      const nextTitle = body.title ?? existing.title;
      const nextContentJson =
        body.contentJson !== undefined
          ? body.contentJson
          : existing.contentJson;

      const data = {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.parentId !== undefined ? { parentId: body.parentId } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
        ...(body.contentJson !== undefined
          ? { contentJson: body.contentJson as Prisma.InputJsonValue }
          : {}),
        ...(shouldRefreshSearch
          ? {
              searchText: buildPageSearchText(nextTitle, nextContentJson),
            }
          : {}),
        updatedById: user.id,
      };

      // Snapshot when content changes and/or draft → published (once per request).
      const isPublishing =
        body.status === "published" && existing.status !== "published";
      const shouldSnapshot = body.contentJson !== undefined || isPublishing;

      const page =
        body.contentJson !== undefined || shouldSnapshot
          ? await prisma.$transaction(async (tx) => {
              const updated = await tx.page.update({
                where: { id: existing.id },
                data,
              });
              if (body.contentJson !== undefined) {
                await syncPageLinksFromContent({
                  fromPageId: existing.id,
                  spaceId: existing.spaceId,
                  contentJson: body.contentJson,
                  tx,
                });
              }
              if (shouldSnapshot) {
                const snapshot = {
                  pageId: updated.id,
                  title: updated.title,
                  contentJson: updated.contentJson,
                  userId: user.id,
                };
                // Publish snapshots never merge; edits merge within the window (T-103).
                if (isPublishing) {
                  await addPageVersion(tx, "publish", snapshot);
                  await prunePageVersions(tx, updated.id);
                } else {
                  await writeEditSnapshot(tx, snapshot);
                }
              }
              return updated;
            })
          : await prisma.page.update({
              where: { id: existing.id },
              data,
            });

      if (body.contentJson !== undefined) {
        const addedIds = diffUserMentionIds(
          existing.contentJson,
          body.contentJson,
        ).filter((id) => id !== user.id);

        if (addedIds.length > 0) {
          const members = await prisma.spaceMember.findMany({
            where: {
              spaceId: existing.spaceId,
              userId: { in: addedIds },
            },
            select: { userId: true },
          });
          const payload = {
            spaceId: existing.spaceId,
            pageId: existing.id,
          };
          for (const m of members) {
            await safeCreateNotification(
              {
                userId: m.userId,
                type: "mention",
                title: `${user.displayName} 在页面中提及了你`,
                body: nextTitle,
                payload,
              },
              request.log,
            );
          }
        }
      }

      return { page: toPageDetail(page) };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.delete<{ Params: { id: string } }>("/pages/:id", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const existing = await loadActivePage(request.params.id);
      await requireSpaceEditor(existing.spaceId, user.id);

      const childCount = await prisma.page.count({
        where: { parentId: existing.id, deletedAt: null },
      });
      if (childCount > 0) {
        throw new AppError(
          "HAS_CHILDREN",
          "Cannot delete a page that still has child pages",
          409,
        );
      }

      await prisma.page.update({
        where: { id: existing.id },
        data: {
          deletedAt: new Date(),
          updatedById: user.id,
        },
      });
      return reply.status(204).send();
    } catch (err) {
      return sendAppError(reply, err);
    }
  });
};
