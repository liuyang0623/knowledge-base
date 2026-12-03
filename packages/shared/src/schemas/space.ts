import { z } from "zod";
import { SPACE_ROLES } from "../constants";

export const createSpaceSchema = z.object({
  name: z.string().min(1).max(80),
  slug: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug must be lowercase kebab-case"),
  description: z.string().max(500).optional(),
});

export const updateSpaceSchema = createSpaceSchema.partial();

export const spaceMemberSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(SPACE_ROLES),
});

export const addSpaceMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(SPACE_ROLES),
});

export const updateSpaceMemberRoleSchema = z.object({
  role: z.enum(SPACE_ROLES),
});

export type CreateSpaceInput = z.infer<typeof createSpaceSchema>;
export type UpdateSpaceInput = z.infer<typeof updateSpaceSchema>;
export type AddSpaceMemberInput = z.infer<typeof addSpaceMemberSchema>;
export type UpdateSpaceMemberRoleInput = z.infer<typeof updateSpaceMemberRoleSchema>;
