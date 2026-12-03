# Proposal

## Why

Web 主能力已可登录与编辑，但 `apps/desktop` 仍是占位脚本，无法以原生窗口加载同一套 Web，也未按系统方式打开外链；PRD F-DES-01 / TECH_SELECTION §3.3 未闭合。

## What Changes

- 在 `apps/desktop` 落地 **Tauri 2** 脚手架（`src-tauri` + 配置）
- 开发期窗口加载可配置 Web 源（默认 `http://localhost:3000`）；文档说明与 `@kb/web` 联调
- 页面内/导航触发的外部 http(s) 链接 MUST 用系统浏览器打开（非应用内嵌无限外跳）
- 根/`@kb/desktop` scripts、`docs/OPS.md` / TECH_DESIGN 回写；依赖与本机 Rust 工具链说明

## Non-goals

- 复杂离线同步 / 本地 DB
- 三端 Cookie 专项验证（**T-124**）
- Capacitor 移动壳（**T-123**）
- 自动更新、代码签名上架流水线（可文档占位，非本变更必达）
- 改 Web 业务功能

## PRD 覆盖

- **F-DES-01** PC 客户端壳 + 同一套 Web（Tauri 封装）

## Capabilities

### New Capabilities

- `desktop-shell`: Tauri 桌面窗口加载 Web 与外链行为

### Modified Capabilities

- （无）

## Impact

- **apps/desktop**：Tauri 2 工程与脚本
- **docs**：OPS、TECH_DESIGN、TASKS；README
- 可选根 `package.json` 增加 `dev:desktop` 指针
- 不改 `apps/web` / API（除非为外链探测加极薄检测，优先壳侧处理）
