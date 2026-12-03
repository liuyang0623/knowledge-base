"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ApiError } from "@kb/api-client";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Step = "register" | "verify";

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  async function onRegister(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");
    try {
      await api.register({ email, password, displayName });
      setInfo("验证码已发送（本地开发见 API 日志）");
      setStep("verify");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "注册失败");
    } finally {
      setLoading(false);
    }
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api.verifyEmail({ email, code });
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "验证失败");
    } finally {
      setLoading(false);
    }
  }

  async function onResend() {
    setLoading(true);
    setError("");
    try {
      await api.resendVerification({ email });
      setInfo("已重新发送验证码");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "重发失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">注册</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {step === "register" ? "创建账号并验证邮箱" : `输入发往 ${email} 的 6 位验证码`}
        </p>
      </div>

      {step === "register" ? (
        <form onSubmit={onRegister} className="flex flex-col gap-3">
          <Input
            required
            placeholder="显示名"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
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
            minLength={8}
            placeholder="密码（至少 8 位）"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <Button type="submit" disabled={loading}>
            {loading ? "提交中…" : "发送验证码"}
          </Button>
        </form>
      ) : (
        <form onSubmit={onVerify} className="flex flex-col gap-3">
          <Input
            required
            inputMode="numeric"
            pattern="\d{6}"
            placeholder="6 位验证码"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          {info ? <p className="text-sm text-muted-foreground">{info}</p> : null}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <Button type="submit" disabled={loading}>
            {loading ? "验证中…" : "验证并登录"}
          </Button>
          <Button type="button" variant="ghost" disabled={loading} onClick={onResend}>
            重发验证码
          </Button>
        </form>
      )}

      <a
        href="/api/v1/auth/github"
        className="inline-flex h-8 items-center justify-center rounded-lg border border-border px-2.5 text-sm font-medium hover:bg-muted"
      >
        使用 GitHub 注册/登录
      </a>
      <p className="text-sm text-muted-foreground">
        已有账号？{" "}
        <Link className="text-[#007AFF] underline-offset-2 hover:underline" href="/login">
          登录
        </Link>
      </p>
    </main>
  );
}
