# Proposal

## Why

主链能力（空间树、搜索、链接、协作、版本、三端会话）已分别交付，但 PRD §2.2 的 G1–G6 尚无统一对表与可勾选验收记录，缺口与已知推迟项易被遗忘，无法宣称 MVP 验收闭合。

## What Changes

- 建立 **G1–G6 验收清单**（可执行步骤 + 通过/缺口/推迟）并对现网路径跑通记录
- **关闭本变更范围内可修的 P0 缺口**（小修/文档/配置）；大项另立 change，不扩 scope
- 明确 G5「轻编辑」、G6「App Push」与 Depends 外任务（如 T-121 / T-200+）的验收口径
- 更新 `docs/TASKS.md` / 必要时 PRD 勾选或验收附录指针

## Non-goals

- 不实现移动深编辑或完整 T-121 轻编辑产品（除非验收发现「零编辑入口」级阻塞且可最小修补）
- 不做 App Push / Web Push（G6 MVP = 站内 + 邮件）
- 不替代 T-130 安全 hardening、T-132 演示种子的完整交付（可引用为并行/后续）
- 不改鉴权模型或新开业务 API 大功能

## Capabilities

### New Capabilities

- `mvp-acceptance`：PRD §2.2 G1–G6 的可验证验收契约、记录与缺口处置规则

### Modified Capabilities

- （无）不修改既有能力行为契约；缺口修复若触及某能力，以最小补丁实现并在 tasks 标明，规格仍以主 specs 为准

## Impact

- **PRD**：§2.2 G1–G6；关联已交付 F-*（空间/树/搜索/链接/评论/@/版本/通知/三端）
- **文档**：新增或扩充验收清单（如 `docs/MVP_ACCEPTANCE.md` 或 OPS 附录）
- **Web / Desktop / Mobile**：以手动验收为主；仅对阻塞 G* 的小问题改代码
- **无 BREAKING** API
