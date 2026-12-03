# Tasks

## 1. 文档与环境矩阵

- [x] 1.1 在 `docs/OPS.md` / `docs/TECH_DESIGN.md` 增补三端 Cookie 矩阵：localhost 同源代理、Android `10.0.2.2`、真机局域网、生产共父域 vs 同域网关；标明失败配置（直连跨站 API 且无 `COOKIE_DOMAIN`）
- [x] 1.2 更新 `.env.example`（及必要时 `apps/desktop` / `apps/mobile` README）：`CORS_ORIGIN` 多 Origin 示例、`COOKIE_SECURE` / `COOKIE_DOMAIN`、强调 `NEXT_PUBLIC_API_URL` 默认留空；注明三端各自 Cookie jar、非自动单点登录

## 2. 缺口修复（按验证需要）

- [x] 2.1 核对 API CORS（`CORS_ORIGIN` + credentials）与 Cookie 签发属性与 design 一致；仅在矩阵验证失败时改代码/示例（不改 Session 表、不引入 JWT）
- [x] 2.2 若 OAuth/登录回调在壳内因域不匹配丢 Cookie，补齐开发期代理或文档规避步骤（最小改动）

## 3. 验证

- [x] 3.1 浏览器：登录 → 空间/me → 登出 → me 401（同源 `/api`）
- [x] 3.2 Tauri：同 3.1 路径（`pnpm dev:desktop` / 文档等价命令）
- [x] 3.3 Capacitor 或文档允许的窄视口/模拟器等价路径：同 3.1；无原生 SDK 时记录所用回退并确认与矩阵一致
- [x] 3.4 将验证结果与已知限制写回 OPS（或 change 备注）；`docs/TASKS.md` T-124 → done（归档时）

## Workflow follow-up

- 归档 `cross-client-session` 并 sync `cross-client-session` / `user-auth` 主规格
- 下一 P0：`T-133` `mvp-acceptance`（Depends 含 T-124）或并行 `T-130` / `T-132`
