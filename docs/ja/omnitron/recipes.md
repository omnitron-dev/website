---
sidebar_position: 13
id: "ja/omnitron/recipes"
slug: "/ja/docs/omnitron/recipes"
title: "レシピ"
description: "一般的なマルチプロセスパターンに対するステップバイステップのソリューションです。"
locale: "ja"
canonicalId: "omnitron/recipes"
canonicalSha256: "39e272ea559e8a45"
---

# レシピ {#recipes}

本番環境で繰り返し登場する運用形態向けの、そのままコピーして応用できるパターン集です。各レシピでは、トポロジー、それを具体化する `defineSystem` の構成、そして知っておくべき注意点（落とし穴）を示します。

全体を通して汎用的な例示名を使用しています。お使いのドメインに合わせて適宜置き換えてください。

## 1. ストリームベースのファンイン（取り込み → 集約 → 提供） {#1-stream-based-fan-in-ingest--aggregate--serve}

**適用場面:** 多くの外部ソース（取引所の WebSocket、IoT センサー、パートナー API など）からリアルタイムデータが流入し、保存や提供の前に集約処理が必要な場合。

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

それぞれ異なる役割を持つ 4 つの `IProcessEntry` です。

- **`collector`** — 1 つのプロセスで外部のすべての WS 接続を保持し、生のティックデータを Redis ストリームにパブリッシュします。単一インスタンスです（N 個の Pod がそれぞれ同じ取引所の WS に接続してしまうのを防ぐためです）。
- **`stream-aggregator`** — ストリームを消費し、VWAP や銘柄ごとのロールアップを計算して、Postgres とキャッシュに書き込みます。コンシューマーグループを使った単一インスタンスにしておくことで、後からインスタンスを追加して水平スケールできるようになります。
- **`ohlcv-aggregator`** — CPU バウンドなローソク足生成（5分足 / 1時間足 / 日足）を行います。P2C ロードバランシングを備えた N 個のワーカープールです。
- **`http`** — 公開読み取り API に加え、`topology.access` 経由で ohlcv プールに処理をディスパッチする `@Cron` トリガーを提供します。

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
  shutdown: { priority: 20, timeout: 15_000, drainConnections: true },
});
```

依存関係の逆順でドレイン（終了処理）を行います。最初に http がリクエストの受付を停止し、次に ohlcv が処理中のローソク足を完了させ、続いて aggregator がストリームをドレインし、最後に collector が WS 接続を閉じます。

### なぜ（pub/sub ではなく）Redis ストリームなのか？ {#why-redis-streams-not-pubsub}

- **永続性** — XADD によりデータが永続化されます。サブスクライバーは一度切断されても、最後に ACK した ID から処理を再開できます。
- **コンシューマーグループ** — 複数の aggregator Pod で、at-least-once（最低 1 回）配信を保証しつつ処理を分担できます。
- **リプレイ** — 過去のストリーム ID から aggregator を再実行することでデバッグが可能です。

Pub/sub はファイア・アンド・フォーゲット（送りっぱなし）方式です。キャッシュの無効化には適していますが、失うわけにいかない生データの処理には向きません。

### 注意点 {#gotchas}

- **単一の collector プロセス。** collector を `instances: 2` にスケールすると、両方のプロセスが同じ取引所に接続してしまい、レート制限に引っかかるか、重複したティックデータを取得することになります。
- **ストリームのバックログ。** aggregator の処理が追いつかなくなると、最終的に XADD が失敗するか、ストリームが無制限に肥大化します。ストリーム長（`XLEN`）を監視し、プロデューサー側で `MAXLEN ~` のトリム上限を設定してください。
- **ローリング再起動時のコンシューマーグループ ID の競合。** リバランスがクリーンに行われるよう、安定したコンシューマー ID を使用してください。Omnitron は管理対象の各プロセスに `OMNITRON_APP_NAME`（スタックモードではさらに `OMNITRON_PROJECT` / `OMNITRON_STACK`）を注入します。起動ごとにランダムな値を生成するのではなく、これらの環境変数からコンシューマー ID を導出してください。（インスタンスごとの `OMNITRON_INSTANCE_ID` は存在せず、プールインスタンスは環境変数経由で個別に識別できないため、ここでもストリームコンシューマーを単一インスタンスに保つのが得策です。）

## 2. P2C バランシングを用いた CPU バウンドなワーカープール {#2-cpu-bound-worker-pool-with-p2c-balancing}

**適用場面:** 高負荷な CPU 処理（画像変換、動画トランスコーディング、ZK 証明の生成、ML 推論、ローソク足集約など）を必要とするリクエストパスがある場合。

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

オーケストレーターのロードバランサーは **power-of-two-choices（2 択の力）** を使用します。ランダムに 2 つのワーカーを選び、負荷の少ない方へディスパッチします。計算コストが低く、ほぼ最適な負荷分散を実現できるため、負荷に偏りがある状況ではラウンドロビンを上回る性能を発揮します。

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

- **ワーカーは呼び出し間でステートレスでなければなりません。** プールのディスパッチは任意のワーカーを選択するため、あるリクエストが次のリクエストのためにワーカーのメモリ内に状態を保存すると、整合性が失われます。
- **ワーカーごとの起動負荷が大きい点。** N 個のフォークを作ることは、インプロセスモジュールのコピーを N 個持つことを意味します。Sharp や Tensorflow などはインスタンス数に比例して RAM を消費するため、`instances` を適切なサイズに設定してください。
- **`topology.access` は必須です。** これがないと、ワーカーサービスに対する `queryInterface` が何も返さず、http プロセスが暗黙的にインプロセス処理へフォールバックしてしまい、なぜプールが遊休状態のままなのか悩むことになります。

## 3. スケジューラーをトリガーとしてプールに処理をディスパッチする {#3-scheduler-triggered-work-dispatched-to-a-pool}

**適用場面:** 定期的な CPU 処理（夜間のローソク足生成、レポートの集計、キャッシュのプリウォーミングなど）を行う場合。

### トポロジー {#topology-2}

スケジューラーは http プロセス（または常時稼働している任意のプロセス）内で実行され、`topology` 経由で兄弟関係にあるプールへ処理をディスパッチします。

```typescript
// In the http process (which holds the scheduler):
@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron('0 */5 * * * *')                            // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron('0 0 * * * *')                              // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` は `@omnitron-dev/titan-scheduler`（コアの `@omnitron-dev/titan` デコレーターとは別のパッケージ）からインポートされます。ここに示す 6 フィールド形式には先頭に秒フィールドが含まれますが、標準的な 5 フィールド形式も使用できます。

