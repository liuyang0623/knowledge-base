## 1. 实现
- [x] 1.1 `packages/shared`：`safeRedirectPath(raw: string | null | undefined, origin: string): string`（`new URL(raw, origin)`，同源返回 `pathname + search + hash`，否则 `/`；解析异常返回 `/`）并从 `index.ts` 导出
- [x] 1.2 单测（vitest，13 例）：站内路径含 query/hash 保留；`//evil.com`、`/\evil.com`、`\\evil.com`、`/\t/evil.com`、`/\n/evil.com`、`https://evil.com`、同主机不同端口、`javascript:`、`data:`、`null`/空串 → `/`；同源绝对 URL → 路径；`evil.com` → `/evil.com`
- [x] 1.3 `apps/web/src/app/login/page.tsx`：改用 `safeRedirectPath(search.get("next"), window.location.origin)`
## 2. 文档与验证
- [x] 2.1 `docs/SECURITY.md`：新增「重定向」一节记录修复与验证命令
- [x] 2.2 跑 `@kb/shared` 测试与全仓 typecheck
- [x] 2.3 手动冒烟（用户已验证）：未登录访问 `/spaces/<id>?page=<pid>` → 登录后回到该页；手动打开 `/login?next=//example.com` 登录 → 落到 `/`
