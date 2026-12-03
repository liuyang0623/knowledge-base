"use client";

import { useState } from "react";
import { GitBranch, History, MessageSquare, PanelRightClose } from "lucide-react";

import { BacklinksPanel } from "@/components/layout/backlinks-panel";
import { CommentsPanel } from "@/components/layout/comments-panel";
import { VersionsPanel } from "@/components/layout/versions-panel";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type RightRailProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type PanelKey = "comments" | "backlinks" | "versions";

export function RightRail({ open, onOpenChange }: RightRailProps) {
  const [tab, setTab] = useState<PanelKey>("comments");

  const openPanel = (key: PanelKey) => {
    setTab(key);
    onOpenChange(true);
  };

  if (!open) {
    return (
      <aside className="kb-glass flex w-11 shrink-0 flex-col items-center gap-1 border-l border-border/80 py-2">
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-lg"
          aria-label="打开评论"
          onClick={() => openPanel("comments")}
        >
          <MessageSquare className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-lg"
          aria-label="打开反向链接"
          onClick={() => openPanel("backlinks")}
        >
          <GitBranch className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-lg"
          aria-label="打开版本"
          onClick={() => openPanel("versions")}
        >
          <History className="size-4" />
        </Button>
      </aside>
    );
  }

  return (
    <aside
      className={cn(
        "kb-glass flex w-[300px] shrink-0 flex-col border-l border-border/80",
      )}
    >
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as PanelKey)}
        className="flex h-full flex-col gap-0"
      >
        <div className="flex items-center gap-1 border-b border-border/80 px-2 py-2">
          <TabsList className="kb-segmented grid h-8 flex-1 grid-cols-3">
            <TabsTrigger value="comments" className="gap-1">
              <MessageSquare className="size-3.5" />
              评论
            </TabsTrigger>
            <TabsTrigger value="backlinks" className="gap-1">
              <GitBranch className="size-3.5" />
              链接
            </TabsTrigger>
            <TabsTrigger value="versions" className="gap-1">
              <History className="size-3.5" />
              版本
            </TabsTrigger>
          </TabsList>
          <Button
            variant="ghost"
            size="icon-sm"
            className="rounded-lg"
            aria-label="收起侧栏"
            onClick={() => onOpenChange(false)}
          >
            <PanelRightClose className="size-4" />
          </Button>
        </div>

        <TabsContent value="comments" className="mt-0 flex-1 overflow-hidden">
          <div className="flex h-full flex-col overflow-hidden px-3 py-3">
            <CommentsPanel
              active={tab === "comments"}
              className="min-h-0 flex-1"
            />
          </div>
        </TabsContent>

        <TabsContent value="backlinks" className="mt-0 flex-1 overflow-hidden">
          <ScrollArea className="h-full px-3 py-3">
            <BacklinksPanel active={tab === "backlinks"} />
          </ScrollArea>
        </TabsContent>

        <TabsContent value="versions" className="mt-0 flex-1 overflow-hidden">
          <ScrollArea className="h-full px-3 py-3">
            <VersionsPanel active={tab === "versions"} />
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </aside>
  );
}