パターン: **常時稼働プロセスがスケジュールを保持し、プールが処理を実行します。** これにより、http のイベントループの応答性を保ちつつ（ディスパッチするだけのため）、プールをリクエストトラフィックから分離できます。

### 注意点 — スケジューラーホストでの `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

http プロセス自体がプールとして実行されている場合（`instances: 4`）、`@Cron` はティックごとに 4 回発火します。以下のいずれかで対処してください。

- スケジューラーを専用の単一インスタンスプロセスで実行する、または
- 分散ロックを備えた `titan-scheduler.persistence` を使用し、ティックごとに 1 つのインスタンスのみが発火するようにする。

## 4. HTTP RPC と並行して動作する WebSocket リアルタイムアプリ {#4-websocket-realtime-app-alongside-http-rpc}

**適用場面:** リクエスト/レスポンス型の RPC とライブプッシュ（チャット、通知、ダッシュボードなど）の両方を提供するアプリケーション。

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

1 つのプロセスが両方のトランスポートを提供するため、クライアントはセッションパターンに適した方を利用できます。ゲートウェイは `/api/realtime/` を `:3005` に、`/ws/` を `:3006` にルーティングします。

### ゲートウェイのスニペット {#gateway-snippet}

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

- **WS での認証**は**アップグレードリクエスト時のみ**実行されます。トークンのローテーション後に WS を閉じて再接続するのが最も安全なパターンです。接続済みのソケット上で再認証しようとしないでください。
- リアルタイム処理を複数の Pod にスケールする場合は**スティッキーセッション**を使用してください。スティッキーロードバランサーを使うか、ユーザー ID のハッシュによってルーティングします。
- **Pod 間で `realtime` と `http` のポートを共有しないでください。** WS 接続は、ユーザーのソケットを保持している Pod に到達する必要があります。

## 5. マルチステップの入金・決済パイプライン {#5-multi-step-deposit--settlement-pipeline}

**適用場面:** 複数のプロセスや外部システムにまたがるワークフロー（決済処理、サプライチェーンの各工程、多段階 ML パイプラインなど）。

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
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

ワーカーは `critical: false` に設定されており、ワーカーが停止してもデーモン全体はダウンしません。失敗した入金処理はメトリクス経由で表面化し、次回のポーリング時にリトライされます。

