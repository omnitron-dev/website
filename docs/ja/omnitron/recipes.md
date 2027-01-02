---
sidebar_position: 13
id: "ja/omnitron/recipes"
slug: "/ja/docs/omnitron/recipes"
title: "レシピ"
description: "一般的なマルチプロセスパターンに対するステップバイステップのソリューションです。"
locale: "ja"
canonicalId: "omnitron/recipes"
canonicalSha256: "46bd29a56229bd24"
---

# レシピ {#recipes}

本番環境で繰り返し登場する運用構成に対して、そのままコピーして応用できるパターン集です。各レシピでは、トポロジー、それを具体化する `defineSystem` の構成、そして知っておくべき注意点を解説しています。

全体を通して汎用的なサンプル名を使用していますので、ご自身のドメインに合わせて適宜置き換えてください。

## 1. ストリームベースのファンイン（取り込み → 集約 → 提供） {#1-stream-based-fan-in-ingest--aggregate--serve}

**利用シーン:** 多数の外部ソース（取引所の WebSocket、IoT センサー、パートナー API など）からリアルタイムに流入するデータを、保存および提供する前に集約する必要がある場合。

### トポロジー {#topology}

```mermaid
flowchart LR
  Ext1[Exchange A WS] -->|tick| C
  Ext2[Exchange B WS] -->|tick| C
  Ext3[Exchange C WS] -->|tick| C

  subgraph App["App: market"]
    C[collector<br/>process]
    SA[stream-aggregator<br/>process]
    O1[ohlcv-aggregator #1]
    O2[ohlcv-aggregator #2]
    H[http<br/>process]
  end

  C -- Redis stream XADD --> RS[(Redis Stream:<br/>raw.ticks)]
  RS -- XREADGROUP --> SA
  SA -- VWAP + write --> DB[(Postgres)]
  SA -- publish --> Cache[(Redis cache)]

  H -- @Cron triggers --> O1
  H -- @Cron triggers --> O2
  O1 -- candle compute --> DB
  O2 -- candle compute --> DB

  Browser -- REST/RPC --> H
  H -- read --> DB
  H -- read --> Cache
```

それぞれ異なる役割を持つ 4 つの `IProcessEntry` で構成されます。

- **`collector`** — 1 つのプロセスで外部のすべての WS 接続を保持し、生のティックデータを Redis ストリームへ発行します。シングルインスタンス構成です（N 個のポッドがそれぞれ同じ取引所の WS に接続してしまう事態を避けるためです）。
- **`stream-aggregator`** — ストリームを消費し、VWAP や銘柄ごとのロールアップを計算して Postgres とキャッシュに書き込みます。コンシューマーグループを使ったシングルインスタンスにしておくことで、後からインスタンスを追加して水平スケールできるようになります。
- **`ohlcv-aggregator`** — CPU バウンドなローソク足生成（5m / 1h / 1d）を担当します。P2C ロードバランシングを備えた N 個のワーカーによるプール構成です。
- **`http`** — 公開読み取り API に加え、`topology.access` 経由で ohlcv プールへ処理をディスパッチする `@Cron` トリガーを提供します。

### `defineSystem` {#definesystem}

```typescript
export default defineSystem({
  name: 'market',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      transports: { http: { port: 3003, host: '0.0.0.0', cors: true } },
      topology: { access: ['OhlcvAggregatorWorker'] },   // ← consume sibling
      hooks: { afterCreate: wireAuth },
    },
    {
      name: 'collector',
      module: './workers/collector.module.js',
      health: { enabled: true, interval: 15_000, timeout: 10_000 },
    },
    {
      name: 'stream-aggregator',
      module: './workers/stream-aggregator.module.js',
      health: { enabled: true, interval: 15_000, timeout: 5_000 },
    },
    {
      name: 'ohlcv-aggregator',
      module: './workers/ohlcv-aggregator.module.js',
      instances: 2,
      health: { enabled: true, interval: 30_000, timeout: 5_000 },
      topology: { expose: true },                        // ← exposed for siblings
    },
  ],
  shutdown: { timeout: 15_000, drainConnections: true },
});
```

