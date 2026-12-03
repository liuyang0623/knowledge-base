# Proposal

## Why

各资源路由已有零散 outsider/viewer 断言，但缺少集中、可回归的水平越权套件；NF-03 要求明确覆盖「用户 A 不能读写 B 的私有空间/资源」。

## What Changes

- 新增（或整理）integration 测试套件：跨用户/跨空间对核心 API 的否定路径（401/403/404 与产品约定一致）
- 覆盖至少：spaces、members、pages（CRUD/详情）、comments、search、files（若已落地）、notifications（仅本人）
- 约定：非成员读他人空间资源 → 404（防枚举）或 403——与现实现保持一致并写进用例注释
- 文档：TASKS T-70；必要时 TECH/OPS 一句说明如何跑套件

## Non-goals

- 改鉴权实现（除非测试暴露确凿漏洞，再开 fix change）
- 渗透/模糊测试、RBAC 矩阵 UI
- 垂直越权以外的业务功能新增

## PRD 覆盖

- **NF-03** 水平越权测试（用户 A 不能读写 B 私有空间）

## Capabilities

### New Capabilities

- `authz-tests`: 水平越权 integration 验收契约（可测场景）

### Modified Capabilities

- （无产品行为变更预期；若发现漏洞另开 fix）

## Impact

- **services/api**：测试文件为主；可能小幅抽取测试 helper
- **Web**：无
