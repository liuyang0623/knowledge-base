# Spec Delta: mobile-native-shell

## Purpose

以 Capacitor WebView（MVP）加载与浏览器相同的 Knowledge Base Web，使移动端主路径（浏览、搜索、评论）可在原生壳内运行；无原生工具链时允许用 PWA/窄视口浏览器按文档验证同一 Web。（PRD F-MOB-01、F-SYNC-01、TECH_SELECTION §3.4）

## ADDED Requirements

### Requirement: Native shell loads the Web app

移动客户端壳 MUST 加载同一套 Web UI（开发期指向可配置的 Web 源）。用户 MUST 能在壳内完成登录与打开工作区等主路径（依赖 Web/API 可用）。壳 MUST NOT 维护独立业务前端。（PRD F-MOB-01）

#### Scenario: Dev shell opens Web

- **WHEN** 开发者按文档启动 Capacitor 壳（或模拟器）且 Web 源可达
- **THEN** WebView 显示 Web 应用（非永久占位页）

#### Scenario: Same product surface

- **WHEN** 用户在壳内使用列表、搜索、评论等
- **THEN** 能力来自同一 Web 实现（含 `MobileShell` 断点行为）

### Requirement: Documented run paths including PWA fallback

仓库 MUST 提供：Capacitor 初始化/联调步骤、Web 源配置（含真机访问本机需局域网 IP 等说明），以及在无 Xcode/Android SDK 时用浏览器窄视口或 PWA 验证移动布局的路径。无工具链时脚本 MUST 明确失败原因，避免静默 `echo` 成功。（PRD F-MOB-01、OPS）

#### Scenario: Follow docs without native SDK

- **WHEN** 开发者暂无原生工具链
- **THEN** 文档仍说明如何用浏览器/`MobileShell` 验证移动体验，并标明 Capacitor 为正式壳目标

### Requirement: No Push in this change

本能力 MUST NOT 要求集成推送插件或注册 device token；Push 留待后续变更。（PRD F-MOB-03 二期）

#### Scenario: Shell runs without push plugins

- **WHEN** 仅完成本变更
- **THEN** 应用可启动并加载 Web，且不依赖 Push SDK 配置
