# Tasks

## 1. API 与契约

- [x] 1.1 shared：评论类型 / create schema；api-client：`listPageComments` / `createPageComment`
- [x] 1.2 路由 GET/POST `/pages/:id/comments`（成员、线程、一层回复校验）；integration：列表/发表/回复/非法 parent/非成员 404

## 2. Web 与文档

- [x] 2.1 `CommentsPanel` + RightRail / Mobile Sheet「评论」接真数据（发表根评论与回复）
- [x] 2.2 更新 `docs/TECH_DESIGN.md`、`docs/TASKS.md` T-90、`docs/PRD.md` F-CMT-01/02；typecheck/测试通过

## Workflow follow-up

- apply 完成后归档 `page-comments`，delta 同步进 `openspec/specs/page-comments/`
- 下一任务：**T-91** `mentions`
