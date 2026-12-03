# Proposal
## Why
用户注册后无法修改昵称，也无法设置头像（F-ACC-02）。`users.avatar_url` 字段已存在，但只有 GitHub 登录会写入 GitHub 头像地址，界面上任何地方都没有显示头像，头像菜单只显示昵称首字母。
## What Changes
- 新页面 `/settings/profile`：修改昵称、上传/移除头像；头像菜单与首页「设置」增加「个人资料」入口
- API：
  - `PATCH /auth/me` 修改昵称
  - `POST /auth/me/avatar/presign` → 预签名上传；`POST /auth/me/avatar/complete` 校验对象后设为头像
  - `DELETE /auth/me/avatar` 移除自定义头像
  - `GET /users/:id/avatar` 302 到短期签名地址
- 头像存储独立于空间文件：对象键 `users/{userId}/avatar/{uuid}.{ext}`，`users` 表新增 `avatar_key`；不写 `files` 表
- `PublicUser.avatarUrl` 改为计算值：有自定义头像 → `/api/v1/users/{id}/avatar?v=…`；否则 GitHub 头像；都没有 → `null`
- 头像菜单按钮显示头像（无头像时仍显示首字母）；资料保存后头像菜单即时刷新
## Non-goals
- 评论、成员列表、版本作者等其他位置显示头像（需要在各作者字段里带上头像，见 **T-13** `avatar-everywhere`）
- 头像裁剪、缩放、压缩（只限制格式与大小，显示用 `object-cover`）
- 修改邮箱、修改密码、注销账号
- 清理被替换的旧头像对象（存储里会留下孤儿对象，与现有未完成上传一样，后续统一清理）
## PRD 覆盖
- **F-ACC-02** 个人资料（昵称、头像）
## Capabilities
### New Capabilities
- `user-profile`：昵称修改、头像上传/移除/读取与资料页 UI
### Modified Capabilities
- （无；`/auth/me` 的读取行为不变，仅 `avatarUrl` 取值来源扩展，写入接口为新增）
## Impact
- **数据**：迁移新增 `users.avatar_key`（可空）
- **API**：`routes/auth.ts`（PATCH me）、新增 `routes/profile.ts`；`lib/public-user.ts` 计算 `avatarUrl`
- **shared / api-client**：资料与头像 schema、方法
- **Web**：新页面、`UserMenu`、首页设置入口
- **运行依赖**：头像上传需要已配置 S3/MinIO（同 T-40）；未配置时上传接口返回 503，昵称修改不受影响
- **桌面 / 移动壳**：无原生改动
