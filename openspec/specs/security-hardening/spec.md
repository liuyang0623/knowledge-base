# security-hardening Specification

## Purpose

固定 MVP 安全打磨基线：对外展示无危险 HTML、编辑器外链协议可控、上传与读 URL 鉴权可复查、水平越权回归可重复执行并留下记录。（PRD NF-03、§7）

## Requirements

### Requirement: No unsafe HTML sinks in product UI

Web UI MUST NOT 使用未消毒的 HTML 字符串注入（如对用户可控内容使用 `dangerouslySetInnerHTML`）。评论、通知标题/正文、页面标题等用户文本 MUST 以安全文本节点（或等价转义）渲染。若引入 HTML 出口，MUST 经明确消毒库处理后再输出。（PRD §7 XSS）

#### Scenario: Comments render as text

- **WHEN** 评论正文含 `<script>` 或 HTML 标签字符串
- **THEN** UI 显示为字面文本（或消毒后无脚本执行），页面不执行该脚本

#### Scenario: Audit finds no raw user HTML sink

- **WHEN** 对 `apps/web`（及共享 UI 包）执行 XSS 出口审计
- **THEN** 结果记录在安全复查文档；发现的不安全出口 MUST 在本变更修复或登记推迟任务

### Requirement: Security review record

仓库 MUST 提供本次安全复查的简要记录（可在 `docs/` 或 OPS 章节）：覆盖 XSS、上传、鉴权三项结论与残余风险。（PRD NF-03）

#### Scenario: Operator reads review notes

- **WHEN** 打开安全复查文档/章节
- **THEN** 可见 XSS / 上传 / 鉴权的通过或缺口说明，且缺口挂 `T-##` 或本变更修复说明

### Requirement: Authz regression remains green

水平越权相关 integration 测试（含 spaces/pages/comments/notifications，以及已落地的 files 否定路径）MUST 在有 DATABASE_URL 时可运行并通过；本变更 MUST 记录执行结果。若发现缺失的否定路径且可快补，MUST 补测。（PRD NF-03；依赖 `authz-tests`）

#### Scenario: Authz suite run recorded

- **WHEN** 执行者运行 API authz/files 相关 integration 测试且数据库可用
- **THEN** 用例通过（或仅无 DB 时明确 skip），结果写入复查记录
