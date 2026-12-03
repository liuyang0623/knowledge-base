# Spec Delta: desktop-shell

## Purpose

以 Tauri 2 原生窗口加载与浏览器相同的 Knowledge Base Web，并按系统方式处理外部链接。（PRD F-DES-01、TECH_SELECTION §3.3）

## ADDED Requirements

### Requirement: Desktop window loads the Web app

桌面客户端 MUST 在主窗口加载同一套 Web UI（开发期指向可配置的本地/远程 Web 源，默认本地开发 URL）。用户 MUST 能在窗口内完成登录与打开工作区等主路径（依赖 Web 与 API 已可用）。壳 MUST NOT 再维护一份独立业务前端。（PRD F-DES-01）

#### Scenario: Dev window opens Web

- **WHEN** 开发者按文档启动桌面壳且 Web 开发服可用
- **THEN** 主窗口显示 Web 应用（非空白占位页）

#### Scenario: Same product surface

- **WHEN** 用户在桌面壳中浏览空间与页面
- **THEN** 交互与能力来自同一 Web 实现，而非桌面专用业务 UI

### Requirement: External links open in the system browser

当 Web 内容请求打开应用源之外的 `http`/`https` 外链时，桌面壳 MUST 使用操作系统默认浏览器打开，MUST NOT 在 Tauri 窗口内无限制地导航到任意外站（应用自身源与必要的认证回调域除外，具体允许列表在 design 写明）。（PRD F-DES-01、TECH_SELECTION §3.3）

#### Scenario: User clicks external https link

- **WHEN** 用户在桌面壳内点击指向外部站点的 https 链接
- **THEN** 系统浏览器打开该 URL，壳内主窗口仍停留在应用 Web

### Requirement: Documented run and toolchain

仓库 MUST 提供桌面壳启动说明（Rust/Tauri 本机依赖、与 `pnpm` Web/API 联调顺序、配置 Web 源的环境变量或配置项）。无工具链时脚本或文档 MUST 明确失败原因，避免静默 `echo` 成功假象。（PRD F-DES-01、OPS）

#### Scenario: Fresh machine follows docs

- **WHEN** 开发者按 OPS/README 安装依赖并启动
- **THEN** 能获知所需工具链步骤，并在满足条件后启动壳
