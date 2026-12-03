# Design

## Context

见 `proposal.md`。`page_versions` 已有写入；RightRail/Mobile「版本」Tab 仍为占位文案。`PageBodyEditor` 已支持 `editable={false}` 只读展示。

## Goals / Non-Goals

**Goals:**

- 成员可读列表 + 单条详情预览
- 桌面/移动同一面板组件

**Non-Goals:**

- 回滚、diff、保留截断

## Decisions

1. **API**  
   - `GET /pages/:id/versions` → `{ versions: [{ id, title, createdAt, createdBy: { id, displayName } }] }`（`createdAt desc`）  
   - `GET /pages/:id/versions/:versionId` → `{ version: { id, title, contentJson, createdAt, createdBy } }`  
   - 鉴权：`loadActivePage` + `requireSpaceMember`；version 校验 `pageId` 匹配

2. **createdBy**  
   - schema 无 User 关系；查询时 `prisma.user.findMany` / include 手写 join，或临时 `prisma.pageVersion.findMany` + map。推荐在查询后批量取用户，避免 N+1。

3. **摘要**  
   - MVP 列表用快照 `title` 作摘要；不做正文截断字段。

4. **Web**  
   - `VersionsPanel` 类似 `CommentsPanel`/`BacklinksPanel`：`active` + workspace `activePageId`  
   - 预览：`Dialog`（桌面）/ 底部 `Sheet` 或同 Dialog（移动可用全屏 Dialog）；内嵌只读 `PageBodyEditor` 或轻量 TipTap 只读  
   - 回滚按钮本变更不放（或 disabled +「后续」——建议不放，避免假入口）

5. **契约**  
   - `@kb/shared` 类型 + `@kb/api-client` 方法

6. **分页**  
   - MVP `LIMIT 50` 或全量按页（版本通常不多）；TECH 写明；T-103 后再截断存储。

## Risks / Trade-offs

- **[Risk] 大 JSON 预览卡顿** → 只读渲染；必要时后加虚拟化。  
- **[Trade-off] 无 diff** → 预览整页即可满足 F-VER-03。

## Migration Plan

- 无 DB 迁移。回滚：隐藏面板 API 调用即可。

## Open Questions

- （无）
