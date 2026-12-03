# Design

## Context

见 `proposal.md`。现状：`StarterKit` 内置 `codeBlock`，无 `language`、无 lowlight。Slash / 工具栏仅 `toggleCodeBlock`。

## Goals / Non-Goals

**Goals:**
- 客户端语法高亮 + 可持久化语言
- 白名单语言、包体可控
- 旧文档无感兼容

**Non-Goals（设计层）：**
- 服务端预渲染 HTML；Monaco/CodeMirror 替换编辑器

## Decisions

1. **扩展：`CodeBlockLowlight` 替换 StarterKit codeBlock**  
   - `StarterKit.configure({ codeBlock: false })` + `@tiptap/extension-code-block-lowlight`  
   - `lowlight` 实例只 `register` 白名单语言（及常用别名：`js`→`javascript`，`ts`→`typescript`，`sh`→`bash`）  
   - 备选 Shiki：主题更美但体积与 SSR/worker 更重 → 一期不选

2. **语言白名单（默认）**  
   `plaintext`, `javascript`, `typescript`, `json`, `bash`, `python`, `go`, `java`, `sql`, `html`, `css`, `yaml`, `markdown`, `rust`  
   导出常量供 UI 下拉复用。

3. **语言 UI**  
   - **每个代码块内** React NodeView 右上角 `<select>`（`ReactNodeViewRenderer` + `NodeViewContent`）  
   - 只读：同位置语言标签，不可改  
   - `updateAttributes({ language })`；工具栏不再放全局语言条

4. **样式**  
   - 引入 highlight.js 兼容 CSS 或自建 token 变量（`--hljs-keyword` 等），挂在 `.kb-prose pre code.hljs`  
   - `.dark` 切换另一套；避免依赖未打包的 CDN 主题

5. **与 Slash / T-32**  
   - Slash 插入默认 `plaintext`（或 javascript）即可  
   - Markdown 围栏语言映射留给 T-32；本变更可导出 `normalizeCodeLanguage(id)` 供后续复用

## Risks / Trade-offs

- [包体积] → 仅注册白名单；勿 `lowlight/common` 全量若过大可逐语言 import  
- [编辑时高亮闪烁] → TipTap lowlight 官方路径；大块注意与 autosave 不重复重解析  
- [旧 JSON 无 language] → 默认 null → plaintext  

## Migration Plan

纯前端依赖与扩展；无需 migrate。回滚：恢复 StarterKit codeBlock，忽略多余 `language` 属性。

## Open Questions

（无阻塞项；语言表可在 apply 时按产品微调，不改需求骨架。）
