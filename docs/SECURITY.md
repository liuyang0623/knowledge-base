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

## 残余风险 / 后续

| 项 | 处置 |
|---|---|
| 生产 CSP / 安全响应头 | 未在本变更落地；可另开 change |
| HTML 导出消毒（若未来 `generateHTML`） | 引入 DOMPurify 或等价后再出口 |
| 渗透测试 / WAF | 超出 MVP 范围 |

## 验证命令摘要

```bash
pnpm --filter @kb/editor test
pnpm --filter @kb/api exec vitest run \
  src/lib/mime.test.ts \
  src/routes/files.integration.test.ts \
  src/routes/authz.integration.test.ts
```