アプリは `dependsOn` の逆順で停止し（現在 `defineSystem().shutdown.priority` は `stopAll()` では使用されません）、このアプリ内の各プロセスは終了前にアクティブな接続とプールをドレインします。

### Pub/Sub ではなく Redis Streams を使う理由 {#why-redis-streams-not-pubsub}

- **永続性** — XADD によりデータが永続化されるため、サブスクライバーは切断しても最後に ack した ID から再開できます。
- **コンシューマーグループ** — 複数の aggregator ポッド間で、at-least-once 配信保証のもと処理を分散できます。
- **リプレイ** — 過去のストリーム ID から aggregator を再実行することでデバッグが可能です。

Pub/Sub は fire-and-forget（投げっぱなし）方式であるため、キャッシュの無効化には適していますが、欠損が許されない生データには不向きです。

### 注意点 {#gotchas}

- **collector プロセスは単一にする。** collector を `instances: 2` にスケールすると、両方が同じ取引所へ接続するため、レート制限に引っかかるか、ティックデータが重複してしまいます。
- **ストリームのバックログ。** aggregator の処理が追いつかなくなると、最終的に XADD が失敗するか、ストリームが無制限に肥大化します。ストリーム長（`XLEN`）を監視し、プロデューサー側で `MAXLEN ~` のトリム上限を設定してください。
- **ローリング再起動時のコンシューマーグループ ID 競合。** リバランスをクリーンに行うため、安定したコンシューマー ID を使用してください。Omnitron は管理対象の全プロセスに `OMNITRON_APP_NAME`（スタックモードでは加えて `OMNITRON_PROJECT` / `OMNITRON_STACK`）を注入するため、起動ごとのランダムな値ではなくこれらからコンシューマー ID を導出してください。（インスタンスごとの `OMNITRON_INSTANCE_ID` は存在せず、プールインスタンスを環境変数経由で個別に識別することはできません。これも、ここではストリームコンシューマーをシングルインスタンスに保つ理由の 1 つです。）

## 2. P2C バランシングを備えた CPU バウンドワーカープール {#2-cpu-bound-worker-pool-with-p2c-balancing}

**利用シーン:** リクエスト処理パス上で高負荷な CPU 処理（画像変換、動画トランスコーディング、ZK プルーフ生成、ML 推論、ローソク足集約など）が必要な場合。

### トポロジー {#topology-1}

```mermaid
flowchart LR
  HTTP[http process<br/>request thread]
  HTTP -- queryInterface<br/>'topology:Worker' --> Pool
  subgraph Pool["Worker pool"]
    W1[worker #1]
    W2[worker #2]
    W3[worker #3]
  end
  Pool -- power-of-two-choices<br/>pick least-busy of 2 random --> Selected
  Selected --> Compute[CPU work]
  Compute --> HTTP
```

### `defineSystem` {#definesystem-1}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['ImageTransformWorker'] },
  },
  {
    name: 'image-transform',
    module: './workers/image-transform.module.js',
    instances: 4,                          // 4 forks — one CPU core each
    health: { enabled: true, interval: 30_000, timeout: 5_000 },
    topology: { expose: true },            // exposed to siblings
    // Optional autoscaling — pool resizes between 4 and 8:
    scaling: { strategy: 'auto', maxInstances: 8, targetCPU: 70 },
  },
]
```

オーケストレーターのロードバランサーは **power-of-two-choices（P2C）** を採用しています。ランダムに 2 つのワーカーを選び、負荷の低い方へディスパッチします。計算コストが低く、ほぼ最適な負荷分散を実現できるため、偏った負荷の下ではラウンドロビンより優れた性能を発揮します。

### プールの呼び出し {#calling-the-pool}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

const TRANSFORM_POOL_TOKEN = createToken<ImageTransformWorker>('topology:ImageTransformWorker');

@Injectable()
class ImageService {
  constructor(@Inject(TRANSFORM_POOL_TOKEN) private readonly pool: ImageTransformWorker) {}

  async transform(buffer: Buffer, opts: TransformOptions) {
    return this.pool.transform(buffer, opts);   // dispatches to least-busy
  }
}
```

