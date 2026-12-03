# Proposal

## Why

页面 CRUD（T-22）已就绪，但桌面/移动壳仍绑 `demoPages`，无法用真数据导航空间页面树（F-PAG-02）。需把侧栏树与列表接到 API，并按选中页展示正文区骨架，供后续编辑器（T-30）挂载。

## What Changes

- 空间工作区路由：登录成员进入某空间后使用三栏/移动壳，数据来自 `listPages` / `getPage`
- 桌面 `PageTree`：按 `parentId` 组树、选中高亮、新建根页（editor+）；去掉硬编码 demo
- 移动列表→详情：真页面列表与选中；详情区展示标题/元信息与 `contentJson` 占位（非 Tiptap）
- URL 可深链到选中页；未登录跳转登录；非成员 404/回空间列表
- 空间列表增加「打开」入口进入工作区（管理页 `/pages`、`/members` 保留）

## Non-goals

- 拖拽改父级/排序（**T-24**）
- Tiptap 编辑与自动保存（**T-30**）
- 跨空间工作区首页聚合（**T-25**）
- 回收站恢复、搜索、评论/版本真数据（后续任务）

## PRD 覆盖

- **F-PAG-02** 页面树展示与导航  
- 复用已落地 F-PAG-01/05/06 数据能力；不扩 API 契约（除非发现列表字段缺口）

## Capabilities

### New Capabilities

- `page-tree`: 空间内页面树的展示、选中导航、新建入口，以及桌面/移动壳对真数据的挂载

### Modified Capabilities

- （无 API 需求变更预期；若实现中发现仅文档对齐，不改 `pages` 主 spec）

## Impact

- **Web** `apps/web`：`AppShell` / `MobileShell` / `PageTree` / `EditorPane`；新路由；去掉该路径对 `demoPages` 的依赖
- **桌面 / 移动**：同 Web 壳，无原生侧改动
- **API**：只读/写已有 pages 端点；原则上无新后端
