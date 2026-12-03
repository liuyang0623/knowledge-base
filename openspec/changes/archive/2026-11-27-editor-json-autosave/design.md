# Design

## Context

- `@kb/editor` 已有 `DocumentEditor`（StarterKit + TaskList + Link + Placeholder），Web 工作区仍用 JSON 占位。
- API：`PATCH /pages/:id` 已支持 `contentJson`；鉴权 `requireSpaceEditor`。
- 冲突：PRD NF-05 后写覆盖；版本快照属 T-100。

## Goals / Non-Goals

**Goals:** 工作区接真编辑器；防抖 autosave；保存状态/失败 toast；viewer 只读。

**Non-goals:** Slash、Markdown 增强、图片上传、pageLink、版本、共编。

## Decisions

### 1. 持久化通道

- 继续用 **`PATCH /pages/:id`**，body `{ contentJson }`（可顺带 title）。
- TECH_DESIGN 中「PUT」表述改为与实现一致的 PATCH（文档修正，非 BREAKING API）。

### 2. Autosave

```text
onChange(json) → dirty + schedule debounce (≈800ms)
  → PATCH
  → status: idle | saving | saved | error
失败 → toast.error + 保留 lastPayload 供「重试」
切页 → flush 或 cancel；建议 flush 未保存变更（await）以免丢字
```

- Hook：`usePageAutosave({ pageId, enabled })` 放 `apps/web`。
- 切换 `pageId` 时 reset editor content（`DocumentEditor` 需在 pageId 变化时 remount 或 `setContent`）。

### 3. Editor 集成

| 面 | 做法 |
|---|---|
| 桌面 `EditorPane` | 标题 + 保存状态 + `DocumentEditor` |
| 移动详情 | 同上，`editable` 随角色 |
| `@kb/editor` | 必要时增加 `key={pageId}` 外层 remount；补最小 prose 样式（Web CSS） |

基础块以现有 extensions 为准（含任务列表、链接）；图片节点本变更不做上传。

### 4. 权限

- `canEdit` 已有 → `editable={canEdit}`；viewer 不挂 autosave。
- 不在本变更做「只读水印」等 T-31 体验。

### 5. 标题

- MVP：标题可在编辑区上方 Input 防抖保存，或保持只读仅改正文——**推荐标题也可防抖 PATCH**，与正文同一套状态条，避免二次入口。

## Risks / Trade-offs

- [切页丢未保存] → flush on blur/unmount  
- [大 JSON] → 防抖合并；性能专项 T-131  
- [多端同编互相覆盖] → 接受 NF-05，靠 T-100 回滚  

## Migration Plan

1. 接线 EditorPane + autosave  
2. 移动详情同步  
3. 更新 TECH_DESIGN §5.3  

## Open Questions

- 无（防抖约 800ms；PATCH 已定）。
