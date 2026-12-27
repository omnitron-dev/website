---
sidebar_position: 2
id: "ja/titan/concepts/architecture"
slug: "/ja/docs/titan/concepts/architecture"
title: "アーキテクチャ"
description: "サブシステム、境界、および実行時における各要素の所有範囲について解説します。"
locale: "ja"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# アーキテクチャ {#architecture}

Titan は、特化した 9 つのサブシステムを統括するオーケストレーターです。各サブシステムはそれぞれ 1 つの責務と 1 つのエントリポイントを持ち、他のサブシステムとは型付けされたコントラクトを介して連携します。これらの境界を理解することで、フレームワーク全体の構造を格段に把握しやすくなります。

## 9 つのサブシステム {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

図内の各ブロックは、ドキュメント化されたパブリックインターフェースを持つ実際の型に対応しています。各サブシステムは、`src/types/` で宣言されたコントラクト以外では互いの詳細を知りません。

## サブシステムの責務 {#subsystem-responsibilities}

### ブートストラップ（`Application.create`、`.start`、`.stop`） {#bootstrap-applicationcreate-start-stop}

ブートストラップ層は単一のエントリポイントであり、次の 3 つの処理のみを実行します。

1. **Container** を構築します（後述の DI を参照）。
2. **Module Registry** を解決してインスタンス化します（後述の Modules を参照）。
3. **Lifecycle** ステートマシンに制御を渡します。

ブートストラップが完了すると、`Application` オブジェクトはファサードとして機能します。他のサブシステムへの参照を保持し、最小限のパブリックサーフェス（`use`、`resolve`、`on`、`emit`、`config`）を通じてそれらの機能を公開します。

→ 参照: [アプリケーションのブートストラップ](../application/bootstrap.md)

### ライフサイクルステートマシン {#lifecycle-state-machine}

状態間の遷移（`created → starting → started → stopping → stopped`）を駆動し、各遷移において**依存関係順**にフックを発火させます。タイムアウト、並列実行ルール、および強制終了保証（hard-exit guarantee）を管理します。

状態について。公開されている `app.state` は **`ApplicationState`** 列挙型を返します。これはカーネルが遷移する大まかな軸となる 6 つの値で構成されます。

| `ApplicationState` | 意味                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| `created`          | コンテナが構築され、フックはまだ発火していません                                               |
| `starting`         | 起動シーケンスを実行中です（`onStart` フックおよびモジュールの起動）                           |
| `started`          | 起動が完了し、サービスサーフェスが稼働しています                                               |
| `stopping`         | 停止シーケンスを実行中です（依存関係の逆順）                                                   |
| `stopped`          | 停止が完了しました                                                                             |
| `failed`           | いずれかのフェーズで例外が送出され、アプリケーションが不正（poisoned）な状態になっています     |

診断用として、より細粒度の **`LifecycleState`** 列挙型（`created`、`initializing`、`initialized`、`starting`、`running`、`stopping`、`stopped`、`shuttingDown`、`error`）が `getProcessMetrics().state` を通じて提供されています。この 2 つを混同しないでください。`app.state` の型は `ApplicationState` です。

→ 参照: [ライフサイクル](../application/lifecycle.md)、[シャットダウン](../application/shutdown.md)

### イベントバス {#event-bus}

フレームワークのイベント（`module:registered`、`config:changed`、`lifecycle:phase`、`shutdown:complete` など）を、`app.on(event, handler)` で登録されたサブスクライバーへブロードキャストします。イベント名は `ApplicationEvent` 列挙型で定義されています。全イベントの一覧と各イベントが運ぶペイロードについては、[アプリケーションイベント](../application/events.md)を参照してください。

→ 参照: [アプリケーションイベント](../application/events.md)

### モジュールレジストリ {#module-registry}

アプリケーションに読み込まれたすべてのモジュールを把握し、モジュール間の依存関係グラフを計算します。また、循環インポートを検出し、順序付けられた初期化を駆動します。

モジュールは、静的または動的なディスクリプタです。

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ 参照: [モジュール](../modules-system/defining-modules.md)、[動的モジュール](../modules-system/dynamic-modules.md)

### 設定ストア {#config-store}

型付けされた、階層構造かつホットリロード可能な設定ソースです。複数のソースはディープマージのセマンティクスで統合され、キーごとに最後のソースの値が優先されます。バリデーターはソース単位またはグローバルに適用されます。

→ 参照: [設定](../configuration/overview.md)

### ヘルスアグリゲーター {#health-aggregator}

登録されたインジケーター（データベース、Redis、ディスク容量、カスタムなど）からのヘルスプローブを集約します。単一の `IHealthStatus`（`healthy | degraded | unhealthy`）とインジケーターごとの詳細情報を提供します。`/healthz`、ロードバランサー、および Omnitron オーケストレーターによって使用されます。

→ 参照: [ヘルスチェック](../application/health.md)

### シャットダウンコーディネーター {#shutdown-coordinator}

段階的なグレースフルシャットダウンを担当します。各タスクは優先度、タイムアウト、およびクリティカルフラグを宣言し、優先度に応じて 3 つのフェーズ（`pre-stop → stop-runtime → dispose`）のいずれかに分類されます。コーディネーターは各フェーズを完了（またはタイムアウト）まで実行してから次のフェーズへ進み、最終フェーズの後に強制終了を行います。

