# Design
## Context
- `users`：`display_name`（必填）、`avatar_url`（可空，仅 GitHub 登录写入 GitHub 头像 URL）。
- `GET /auth/me` 返回 `PublicUser { id, email, displayName, avatarUrl, emailVerifiedAt, createdAt }`。
- 文件上传（T-40）：`files` 表的 `space_id` 必填；预签名写要求空间 editor、读要求空间成员；对象键 `spaces/{spaceId}/…`。存储驱动有 `presignPut` / `presignGet` / `headObject`，没有删除。
- Web 经 Next rewrite 同源访问 `/api/v1/*`，Cookie 会随 `<img>` 请求带上。
- `UserMenu` 只显示首字母，挂载时拉一次 `me()`。
## Decisions
### 1. 头像不走 `files` 表
头像属于用户而非空间。复用 `files` 需要把 `space_id` 改成可空，并给 files 的三条鉴权路径都加上「用户自有文件」分支，会削弱 T-40/T-130 已验证的按空间隔离。改为：
- `users` 新增 `avatar_key TEXT NULL`，存当前头像对象键
- 对象键 `users/{userId}/avatar/{uuid}.{ext}`，`ext` 由 MIME 决定（`jpg` / `png` / `webp`）
- 保留 `avatar_url` 列作为外部头像（GitHub）来源，不再覆盖它
### 2. 上传流程（两步，同 T-40 形态）
1. `POST /auth/me/avatar/presign` `{ mimeType, sizeBytes }`
   - `mimeType ∈ image/jpeg | image/png | image/webp`（不收 GIF：动图；不收 SVG：可含脚本）
   - `sizeBytes ≤ 2 MiB`
   - 返回 `{ key, uploadUrl, headers, expiresAt }`
2. 浏览器 PUT 到 `uploadUrl`
3. `POST /auth/me/avatar/complete` `{ key }`
   - `key` MUST 匹配 `^users/{当前用户 id}/avatar/[0-9a-f-]{36}\.(jpg|png|webp)$`，否则 400 `INVALID_KEY`（防止认领别人的对象）
   - `headObject`：不存在 → 400 `UPLOAD_INCOMPLETE`；`contentLength > 2 MiB` → 400 `FILE_TOO_LARGE`；`contentType` 不在白名单或与扩展名不符 → 400 `MIME_MISMATCH`
   - 通过后写 `users.avatar_key = key`，返回 `{ user: PublicUser }`
- 不建待完成记录表：预签名 PUT 本身不限大小，真正的约束在 complete 的 HEAD 校验；未完成的上传只会留下孤儿对象，不会生效。
- 存储未配置：presign / complete 返回 503（`assertStorageConfigured`）。
### 3. 读取
- `GET /users/:id/avatar`：需登录；用户不存在或无 `avatar_key` → 404；否则 302 到 `presignGet`（TTL 沿用 `S3_READ_URL_TTL_SEC`），响应头 `Cache-Control: private, max-age=300`（小于签名有效期）。
- 鉴权只要求登录，不校验「是否与该用户同空间」：头像敏感度低，同空间校验每次多一次查询；用户 id 是 UUID，不可枚举。这个取舍写入 `SECURITY.md`。
- `avatarUrl` 计算（`lib/public-user.ts`）：
  - `avatar_key` 非空 → `/api/v1/users/{id}/avatar?v={key 中的 uuid}`（换头像即换 URL，绕过缓存）
  - 否则 `avatar_url`（GitHub）
  - 否则 `null`
### 4. 昵称
- `PATCH /auth/me` `{ displayName }`：去首尾空白后 1–64 字符（与注册一致），返回 `{ user }`。
- 只开放 `displayName`；body 里其他字段由 Zod `strict()` 拒绝（400），避免以后误加字段时被顺带写入。
### 5. 移除头像
- `DELETE /auth/me/avatar`：`avatar_key` 置空（幂等），返回 `{ user }`；有 GitHub 头像时回退显示 GitHub 头像，否则首字母。不删对象（存储驱动无删除接口，见 Non-goals）。
### 6. Web
- `/settings/profile`：页头与 `/settings/notifications` 一致；
  - 头像区：当前头像预览（大号 `Avatar`），「上传头像」（隐藏 file input，`accept` 限三种格式；前端先校验格式与 2 MiB，再走 presign → PUT → complete），「移除」走 `ConfirmDialog`
  - 昵称区：输入框 + 保存，未变更或为空时禁用；成功 `toast.success`
  - 所有失败 `toast.error`，不插红色错误段落
- `UserMenu`：按钮用 `AvatarImage`（`avatarUrl` 存在时）+ `AvatarFallback` 首字母；菜单增加「个人资料」；监听 `window` 事件 `kb:me-updated`（`detail: PublicUser`）就地更新。资料页保存/上传/移除成功后派发该事件。
- 首页「设置」模块增加「个人资料」一行。
## Risks
- 已登录任意用户拿到某个用户 id 即可看到其头像（见 3）。
- 被替换的旧头像对象残留在存储中。
- `prisma migrate dev` 生成迁移时会再次提议删除手写的 `pages_search_text_trgm_idx`，必须手动删掉这一句（T-25 已记录）。
## Rollback
回滚代码；迁移 down：`ALTER TABLE users DROP COLUMN avatar_key;`。`avatar_url`（GitHub）未被改写，回滚后显示与之前一致。
