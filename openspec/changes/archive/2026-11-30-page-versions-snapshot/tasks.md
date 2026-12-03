# Tasks

## 1. 落库

- [x] 1.1 在 `PATCH /pages/:id`：contentJson 更新与/或 draft→published 时写入 `page_versions`（同事务；同请求只一条）。验证：integration 断言行存在且字段正确
- [x] 1.2 覆盖：仅 title 不写版本；viewer 仍 403；重复 publish 已 published 不额外强制（仅 content 变才再写）。验证：测试用例

## 2. 文档

- [x] 2.1 更新 TECH_DESIGN 版本节、TASKS T-100；typecheck/测试通过。验证：文档与实现一致

## Workflow follow-up

- apply 完成后归档并同步 `openspec/specs/page-versions/`
- 下一：`T-101` `page-versions-ui`
