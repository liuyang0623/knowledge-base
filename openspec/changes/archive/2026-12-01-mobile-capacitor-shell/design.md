# Design

## Context

`apps/mobile` 仅占位；T-120 已在浏览器 `<md` 提供 `MobileShell`。TECH §3.4：Capacitor 7 包装同一 Web；备选先 PWA。桌面壳（T-122）模式：开发期 URL + 文档 + 清晰工具链失败。

## Goals / Non-Goals

**Goals:**

- 可跟做的 Capacitor 工程 + 加载 Web
- PWA/浏览器验证路径写清

**Non-Goals:**

- Push、上架、T-124 会话矩阵、改业务 UI

## Decisions

1. **Capacitor 7**  
   - 在 `apps/mobile`：`@capacitor/core` / `cli` / `ios` / `android`（按官方 init）  
   - `server.url`（或等价）指向 `KB_WEB_URL` / `http://localhost:3000`；真机用电脑局域网 IP  
   - `webDir` 可指向占位 `www/` 或空静态，开发以 live reload URL 为主（与 Tauri 类似）

2. **PWA 备选**  
   - 不强制本变更实现完整 PWA manifest/service worker；文档写：Chrome 设备模式 / 已有 `MobileShell` 即可验 F-MOB-01 布局  
   - 正式交付物仍是 Capacitor 配置与可 `cap sync` 的工程

3. **Scripts**  
   - `dev`：检查 Node 依赖；有 CLI 则提示/运行 `cap` 相关；缺原生 SDK 时非假成功  
   - 根可选 `dev:mobile`  
   - 联调：先 `pnpm start`，再按 README 开 iOS Simulator / Android Emulator / `cap run`

4. **安全 / 清关**  
   - ATS / cleartext：仅开发文档说明 localhost/HTTP；生产 HTTPS  
   - Cookie → T-124

5. **平台范围**  
   - 至少一种平台工程可生成（iOS 或 Android）；另一种可 `cap add` 文档化。优先按本机（macOS → iOS）可验证路径写清。

## Risks / Trade-offs

- **[Risk] 模拟器访问 localhost** → 文档强调 `localhost` vs `10.0.2.2` / 局域网 IP。  
- **[Trade-off] 不内嵌 Next 静态** → 与桌面一致；发布打包另议。

## Migration Plan

- 新增 Capacitor 文件；替换占位 echo。回滚：删工程恢复占位。

## Open Questions

- （无）
