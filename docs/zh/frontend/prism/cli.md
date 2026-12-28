---
id: "zh/frontend/prism/cli"
slug: "/zh/docs/frontend/prism/cli"
title: "组件 CLI"
description: "使用随附的 CLI 初始化、检查、复制和维护 Prism 组件。"
locale: "zh"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# 组件 CLI {#component-cli}

`prism` 可执行文件随 `@omnitron-dev/prism` 一同发布。如果你希望组件随库一起更新，请使用包导入；如果你希望获得由应用程序自行维护源码的本地副本，请使用该 CLI。

在已安装 Prism 的项目中运行：

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

可用命令包括 `init`、`add`、`remove`、`list`、`diff`、`update` 和 `doctor`。组件名称直接作为 `add` 的参数；不存在中间子命令 `component`。

## 命令参考 {#command-reference}

| 命令 | 用途 | 常用选项 |
| --- | --- | --- |
| `init` | 初始化项目配置 | `--defaults`、`--yes`、`--cwd` |
| `list` | 查看可用条目 | `--components`、`--blocks`、`--category`、`--json` |
| `add [components...]` | 复制选定条目 | `--all`、`--path`、`--install`、`--overwrite`、`--cwd` |
| `diff [components...]` | 将本地条目与注册表对比 | `--cwd` |
| `update [components...]` | 更新已复制的条目 | `--all`、`--overwrite`、`--yes`、`--cwd` |
| `remove <components...>` | 移除已安装的条目 | `--force`、`--yes`、`--cwd` |
| `doctor` | 诊断项目配置 | `--cwd` |

运行 `pnpm exec prism <command> --help`，查看当前 lockfile 所安装版本中的确切选项。

## 处理本地更改 {#work-with-local-changes}

在更新已复制的组件之前，请先提交或以其他方式保留本地修改，并先通过 `diff` 进行检查。`--overwrite` 允许替换已修改的文件；`remove --force` 允许在已安装条目已被修改的情况下仍执行移除。这些标志代表你对源码做出的显式决策。

`add --install` 还会安装所选条目的 npm 依赖。请将包文件和 lockfile 的差异与复制过来的源码一并审查。

## 编程式使用 {#programmatic-use}

`@omnitron-dev/prism/cli` 导出了 `createCli`、`cli`、命令工厂函数、`PRISM_VERSION`、`DEFAULT_CONFIG` 以及相关配置类型。这是一个 Node.js 入口点，请勿将其纳入浏览器应用程序的导入图中。

如需了解组件 API 本身，请参阅[组件目录](./components.md)、[区块](./blocks.md)和[布局](./layouts.md)。[API 索引](../../reference/api-index.mdx)列出了所有已声明的包入口点。