### 注意点 {#gotchas-1}

- **ワーカーは呼び出し間でステートレスである必要がある。** プールのディスパッチは任意のワーカーを選択するため、あるリクエストが次のリクエストのためにワーカーのメモリ上に状態を保持すると、整合性が失われます。
- **ワーカーごとの起動負荷が大きい。** N 個のフォークを作成すると、Sharp や Tensorflow などのインプロセスモジュールも N 個分コピーされ、それに比例して RAM を消費します。`instances` は適切なサイズに設定してください。
- **`topology.access` は必須。** これがないとワーカーサービスの `queryInterface` は何も返さず、http プロセスが暗黙的にインプロセス処理へフォールバックしてしまうため、プールが遊休状態のまま動かない原因に気づきにくくなります。

## 3. スケジューラでトリガーされた処理をプールへディスパッチ {#3-scheduler-triggered-work-dispatched-to-a-pool}

**利用シーン:** 定期的な CPU 処理（夜間のローソク足生成、レポート集計、キャッシュの事前ウォームアップなど）を行う場合。

### トポロジー {#topology-2}

スケジューラは http プロセス（または任意の常時稼働プロセス）内で実行され、`topology` を介して兄弟プールへ処理をディスパッチします。

```typescript
// In the http process (which holds the scheduler):
import { Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron(CronExpression.EVERY_5_MINUTES)              // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron(CronExpression.EVERY_HOUR)                   // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` と `CronExpression` は `@omnitron-dev/titan-scheduler`（コアの `@omnitron-dev/titan` デコレータとは別のパッケージ）からインポートします。`CronExpression` は、標準的な 5 フィールドおよび 6 フィールドのプリセットスケジュール（`CronExpression.EVERY_5_MINUTES` や `CronExpression.EVERY_HOUR` など）を表す型付きユニオンです。

パターン: **常時稼働プロセスがスケジュールを保持し、プールが処理を実行します。** これにより http のイベントループを応答可能な状態に保ちつつ（ディスパッチを行うだけ）、プールをリクエストトラフィックから分離できます。

### 注意点 — スケジューラホストで `instances > 1` にする場合 {#gotcha--instances--1-on-the-scheduler-host}

http プロセス自体をプールとして実行している場合（例: `instances: 4`）、`@Cron` はティックごとに 4 回発火します。次のいずれかで対処してください。

- スケジューラを専用のシングルインスタンスプロセスで実行する、または
- `titan-scheduler.persistence` と分散ロックを使用し、ティックごとに 1 つのインスタンスのみが発火するようにする。

## 4. HTTP RPC と併用する WebSocket リアルタイムアプリ {#4-websocket-realtime-app-alongside-http-rpc}

**利用シーン:** リクエスト/レスポンス型の RPC とライブプッシュ（チャット、通知、ダッシュボードなど）の両方を提供するあらゆるアプリ。

### `defineSystem` {#definesystem-2}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  critical: true,
  transports: {
    http: {
      port: 3005, host: '0.0.0.0', cors: true,
      requestTimeout:    120_000,
      keepAliveTimeout:   65_000,
      headersTimeout:     70_000,
    },
    websocket: {
      port: 3006, host: '0.0.0.0', path: '/ws',
      keepAlive: { interval: 30_000, timeout: 10_000 },
    },
  },
  hooks: { afterCreate: wireAuth },
}],
```

1 つのプロセスで両方のトランスポートを提供するため、クライアントはセッションパターンに適した方を利用できます。ゲートウェイは `/api/realtime/` を `:3005` へ、`/ws/` を `:3006` へルーティングします。

### ゲートウェイ設定スニペット {#gateway-snippet}

```nginx
upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

location /api/realtime/ {
  proxy_pass http://realtime_backend;
}

