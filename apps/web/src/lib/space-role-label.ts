import type { SpaceRole } from "@kb/shared";

const LABELS: Record<SpaceRole, string> = {
  admin: "管理员",
  editor: "编辑者",
  viewer: "查看者",
};

export function spaceRoleLabel(role: SpaceRole | null | undefined): string | null {
  if (!role) return null;
  return LABELS[role] ?? role;
}
