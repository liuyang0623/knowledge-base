# Proposal

## Why

T-40 已提供预签名上传与鉴权读 URL，但编辑器尚无图片块与上传插入路径，无法满足 F-EDT-03。需在工作区把选图/粘贴/拖放接到 T-40，并把图片写入 `contentJson`。

## What Changes

- `@kb/editor` 增加 TipTap Image 扩展；支持插入后展示
- Web 工作区：editor/admin 可通过工具栏或粘贴/拖放上传图片（走 presign → PUT → complete → 读 URL），插入后随自动保存持久化
- 正文中图片以可刷新的私有对象引用为主（`fileId` + 展示用 `src`），避免仅存过期签名 URL
- viewer 只读渲染图片（可用成员读 URL）；无上传入口
- 失败用 toast（WEB_UI）；文档回写 T-41 / F-EDT-03

## Non-goals

- Slash 命令插图（**T-33**）
- 图片裁剪、多图相册、图床公开 CDN
- 非图片附件、头像（**T-12**）
- 改动预签名 API 契约（除非发现缺字段）

## PRD 覆盖

- **F-EDT-03** 图片上传并插入

## Capabilities

### New Capabilities

- （无）

### Modified Capabilities

- `page-editor`: 增加图片块与上传插入体验；与现有自动保存/只读共存
- `file-upload`: 若仅消费现有 API 可无 delta；有行为缺口再补（默认不改）

## Impact

- **packages/editor**、**apps/web**（PageBodyEditor / 上传钩子）
- **api-client** 已有文件方法则复用
- 桌面/移动随 Web
