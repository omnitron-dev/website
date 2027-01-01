---
id: "ja/frontend/prism/cli"
slug: "/ja/docs/frontend/prism/cli"
title: "コンポーネント CLI"
description: "同梱されている CLI を使用して、Prism コンポーネントの初期化、検査、コピー、保守を行います。"
locale: "ja"
canonicalId: "frontend/prism/cli"
canonicalSha256: "b369b4af994aba3e"
---

# コンポーネント CLI {#component-cli}

`prism` バイナリは `@omnitron-dev/prism` に同梱されています。ライブラリと一緒に更新したいコンポーネントにはパッケージインポートを使用してください。アプリケーション側でソースを管理するローカルコピーが必要な場合は CLI を使用します。

Prism がインストールされたプロジェクトから実行します：

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

コマンドは `init`、`add`、`remove`、`list`、`diff`、`update`、`doctor` です（`-v, --version` は `PRISM_VERSION` を出力します）。アイテム名は `add` の位置引数として指定します。`component` は中間のサブコマンドではありません。`add`、`diff`、`update`、`remove` でブロック名を指定する際は `block:` プレフィックスを付けてください（例：`block:auth-forms`）。`init` は `prism.config.json` を書き込み、`add` / `update` / `remove` はインストール済みのバージョンを `prism.lock.json` で追跡します。

## コマンドリファレンス {#command-reference}

| コマンド | 用途 | 主なオプション |
| --- | --- | --- |
| `init` | `prism.config.json` を初期化する | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | 利用可能なアイテムを確認する | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | ローカルのコンポーネント / ブロックファイルを生成する | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | ロックファイルのバージョンと不足・余剰ファイルを比較する | `--cwd` |
| `update [items...]` | バージョンが変更されたインストール済みアイテムを再生成する | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | インストール済みアイテムを削除する | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | プロジェクトのセットアップを診断する | `--cwd` |

ロックファイルにインストールされているバージョンの正確なオプションを確認するには、`pnpm exec prism <command> --help` を実行してください。

## ローカル変更の扱い {#work-with-local-changes}

`update` または `remove` を実行する前に、ローカルの変更をコミットするか別の方法で保存してください：

- **`add`** はプロジェクト内にスターター用のコンポーネント / ブロックファイルを生成します。`-o, --overwrite` を指定しない限り、既存のディレクトリの上書きは拒否されます。`-i, --install` または `-y, --yes` を渡すと、選択したアイテムの npm 依存関係が自動的にインストールされます。パッケージおよびロックファイルの差分も生成されたソースとあわせて確認してください。
- **`diff`** は `prism.lock.json` に記録されたバージョンと、各アイテムディレクトリ内の不足ファイルや余剰ファイルを確認します（行単位のパッチ差分ではありません）。
- **`update`** はロックファイルのバージョンが CLI レジストリと異なるアイテムを再生成します。`--overwrite` を指定しない場合、既存のファイルは先に `.prism-backup/` にコピーされます。`--overwrite` を渡すと、このバックアップの作成はスキップされます。
- **`remove`** は対象のアイテムディレクトリを無条件で削除します。`v0.4.46` では、`--force` や `--yes` がない場合でも確認プロンプトの表示やローカル編集のチェックは**行われません**。

## プログラムからの利用 {#programmatic-use}

`@omnitron-dev/prism/cli` は `createCli`、`cli`、各コマンドファクトリ（`initCommand`、`addCommand`、`removeCommand`、`listCommand`、`diffCommand`、`updateCommand`、`doctorCommand`）、`PRISM_VERSION`、`DEFAULT_CONFIG`、`PrismConfigSchema`、および `PrismConfig` 型をエクスポートします。これは Node.js 向けのエントリーポイントであるため、ブラウザーアプリケーションのインポートグラフには含めないでください。

コンポーネント API 自体については、[コンポーネントカタログ](./components.md)、[ブロック](./blocks.md)、および[レイアウト](./layouts.md)を参照してください。[API インデックス](../../reference/api-index.mdx)には、宣言されているパッケージのエントリーポイントが一覧表示されています。
