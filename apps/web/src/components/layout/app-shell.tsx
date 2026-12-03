"use client";

import { useState } from "react";

import { EditorPane } from "@/components/layout/editor-pane";
import { PageTree } from "@/components/layout/page-tree";
import { RightRail } from "@/components/layout/right-rail";
import { TopBar } from "@/components/layout/top-bar";
import { useOptionalWorkspace } from "@/components/layout/workspace-context";

/**
 * A = default: right rail expanded (协作面板打开)
 * C = reading: right rail collapsed to icon strip
 *
 * Requires WorkspaceProvider (`/spaces/[id]`).
 */
export function AppShell() {
  const workspace = useOptionalWorkspace();
  const [rightOpen, setRightOpen] = useState(true);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <TopBar
        rightOpen={rightOpen}
        onToggleRight={() => setRightOpen((v) => !v)}
        spaceName={workspace?.spaceName}
        spaceRole={workspace?.role}
      />
      <div className="flex min-h-0 flex-1">
        <PageTree />
        <EditorPane reading={!rightOpen} />
        <RightRail open={rightOpen} onOpenChange={setRightOpen} />
      </div>
    </div>
  );
}
