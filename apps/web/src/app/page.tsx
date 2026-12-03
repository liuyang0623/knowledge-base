"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronRight,
  FileText,
  FolderOpen,
  MessageSquare,
  Settings,
} from "lucide-react";
import { ApiError } from "@kb/api-client";
import type {
  HomePageItem,
  PublicNotification,
  SpaceListItem,
} from "@kb/shared";

import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { UserMenu } from "@/components/layout/user-menu";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/message-toast";
import { api } from "@/lib/api";
import {
  markNotificationReadQuietly,
  notificationDeepLink,
} from "@/lib/notifications";
import { spaceRoleLabel } from "@/lib/space-role-label";
import { formatRelativeTime } from "@/lib/relative-time";

const HOME_UNREAD_PREVIEW = 5;

type HomeData = {
  recentPages: HomePageItem[];
  commentedPages: HomePageItem[];
  spaces: SpaceListItem[];
  unreadCount: number;
  unread: PublicNotification[];
};

function Section({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
          {icon}
          {title}
        </h2>
        {action}
      </div>
      <div className="overflow-hidden rounded-xl border border-border/80 bg-card">
        {children}
      </div>
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="px-4 py-5 text-[13px] text-muted-foreground">{children}</p>
  );
}

function PageList({ items, empty }: { items: HomePageItem[]; empty: string }) {
  if (items.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className="divide-y divide-border/80">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={`/spaces/${item.spaceId}?page=${encodeURIComponent(item.id)}`}
            className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/60"
          >
            <FileText className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-medium">{item.title}</div>
              <div className="truncate text-[12px] text-muted-foreground">
                {item.spaceName} · {formatRelativeTime(item.at)}
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const EMPTY_HOME: HomeData = {
  recentPages: [],
  commentedPages: [],
  spaces: [],
  unreadCount: 0,
  unread: [],
};

/** Load all home modules; returns null when redirecting to login. */
async function fetchHomeData(): Promise<HomeData | null> {
  try {
    const [home, spaces, unread, notifications] = await Promise.all([
      api.getHome(),
      api.listSpaces(),
      api.unreadNotificationCount(),
      api.listNotifications({ limit: 20 }),
    ]);
    return {
      recentPages: home.recentPages,
      commentedPages: home.commentedPages,
      spaces: spaces.spaces,
      unreadCount: unread.count,
      unread: notifications.notifications
        .filter((n) => !n.readAt)
        .slice(0, HOME_UNREAD_PREVIEW),
    };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      // Hard nav: Capacitor WebView 上 client replace 偶发不生效（同 /spaces）
      window.location.replace("/login?next=/");
      return null;
    }
    toast.error(err instanceof ApiError ? err.message || "加载失败" : "加载失败");
    return EMPTY_HOME;
  }
}

export default function HomePage() {
  const router = useRouter();
  const [data, setData] = useState<HomeData | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchHomeData().then((next) => {
      if (!cancelled && next) setData(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function openNotification(item: PublicNotification) {
    if (await markNotificationReadQuietly(item)) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              unreadCount: Math.max(0, prev.unreadCount - 1),
              unread: prev.unread.filter((n) => n.id !== item.id),
            }
          : prev,
      );
    }
    const link = notificationDeepLink(item.payload);
    if (link) router.push(link);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">首页</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            最近的页面、讨论和通知
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <NotificationsMenu />
          <UserMenu />
        </div>
      </header>

      {data === null ? (
        <p className="text-sm text-muted-foreground">加载中…</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex flex-col gap-6">
            <Section title="最近编辑" icon={<FileText className="size-3.5" />}>
              <PageList
                items={data.recentPages}
                empty="还没有编辑过页面。进入一个空间开始写作吧。"
              />
            </Section>
            <Section
              title="我参与评论的"
              icon={<MessageSquare className="size-3.5" />}
            >
              <PageList
                items={data.commentedPages}
                empty="还没有参与过评论。"
              />
            </Section>
          </div>

          <div className="flex flex-col gap-6">
            <Section
              title="未读通知"
              icon={<Bell className="size-3.5" />}
              action={
                data.unreadCount > 0 ? (
                  <Badge className="h-5 rounded-full px-1.5 text-[11px]">
                    {data.unreadCount > 99 ? "99+" : data.unreadCount}
                  </Badge>
                ) : null
              }
            >
              {data.unread.length === 0 ? (
                <Empty>
                  {data.unreadCount > 0
                    ? `还有 ${data.unreadCount} 条未读，可在右上角通知中查看。`
                    : "没有未读通知。"}
                </Empty>
              ) : (
                <ul className="divide-y divide-border/80">
                  {data.unread.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="flex w-full flex-col gap-0.5 px-4 py-2.5 text-left hover:bg-muted/60"
                        onClick={() => void openNotification(item)}
                      >
                        <span className="truncate text-[14px] font-medium">
                          {item.title}
                        </span>
                        {item.body ? (
                          <span className="line-clamp-2 text-[12px] text-muted-foreground">
                            {item.body}
                          </span>
                        ) : null}
                        <span className="text-[11px] text-muted-foreground">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section
              title="我的空间"
              icon={<FolderOpen className="size-3.5" />}
              action={
                <Link
                  href="/spaces"
                  className="text-[12px] font-medium text-primary hover:underline"
                >
                  管理空间
                </Link>
              }
            >
              {data.spaces.length === 0 ? (
                <Empty>
                  还没有加入任何空间。
                  <Link href="/spaces" className="ml-1 text-primary hover:underline">
                    去创建
                  </Link>
                </Empty>
              ) : (
                <ul className="divide-y divide-border/80">
                  {data.spaces.map((space) => (
                    <li key={space.id}>
                      <Link
                        href={`/spaces/${space.id}`}
                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/60"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[14px] font-medium">
                            {space.name}
                          </div>
                          <div className="truncate text-[12px] text-muted-foreground">
                            {spaceRoleLabel(space.role) ?? space.role}
                          </div>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title="设置" icon={<Settings className="size-3.5" />}>
              <ul className="divide-y divide-border/80">
                <li>
                  <Link
                    href="/settings/profile"
                    className="flex items-center justify-between px-4 py-2.5 text-[14px] hover:bg-muted/60"
                  >
                    个人资料
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </Link>
                </li>
                <li>
                  <Link
                    href="/settings/notifications"
                    className="flex items-center justify-between px-4 py-2.5 text-[14px] hover:bg-muted/60"
                  >
                    通知偏好
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </Link>
                </li>
              </ul>
            </Section>
          </div>
        </div>
      )}
    </main>
  );
}
