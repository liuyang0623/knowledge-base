import type { Space, SpaceRole } from "@prisma/client";
import type { PublicSpace, SpaceListItem } from "@kb/shared";

export function toPublicSpace(space: Space): PublicSpace {
  return {
    id: space.id,
    name: space.name,
    slug: space.slug,
    description: space.description,
    archivedAt: space.archivedAt?.toISOString() ?? null,
    createdAt: space.createdAt.toISOString(),
    updatedAt: space.updatedAt.toISOString(),
  };
}

export function toSpaceListItem(space: Space, role: SpaceRole): SpaceListItem {
  return {
    ...toPublicSpace(space),
    role,
  };
}