### なぜワーカープロセスを分離するのか？ {#why-a-separate-worker-process}

- **クラッシュの分離。** 不正な mempool エントリがあっても停止するのはワーカーだけであり、http サーフェスには影響しません。
- **独立した可観測性。** ワーカーのログを個別にフィルタリングでき、メトリクスもワーカーごとにタグ付けされます。
- **再起動の自由度。** `omnitron restart deposit-worker` を実行すれば、API を停止させることなくワーカーだけを再起動できます。

## 6. 画像変換を備えたオブジェクトストレージ {#6-object-storage-with-image-transforms}

**適用場面:** ユーザーがアップロードしたメディアを配信し、オンデマンドで変換処理（リサイズ、フォーマット変換、透かし入れなど）を適用するサービス。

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

- **カスタムルートは RPC 認証をバイパスする可能性があります。** 上記の例では明示的に `assertAccess('read')` を呼び出しています。これを省略しないでください。プライベートデータが漏洩した「公開プレビュー」ルートの事例は歴史上数えきれないほどあります。
- **`maxRequestSize: '10gb'`** は、Node のデフォルト値が現実的ではない数少ない箇所の 1 つです。明示的に設定してください。
- **レスポンスをストリーミングしてください。** 変換後の画像をメモリにバッファリングせず、`Response.body` へ直接パイプしてください。

## 7. RLS によるテナントごとのデータ分離 {#7-per-tenant-data-isolation-via-rls}

**適用場面:** 1 つの Postgres インスタンスが多数のテナントのデータを保持し、アプリケーション側で分離を強制するマルチテナント SaaS。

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

ファンアウト内のすべてのバックエンドが**同じ**呼び出しラッパーを使用するため、呼び出しが http、WebSocket、またはサービス間通信のいずれを経由した場合でも、ポリシーが一律に適用されます。

### 管理者操作のために RLS をバイパスする {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` はコードレビューの差分上で目立つように意図的に設計されています。監査時にはこれを検索して確認してください。

## 8. ホットリロード可能なメンテナンスモード {#8-hot-reloadable-maintenance-mode}

**適用場面:** 計画停止、緊急対応、またはグレースフルデグラデーション（縮退運転）を行う場合。

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

