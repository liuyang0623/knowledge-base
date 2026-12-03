# Design

## Context

`apps/desktop` 仅有 README + 占位 npm scripts。TECH_SELECTION §3.3：Tauri 2；开发期加载 URL；系统开外链；不做复杂离线。Web 在 `localhost:3000`，API 另端口；Cookie 跨端细节归 T-124。

## Goals / Non-Goals

**Goals:**

- 可运行的 Tauri 2 工程 + 外链系统浏览器
- 文档与 scripts 可跟做

**Non-Goals:**

- 打包分发/签名、离线、T-124 会话矩阵

## Decisions

1. **脚手架**  
   - 在 `apps/desktop` 使用 Tauri 2（`@tauri-apps/cli`）生成/检入 `src-tauri`  
   - `devUrl` / window URL：环境变量或 `tauri.conf` 中 `http://localhost:3000`（可覆盖为局域网 IP）  
   - 不把 Next 打进 Rust 静态资源作为 MVP 必达；发布期「打静态」可 README 注明后续

2. **外链**  
   - 使用 Tauri 2 官方能力：`on_navigation` / opener plugin / `tauri-plugin-opener`（以当时稳定 API 为准）  
   - 允许在窗口内导航：应用 Web 源（localhost 或配置的 app origin）  
   - 其他 `http(s)` → `open` 系统浏览器并取消 WebView 导航

3. **Scripts**  
   - `@kb/desktop`：`dev` → `tauri dev`；`build` → `tauri build`（无工具链时非 0 退出并提示）  
   - 根目录可选：`dev:desktop` → filter desktop  
   - 文档：先 `pnpm dev`（web+api）再 `pnpm --filter @kb/desktop dev`

4. **安全**  
   - CSP / capabilities 按 Tauri 2 默认收紧；仅开放加载 Web 源与 opener  
   - 不提交密钥；示例只写 URL

5. **与 Web**  
   - 优先零改 Web；若外链只能靠 `target=_blank` 探测，壳侧拦截即可

## Risks / Trade-offs

- **[Risk] 本机无 Rust** → 文档 + 脚本失败信息；CI 可不强制编过桌面。  
- **[Trade-off] 开发期依赖外部 Next** → 符合「同一套 Web」；发布打包另议。  
- **[Risk] Cookie SameSite 在自定义 host** → T-124；本变更仅保证窗口能开 Web。

## Migration Plan

- 新增 Tauri 文件；删除占位 echo scripts。回滚：移除 `src-tauri` 恢复占位。

## Open Questions

- （无；发布静态资源路径留待后续）
