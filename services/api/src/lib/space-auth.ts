import type { SpaceMember, SpaceRole } from "@prisma/client";
import { prisma } from "./prisma.js";
import { AppError } from "./errors.js";

export async function getMembership(
  spaceId: string,
  userId: string,
): Promise<SpaceMember | null> {
  return prisma.spaceMember.findUnique({
    where: { spaceId_userId: { spaceId, userId } },
  });
}

/** Non-members get 404 so space existence is not leaked. */
export async function requireSpaceMember(
  spaceId: string,
  userId: string,
): Promise<SpaceMember> {
  const membership = await getMembership(spaceId, userId);
  if (!membership) {
    throw new AppError("NOT_FOUND", "Space not found", 404);
  }
  return membership;
}

export async function requireSpaceAdmin(
  spaceId: string,
  userId: string,
): Promise<SpaceMember> {
  const membership = await requireSpaceMember(spaceId, userId);
  if (membership.role !== "admin") {
    throw new AppError("FORBIDDEN", "Admin role required", 403);
  }
  return membership;
}

/** admin or editor may write pages / content. */
export async function requireSpaceEditor(
  spaceId: string,
  userId: string,
): Promise<SpaceMember> {
  const membership = await requireSpaceMember(spaceId, userId);
  if (membership.role !== "admin" && membership.role !== "editor") {
    throw new AppError("FORBIDDEN", "Editor or admin role required", 403);
  }
  return membership;
}

export function isSpaceAdmin(role: SpaceRole): boolean {
  return role === "admin";
}

export function isSpaceEditor(role: SpaceRole): boolean {
  return role === "admin" || role === "editor";
}

export async function countAdmins(spaceId: string): Promise<number> {
  return prisma.spaceMember.count({
    where: { spaceId, role: "admin" },
  });
}

/** Throws 409 LAST_ADMIN if removing/demoting would leave zero admins. */
export async function assertNotLastAdmin(
  spaceId: string,
  membership: SpaceMember,
  nextRole?: SpaceRole,
): Promise<void> {
  if (membership.role !== "admin") return;
  if (nextRole === "admin") return;

  const admins = await countAdmins(spaceId);
  if (admins <= 1) {
    throw new AppError(
      "LAST_ADMIN",
      "Cannot remove or demote the last admin of this space",
      409,
    );
  }
}