location /ws/ {
  proxy_pass http://realtime_ws;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 7d;
}
```

`proxy_read_timeout 7d` により、長時間接続がゲートウェイのアイドルタイムアウトで切断されずに維持されます。

### 注意点 {#gotchas-2}

- **WS の認証**は**アップグレードリクエスト**時にのみ実行されます。トークンのローテーション後は WS を閉じて再接続するのが最も安全なパターンであり、稼働中のソケットで再認証を試みないでください。
- **リアルタイム処理を複数ポッドへスケールする際のスティッキーセッション。** スティッキー LB を使用するか、ユーザー ID のハッシュによってルーティングしてください。
- **`realtime` ポートと `http` ポートをポッド間で共有しない。** WS 接続は、そのユーザーのソケットを保持しているポッドに到達する必要があります。

## 5. マルチステップの入金・決済パイプライン {#5-multi-step-deposit--settlement-pipeline}

**利用シーン:** 複数のプロセスや外部システムにまたがるワークフロー（決済処理、サプライチェーンの各工程、多段階の ML パイプラインなど）。

### トポロジー {#topology-3}

```mermaid
flowchart LR
  External[External daemon] -->|polled| Worker
  subgraph App["App: ledger"]
    HTTP[http process<br/>RPC + scheduler]
    Worker[deposit-worker<br/>process]
  end
  Worker -- ACID transaction --> DB[(Postgres)]
  Worker -- enqueue notification --> Q[(Redis queue)]
  Q --> NotifyWorker[notification consumer]
```

### `defineSystem` {#definesystem-3}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    critical: true,
    transports: { http: { port: 3004 } },
    hooks: {
      afterCreate: async (app) => {
        await wireAuth(app);
        // Eager-load wallet providers so first request doesn't pay cold start:
        await app.container.resolveAsync(WALLET_PROVIDER_A);
        await app.container.resolveAsync(WALLET_PROVIDER_B);
        // Hot-reload runtime settings (commission rate, escrow days):
        const settings = await app.container.resolveAsync(RUNTIME_SETTINGS);
        await settings.loadAndApply();
      },
    },
  },
  {
    name: 'deposit-worker',
    module: './workers/deposit-worker.module.js',
    critical: false,
    startupTimeout: 120_000,         // wallet RPC warm-up takes time
    health: { enabled: true, interval: 30_000 },
  },
],
shutdown: { timeout: 10_000, drainConnections: true },
```

ワーカーは `critical: false` であるため、不在であってもアプリがクラッシュ済み／異常としてマークされたり、スーパーバイザへエスカレートされたりすることはありません。失敗した入金はメトリクスとして可視化され、次回のポーリング時にリトライされます。

### ワーカープロセスを分離する理由 {#why-a-separate-worker-process}

- **クラッシュの分離。** 不正な mempool エントリによってワーカーが終了しても http サーフェスには影響せず、クラッシュ後の再起動により `http` を再起動することなく `deposit-worker` だけを個別に復旧できます。
- **独立した可観測性。** ワーカーのログを個別にフィルタリングでき、メトリクスにもワーカーごとのタグが付与されます。
- **ローリングアプリリロード。** `omnitron reload ledger` は `ProcessSupervisor` を介して各子プロセスを順次サイクルします（なお、`omnitron restart <app>` は個別のサブプロセス名ではなく、`ledger` のようなトップレベルの登録済みアプリを対象とします）。

## 6. 画像変換を伴うオブジェクトストレージ {#6-object-storage-with-image-transforms}

**利用シーン:** ユーザーがアップロードしたメディアを配信し、オンデマンドで変換処理（リサイズ、フォーマット変換、透かし合成など）を適用するサービス。

### トポロジー {#topology-4}

```mermaid
flowchart LR
  Browser -->|GET /render/image/...| HTTP
  subgraph App["App: media"]
    HTTP[http process<br/>3002]
    TW[transform-worker pool<br/>3 instances]
  end
  HTTP -- objectService.get --> S3[(S3-compatible)]
  HTTP -- topology dispatch --> TW
  TW -- Sharp pipeline --> CDN[(transform cache)]
  CDN --> Browser
```

