"use client";

import Link from "next/link";
import { FormEvent, Suspense, useCallback, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiError } from "@kb/api-client";
import type { PublicUser, SpaceMemberListItem, SpaceRole } from "@kb/shared";
import { SPACE_ROLES } from "@kb/shared";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/message-toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useKeyedResource } from "@/hooks/use-keyed-resource";

type RemoveTarget = {
  userId: string;
  label: string;
  isSelf: boolean;
};

function apiErrorCode(err: unknown): string | undefined {
  if (!(err instanceof ApiError) || !err.body || typeof err.body !== "object") {
    return undefined;
  }
  const code = (err.body as { error?: { code?: string } }).error?.code;
  return typeof code === "string" ? code : undefined;
}

function memberActionError(err: unknown, fallback: string): string {
  const code = apiErrorCode(err);
  if (code === "LAST_ADMIN") {
    return "你是该空间唯一管理员，无法退出或降级。请先指定其他管理员，或归档空间。";
  }
  if (code === "ALREADY_MEMBER") return "该用户已是成员";
  if (code === "USER_NOT_FOUND") return "未找到可添加的已验证用户";
  if (code === "FORBIDDEN") return "没有权限执行此操作";
  if (err instanceof ApiError) return err.message || fallback;
  return fallback;
}

export default function SpaceMembersPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-dvh max-w-3xl items-center justify-center px-4 text-sm text-muted-foreground">
          加载中…
        </main>
      }
    >
      <SpaceMembersInner />
    </Suspense>
  );
}

type MembersData = {
  me: PublicUser;
  spaceName: string;
  members: SpaceMemberListItem[];
};

