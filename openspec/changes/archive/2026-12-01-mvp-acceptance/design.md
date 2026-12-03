# Design

## Context

- Depends 已完成：T-52 反链、T-61 搜索 UI、T-92 @/评论通知、T-102 回滚、T-124 三端 Cookie。
- PRD §2.2 G1–G6 为产品成功标准；实现分散在多 caps，缺统一验收文档与一次对表。
- G5 文案含「轻编辑」，但 F-MOB-02 / T-121 为 P1 且非 T-133 Depends → 需口径裁剪。
- G6 二期 App Push 已在 PRD 标明；MVP = 站内 + 邮件。

## Goals / Non-Goals

**Goals:**

- 可勾选的 `docs/MVP_ACCEPTANCE.md`（或等价）+ 一次实跑记录
- 阻塞 G1–G4 / G5 登录浏览 / G6 站内+邮件 的小缺口就地修
- 缺口/推迟可追溯到 `T-##`

**Non-Goals:**

- T-121 完整轻编辑、T-130 全面安全审计、T-132 种子演示环境、Push 全链路

## Decisions

### 1. 验收文档位置

- **选定**：新建 `docs/MVP_ACCEPTANCE.md`，TASKS / OPS 链到该文；PRD §2.2 保持标准定义，不把长步骤表塞进 PRD。
- **备选**：只写 OPS 附录 — 验收专文更清晰。落选。

### 2. G5 口径（轻编辑）

| 子项 | MVP 本变更通过条件 |
|---|---|
| Web 完整主路径 | 必须通过（覆盖 G1–G4 操作面） |
| PC/移动 登录 + 浏览同账号数据 | 必须通过（T-122/T-123/T-124） |
| PC/移动 轻编辑 | **允许记缺口 → T-121**；不因此将 G5 整项判失败 |

在清单用「G5a Web / G5b 壳登录浏览 / G5c 轻编辑」三行，避免二元误判。

### 3. G6 口径

- 站内：通知中心可见 @/回复类通知。
- 邮件：`AUTH_EMAIL_DRIVER=log` 时工人/API 日志可观察即算开发验收通过；生产 SMTP 在 OPS 生产清单，不强制本机真发。
- App Push：明确推迟 T-200+。

### 4. 缺口关闭策略

- **P0 阻塞且 <1 小时可修** → 本变更 tasks 修。
- **否则** → 清单「推迟」+ TASKS 指针；不新开大 scope。
- 发现与主 spec 不符的行为：优先修实现；改 spec 需单独说明。

### 5. 验证方式

- 以手动清单为主；已有集成测不替代 G* 端到端对表。
- 壳：有 SDK 则 Tauri/Capacitor；否则窄视口 + 文档等价（与 T-124 一致），在清单注明所用路径。

## Risks / Trade-offs

- [G5 与 PRD 字面「轻编辑」不完全一致] → 清单显式裁剪 + 指向 T-121；归档时在 summary 提及
- [邮件仅 log 被质疑] → 文档区分开发可观察 vs 生产 SMTP
- [对表中冒出大洞] → 暂停扩 scope，拆新 change
- [清单腐烂] → TASKS T-133 done 时要求结果栏填完；后续回归可复制章节

## Migration Plan

- 无 schema 迁移。
- 文档新增；回滚即删/还原 `MVP_ACCEPTANCE.md` 与小补丁。

## Open Questions

- 无（G5/G6 口径已在本 design 拍板；若产品坚持 G5c 阻塞 MVP，则先 apply T-121 再标 T-133 通过）。
