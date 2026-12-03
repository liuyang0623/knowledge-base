# Design

## Context

- `page_links` 已由 T-51 在 PATCH `contentJson` 时同步；入链 = `to_page_id = 当前页`。
- RightRail / Mobile Sheet 已有「链接」Tab，现为静态假数据（「发版流程」「周报模板」）。
- 页面读权限：`requireSpaceMember`；404 藏资源。见 proposal.md — Why。

## Goals / Non-Goals

**Goals:**

- 只读入链 API + 工作区面板接真数据与跳转。
- 与现有 `PageSummary` 字段对齐，便于复用树/选页。

**Non-Goals:**

- 出链面板、断链样式、评论/版本真数据。

## Decisions

1. **路由**：`GET /api/v1/pages/:id/backlinks` → `{ pages: PageSummary[] }`（或 `{ backlinks: ... }`；采用 **`pages`** 与 list 习惯一致，或明确 `backlinks` 避免与「子页」混淆）。  
   **采用** `{ backlinks: Array<{ id, title, updatedAt }> }`，避免与 `GET .../pages` 列表语义混淆；字段对齐摘要子集。

2. **查询**：`pageLink.findMany({ where: { toPageId: id, fromPage: { deletedAt: null, spaceId } }, include/select fromPage })`；先 `loadActivePage` + `requireSpaceMember`。

3. **排序**：`fromPage.title asc`，其次 `updatedAt desc`（稳定、可读）。

4. **共享契约**：`packages/shared` 增加响应类型/可选 Zod；`api-client` 增加 `listBacklinks(pageId)`。

5. **前端**：  
   - 抽取 `BacklinksPanel`（list + empty + click → `selectPage`）。  
   - `RightRail` / `MobileShell` Sheet 在 live 时用 `activePageId` 拉取；`activePageId` 变化时重新请求。  
   - 加载中静默/轻量 skeleton；失败 `toast.error`。  
   - Demo 模式保留简短占位或空态，不假装真数据。

6. **缓存**：MVP 每次打开 Tab/切换页请求即可；不做全局 SWR 缓存（可后加）。

## Risks / Trade-offs

- **[Risk] 入链页很多** → MVP 不分页；若超限再加 limit（如 100）并在 TECH_DESIGN 注明。  
- **[Risk] 保存后入链滞后** → 依赖对端页已保存出链；空态属预期。  
- **[Risk] Tab 未打开仍请求** → 可仅在 `tab===backlinks` / Sheet 打开时 fetch，减流量。

## Migration Plan

- 无 DB migrate。部署 API + Web 即可。

## Open Questions

- （无）
