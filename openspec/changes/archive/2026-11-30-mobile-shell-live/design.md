# Design

## Context

`/spaces/[id]` 已按 `md` 切换 `AppShell` / `MobileShell`。列表、搜索、详情编辑器、Sheet 内 `CommentsPanel` / `BacklinksPanel` / `VersionsPanel` 已接 workspace。已知缺口：`view` 仅用初始 `activePageId` 初始化，URL 深链异步就绪后可能仍停在 `list`。

## Goals / Non-Goals

**Goals:**

- 列表→详情→Sheet 全 live 并与选中/URL 一致
- 文档与规格收口 F-MOB-01（Web 移动断点）

**Non-Goals:**

- Capacitor、推送、轻编辑专项、新 API

## Decisions

1. **视图状态**  
   - 保留本地 `view: "list" | "detail"`（移动专用，桌面无此概念）  
   - `useEffect`：当 `activePageId` 从空→有值（含深链）时切到 `detail`；当 `activePageId` 变空时回 `list`  
   - 用户点「返回」：仅 `setView("list")`，**不**清 `activePageId`（再次点同一页或「更多」仍可用；与桌面选中保留一致）

2. **数据源**  
   - 继续只读 `useOptionalWorkspace` + 既有面板；禁止重新引入 demo 数据

3. **Sheet**  
   - 维持底栏三按钮 + 分段 Tabs；`active={sheet === …}` 避免隐藏 Tab 空转请求

4. **验收**  
   - 窄视口或设备模式：深链、搜索进详情、三面板、返回列表；无假数据文案

## Risks / Trade-offs

- **[Trade-off] 返回列表保留选中** → 深链刷新仍进详情；若产品要「返回即清除 page query」可另开 change，本变更不改 URL 策略。

## Migration Plan

- 无迁移。回滚：还原 `MobileShell` 视图同步即可。

## Open Questions

- （无）
