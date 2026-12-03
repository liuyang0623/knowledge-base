# Design

## Context

见 `proposal.md`。`PageVersion` 表已有；`PATCH /pages/:id` 已处理 title/parent/status/contentJson 与 links 同步。无列表 API（T-101）。

## Goals / Non-Goals

**Goals:**

- 内容保存与发布时可靠落库快照
- 与现有 PATCH 事务策略兼容（links 已用 transaction）

**Non-Goals:**

- 列表/预览/回滚 API、UI、保留截断

## Decisions

1. **触发条件**  
   - A：`body.contentJson !== undefined` → 快照（用保存后的 title + contentJson）  
   - B：`body.status === 'published'` 且 `existing.status !== 'published'` → 快照（即使无 contentJson）  
   - 仅改 title/parent/sortOrder：不写版本  
   - 同一次 PATCH 同时满足 A+B：只写 **一条** 快照

2. **事务**  
   - 将 `page_versions.create` 放进已有 `contentJson` 事务；无 contentJson 的纯 publish 用短事务（update + version）或单事务包装。失败则整单 5xx，避免「页已发布无快照」。

3. **createdById**  
   - 当前请求用户（与 `updatedById` 一致）。

4. **不新增 HTTP**  
   - 本变更靠 DB/integration 断言；列表 → T-101。

5. **去抖/节流**  
   - MVP 不做「内容未变跳过」；每次带 contentJson 的成功 PATCH 都快照（自动保存可能较密，接受；T-103 再截断）。

## Risks / Trade-offs

- **[Risk] 自动保存产生大量版本** → T-103 保留策略；本变更可在 TECH 注明。  
- **[Trade-off] 无内容哈希去重** → 实现简单；后续可加。

## Migration Plan

- 无 schema 变更。回滚：去掉写入调用即可。

## Open Questions

- （无）
