---
id: "ja/reference/compatibility"
slug: "/ja/docs/reference/compatibility"
title: "互換性とステータス"
description: "ランタイム要件、パッケージの境界、バージョニング、および実装済みAPIと設計提案の区別について説明します。"
locale: "ja"
canonicalId: "reference/compatibility"
canonicalSha256: "197194b997575c7c"
---

# 互換性とステータス {#compatibility-and-status}

[APIインデックス](./api-index.mdx)には、公開エクスポートのGitスナップショットが記録されています。そこに記載されているコミットと、お使いのビルドを照合して確認してください。レジストリからインストールする場合は、同梱されている型定義ファイルおよび該当パッケージバージョンのタグを参照してください。[リリースノート](../community/changelog.md)には、リリース済みの機能とそのガイドへのリンクが記載されています。

| 対象領域 | 要件または境界 |
| --- | --- |
| Titan | Node.js 22以降（Bun `>=1.2.0` はオプション）、ESM |
| Lumen、`titan-lumen`、`netron-react`、および `testing` | Node.js 22.12以降（`>=22.12.0`） |
| Omnitron CLIおよびデーモン | Node.js 22.xでは22.14+、23.xでは23.6+、または24+（[インストール要件](../getting-started/installation.md#prerequisites)） |
| ストレージジョブジャーナル（`openStorageJournal`） | POSIXホストおよび `enableDefensive` と `StatementSync.prototype.iterate` を備えたNode.js `node:sqlite`（テスト済みベースライン：Node.js 24.13.0） |
| ソースワークスペース | pnpm 12.31.0（ルートの `packageManager` フィールドに指定されたバージョンを使用） |
| TypeScriptアプリケーション | レガシーデコレーターおよびデコレーターメタデータ（[クイックスタート](../getting-started/quickstart.md)を参照） |
| ブラウザーRPC | `netron-browser`（UIフレームワークに依存しないHTTPおよびWebSocket） |
| React統合 | `netron-react` およびPrism（ReactおよびUI依存関係については各パッケージの `peerDependencies` を参照） |
| その他のランタイム | [クロスランタイムテスト](../testing/cross-runtime.md)は一部のパッケージを対象としており、BunまたはDenoでのデーモンサポートを保証するものではありません |
| デーモンIPC | Unixソケット（デーモンを採用する前に、お使いのOSおよびデプロイ対象環境で動作を検証してください） |
| インフラストラクチャのプロビジョニング | コンテナーベースのインフラストラクチャにはDockerを使用（[ベアメタル](../deployment/bare-metal.md)には別途要件があります） |
| ドキュメントサイト | 独自のマニフェストとTypeScriptバージョンを持つ独立したLumenコンシューマー（未公開ソースには正規のSDKブリッジを、リリース済みパッケージにはレジストリロックを使用してください） |

## 実装済みAPIと設計の区別 {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room)と[イベントフロー](../omnitron/flows.md)には、0.4.15以降で利用可能なワークフローが含まれています（現在のリリース：`0.4.49`）。**Design proposal**または**Design RFC**と記されたページでは、追加の保証やアプリケーションレベルの動作について説明しています。[認可セクション](../auth/index.md)にはそのような設計が含まれており、完全な権限システムを自動的に導入するスイッチではありません。

デーモンでは、`admin`、`operator`、`viewer` のオペレーターロールが定義されています。アクセスは各メソッドの明示的なロールリストに照らしてチェックされます。コントロールプレーンの認証情報には別のサービスIDが使用されます。境界の詳細については[認証とRBAC](../omnitron/auth-rbac.md)を参照してください。エンドユーザー向けのロールは各アプリケーション側で独自に定義します。

## バージョニング {#versioning}

Omnitronは1.0未満（pre-1.0）の段階にあります。マイナーリリースで公開コントラクトが変更される可能性があります。アップグレードする前に、以下を実施してください。

1. [変更履歴](../community/changelog.md)と該当する移行ガイドを読む。
2. パッケージのロックファイルをコミットし、その厳密な依存関係グラフからビルドする。
3. 意図したコントラクトに対してサーバーとクライアントの両方をコンパイルする。
4. 実際のRPC呼び出し、認証、および復旧手順の動作確認を行う。
5. 以前のアプリケーションアーティファクトとデータベースの復旧計画を保持しておく。

共有型によりコンパイル時に非互換なコードを検出できますが、すでにデプロイ済みの古いクライアントが新しいサーバーを呼び出すことは防げません。そのようなケースに備えて、後方互換性または協調的なロールアウトを計画してください。

## 互換性の問題の報告 {#reporting-a-compatibility-problem}

パッケージのバージョン、Node.jsのバージョン、オペレーティングシステム、トランスポート、コンパイラー構成、および最小限の再現手順を添えて、[Issue](https://github.com/omnitron-dev/omni/issues)を作成してください。
