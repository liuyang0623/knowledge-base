import type { FastifyPluginAsync } from "fastify";
import { listNotificationsQuerySchema, updateNotificationPreferencesSchema } from "@kb/shared";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../lib/session.js";
import { AppError, errorBody } from "../lib/errors.js";
import {
  toPublicNotification,
  toPublicNotificationPreferences,
} from "../lib/notifications.js";

function sendAppError(
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  err: unknown,
) {
  if (err instanceof AppError) {
    return reply.status(err.statusCode).send(errorBody(err.code, err.message));
  }
  throw err;
}

export const notificationsRoutes: FastifyPluginAsync = async (app) => {
  app.get("/notifications/unread-count", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const count = await prisma.notification.count({
        where: { userId: user.id, readAt: null },
      });
      return { count };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.post("/notifications/read-all", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const result = await prisma.notification.updateMany({
        where: { userId: user.id, readAt: null },
        data: { readAt: new Date() },
      });
      return { updated: result.count };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.get("/notifications/preferences", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const row = await prisma.notificationPreference.findUnique({
        where: { userId: user.id },
      });
      return { preferences: toPublicNotificationPreferences(row) };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.patch("/notifications/preferences", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const body = updateNotificationPreferencesSchema.parse(request.body ?? {});

      if (body.inApp === false) {
        throw new AppError(
          "IN_APP_REQUIRED",
          "In-app notifications cannot be disabled",
          400,
        );
      }

      if (body.email === undefined && body.inApp === undefined && body.webPush === undefined) {
        throw new AppError(
          "VALIDATION_ERROR",
          "No preference fields to update",
          400,
        );
      }

      const existing = await prisma.notificationPreference.findUnique({
        where: { userId: user.id },
      });

      const row = existing
        ? await prisma.notificationPreference.update({
            where: { userId: user.id },
            data: {
              inApp: true,
              ...(body.email !== undefined ? { email: body.email } : {}),
              ...(body.webPush !== undefined ? { webPush: body.webPush } : {}),
            },
          })
        : await prisma.notificationPreference.create({
            data: {
              userId: user.id,
              inApp: true,
              email: body.email ?? true,
              webPush: body.webPush ?? false,
              appPush: false,
            },
          });

      return { preferences: toPublicNotificationPreferences(row) };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.get("/notifications", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const query = listNotificationsQuerySchema.parse(request.query);
      const limit = query.limit;

      let cursorFilter:
        | {
            OR: Array<
              | { createdAt: { lt: Date } }
              | { AND: [{ createdAt: Date }, { id: { lt: string } }] }
            >;
          }
        | undefined;

      if (query.cursor) {
        const pivot = await prisma.notification.findFirst({
          where: { id: query.cursor, userId: user.id },
        });
        if (!pivot) {
          throw new AppError("VALIDATION_ERROR", "Invalid cursor", 400);
        }
        cursorFilter = {
          OR: [
            { createdAt: { lt: pivot.createdAt } },
            {
              AND: [{ createdAt: pivot.createdAt }, { id: { lt: pivot.id } }],
            },
          ],
        };
      }

      const rows = await prisma.notification.findMany({
        where: {
          userId: user.id,
          ...cursorFilter,
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
      });

      const hasMore = rows.length > limit;
      const page = hasMore ? rows.slice(0, limit) : rows;
      const nextCursor = hasMore ? page[page.length - 1]?.id : undefined;

      return {
        notifications: page.map(toPublicNotification),
        ...(nextCursor ? { nextCursor } : {}),
      };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.post<{ Params: { id: string } }>(
    "/notifications/:id/read",
    async (request, reply) => {
      try {
        const user = await requireUser(request);
        const existing = await prisma.notification.findFirst({
          where: { id: request.params.id, userId: user.id },
        });
        if (!existing) {
          throw new AppError("NOT_FOUND", "Notification not found", 404);
        }

        const notification =
          existing.readAt !== null
            ? existing
            : await prisma.notification.update({
                where: { id: existing.id },
                data: { readAt: new Date() },
              });

        return { notification: toPublicNotification(notification) };
      } catch (err) {
        return sendAppError(reply, err);
      }
    },
  );
};
