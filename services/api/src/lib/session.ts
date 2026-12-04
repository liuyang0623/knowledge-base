import type { FastifyReply, FastifyRequest } from "fastify";
import type { Session, User } from "@prisma/client";
import { prisma } from "./prisma.js";
import { config } from "./config.js";
import { randomToken, sha256 } from "./crypto.js";
import { AppError } from "./errors.js";

const SESSION_MS = () => config.sessionTtlDays * 24 * 60 * 60 * 1000;

export async function createSession(userId: string): Promise<string> {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_MS());
  await prisma.session.create({
    data: {
      userId,
      tokenHash: sha256(token),
      expiresAt,
    },
  });
  return token;
}

export function setSessionCookie(reply: FastifyReply, token: string) {
  const maxAge = Math.floor(SESSION_MS() / 1000);
  reply.setCookie(config.sessionCookieName, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: config.cookieSecure,
    domain: config.cookieDomain,
    maxAge,
  });
}

export function clearSessionCookie(reply: FastifyReply) {
  reply.clearCookie(config.sessionCookieName, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: config.cookieSecure,
    domain: config.cookieDomain,
  });
}

export async function destroySessionByToken(token: string | undefined) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
}

export async function resolveUserFromRequest(
  request: FastifyRequest,
): Promise<User | null> {
  const token = request.cookies[config.sessionCookieName];
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  return session.user;
}

/**
 * Like `requireUser`, but also returns the session row (push devices bind to it, T-110).
 * Expired sessions are deleted and rejected, same as `resolveUserFromRequest`.
 */
export async function requireSession(
  request: FastifyRequest,
): Promise<{ user: User; session: Session }> {
  const token = request.cookies[config.sessionCookieName];
  const session = token
    ? await prisma.session.findUnique({
        where: { tokenHash: sha256(token) },
        include: { user: true },
      })
    : null;
  if (!session) {
    throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  }
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  }
  const { user, ...row } = session;
  return { user, session: row };
}

export async function requireUser(request: FastifyRequest): Promise<User> {
  const user = await resolveUserFromRequest(request);
  if (!user) {
    throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  }
  return user;
}
