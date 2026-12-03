import { z } from "zod";

export const createCommentSchema = z.object({
  body: z
    .string()
    .transform((s) => s.trim())
    .pipe(z.string().min(1).max(5000)),
  parentId: z.string().uuid().nullable().optional(),
  /** Structured @ targets; server filters to space members (skips self / non-members). */
  mentionedUserIds: z.array(z.string().uuid()).max(50).optional(),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
