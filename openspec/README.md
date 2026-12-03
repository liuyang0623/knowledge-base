# OpenSpec

本项目的轻量 **Spec-Driven Development** 工作区。

## 目录

```text
openspec/
├── config.yaml          # 项目上下文与规则（已写入知识库技术约束）
├── specs/               # 已落地行为的主规格（归档后累积）
└── changes/             # 进行中的变更
    └── archive/         # 已完成变更
```

产品级文档仍在 `docs/PRD.md`、`docs/TECH_SELECTION.md`；OpenSpec 管**每个功能变更**的规格与任务。

## 日常循环（在 Cursor 对话里）

1. **Explore**（可选）：想清楚要做什么  
2. **Propose**：生成 `changes/<name>/`（proposal / specs / design? / tasks）  
3. **Review**：你改文档，对齐再写代码  
4. **Apply**：按 `tasks.md` 实现并勾选  
5. **Archive**：合并进 `specs/`，变更移入 `archive/`

也可直接说：

- `Propose：实现空间与页面树 MVP`
- `Apply the <change-name> change`
- `Archive the <change-name> change`

若 IDE 未出现 OpenSpec skills，**重启 Cursor** 以加载 `.agents/skills/`。

## CLI（可选）

```bash
npx @fission-ai/openspec@latest --help
npx @fission-ai/openspec@latest validate
```

关闭遥测：`OPENSPEC_TELEMETRY=0`
