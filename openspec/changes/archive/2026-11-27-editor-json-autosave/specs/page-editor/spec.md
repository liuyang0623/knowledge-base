# Spec Delta

## Purpose

在空间工作区编辑页面正文：Tiptap 块编辑、JSON 读写持久化、防抖自动保存与失败可见提示（F-EDT-01/04、NF-02/05）。

## ADDED Requirements

### Requirement: Edit page body with basic blocks

系统 MUST 在工作区为有写权限的成员提供基于 Tiptap 的正文编辑器，支持至少：段落、标题（1–3）、粗斜体、有序/无序列表、待办列表、代码块、引用、分割线、基础链接。文档 MUST 以 Tiptap JSON（`contentJson`）为源。（PRD F-EDT-01）

#### Scenario: Editor loads existing JSON

- **WHEN** 成员打开已有 `contentJson` 的页面且角色为 editor/admin
- **THEN** 编辑器渲染该 JSON 并可编辑

#### Scenario: Empty document editable

- **WHEN** 页面 `contentJson` 为空对象或等价空文档
- **THEN** 编辑器显示可输入的空文档（可有 placeholder）

### Requirement: Autosave contentJson with debounce

系统 MUST 在编辑器内容变更后防抖（建议 500–1500ms）调用已有页面更新接口持久化 `contentJson`。MVP 冲突策略为后写覆盖，不要求乐观锁字段。（PRD F-EDT-04、NF-05）

#### Scenario: Debounced save succeeds

- **WHEN** editor/admin 停止输入超过防抖间隔
- **THEN** 系统将最新 JSON 写入服务端并更新保存状态为成功（或「已保存」类反馈）

#### Scenario: Rapid typing does not spam API

- **WHEN** 用户连续快速输入
- **THEN** 在防抖窗口内不应为每一次击键都发出保存请求

### Requirement: Visible save failure and retry

系统 MUST 在自动保存失败时给出可见提示（toast 或保存状态区），并允许用户触发重试（显式按钮或再次编辑触发）。不得仅静默失败。（PRD NF-02；WEB_UI toast 约定）

#### Scenario: Network or API error on save

- **WHEN** 自动保存请求失败
- **THEN** 用户看到失败提示，且可再次尝试保存

### Requirement: Viewer cannot persist edits

系统 MUST NOT 让 `viewer` 成功将正文写入服务端。工作区对 viewer MUST 以只读方式展示正文（`editable=false`），或隐藏编辑能力。（PRD F-EDT-07 基线；完整只读文案可留 T-31）

#### Scenario: Viewer opens page

- **WHEN** viewer 打开工作区页面
- **THEN** 正文只读展示；即使客户端被篡改，API 仍拒绝其 PATCH 正文（403）
