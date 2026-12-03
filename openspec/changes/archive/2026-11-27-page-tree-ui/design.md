# Design

## Context

- T-22 已提供 `GET/POST /spaces/:id/pages`、`GET /pages/:id` 等；Web 有管理向 `/spaces/[id]/pages`。
- 首页 `ResponsiveShell`（`AppShell` + `MobileShell`）仍用 `demoPages`；PC 选中虽已本地接通，数据仍是假的。
- UI_LAYOUT：桌面左树 + 中编辑区 + 右栏；移动列表→详情→Sheet。

## Goals / Non-Goals

**Goals:** 真数据树导航、选中展示、新建根页、深链、桌面/移动同数据；toast 反馈。

**Non-goals:** 拖拽排序（T-24）、Tiptap（T-30）、工作区聚合首页（T-25）、右栏评论/版本真数据。

## Decisions

### 1. 工作区路由

| 路径 | 说明 |
|---|---|
| `/spaces/[spaceId]` | 空间工作区（ResponsiveShell + 真数据） |
| 查询或子路径选页 | **`?page=<pageId>`**（实现简单，与现有 `[id]/pages` 管理路由不冲突） |

- `/spaces/[id]/pages`、`/members` 保留为管理页。
- `/` 仍可保留 demo 壳或轻提示「从空间进入」——**本变更优先保证 `/spaces/[id]` 工作区**；若改 `/` 易与 T-25 打架，默认不把 `/` 改成唯一入口。
- 空间列表增加「打开」→ `/spaces/[id]`。

### 2. 数据流

```text
spaceId (route)
  → listSpaces/getSpace + listSpaceMembers（知 role）
  → listPages(spaceId) → 客户端 buildTree(parentId, sortOrder)
  → 选中 pageId → getPage(pageId) → EditorPane / Mobile detail
  → createPage → 刷新 list + 选中新 id + 更新 ?page=
```

- 组树逻辑可抽 `lib/page-tree.ts`（与管理页树展示复用可选）。
- 正文：展示 title、meta；`contentJson` 仅只读占位（JSON 摘要或「尚未接入编辑器」），不引入 Tiptap。

### 3. 权限 UX

| 角色 | 树/读 | 新建 |
|---|---|---|
| viewer | 是 | 隐藏 + |
| editor/admin | 是 | 显示 + |

鉴权仍以 API 为准；前端隐藏入口。

### 4. 错误与空态

- 401 → `/login?next=...`
- 404 空间 → toast 或 muted 空态 + 回 `/spaces`
- 页面 id 无效 → toast + 清 `page` 或选第一页
- 操作失败 → `toast.error`（WEB_UI）

### 5. demoPages

- 工作区路径停止依赖 `demoPages`。
- `/` 若仍用 demo，可保留 `lib/demo-pages.ts`；任务中注明「工作区不得读 demo」。

## Risks / Trade-offs

- [工作区挂在 `/spaces/[id]`] → 与管理子路由并存需注意 Next 路由优先级（`members`/`pages` 静态段优先于仅 `[id]` 时，将工作区放在 `[id]/page.tsx` 即可）
- [无 Tiptap] → 详情区偏空；可接受，文案标明后续 T-30

## Migration Plan

1. 实现工作区路由与壳接线  
2. 空间列表入口  
3. 验证桌面树切换 + 移动列表；viewer 无新建  

## Open Questions

- 无（深链用 query `page` 已定；拖拽留给 T-24）。
