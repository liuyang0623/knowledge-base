"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { ApiError } from "@kb/api-client";
import { safeRedirectPath } from "@kb/shared";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(search.get("error") ?? "");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api.login({ email, password });
      // Same-origin only: blocks `//evil.com`, `/\evil.com`, tab tricks (open redirect).
      router.push(safeRedirectPath(search.get("next"), window.location.origin));
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof TypeError) {
        // 常见于壳内仍指向 localhost:4000（模拟器 localhost ≠ 宿主机）
        setError("无法连接 API。开发期请将 NEXT_PUBLIC_API_URL 留空并重启 Web。");
      } else {
        setError("登录失败");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">登录</h1>
        <p className="mt-1 text-sm text-muted-foreground">使用邮箱密码或 GitHub</p>
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <Input
          type="email"
          required
          placeholder="邮箱"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
        <Input
          type="password"
          required
          placeholder="密码"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" disabled={loading}>
          {loading ? "登录中…" : "登录"}
        </Button>
      </form>
      <a
        href="/api/v1/auth/github"
        className="inline-flex h-8 items-center justify-center rounded-lg border border-border px-2.5 text-sm font-medium hover:bg-muted"
      >
        使用 GitHub 登录
      </a>
      <p className="text-sm text-muted-foreground">
        还没有账号？{" "}
        <Link className="text-[#007AFF] underline-offset-2 hover:underline" href="/register">
          注册
        </Link>
      </p>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="p-6">加载中…</main>}>
      <LoginForm />
    </Suspense>
  );
}
