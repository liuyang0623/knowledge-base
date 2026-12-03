import type { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import { spaceSearchQuerySchema } from "@kb/shared";
import type { SearchHit } from "@kb/shared";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../lib/session.js";
import { AppError, errorBody } from "../lib/errors.js";
import { requireSpaceMember } from "../lib/space-auth.js";
import { escapeIlikePattern } from "../lib/tiptap-plain-text.js";
import { buildSearchSnippet } from "../lib/search-snippet.js";

const SEARCH_LIMIT = 50;

function sendAppError(
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  err: unknown,
) {
  if (err instanceof AppError) {
    return reply.status(err.statusCode).send(errorBody(err.code, err.message));
  }
  throw err;
}

type SearchRow = {
  id: string;
  title: string;
  parent_id: string | null;
  updated_at: Date;
  search_head: string;
};

/** Cap per-row text pulled for snippets; later matches degrade to snippet=null. */
const SNIPPET_SOURCE_CHARS = 20000;

export const searchRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { spaceId: string }; Querystring: { q?: string } }>(
    "/spaces/:spaceId/search",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        await requireSpaceMember(request.params.spaceId, user.id);

        const { q } = spaceSearchQuerySchema.parse(request.query);
        const trimmed = q.trim();
        if (!trimmed) {
          return { results: [] satisfies SearchHit[] };
        }

        const pattern = `%${escapeIlikePattern(trimmed)}%`;
        const rows = await prisma.$queryRaw<SearchRow[]>(Prisma.sql`
          SELECT id, title, parent_id, updated_at,
            left(search_text, ${SNIPPET_SOURCE_CHARS}::int) AS search_head
          FROM pages
          WHERE space_id = ${request.params.spaceId}::uuid
            AND deleted_at IS NULL
            AND search_text ILIKE ${pattern} ESCAPE '#'
          ORDER BY updated_at DESC
          LIMIT ${SEARCH_LIMIT}
        `);

        const results: SearchHit[] = rows.map((row) => ({
          id: row.id,
          title: row.title,
          parentId: row.parent_id,
          updatedAt: row.updated_at.toISOString(),
          snippet: buildSearchSnippet(row.search_head, trimmed),
        }));

        return { results };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );
};
