# Proposal

## Why

出链已入库（T-51），但用户仍看不到「谁链到了当前页」，G3 / F-LNK-02 未闭环。本变更提供入链查询 API，并接到桌面 RightRail「链接」页与移动 Sheet（替换占位列表）。

## What Changes

- API：成员可查询某页的反向链接（来源页摘要列表；仅未软删、同空间）
- Web：RightRail / Mobile Sheet 的「链接」面板展示真实入链；点击跳转工作区内目标页
- 空态与加载/失败反馈符合 WEB_UI（toast，无正文红字）
- 文档回写 T-52 / F-LNK-02

## Non-goals

- 断链芯片样式与提示（**T-53**）
- 评论 / 版本 Tab 真数据（T-90 / T-100）
- 出链列表（本页链出谁）——本变更只做入链「被引用」
- 跨空间反向链接

## PRD 覆盖

- **F-LNK-02** 反向链接列表（支撑 G3「被引用」展示）

## Capabilities

### New Capabilities

- （无）

### Modified Capabilities

- `page-links`: 增加反向链接查询与工作区面板展示

## Impact

- **services/api**、**packages/shared**、**packages/api-client**
- **apps/web**：`right-rail`、`mobile-shell`（及必要的数据挂钩）
- 桌面/移动随 Web；无 schema 迁移（复用 `page_links`）
