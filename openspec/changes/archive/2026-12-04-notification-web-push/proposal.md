# Proposal
## Why
被 @ 或评论被回复时，用户只有回到应用里看铃铛，或者等邮件，才能知道（F-NTF-04）。浏览器通知可以在标签页不在前台时直接提醒。偏好表里 `web_push` 列在 T-81 就已建好，但从未开放。
本变更同时把二期推送的公共底座（设备表、统一扇出、投递记录、推送队列与工人）先建起来：Web Push 不需要外部账号、能在本地浏览器完整验证；之后 T-200 / T-201 只需在同一底座上加 APNs / FCM 适配器（见 `docs/TECH_DESIGN_PHASE2.md` §2）。
## What Changes
- **设备**：新表 `push_devices`，每条记录绑定注册时的登录会话；登出（会话删除）后设备随之删除，过期会话的设备不再推送
- **接口**：`GET /push/config`（返回 VAPID 公钥或未配置）；`POST /push/devices`（注册 / 换绑当前浏览器）；`DELETE /push/devices/:id`；`PATCH /notifications/preferences` 开放 `webPush`
- **扇出**：`createNotification` 落库后统一调用 `fanOutNotification`：邮件逻辑不变，新增推送入队（BullMQ 队列 `notification-push`）
- **工人**：新工人进程 `worker:notification-push`，用 `web-push` 库发送；订阅失效（404 / 410）即停用设备；每台设备写一条投递记录 `notification_deliveries`
- **推送内容**：标题沿用站内通知标题；正文为页面标题与 ≤ 60 字评论摘要；点击打开对应页面（只允许站内路径）
- **Web**：`public/sw.js` Service Worker（显示通知、点击跳转）；通知设置页「浏览器通知」开关（请求授权 → 订阅 → 注册）；不支持的环境（无 Service Worker / Push API、Capacitor 壳内、服务端未配置 VAPID）显示说明并禁用
- **跳转规则**：通知 → 站内路径的规则移到 `packages/shared`，站内通知菜单、首页与推送共用
## Non-goals
- App Push（APNs / FCM，T-200–T-204）
- 免打扰、频控与合并（T-203，与 App Push 一起做）
- 推送「只显示标题」开关、按通知类型单独开关
- 投递记录的定期清理（数据量小，二期统一做）
- 离线缓存、安装到主屏幕（PWA manifest）
## PRD 覆盖
- **F-NTF-04** Web Push（浏览器通知）
- 部分 **F-NTF-03**：偏好开放 `webPush` 开关
## Capabilities
### New Capabilities
- `web-push`：设备注册与会话绑定、推送扇出与投递、Service Worker 与设置页交互
### Modified Capabilities
- `notification-preferences`：`webPush` 可写；设置页新增浏览器通知开关
## Impact
- **数据**：迁移新增 `push_devices`、`notification_deliveries`
- **API**：新增 `routes/push.ts`、`lib/push/`（发送器接口、web-push 实现、文案）、`lib/notification-fanout.ts`、`worker-notification-push.ts`；`lib/session.ts` 增加返回会话 id 的鉴权函数
- **shared / api-client**：设备与配置 schema、`notificationDeepLink` 迁入 shared；新方法
- **Web**：`public/sw.js`、`next.config.ts` 增加 `/sw.js` 响应头、通知设置页、`lib/web-push.ts`
- **依赖**：`services/api` 新增 `web-push`
- **运维**：新环境变量 `VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT`；新工人进程；生产需 HTTPS
- **TASKS**：T-200 改为依赖 T-110（复用设备表与工人）
- **桌面壳**：Tauri WebView 对 Push API 的支持依平台而定，不支持时按「不支持的环境」处理；**移动壳**：Capacitor 内不启用
