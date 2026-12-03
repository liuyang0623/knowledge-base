# 安全复查（T-130 / NF-03）

| 项 | 内容 |
|---|---|
| 日期 | 2026-12-01 |
| Change | `security-hardening` |
| 关联 | [PRD §7 / NF-03](./PRD.md)、[OPS](./OPS.md)、[TECH_DESIGN §6](./TECH_DESIGN.md) |

## XSS

| 结论 | 说明 |
|---|---|
| 通过 | `apps/web/src`、`packages/ui/src`、`packages/editor/src` **无** `dangerouslySetInnerHTML` / 对用户内容的 raw HTML 出口 |
| 通过 | 评论/通知正文以 React 文本节点渲染（自动转义） |
| 加固 | TipTap `Link`：`isSafeExternalHref` 仅允许 `http`/`https` 与站内相对路径；拒绝 `javascript:` / `data:` / `mailto:` 等（`packages/editor`；`pnpm --filter @kb/editor test`） |

页面正文仍为 Tiptap JSON 渲染，非 HTML 字符串注入。

## 上传

| 结论 | 说明 |
|---|---|
| 已符合 | MIME 白名单、大小上限、key=`spaces/{spaceId}/{fileId}/{safeName}`、`sanitizeFilename` |
| 已符合 | 预签名写需 editor/admin；读 URL 需成员；非成员 404 |
| 加固 | `POST /files/:id/complete`：HEAD `Content-Type` 与登记 MIME 不一致 → `MIME_MISMATCH` 400 |

测试：`pnpm --filter @kb/api exec vitest run src/routes/files.integration.test.ts src/lib/mime.test.ts`（2026-12-01 通过）。

## 鉴权（水平越权）

| 结论 | 说明 |
|---|---|
| 通过 | `authz.integration.test.ts`（6）+ files 否定路径；2026-12-01 绿 |

## 重定向

| 结论 | 说明 |
|---|---|
| 修复（2026-12-03，`login-redirect-hardening`） | 登录页原先仅校验 `next.startsWith("/")`，`//evil.com`、`/\evil.com`、`/<TAB>/evil.com` 可绕过并跳到站外（开放重定向）。现经 `@kb/shared` `safeRedirectPath(next, window.location.origin)`：按当前站点 `new URL` 解析，**仅同源**时使用 `pathname + search + hash`，否则回落 `/` |
| 通过 | 前端只有登录页读取 `next` 并跳转；API GitHub OAuth 回调固定跳 `/auth/callback` / `/login?error=…`，不接收外部目标 |
| 残余 | 登录页 `?error=` 以文本原样显示（React 转义，无 XSS；文案可被伪造）；GitHub OAuth 登录后不保留 `next` |

测试：`pnpm --filter @kb/shared test`（`redirect.test.ts` 13 例，2026-12-03 通过）。

## 头像（T-12 / `user-profile`）

| 结论 | 说明 |
|---|---|
| 类型白名单 | 仅 JPEG / PNG / WebP；不收 SVG（可含脚本）与 GIF |
| 归属校验 | complete 只接受 `users/{本人 id}/avatar/…` 前缀的键，不能认领他人对象；HEAD 校验实际大小（≤ 2 MiB）与类型 |
| 取舍 | `GET /users/:id/avatar` 只要求登录、**不校验是否同空间**：头像敏感度低、id 为 UUID 不可枚举。已登录用户拿到任意用户 id 即可看到其头像 |
| 残余 | 被替换的旧头像对象留在存储（无删除接口） |

测试：`pnpm --filter @kb/api exec vitest run src/routes/profile.integration.test.ts`（6 例，2026-12-03 通过）。

## 残余风险 / 后续

| 项 | 处置 |
|---|---|
| 生产 CSP / 安全响应头 | 未在本变更落地；可另开 change |
| HTML 导出消毒（若未来 `generateHTML`） | 引入 DOMPurify 或等价后再出口 |
| 渗透测试 / WAF | 超出 MVP 范围 |

## 验证命令摘要

```bash
pnpm --filter @kb/editor test
pnpm --filter @kb/shared test
pnpm --filter @kb/api exec vitest run \
  src/lib/mime.test.ts \
  src/routes/files.integration.test.ts \
  src/routes/authz.integration.test.ts
```
