# Tasks

## 1. API

- [x] 1.1 shared/api-client：`restorePageVersion`（及必要时响应类型）。验证：类型可编译
- [x] 1.2 `POST /pages/:id/versions/:versionId/restore`（editor 双快照 + 写页 + 出链；viewer 403；非成员/错 version 404）。验证：integration

## 2. Web

- [x] 2.1 `VersionsPanel` 预览：可编辑角色「回滚」+ `ConfirmDialog`；成功刷新正文/列表 + toast；失败关确认 + toast。验证：工作区回滚可见

## 3. 文档

- [x] 3.1 更新 TECH_DESIGN / WEB_UI 或 UI_LAYOUT、TASKS T-102；typecheck/测试。验证：文档与实现一致

## Workflow follow-up

- apply 完成后归档并同步 `openspec/specs/page-versions/`
- 下一：按 TASKS 主链（如 T-120 / 其他 P0）或 T-103（P2）
