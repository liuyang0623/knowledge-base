import type { User } from "@prisma/client";
import { API_PREFIX, type PublicUser } from "@kb/shared";

/** `users/{userId}/avatar/{uuid}.{ext}` — the uuid doubles as a cache-busting version. */
const AVATAR_KEY_RE =
  /^users\/([0-9a-f-]{36})\/avatar\/([0-9a-f-]{36})\.(jpg|png|webp)$/;

export function parseAvatarKey(
  key: string,
): { userId: string; version: string; ext: string } | null {
  const m = AVATAR_KEY_RE.exec(key);
  if (!m) return null;
  return { userId: m[1]!, version: m[2]!, ext: m[3]! };
}

/**
 * Custom avatar → same-origin proxy URL (changes whenever the avatar changes);
 * else external avatar (GitHub); else null. T-12.
 */
export function publicAvatarUrl(
  user: Pick<User, "id" | "avatarKey" | "avatarUrl">,
): string | null {
  if (user.avatarKey) {
    const parsed = parseAvatarKey(user.avatarKey);
    const version = parsed?.version ?? "1";
    return `${API_PREFIX}/users/${user.id}/avatar?v=${version}`;
  }
  return user.avatarUrl;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: publicAvatarUrl(user),
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}
