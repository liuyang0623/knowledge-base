# Tasks

## 1. MobileShell

- [x] 1.1 审计并移除任何残留假数据/占位；`view` 与 `activePageId`（含 `?page=` 异步）同步：有选中→详情，无选中→列表；返回列表不强制清选中。验证：深链移动断点进详情；返回后再进详情正常
- [x] 1.2 确认底栏 Sheet 评论/链接/版本均为 live 面板（`active` 门控）；空态/失败 toast。验证：三 Tab 真数据

## 2. 文档

- [x] 2.1 更新 UI_LAYOUT（及必要时 WEB_UI）、TASKS T-120；typecheck。验证：文档与壳行为一致

## Workflow follow-up

- apply 完成后归档并同步 `openspec/specs/mobile-shell/`
- 下一：可并行 **T-122** `desktop-tauri-shell` 或 **T-130** / **T-132** 等 P0
