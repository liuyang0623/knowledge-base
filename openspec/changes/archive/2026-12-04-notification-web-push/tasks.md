## 1. 数据与契约
- [x] 1.1 Prisma：`PushDevice`、`NotificationDelivery`（关系：User、Session 级联；delivery → device `SetNull`）；生成迁移并删掉误提议的 `DROP INDEX "pages_search_text_trgm_idx"`；先备份再 run migrate；迁移注释写回滚
- [x] 1.2 `packages/shared`：`PUSH_NOTIFICATION_TYPES`；`registerPushDeviceSchema`（endpoint https + 主机白名单 + 长度、keys base64url）；`PublicPushDevice`、`PushConfig` 类型；`updateNotificationPreferencesSchema` 增加 `webPush`
- [x] 1.3 `notificationDeepLink` 从 `apps/web/src/lib/notifications.ts` 移到 `packages/shared`（Web 改为导入，行为不变）+ 单测
## 2. API
- [x] 2.1 `lib/session.ts`：`requireSession(request)` 返回 `{ user, session }`
- [x] 2.2 `routes/push.ts`：`GET /push/config`、`POST /push/devices`（upsert 改绑）、`GET /push/devices`（不含 token/keys）、`DELETE /push/devices/:id`；在 `server.ts` 注册
- [x] 2.3 `PATCH /notifications/preferences` 支持 `webPush`
- [x] 2.4 `lib/push/`：`PushSender` 接口、`web-push` 实现（VAPID 配置读取，未配置时 `configured=false`）、`setPushSenderForTests`；`buildPushMessage`（标题、截断正文、href、tag）+ 单测
- [x] 2.5 `lib/notification-fanout.ts`：`fanOutNotification`（邮件原逻辑 + `safeEnqueueNotificationPush` 门控与入队，`NOTIFICATION_PUSH_DISABLED`）；`createNotification` 改为调用它
- [x] 2.6 `processNotificationPushJob`：重读偏好与设备、会话过期删除、404/410 停用、其他错误抛出重试、重试跳过已 sent 设备、写投递记录
- [x] 2.7 `worker-notification-push.ts` + `package.json` 脚本（`worker:notification-push`、`start:worker:notification-push`）+ 根 `dev:worker:notification-push`；`services/api` 安装 `web-push`
- [x] 2.8 `packages/api-client`：`getPushConfig`、`registerPushDevice`、`listPushDevices`、`deletePushDevice`；偏好方法支持 `webPush`
## 3. 测试
- [x] 3.1 集成测试 `push.integration.test.ts`：config 已配置 / 未配置 / 401；注册合法、拒绝 http 与非白名单主机、同订阅换账号改绑、列表不含 token/keys、删他人设备 404、登出后设备消失
- [x] 3.2 集成测试（内存发送器）：mention 推送到每台设备并写 sent；偏好关闭不推送；`page_commented` 不推送；入队后关闭偏好不发送；410 停用设备；会话过期删除设备；重试跳过已 sent 设备；队列不可用时评论仍 201
- [x] 3.3 偏好测试补 `webPush` 切换不影响 `email`
## 4. Web
- [x] 4.1 `apps/web/public/sw.js`：`push` 显示通知、`notificationclick` 同源校验后聚焦或新开、`pushsubscriptionchange` 重新注册
- [x] 4.2 `next.config.ts`：`/sw.js` 响应头（Content-Type、Cache-Control no-store、CSP）
- [x] 4.3 `lib/web-push.ts`：支持检测（含 Capacitor 原生壳、权限 denied）、订阅 / 退订、本浏览器是否已订阅
- [x] 4.4 `/settings/notifications`：「浏览器通知」开关与「在此浏览器开启」；拒绝权限与不支持时的说明；toast 反馈
## 5. 文档与验证
- [x] 5.1 `.env.example`：`VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT` 占位与生成命令；`docs/OPS.md`：推送工人、VAPID、HTTPS；`docs/TECH_DESIGN.md` 新增 §4.9c；`docs/SECURITY.md`：endpoint 白名单（SSRF）与设备字段不外泄；`docs/TASKS.md`：T-110 状态，T-200 依赖改为 T-110；`docs/PRD.md` F-NTF-04
- [x] 5.2 跑 lint、typecheck、全部测试、build
- [x] 5.3 手动冒烟（Chrome，`http://localhost:3000`）：配置 VAPID 并启动推送工人 → 设置页开启浏览器通知并允许 → 另一账号在评论中 @ 自己 → 切到其他标签页时收到系统通知 → 点击打开对应页面 → 关闭开关后再被 @ 不再推送 → 再开启后登出，再被 @ 不推送
