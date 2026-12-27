---
sidebar_position: 1
id: "ja/titan/overview"
slug: "/ja/docs/titan/overview"
title: "Titan フレームワーク"
description: "DI、ライフサイクル、バリデーション、トランスポート非依存の RPC プレーンを備えた、コンポーザブルな TypeScript バックエンドフレームワーク。"
locale: "ja"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Titan フレームワーク {#titan-framework}

Titan は**バックエンドフレームワーク**です。Node.js アプリケーション内で動作し、`node dist/main.js` で直接起動できます。ランタイム依存関係をインストールし、選択したモジュールに必要な設定とインフラストラクチャを用意してください。本番環境へのデプロイには、アプリケーション固有のレディネス（準備状態）、セキュリティ、データマイグレーション、リカバリ手順も必要です。詳しくは[本番環境への対応](../deployment/production-readiness.md)を参照してください。

> **Titan は単体で完結しています。** [Omnitron](../omnitron/overview.md)
> はその上に載る独立したオプトインレイヤーであり、マルチアプリフリート、
> Web コンソール、宣言的なインフラプロビジョニング、AI エージェント向け
> MCP サーバーなどに役立ちます。単一のバックエンドサービスであれば必要ありません。
> 正確な境界については、[Titan と Omnitron の比較](../foundations/titan-vs-omnitron.md)を
> 参照してください。

コアは意図的に小さく、サーフェス（提供機能）は広く設計されています。
焦点を絞ったアプリケーションカーネルと、豊富なオプトインモジュールのカタログで
構成されています。

## Titan とは何か {#what-titan-is}

バックエンドフレームワークは、本来であれば自前で構築する必要がある次の 4 つの機能を提供します。

1. **構造を宣言する方法** — どのようなサービスが存在し、互いにどう依存し、
   いつ起動・停止するかを定義します。
2. **サービスを公開する方法** — 認証を伴い、オブザーバビリティを組み込んだ状態で
   ネットワーク越しに公開します。
3. **運用する方法** — 設定管理、ロギング、ヘルスチェック、メトリクス、
   トレース、スケジュール実行などを扱います。
4. **復旧する方法** — 型付きエラー、グレースフルシャットダウン、リトライ、
   サーキットブレーカー、ロックを提供します。

Titan は、意図的に最小限に抑えたコア（`Application`、`Container`、`Lifecycle`）と、
実際に必要なランタイムへと自在に組み合わせられるモジュールライブラリによって、
これら 4 つすべてを提供します。

## Titan が提供しないもの {#what-titan-is-not}

- **「すべてをこなす」オールインワンランタイムではありません。** モジュールは個別に
  インストール可能なワークスペースパッケージです。必要なものを 1 つだけ選んで
  Titan アプリケーションを実行することもできます。
- **無方針（opinion-free）ではありません。** Titan は明示性について強い設計方針を
  持っています。すなわち、宣言されたプロバイダーと明示的なライフサイクルの所有権です。
  リクエストコンテキストは、トランスポートおよび認証 API が必要とする箇所で
  AsyncLocalStorage を使用します。
- **互換性のある汎用デコレータ API ではありません。** Titan の依存性注入は
  Nexus が提供しており、Titan と Netron は独自のモジュール、ライフサイクル、
  サービスコントラクトを定義しています。既存のアプリケーションを移行する際は、
  これらの境界を確認してください。[NestJS 移行ガイド](./migrations/from-nestjs.md)では
  API の対応関係を示していますが、類似性は設計上の由来を意味するものではありません。
  ランタイムサポートについては[互換性](../reference/compatibility.md)を参照してください。

## メンタルモデル {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Application カーネルはコンテナ、ライフサイクル、イベントバスを所有します。
モジュールはコンテナにプロバイダーを登録します。サービスはプロバイダーの一種であり、
自身を Netron にも登録します。Netron はそれらをトランスポート越しに公開し、
ミドルウェアがすべての呼び出しをラップします。

基本はこれだけです。オプションのエコシステムモジュール、バリデーションデコレータ、
レジリエンスヘルパーなど、その他の機能はすべてこれら 4 つのプリミティブの上に構築されています。

## このセクションで扱う内容 {#what-this-section-covers}

ここは Titan 自体のリファレンスセクションです。内容は技術的で密度が高く、
[イントロダクション](../intro.md)を読み、
[クイックスタート](../getting-started/quickstart.md)を一通り完了していることを前提としています。

| 領域                                                          | 読むタイミング                                        |
| ------------------------------------------------------------- | ----------------------------------------------------- |
| [コンセプト](./concepts/design-principles.md)                   | Titan ベースの新しいシステムを設計する前              |
| [アプリケーション](./application/bootstrap.md)                | アプリを起動、停止、または監視するとき                |
| [モジュール](./modules-system/defining-modules.md)            | サービスを再利用可能な単位に整理するとき              |
| [依存性注入](./di/overview.md)                                | オブジェクトの構築方法を制御する必要があるとき        |
| [デコレータ](./decorators/index.md)                           | フレームワークが提供するすべてのデコレータのリファレンス |
| [バリデーション](./validation/overview.md)                    | 入力が信頼境界を越えるとき                            |
| [エラー](./errors/overview.md)                                | 型付きで分類可能な障害処理が必要なとき                |
| [Netron RPC](./netron.md)                                     | ネットワーク越しにサービスを公開するとき              |
| [設定](./configuration/overview.md)                           | ランタイムが設定を読み込む必要があるとき              |
| [ロギング](./logging/overview.md)                             | コンテキストを認識した構造化ログが必要なとき          |
| [トレーシング](./tracing.md)                                  | サービスをまたいだ処理を関連付けるとき                |
| [レジリエンス](./resilience/overview.md)                      | 部分的な障害に備えて防御するとき                      |
| [テスト](./testing/overview.md)                               | 高速で決定論的なテストを書くとき                      |
| [ベストプラクティス](./best-practices/structuring-services.md) | チーム全体で規約を統一したいとき                      |
| [モジュールカタログ](./modules/index.mdx)                     | 公開モジュールとその連携機能                          |

## バージョニングと公開境界 {#versioning-and-public-boundaries}

Titan は 1.0 未満（pre-1.0）の段階です。宣言されたパッケージのエントリポイントを使用し、
バージョンを固定したうえで、アップグレード時にはアプリケーションが利用するコントラクトに
対して検証を行ってください。マイナーリリースでも公開コントラクトが変更される場合があります。
詳しくは[互換性](../reference/compatibility.md)を参照してください。

[API インデックス](../reference/api-index.mdx)は、パッケージマニフェストから
インポートパスを、TypeScript のエクスポートからシンボルを導出しています。
それらのエントリポイントから到達できないソースファイルは実装の詳細です。
ソース上のアノテーションだけでは、任意の深いパスからのインポートがサポート対象になるわけではありません。

次の記事: [設計原則](./concepts/design-principles.md)
