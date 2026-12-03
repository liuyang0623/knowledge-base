"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@kb/api-client";
import type { CommentMentionSummary, CommentThread, SpaceMemberListItem } from "@kb/shared";

import { CheckCircle2, RotateCcw } from "lucide-react";

import { useOptionalWorkspace } from "@/components/layout/workspace-context";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/message-toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useKeyedResource } from "@/hooks/use-keyed-resource";
import { api } from "@/lib/api";
import { formatRelativeTime } from "@/lib/relative-time";
import { cn } from "@/lib/utils";

type CommentsPanelProps = {
  active?: boolean;
  className?: string;
};

type MentionCandidate = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
};

function membersToCandidates(
  members: SpaceMemberListItem[],
  excludeUserId?: string | null,
): MentionCandidate[] {
  return members
    .filter((m) => m.userId !== excludeUserId)
    .map((m) => ({
      id: m.userId,
      displayName: m.user.displayName,
      avatarUrl: m.user.avatarUrl,
    }));
}

function MentionChips({ mentions }: { mentions: CommentMentionSummary[] }) {
  if (!mentions.length) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {mentions.map((m) => (
        <span
          key={m.id}
          className="inline-flex items-center rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary"
        >
          @{m.displayName}
        </span>
      ))}
    </div>
  );
}

type ComposerProps = {
  value: string;
  onChange: (value: string) => void;
  mentionedIds: string[];
  onMentionedIdsChange: (ids: string[]) => void;
  candidates: MentionCandidate[];
  placeholder: string;
  rows?: number;
  disabled?: boolean;
};

