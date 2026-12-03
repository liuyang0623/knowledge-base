# Design

## Context

- T-30：`DocumentEditor` + autosave；无 Image 扩展。
- T-40：`presign` / `complete` / `url`；图片 MIME 白名单与 5MiB 默认上限。
- 私有桶：签名 URL 会过期，不能只把临时 URL 当唯一真相。

## Goals / Non-Goals

**Goals:** 编辑器插图上传与展示；`fileId` 稳定引用；viewer 可读；复用 T-40。

**Non-goals:** Slash、裁剪、公开 CDN、附件类型扩展。

## Decisions

### 1. TipTap Image

- 依赖 `@tiptap/extension-image`（或等价）
- 节点 attrs：`src`（当前展示 URL）、`fileId`（稳定）、`alt`（可选）
- `inline: false`（块级图，MVP）

### 2. 上传流水线（Web）

```text
pick/paste/drop → 校验 MIME/size（对齐 shared 白名单）
  → POST .../presign → PUT uploadUrl → POST .../complete
  → GET .../url → editor.chain().setImage({ src, fileId })
  → onChange → 现有 autosave
```

- 上传中：可选轻量 loading toast / 禁用重复提交；失败 `toast.error`
- 仅 `editable && canEdit` 时注册粘贴/拖放

### 3. 过期 URL 刷新

- 打开/渲染时：对带 `fileId` 的 image 节点批量或按需 `getFileUrl`，更新 `src`
- 无 `fileId` 的历史/外链 `src`：尽力展示，不强制迁移（MVP）

### 4. 入口

- 最小：工具栏「图片」按钮（隐藏 file input）+ paste/drop
- 不做 Slash（T-33）

### 5. 只读

- viewer：`editable=false`；不挂上传 handler；Image 仍渲染

### 6. 包边界

- `@kb/editor`：Image 扩展 + 可选 `onUploadImage?: (file) => Promise<{ src, fileId }>` 回调，避免 editor 包依赖 api-client
- `apps/web`：实现上传回调，注入 `PageBodyEditor` → `DocumentEditor`

## Risks / Trade-offs

- [签名过期空白图] → 打开时刷新 `fileId`  
- [大图粘贴卡顿] → 前端 size 校验 + 服务端上限  
- [CORS 直传 MinIO] → 确认 SILO/桶 CORS 允许 localhost:3000 PUT；若失败再改代理上传（本 change 优先直传）

## Migration Plan

1. editor 加 Image  
2. Web 上传钩子 + 工具栏/粘贴  
3. 刷新 src；冒烟  
4. 回写 TECH_DESIGN / TASKS / PRD F-EDT-03  

## Open Questions

- 无（桶 CORS 在实现时实测；不通则任务中加 MinIO CORS 配置）。
