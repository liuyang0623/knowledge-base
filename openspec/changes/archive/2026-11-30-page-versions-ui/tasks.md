# Tasks

## 1. API

- [x] 1.1 shared + api-client：Version 摘要/详情类型与 GET 客户端。验证：类型可编译
- [x] 1.2 `GET /pages/:id/versions` 与 `GET .../versions/:versionId`（成员可读、非成员 404、错页 404）。验证：integration

## 2. Web

- [x] 2.1 `VersionsPanel`：列表（时间、操作者、标题）；空态；失败 toast；接入 RightRail + Mobile Sheet。验证：工作区打开版本 Tab 可见真数据
- [x] 2.2 点击条目只读预览（Dialog + 只读编辑器/渲染）。验证：可看到历史正文且不可保存回写

## 3. 文档

- [x] 3.1 更新 TECH_DESIGN / WEB_UI 或 UI_LAYOUT、TASKS T-101；typecheck/测试。验证：文档与实现一致

## Workflow follow-up

- apply 完成后归档并同步 `openspec/specs/page-versions/`
- 下一：**T-102** `page-version-rollback`
