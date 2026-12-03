# Proposal
## Why
登录页登录成功后跳转到 `?next=` 指定的地址，只检查了 `next.startsWith("/")`。`//evil.com`、`/\evil.com`（浏览器把 `\` 当 `/`）、`/<TAB>/evil.com`（URL 解析会去掉制表符）都能通过这个检查，登录后把用户带到站外，可被用来做钓鱼（开放重定向）。T-25 之后 `/` 和各页面的 401 都会走 `/login?next=…`，这个入口更常用了。
## What Changes
- `packages/shared` 新增 `safeRedirectPath(raw, origin)`：把 `next` 按当前站点解析成完整 URL，只有同源时才返回 `pathname + search + hash`，否则返回 `/`
- 登录页改用该函数决定跳转目标
- 单元测试覆盖常见绕过写法与正常站内路径
- `docs/SECURITY.md` 记录本次修复
## Non-goals
- GitHub OAuth 登录后保留 `next`（目前 OAuth 回调固定回 `/`，不受影响，也不在本次扩展）
- 登录页 `?error=` 原样显示查询参数文本的问题（React 会转义，没有 XSS，只有文案可被伪造；如需收紧另开变更）
- CSP / 安全响应头（`SECURITY.md` 已登记为残余风险）
## PRD 覆盖
- NF-03 安全；PRD §7
## Capabilities
### New Capabilities
- （无）
### Modified Capabilities
- `user-auth`：登录后跳转只允许站内地址
## Impact
- **shared**：新增工具函数与测试
- **Web**：`app/login/page.tsx` 一行调用改动
- **API / 桌面 / 移动壳**：无改动（壳内同源加载 Web，行为一致）
