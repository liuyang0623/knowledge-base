import { z } from "zod";
import { PAGE_STATUSES } from "../constants";

export const createPageSchema = z.object({
  title: z.string().min(1).max(200),
  parentId: z.string().uuid().nullable().optional(),
  status: z.enum(PAGE_STATUSES).optional(),
  contentJson: z.unknown().optional(),
});

export const updatePageSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  parentId: z.string().uuid().nullable().optional(),
  status: z.enum(PAGE_STATUSES).optional(),
  contentJson: z.unknown().optional(),
  sortOrder: z.number().int().optional(),
});

export type CreatePageInput = z.infer<typeof createPageSchema>;
export type UpdatePageInput = z.infer<typeof updatePageSchema>;

export const movePageSchema = z.object({
  parentId: z.string().uuid().nullable(),
  /** Insert position among the target parent's other active children; omit to append. */
  index: z.number().int().min(0).optional(),
});

export type MovePageInput = z.infer<typeof movePageSchema>;
