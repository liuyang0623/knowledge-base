# Tasks

## 1. Scaffold

- [x] 1.1 在 `apps/mobile` 初始化 Capacitor 7（config、依赖、`www` 占位或官方结构）；开发期可配置 Web 源默认指向本地 Web。验证：按 README 能 `cap sync` / 打开 WebView（有原生工具链时）
- [x] 1.2 scripts：替换占位 echo；缺工具链时提示清晰；可选根 `dev:mobile`。验证：无 SDK 时不假成功

## 2. 文档

- [x] 2.1 更新 mobile README、OPS / TECH_DESIGN / TASKS T-123；写明 PWA/窄视口验证路径与真机 URL 注意点。验证：文档与工程一致

## Workflow follow-up

- apply 完成后归档并同步 `openspec/specs/mobile-native-shell/`
- 下一：**T-124** `cross-client-session`（Depends: T-122、T-123）或并行 T-130 / T-132
