# @kb/desktop

Tauri 2 桌面壳，加载同一套 Web（`@kb/web`）。MVP：窗口 + 系统浏览器打开外链（F-DES-01）。

## 本机依赖

1. **Rust**：[rustup](https://rustup.rs/)（需 `rustc` / `cargo`）
2. **Tauri 系统依赖**：见 [Prerequisites](https://v2.tauri.app/start/prerequisites/)（macOS 需 Xcode CLT）
3. 仓库 Node / pnpm（与 monorepo 相同）

未安装 Rust 时，`pnpm --filter @kb/desktop dev` 会以非 0 退出并打印安装提示（不会假成功）。

脚本会自动把 `~/.cargo/bin` 加进 `PATH`（IDE 终端常未 `source ~/.cargo/env`）。若仍报缺失，在本机 shell 执行：

```bash
source "$HOME/.cargo/env"
# 或把下面写入 ~/.zshrc 后重开终端：
# . "$HOME/.cargo/env"
```

## 联调

终端 A — Web + API：

```bash
# 仓库根
pnpm start   # 或 pnpm docker:up && pnpm dev
```

终端 B — 桌面壳（默认加载 `http://localhost:3000`）：

```bash
pnpm --filter @kb/desktop dev
# 或：pnpm dev:desktop
```

自定义 Web 源：

```bash
KB_WEB_URL=http://127.0.0.1:3000 pnpm --filter @kb/desktop dev
```

## 行为

- 主窗口加载 `KB_WEB_URL`（默认 `http://localhost:3000`）
- 同 host/port 的导航留在壳内；其他 `http`/`https` 用系统浏览器打开（`tauri-plugin-opener`）
- 会话：与浏览器相同（Web 同源 `/api` + `kb_session`）。壳有**独立 Cookie jar**，需在窗口内重新登录；不是与 Chrome 自动单点登录。矩阵见仓库 `docs/OPS.md` §1.4
- 开发期保持 Web 的 `NEXT_PUBLIC_API_URL` **为空**；勿让壳加载的页直连跨站 API
- 发布期把 Next 打进静态资源 → 后续；当前 `dist/index.html` 仅为 `frontendDist` 占位

## 目录

- `src-tauri/` — Rust / Tauri 配置
- `scripts/ensure-toolchain.mjs` — 启动前检查 Rust
- `dist/` — build 占位页（非业务 UI）
