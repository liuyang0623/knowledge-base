"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { MobileShell } from "@/components/layout/mobile-shell";
import { WorkspaceProvider } from "@/components/layout/workspace-context";

/**
 * Live space workspace (T-23). Desktop three-pane + mobile list→detail.
 * Deep link: `/spaces/[id]?page=<pageId>`
 *
 * `useParams` / `useSearchParams` must sit inside Suspense so Cache Components
 * can prerender a static shell (Next.js blocking-prerender-client-hook).
 */
export default function SpaceWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center text-sm text-muted-foreground">
          加载中…
        </div>
      }
    >
      <SpaceWorkspaceInner />
    </Suspense>
  );
}

function SpaceWorkspaceInner() {
  const params = useParams<{ id: string }>();
  const spaceId = params.id;

  return (
    <WorkspaceProvider spaceId={spaceId}>
      <div className="hidden h-dvh md:block">
        <AppShell />
      </div>
      <div className="h-dvh md:hidden">
        <MobileShell />
      </div>
    </WorkspaceProvider>
  );
}