→ 参照: [シャットダウン](../application/shutdown.md)

### プロセスホスト {#process-host}

OS シグナル（`SIGTERM`、`SIGINT`、`SIGHUP`）をバインドし、未捕捉例外および未処理の Promise 拒否（unhandled rejection）のハンドラーを設定して、ランタイムメトリクス（`uptime`、`memoryUsage`、`cpuUsage`、`pid`）を公開します。Titan をより大きなプロセスに組み込む場合は、`disableGracefulShutdown: true` を指定して無効化してください。

### サービスエクスポーザー {#service-exposer}

DI コンテナと Netron の間の橋渡し役です。`@Service` マークが付与されたプロバイダーが解決されると、サービスエクスポーザーがそれを稼働中の Netron `LocalPeer` に登録し、`@Public` メソッドをネットワーク越しに呼び出せるようにします。

→ 参照: [Netron サービス](../netron/services.md)

## 2 つの RPC レイヤー {#the-two-rpc-layers}

Netron には、混同しやすい 2 つのミドルウェアレイヤーがあります。

- **DI ミドルウェア** — **コンテナの解決処理**をラップします。インスタンス構築時に実行され、オブジェクトグラフに関する横断的関心事（インスタンス化のログ出力、構築失敗時のリトライ、解決済みインスタンスのキャッシュ）に使用されます。
- **RPC ミドルウェア** — **Netron 呼び出し**をラップします。呼び出しごとに実行され、通信に関する横断的関心事（認証、レート制限、トレーシング、シリアライズの調整）に使用されます。

これらは互いに独立しています。一般的なアプリケーションでは、要件に応じてどちらも使用しないか、どちらか一方、または両方を使用します。

→ 参照: [DI ミドルウェア](../di/middleware.md)、[RPC ミドルウェア](../netron/middleware.md)

## 各機能の配置（サブパス一覧） {#what-lives-where}

| 機能・関心事                              | サブパス                                       |
| ----------------------------------------- | ---------------------------------------------- |
| アプリケーション + ライフサイクル         | `@omnitron-dev/titan/application`              |
| ライフサイクルインターフェース            | `@omnitron-dev/titan/lifecycle`                |
| DI コンテナ（Nexus）                      | `@omnitron-dev/titan/nexus`                    |
| デコレーター                              | `@omnitron-dev/titan/decorators`               |
| バリデーション                            | `@omnitron-dev/titan/validation`               |
| エラー                                    | `@omnitron-dev/titan/errors`                   |
| Netron RPC                                | `@omnitron-dev/titan/netron`                   |
| トランスポート（netron 配下のサブパス）   | `…/netron/transport/{http,websocket,tcp,unix}` |
| 認証（netron 配下のサブパス）             | `…/netron/auth`                                |
| マルチバックエンド                        | `…/netron/multi-backend`                       |
| Config モジュール                         | `@omnitron-dev/titan/module/config`            |
| Logger モジュール                         | `@omnitron-dev/titan/module/logger`            |
| トレーシング                              | `@omnitron-dev/titan/tracing`                  |
| レジリエンスヘルパー                      | `@omnitron-dev/titan/utils`                    |

これらのサブパスは安定しています。ルート（サブパスなし）が再エクスポートする公開範囲は、DI デコレーター、`Application`、`startApp`/`createApp`、トークンなど意図的に最小限に抑えられており、それ以外の機能は含まれません。`@Public`、`@Validate`、`@Timeout`、`@RateLimit`、`@Cache` などは `@omnitron-dev/titan/decorators` からのみ提供される 18 種類のデコレーターに含まれており、`OnStart`/`OnStop` は `@omnitron-dev/titan/application` から提供されます。まずはサブパスからのインポートを検討してください。そこにシンボルが実際に配置されており、バンドルサイズも小さく保てます。

## サブシステム間の境界 {#boundaries-between-subsystems}

これらの境界は単なるアーキテクチャ図上の概念ではなく、フレームワークが強制する具体的なルールです。

- **Application カーネルはビジネス状態を一切所有しません。** カーネルが所有するのは、モジュール、プロバイダー、およびライフサイクルに関するメタデータのみです。ビジネス状態はサービス内に存在し、コンテナによって所有されます。
- **コンテナは Netron の存在を知りません。** `@Service` マークが付いたサービスは Netron にも登録されますが、コンテナ自身はそれらを通常のプロバイダーとして扱います。
- **Netron はビジネスロジックを知りません。** Netron はメソッドへディスパッチを行うだけです。各メソッドは通常の TypeScript で記述されており、ネットワーク越しに呼び出されていることを意識しません。
- **モジュール同士が直接呼び出し合うことはありません。** モジュールがインポートおよびエクスポートするのは*プロバイダー*であり、インジェクトされるのもプロバイダーです。モジュールインスタンスは受動的なディスクリプタであり、アドレス指定可能なオブジェクトではありません。

こうした境界があるからこそ、Titan はクリーンにテストできます。任意のサブシステムを単独で差し替えたり、コンテナをモック化したり、Netron なしで起動したり、ソケットを使用せずにエンドツーエンドテスト用のフェイクトランスポートをバインドしたりすることが可能です。
