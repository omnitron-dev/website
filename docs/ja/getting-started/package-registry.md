---
sidebar_position: 0
id: "ja/getting-started/package-registry"
slug: "/ja/docs/getting-started/package-registry"
title: "パッケージレジストリ"
description: "トークンなしで公開済みパッケージをインストールし、パッケージソースを確認してルーティングや整合性のエラーを解決します。"
locale: "ja"
canonicalId: "getting-started/package-registry"
canonicalSha256: "66bb25078d32decb"
---

# Omnitron レジストリに接続する {#connect-to-the-omnitron-registry}

**サインインせずにパッケージをインストールできます。** Omnitron、Xec、Kysera、およびそれらのサードパーティ依存関係には `https://registry.omnitron.dev/` を使用します。特別なアクセス権限が必要なのはパブリッシャーのみです。

| 目的 | 開始先 |
| --- | --- |
| 最初のパッケージを検証する | [公開バージョンの読み取り](#access) |
| アプリケーションを設定する | [プロジェクトレジストリの設定](#project) |
| CI でビルドする | [固定されたロックファイルの使用](#ci) |
| プラットフォームリリースを公開する | [リリースプロセス](../community/contributing.md#release-process) |

## 1. パッケージへのアクセスを確認する {#access}

プロジェクトの設定を変更する前に、[クイックスタート](./quickstart.md)で使用されている正確な Titan リリースを確認してください。

```bash
npm view @omnitron-dev/titan@0.4.51 version --registry=https://registry.omnitron.dev/
```

`0.4.51` が返されるはずです。これにより、特定のパッケージの公開済みメタデータが確認されます。レジストリのルートや ping だけでは、そのバージョンが利用可能かどうかを確認できません。

## 2. プロジェクトレジストリを設定する {#project}

レジストリは `@omnitron-dev`、`@xec-sh`、および `@kysera` パッケージをホストし、サードパーティの依存関係をプロキシします。これらのダウンロードをまとめるために、デフォルトルートとスコープ固有のルートの両方を設定してください。

### npm {#npm}

次のエントリをプロジェクトの `.npmrc` に追加します。npm はグローバルインストール時にプロジェクトファイルを無視するため、グローバル CLI をインストールするときは `--registry=https://registry.omnitron.dev/` を渡してください。

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

ワークスペースルートの `pnpm-workspace.yaml` にこのマッピングをマージします。既存のワークスペースパッケージやその他の設定は保持してください。`@` エントリはデフォルトのレジストリを設定します。その他のエントリは、管理対象の 3 つのスコープを明示的にルーティングします。

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

インストールする前に、ワークスペースからルートを確認してください。tarball の URL は `https://registry.omnitron.dev/` で始まる必要があります。

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. インストールと検証 {#verify}

新しいプロジェクトの場合は、[クイックスタート](./quickstart.md)に従ってください。既存のチェックアウトの場合は、ピン留めされたパッケージマネージャーとロックファイルを使用してください。`pnpm-lock.yaml` がある場合は `pnpm install --frozen-lockfile` を実行します。`package-lock.json` がある場合は `npm ci` を実行します。

ソースコミット、公開済みパッケージ、および実行中のデーモンは、それぞれ異なるバージョンを持つ場合があります。アップグレードを診断する前に、インストールされたパッケージとレジストリタグを比較してください。

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

正確なリリースについては、その `dist.integrity` をロックファイルおよび[ダウンロードしたアーカイブ](../omnitron/releases.md#promoting-a-dependency-from-npm)の SHA-512 と比較してください。実行中のノードについては、[各ロールを検査](../omnitron/cli.md#check-a-running-node)してください。

## CI でパッケージを読み取る {#ci}

レジストリのルーティング、パッケージマネージャーのピン留め、およびロックファイルをコミットしてください。ローカルで実行するのと同じ固定コマンドでインストールします。公開用の認証情報は、ビルドジョブ、キャッシュ、およびログに含めないでください。

[Web サイトのビルド](../lumen/this-site.md)では、インストールの前にパッケージマネージャーのアーカイブをロックファイルと照合して確認します。公開には別の[リリースワークフロー](../community/contributing.md#release-process)を使用します。

## インストールを診断する {#troubleshooting}

| 症状 | 次の確認事項 |
| --- | --- |
| インストール時の `401` または `E401` | ユーザー設定内の有効な URL と古いレジストリ認証情報を確認してください。クリーンな環境から[パッケージの確認](#access)を再試行してください。 |
| `403` | スコープと操作を確認してください。パブリック読み取りアクセスには公開権限は付与されません。 |
| `404` | `npm view` を使用して正確なパッケージとバージョンを確認してください。リリースが公開されていることを確認してください。 |
| リクエストが古いレジストリに送信される | ワークスペースのマッピング、環境変数のオーバーライド、およびロックファイル内の明示的なアーカイブ URL を確認してください。ロックされた URL を変更する前に、アーカイブのダイジェストを検証してください。 |
| pnpm がパッケージが新しすぎると報告する | インポートされたアーカイブには最近の公開タイムスタンプが付いている場合があります。経過期間を待つか、SHA-512 検証の後にその正確なバージョンに対する一時的な例外をリクエストしてください。ワークスペースポリシーは有効のままにしてください。 |
| 整合性の不一致 | 中断してください。再試行する前に、正確なバージョン、レジストリのレスポンス、ロックファイル、およびリリースレシートを比較してください。 |

レジストリには監査エンドポイントがありません。[Web サイトのビルド](../lumen/this-site.md)では、ロックされたバージョンを個別に確認します。パッケージへのアクセスとアドバイザリの確認は独立して失敗する可能性があります。
