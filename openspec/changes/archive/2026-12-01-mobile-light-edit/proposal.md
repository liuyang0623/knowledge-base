# Proposal

## Why

T-120 已在移动壳挂上可编辑 `PageBodyEditor`，但 F-MOB-02「轻编辑」未产品化：缺触控友好的轻量编辑口径、深编辑引导桌面文案，以及 G5c 验收收口。T-121 补齐移动断点（含 Capacitor/PWA 同源 Web）的轻编辑体验。

## What Changes

- 移动详情对 `editor`/`admin`：标题 + 正文轻编辑（沿用自动保存），状态区可见；`viewer` 仍只读
- 移动侧弱化「深编辑」负担：精简主路径插入控件或收入次要入口；提供「完整编辑建议在桌面」类引导（非阻断）
- 触控可用：关键编辑控件可达，不依赖桌面右栏；键盘/安全区不挡住标题与状态（合理范围内）
- 更新 UI_LAYOUT / MVP_ACCEPTANCE G5c；`mobile-shell` 规格增量

## Non-goals

- 独立移动原生编辑器或离线草稿
- 共编 / 乐观锁；改 PATCH API
- 完整桌面级工具栏（表格、复杂 slash 等）搬到手机
- App Push（T-200+）

## PRD

- **F-MOB-02** 移动端轻编辑（深编辑可引导桌面）
- 关联 G5c（[`MVP_ACCEPTANCE.md`](../../../docs/MVP_ACCEPTANCE.md)）

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `mobile-shell`：补充移动轻编辑行为与桌面深编辑引导

## Impact

- **Web**：`MobileShell`、`PageBodyEditor`（及必要样式）；窄视口 / Capacitor 同源验证
- **桌面 AppShell**：不改为轻编辑模式
- **API / DB**：无变更
