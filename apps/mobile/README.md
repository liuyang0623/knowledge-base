# @kb/mobile

Capacitor 7 移动壳，加载同一套 Web（`@kb/web` / `MobileShell`）。Push 插件 → **T-204**。会话矩阵 → `docs/OPS.md` §1.4。

## 本机依赖

| 用途 | 需要 |
|---|---|
| Node / pnpm | 与 monorepo 相同；`@capacitor/cli` |
| iOS | **完整 Xcode**（不仅 Command Line Tools）+ CocoaPods |
| Android | Android Studio / SDK + JDK |

装过 Android Studio 后，SDK 通常在 `~/Library/Android/sdk`。`check` / `dev:mobile` 会自动探测该路径；若终端里要用 `adb`，写入 `~/.zshrc`：

```bash
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator"
```

无原生工具链时：**不要**指望 `pnpm dev:mobile` 假成功；用浏览器验证布局（见下）。

## 联调（Capacitor）

终端 A：

```bash
pnpm start   # Web :3000 + API
```

终端 B：

```bash
pnpm --filter @kb/mobile run check   # 看 CLI / Xcode / Android（勿省略 run，以免撞 pnpm doctor）
pnpm --filter @kb/mobile sync
pnpm dev:android   # sync + 打开 Android Studio（默认 KB_WEB_URL=http://10.0.2.2:3000）
pnpm dev:ios       # sync + 打开 Xcode（默认 KB_WEB_URL=http://localhost:3000）
# 或：pnpm dev:mobile  （有 android/ 时优先 Android）
```

Xcode 27 / iOS 27 SDK 要求部署目标 ≥ 15.0；`dev:ios` 会自动把 Capacitor 默认的 14.0 抬到 15.0，并写入 ATS（允许 `http://localhost`）。模拟器请选本机已安装的机型（如 iPhone 17 / 18 Pro）。

若模拟器**黑屏** / `EXC_BREAKPOINT`（`NoSceneLifecycleAdoption`）：新 Xcode/iOS 强制 Scene 生命周期。`dev:ios` 会注入 `SceneDelegate` + `UIApplicationSceneManifest`，以及本地 `BridgeViewController`。然后在 Xcode：**Product → Clean Build Folder** → 再 ▶ Run。确认 `pnpm start` 已在 `:3000`。

自定义 Web 源（真机 / 模拟器）：

默认已是 Android 模拟器地址 `http://10.0.2.2:3000`（`localhost` 在模拟器里连不到电脑）。

```bash
# 真机：电脑局域网 IP
KB_WEB_URL=http://192.168.1.10:3000 pnpm --filter @kb/mobile sync
# iOS 模拟器可用本机
KB_WEB_URL=http://localhost:3000 pnpm --filter @kb/mobile sync
```

模拟器走 `10.0.2.2` 时，Web 的 `next.config` 已含 `allowedDevOrigins: ['10.0.2.2']`；改完需**重启** `pnpm start` / `dev:web`，否则 HMR 会被拦。真机用局域网 IP 时，把该 IP 主机名一并加进 `allowedDevOrigins`。

会话：壳内是独立 WebView，**不会**带上电脑浏览器里的 Cookie（各端 Cookie jar 隔离，非自动 SSO）。首次打开需在壳内用**邮箱密码**登录。GitHub OAuth 在 `10.0.2.2` / 局域网 Web 源下容易因回调宿主与 WebView 不一致丢 Cookie，壳内验证请走密码登录（详见 OPS §1.4）。

`NEXT_PUBLIC_API_URL` 开发期必须**留空**（走 Next `/api` 同源代理）。若写成 `http://localhost:4000`，模拟器里会打到模拟器自己、登录必失败。若绕过代理直连 API，需把当前 Web 源写入 API 的 `CORS_ORIGIN`。

首次加平台（本仓库已含 `android/`；iOS 需本机 CocoaPods）：

```bash
cd apps/mobile
pnpm exec cap add ios      # 需 pod + Xcode app
pnpm exec cap add android  # 若目录被删后重建
pnpm exec cap sync
```

## 无 SDK：PWA / 窄视口验证（F-MOB-01 布局）

正式壳目标仍是 Capacitor。验证移动 UI 可先：

```bash
pnpm start
# Chrome → DevTools → Toggle device toolbar，宽度 < md（Tailwind）
# 打开 /spaces/<id> → MobileShell：列表 / 搜索 / 详情 / Sheet
```

不必本变更实现完整 PWA service worker。

## 目录

- `capacitor.config.json` — `appId` / `webDir` / `server.url`
- `www/` — `webDir` 占位（开发期以 `server.url` 为准）
- `android/` — Capacitor Android 工程
- `scripts/` — `doctor`、`KB_WEB_URL` 注入、`cap` 包装（缺 SDK 非 0 退出）