function CommentComposer({
  value,
  onChange,
  mentionedIds,
  onMentionedIdsChange,
  candidates,
  placeholder,
  rows = 3,
  disabled,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(0);

  const filtered = useMemo(() => {
    if (query === null) return [];
    const q = query.toLowerCase();
    return candidates.filter((c) => !q || c.displayName.toLowerCase().includes(q)).slice(0, 8);
  }, [candidates, query]);

  function detectAtTrigger(text: string, caret: number) {
    const before = text.slice(0, caret);
    const match = before.match(/(^|[\s([{（【])@([^\s@]*)$/);
    if (!match) {
      setQuery(null);
      return;
    }
    setQuery(match[2] ?? "");
    setHighlight(0);
  }

  function insertMention(member: MentionCandidate) {
    const el = textareaRef.current;
    const caret = el?.selectionStart ?? value.length;
    const before = value.slice(0, caret);
    const after = value.slice(caret);
    const match = before.match(/(^|[\s([{（【])@([^\s@]*)$/);
    if (!match || match.index === undefined) return;
    const atStart = match.index + match[1]!.length;
    const next = `${value.slice(0, atStart)}@${member.displayName} ${after}`;
    onChange(next);
    if (!mentionedIds.includes(member.id)) {
      onMentionedIdsChange([...mentionedIds, member.id]);
    }
    setQuery(null);
    requestAnimationFrame(() => {
      const pos = atStart + member.displayName.length + 2;
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  }

  function removeMention(id: string) {
    onMentionedIdsChange(mentionedIds.filter((x) => x !== id));
  }

  const selectedMentions = candidates.filter((c) => mentionedIds.includes(c.id));

  return (
    <div className="relative space-y-2">
      <textarea
        ref={textareaRef}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.value);
          detectAtTrigger(e.target.value, e.target.selectionStart);
        }}
        onKeyDown={(e) => {
          if (query === null || filtered.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlight((h) => (h + 1) % filtered.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlight((h) => (h + filtered.length - 1) % filtered.length);
          } else if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            const pick = filtered[highlight];
            if (pick) insertMention(pick);
          } else if (e.key === "Escape") {
            setQuery(null);
          }
        }}
        onClick={(e) => {
          const t = e.currentTarget;
          detectAtTrigger(t.value, t.selectionStart);
        }}
        rows={rows}
        placeholder={placeholder}
        className="w-full resize-none rounded-lg border border-border/80 bg-background px-2.5 py-2 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />

      {query !== null ? (
        <div className="absolute bottom-full left-0 z-20 mb-1 max-h-48 w-full overflow-y-auto rounded-lg border border-border bg-popover py-1 shadow-md">
          {filtered.length === 0 ? (
            <div className="px-2.5 py-1.5 text-xs text-muted-foreground">无匹配成员</div>
          ) : (
            filtered.map((m, i) => (
              <button
                key={m.id}
                type="button"
                className={cn(
                  "flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-sm",
                  i === highlight ? "bg-muted" : "hover:bg-muted/70",
                )}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertMention(m);
                }}
              >
                <UserAvatar name={m.displayName} avatarUrl={m.avatarUrl} size="xs" />@
                {m.displayName}
              </button>
            ))
          )}
        </div>
      ) : null}

      {selectedMentions.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {selectedMentions.map((m) => (
            <button
              key={m.id}
              type="button"
              className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary"
              onClick={() => removeMention(m.id)}
              title="移除提及"
            >
              @{m.displayName}
              <span aria-hidden>×</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function CommentsPanel({ active = true, className }: CommentsPanelProps) {
  const workspace = useOptionalWorkspace();
  const pageId = workspace?.activePageId ?? null;
  const threadsKey = active && pageId ? pageId : null;
  const {
    data: threadData,
    loading,
    mutate: mutateThreads,
  } = useKeyedResource<CommentThread[]>(
    threadsKey,
    async (id) => (await api.listPageComments(id)).comments,
    {
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message || "加载评论失败" : "加载评论失败"),
    },
  );
  const threads = threadData ?? [];
  const [rootBody, setRootBody] = useState("");
  const [rootMentions, setRootMentions] = useState<string[]>([]);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  // Close the reply box when switching page or hiding the panel (adjust state during render).
  const [replyScope, setReplyScope] = useState(threadsKey);
  if (replyScope !== threadsKey) {
    setReplyScope(threadsKey);
    setReplyingTo(null);
  }
  const [replyBody, setReplyBody] = useState("");
  const [replyMentions, setReplyMentions] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [meId, setMeId] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const canEdit = workspace?.canEdit ?? false;

  const resolvedCount = threads.filter((t) => t.resolvedAt).length;
  const visibleThreads = showResolved ? threads : threads.filter((t) => !t.resolvedAt);

  /** Mirrors the server rule: thread author (any role) or editor/admin. UI only. */
  function canResolve(thread: CommentThread) {
    return canEdit || (meId !== null && thread.author.id === meId);
  }

  const candidates = useMemo(
    () => membersToCandidates(workspace?.members ?? [], meId),
    [workspace?.members, meId],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await api.me();
        if (!cancelled) setMeId(res.user.id);
      } catch {
        if (!cancelled) setMeId(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Refresh after a write; replaces the list for the current page without a loading flash. */
  async function reload(targetPageId: string) {
    const res = await api.listPageComments(targetPageId);
    mutateThreads(res.comments);
  }

  async function submitRoot() {
    if (!pageId || !rootBody.trim() || submitting) return;
    setSubmitting(true);
    try {
      await api.createPageComment(pageId, {
        body: rootBody,
        mentionedUserIds: rootMentions.length ? rootMentions : undefined,
      });
      setRootBody("");
      setRootMentions([]);
      await reload(pageId);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message || "发表失败" : "发表失败");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitReply(parentId: string) {
    if (!pageId || !replyBody.trim() || submitting) return;
    setSubmitting(true);
    try {
      await api.createPageComment(pageId, {
        body: replyBody,
        parentId,
        mentionedUserIds: replyMentions.length ? replyMentions : undefined,
      });
      setReplyBody("");
      setReplyMentions([]);
      setReplyingTo(null);
      await reload(pageId);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message || "回复失败" : "回复失败");
    } finally {
      setSubmitting(false);
    }
  }

  async function setResolved(thread: CommentThread, resolved: boolean) {
    if (!pageId || resolvingId) return;
    setResolvingId(thread.id);
    try {
      if (resolved) await api.resolveCommentThread(thread.id);
      else await api.reopenCommentThread(thread.id);
      await reload(pageId);
    } catch (err) {
      const fallback = resolved ? "标记已解决失败" : "重新打开失败";
      toast.error(err instanceof ApiError ? err.message || fallback : fallback);
    } finally {
      setResolvingId(null);
    }
  }

  if (!workspace) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        登录工作区后可查看与发表整页评论。
      </p>
    );
  }

  if (!pageId) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>选择一个页面以查看评论。</p>
    );
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col gap-3", className)}>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        {loading ? (
          <p className="text-sm text-muted-foreground">加载中…</p>
        ) : threads.length === 0 ? (
          <p className="text-sm text-muted-foreground">暂无评论。写一条开始讨论吧。</p>
        ) : (
          <>
            {resolvedCount > 0 ? (
              <div className="flex items-center justify-between rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="size-3.5" />
                  已解决 {resolvedCount} 条
                </span>
                <button
                  type="button"
                  className="font-medium text-primary hover:underline"
                  aria-pressed={showResolved}
                  onClick={() => setShowResolved((v) => !v)}
                >
                  {showResolved ? "隐藏" : "显示"}
                </button>
              </div>
            ) : null}
            {visibleThreads.length === 0 ? (
              <p className="text-sm text-muted-foreground">没有未解决的评论。</p>
            ) : null}
            {visibleThreads.map((thread) => (
              <div
                key={thread.id}
                className={cn(
                  "rounded-xl border border-border/80 bg-card/80 p-3",
                  thread.resolvedAt && "border-dashed bg-muted/30 opacity-75",
                )}
              >
                {thread.resolvedAt ? (
                  <div className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                    <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                    已解决
                    {thread.resolvedBy ? ` · ${thread.resolvedBy.displayName}` : ""}
                    {` · ${formatRelativeTime(thread.resolvedAt)}`}
                  </div>
                ) : null}
                <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <UserAvatar
                    name={thread.author.displayName}
                    avatarUrl={thread.author.avatarUrl}
                    size="xs"
                  />
                  <span className="font-medium text-foreground">{thread.author.displayName}</span>
                  <span>{new Date(thread.createdAt).toLocaleString()}</span>
                  {canResolve(thread) ? (
                    <Button
                      variant="ghost"
                      size="xs"
                      className="ml-auto h-6 gap-1 px-1.5 text-[12px]"
                      disabled={resolvingId === thread.id}
                      onClick={() => void setResolved(thread, !thread.resolvedAt)}
                    >
                      {thread.resolvedAt ? (
                        <>
                          <RotateCcw className="size-3.5" />
                          重新打开
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="size-3.5" />
                          解决
                        </>
                      )}
                    </Button>
                  ) : null}
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{thread.body}</p>
                <MentionChips mentions={thread.mentions ?? []} />
                <div className="mt-2">
                  <Button
                    variant="ghost"
                    size="xs"
                    className="h-7 px-2 text-[12px]"
                    onClick={() => {
                      setReplyingTo(replyingTo === thread.id ? null : thread.id);
                      setReplyBody("");
                      setReplyMentions([]);
                    }}
                  >
                    回复
                  </Button>
                </div>

                {thread.replies.length > 0 ? (
                  <ul className="mt-2 space-y-2 border-l border-border/80 pl-3">
                    {thread.replies.map((reply) => (
                      <li key={reply.id}>
                        <div className="mb-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                          <UserAvatar
                            name={reply.author.displayName}
                            avatarUrl={reply.author.avatarUrl}
                            size="xs"
                          />
                          <span className="font-medium text-foreground">
                            {reply.author.displayName}
                          </span>
                          <span>{new Date(reply.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">{reply.body}</p>
                        <MentionChips mentions={reply.mentions ?? []} />
                      </li>
                    ))}
                  </ul>
                ) : null}

                {replyingTo === thread.id ? (
                  <div className="mt-2 space-y-2">
                    <CommentComposer
                      value={replyBody}
                      onChange={setReplyBody}
                      mentionedIds={replyMentions}
                      onMentionedIdsChange={setReplyMentions}
                      candidates={candidates}
                      placeholder="写下回复… 输入 @ 提及成员"
                      rows={2}
                      disabled={submitting}
                    />
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => {
                          setReplyingTo(null);
                          setReplyBody("");
                          setReplyMentions([]);
                        }}
                      >
                        取消
                      </Button>
                      <Button
                        size="xs"
                        disabled={submitting || !replyBody.trim()}
                        onClick={() => void submitReply(thread.id)}
                      >
                        发送
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </>
        )}
      </div>

      <div className="shrink-0 space-y-2 border-t border-border/80 pt-3">
        <CommentComposer
          value={rootBody}
          onChange={setRootBody}
          mentionedIds={rootMentions}
          onMentionedIdsChange={setRootMentions}
          candidates={candidates}
          placeholder="发表整页评论… 输入 @ 提及成员"
          disabled={submitting}
        />
        <div className="flex justify-end">
          <Button
            size="sm"
            disabled={submitting || !rootBody.trim()}
            onClick={() => void submitRoot()}
          >
            发表
          </Button>
        </div>
      </div>
    </div>
  );
}
