# Tasks

## 1. Hook 与桌面

- [x] 1.1 实现 `useSpaceSearch`（防抖、空 q、竞态、失败 toast）；可选抽出 `SpaceSearchBox` / 结果列表组件
- [x] 1.2 `TopBar` 接 workspace：调用搜索、展示结果、点击 `selectPage`；无 workspace 时不请求 API

## 2. 移动与文档

- [x] 2.1 `MobileShell` 列表：非空 query 用 API 结果；空 query 回页面树；点击进详情
- [x] 2.2 更新 `docs/TECH_DESIGN.md`、`docs/UI_LAYOUT.md` / `docs/WEB_UI.md`（若需）、`docs/TASKS.md` T-61、`docs/PRD.md` F-SRH-01/F-MOB-01 进度句；手动或类型检查通过

## Workflow follow-up

- apply 完成后归档 `search-ui`，delta 同步进 `openspec/specs/search-ui/`
- 下一任务：P0 主链见 TASKS；并行可 **T-62** `search-highlight` 或其它 P0
