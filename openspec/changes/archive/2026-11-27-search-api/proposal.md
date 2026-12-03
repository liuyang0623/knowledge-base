# Proposal

## Why

工作区已有页面与正文，但无法按关键词在空间内检索标题/正文，F-SRH-01/02 与「查找规范」场景未落地。本变更只做服务端搜索 API；UI 留给 T-61。

## What Changes

- 为页面维护可检索纯文本（标题 + 从 TipTap JSON 抽取的正文），在创建/更新正文或标题时同步
- PostgreSQL 侧用 `pg_trgm`（或等价）索引支持中文友好的模糊/包含匹配
- `GET` 空间内搜索接口：成员可按 `q` 查询未软删页面；结果含页摘要（供 T-61 跳转）
- 文档回写 T-60 / F-SRH-01/02

## Non-goals

- 搜索 UI / 跳转（**T-61**）、结果高亮（**T-62**）
- Meilisearch / ES（**T-304**）
- 跨空间全局搜索、向量检索（**T-300**）
- 评论/附件内容入索引

## PRD 覆盖

- **F-SRH-01** 关键词搜索标题与正文
- **F-SRH-02** 按空间过滤

## Capabilities

### New Capabilities

- `search`: 空间内页面关键词检索（API + 索引字段）

### Modified Capabilities

- （无）— 页面写路径会更新搜索字段，属本能力实现细节，不改 `pages` 对外需求语义

## Impact

- **services/api**：迁移（`search_text` + `pg_trgm`）、抽取/同步、搜索路由与测试
- **packages/shared**、**api-client**：查询/响应类型
- Web：本变更无 UI；桌面/移动随 T-61
