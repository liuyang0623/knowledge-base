# Agent 指南（Knowledge Base）

本文件给 Cursor / 其他编码 Agent 用。人读的完整规范以 `docs/` 为准；这里只列**必须遵守**的入口与硬约束。

## 先读哪些文档

| 主题 | 文档 |
|---|---|
| 产品意图 | `docs/PRD.md` |
| 任务与依赖 | `docs/TASKS.md`（**只用 `T-##` 编号**；Depends / 对话 / change 说明同一套号，不要另起「第 N 步」） |
| API / 数据契约 | `docs/TECH_DESIGN.md` |
| 运维与环境 | `docs/OPS.md` |
| 布局与视觉 | `docs/UI_LAYOUT.md` |
| **Web 交互与组件** | **`docs/WEB_UI.md`** |
| 变更流程 | OpenSpec：`openspec/`；propose → apply → archive |

技术变更优先走 OpenSpec；不要在未约定的情况下扩 scope。

### OpenSpec apply 收尾（必须）

每次 **apply 完成**（全部 tracked tasks 勾完）的回复末尾 MUST 包含：

1. **前端验证路径**：从打开 Web 到可观察到行为的具体步骤（URL/页面/操作）；若本变更纯后端、前端无可视变化，写明「前端无新 UI」以及等价验证方式（如：编辑保存 → 查库 / 跑 integration test / 等 T-xx 面板）。
2. **建议下一任务**：给出 `docs/TASKS.md` 中的 **`T-##` 编号**（及简短 change 名）；优先 P0 主链 `→` 行，勿另起「第 N 步」。

## 硬约束（摘要）

1. **鉴权在服务端**：空间角色 `admin|editor|viewer` 必须在 API 校验，不信任前端。
2. **Web 确认弹窗**：禁止 `window.confirm` / `alert` / `prompt`；破坏性操作使用 `ConfirmDialog`（见 `docs/WEB_UI.md`、`apps/web/src/components/ui/confirm-dialog.tsx`）。
3. **Web 操作反馈**：API/操作提示用 `toast`（`message-toast`），**禁止**在页面正文插红色错误段落；确认失败默认关弹窗 + `toast.error`（见 `docs/WEB_UI.md`）。
4. **共享契约**：Zod / 类型放 `packages/shared`；HTTP 客户端放 `packages/api-client`；不要在 `apps/web` 里复制一套 schema。
5. **密钥**：只写 env 示例，不提交真实凭据。
6. **语言**：OpenSpec 产物默认中文；代码标识符与 API 字段用英文。

## 仓库地图

- `apps/web` — Next.js 主 UI（桌面/移动壳加载同一套）
- `services/api` — Fastify + Prisma
- `packages/shared`、`api-client`、`editor`、`ui`

## 不要做的事

- 不要把 `docs/WEB_UI.md` 的约定只写进聊天；改行为时同步改文档与实现。
- 不要改写 `apps/web/AGENTS.md` 里 Next 自动维护的块（`nextjs-agent-rules`）；项目级约定写在本文件或 `docs/`。
