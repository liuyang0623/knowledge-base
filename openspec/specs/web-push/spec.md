# web-push Specification
## Purpose
浏览器通知（Web Push）：用户在浏览器中开启后，被 @ 或评论被回复时收到系统通知，点击打开对应页面（PRD F-NTF-04）；同时提供二期推送共用的设备与投递底座。
## Requirements
### Requirement: Push configuration
系统 MUST 提供 `GET /push/config`，已登录用户可获取 Web Push 公钥；服务端未配置 VAPID 密钥时 MUST 返回 `webPush: null`。未登录 MUST 返回 401。
#### Scenario: Configured
- **WHEN** 服务端已配置 VAPID 密钥，已登录用户请求配置
- **THEN** 返回 `webPush.vapidPublicKey`
#### Scenario: Not configured
- **WHEN** 服务端未配置 VAPID 密钥
- **THEN** 返回 `webPush: null`，其余功能不受影响
### Requirement: Register and remove push devices
已登录用户 MUST 能为当前浏览器注册推送订阅：设备记录绑定当前用户与当前登录会话。订阅地址 MUST 为 https 且主机在受支持推送服务白名单内，否则 MUST 返回 400。同一订阅再次注册（包括另一账号在同一浏览器登录后注册）MUST 改绑到当前用户与会话，而不是新增重复记录。用户 MUST 能列出与删除自己的设备；删除他人设备 MUST 返回 404。设备列表 MUST NOT 返回订阅地址与密钥。
#### Scenario: Register current browser
- **WHEN** 已登录用户提交合法的订阅地址与密钥
- **THEN** 返回设备信息（不含订阅地址与密钥），设备列表中出现该设备
#### Scenario: Reject non-allowlisted endpoint
- **WHEN** 订阅地址为 `http://` 或主机不在白名单（如 `https://10.0.0.1/`、`https://evil.example/`）
- **THEN** 返回 400，不创建设备
#### Scenario: Same browser, another account
- **WHEN** 用户 A 注册某订阅后，用户 B 在同一浏览器登录并注册同一订阅
- **THEN** 该设备归属 B，A 的设备列表中不再有它
#### Scenario: Cannot delete others' device
- **WHEN** 用户 A 删除属于用户 B 的设备
- **THEN** 返回 404，设备仍存在
### Requirement: Devices stop on logout
设备 MUST 随其绑定的登录会话失效而停止推送：用户登出后该会话注册的设备 MUST 被删除；会话已过期的设备 MUST NOT 再收到推送。
#### Scenario: Logout removes device
- **WHEN** 用户在某浏览器注册设备后登出
- **THEN** 该设备记录不复存在，之后的通知不再推送到该浏览器
#### Scenario: Expired session skipped
- **WHEN** 设备绑定的会话已过期，此时产生一条应推送的通知
- **THEN** 不向该设备发送，设备被删除，投递记录为 skipped（会话过期）
### Requirement: Push fan-out
站内通知落库后，系统 MUST 在以下条件全部满足时为该通知安排浏览器推送：通知类型为 `mention` 或 `comment_reply`；用户偏好 `webPush` 为开启；用户至少有一台未停用的设备。推送 MUST 异步执行，入队或发送失败 MUST NOT 影响站内通知与触发它的业务操作（评论、保存）。发送前系统 MUST 重新检查偏好，偏好已关闭时 MUST NOT 发送。`page_commented` 与 `system` 类型 MUST NOT 推送。
#### Scenario: Mention is pushed
- **WHEN** 已开启浏览器通知并有设备的用户被 @
- **THEN** 该用户每台未停用设备各收到一条推送，并各有一条 sent 投递记录
#### Scenario: Preference off
- **WHEN** 用户偏好 `webPush` 为关闭时被 @
- **THEN** 不推送，站内通知照常产生
#### Scenario: Page-commented not pushed
- **WHEN** 产生 `page_commented` 通知
- **THEN** 不推送
#### Scenario: Turned off after enqueue
- **WHEN** 推送已入队，但发送前用户关闭了 `webPush`
- **THEN** 不发送
#### Scenario: Queue unavailable
- **WHEN** 推送队列不可用（未配置或入队失败）
- **THEN** 评论仍发表成功，站内通知仍产生
### Requirement: Delivery outcome handling
对每台设备的发送结果，系统 MUST 写一条投递记录（sent / skipped / failed 及原因）。推送服务表示订阅已失效（HTTP 404 或 410）时，系统 MUST 停用该设备且不再向其发送。其他发送错误 MUST 重试；重试时 MUST NOT 向已成功的设备重复发送。
#### Scenario: Gone subscription disabled
- **WHEN** 推送服务对某设备返回 410
- **THEN** 该设备被停用，投递记录为 skipped（订阅失效），之后的通知不再发往它
#### Scenario: Retry skips delivered devices
- **WHEN** 一条通知需推送到两台设备，第一台成功、第二台临时失败后重试
- **THEN** 重试只发送第二台，第一台不收到重复推送
### Requirement: Push content
推送标题 MUST 与站内通知标题一致；正文 MUST 只包含页面标题（≤ 40 字）与评论摘要（≤ 60 字），MUST NOT 包含页面正文。推送 MUST 携带与站内通知相同规则生成的站内跳转路径，同一页面的推送 MUST 使用相同的替换标识，使系统通知栏替换而非堆叠。（NF-08）
#### Scenario: Content is truncated
- **WHEN** 评论摘要超过 60 字
- **THEN** 推送正文中摘要被截断为 60 字以内并以「…」结尾
### Requirement: Service worker and notification click
Web MUST 提供 Service Worker 接收推送并显示系统通知。点击通知 MUST 打开推送携带的站内路径：已有同源标签页时 MUST 聚焦并跳转，没有时 MUST 新开窗口；跳转路径解析后不同源时 MUST 改为打开首页。浏览器轮换订阅时，Service Worker MUST 重新注册新订阅。Service Worker 脚本 MUST 以不缓存方式提供。
#### Scenario: Click opens page
- **WHEN** 用户点击一条 @ 推送
- **THEN** 应用打开并显示对应页面
#### Scenario: Off-site href ignored
- **WHEN** 推送携带的路径解析为其他站点
- **THEN** 点击后打开首页，而不是外部站点
