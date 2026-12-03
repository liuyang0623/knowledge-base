## 1. Infra 与数据模型

- [x] 1.1 确认 Compose MinIO + `S3_*`；补充 OPS（起服务、建桶、故障时 503）；必要时 bucket bootstrap 脚本/启动钩子
- [x] 1.2 Prisma：`files.space_id`（及 `status` pending/ready）；migrate；关联 User 可选
- [x] 1.3 API 封装 S3 客户端（presign PUT/GET、HEAD）；缺配置时明确错误

## 2. API 与契约

- [x] 2.1 `POST .../presign`、`POST .../complete`、`GET .../url` + 空间角色鉴权
- [x] 2.2 MIME 白名单与大小上限（env）；Zod 在 `packages/shared`；`api-client` 方法
- [x] 2.3 集成测试：拒绝 viewer/非法 MIME/超限；editor 路径在 mock 或 MinIO 下可完成一轮

## 3. 文档与冒烟

- [x] 3.1 更新 `TECH_DESIGN`（`/files`）、`TASKS` T-40；`.env.example` 如有新键一并写
- [x] 3.2 手工或脚本冒烟：MinIO 起 → presign → PUT → complete → 读 URL 可打开