function SpaceMembersInner() {
  const params = useParams<{ id: string }>();
  const spaceId = params.id;
  const router = useRouter();

  const [loadBlocked, setLoadBlocked] = useState("");

  const fetchMembersData = useCallback(async (): Promise<MembersData> => {
    const [meRes, spaceRes, membersRes] = await Promise.all([
      api.me(),
      api.getSpace(spaceId),
      api.listSpaceMembers(spaceId),
    ]);
    return { me: meRes.user, spaceName: spaceRes.space.name, members: membersRes.members };
  }, [spaceId]);

  const handleLoadError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        router.replace(`/login?next=/spaces/${spaceId}/members`);
        return;
      }
      if (err instanceof ApiError && err.status === 404) {
        setLoadBlocked("空间不存在或你不是成员");
        return;
      }
      toast.error(err instanceof ApiError ? err.message : "加载失败");
    },
    [router, spaceId],
  );

  const { data, loading, mutate } = useKeyedResource<MembersData>(spaceId, fetchMembersData, {
    onError: handleLoadError,
  });
  const members = data?.members ?? [];
  const me = data?.me ?? null;
  const spaceName = data?.spaceName ?? "";
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<SpaceRole>("viewer");
  const [adding, setAdding] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget | null>(null);
  const [removing, setRemoving] = useState(false);

  const myMembership = members.find((m) => m.userId === me?.id);
  const isAdmin = myMembership?.role === "admin";
  const adminCount = members.filter((m) => m.role === "admin").length;
  const isSoleAdmin = isAdmin && adminCount <= 1;
  /** Last admin cannot leave; hide the control instead of letting them hit 409. */
  const canLeave = Boolean(myMembership) && !isSoleAdmin;

  /** Refresh after a write; updates in place (no loading flash). */
  async function load() {
    try {
      mutate(await fetchMembersData());
      setLoadBlocked("");
    } catch (err) {
      handleLoadError(err);
    }
  }

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setAdding(true);
    try {
      await api.addSpaceMember(spaceId, {
        email: email.trim(),
        role,
      });
      setEmail("");
      setRole("viewer");
      await load();
    } catch (err) {
      toast.error(memberActionError(err, "添加失败"));
    } finally {
      setAdding(false);
    }
  }

  async function onChangeRole(userId: string, next: SpaceRole) {
    setBusyUserId(userId);
    try {
      await api.updateSpaceMemberRole(spaceId, userId, { role: next });
      await load();
    } catch (err) {
      toast.error(memberActionError(err, "更新角色失败"));
      await load();
    } finally {
      setBusyUserId(null);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    const { userId, isSelf } = removeTarget;
    setRemoving(true);
    setBusyUserId(userId);
    try {
      await api.removeSpaceMember(spaceId, userId);
      setRemoveTarget(null);
      if (isSelf) {
        router.push("/spaces");
        return;
      }
      await load();
    } catch (err) {
      setRemoveTarget(null);
      toast.error(memberActionError(err, "操作失败"));
    } finally {
      setRemoving(false);
      setBusyUserId(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 px-6 py-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            <Link href="/spaces" className="hover:text-foreground">
              空间
            </Link>
            {" / "}
            成员
            {" · "}
            <Link href={`/spaces/${spaceId}/pages`} className="hover:text-foreground">
              页面
            </Link>
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{spaceName || "成员"}</h1>
        </div>
      </div>

      {isAdmin ? (
        <form
          onSubmit={onAdd}
          className="flex flex-col gap-3 rounded-xl border border-border/80 p-4"
        >
          <h2 className="text-sm font-medium">添加成员</h2>
          <p className="text-xs text-muted-foreground">仅支持已注册并验证邮箱的用户</p>
          <Input
            type="email"
            required
            placeholder="邮箱"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <select
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
            value={role}
            onChange={(e) => setRole(e.target.value as SpaceRole)}
          >
            {SPACE_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <Button type="submit" disabled={adding}>
            {adding ? "添加中…" : "添加"}
          </Button>
        </form>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">成员列表</h2>
        {loading ? (
          <p className="text-sm text-muted-foreground">加载中…</p>
        ) : loadBlocked ? (
          <p className="text-sm text-muted-foreground">{loadBlocked}</p>
        ) : (
          <>
            <ul className="divide-y divide-border/80 rounded-xl border border-border/80">
              {members.map((m) => {
                const busy = busyUserId === m.userId;
                const isSelf = m.userId === me?.id;
                const roleLockedAsSoleAdmin = isSelf && isSoleAdmin;
                return (
                  <li
                    key={m.userId}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar
                        name={m.user.displayName}
                        avatarUrl={m.user.avatarUrl}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[15px] font-medium">
                          {m.user.displayName}
                          {isSelf ? (
                            <span className="ml-1 text-xs text-muted-foreground">（我）</span>
                          ) : null}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">{m.user.email}</div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {isAdmin ? (
                        <select
                          className="h-7 rounded-lg border border-input bg-transparent px-2 text-xs disabled:opacity-60"
                          value={m.role}
                          disabled={busy || roleLockedAsSoleAdmin}
                          title={roleLockedAsSoleAdmin ? "唯一管理员不能降级" : undefined}
                          onChange={(e) => void onChangeRole(m.userId, e.target.value as SpaceRole)}
                        >
                          {SPACE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-muted-foreground">{m.role}</span>
                      )}
                      {isAdmin && !isSelf ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => {
                            setRemoveTarget({
                              userId: m.userId,
                              label: m.user.displayName,
                              isSelf: false,
                            });
                          }}
                        >
                          移除
                        </Button>
                      ) : null}
                      {isSelf && canLeave ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => {
                            setRemoveTarget({
                              userId: m.userId,
                              label: "自己",
                              isSelf: true,
                            });
                          }}
                        >
                          退出
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            {isSoleAdmin ? (
              <p className="text-xs text-muted-foreground">
                你是唯一管理员，无法退出。请先添加并指定其他管理员，或到空间列表归档本空间。
              </p>
            ) : null}
          </>
        )}
      </section>

      <ConfirmDialog
        open={removeTarget !== null}
        title={removeTarget?.isSelf ? "退出空间？" : "移除成员？"}
        description={
          removeTarget?.isSelf
            ? `确认退出「${spaceName || "当前空间"}」？退出后你将不再是成员，需管理员再次邀请才能进入。`
            : `确认将「${removeTarget?.label ?? ""}」移出空间？对方将立即失去访问权限。`
        }
        confirmLabel={removeTarget?.isSelf ? "退出" : "移除"}
        destructive
        pending={removing}
        onConfirm={() => void confirmRemove()}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
      />
    </main>
  );
}
