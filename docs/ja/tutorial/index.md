---
sidebar_position: 1
id: "ja/tutorial/index"
slug: "/ja/docs/tutorial"
title: "概要"
description: "空のフォルダからアプリのデプロイまでを学ぶ 6 ステップのチュートリアルです。"
locale: "ja"
canonicalId: "tutorial/index"
canonicalSha256: "713fe7484d2dad86"
---

# チュートリアル — ゼロからデプロイまで {#tutorial-from-zero-to-deployed}

[最初の HTTP 呼び出し](../getting-started/quickstart.md#inside-the-call)をベースに構築します。各ステップでは 1 つずつレイヤーを追加し、次に進む前の確認手順を用意しています。ワークスペース全体で同じ Omnitron SDK リリースを使用してください。これらのサンプルは 0.4.47 を対象としています。

完了すると、次のものが手に入ります：
- 認証とデータベースを備えた Titan バックエンド
- React + Prism + netron-react によるフロントエンド
- ユニット / 統合 / E2E の各テスト
- 単一ホスト向けの Docker Compose デプロイ構成

## ステップ一覧 {#the-steps}

| ステップ | 構築するもの | 所要時間 |
| ---- | -------------- | ---- |
| [1. スキャフォールド](./01-scaffold.md) | 空のモノレポ → Hello を返す最初の Titan アプリ | 10 分 |
| [2. サービス](./02-service.md) | 実際のデータベースをバックエンドに持つ型付き RPC サービス | 20 分 |
| [3. 認証](./03-auth.md) | JWT サインイン、セッション、ロール制御されたメソッド | 25 分 |
| [4. フロントエンド](./04-frontend.md) | サービスを呼び出す React + Prism + netron-react UI | 30 分 |
| [5. テスト](./05-tests.md) | ユニット / モジュール / 統合 / E2E のテストカバレッジ | 25 分 |
| [6. デプロイ](./06-deploy.md) | サーバーへの Docker Compose スタックデプロイ | 30 分 |

合計：初期状態から約 2.5 時間です。

## 進め方のルール {#conventions}

- 各ステップはワークスペースルートから開始してください。記載されているファイルの親ディレクトリを作成し、`<like this>` のようにマークされたプレースホルダーを置き換えてください。
- 各ステップは、前のステップが終了した状態から始まります。
- 最終的なコードは、モノレポ内の `apps/api/` および `apps/web/` に配置されます。

## 前提条件 {#prerequisites}

- [サービスとスーパーバイザー用の Node.js](../getting-started/installation.md#prerequisites)
- [プロジェクトレジストリルーティング](../getting-started/package-registry.md#pnpm)設定済みの pnpm 12
- ローカル PostgreSQL およびデプロイステップ用の Docker
- ステップ 2 と 3 の SQL ファイルを実行するための `psql` クライアント
- コードエディター（TypeScript には VS Code を推奨します）

## このチュートリアルの前提知識 {#what-this-tutorial-assumes-you-know}

- 実務でアプリを出荷した経験があるレベルの TypeScript 知識
- 「useState + useEffect」レベルの React 知識
- 基本的な SQL の知識
- Git の基本操作

以下の知識は**不要**です：

- DI の経験（必要に応じて説明します）
- RPC フレームワークの知識（Netron について順を追って解説します）
- デコレーターの知識（TypeScript レベルであり、例を通じて習得できます）

## 完了後に習得できること {#when-youre-done}

次のことができるようになります：
- Titan サービスを定義し、Netron 経由で公開する
- DI コンテナを効果的に活用する
- 認証と RLS を組み込む
- エンドツーエンドの型を備えた React UI を構築する
- あらゆるレイヤーでテストを実施する
- 本番環境へデプロイする

その後は[リファレンスドキュメント](../intro.md)で理解を深めてください。すべてのモジュール、すべての API、すべてのレシピを網羅しています。
