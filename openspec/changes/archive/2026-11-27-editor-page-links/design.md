# Design

## Context

- 正文已是 Tiptap JSON + 防抖自动保存（T-30）；空间页列表已有 `GET /spaces/:id/pages`（T-22/T-23）。
- Prisma 已有 `page_links` 表，但 **T-50 不写该表**；T-51 再从 `contentJson` 解析出链。
- 现有 `@tiptap/extension-link` 负责普通 URL；页面链接需要可解析的稳定 `pageId`，不宜仅存标题文本。

## Goals / Non-goals

**Goals**

- 编辑器内结构化页面链接（插入、渲染、工作区内跳转）
- `[[` 触发同空间选择；与 autosave / viewer 只读共存

**Non-goals**

- `page_links` 持久化、反向链接、断链专项 UX
- Slash / Markdown 快捷专属任务；跨空间链接

## Decisions

1. **节点形态**：自定义 inline Node（或 Atom）`pageLink`，attrs：`pageId`（必填）、`title`（展示缓存）。HTML 可用 `data-page-id`。与 URL `Link` mark 并存，序列化互不混淆，便于 T-51 扫描。
2. **输入**：标准 `@tiptap/suggestion` + `ReactRenderer` + tippy 浮层；自定义 `findSuggestionMatch`（`[[query`）；`items`/`command`/`onKeyDown` 均走 suggestion。数据源为当前空间 `pages`。工具栏插入 `[[` 触发同一套 suggestion。
3. **跳转**：节点 `onClick` / 渲染组件回调 `onOpenPage(pageId)` → Web `selectPage`（已 sync URL）。不使用裸 `href` 整页导航离开 SPA；`openOnClick: false` 的外链策略不变。
4. **标题陈旧**：以 `pageId` 为准；展示优先 attrs.title，后续可在打开时用列表标题刷新显示（非必须写回）。目标软删：仍显示芯片，点击可 toast「页面不存在」（对齐现有 404 体验），完整断链归 T-53。
5. **权限**：插入仅 `canEdit`；viewer 只读编辑器仍渲染可点链接。

## Risks / Trade-offs

| 风险 | 缓解 |
|---|---|
| 仅标题无 id 导致 T-51 无法建边 | 强制 attrs.pageId |
| `[[` 与普通 `[` 冲突 | 双括号触发；可 Esc 关闭 |
| 选择器大数据量 | MVP 客户端过滤已加载列表；搜索 API 留给 T-60 |

## Migration

- 无 DB migrate。旧文档无 pageLink 节点则无影响。
- 文档：`TASKS` T-50；`TECH_DESIGN` 补一小节编辑器 pageLink 约定（实现时）。

## Open Questions

- 无（默认：`[[` + pageLink node + 工作区回调跳转）。
