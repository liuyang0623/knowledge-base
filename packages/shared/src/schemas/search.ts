import { z } from "zod";

export const spaceSearchQuerySchema = z.object({
  q: z.string().optional().default(""),
});

export type SpaceSearchQuery = z.infer<typeof spaceSearchQuerySchema>;
