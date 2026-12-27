---
id: "ja/reference/compatibility"
slug: "/ja/docs/reference/compatibility"
title: "互換性とステータス"
description: "ランタイム要件、パッケージ境界、バージョニング、および実装済み API と設計提案の違いについて説明します。"
locale: "ja"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# 互換性とステータス {#compatibility-and-status}

[API インデックス](./api-index.mdx)はパブリックエクスポートの Git スナップショットを記録しています。表示されているコミットと、ご利用中のビルドを照合してください。レジストリからインストールした場合は、同梱の型定義ファイルおよび正確なパッケージバージョンのタグを参照してください。[リリースノート](../community/changelog.md)には、リリース済み機能とそのガイドへのリンクが掲載されています。

| 対象領域 | 要件または境界 |
| --- | --- |
| Titan | Node.js 22 以降、ESM |
| Omnitron CLI およびデーモン | 22.x 系では Node.js 22.14+、23.x 系では 23.6+、または 24+（[インストール要件](../getting-started/installation.md#prerequisites)） |
| ソースワークスペース | pnpm 12.16.1。ルートの `packageManager` フィールドに記載されたバージョンを使用してください |
| TypeScript アプリケーション | レガシーデコレーターとデコレーターメタデータ。[クイックスタート](../getting-started/quickstart.md)を参照してください |
| ブラウザー RPC | `netron-browser`。UI フレームワークに依存しない HTTP および WebSocket 通信 |
| React 連携 | `netron-react` および Prism。React と UI の依存関係については各パッケージの `peerDependencies` を参照してください |
| その他のランタイム | [クロスランタイムテスト](../testing/cross-runtime.md)は一部のパッケージを対象としており、Bun や Deno 上でのデーモンサポートを保証するものではありません |
| デーモン IPC | Unix ソケット。デーモンを採用する前に、ご利用の OS とデプロイターゲットを検証してください |
| インフラストラクチャのプロビジョニング | コンテナーベースのインフラには Docker を使用。[ベアメタル](../deployment/bare-metal.md)には別途要件があります |
| ドキュメントサイト | 独自のマニフェストと TypeScript バージョンを持つ独立した Lumen コンシューマー。未公開ソースには正規の SDK ブリッジを、リリース済みパッケージにはレジストリロックを使用してください |

## 実装済み API と設計の違い {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) および [Event flows](../omnitron/flows.md) には、0.4.15 で利用可能なワークフローが含まれています。**Design proposal** または **Design RFC** と記載されたページは、追加の保証やアプリケーションレベルの動作について説明しています。[認可セクション](../auth/index.md)にはそのような設計が含まれており、完全な権限システムを一括でインストールするスイッチではありません。

デーモンでは `admin`、`operator`、および `viewer` のオペレーターロールが定義されています。アクセス権は各メソッドの明示的なロールリストに対してチェックされます。コントロールプレーンの認証情報には、別のサービス ID が使用されます。境界の詳細については [Auth & RBAC](../omnitron/auth-rbac.md) を参照してください。アプリケーション固有のエンドユーザーロールは、各アプリケーション側で定義します。

## バージョニング {#versioning}

Omnitron は 1.0 未満のバージョンです。マイナーリリースでパブリックコントラクトが変更される場合があります。アップグレードする前に、次の手順を実施してください。

1. [変更履歴](../community/changelog.md)および関連する移行ガイドを読む。
2. パッケージのロックファイルをコミットし、その正確な依存関係グラフからビルドする。
3. 目的のコントラクトに対してサーバーとクライアントの両方をコンパイルする。
4. 実際の RPC 呼び出し、認証、および復旧手順をテストする。
5. 以前のアプリケーションアーティファクトとデータベースの復旧計画を保持する。

型を共有することでコンパイル時に非互換なコードを検出できますが、すでにデプロイされている古いクライアントが新しいサーバーを呼び出すことを防ぐことはできません。そのようなケースでは、後方互換性を確保するか、計画的なロールアウトを実施してください。

## 互換性の問題を報告する {#reporting-a-compatibility-problem}

パッケージのバージョン、Node.js のバージョン、OS、トランスポート、コンパイラー設定、および最小限の再現手順を添えて [issue](https://github.com/omnitron-dev/omni/issues) を作成してください。
