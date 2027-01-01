---
sidebar_position: 2
id: "ja/titan/concepts/architecture"
slug: "/ja/docs/titan/concepts/architecture"
title: "アーキテクチャ"
description: "サブシステム、境界、および実行時にそれぞれが何を所有するかについて解説します。"
locale: "ja"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# アーキテクチャ {#architecture}

Titan は、9 つの特化したサブシステムを統括するオーケストレーターです。各サブシステムは単一の責務、単一のエントリポイント、そして他のサブシステムとの型付きコントラクトを持っています。境界を理解することで、フレームワーク全体の見通しが格段によくなります。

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

図の各ブロックは、公開されたインターフェースが文書化された実在の型です。`src/types/` で宣言されたコントラクトを通じる以外、互いを直接認識することはありません。

## サブシステムの責務 {#subsystem-responsibilities}

### ブートストラップ（`Application.create`、`.start`、`.stop`） {#bootstrap-applicationcreate-start-stop}

ブートストラップ層は単一のエントリポイントです。次の 3 つのことだけを行い、それ以外のことは一切しません：

1. **Container** を構築する（後述の DI を参照）。
2. **Module Registry** を解決してインスタンス化する（後述の Modules を参照）。
3. 制御を **Lifecycle** ステートマシンに渡す。

ブートストラップが完了すると、`Application` オブジェクトはファサードとして機能します。他のサブシステムへの参照を保持し、小さなパブリックインターフェース（`use`、`resolve`、`on`、`emit`、`config`）を通じてそれらの機能を提供します。

→ 参照: [アプリケーションのブートストラップ](../application/bootstrap.md)

### ライフサイクルステートマシン {#lifecycle-state-machine}

状態間の遷移（`created → starting → started → stopping → stopped`）を駆動し、各遷移において**依存関係の順序**でフックを発火します。タイムアウト、並列実行ルール、および強制終了保証を管理します。

状態について。パブリックな `app.state` は **`ApplicationState`** enum を返します。これはカーネルが遷移する大まかな軸となる 6 つの値です：

| `ApplicationState` | 意味                                                     |
| ------------------ | -------------------------------------------------------- |
| `created`          | コンテナは構築済み、フックはまだ発火していません         |
| `starting`         | 起動シーケンス実行中（`onStart` フック + モジュールの起動） |
| `started`          | 起動完了。サービスサーフェスが稼働中です                 |
| `stopping`         | 停止シーケンス実行中（依存関係の逆順）                   |
| `stopped`          | 停止完了                                                 |
| `failed`           | いずれかのフェーズで例外が発生し、アプリケーションは破損状態にあります |

これとは別に、より粒度の細かい **`LifecycleState`** enum（`created`、`initializing`、`initialized`、`starting`、`running`、`stopping`、`stopped`、`shuttingDown`、`error`）が診断用に `getProcessMetrics().state` を通じて公開されています。この 2 つを混同しないでください：`app.state` は `ApplicationState` です。

→ 参照: [ライフサイクル](../application/lifecycle.md), [シャットダウン](../application/shutdown.md)

### イベントバス {#event-bus}

`app.on(event, handler)` で登録されたサブスクライバーに対して、フレームワークイベント（`module:registered`、`config:changed`、`lifecycle:phase`、`shutdown:complete` など）をブロードキャストします。イベント名は `ApplicationEvent` enum に定義されています。全一覧と各イベントが運ぶペイロードについては、[アプリケーションイベント](../application/events.md)を参照してください。

→ 参照: [アプリケーションイベント](../application/events.md)

### モジュールレジストリ {#module-registry}

アプリケーションに読み込まれたすべてのモジュールを把握しています。モジュール間の依存関係グラフを計算し、循環インポートを検出して、順序付けられた初期化を駆動します。

モジュールは静的または動的なディスクリプターです：

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ 参照: [モジュール](../modules-system/defining-modules.md), [動的モジュール](../modules-system/dynamic-modules.md)

### 設定ストア {#config-store}

型付きで階層化され、ホットリロード可能な設定ソースです。複数のソースはディープマージのセマンティクスで統合され、キーごとに最後のソースが優先されます。バリデーターはソース単位またはグローバルに適用されます。

→ 参照: [設定](../configuration/overview.md)

### ヘルスアグリゲーター {#health-aggregator}

登録されたインジケーター（データベース、Redis、ディスク容量、カスタムなど）からのヘルスプローブを集約します。単一の `IHealthStatus`（`healthy | degraded | unhealthy`）とインジケーターごとの詳細を公開します。`/healthz`、ロードバランサー、および Omnitron オーケストレーターによって使用されます。

→ 参照: [ヘルスチェック](../application/health.md)

### シャットダウンコーディネーター {#shutdown-coordinator}

段階的なグレースフルシャットダウンを行います。タスクは優先度、タイムアウト、およびクリティカルフラグを宣言し、優先度に応じて 3 つのフェーズ（`pre-stop → stop-runtime → dispose`）のいずれかに振り分けられます。いずれかのフェーズまたはタスクの期限が切れた場合、`LifecycleController` は後続のフェーズへ進むのではなく `LifecycleTimeoutError` で即座にシャットダウンを中断し、グローバルウォッチドッグが強制終了を実行します。

→ 参照: [シャットダウン](../application/shutdown.md)

### プロセスホスト {#process-host}

