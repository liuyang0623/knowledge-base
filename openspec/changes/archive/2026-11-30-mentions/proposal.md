# Proposal

## Why

评论与正文仍无法结构化 @ 用户（仅纯文本），F-MEN-01 / G4 协作未闭环；T-92 通知扇出也依赖可解析的 mention 目标。本变更只做结构化 mention 的存储与录入 UI，**不**发通知。

## What Changes

- **评论**：发表时可选 `mentionedUserIds`（须为同空间成员）；持久化 mention 关联；列表示出被 @ 用户摘要；CommentsPanel `@` 选择成员插入
- **正文**：TipTap `userMention`（或等价）节点 + `@` 建议列表（空间成员）；保存进 `contentJson`（与 pageLink 同类）
- shared / api-client / TECH 回写；文档更新 T-91、F-MEN-01
- 非法 userId（非成员/自己策略）服务端校验并跳过或 400（实现选定写 design）

## Non-goals

- @ / 回复触发通知（**T-92**）
- 邮件 / Push（T-82+）
- 跨空间 @、@全员
- 评论富文本整页编辑器（评论仍以纯文本 + 结构化 ids 为主）

## PRD 覆盖

- **F-MEN-01** 评论与正文支持 @用户（结构化）

## Capabilities

### New Capabilities

- `mentions`: 评论与正文中的结构化用户提及

### Modified Capabilities

- `page-comments`: 创建/列表携带 mention 信息（delta）

## Impact

- **services/api**：评论 create/list、可能迁移 `comment_mentions` 或 JSON 列
- **packages/editor**、**apps/web**：@ suggestion；CommentsPanel 选人
- **packages/shared**、**api-client**
