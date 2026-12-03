# Tasks

## 1. 评论触发

- [x] 1.1 抽取/复用 helper：安全调用 `createNotification`（try/catch + log）；评论 POST 成功后对 mentions 发 `mention`、对父作者发 `comment_reply`；integration 覆盖
- [x] 1.2 自提及/自回复不发；验证 comments + notifications 集成测试通过

## 2. 正文触发与文档

- [x] 2.1 页面 contentJson 保存时解析 `userMention` 差集并发 `mention`；过滤非成员/自己；pages 相关测试或 comments 旁路用例
- [x] 2.2 更新 TECH_DESIGN / TASKS T-92 / PRD；typecheck 通过

## Workflow follow-up

- apply 完成后归档 `mention-comment-notify`，同步 `openspec/specs/mention-comment-notify/` 与 `mentions`
- 下一任务：并行 **T-81** `notification-preferences`，或 **T-93** `page-commented-notify`（按主链优先级）
