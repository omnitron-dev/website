---
id: "ja/frontend/prism/cli"
slug: "/ja/docs/frontend/prism/cli"
title: "コンポーネント CLI"
description: "同梱の CLI を使用して、Prism コンポーネントの初期化、検査、コピー、および保守を行います。"
locale: "ja"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# コンポーネント CLI {#component-cli}

`prism` バイナリは `@omnitron-dev/prism` に同梱されています。ライブラリとあわせて更新したいコンポーネントにはパッケージインポートを使用し、アプリケーション自身がソースを所有するローカルコピーが必要な場合は CLI を使用してください。

Prism がインストールされたプロジェクトで実行します：

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

コマンドは `init`、`add`、`remove`、`list`、`diff`、`update`、および `doctor` です。コンポーネント名は `add` の引数として渡します。`component` という中間サブコマンドはありません。

## コマンドリファレンス {#command-reference}

| コマンド | 目的 | 主なオプション |
| --- | --- | --- |
| `init` | プロジェクト設定を初期化する | `--defaults`, `--yes`, `--cwd` |
| `list` | 利用可能な項目を確認する | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | 選択した項目をコピーする | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | ローカル項目とレジストリを比較する | `--cwd` |
| `update [components...]` | コピー済みの項目を更新する | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | インストール済みの項目を削除する | `--force`, `--yes`, `--cwd` |
| `doctor` | プロジェクトのセットアップを診断する | `--cwd` |

ロックファイルにインストールされているバージョンでの正確なオプションについては、`pnpm exec prism <command> --help` を実行してください。

## ローカル変更の扱い {#work-with-local-changes}

コピーしたコンポーネントを更新する前に、ローカルでの変更をコミットするか別の方法で保持してください。まず `diff` を確認します。`--overwrite` は変更されたファイルの置き換えを許可し、`remove --force` はインストール済み項目が変更されていても削除を許可します。これらのフラグは、ソースに対する明示的な判断となります。

`add --install` は、選択した項目の npm 依存関係もインストールします。コピーされたソースとあわせて、パッケージおよびロックファイルの差分を確認してください。

## プログラムからの利用 {#programmatic-use}

`@omnitron-dev/prism/cli` は `createCli`、`cli`、コマンドファクトリ、`PRISM_VERSION`、`DEFAULT_CONFIG`、および設定型をエクスポートします。これは Node.js のエントリーポイントです。ブラウザーアプリケーションのインポートグラフには含めないでください。

コンポーネントの API 自体については、[コンポーネントカタログ](./components.md)、[ブロック](./blocks.md)、および[レイアウト](./layouts.md)を参照してください。[API インデックス](../../reference/api-index.mdx)には、宣言されたパッケージエントリーポイントが一覧表示されています。
