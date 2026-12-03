# Proposal

## Why

移动断点 Web（T-120）已可用，但 `apps/mobile` 仍是占位脚本，无法以 Capacitor WebView（或等价原生壳）加载同一套 Web；F-MOB-01 / F-SYNC-01 的「移动客户端载体」与 TECH_SELECTION §3.4 未闭合。Push 插件属二期（T-204），本变更只上壳。

## What Changes

- 在 `apps/mobile` 落地 **Capacitor 7** 脚手架（`capacitor.config`、iOS/Android 工程或可生成路径、scripts）
- 开发期加载可配置 Web 源（默认 `http://localhost:3000` 或局域网 IP；模拟器/真机说明）
- 壳 MUST NOT 另写业务 UI；浏览/搜索/评论走同一 Web（`MobileShell`）
- 文档允许 **PWA / 窄视口浏览器** 作为无原生工具链时的验证路径；正式壳以 Capacitor 为准
- README / OPS / TECH_DESIGN / TASKS 回写；无工具链时脚本提示清晰

## Non-goals

- App Push / 原生推送插件（**T-204**、F-MOB-03）
- 三端 Cookie 专项矩阵（**T-124**）
- 移动端轻编辑专项（**T-121**）
- 上架签名、商店流水线
- 改 Web 业务功能（除非壳必需的极薄适配，如 `viewport` / safe-area 已有则不动）

## PRD 覆盖

- **F-MOB-01**（移动载体：Capacitor 包装同一 Web）
- **F-SYNC-01**（同一后端；会话细节 → T-124）

## Capabilities

### New Capabilities

- `mobile-native-shell`: Capacitor（或文档化的 PWA 验证路径）加载同一 Web

### Modified Capabilities

- （无）

## Impact

- **apps/mobile**：Capacitor 工程与 scripts
- **docs**：OPS、TECH_DESIGN、TASKS、README
- 可选根 `dev:mobile`；不改 API
