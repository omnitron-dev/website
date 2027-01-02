---
id: "frontend/prism/cli"
slug: "/docs/frontend/prism/cli"
title: Component CLI
description: Initialise, inspect, copy and maintain Prism components with the shipped CLI.
---

# Component CLI

The `prism` binary ships with `@omnitron-dev/prism`. Use package imports
for components you want to update with the library. Use the CLI when you
want a local copy whose source your application owns.

From a project with Prism installed:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

The commands are `init`, `add`, `remove`, `list`, `diff`, `update` and
`doctor` (`-v, --version` prints `PRISM_VERSION`). Item names are positional
arguments to `add`; `component` is not an intermediate subcommand. Prefix block
names with `block:` (for example `block:auth-forms`) in `add`, `diff`, `update`,
and `remove`. `init` writes `prism.config.json` and `add` / `update` / `remove`
track installed versions in `prism.lock.json`.

## Command reference {#command-reference}

| Command | Purpose | Useful options |
| --- | --- | --- |
| `init` | Initialise `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Inspect available items | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Generate local component/block files | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | Compare lockfile versions and missing/extra files | `--cwd` |
| `update [items...]` | Regenerate installed items whose version changed | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Remove installed items | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Diagnose the project's setup | `--cwd` |

Run `pnpm exec prism <command> --help` for the exact options in the version
installed in your lockfile.

## Work with local changes {#work-with-local-changes}

Commit or otherwise preserve local modifications before running `update` or
`remove`:

- **`add`** generates starter component/block files in your project and refuses
  to replace an existing directory unless `-o, --overwrite` is passed. Passing
  either `-i, --install` or `-y, --yes` installs the selected items' npm
  dependencies automatically — review the package and lockfile diff together
  with the generated source.
- **`diff`** checks recorded versions in `prism.lock.json` plus missing or
  extra files in each item directory (it is not a line-by-line patch diff).
- **`update`** regenerates items whose lockfile version differs from the CLI
  registry. Without `--overwrite`, existing files are copied into
  `.prism-backup/` first; passing `--overwrite` skips creating that backup.
- **`remove`** deletes the target item directory unconditionally — even without
  `--force` or `--yes`, it does **not** prompt or check for local edits in
  `v0.4.49`.

## Programmatic use {#programmatic-use}

`@omnitron-dev/prism/cli` exports `createCli`, `cli`, the individual command
factories (`initCommand`, `addCommand`, `removeCommand`, `listCommand`,
`diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`,
`DEFAULT_CONFIG`, `PrismConfigSchema`, and the `PrismConfig` types. This is a
Node.js entry point. Keep it out of a browser application's import graph.

For the component APIs themselves, use the
[component catalogue](./components.md), [blocks](./blocks.md) and
[layouts](./layouts.md). The [API index](../../reference/api-index.mdx)
lists declared package entry points.
