---
id: "zh/frontend/prism/cli"
slug: "/zh/docs/frontend/prism/cli"
title: "组件 CLI"
description: "使用内置 CLI 初始化、检查、复制和维护 Prism 组件。"
locale: "zh"
canonicalId: "frontend/prism/cli"
canonicalSha256: "ab50b3e029e64760"
---

# 组件 CLI {#component-cli}

`prism` 可执行文件随 `@omnitron-dev/prism` 一同发布。如果你希望组件随库一起更新，请使用包导入；如果你希望拥有本地副本并由应用自行维护源码，请使用 CLI。

在已安装 Prism 的项目中：

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

可用命令包括 `init`、`add`、`remove`、`list`、`diff`、`update` 和 `doctor`（`-v, --version` 会输出 `PRISM_VERSION`）。条目名称是 `add` 的位置参数；`component` 并非中间子命令。在 `add`、`diff`、`update` 和 `remove` 中，区块名称需要加上 `block:` 前缀（例如 `block:auth-forms`）。`init` 会写入 `prism.config.json`，而 `add` / `update` / `remove` 会在 `prism.lock.json` 中追踪已安装的版本。

## 命令参考 {#command-reference}

| 命令 | 用途 | 常用选项 |
| --- | --- | --- |
| `init` | 初始化 `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | 查看可用条目 | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | 生成本地组件/区块文件 | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | 比较锁文件版本与缺失/多余文件 | `--cwd` |
| `update [items...]` | 重新生成版本已变更的已安装条目 | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | 移除已安装条目 | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | 诊断项目配置 | `--cwd` |

运行 `pnpm exec prism <command> --help` 可查看锁文件中所安装版本的确切选项。

## 处理本地修改 {#work-with-local-changes}

在运行 `update` 或 `remove` 之前，请先提交或以其他方式保留本地修改：

- **`add`** 会在项目中生成初始组件/区块文件，除非传入 `-o, --overwrite`，否则拒绝覆盖现有目录。传入 `-i, --install` 或 `-y, --yes` 会自动安装所选条目的 npm 依赖——请连同生成的源码一起审查包清单和锁文件差异。
- **`diff`** 会检查 `prism.lock.json` 中记录的版本以及各条目目录中缺失或多余的文件（它不是逐行补丁差异比较）。
- **`update`** 会重新生成锁文件版本与 CLI 注册表不一致的条目。未传入 `--overwrite` 时，现有文件会先复制到 `.prism-backup/`；传入 `--overwrite` 则跳过创建该备份。
- **`remove`** 会无条件删除目标条目目录——即使未传入 `--force` 或 `--yes`，在 `v0.4.49` 中也**不会**提示确认或检查本地编辑。

## 编程方式使用 {#programmatic-use}

`@omnitron-dev/prism/cli` 导出了 `createCli`、`cli`、各个命令工厂（`initCommand`、`addCommand`、`removeCommand`、`listCommand`、`diffCommand`、`updateCommand`、`doctorCommand`）、`PRISM_VERSION`、`DEFAULT_CONFIG`、`PrismConfigSchema` 以及 `PrismConfig` 类型。这是一个 Node.js 入口点，请勿将其纳入浏览器应用的导入图中。

有关组件 API 本身，请参阅[组件目录](./components.md)、[区块](./blocks.md)和[布局](./layouts.md)。[API 索引](../../reference/api-index.mdx)列出了声明的包入口点。
