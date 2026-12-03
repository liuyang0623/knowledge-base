# Proposal

## Why

协作闭环（评论、@、邮件）依赖统一的通知中心：业务只发「通知事件」，站内记录先落库，再由后续渠道扇出。表已在骨架迁移中，但无写入服务与读写 API，F-NTF-01 / F-ACC-03 未落地，T-83/T-90/T-92 无法接真。

## What Changes

- 服务端 `emitNotification`（或等价）：按接收用户同步写入 `notifications`（type / title / body / payload 深链字段）；为 T-82 预留「入队」接口形状，本变更不接 Redis/邮件
- 登录用户 API：列表、未读数、单条已读、全部已读
- `packages/shared` + `api-client` 契约；integration 覆盖读写与鉴权
- 文档回写 T-80 / F-NTF-01 / F-ACC-03；TECH_DESIGN 通知节落地

## Non-goals

- 通知偏好读写（**T-81**；表可存在但不暴露本变更 API）
- 邮件 / Redis worker（**T-82**）
- Web 通知中心 UI / 顶栏未读（**T-83**）
- 评论/@ 业务触发（**T-90**–**T-92**）；本变更可提供测试用写入路径（服务函数 + integration 直调）
- SSE / 实时推送、Web Push、App Push

## PRD 覆盖

- **F-NTF-01** 通知中心实体：列表、未读、已读、跳转深链
- **F-ACC-03** 站内通知列表、未读数、标记已读（API 层；UI → T-83）
- 为 **F-NTF-E*** 事件类型预留 `type` 字符串约定（实现写入时校验常用枚举）

## Capabilities

### New Capabilities

- `notifications`: 站内通知落库与用户读写 API

### Modified Capabilities

- （无）

## Impact

- **services/api**：通知服务、路由、测试（复用已有 `notifications` 表，通常无需新迁移）
- **packages/shared**、**api-client**
- Web：本变更无 UI
