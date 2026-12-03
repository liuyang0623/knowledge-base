## 1. 编辑器断链判定与展示
- [x] 1.1 `packages/editor` `page-link.tsx`：按编辑器实例的 `PageLinkHost`（`isLive(pageId)` + 节点视图注册表，WeakMap，不用共享 storage）；节点视图按 `isLive` 切换 `kb-page-link--broken` 类、`title`/`aria-label`
- [x] 1.2 断链芯片点击：不调用 `onOpenPage`，改调 `onBrokenLink`（由宿主 toast）
- [x] 1.3 `document-editor.tsx`：新增 `livePageIds` prop；变化时刷新所有已挂载 pageLink 节点视图的断链状态
## 2. Web 接入
- [x] 2.1 `page-body-editor.tsx`：传入 `livePageIds`（工作区全部有效页，含当前页）与 `onBrokenLink`（toast「目标页面已删除」）
- [x] 2.2 `globals.css`：断链样式（删除线、弱化色、警示图标），深浅色可读
## 3. 删除前入链提示
- [x] 3.1 `spaces/[id]/pages` 删除确认：打开时请求 backlinks，有入链时补充断链提示；失败退回原文案
## 4. 文档与验证
- [x] 4.1 更新 `docs/TECH_DESIGN.md` §4.7.2 / §4.7.4（断链判定与样式）、`docs/TASKS.md`（T-53 状态）
- [x] 4.2 跑 typecheck、`packages/editor` 与 API 测试；lint 不新增问题
- [x] 4.3 手动冒烟（用户已验证；顺带缩小页面链接芯片字号/内边距）：A 链接 B → 删除 B（确认弹窗显示入链数）→ 打开 A 看到断链样式与悬停提示 → 点击只出 toast → 编辑 A 保存后断链节点仍在 → viewer 与移动视图表现一致
