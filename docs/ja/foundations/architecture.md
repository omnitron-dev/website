---
sidebar_position: 2
id: "ja/foundations/architecture"
slug: "/ja/docs/foundations/architecture"
title: "フルスタックアーキテクチャ"
description: "自身が管理するインフラストラクチャ内で、Omnitron がバックエンド、通信、インターフェース、ドキュメント、および運用をどのように統合しているかを解説します。"
locale: "ja"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# アプリケーションから運用までを網羅する単一プラットフォーム {#one-platform-from-application-to-operation}

Omnitron は、明確な境界を備えたフルスタックプラットフォームです。同じプラットフォームを使用して、アプリケーションの開発、クライアントとの接続、コントラクトのドキュメント化、およびプロセスの運用を行えます。実行場所やデータの保存先はご自身で選択できます。それが設計の出発点となっている理由は、[プライバシーと所有権](./privacy.md)で説明しています。

## レイヤー構成 {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan はアプリケーションの内部で動作し、Omnitron はアプリケーションを監視・管理します。** Netron は両方のレベルで使用される通信コアであり、それぞれ異なるサービスと権限を備えています。ユーザーのアプリケーションセッションによって管理 API へのアクセス権が付与されることはありません。Lumen はナレッジを独立して公開するため、静的マニュアルの閲覧にスーパーバイザーが稼働している必要はありません。

運用図では常駐実行の構成を示しています。バックエンド、オーナー、ガーディアン、OS による監視・管理、およびアップデートの境界についての詳細は、[ノードおよびフリートアーキテクチャ](../omnitron/architecture.md)で解説しています。

## リクエストのエンドツーエンドの流れ {#a-request-end-to-end}

1. Prism インターフェースが、直接または React バインディングを介して Netron ブラウザクライアントを使用します。
2. クライアントは、設定済みのアプリケーションの HTTP または WebSocket エンドポイントへサービス呼び出しを送信します。
3. サービス境界が呼び出し元を認証し、操作を認可して、登録済みのアプリケーションコントラクトに従って入力を検証します。
4. Titan がサービスとその依存関係を解決し、アプリケーションコードが処理を実行します。
5. Netron が結果または構造化されたエラーを返却し、React バインディングがインターフェースを更新します。

共有された TypeScript サービスインターフェースにより、呼び出し側にはコンパイル時の型が提供されます。実行時の検証と認可には、別途設定されたスキーマとポリシーが必要です。型定義だけでは、任意のネットワークメッセージを検証することはできません。実行可能な登録処理とトランスポートのセットアップ例については、[クイックスタート](../getting-started/quickstart.md)を参照してください。

管理リクエストは、「オペレーター → バックエンド → オーナーまたはインフラストラクチャプロバイダー」という別の経路をたどります。これらの経路を明確に分けることで、アプリケーションの権限とインフラストラクチャの権限を独立して発展させることができます。

## パッケージの責務 {#where-each-package-lives-in-this-picture}

| レイヤー | パッケージ | 担当範囲 |
| --- | --- | --- |
| アプリケーションランタイム | `@omnitron-dev/titan` | モジュール、依存性注入、ライフサイクル、サーバーサイド Netron |
| ブラウザ通信 | `@omnitron-dev/netron-browser` | ブラウザ RPC トランスポートおよびクライアントコントラクト |
| React 連携 | `@omnitron-dev/netron-react` | クエリ、ミューテーション、サブスクリプションのバインディング |
| インターフェース | `@omnitron-dev/prism` | 共有コンポーネント、テーマ、レイアウト、インタラクションパターン |
| ナレッジ | `@omnitron-dev/lumen` および関連パッケージ | ドキュメントのコンパイル、ナビゲーション、ローカル検索、インタラクティブアイランド、エクスポート |
| 運用 | `@omnitron-dev/omnitron` | プロジェクト、スタック、プロセス、リリース、インフラストラクチャ、CLI、Console、MCP |
| 機能モジュール | `@omnitron-dev/titan-*` | オプションのデータベース、認証、スケジューリング、メトリクスなどのモジュール |
| 共有プリミティブ | Common、CUID、イベント、MessagePack、テスト用パッケージ | プラットフォーム全体で使用される再利用可能な構成要素 |

[Xec](https://xec.sh/) は、Omnitron ワークフローで使用される実行および自動化の基盤を提供します。Titan のデータベース統合では、データベース抽象化層として [Kysera](https://kysera.dev/) を使用しています。これらの関連プロジェクトは独自の API とリリース境界を持っており、ホスト型の Omnitron コントロールプレーンを必要としません。

## 横断的なコントラクト {#cross-cutting-concerns}

- **プライバシー:** データの送信先は設定された宛先によって決定され、コントロールプレーンの実行にベンダーの分析機能やクラウドアカウントは不要です。
- **セキュリティ:** 型付き API、入力検証、認証、および操作権限が連携して機能します。プライベートネットワークであるというだけでは認可にはなりません。
- **信頼性:** ライフサイクルの所有権、レディネス（準備状態）、永続的な状態、および観測された復旧結果には、それぞれ独立したコントラクトがあります。プロセスを起動することと、健全なデプロイメントとして受け入れることは同義ではありません。
- **再利用:** クライアントインターフェース、サーバーモジュール、オペレーター向け画面、およびドキュメントは、それぞれのコントラクトを個別に実装するのではなく、同一のプラットフォームコンポーネントを共有します。

各実装の配置場所を確認するには[モノレポマップ](./monorepo.md)を、監視・管理の境界を選択するには [Titan と Omnitron の比較](./titan-vs-omnitron.md)を参照してください。
