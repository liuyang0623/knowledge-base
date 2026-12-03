# Tasks

## 1. 移动轻编辑 UI

- [x] 1.1 为 `PageBodyEditor` 增加轻编辑变体（如 `lightEdit`）：桌面完整编辑引导文案；精简或次要化图片/页面链接主按钮。`MobileShell` 详情传入该变体且 `editable={canEdit}`。窄视口下确认标题可改、状态可见
- [x] 1.2 更新 `docs/UI_LAYOUT.md` 移动详情轻编辑说明；将 `docs/MVP_ACCEPTANCE.md` G5c 标为通过并调整缺口表（指向本 change 完成后证据）

## 2. 验证

- [x] 2.1 窄视口（或 Capacitor）：editor 登录 → 改标题与正文 → 见已保存；viewer 只读；引导文案可见且不阻断编辑。可用 `pnpm --filter @kb/web typecheck` 作编译检查
