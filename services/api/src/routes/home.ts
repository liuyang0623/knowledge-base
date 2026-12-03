import type { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import type { HomeFeed, HomePageItem } from "@kb/shared";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../lib/session.js";
import { AppError, errorBody } from "../lib/errors.js";

const HOME_LIST_LIMIT = 10;

function sendAppError(
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  err: unknown,
) {
  if (err instanceof AppError) {
    return reply.status(err.statusCode).send(errorBody(err.code, err.message));
  }
  throw err;
}

type HomeRow = {
  id: string;
  title: string;
  space_id: string;
  space_name: string;
  at: Date;
};

function toItems(rows: HomeRow[]): HomePageItem[] {
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    spaceId: row.space_id,
    spaceName: row.space_name,
    at: row.at.toISOString(),
  }));
}

/**
 * Pages I touched most recently: my version snapshots, pages I created, and pages
 * whose last update is mine. Only live pages in unarchived spaces I'm still in.
 */
function recentPagesSql(userId: string) {
  return Prisma.sql`
    WITH activity AS (
      -- updated_at: merged edit saves bump it (T-103)
      SELECT page_id, updated_at AS at FROM page_versions WHERE created_by_id = ${userId}::uuid
      UNION ALL
      SELECT id, created_at FROM pages WHERE created_by_id = ${userId}::uuid
      UNION ALL
      SELECT id, updated_at FROM pages WHERE updated_by_id = ${userId}::uuid
    )
    SELECT p.id, p.title, p.space_id, s.name AS space_name, max(a.at) AS at
    FROM activity a
    JOIN pages p ON p.id = a.page_id AND p.deleted_at IS NULL
    JOIN spaces s ON s.id = p.space_id AND s.archived_at IS NULL
    JOIN space_members m ON m.space_id = p.space_id AND m.user_id = ${userId}::uuid
    GROUP BY p.id, p.title, p.space_id, s.name
    ORDER BY at DESC
    LIMIT ${HOME_LIST_LIMIT}
  `;
}

/** Pages where I wrote a comment or reply, ordered by my latest comment there. */
function commentedPagesSql(userId: string) {
  return Prisma.sql`
    SELECT p.id, p.title, p.space_id, s.name AS space_name, max(c.created_at) AS at
    FROM comments c
    JOIN pages p ON p.id = c.page_id AND p.deleted_at IS NULL
    JOIN spaces s ON s.id = p.space_id AND s.archived_at IS NULL
    JOIN space_members m ON m.space_id = p.space_id AND m.user_id = ${userId}::uuid
    WHERE c.author_id = ${userId}::uuid
    GROUP BY p.id, p.title, p.space_id, s.name
    ORDER BY at DESC
    LIMIT ${HOME_LIST_LIMIT}
  `;
}

export const homeRoutes: FastifyPluginAsync = async (app) => {
  app.get("/home", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const [recent, commented] = await Promise.all([
        prisma.$queryRaw<HomeRow[]>(recentPagesSql(user.id)),
        prisma.$queryRaw<HomeRow[]>(commentedPagesSql(user.id)),
      ]);
      const feed: HomeFeed = {
        recentPages: toItems(recent),
        commentedPages: toItems(commented),
      };
      return feed;
    } catch (err) {
      return sendAppError(reply, err);
    }
  });
};
