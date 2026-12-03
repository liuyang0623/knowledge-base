# demo-compose-seed Specification

## Purpose

定义 Knowledge Base 本地/演示环境的一键启动与可重复种子数据，使新成员或演示者能在文档步骤下快速进入带内容的可用工作区。（M5、NF-06）

## Requirements

### Requirement: Idempotent demo seed data

仓库 MUST 提供可重复执行的种子入口（如 Prisma seed 或 `pnpm db:seed`），在开发数据库中创建（或跳过已存在的）演示用户、至少一个空间与足够页面树，使登录后即可浏览内容。默认凭证 MUST 仅出现在文档/示例中，不得提交真实生产密钥。（M5、NF-06）

#### Scenario: Seed creates browsable workspace

- **WHEN** 开发者在已 migrate 的本地库执行种子命令
- **THEN** 可用文档中的演示账号登录，并看到含多级页面的演示空间

#### Scenario: Seed is idempotent

- **WHEN** 对同一数据库再次执行同一种子命令
- **THEN** 不因唯一约束失败而中断（更新或跳过已有演示实体），演示账号仍可登录

### Requirement: One-command demo path

仓库 MUST 提供文档化的一键（或极少步骤）演示路径：启动 Compose 依赖（Postgres/Redis/对象存储按现有约定）、应用迁移、执行种子，并启动 Web 与 API（或明确指向等价现有命令组合）。日常开发启动（如 `pnpm start`）MUST NOT 默认强制灌种子，除非显式选择演示模式。（M5、NF-06）

#### Scenario: Operator follows demo docs

- **WHEN** 按 OPS 演示节执行推荐命令且本机 Docker/Node 可用
- **THEN** 能打开 Web、用演示账号登录并看到种子内容

#### Scenario: Default start without seed

- **WHEN** 开发者仅运行常规本地启动且未开启演示种子选项
- **THEN** 系统不自动写入演示种子（保持现有空库或既有数据行为）

### Requirement: Demo contents documented

OPS 或专用演示文档 MUST 列出：种子账号、空间名/slug、页面树概要、如何重置或跳过种子、与 `MVP_ACCEPTANCE` 的关系（可选对齐 G1 结构）。（NF-06）

#### Scenario: Docs list credentials and tree

- **WHEN** 打开演示文档
- **THEN** 可见演示登录方式与种子内容要点，以及重复执行/清理说明
