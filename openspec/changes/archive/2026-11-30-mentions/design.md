# Design

## Context

- 评论为纯文本 `body`（T-90）；正文 TipTap 已有 `pageLink` + `@tiptap/suggestion` 模式可复用。
- F-MEN-01：结构化 mention；通知扇出在 **T-92**。见 proposal.md — Why。

## Goals / Non-Goals

**Goals:** 评论 `mentionedUserIds` 持久化 + 面板选人；正文 `userMention` 节点 + `@` 建议。

**Non-Goals:** 发通知、邮件、跨空间 @。

## Decisions

1. **评论存储**：新表 `comment_mentions (comment_id, user_id)` UNIQUE；或 `comments.mentioned_user_ids Json`。选 **join 表** 便于 T-92 查询「谁被 @」。  
   - `POST` body 增加 `mentionedUserIds?: string[]`（去重）；过滤：同空间成员、可含作者自己（忽略自己或不写——**忽略自己**）。  
   - 非法 id：**忽略**（与 page_links 跳过非法目标一致），不使整单失败。  
   - `PublicComment` 增加 `mentions: { id, displayName }[]`。

2. **正文节点**：`packages/editor` 增加 `userMention` atom（attrs: `userId`, `label`）；触发字符 `@`；候选来自空间成员列表（Web 传入，类似 `pageLinkCandidates`）。  
   - 只读 viewer 不注册 suggestion 写入。  
   - 不强制单独 mention 表 for 正文（T-92 可再解析 contentJson 或后续 sync 表）。

3. **评论 UI**：`CommentsPanel` 在输入区支持 `@` 打开成员下拉（`listSpaceMembers`）；选中后正文插入 `@DisplayName`，ids 进提交数组。展示时对 mentions 渲染为小 chip（按 ids，不依赖解析纯文本）。

4. **API**：扩展现有 comments 契约；无需新路由。成员列表已有。

5. **通知**：本变更零 `createNotification` 调用。

## Risks / Trade-offs

- **[Risk] 正文 mention 无旁路表** → T-92 解析 JSON 或另开 sync；可接受。  
- **[Risk] 评论展示名与 body 文本不同步** → 以 `mentions[]` 为准展示 chip；body 保留可读文本。  
- **[Risk] @ 与 pageLink 的 `[[` 触发并存** → 不同 char / pluginKey。

## Migration Plan

1. Prisma：`comment_mentions` + FK。  
2. 部署 API + Web/editor。  
3. 回滚：删表/扩展字段与 UI。

## Open Questions

- （无）非法 id 策略已定为忽略。
