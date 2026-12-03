"use client";

import Link from "next/link";
import { Moon, PanelRight, Sun } from "lucide-react";

import type { SpaceRole } from "@kb/shared";

import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { SpaceSearchBox } from "@/components/layout/space-search-box";
import { UserMenu } from "@/components/layout/user-menu";
import { useOptionalWorkspace } from "@/components/layout/workspace-context";
import { useTheme } from "@/components/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { spaceRoleLabel } from "@/lib/space-role-label";

type TopBarProps = {
  rightOpen: boolean;
  onToggleRight: () => void;
  spaceName?: string;
  spaceRole?: SpaceRole | null;
};

export function TopBar({
  rightOpen,
  onToggleRight,
  spaceName,
  spaceRole,
}: TopBarProps) {
  const { theme, toggleTheme } = useTheme();
  const workspace = useOptionalWorkspace();

  // relative z-40: backdrop-filter makes the header its own stacking context, so the
  // search dropdown's z-50 only counts if the header itself sits above the editor
  // toolbar (sticky z-20) and the glass right rail. Dialogs/sheets (fixed z-50) stay on top.
  return (
    <header className="kb-glass-bar relative z-40 flex h-[52px] shrink-0 items-center gap-3 border-b border-border/80 px-4">
      <div className="flex min-w-0 items-center gap-2">
        <Link
          href="/"
          aria-label="返回首页"
          className="shrink-0 rounded-lg text-[15px] font-semibold tracking-tight text-foreground hover:opacity-80"
        >
          Knowledge
        </Link>
        <span className="text-muted-foreground">/</span>
        <Link
          href="/spaces"
          className="inline-flex h-8 shrink-0 items-center rounded-lg px-2 text-[13px] font-medium hover:bg-muted"
        >
          空间
        </Link>
        {spaceName ? (
          <>
            <span className="text-muted-foreground">/</span>
            <span className="truncate text-[13px] font-medium text-foreground">
              {spaceName}
            </span>
            {spaceRoleLabel(spaceRole) ? (
              <Badge variant="secondary" className="shrink-0 text-[11px]">
                {spaceRoleLabel(spaceRole)}
              </Badge>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="mx-auto flex w-full max-w-sm items-center">
        <SpaceSearchBox
          spaceId={workspace?.spaceId ?? null}
          enabled={Boolean(workspace)}
          onSelectPage={(pageId) => workspace?.selectPage(pageId)}
          placeholder={workspace ? "搜索本空间" : "搜索（进入空间后可用）"}
        />
      </div>

      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-lg"
          aria-label={theme === "dark" ? "切换浅色模式" : "切换深色模式"}
          onClick={toggleTheme}
          title={theme === "dark" ? "浅色" : "深色"}
        >
          {theme === "dark" ? (
            <Sun className="size-4" />
          ) : (
            <Moon className="size-4" />
          )}
        </Button>
        <Button
          variant={rightOpen ? "secondary" : "ghost"}
          size="icon-sm"
          className="rounded-lg"
          aria-label={rightOpen ? "收起侧栏（阅读模式）" : "展开侧栏"}
          aria-pressed={rightOpen}
          onClick={onToggleRight}
          title={rightOpen ? "收起右侧栏" : "展开右侧栏"}
        >
          <PanelRight className="size-4" />
        </Button>
        <NotificationsMenu />
        <UserMenu className="ml-1" />
      </div>
    </header>
  );
}
