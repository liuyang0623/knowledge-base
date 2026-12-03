## 1. 数据与契约
- [x] 1.1 Prisma：`Comment.resolvedAt DateTime?`、`resolvedById String?`（关系到 `User`，`onDelete: SetNull`；原作者关系命名为 `CommentAuthor`，不影响表结构）；生成迁移并删掉误提议的 `DROP INDEX "pages_search_text_trgm_idx"`；run migrate，迁移注释写回滚
- [x] 1.2 `packages/shared`：`PublicComment` 增加 `resolvedAt`、`resolvedBy`（`CommentResolver`）
- [x] 1.3 `lib/public-comment.ts`：输出两字段（回复恒 null）；列表查询 include `resolvedBy`
## 2. API
- [x] 2.1 `POST /comments/:id/resolve`、`POST /comments/:id/reopen`：404 / 400 `NOT_THREAD_ROOT` / 403 校验顺序、幂等
- [x] 2.2 `POST /pages/:id/comments`：回复已解决线程时同事务清空根评论解决状态
- [x] 2.3 `packages/api-client`：`resolveCommentThread`、`reopenCommentThread`
- [x] 2.4 集成测试（新文件 `comment-resolve.integration.test.ts`，6 例；原 `comments.integration.test.ts` 只有 admin/viewer，缺 editor 与第二个 viewer）：viewer 解决自己线程；editor/admin 解决与重新打开他人线程；他人 viewer 403；回复 id 400；非成员 / 不存在 / 非 UUID 404；页面软删 404；幂等保留首次值；重新打开清空；非发起人 viewer 回复自动重新打开；列表字段（根有值、回复 null）
## 3. Web
- [x] 3.1 `CommentsPanel`：权限判断（`author.id === meId || canEdit`）；「解决」「重新打开」按钮；成功重拉、失败 toast
- [x] 3.2 已解决线程默认隐藏；「已解决 N 条 · 显示/隐藏」开关；显示时弱化样式与「已解决 · 解决人 · 时间」；全部已解决时的空态
## 4. 文档与验证
- [x] 4.1 更新 `docs/TECH_DESIGN.md` §4.10（解决接口、权限、自动重新打开）、`docs/PRD.md` F-CMT-03（去掉「块级时」，标注 done；§4.2 同步）、`docs/TASKS.md` T-94（说明与状态）、`docs/UI_LAYOUT.md`（评论面板已解决区）
- [x] 4.2 跑 typecheck、API 测试；lint 不新增问题
- [x] 4.3 手动冒烟（用户已验证）：editor 发评论 → 解决 → 线程消失、计数 +1 → 显示 → 弱化与标注 → 重新打开 → viewer 登录：自己线程可解决、他人线程无按钮 → viewer 回复已解决线程后线程重新出现 → 移动 Sheet 同样表现