### RPC と併用するカスタムルート {#custom-route-alongside-rpc}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: {
    http: {
      port: 3002,
      requestTimeout: 300_000,             // big uploads
      maxRequestSize: '10gb',
    },
  },
  topology: { access: ['ImageTransformWorker'] },
  customRoutes: [{
    method: 'GET',
    pattern: '/render/image/*',
    handler: async (req: Request): Promise<Response | null> => {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/render/image/')) return null;

      const { bucketId, objectName } = parsePath(url.pathname);
      const opts = transformService.parseTransformOptions(url.searchParams);

      // SAME auth gate as the RPC path — no auth bypass.
      const bucket = await bucketService.get('default', bucketId);
      if (!bucket.public) {
        const token = extractBearer(req);
        if (!token) return new Response('Unauthorized', { status: 401 });
        const authCtx = await jwtService.verify(token);
        await bucketService.assertAccess(bucket, authCtx, 'read');
      }

      const out = await transformService.render(bucketId, objectName, opts);
      return new Response(out.stream, {
        headers: {
          'content-type':   out.mime,
          'cache-control':  'public, max-age=31536000, immutable',
          'etag':           out.etag,
        },
      });
    },
  }],
}]
```

### 注意点 {#gotchas-3}

- **カスタムルートは RPC 認証をバイパスする可能性がある。** 上記の例では明示的に `assertAccess('read')` を呼び出しています。これを省略しないでください — 「公開プレビュー」用のルートから非公開データが漏洩した事例は後を絶ちません。
- **`maxRequestSize: '10gb'`** は、Node のデフォルト値が現実的ではない数少ない箇所の 1 つです。明示的に設定してください。
- **レスポンスをストリーミングする。** 変換後の画像をメモリ上にバッファリングせず、`Response.body` へ直接パイプしてください。

## 7. RLS によるテナントごとのデータ分離 {#7-per-tenant-data-isolation-via-rls}

**利用シーン:** 1 つの Postgres インスタンスに複数テナントのデータを格納し、アプリケーション側で分離を強制するマルチテナント SaaS。

### パターン {#pattern}

```typescript
import { defineRLSSchema, filter } from '@kysera/rls';   // re-exported by @omnitron-dev/titan-database

// 1. Define the policy — policies are factory functions (filter / allow / validate),
//    and a filter returns a column-value object, not a raw sql`` fragment:
const schema = defineRLSSchema({
  users: {
    policies: [
      filter('read', ctx => ({ tenant_id: ctx.auth.tenantId })),
    ],
  },
});

// 2. Wire the RLS context wrapper
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),   // sets tenantId in AsyncLocalStorage
},

// 3. Repositories pick it up automatically. Inject the Kysely connection
//    directly with @InjectConnection() (DatabaseManager has no `.connection`
//    getter — it exposes `await db.getConnection()`):
@Injectable()
class UserRepository {
  constructor(@InjectConnection() private db: Kysely<Database>) {}

  async findAll() {
    return this.db.selectFrom('users').selectAll().execute();
    // Kysera RLS plugin auto-adds `WHERE tenant_id = $current_tenant`
  }
}
```

ファンアウト先のすべてのバックエンドで**同一の**呼び出しラッパーを使用するため、呼び出し経路が http、websocket、サービス間通信のいずれであってもポリシーが一律に適用されます。

### 管理操作のための RLS バイパス {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` は意図的に目立つ設計になっており、コードレビューの差分に明確に現れます。監査時にはこのアノテーションを検索して確認してください。

## 8. ホットリロード可能なメンテナンスモード {#8-hot-reloadable-maintenance-mode}

**利用シーン:** 計画メンテナンス、緊急対応、またはグレースフルデグラデーションを行う場合。

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

