# Proposal

## Why

MVP 主路径已验收，但 PRD §7 / NF-03 要求的 XSS 出口消毒、上传与鉴权安全复查尚未作为专项闭合；编辑器外链、`dangerouslySetInnerHTML` 隐患、上传完成校验与越权回归若留空，打磨阶段风险会堆积到演示/上线。

## What Changes

- **XSS**：审计 Web/编辑器渲染路径；禁止不安全 HTML 出口；外链协议白名单（如仅 `http`/`https`）；必要时引入消毒工具或共享 sanitize 辅助
- **上传**：复查 MIME/大小、complete 校验、对象 key、读 URL 鉴权；补缺口测试或最小加固
- **鉴权**：复查并补齐上传/评论等相关越权用例（相对已有 `authz-tests`）；输出安全复查记录
- 更新 OPS/TECH 安全相关指针；不引入完整 CSP 大改除非发现阻塞缺口

## Non-goals

- 完整 WAF / 渗透测试外包报告
- 全面 CSP 生产策略定稿（可记建议，不强制本变更上线硬 CSP）
- 密码学算法更换、OAuth 大改、Rate limit 产品化
- App Push / T-132 演示种子

## Capabilities

### New Capabilities

- `security-hardening`：XSS 出口与链接安全、上传加固复查、鉴权回归的可验证安全基线（NF-03、PRD §7）

### Modified Capabilities

- `file-upload`：complete 在 HEAD 提供 Content-Type 时 MUST 与登记 MIME 一致
- `page-editor`：外链仅允许 `http`/`https`，拒绝 `javascript:` 等

## Impact

- **PRD**：NF-03、§7 XSS/上传私有化
- **Web / packages/editor**：渲染与 Link 配置可能小改
- **API**：files 校验/测试可能加强；鉴权钩子不改模型
- **文档**：OPS 或 `docs/` 安全复查节
- **无 BREAKING** 公共业务 API（拒绝非法输入行为可能更严）
