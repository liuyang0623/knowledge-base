import type { Comment, User } from "@prisma/client";
import type { PublicComment } from "@kb/shared";
import { publicAvatarUrl } from "./public-user.js";

type MentionUser = Pick<User, "id" | "displayName">;

type CommentWithAuthorAndMentions = Comment & {
  author: Pick<User, "id" | "displayName" | "email" | "avatarKey" | "avatarUrl">;
  mentions?: { user: MentionUser }[];
  resolvedBy?: Pick<User, "id" | "displayName"> | null;
};

export function toPublicComment(row: CommentWithAuthorAndMentions): PublicComment {
  // Resolution lives on root comments only (T-94).
  const isRoot = row.parentId === null;
  return {
    id: row.id,
    pageId: row.pageId,
    parentId: row.parentId,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    author: {
      id: row.author.id,
      displayName: row.author.displayName,
      email: row.author.email,
      avatarUrl: publicAvatarUrl(row.author),
    },
    mentions: (row.mentions ?? []).map((m) => ({
      id: m.user.id,
      displayName: m.user.displayName,
    })),
    resolvedAt: isRoot && row.resolvedAt ? row.resolvedAt.toISOString() : null,
    resolvedBy:
      isRoot && row.resolvedAt && row.resolvedBy
        ? { id: row.resolvedBy.id, displayName: row.resolvedBy.displayName }
        : null,
  };
}
