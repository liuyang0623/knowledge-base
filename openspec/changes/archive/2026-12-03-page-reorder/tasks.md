## 1. 共享契约与 API
- [x] 1.1 `packages/shared`：新增 `movePageSchema`（`parentId` uuid|null，`index` 非负整数可选）与类型
- [x] 1.2 `services/api`：新增 `assertNotDescendant`，接入 `PATCH /pages/:id` 的 `parentId` 校验
- [x] 1.3 `services/api`：实现 `POST /pages/:id/move`（事务重排兄弟 `sortOrder`；editor+；不写版本/出链）
- [x] 1.4 `packages/api-client`：新增 `movePage(pageId, body)`
- [x] 1.5 集成测试（`pages.integration.test.ts`）：同级排序、改父级、移到根、越界 index、移入后代（move 与 PATCH 都拒绝）、跨空间父级、viewer 403、outsider 404、版本数不变
## 2. Web 树工具
- [x] 2.1 `lib/page-tree.ts`：新增 `getDescendantIds`、`getSiblings`（web 无单测框架，由类型检查与手动冒烟覆盖）
- [x] 2.2 `workspace-context`：新增 `movePage` 动作（调用 API、刷新 pages、失败 toast）
## 3. Web 交互
- [x] 3.1 新增 `MovePageDialog`（上移/下移 + 缩进候选、含「根级」、排除自身与后代）
- [x] 3.2 桌面 `PageTree`：行内「⋯」入口打开移动对话框，仅 `canEdit` 渲染，边界项禁用
- [x] 3.3 `MobileShell` 列表复用同一入口与对话框
## 4. 文档与验证
- [x] 4.1 更新 `docs/TECH_DESIGN.md`（move 端点、环检测）、`docs/TASKS.md`（T-24 状态）
- [x] 4.2 跑 API 集成测试、typecheck；lint 无新增问题（web 既有 lint 报错均在未改动的代码行）
- [x] 4.3 手动冒烟（用户已验证）：登录 → 打开有多层页面的空间 → 上移/下移 → 移动到子级与根级 → 刷新后顺序保持 → viewer 无入口 → 尝试移入后代不可选
