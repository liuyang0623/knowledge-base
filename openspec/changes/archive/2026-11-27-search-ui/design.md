# Design

## Context

- API：`GET /spaces/:spaceId/search?q=` → `{ results: SearchHit[] }`；客户端 `api.listSpaceSearch`（T-60）。
- UI：`TopBar` 搜索框现为装饰；`MobileShell` 仅 `title.includes` 本地过滤。
- 工作区：`WorkspaceProvider` 提供 `spaceId`、`selectPage`；`useOptionalWorkspace()`。
- 见 proposal.md — Why。

## Goals / Non-Goals

**Goals:** 桌面顶栏 + 移动列表顶接真搜索并跳转；防抖与 WEB_UI 反馈。

**Non-Goals:** 高亮、⌘K、跨空间、Demo 真搜。

## Decisions

1. **共享 hook**：`useSpaceSearch(spaceId | null)`  
   - 防抖 ≈300ms；`q.trim()` 空 → `results=[]`、不请求。  
   - 竞态：忽略过期响应（序号或 AbortController）。  
   - 失败：`toast.error`；不抛到 UI 正文。

2. **桌面**：`TopBar`（或抽出 `SpaceSearchBox`）在 `workspace` 存在时启用。  
   - 输入下方 popover/绝对定位列表：`title` + 可选 `updatedAt`；点击 → `selectPage(id)` 并关面板。  
   - Esc / 失焦关闭（保持简单）。  
   - `aria-label` 改为「空间内搜索」之类（非「全局」）。

3. **移动**：有 `query.trim()` 时列表数据源改为 hook 的 `results`（展示标题行）；空 query 仍用 `buildPageTreeRows` 全树。  
   - 点击 → `selectPage` + `setView("detail")`。  
   - Demo 模式可继续本地过滤。

4. **不改 API**；不引入新路由页。

5. **文档**：TECH_DESIGN §4.8 补 UI；UI_LAYOUT / WEB_UI 一句；TASKS T-61 done 于 apply 时。

## Risks / Trade-offs

- **[Risk] 顶栏无 workspace（`/` Demo）** → 禁用或只本地；不打 API。  
- **[Risk] 与移动本地树过滤心智切换** → 空 query 回全列表；有 query 标明搜索结果即可（无需复杂空态文案）。  
- **[Risk] 频繁请求** → 防抖 + abort。

## Migration Plan

无数据迁移；纯前端发布。

## Open Questions

- （无）⌘K 另开 change。
