import type { Comment, User } from "@prisma/client";
import type { PublicComment } from "@kb/shared";

type MentionUser = Pick<User, "id" | "displayName">;

type CommentWithAuthorAndMentions = Comment & {
  author: Pick<User, "id" | "displayName" | "email">;
  mentions?: { user: MentionUser }[];
};

export function toPublicComment(row: CommentWithAuthorAndMentions): PublicComment {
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
    },
    mentions: (row.mentions ?? []).map((m) => ({
      id: m.user.id,
      displayName: m.user.displayName,
    })),
  };
}
