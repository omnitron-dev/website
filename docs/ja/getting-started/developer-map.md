---
id: "ja/getting-started/developer-map"
slug: "/ja/docs/getting-started/developer-map"
title: "開発者マップ"
description: "開発タスクからガイド、API リファレンス、検証手順へ直接アクセスするためのルート一覧です。"
locale: "ja"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# 開発者マップ {#developer-map}

現在取り組んでいるタスクを選択してください。各ルートでは、実践的なガイドと、アプリケーションが複雑になった際に必要となるリファレンスを結び付けています。

## バックエンドを構築する {#build-a-backend}

| タスク | ガイド | 検証 |
| --- | --- | --- |
| パッケージアクセスを設定する | [レジストリのセットアップ](./package-registry.md) | パッケージのメタデータを読み取り、アーカイブホストを確認する |
| サービスを起動する | [クイックスタート](./quickstart.md) · [ライフサイクル](../titan/application/lifecycle.md) | コンパイルし、RPC を 1 回呼び出して、正常に停止する |
| 依存関係を整理する | [モジュールシステム](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | グラフを解決し、オーバーライドをテストする |
| データを保存する | [データベース](../titan/modules/database.mdx) | マイグレーションを実行し、トランザクションのロールバックをテストする |
| 呼び出しを認証する | [トークン発行](../auth/token-issuance.md) · [RPC 認証](../titan/netron/authentication.md) | 認証情報の欠落、期限切れ、権限不足をテストする |
| テナントを分離する | [コンテキストガード](../titan/modules/rls.md) · [データベース](../titan/modules/database.mdx) | テナントを跨いだ読み取りおよび書き込みを試行する |
| 処理を協調させる | [ロック](../titan/modules/lock.mdx) · [スケジューラ](../titan/modules/scheduler.mdx) | ロックの喪失、ジョブの重複実行、シャットダウンをテストする |
| 依存先の障害から回復する | [レジリエンス](../titan/resilience/overview.md) | タイムアウト、リソース枯渇、回復の挙動を検証する |

## インターフェースを構築する {#build-an-interface}

| タスク | ガイド | 検証 |
| --- | --- | --- |
| 任意の UI から RPC を呼び出す | [ブラウザクライアント](../frontend/netron/browser.md) | 接続、呼び出し、型付きエラーの処理、切断を行う |
| React からクエリを実行する | [React バインディング](../frontend/netron/react.md) · [キャッシュ](../frontend/netron/caching.md) | 読み込み中、空状態、エラー、ミューテーション、キャッシュ無効化を確認する |
| 画面を構成する | [Prism コンポーネント](../frontend/prism/components.md) · [レイアウト](../frontend/prism/layouts.md) | キーボード操作と狭いビューポートでの表示を確認する |
| 入力を受け付ける | [フォーム](../frontend/prism/forms.md) | クライアント側バリデーションとサーバー側の拒否応答を確認する |
| 設定を永続化する | [状態管理](../frontend/prism/state.md) · [テーマ](../frontend/prism/theme.md) | ハイドレーションと永続化された状態のマイグレーションを確認する |
| REST エンドポイントを呼び出す | [HTTP クライアント](../frontend/prism/http.md) | キャンセル処理と明示的なリトライポリシーを確認する |
| コンポーネントのソースを調整する | [Prism CLI](../frontend/prism/cli.md) | コピーされたコードとレジストリとの差分を確認する |
| アクセシビリティを検証する | [アクセシビリティ](../frontend/prism/accessibility.md) | フォーカス、ラベル、両テーマ、ズーム表示を確認する |

## テストと運用を行う {#test-and-operate}

| タスク | ガイド | 検証 |
| --- | --- | --- |
| モジュールをテストする | [テスト](../testing/index.md) · [テストヘルパー](../testing/testing-package.md) | クリーンアップの完了を待機し、状態とストレージを分離する |
| アプリケーションを監視・管理する | [運用](../omnitron/overview.md) · [設定](../omnitron/configuration.md) | ヘルスチェック、再起動、シャットダウンの挙動を確認する |
| リリースを出荷する | [リリースライフサイクル](../omnitron/releases.md) | ビルド、ゲート判定、デプロイ、アテステーション、ロールバック演習を行う |
| デプロイメントを診断する | [CLI](../omnitron/cli.md) · [オブザーバビリティ](../omnitron/observability.md) | 実際のランタイムとその診断結果を確認する |
| 本番環境を準備する | [本番稼働準備](../deployment/production-readiness.md) | 障害発生時と復旧時の手順を検証する |

## プロジェクトを作成し作業を自動化する {#projects-and-automation}

| タスク | ガイド | 検証 |
| --- | --- | --- |
| スターターを選択する | [プロジェクトとスタック](../omnitron/projects.md#choose-a-project) | 生成されたサービス、データベース操作、または Xec タスクを実行する |
| エージェントチームを接続する | [Agent Studio](../omnitron/studio.md#team-room) | 範囲を定めたタスクを割り当て、プロジェクトルームで結果を確認する |
| ホストイベントに応答する | [イベントフロー](../omnitron/flows.md#disk-space) | 有効化する前に通常時・容量不足時・回復時の測定値をプレビューする |
| 中断された実行を調査する | [パイプライン](../omnitron/automation.md) | 再開する前にステップの結果とリモートのレシートを比較する |

## 正確な API を探す {#find-the-exact-api}

依存関係の選定には[パッケージ索引](../reference/packages.md)を、エクスポートやインポートパスを調べるには[API 索引](../reference/api-index.mdx)をご利用ください。モジュールの構成については[モジュールマップ](../titan/modules/module-map.mdx)で解説しており、用語の確認には[用語集](../reference/glossary.md)が役立ちます。

**Design RFC** と記載されたページは、追加の実装を必要とするアプリケーションアーキテクチャについて説明しています。RFC に記載されたコード構成を採用する前に、リリース済みのモジュールリファレンスをお読みください。
