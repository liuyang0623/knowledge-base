# Design
## Context
- `pageLink` 是 TipTap inline atom，节点视图是原生 DOM（`createPageLinkNodeView`），点击经 `storage.onOpenPage` 调工作区 `selectPage`；目标不在列表时 `selectPage` toast。
- 工作区已加载空间全部有效页面（`workspace.pages`，列表接口已过滤 `deletedAt`）。
- `pageLinkCandidates` 排除了当前页，不能直接用作「有效」判定，否则自链接会被误判。
- 节点视图的 `update` 只在节点本身变化时调用，页面列表变化不会触发。
## Decisions
### 1. 客户端判定，不加 API
断链 = `pageId` 不在 `livePageIds`（当前空间有效页 id 集合）中。工作区已有这份数据，无需额外请求；跨空间或伪造的 id 也归为断链，行为合理。
代价：判定依赖页面列表的新鲜度。别处删页后，本端在列表刷新（重新加载或本端操作触发 `loadList`）后更新，MVP 可接受。
### 2. 节点视图刷新
- 断链状态按编辑器实例保存在 `WeakMap<Editor, PageLinkHost>`，**不放在扩展 storage**：Tiptap v2 的 `addStorage` 在 `Node.create()` 时只执行一次，storage 被所有编辑器实例共享；工作区同时挂载桌面与移动壳（两个 `PageBodyEditor`），共享 storage 会互相覆盖（apply 冒烟中发现：点击判定正确但芯片样式不刷新）。
  - `PageLinkHost`：`isLive(pageId)`（默认恒 true）、`onBrokenLink`、`views: Set<{ refresh() }>`（节点视图挂载注册、`destroy` 注销）
  - `setPageLinkHost(editor, { isLive, onBrokenLink })` 接线并刷新；`refreshPageLinkViews(editor)` 只刷新该实例的芯片
- `DocumentEditor` 的 `livePageIds` 变化时调用 `refreshPageLinkViews`。不发 ProseMirror 事务，不影响自动保存与撤销栈。
- 未传 `livePageIds`（如版本预览等其他宿主）时一律视为有效，保持现状。
### 3. 展示
- 类名 `kb-page-link--broken`；按钮加 `title`、`aria-label`「目标页面已删除」，以及 `data-broken` 便于测试。
- 样式：删除线、`muted-foreground` 色、虚线边框、前置小警示符号（CSS `::before`，不改节点文本）。
### 4. 删除前提示
- 管理页 `spaces/[id]/pages` 的 `ConfirmDialog` 打开时调用 `api.getBacklinks(id)`（已存在于 api-client，若命名不同按实际），在描述中追加入链数。
- 请求失败时静默退回原文案（不 toast，避免干扰删除）。
## Risks
- 节点视图注册表若忘记注销会泄漏；`destroy` 中注销，并在编辑器销毁时清空。
## Rollback
纯前端改动，回滚即移除样式与 storage 字段。
