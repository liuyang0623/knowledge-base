# Design
## Context
- `comments(id, page_id, author_id, body, parent_id, created_at, updated_at)`；只有一层回复（回复的 `parent_id` 必须是根评论）。
- 评论读写都要求空间成员（含 viewer）；`GET /pages/:id/comments` 返回根评论 + `replies`。
- `CommentsPanel` 用 `api.me()` 拿 `meId`，工作区上下文有 `canEdit`（editor|admin）。
## Decisions
### 1. 状态挂在根评论上
- 新增 `resolved_at TIMESTAMP NULL`、`resolved_by_id UUID NULL REFERENCES users ON DELETE SET NULL`。
- 线程 = 根评论 + 回复，状态只记在根评论上；回复的两列始终为空。
- 不另建 `comment_threads` 表：一层回复结构下根评论就是线程，多一张表只是搬运同样的数据。将来块级评论加锚点时，锚点也挂在根评论上，状态可沿用。
### 2. 接口
- `POST /comments/:id/resolve` → `{ comment: PublicComment }`（返回根评论，不含 replies）
- `POST /comments/:id/reopen` → 同上
- 两者幂等：已解决再解决不改 `resolvedAt/resolvedBy`，返回当前状态；未解决再重新打开同理。
- 校验顺序：登录 → 评论存在且页面未软删（否则 404）→ 空间成员（否则 404，不泄露存在性）→ 是根评论（否则 400 `NOT_THREAD_ROOT`）→ 权限（否则 403 `FORBIDDEN`）。
- 为什么用两个 POST 而不是 `PATCH /comments/:id { resolved }`：评论本身暂不支持编辑，一个通用 PATCH 会让人以为能改正文；动作式接口更明确。
### 3. 权限
- 允许：根评论作者（不论角色，viewer 也可以解决/重新打开自己发起的线程）；或该空间 `editor|admin`。
- 不允许：其他 viewer。
- 服务端判定；前端用同一规则决定是否显示按钮（`thread.author.id === meId || canEdit`），只影响展示。
### 4. 回复自动重新打开
- `POST /pages/:id/comments` 带 `parentId` 且父线程已解决时，在创建回复的同一事务里把根评论的 `resolved_at/resolved_by_id` 置空。
- 理由：继续回复说明讨论没结束；若改为拒绝回复，非发起人的 viewer 既不能回复也不能重新打开，讨论就断了。
- 通知行为不变（T-92 回复通知照常发出）。
### 5. 公开字段
`PublicComment` 新增：
```ts
resolvedAt: string | null;
resolvedBy: { id: string; displayName: string } | null; // 解决人已删除账号时为 null
```
回复上恒为 `null`。列表排序不变（根评论 `createdAt asc`）。
### 6. 面板交互
- 线程卡片头部右侧：有权限时显示「解决」（未解决）。
- 默认只渲染未解决线程；存在已解决线程时，列表顶部显示一行「已解决 N 条 · 显示 / 隐藏」。
- 显示已解决时：卡片整体弱化（`opacity` + 去边框高亮），头部显示「✓ 已解决 · {resolvedBy} · {相对时间}」，有权限时显示「重新打开」；「回复」仍可用（回复后自动重新打开，刷新列表即可看到状态变化）。
- 全部线程都已解决且隐藏时：空态文案「没有未解决的评论」。
- 操作成功后重新拉取列表；失败 `toast.error`。不需要确认弹窗（可逆操作）。
## Risks
- 前端按钮判断与服务端不一致时只会出现「点了 403」，服务端仍是唯一判定；以 toast 提示。
- `prisma migrate dev` 会再次提议删除 `pages_search_text_trgm_idx`，生成迁移后必须删掉（T-25 起已记录）。
## Rollback
回滚代码；迁移 down：删除外键与两列。已有评论数据不受影响。
