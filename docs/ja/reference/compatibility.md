---
id: "ja/reference/compatibility"
slug: "/ja/docs/reference/compatibility"
title: "互換性とステータス"
description: "ランタイム要件、パッケージの境界、バージョニング、および実装済み API と設計提案の違いについて説明します。"
locale: "ja"
canonicalId: "reference/compatibility"
canonicalSha256: "0fc9b649dfeaef01"
---

# 互換性とステータス {#compatibility-and-status}

[API インデックス](./api-index.mdx)には公開エクスポートの Git スナップショットが記録されています。そこに記載されているコミットと使用しているビルドを照合してください。レジストリからインストールする場合は、同梱の型宣言と正確なパッケージバージョンに対応するタグを確認してください。[リリースノート](../community/changelog.md)からは、リリース済みの機能とそれらのガイドへリンクしています。

| 対象 | 要件または境界 |
| --- | --- |
| Titan | Node.js 22 以上（Bun `>=1.2.0` は任意）、ESM |
| Lumen、`titan-lumen`、`netron-react`、および `testing` | Node.js 22.12 以上（`>=22.12.0`） |
| Omnitron CLI およびデーモン | Node.js 22.14+（22.x 系）、23.6+（23.x 系）、または 24+（[インストール要件](../getting-started/installation.md#prerequisites)） |
| ソースワークスペース | pnpm 12.16.1。ルートの `packageManager` フィールドにあるバージョンを使用してください |
| TypeScript アプリケーション | レガシーデコレータとデコレータメタデータ。[クイックスタート](../getting-started/quickstart.md)を参照してください |
| ブラウザー RPC | `netron-browser`。HTTP および WebSocket に対応し、UI フレームワークから独立しています |
| React 連携 | `netron-react` および Prism。React と UI 依存関係については各パッケージの `peerDependencies` を確認してください |
| その他のランタイム | [クロスランタイムテスト](../testing/cross-runtime.md)は一部のパッケージを対象としており、Bun や Deno でのデーモンサポートを保証するものではありません |
| デーモン IPC | Unix ソケット。デーモンを採用する前に、お使いのオペレーティングシステムとデプロイ先環境で検証してください |
| インフラストラクチャのプロビジョニング | コンテナベースのインフラストラクチャには Docker が必要です。[ベアメタル](../deployment/bare-metal.md)には別途要件があります |
| ドキュメントサイト | 独自のマニフェストと TypeScript バージョンを持つ独立した Lumen コンシューマーです。未公開ソースには正規の SDK ブリッジを、リリース済みパッケージにはレジストリロックを使用してください |

## 実装済み API と設計提案の違い {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) と[イベントフロー](../omnitron/flows.md)には、0.4.15 以降で利用可能なワークフローが含まれています（現在のリリース：`0.4.43`）。**Design proposal** または **Design RFC** と記載されたページは、追加の保証やアプリケーションレベルの動作について説明しています。[認可セクション](../auth/index.md)にもそのような設計が含まれており、完全な権限システムをそのままインストールするスイッチではありません。

デーモンでは、`admin`、`operator`、`viewer` のオペレーターロールが定義されています。アクセスは各メソッドの明示的なロールリストと照合して検証されます。コントロールプレーンの認証情報には、別のサービス ID が使用されます。境界の詳細については [Auth & RBAC](../omnitron/auth-rbac.md) を参照してください。エンドユーザー向けのロールは各アプリケーションで独自に定義します。

## バージョニング {#versioning}

Omnitron は 1.0 未満のバージョンです。マイナーリリースでも公開コントラクトが変更される場合があります。アップグレードする前に、以下を実施してください：

1. [変更履歴](../community/changelog.md)と関連する移行ガイドを読む。
2. パッケージのロックファイルをコミットし、その正確な依存関係グラフからビルドする。
3. 意図したコントラクトに対してサーバーとクライアントの両方をコンパイルする。
4. 実際の RPC 呼び出し、認証、およびリカバリ手順を実行して確認する。
5. 以前のアプリケーションアーティファクトとデータベースのリカバリ計画を保持する。

共有型はコンパイル時に互換性のないコードを検出できますが、すでにデプロイされている古いクライアントが新しいサーバーを呼び出すことまでは防げません。そのようなケースに備えて、後方互換性の維持または協調的なロールアウトを計画してください。

## 互換性の問題を報告する {#reporting-a-compatibility-problem}

パッケージバージョン、Node.js バージョン、オペレーティングシステム、トランスポート、コンパイラ設定、および最小限の再現手順を添えて、[Issue](https://github.com/omnitron-dev/omni/issues) を作成してください。
