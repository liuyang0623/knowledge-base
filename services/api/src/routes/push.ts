import type { FastifyInstance, FastifyRequest } from "fastify";
import type { PushDevice } from "@prisma/client";
import { registerPushDeviceSchema, type PublicPushDevice, type PushConfig } from "@kb/shared";
import { AppError } from "../lib/errors.js";
import { config } from "../lib/config.js";
import { prisma } from "../lib/prisma.js";
import { requireSession, requireUser } from "../lib/session.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Endpoint and keys can push to the browser: never leave the server (T-110). */
function toPublicPushDevice(row: PushDevice, currentSessionId: string): PublicPushDevice {
  return {
    currentSession: row.sessionId === currentSessionId,
    id: row.id,
    platform: row.platform,
    provider: row.provider,
    userAgent: row.userAgent,
    createdAt: row.createdAt.toISOString(),
    lastSeenAt: row.lastSeenAt.toISOString(),
    disabled: row.disabledAt !== null,
  };
}

function userAgentOf(request: FastifyRequest): string | null {
  const ua = request.headers["user-agent"];
  return typeof ua === "string" && ua ? ua.slice(0, 200) : null;
}

/** T-110: Web Push config and per-browser device registration. */
export async function pushRoutes(app: FastifyInstance) {
  app.get("/push/config", async (request) => {
    await requireUser(request);
    const vapid = config.vapid;
    const body: PushConfig = {
      webPush: vapid.configured ? { vapidPublicKey: vapid.publicKey } : null,
    };
    return body;
  });

  app.post("/push/devices", async (request, reply) => {
    const { user, session } = await requireSession(request);
    const body = registerPushDeviceSchema.parse(request.body ?? {});

    // Same subscription again (incl. another account in the same browser): re-bind it
    // to the current user and session instead of creating a duplicate.
    const device = await prisma.pushDevice.upsert({
      where: { provider_token: { provider: body.provider, token: body.token } },
      create: {
        userId: user.id,
        sessionId: session.id,
        platform: body.platform,
        provider: body.provider,
        token: body.token,
        keys: body.keys,
        userAgent: userAgentOf(request),
      },
      update: {
        userId: user.id,
        sessionId: session.id,
        platform: body.platform,
        keys: body.keys,
        userAgent: userAgentOf(request),
        lastSeenAt: new Date(),
        disabledAt: null,
      },
    });
    return reply.status(201).send({ device: toPublicPushDevice(device, session.id) });
  });

  app.get("/push/devices", async (request) => {
    const { user, session } = await requireSession(request);
    const rows = await prisma.pushDevice.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    return { devices: rows.map((row) => toPublicPushDevice(row, session.id)) };
  });

  app.delete<{ Params: { id: string } }>("/push/devices/:id", async (request, reply) => {
    const user = await requireUser(request);
    if (!UUID_RE.test(request.params.id)) {
      throw new AppError("NOT_FOUND", "Device not found", 404);
    }
    const { count } = await prisma.pushDevice.deleteMany({
      where: { id: request.params.id, userId: user.id },
    });
    if (count === 0) {
      throw new AppError("NOT_FOUND", "Device not found", 404);
    }
    return reply.status(204).send();
  });
}
