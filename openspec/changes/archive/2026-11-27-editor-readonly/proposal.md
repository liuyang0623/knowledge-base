# Proposal

## Why

T-30 已让 `viewer` 无法写出正文，但只读体验仍弱（仅「· 只读」小字）。需按 F-EDT-07 打磨：角色可见、无编辑仿造、桌面/移动一致，避免只读用户误以为能改。

## What Changes

- 工作区对 `viewer` 展示明确只读提示（横幅/徽章），隐藏标题输入与保存/重试控件
- 正文 `editable=false` 保持；确保无法触发 autosave（已有）并复核侧栏新建等写入口已隐藏
- TopBar 或内容区展示当前空间角色（至少 viewer 可见）
- 可选：管理页 `/pages` 对 viewer 的只读说明对齐
- 文档标明 F-EDT-07 已闭环（相对 T-30 基线）

## Non-goals

- 编辑/预览模式切换（非本 PRD 项）
- 水印、禁止复制、截屏防护
- 页面级 ACL（仍为空间角色）
- Slash / Markdown / 图片上传

## PRD 覆盖

- **F-EDT-07** 只读模式（viewer）

## Capabilities

### New Capabilities

- （无；在现有编辑能力上强化只读 UX）

### Modified Capabilities

- `page-editor`: 将「Viewer cannot persist edits」从基线提升为完整只读体验要求

## Impact

- **Web**：`PageBodyEditor`、工作区壳（TopBar/移动头）；可能小改 `workspace-context` 暴露 `role`
- **API**：无契约变更（鉴权已有）
- 桌面/移动同 Web
