# Proposal

## Why

编辑器插图（T-41）与头像等能力依赖对象存储，但目前仅有空 `files` 表与 `.env` 占位，无预签名上传、元数据落库与 MIME/大小校验。需先落地可冒烟的上传基建（本地 MinIO / 生产 S3 兼容）。

## What Changes

- 启用 Compose MinIO + bucket 约定；API 读取 `S3_*` 签发预签名 PUT / 短时 GET
- 扩展 `files` 元数据（至少绑定 `spaceId`，便于成员鉴权读）
- API：申请上传 → 客户端直传对象存储 → 确认完成；按空间角色鉴权；限制允许 MIME 与大小
- shared / api-client 契约；最小冒烟（脚本或管理页），**不含**编辑器插图 UI（T-41）
- 回写 `OPS` / `TECH_DESIGN`：对象存储从「可选」变为 T-40 功能前置

## Non-goals

- 编辑器内图片上传并插入（**T-41**）
- 用户头像资料页（**T-12**）
- 公开 CDN、永久外链、多 part 大文件、病毒扫描
- 非图片类通用附件库 UI

## PRD 覆盖

- PRD §7 / TECH §4.4 对象存储与上传鉴权基线（为 **F-EDT-03** 铺路，本变更不声称 F-EDT-03 完成）

## Capabilities

### New Capabilities

- `file-upload`: 空间内文件预签名上传、元数据登记、鉴权读 URL，以及 MIME/大小限制

### Modified Capabilities

- （无）

## Impact

- **API / DB**：`FileObject` + `/files`（或 `/spaces/:id/files`）路由；S3 SDK
- **Infra**：本地须起 MinIO；生产配 S3 兼容 endpoint
- **shared / api-client**；Web 仅最小验证入口（可选）
- 桌面/移动随 Web，本变更不单独做壳
