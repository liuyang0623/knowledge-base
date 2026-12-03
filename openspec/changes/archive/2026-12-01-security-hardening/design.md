# Design

## Context

- 页面正文为 Tiptap JSON；评论现以 React 文本节点渲染（无 `dangerouslySetInnerHTML`）。
- `Link.configure` 未限制协议 → `javascript:` 风险。
- 上传：MIME 白名单 + 大小 + complete 校验 size；HEAD 的 Content-Type 尚未比对。
- 越权：`authz-tests` + files integration 已有基础。见 `proposal.md`。

## Goals / Non-Goals

**Goals:** 链接协议白名单；XSS 审计记录；complete MIME 校验；鉴权回归绿并留档。

**Non-Goals:** 全站 CSP 定稿；WAF；改 Session/密码算法。

## Decisions

### 1. TipTap Link protocols

- **选定**：`Link.configure({ protocols: ['http', 'https'], … })`，必要时 `validate` 拒绝非 http(s)。
- 单测/组件测覆盖 `javascript:` 不可用。
- **备选**：DOMPurify 消毒 HTML 导出 — 当前无 HTML 主出口，作二次防线仅在未来需要时引入。

### 2. XSS 审计范围

- 扫 `apps/web`、`packages/ui`、`packages/editor` 的 `dangerouslySetInnerHTML` / 原始 `innerHTML`。
- 评论/通知保持文本渲染；发现违规即改。
- 记录写入 `docs/SECURITY.md`（短）或 OPS「安全复查」节。

### 3. Upload complete MIME

- 在 `files` complete：若 `head.contentType` 存在，规范化后与 `existing.mimeType` 比较；不匹配 → 400。
- 集成测：memory storage 返回错误 type 时失败。

### 4. Authz 回归

- 跑现有 authz + files integration；缺口快补否定用例。
- 结果写入安全复查文档。

## Risks / Trade-offs

- [严格 MIME 误伤] → 只比 type/subtype，忽略 charset
- [autolink 边界] → 单测覆盖；异常 URL 宁可不链
- [CSP 未做] → 复查文档记为残余建议 → 可后续 change

## Migration Plan

- 无 schema 迁移。回滚：还原 Link 配置与 complete 校验即可。

## Open Questions

- 无（CSP 明确不做本变更）。
