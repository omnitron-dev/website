---
id: "zh-tw/frontend/prism/cli"
slug: "/zh-tw/docs/frontend/prism/cli"
title: "元件 CLI"
description: "使用隨附的 CLI 初始化、檢視、複製與維護 Prism 元件。"
locale: "zh-tw"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# 元件 CLI {#component-cli}

`prism` 執行檔隨 `@omnitron-dev/prism` 套件一同提供。若希望元件能隨程式庫一併更新，請使用套件匯入；若希望在本地擁有一份由應用程式自行管理的原始碼複本，請使用 CLI。

在已安裝 Prism 的專案中執行：

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

可用指令包含 `init`、`add`、`remove`、`list`、`diff`、`update` 與 `doctor`。元件名稱會直接作為 `add` 的引數，`component` 並非中間層子指令。

## 指令參考 {#command-reference}

| 指令 | 用途 | 常用選項 |
| --- | --- | --- |
| `init` | 初始化專案設定 | `--defaults`, `--yes`, `--cwd` |
| `list` | 檢視可用項目 | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | 複製選取的項目 | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | 比較本地項目與登錄庫的差異 | `--cwd` |
| `update [components...]` | 更新已複製的項目 | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | 移除已安裝的項目 | `--force`, `--yes`, `--cwd` |
| `doctor` | 診斷專案設定狀態 | `--cwd` |

請執行 `pnpm exec prism <command> --help`，查看 lockfile 中所安裝版本的確切選項。

## 處理本地變更 {#work-with-local-changes}

在更新已複製的元件之前，請先提交或以其他方式保留本地修改。請先透過 `diff` 檢視差異。`--overwrite` 允許覆寫已修改的檔案；`remove --force` 則允許在已安裝項目曾被修改的情況下強制移除。這些旗標代表您對原始碼做出的明確決定。

`add --install` 也會一併安裝所選項目所需的 npm 相依套件。請將複製的原始碼與 package 及 lockfile 的變更差異一同檢閱。

## 程式化使用 {#programmatic-use}

`@omnitron-dev/prism/cli` 匯出了 `createCli`、`cli`、指令工廠函式、`PRISM_VERSION`、`DEFAULT_CONFIG` 以及相關設定型別。此為 Node.js 進入點，請勿將其納入瀏覽器應用程式的匯入圖（import graph）中。

關於元件本身的 API，請參閱[元件目錄](./components.md)、[區塊](./blocks.md)與[版面配置](./layouts.md)。[API 索引](../../reference/api-index.mdx)列出了所有已宣告的套件進入點。
