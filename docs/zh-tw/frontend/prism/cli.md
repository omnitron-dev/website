---
id: "zh-tw/frontend/prism/cli"
slug: "/zh-tw/docs/frontend/prism/cli"
title: "元件 CLI"
description: "使用隨附的 CLI 初始化、檢查、複製與維護 Prism 元件。"
locale: "zh-tw"
canonicalId: "frontend/prism/cli"
canonicalSha256: "b369b4af994aba3e"
---

# 元件 CLI {#component-cli}

`prism` 執行檔隨附於 `@omnitron-dev/prism`。若希望元件能隨函式庫同步更新，請使用套件匯入；若需要一份由您的應用程式擁有原始碼的本機複本，則請使用 CLI。

在已安裝 Prism 的專案中執行：

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

可用指令包含 `init`、`add`、`remove`、`list`、`diff`、`update` 與 `doctor`（`-v, --version` 會印出 `PRISM_VERSION`）。項目名稱為 `add` 的位置引數；`component` 並非中間子指令。在 `add`、`diff`、`update` 與 `remove` 中，區塊名稱請加上 `block:` 前綴（例如 `block:auth-forms`）。`init` 會寫入 `prism.config.json`，而 `add` / `update` / `remove` 則會在 `prism.lock.json` 中追蹤已安裝的版本。

## 指令參考 {#command-reference}

| 指令 | 用途 | 常用選項 |
| --- | --- | --- |
| `init` | 初始化 `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | 檢查可用項目 | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | 產生本機元件／區塊檔案 | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | 比對鎖定檔版本與缺少／多餘的檔案 | `--cwd` |
| `update [items...]` | 重新產生版本已變更的已安裝項目 | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | 移除已安裝的項目 | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | 診斷專案設定 | `--cwd` |

請執行 `pnpm exec prism <command> --help`，查看您的鎖定檔中所安裝版本的確切選項。

## 處理本機變更 {#work-with-local-changes}

執行 `update` 或 `remove` 之前，請先提交或以其他方式保留本機修改：

- **`add`** 會在您的專案中產生入門元件／區塊檔案，且除非傳入 `-o, --overwrite`，否則會拒絕取代現有目錄。傳入 `-i, --install` 或 `-y, --yes` 會自動安裝所選項目的 npm 相依套件——請一併檢視套件與鎖定檔差異以及產生的原始碼。
- **`diff`** 會檢查 `prism.lock.json` 中記錄的版本，以及每個項目目錄中缺少或多餘的檔案（這並非逐行比對的修補差異）。
- **`update`** 會重新產生鎖定檔版本與 CLI 登錄檔不同的項目。若未加上 `--overwrite`，現有檔案會先複製到 `.prism-backup/`；傳入 `--overwrite` 則會跳過建立該備份。
- **`remove`** 會無條件刪除目標項目目錄——在 `v0.4.46` 中，即使未加上 `--force` 或 `--yes`，也**不會**提示或檢查本機編輯。

## 程式化使用 {#programmatic-use}

`@omnitron-dev/prism/cli` 匯出 `createCli`、`cli`、各個指令工廠函式（`initCommand`、`addCommand`、`removeCommand`、`listCommand`、`diffCommand`、`updateCommand`、`doctorCommand`）、`PRISM_VERSION`、`DEFAULT_CONFIG`、`PrismConfigSchema` 以及 `PrismConfig` 型別。這是 Node.js 進入點，請勿將其納入瀏覽器應用程式的匯入圖中。

如需元件 API 本身的說明，請參閱[元件目錄](./components.md)、[區塊](./blocks.md)與[版面配置](./layouts.md)。[API 索引](../../reference/api-index.mdx)列出了已宣告的套件進入點。
