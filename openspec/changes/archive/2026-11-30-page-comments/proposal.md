# Proposal

## Why

工作区 RightRail / 移动 Sheet「评论」仍为占位，无法发表或查看整页评论与回复，G4 / F-CMT-01/02 未落地。`comments` 表已在骨架中；通知中心（T-80）已就绪，本变更先打通评论读写与 UI，@ 与通知触发留给 T-91/T-92。

## What Changes

- API：按页列出评论（含回复线程）、发表根评论与回复；空间成员可读可写；鉴权服务端强制
- Web：RightRail「评论」Tab + 移动 Sheet 评论面板接真数据；空态/失败 toast（WEB_UI）
- shared + api-client 契约；integration 覆盖鉴权与线程
- 文档回写 T-90、F-CMT-01/02、TECH_DESIGN

## Non-goals

- 结构化 @（**T-91**）、评论→通知事件（**T-92**）
- 块级锚点 / 已解决（**T-94**）
- 评论编辑/删除（可后续；MVP 仅发表与列表）
- 评论内富文本编辑器（MVP 纯文本或多行文本即可）

## PRD 覆盖

- **F-CMT-01** 发表评论与回复（整页锚点）
- **F-CMT-02** 评论列表按时间聚合（线程：根按时间，回复挂在父下）

## Capabilities

### New Capabilities

- `page-comments`: 整页评论 API 与工作区面板

### Modified Capabilities

- （无）

## Impact

- **services/api**：评论路由与测试（复用 `comments` 表）
- **packages/shared**、**api-client**
- **apps/web**：`right-rail`、`mobile-shell` 评论面板
