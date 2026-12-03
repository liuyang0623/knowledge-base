## 1. Editor 接线

- [x] 1.1 增强 `@kb/editor`：`pageId`/content 切换可靠（remount 或 setContent）；导出类型如需
- [x] 1.2 Web：工作区 `EditorPane` 用 `DocumentEditor` 替换 JSON 占位；标题区 + 保存状态
- [x] 1.3 移动详情同样接入编辑器；`editable` 跟随 `canEdit`

## 2. Autosave

- [x] 2.1 实现 `usePageAutosave`（防抖 ≈800ms、`PATCH contentJson`、saving/saved/error）
- [x] 2.2 失败 `toast.error` + 重试；切页 flush/cancel 不丢稿
- [x] 2.3 viewer：不启用 autosave；只读展示

## 3. 文档与验证

- [x] 3.1 更新 `docs/TECH_DESIGN.md` 保存序列（PATCH + 防抖）；`TASKS` T-30 状态
- [x] 3.2 冒烟：editor 输入 → 网络可见 PATCH → 刷新仍在；viewer 无法保存；断网失败有 toast
