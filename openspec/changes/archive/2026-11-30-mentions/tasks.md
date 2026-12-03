# Tasks

## 1. 数据与评论 API

- [x] 1.1 Prisma `comment_mentions` 迁移；shared：`mentionedUserIds` / `mentions` 类型；create/list 契约
- [x] 1.2 POST 校验过滤成员并写入 mention；GET 带出 mentions；integration 覆盖

## 2. UI / 编辑器与文档

- [x] 2.1 CommentsPanel：`@` 成员选择 + 提交/展示 mentions
- [x] 2.2 TipTap `userMention` + `@` suggestion（空间成员）；只读禁用写入
- [x] 2.3 更新 TECH_DESIGN / TASKS T-91 / PRD F-MEN-01；typecheck/测试通过

## Workflow follow-up

- apply 完成后归档 `mentions`，同步 `openspec/specs/mentions/` 与 `page-comments`
- 下一任务：**T-92** `mention-comment-notify`
