# Design

## Context

- `createNotification`（T-80）已是站内落库入口；类型含 `mention` / `comment_reply`。
- 评论 mentions 在 `comment_mentions`；正文 `userMention` 仅在 TipTap JSON（无旁路表）。
- 见 proposal.md — Why；偏好 T-81、邮件 T-82、page_commented T-93 不在本变更。

## Goals / Non-Goals

**Goals:** 评论 @、回复、正文新增 @ → 调用 `createNotification`；深链字段齐全；主写路径不被通知失败拖死。

**Non-Goals:** 新表、新 HTTP、偏好过滤、邮件工人、UI 改动。

## Decisions

1. **评论路径**：`POST /pages/:id/comments` 在 comment（+mentions）事务 **提交成功后**，对 `mentionUserIds` 逐个 `createNotification({ type: "mention", … })`；若有 `parentId`，再对 `parent.authorId`（≠当前用户）发 `comment_reply`。  
   - title 示例：`{authorDisplayName} 在评论中提及了你` / `{authorDisplayName} 回复了你的评论`；body 可截断评论正文。  
   - payload：`{ spaceId, pageId, commentId }`。

2. **正文路径**：`PATCH /pages/:id` 当 `contentJson` 变更时，从新旧 JSON 抽取 `type===userMention` 的 `attrs.userId`，对 **新增** id（差集）过滤：同空间成员、≠作者；再 `createNotification`。无 commentId。  
   - 替代：每次保存对全部 mention 重发 → 否决（噪声）。

3. **隔离**：通知在评论/页面写成功之后、请求返回前同步调用；单条 try/catch + log，不影响 HTTP 成功。不把 notification insert 绑进评论事务。

4. **自提及 / 重复**：评论侧已忽略作者；回复跳过 parent.authorId===self；同一次保存差集内去重。

5. **无新路由**：复用现有 comments / pages / notifications 读 API。

## Risks / Trade-offs

- **[Risk] 正文仅差集** → 删后再加会再通知；可接受。  
- **[Risk] 同步 fan-out 延迟** → MVP 人数少；队列 → T-82 同模型。  
- **[Risk] 无偏好** → 全量站内；T-81 后再过滤。

## Migration Plan

1. 部署 API；无 schema 迁移。  
2. 回滚：去掉 emit 调用即可。

## Open Questions

- （无）