OS シグナル（`SIGTERM`、`SIGINT`、`SIGHUP`）をバインドし、未捕捉例外・未処理リジェクションのハンドラーを設定し、ランタイムメトリクス（`uptime`、`memoryUsage`、`cpuUsage`、`pid`）を公開します。より大きなプロセスやテストハーネスに Titan を組み込む場合は、`processHandlers: false` で OS シグナルと致命的エラーのバインドを無効にできます（`disableGracefulShutdown: true` は別個の設定であり、デフォルトのシャットダウンタスクの登録のみをスキップします）。

### サービスエクスポーザー {#service-exposer}

DI コンテナと Netron の間のブリッジです。`@Service` が付与されたプロバイダーが解決されると、サービスエクスポーザーはそれを稼働中の Netron `LocalPeer` に登録し、`@Public` メソッドをネットワーク経由で呼び出し可能にします。

→ 参照: [Netron サービス](../netron/services.md)

## 2 つの RPC レイヤー {#the-two-rpc-layers}

Netron には混同しやすい 2 つのミドルウェアレイヤーがあります：

- **DI ミドルウェア** — **コンテナ解決**をラップします。構築時に実行され、オブジェクトグラフに関する横断的関心事（インスタンス化のログ記録、構築失敗時のリトライ、解決済みインスタンスのキャッシュ）に使用されます。
- **RPC ミドルウェア** — **Netron 呼び出し**をラップします。呼び出しごとに実行され、通信に関する横断的関心事（認証、レート制限、トレーシング、シリアライズの調整）に使用されます。

これらは互いに独立しています。一般的なアプリケーションでは、ニーズに応じてどちらも使わない場合、どちらか一方を使う場合、または両方を使う場合があります。

→ 参照: [DI ミドルウェア](../di/middleware.md), [RPC ミドルウェア](../netron/middleware.md)

## 配置一覧 {#what-lives-where}

| 関心事                              | サブパス                                  |
| ----------------------------------- | ----------------------------------------- |
| アプリケーションとライフサイクルフック（`OnInit`、`OnStart`、`OnStop`、`OnDestroy`） | `@omnitron-dev/titan/application` |
| 段階的シャットダウンと事前準備済み作業のゲート制御（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`PreparedWork`） | `@omnitron-dev/titan/lifecycle` |
| 共有コアインターフェース（`ILifecycle`、`IApplication`、`IApplicationOptions`） | `@omnitron-dev/titan/types` |
| DI コンテナ（Nexus）                | `@omnitron-dev/titan/nexus`               |
| デコレーター                        | `@omnitron-dev/titan/decorators`          |
| バリデーション                      | `@omnitron-dev/titan/validation`          |
| エラー                              | `@omnitron-dev/titan/errors`              |
| Netron RPC                          | `@omnitron-dev/titan/netron`              |
| トランスポート（netron 配下のサブパス） | `…/netron/transport/{http,websocket,tcp,unix}` |
| 認証（netron 配下のサブパス）       | `…/netron/auth`                           |
| マルチバックエンド                  | `…/netron/multi-backend`                  |
| 設定モジュール                      | `@omnitron-dev/titan/module/config`       |
| ロガーモジュール                    | `@omnitron-dev/titan/module/logger`       |
| RLS モジュールとガード              | `@omnitron-dev/titan/module/rls`          |
| 診断機能                            | `@omnitron-dev/titan/diagnostics`         |
| トレーシング                        | `@omnitron-dev/titan/tracing`             |
| レジリエンスとランタイムユーティリティ | `@omnitron-dev/titan/utils`            |

これらのサブパスは安定しています。ルート（サブパスなし）からは、意図的に限定された API（DI デコレーター、`Application`、`startApp`/`createApp`、トークンなど）のみが再エクスポートされており、それ以外は含まれて**いません**。`@Public`、`@Validate`、`@Timeout`、`@RateLimit`、`@Cache` などの 18 個のデコレーターは `@omnitron-dev/titan/decorators` からのみ利用可能であり、`OnStart`/`OnStop` は `@omnitron-dev/titan/application` から提供されます。まずはサブパスを参照してください。シンボルが実際に定義されている場所であり、バンドルサイズも小さく保てます。

## サブシステム間の境界 {#boundaries-between-subsystems}

これらの境界は単なるアーキテクチャ図ではなく、フレームワークが強制する具体的なルールです：

- **Application カーネルはビジネス状態を決して所有しません。** カーネルが所有するのはモジュール、プロバイダー、およびライフサイクルに関するメタデータです。ビジネス状態はサービス内に置かれ、コンテナによって所有されます。
- **コンテナは Netron を決して認識しません。** `@Service` が付与されたサービスは Netron にも登録されますが、コンテナはそれらを通常のプロバイダーとして扱います。
- **Netron はビジネスロジックを決して認識しません。** Netron はメソッドへディスパッチするだけです。メソッドはプレーンな TypeScript で書かれており、自身がネットワーク経由で呼び出されていることを意識しません。
- **モジュール同士が直接呼び出し合うことはありません。** モジュールは*プロバイダー*をインポートおよびエクスポートします。注入されるのはプロバイダーです。モジュールインスタンスは受動的なディスクリプターであり、アドレス指定可能なオブジェクトではありません。

これらの境界があるからこそ、Titan はクリーンにテストできます。どのサブシステムも個別に差し替えることができます。コンテナをモックすることも、Netron なしで起動することも、ソケットを使わずに E2E テスト用のフェイクトランスポートをバインドすることも可能です。