スタック管理下のメンテナンスウィンドウには、組み込みの stack maintenance コマンドを使用してください（あるいは [ホスト所有のパブリック Ingress](./infrastructure.md#host-owned-public-ingress) を通じて `[{ "path": "/", "deny": 503 }]` を公開することで、他のテナントに影響を与えずに特定の 1 テナントだけを停止状態にできます）。

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

デーモンの再起動も LB の再設定も不要で、即座に切り替わります。

## 9. Onion ルーティングされたオペレーターコンソール {#9-onion-routed-operator-console}

**利用シーン:** 公開 DNS や TLS を持たせるべきではない、機密性の高いオペレーター向けサーフェス（管理用 Web アプリ、インシデントダッシュボードなど）。

```typescript
infrastructure: {
  services: {
    gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    tor: {
      preset: 'tor',
      config: {
        hiddenServices: [
          { name: 'webapp', virtualPort: 80, target: 'host.docker.internal:9800' },
          { name: 'admin',  virtualPort: 80, target: 'host.docker.internal:8080' },
        ],
      },
    },
  },
},
```

tor コンテナのブートストラップ完了後（通常 30〜90 秒）、`omnitron tor` によって `.onion` アドレスが出力されます。鍵は永続ボリュームに保存されるため、再起動しても同じアドレスが維持されます。

これは多層防御の 1 つであり、RBAC の代替にはなりませんが、オペレーター向けサーフェスを公開スキャンの対象から完全に除外できます。

## 10. topology を介したアプリ内プロセスメッシュ {#10-cross-app-service-mesh-via-topology}

**利用シーン:** 1 つのアプリケーションを特化型のプロセス（例: HTTP ゲートウェイプロセスとスケールされたワーカープール）に分割し、手動で URL やポートを指定することなく互いの Netron サービスを呼び出したい場合。

```typescript
// apps/trading/src/bootstrap.ts — one defineSystem({ ... })
processes: [
  // Worker pool exposes PriceFeed inside this application's private Netron bus:
  {
    name: 'market-worker',
    module: './market.module.js',
    instances: 2,
    topology: { expose: true },
  },
  // Sibling HTTP process receives a load-balanced proxy via DI:
  {
    name: 'http',
    module: './http.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['PriceFeed'] },
  },
]
```

舞台裏では、Omnitron がこのアプリケーション起動用にプライベートな Netron 名前空間と Unix ソケット（`rpc.sock`）を作成します。`http` プロセスには、`createToken('topology:PriceFeed')` として DI 経由でロードバランシングされたプロキシが注入されます。

:::note{title="アプリケーション境界"}
`topology.expose` と `topology.access` が解決されるのは**単一のアプリケーション起動内のみ**です（`ApplicationTopology` が各アプリケーションのバスを分離します — 詳細は [アプリケーションサービスの分離](./topology.md#application-service-isolation) を参照してください）。*別の*アプリケーションがホストするサービスを呼び出すには、その設定済み Netron HTTP/WebSocket エンドポイントへ明示的に接続する（`netron.connect(...)`）か、インフラストラクチャを介してデータを共有してください。
:::

## 11. 共有インフラストラクチャ上のアプリ別データベース {#11-per-app-database-with-shared-infrastructure}

**利用シーン:** インフラを乱立させることなく、アプリごとにデータ分離を行いたい場合。

```jsonc
// apps/ledger/config/default.json
{
  "omnitron": {
    "database": true,        // ← shared Postgres, dedicated database
    "redis":    true,
    "services": { "notifications": true }
  }
}

// apps/media/config/default.json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       true
  }
}
```

Omnitron は両方の `database: true` 宣言を認識し、1 つの Postgres コンテナをプロビジョニングした上で、その内部に `ledger` データベースと `media` データベースを作成し、適切なデータベース名を含む各アプリ固有の `DATABASE_URL` を注入します。

各アプリは環境変数から自身の `DATABASE_URL` を読み取るだけで、他のアプリの存在を一切意識しません。バックアップも、他のデータベースに触れることなく特定の 1 データベースだけを対象に取得できます。

## 12. 共有ワークスペース依存関係を使用した開発時のホットリロード {#12-dev-hot-reload-with-shared-workspace-deps}

**使用場面:** アプリケーションと共有ライブラリをソースから一緒に開発するモノレポ。

プロジェクト設定からの相対パスで、ソースエントリーポイントを使用します:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

`omnitron.stacks.json` 内:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

ブートストラップコンパイラとアプリケーションバンドラは、同じパッケージ解決ポリシーを使用する必要があります。TypeScript ワークスペースのエントリーポイントは、相対インポートやデコレータを含め、コンパイル済みのインポートグラフに属します。コンパイル済みパッケージおよび Node 組み込みモジュールは外部（external）のまま維持されます。その後、Esbuild がインポートされたワークスペースソースの変更を監視し、影響を受けるアプリケーションを再ビルドします。ソースをエクスポートするパッケージに対して、2 つ目のライブラリウォッチャーは不要です。

共有ライブラリは自身の依存関係の所有権を保持します。そのライブラリ内でのみ宣言されているコンパイル済みパッケージをインポートする場合、ランタイムビルドはその正確な解決結果とバージョンを保持しなければなりません。バンドルされた開発エントリーを読み込ませるためだけに、アプリケーション側でそれらの依存関係を重複して宣言すべきではありません。生成されたローカルビルドはワークスペースのインストールとともに移動し、リリースアーカイブは独立して検証された依存関係クロージャを使用します。

ブートストラップアプリケーションはこのインポートグラフを使用します。`watch.directory`、`watch.include`、および `watch.ignore` はコマンドベースアプリケーションのファイルシステムウォッチャーを設定するものであり、そこにディレクトリを追加してもブートストラップアプリケーションのインポートグラフは拡張されません。`dist` のみをエクスポートするパッケージはコンパイル済み依存関係であり、インポートされていない `src` を編集しても利用側（コンシューマー）は自動的に再ビルドされません。

開発セットアップを受け入れる前に、分離されたフィクスチャ内で共有ライブラリを変更し、新しい定義の読み込みとアプリケーションの再ビルドの両方を検証してください。リリースビルドの成功だけではこのソースパスを検証したことにはなりません。バックエンドのアップグレード後も、古い常駐オーナーが互換性のない定義コンパイラを使用し続けている場合があります。`omnitron backend status` を確認してそのオーナーのソースパスを検証し、他のワークロードを保護するレビュー済みの移行手順を通じてのみ置き換えてください。

## 13. スタックごとの 2 データベースデプロイ {#13-two-database-deploy-per-stack}

**使用場面:** dev と staging を競合なく同じホスト上で実行する場合。

```typescript
stacks: {
  dev: {
    type: 'local',
    settings: {
      redisDbOffset:  0,
      portOffsets:    { postgres: 0,  redis: 0,  minio: 0  },
      containerPrefix: 'platform-dev',
    },
  },
  staging: {
    type: 'local',
    settings: {
      redisDbOffset:  5,
      portOffsets:    { postgres: 10, redis: 10, minio: 10 },
      containerPrefix: 'platform-staging',
    },
  },
}
```

両方のスタックは並行して動作します。`omnitron stack start <project> dev` は dev スタックを起動し、staging も同様です。両者は状態を共有しません。

## 14. RPC と並行する Webhook レシーバー {#14-webhook-receiver-alongside-rpc}

**使用場面:** イベントをプッシュするサードパーティサービス（決済プロバイダー、Git プラットフォーム、SaaS 通知など）と連携する場合。

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  customRoutes: [{
    method: 'POST',
    pattern: '/webhooks/payments',
    handler: async (req: Request): Promise<Response> => {
      // 1. Verify signature
      const body = await req.text();
      const sig  = req.headers.get('x-signature');
      if (!verifySignature(body, sig)) return new Response('unauthorized', { status: 401 });

      // 2. Idempotency
      const id = JSON.parse(body).id;
      if (await redis.exists(`webhook:processed:${id}`)) {
        return new Response('already processed', { status: 200 });
      }
      await redis.setex(`webhook:processed:${id}`, 86_400, '1');

      // 3. Hand off to a worker (no inline DB writes here)
      await queueClient.publish('payment.event', body);
      return new Response('ok', { status: 200 });
    },
  }],
}]
```

パターン: **迅速に応答し、非同期で処理する。** サードパーティの Webhook 送信元はタイムアウトが厳しく（多くの場合 5 秒）、数ミリ秒以内に `200 OK` を返すことでリトライ対象リストに入るのを防げます。

## 関連項目 {#see-also}

- [ベストプラクティス](./best-practices.md) — すべてのレシピに共通するパターン
- [設定](./configuration.md) — ここで使用されているすべてのオプション
- [インフラストラクチャ](./infrastructure.md) — 宣言的プロビジョニング
- [オーケストレーター](./orchestrator.md) — オーケストレーターがこれらすべてを実行する仕組み
