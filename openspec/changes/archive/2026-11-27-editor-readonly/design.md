# Design

## Context

- T-30：`canEdit` → `editable` / autosave；viewer 已有「· 只读」与隐藏新建。
- F-EDT-07 要的是可感知的只读模式，而非仅 API 拒绝。

## Goals / Non-Goals

**Goals:** viewer 明确只读 UX；写控件隐藏；角色提示；不破坏 editor/admin。

**Non-goals:** 水印、禁复制、预览切换、新 API。

## Decisions

### 1. 只读提示形态

- 内容区顶部一条 **muted 信息条**（非 destructive 红字正文）：「你是该空间的查看者，只能阅读，无法编辑。」
- 同步保留小号「只读」标签亦可，但信息条为必选。
- 失败类仍用 toast；本条是常驻角色说明，不算「页面级红色错误段落」禁止项（那是针对 API 闪错）。

### 2. 控件隐藏

| 控件 | viewer |
|---|---|
| 标题 Input | 换为 `<h1>`（已有） |
| 保存状态 / 重试 | 不渲染 |
| 侧栏 / 移动「新建」 | 保持隐藏（T-23/T-30） |
| 管理页写操作 | `/pages` 已按角色隐藏；可加一句只读说明（可选） |

### 3. 角色展示

- `workspace.role` 已有 → TopBar 在空间名旁显示角色 chip（`viewer` / `editor` / `admin`），或仅 viewer 显示「查看者」。
- **推荐：所有角色都显示小 chip**，一致性更好。

### 4. 编辑器

- 继续 `DocumentEditor editable={false}`；不改成纯 HTML 预览（避免双渲染），除非发现焦点陷阱——当前 TipTap 只读可接受。

## Risks / Trade-offs

- [信息条占高] → 单行 + 可忽略视觉权重  
- [与 toast 规范] → 常驻角色说明 ≠ 瞬时 API 错误  

## Migration Plan

1. PageBodyEditor 只读条 + 去写控件  
2. TopBar 角色 chip  
3. 冒烟 viewer / editor  

## Open Questions

- 无。
