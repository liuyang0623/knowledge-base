"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ApiError } from "@kb/api-client";
import type { SpaceListItem } from "@kb/shared";
import { api } from "@/lib/api";
import { UserMenu } from "@/components/layout/user-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/message-toast";
import { useKeyedResource } from "@/hooks/use-keyed-resource";

function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function handleLoadError(err: unknown) {
  if (err instanceof ApiError && err.status === 401) {
    // Hard nav: Capacitor WebView 上 client replace 偶发不生效
    window.location.replace("/login?next=/spaces");
    return;
  }
  toast.error(err instanceof ApiError ? err.message : "加载失败");
}

const fetchSpaces = async () => (await api.listSpaces()).spaces;

export default function SpacesPage() {
  const {
    data,
    loading,
    mutate: setSpaces,
  } = useKeyedResource<SpaceListItem[]>("spaces", fetchSpaces, { onError: handleLoadError });
  const spaces = data ?? [];
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<SpaceListItem | null>(null);
  const [archiving, setArchiving] = useState(false);

  /** Refresh after a write; updates the list in place (no loading flash). */
  async function load() {
    try {
      setSpaces(await fetchSpaces());
    } catch (err) {
      handleLoadError(err);
    }
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await api.createSpace({
        name: name.trim(),
        slug: slug.trim() || slugify(name),
        description: description.trim() || undefined,
      });
      setName("");
      setSlug("");
      setSlugTouched(false);
      setDescription("");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "创建失败");
    } finally {
      setCreating(false);
    }
  }

  async function onRename(space: SpaceListItem) {
    const next = editName.trim();
    if (!next || next === space.name) {
      setEditingId(null);
      return;
    }
    setBusyId(space.id);
    try {
      await api.updateSpace(space.id, { name: next });
      setEditingId(null);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "更新失败");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmArchive() {
    if (!archiveTarget) return;
    const space = archiveTarget;
    setArchiving(true);
    setBusyId(space.id);
    try {
      await api.archiveSpace(space.id);
      setArchiveTarget(null);
      await load();
    } catch (err) {
      setArchiveTarget(null);
      toast.error(err instanceof ApiError ? err.message : "归档失败");
    } finally {
      setArchiving(false);
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 px-6 py-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">空间</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            创建与管理你加入的知识库空间
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            返回首页
          </Link>
          <UserMenu />
        </div>
      </div>

      <form onSubmit={onCreate} className="flex flex-col gap-3 rounded-xl border border-border/80 p-4">
        <h2 className="text-sm font-medium">新建空间</h2>
        <Input
          required
          placeholder="名称"
          value={name}
          onChange={(e) => {
            const v = e.target.value;
            setName(v);
            if (!slugTouched) setSlug(slugify(v));
          }}
        />
        <Input
          required
          placeholder="slug（小写短横线）"
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
          pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
        />
        <Input
          placeholder="描述（可选）"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Button type="submit" disabled={creating}>
          {creating ? "创建中…" : "创建"}
        </Button>
      </form>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">我的空间</h2>
        {loading ? (
          <p className="text-sm text-muted-foreground">加载中…</p>
        ) : spaces.length === 0 ? (
          <p className="text-sm text-muted-foreground">暂无空间，先创建一个吧。</p>
        ) : (
          <ul className="divide-y divide-border/80 rounded-xl border border-border/80">
            {spaces.map((space) => {
              const isAdmin = space.role === "admin";
              const busy = busyId === space.id;
              return (
                <li
                  key={space.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    {editingId === space.id ? (
                      <form
                        className="flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void onRename(space);
                        }}
                      >
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          autoFocus
                          className="h-8"
                        />
                        <Button type="submit" size="sm" disabled={busy}>
                          保存
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingId(null)}
                        >
                          取消
                        </Button>
                      </form>
                    ) : (
                      <>
                        <div className="truncate text-[15px] font-medium">
                          {space.name}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {space.slug} · {space.role}
                        </div>
                      </>
                    )}
                  </div>
                  {editingId !== space.id ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <Link
                        href={`/spaces/${space.id}`}
                        className="inline-flex h-7 items-center rounded-lg bg-primary px-2.5 text-[0.8rem] font-medium text-primary-foreground hover:opacity-90"
                      >
                        打开
                      </Link>
                      <Link
                        href={`/spaces/${space.id}/pages`}
                        className="inline-flex h-7 items-center rounded-lg px-2.5 text-[0.8rem] font-medium hover:bg-muted"
                      >
                        管理
                      </Link>
                      <Link
                        href={`/spaces/${space.id}/members`}
                        className="inline-flex h-7 items-center rounded-lg px-2.5 text-[0.8rem] font-medium hover:bg-muted"
                      >
                        成员
                      </Link>
                      {isAdmin ? (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => {
                              setEditingId(space.id);
                              setEditName(space.name);
                            }}
                          >
                            重命名
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => setArchiveTarget(space)}
                          >
                            归档
                          </Button>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={archiveTarget !== null}
        title="归档空间？"
        description={`确认归档「${archiveTarget?.name ?? ""}」？归档后默认列表将不再显示，空间数据仍会保留。`}
        confirmLabel="归档"
        destructive
        pending={archiving}
        onConfirm={() => void confirmArchive()}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
      />
    </main>
  );
}
