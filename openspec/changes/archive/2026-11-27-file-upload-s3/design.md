# Design

## Context

- Prisma 已有 `FileObject`（`files`），无 `spaceId`、无业务路由。
- Compose 已声明 `minio`；OPS 现为可选；`.env.example` 已有 `S3_*`。
- T-40 交付上传基建；插图 UI = T-41；头像 = T-12。

## Goals / Non-Goals

**Goals:** MinIO/S3 预签名 PUT + 元数据 + MIME/大小限制 + 成员鉴权读；空间维度 ACL。

**Non-goals:** 编辑器插入、头像、公开桶、multipart、病毒扫描。

## Decisions

### 1. 空间绑定与表结构

- `files` 增加 `space_id`（FK → spaces，级联或限制删除按现有空间策略）
- 可选：`status` `pending|ready`（申请时 pending，完成 → ready）
- `key` 建议：`spaces/{spaceId}/{fileId}/{filename}` 或 uuid 路径，避免猜测枚举

### 2. 角色

| 操作 | 最低角色 |
|---|---|
| 申请上传 / 完成确认 | editor 或 admin |
| 获取读 URL | 任意空间成员（含 viewer） |

复用 `requireSpaceEditor` / `requireSpaceMember`。

### 3. API（草案）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/spaces/:spaceId/files/presign` | body: `{ mimeType, sizeBytes, filename? }` → `{ fileId, key, uploadUrl, headers?, expiresAt }` |
| POST | `/files/:fileId/complete` | 确认直传完成；校验后 `ready` |
| GET | `/files/:fileId/url` | 短时读 URL `{ url, expiresAt }` |

错误：`400 INVALID_MIME` / `FILE_TOO_LARGE`、`403 FORBIDDEN`、`404 NOT_FOUND`、`503 STORAGE_UNAVAILABLE`（S3 未配置/不可达，可选）。

### 4. 限制（可 env 覆盖）

- MIME 白名单：`image/jpeg|png|gif|webp`（T-40 以图片为主，够 T-41）
- `S3_MAX_UPLOAD_BYTES` 默认 `5242880`（5 MiB）
- 预签名 TTL：上传 ~5–15 min；读 ~5–15 min

### 5. 客户端直传

```text
presign → HTTP PUT uploadUrl (Content-Type = mime) → complete → url
```

API 进程不接大 body（避免压垮 Node）。

### 6. Infra / OPS

- 开发：`docker compose up -d minio`；首次确保 bucket `S3_BUCKET` 存在（启动脚本或 API bootstrap）
- 文档：T-40 起 MinIO 为上传功能前置，非「认证可不起」

### 7. SDK

- `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`
- `S3_FORCE_PATH_STYLE=true` 适配 MinIO

### 8. 冒烟

- API 集成测试：可用 mock S3 或测试环境 MinIO；至少校验鉴权与 MIME/大小拒绝
- 可选 Web：极简「选图 → 上传 → 显示读 URL」页，非产品必交付；优先 API + 脚本

## Risks / Trade-offs

- [仅校验声明的 size/MIME] → complete 时 HEAD 对象复核；恶意改 Content-Type 风险留 T-130  
- [无 spaceId 的旧空表] → 迁移加列；无生产数据则直接加  
- [MinIO 镜像拉取失败] → OPS 写明；T-40 验证依赖可用存储  

## Migration Plan

1. 迁移 `space_id`（+ `status`）  
2. 配置 S3 + 起 MinIO + 建桶  
3. 部署路由与 client  
4. 回滚：下线路由；桶内对象可保留  

## Open Questions

- 无（读是否经 API 代理：选定短时签名 URL，不代理流）。
