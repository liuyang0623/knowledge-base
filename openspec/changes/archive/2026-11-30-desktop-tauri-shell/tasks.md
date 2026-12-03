# Tasks

## 1. Scaffold

- [x] 1.1 在 `apps/desktop` 初始化 Tauri 2（`src-tauri`、conf、依赖）；开发窗口默认加载 `http://localhost:3000`（可配置）。验证：有工具链时 `pnpm --filter @kb/desktop dev` 能开窗见 Web
- [x] 1.2 外链：非应用源的 http(s) 用系统浏览器打开。验证：壳内点外链不整页跳走

## 2. DX / 文档

- [x] 2.1 更新 `@kb/desktop` scripts/README、根脚本（若需要）、OPS / TECH_DESIGN / TASKS T-122；无 Rust 时错误提示清晰。验证：按文档可复现联调步骤

## Workflow follow-up

- apply 完成后归档并同步 `openspec/specs/desktop-shell/`
- 下一：可并行 **T-123** / **T-130** / **T-132**；会话 **T-124** 依赖 T-122+T-123
