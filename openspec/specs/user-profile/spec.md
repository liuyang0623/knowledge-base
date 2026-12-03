# user-profile Specification

## Purpose

用户修改自己的昵称与头像，并在头像菜单中显示头像（PRD F-ACC-02）。评论与版本作者的头像见 `page-comments` / `page-versions`（T-13）。

## Requirements

### Requirement: Update display name

系统 MUST 提供 `PATCH /auth/me` 让已登录用户修改自己的 `displayName`：去首尾空白后长度 1–64。成功 MUST 返回更新后的公开用户字段。空白、超长或包含其他字段的请求 MUST 返回 400 且不修改数据。未登录 MUST 返回 401。（PRD F-ACC-02）

#### Scenario: Rename succeeds

- **WHEN** 已登录用户提交 `displayName: "  新昵称  "`
- **THEN** 返回 200，`displayName` 为 `新昵称`，随后 `GET /auth/me` 返回新昵称

#### Scenario: Blank or too long rejected

- **WHEN** 提交空白或超过 64 字符的昵称
- **THEN** 返回 400，昵称不变

#### Scenario: Other fields rejected

- **WHEN** 请求体包含 `email` 等其他字段
- **THEN** 返回 400，数据不变

### Requirement: Upload avatar

系统 MUST 允许已登录用户通过「预签名上传 → 完成确认」两步设置头像。格式 MUST 限于 JPEG、PNG、WebP，大小 MUST 不超过 2 MiB。完成确认时系统 MUST 校验对象键属于当前用户、对象已存在、实际大小与类型符合限制；任一不满足 MUST 返回 400 且头像不变。成功后公开用户字段 `avatarUrl` MUST 指向新头像，且与旧头像地址不同。存储未配置时 MUST 返回 503。

#### Scenario: Valid upload becomes avatar

- **WHEN** 用户预签名上传一张 1 MiB 的 PNG 并完成确认
- **THEN** 返回的 `avatarUrl` 指向新头像，`GET /auth/me` 一致

#### Scenario: Disallowed type or size rejected at presign

- **WHEN** 请求预签名时类型为 `image/gif` / `image/svg+xml`，或大小超过 2 MiB
- **THEN** 返回 400

#### Scenario: Claiming another user's object rejected

- **WHEN** 用户 A 用属于用户 B 前缀的对象键调用完成确认
- **THEN** 返回 400，A 的头像不变

#### Scenario: Actual object violates limits

- **WHEN** 完成确认时对象不存在，或实际大小超过 2 MiB，或实际类型不在白名单
- **THEN** 返回 400，头像不变

### Requirement: Remove avatar

系统 MUST 提供 `DELETE /auth/me/avatar` 移除自定义头像（幂等）。移除后若用户有 GitHub 头像 MUST 回退为 GitHub 头像，否则 `avatarUrl` 为 `null`。

#### Scenario: Fall back after removal

- **WHEN** 有 GitHub 头像的用户上传自定义头像后又移除
- **THEN** `avatarUrl` 恢复为 GitHub 头像地址

### Requirement: Serve avatar

系统 MUST 提供 `GET /users/:id/avatar`：已登录时，若该用户有自定义头像 MUST 重定向到短期有效的读取地址；用户不存在或没有自定义头像 MUST 返回 404；未登录 MUST 返回 401。

#### Scenario: Logged-in user fetches avatar

- **WHEN** 已登录用户请求某个设置了头像的用户的头像地址
- **THEN** 返回 302 到可读取的签名地址

#### Scenario: No custom avatar

- **WHEN** 目标用户没有自定义头像
- **THEN** 返回 404

### Requirement: Profile settings page

Web MUST 提供 `/settings/profile`：显示当前头像与昵称，支持修改昵称、上传头像与移除头像（移除使用确认弹窗，且仅在存在自定义头像时提供；GitHub 头像不可在此移除）。前端 MUST 在上传前校验格式与大小。成功与失败都 MUST 用 toast 反馈。头像菜单 MUST 显示用户头像（无头像时显示昵称首字母），并提供「个人资料」入口；资料页的修改成功后，头像菜单 MUST 无需刷新即显示新昵称与新头像。首页「设置」模块 MUST 提供「个人资料」入口。

#### Scenario: Rename from settings page

- **WHEN** 用户在资料页修改昵称并保存
- **THEN** 出现成功提示，页头头像菜单中的昵称随即更新

#### Scenario: Upload from settings page

- **WHEN** 用户选择一张 PNG 头像
- **THEN** 上传完成后资料页与头像菜单都显示新头像

#### Scenario: Oversized file blocked in browser

- **WHEN** 用户选择超过 2 MiB 或格式不支持的文件
- **THEN** 不发起上传，toast 提示原因

#### Scenario: Remove requires confirmation

- **WHEN** 用户点击「移除」
- **THEN** 弹出确认弹窗，确认后头像回退为 GitHub 头像或首字母

### Requirement: Avatars in member list and mention pickers

空间成员管理页的成员列表 MUST 在每位成员旁显示头像。正文编辑器的 `@` 候选列表 MUST 显示候选成员头像。两处在无头像或图片加载失败时 MUST 显示昵称首字母，且 MUST NOT 影响列表的选择与键盘操作。（PRD F-ACC-02）

#### Scenario: Member list

- **WHEN** admin 打开成员管理页
- **THEN** 每位成员前显示头像或首字母

#### Scenario: Editor mention picker

- **WHEN** 编辑者在正文输入 `@`
- **THEN** 候选列表每项显示头像或首字母，上下键与回车选择照常工作

#### Scenario: Broken image falls back

- **WHEN** 某成员的头像地址加载失败（如头像刚被移除）
- **THEN** 该处显示首字母而不是破图
