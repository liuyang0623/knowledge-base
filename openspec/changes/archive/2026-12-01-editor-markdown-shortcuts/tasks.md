# Tasks

## 1. 规则与围栏语言

- [x] 1.1 盘点并确认 StarterKit / TaskItem / KbCodeBlock 已启用的 Markdown InputRule；对照 F-EDT-06 清单补齐缺口（若有）。验证：包内可说明启用集合，或单测覆盖关键触发正则/辅助函数
- [x] 1.2 `KbCodeBlock`：围栏 `` ```lang `` 触发时写入规范化 `language`（`normalizeCodeLanguage`）；无/未知 → plaintext。验证：针对 normalize + 规则辅助的单元测试通过

## 2. 文档与验收

- [x] 2.1 更新 `docs/UI_LAYOUT.md`（及 TECH/PRD 状态一句若需要）；`docs/TASKS.md` T-32 保持本 change。验证：文档与实现一致
- [x] 2.2 `pnpm --filter @kb/editor typecheck`（及 web 若有改动）；手工：`## `→标题、`- `→列表、`` ```js ``→代码块且 language=javascript；viewer 不可触发

## Workflow follow-up

- archive 前 Sync 合入 `page-editor`；T-32 标 done
