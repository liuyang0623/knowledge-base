# Proposal
## Why
页面树（T-23）已用真数据展示，但用户无法调整层级与顺序（F-PAG-03）。现状还有两个缺口：新建页 `sortOrder` 全为 0，兄弟顺序只靠创建时间，无法稳定排序；`PATCH /pages/:id` 允许把页面移到自己的后代下，会形成环，使该子树从树中消失。
## What Changes
- API：新增 `POST /pages/:id/move`（`parentId` + 目标位置），在事务内重排兄弟 `sortOrder`；校验同空间、父页有效、不得移入自身或后代
- API：`PATCH /pages/:id` 的 `parentId` 同样加环检测（防回归）
- shared / api-client：`movePageSchema`、`movePage`
- Web 桌面树：每项「⋯」菜单提供「上移 / 下移 / 移动到…」；「移动到…」用对话框选新父页（可选根级），排除自身与后代
- Web 移动列表：同样的菜单入口（点按，不依赖拖拽）
- 仅 `editor|admin` 可见/可用；`viewer` 不显示入口，API 返回 403
- 成功后刷新树并保持选中；失败用 toast
## Non-goals
- 拖拽排序（需引入 dnd 库，另开变更；本次交互用菜单，移动端也可用）
- 跨空间移动页面
- 移动后写版本快照（沿用 TECH_DESIGN：仅改 parent/sortOrder 不写版本，不改写出链）
- 实时多人同步树（MVP 为 last-write-wins，刷新可见）
## PRD 覆盖
- **F-PAG-03** 移动页面（改父级）、排序
## Capabilities
### New Capabilities
- `page-reorder`: 页面改父级与同级排序（API 规则 + 树 UI 入口）
### Modified Capabilities
- `pages`: `PATCH` 的 `parentId` 增加环检测
## Impact
- **API** `services/api/src/routes/pages.ts`；无 schema 迁移（复用 `sortOrder`）
- **shared / api-client**：新增 schema 与方法
- **Web** `apps/web`：`PageTree`、`MobileShell`、新增移动对话框；`lib/page-tree.ts` 增加后代/兄弟辅助函数
- **桌面 / 移动壳**：同 Web，无原生改动