スタック管理されたメンテナンスウィンドウの場合は、組み込みのスタックメンテナンスコマンドを使用してください（あるいは[ホスト所有のパブリックイングレス](./infrastructure.md#host-owned-public-ingress)経由で `[{ "path": "/", "deny": 503 }]` を公開することで、他のテナントに影響を与えずに特定の 1 テナントだけを停止状態にできます）。

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

デーモンの再起動もロードバランサーの再設定も不要で、即座に切り替わります。

## 9. Onion ルーティングされたオペレーターコンソール {#9-onion-routed-operator-console}

**適用場面:** パブリックな DNS や TLS を持たせるべきではない機密性の高いオペレーター用サーフェス（管理 Web アプリ、インシデントダッシュボードなど）。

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

Tor コンテナのブートストラップが完了すると（通常 30〜90 秒）、`omnitron tor` が `.onion` アドレスを表示します。鍵は永続ボリュームに保存されるため、再起動しても同じアドレスが維持されます。

多層防御（Defence in depth）の一環です。RBAC の代替にはなりませんが、オペレーター用サーフェスを公開スキャンの対象から完全に排除できます。

## 10. topology を介したアプリ内プロセスメッシュ {#10-cross-app-service-mesh-via-topology}

**適用場面:** 1 つのアプリケーションを特化したプロセス群（例：HTTP ゲートウェイプロセスとスケールされたワーカープール）に分割し、手動で URL やポートを指定することなく互いの Netron サービスを呼び出す場合。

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

舞台裏では、Omnitron がこのアプリケーション起動用に専用のプライベートな Netron 名前空間と Unix ソケット（`rpc.sock`）を作成します。`http` プロセスには、`createToken('topology:PriceFeed')` のもとで DI 経由でロードバランシングされたプロキシが注入されます。

:::note{title="アプリケーション境界"}
`topology.expose` と `topology.access` は、**単一のアプリケーション起動内**でのみ解決されます（`ApplicationTopology` により各アプリケーションのバスが分離されるためです。詳細は[アプリケーションサービスの分離](./topology.md#application-service-isolation)を参照してください）。*別の*アプリケーションでホストされているサービスを呼び出す場合は、設定された Netron の HTTP/WebSocket エンドポイント経由で明示的に接続するか（`netron.connect(...)`）、インフラストラクチャを介してデータを共有してください。
:::

## 11. 共有インフラストラクチャ上でのアプリごとのデータベース {#11-per-app-database-with-shared-infrastructure}

**適用場面:** インフラを乱立させることなくデータの分離が必要なアプリケーション。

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

Omnitron は両方の `database: true` 宣言を認識し、Postgres コンテナを 1 つプロビジョニングして、その中に `ledger` データベースと `media` データベースを作成し、適切なデータベース名を含むアプリごとの `DATABASE_URL` を注入します。

各アプリは環境変数から自身の `DATABASE_URL` を読み取るだけで、他方のアプリの存在をまったく意識しません。バックアップも片方のデータベースに影響を与えることなく、もう一方を対象に実行できます。

## 12. 共有ワークスペース依存関係を使用した開発時のホットリロード {#12-dev-hot-reload-with-shared-workspace-deps}

**使用する場面:** アプリケーションと共有ライブラリをソースから同時に開発するモノレポ。

プロジェクト設定からの相対パスを使用して、ソースエントリーポイントを指定します：

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

`omnitron.stacks.json` にて：

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

ブートストラップコンパイラとアプリケーションバンドラーは、同じパッケージ解決ポリシーを使用する必要があります。TypeScript ワークスペースのエントリーポイントは、相対インポートやデコレータを含め、コンパイル済みインポートグラフに含まれます。コンパイル済みパッケージおよび Node 組み込みモジュールは外部（external）として扱われます。その後、Esbuild がインポートされたワークスペースソースの変更を監視し、影響を受けるアプリケーションを再ビルドします。ソースをエクスポートするパッケージに対して、別のライブラリウォッチャーを用意する必要はありません。

共有ライブラリは、自身の依存関係の所有権を保持します。そのライブラリ内でのみ宣言されているコンパイル済みパッケージをインポートする場合、ランタイムビルドはその正確な解決結果とバージョンを保持する必要があります。バンドルされた開発用エントリーを読み込ませるためだけに、アプリケーション側でそれらの依存関係を重複して宣言すべきではありません。生成されたローカルビルドはワークスペースのインストールとともに動作し、リリースアーカイブは独立して検証された依存関係クロージャを使用します。

ブートストラップアプリケーションはこのインポートグラフを使用します。`watch.directory`、`watch.include`、および `watch.ignore` はコマンドベースのアプリケーション向けのファイルシステムウォッチャーを構成するものであり、そこにディレクトリを追加してもブートストラップアプリケーションのインポートグラフは拡張されません。`dist` のみをエクスポートするパッケージはコンパイル済み依存関係であるため、インポートされていない `src` を編集しても、利用側のアプリケーションが自動的に再ビルドされることはありません。

開発セットアップを受け入れる前に、分離されたフィクスチャ内で共有ライブラリを変更し、新しい定義の読み込みとアプリケーションの再ビルドの両方を検証してください。リリースビルドが成功しただけでは、このソースパスは検証されません。バックエンドのアップグレード後も、古い常駐オーナーが互換性のない定義コンパイラを使用し続けている場合があります。`omnitron backend status` を確認してそのオーナーのソースパスを検証し、他のワークロードを保全するレビュー済みの移行手順を通じてのみ置き換えてください。

## 13. スタックごとの 2 データベース構成デプロイ {#13-two-database-deploy-per-stack}

**使用する場面:** 同一ホスト上で dev と staging を競合なく実行する場合。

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

両方のスタックが並行して実行されます。`omnitron stack start <project> dev` は dev スタックを実行し、staging も同様です。両者は状態を共有しません。

## 14. RPC と並行する Webhook レシーバー {#14-webhook-receiver-alongside-rpc}

**使用する場面:** イベントをプッシュ送信するサードパーティサービス（決済プロバイダ、Git プラットフォーム、SaaS 通知など）と連携する場合。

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

パターン：**素早く応答し、非同期で処理します。** サードパーティの Webhook 送信元はタイムアウトが厳しく設定されていることが多く（多くの場合 5 秒）、数ミリ秒以内に `200 OK` を返すことでリトライ対象になるのを防げます。

## 関連項目 {#see-also}

- [ベストプラクティス](./best-practices.md) — すべてのレシピに共通するパターン
- [設定](./configuration.md) — ここで使用しているすべてのオプション
- [インフラストラクチャ](./infrastructure.md) — 宣言的プロビジョニング
- [オーケストレーター](./orchestrator.md) — オーケストレーターによる全体の実行方法
