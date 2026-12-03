# Proposal

## Why

评论 @ 与回复已可结构化存储（T-91），但业务仍不向通知中心发事件，被提及/被回复用户收不到站内通知（F-MEN-02、F-NTF-E01/E02）。应经 `createNotification` 落库，不直调邮件 SDK。

## What Changes

- 发表评论写入合法 `comment_mentions` 后，对被 @ 用户各发一条 `type=mention` 通知（跳过作者自己）
- 发表回复后，对父评论作者发 `type=comment_reply`（若父作者≠当前用户）
- 正文保存时解析 `userMention` 节点，对新增提及目标发 `mention`（跳过作者；非法/非成员忽略）
- payload 含 `spaceId` / `pageId` / `commentId?` 供既有 NotificationsMenu 深链
- 失败策略：通知写入失败不回滚评论/保存（记录日志；实现写 design）
- TECH / TASKS / PRD 回写

## Non-goals

- `page_commented`（**T-93**）
- 邮件 / Push 扇出（**T-82+**）；本变更只站内落库
- 通知偏好过滤（**T-81**；无偏好表前默认全开）
- 修改通知列表 UI（T-83 已有）

## PRD 覆盖

- **F-MEN-02** @ / 评论回复 → 通知事件
- **F-NTF-E01** 被 @
- **F-NTF-E02** 评论被回复

## Capabilities

### New Capabilities

- `mention-comment-notify`: 评论 @、回复与正文 @ 触发通知中心事件

### Modified Capabilities

- `mentions`: 去掉「本变更不发通知」约束，改为由通知中心承接扇出入口

## Impact

- **services/api**：comments POST、pages PATCH（content）调用 `createNotification`；integration
- **Web / 桌面 / 移动**：无新 UI；铃铛已可展示新类型
- shared：无需新公开 HTTP；类型已含 `mention` / `comment_reply`
