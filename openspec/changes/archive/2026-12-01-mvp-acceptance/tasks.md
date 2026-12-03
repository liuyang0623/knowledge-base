# Tasks

## 1. 验收清单文档

- [x] 1.1 新增 `docs/MVP_ACCEPTANCE.md`：G1–G6（含 G5a/b/c、G6 Push 推迟）步骤、期望、结果栏、与 PRD §2.2 / OPS 交叉引用
- [x] 1.2 在 `docs/TASKS.md`、`docs/OPS.md`（或 TECH 指针）链到该清单；注明 T-133 口径裁剪（轻编辑 → T-121）

## 2. 对表执行与缺口

- [x] 2.1 实跑 G1–G4（Web）：空间树、搜索、互链/反链、评论 @、版本回滚；填写结果
- [x] 2.2 实跑 G5a/b 与 G6（站内 + 邮件 log/SMTP 可观察）；G5c / App Push 按 design 标缺口或推迟
- [x] 2.3 对阻塞项做最小补丁（若有）；无法快修的写入清单并挂 `T-##`；无代码改动则注明「仅文档/对表」

## 3. 收尾

- [x] 3.1 复核清单无空白结果栏；`docs/TASKS.md` T-133 → done（归档时亦可）；更新主链建议下一任务（如 T-130 / T-132）

## Workflow follow-up

- 归档 `mvp-acceptance` 并 sync `mvp-acceptance` 主规格
- 并行/下一：`T-130` `security-hardening` 或 `T-132` `demo-compose-seed`；轻编辑 `T-121`
