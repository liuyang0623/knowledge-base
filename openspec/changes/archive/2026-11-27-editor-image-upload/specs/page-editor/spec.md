# Spec Delta

## ADDED Requirements

### Requirement: Image block with authenticated upload

系统 MUST 在工作区编辑器中支持图片块。对 `editor`/`admin`，MUST 允许通过本地选文件、粘贴或拖放上传图片：调用已有文件预签名流程写入对象存储，并将图片节点插入当前文档；插入后的文档变更 MUST 进入现有自动保存路径。图片节点 MUST 携带可稳定引用的文件标识（如 `fileId`），展示时使用短时读 URL 或等价鉴权访问，不得依赖永久公开桶。（PRD F-EDT-03）

#### Scenario: Editor uploads and inserts image

- **WHEN** editor/admin 在可编辑页面选择允许的图片文件并上传成功
- **THEN** 光标处插入图片块；`contentJson` 含该图片节点；随后自动保存可将其持久化

#### Scenario: Upload failure is visible

- **WHEN** 上传预签名、直传或确认失败
- **THEN** 用户看到 toast（或等价）失败提示，且文档不插入损坏占位为成功态

#### Scenario: Viewer sees images read-only

- **WHEN** viewer 打开含图片的页面
- **THEN** 图片可阅读展示；无上传入口；不可通过编辑器改写正文

#### Scenario: Disallowed or oversized file rejected in UI

- **WHEN** 用户选择非白名单 MIME 或超过大小上限的文件
- **THEN** 前端拒绝上传并提示，不调用或立即失败于服务端校验
