# file-upload Specification

## Purpose

空间内对象存储上传基建：预签名直传、元数据登记、MIME/大小限制与成员鉴权读 URL（PRD §7、TECH §4.4；为 F-EDT-03 铺路）。

## Requirements

### Requirement: Presigned upload for space members with write role

系统 MUST 允许空间 `editor` 或 `admin` 申请预签名上传 URL，将对象直传至 S3 兼容存储，并在完成后登记文件元数据（至少：`id`、`spaceId`、`key`、`mimeType`、`sizeBytes`、`uploadedById`、`createdAt`）。`viewer` 与非成员 MUST NOT 获得写预签名。（PRD §7；TECH §4.4）

#### Scenario: Editor requests upload URL

- **WHEN** 已登录的 editor/admin 对某空间请求上传，且声明的 MIME 与预期大小在允许范围内
- **THEN** 系统返回短时有效的预签名 PUT（或等价上传）URL、对象 `key` 与文件 `id`（或确认所需令牌）

#### Scenario: Viewer cannot upload

- **WHEN** viewer 或非成员请求上传预签名
- **THEN** 系统拒绝（403 或 404，与现有空间鉴权风格一致）

### Requirement: MIME and size limits enforced

系统 MUST 在签发预签名前校验客户端声明的 MIME 与大小；超出白名单或上限 MUST 拒绝。MVP 默认允许常见图片类型（如 `image/jpeg`、`image/png`、`image/gif`、`image/webp`），大小上限可配置（建议默认 ≤ 5 MiB）。不得仅依赖前端限制。

#### Scenario: Disallowed MIME rejected

- **WHEN** 请求的 MIME 不在白名单
- **THEN** 系统返回 400，且不签发上传 URL

#### Scenario: Oversized request rejected

- **WHEN** 声明的 `sizeBytes` 超过配置上限
- **THEN** 系统返回 400，且不签发上传 URL

### Requirement: Authenticated short-lived read URL

系统 MUST 为该空间成员（含 viewer）提供获取短时签名读 URL（或经 API 代理的等价读）的能力，用于私有对象访问。非成员 MUST NOT 读取。对象默认不得设为永久公开 ACL。

#### Scenario: Member gets read URL

- **WHEN** 空间成员请求已登记文件的读访问
- **THEN** 系统返回短时有效的读 URL（或可读响应），过期后不可用

#### Scenario: Non-member denied

- **WHEN** 非该空间成员请求读 URL
- **THEN** 系统拒绝（403 或 404）

### Requirement: Upload completion recorded

系统 MUST 在客户端直传成功后，通过确认接口（或等价机制）将元数据标记为可用，并校验对象存在且声明的大小与对象一致；当存储 HEAD 返回 Content-Type 时，MUST 与登记的 MIME 一致（忽略大小写与多余参数时可比对 type/subtype），不一致 MUST 拒绝并不得标为可用。未确认的残留申请不得被当作可引用资源用于编辑器（T-41）。（PRD §7；TECH §4.4）

#### Scenario: Complete after PUT

- **WHEN** 持有有效上传上下文的 editor/admin 在 PUT 成功后调用完成接口，且对象存在、大小与 MIME（若可得）匹配
- **THEN** 文件记录变为可用，后续成员可读

#### Scenario: Complete rejects MIME mismatch when head provides type

- **WHEN** 完成确认时存储 HEAD 报告的 Content-Type 主类型与登记 `mimeType` 不一致
- **THEN** 系统返回 400 类错误，文件不得变为 `ready`
