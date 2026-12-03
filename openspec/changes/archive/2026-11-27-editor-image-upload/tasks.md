## 1. 编辑器

- [x] 1.1 `@kb/editor`：接入 Image 扩展；attrs 含 `src`/`fileId`；支持 `onUploadImage` 回调
- [x] 1.2 粘贴/拖放图片文件时走上传回调；非图片保持默认行为

## 2. Web 工作区

- [x] 2.1 `PageBodyEditor`（或邻接层）：实现 presign→PUT→complete→url；注入 `spaceId`；对齐 MIME/大小
- [x] 2.2 可编辑时展示插图入口（工具栏按钮）；viewer 隐藏；失败 toast
- [x] 2.3 打开文档时刷新带 `fileId` 的图片 `src`；必要时配置 MinIO/SILO CORS 以支持浏览器直传

## 3. 文档与验证

- [x] 3.1 更新 `TECH_DESIGN` / `TASKS` T-41；PRD F-EDT-03 标记
- [x] 3.2 冒烟：editor 上传插入并自动保存；刷新后图仍可见；viewer 可见图不可上传
