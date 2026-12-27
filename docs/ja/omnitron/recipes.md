---
sidebar_position: 13
id: "ja/omnitron/recipes"
slug: "/ja/docs/omnitron/recipes"
title: "レシピ"
description: "一般的なマルチプロセスパターンに対するステップバイステップのソリューションです。"
locale: "ja"
canonicalId: "omnitron/recipes"
canonicalSha256: "fd7e9ee1228310f4"
---

# レシピ {#recipes}

本番環境で繰り返し登場する運用形態に対応した、コピーして応用できるパターン集です。各レシピでは、トポロジ、それを具現化する `defineSystem` の構成、そして把握しておくべき注意点を解説しています。

全体を通して汎用的な例の名前を使用していますので、ご自身のドメインに合う名前に置き換えてご利用ください。

## 1. ストリームベースのファンイン（取り込み → 集約 → 提供） {#1-stream-based-fan-in-ingest--aggregate--serve}

**使用する場面:** 多数の外部ソース（取引所の WebSocket、IoT センサー、パートナー API など）からリアルタイムデータが流入し、保存や提供の前に集約が必要な場合。

### トポロジ {#topology}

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

それぞれ明確な役割を持つ 4 つの `IProcessEntry` で構成されます。

- **`collector`** — 1 つのプロセスで外部のすべての WS 接続を保持し、生のティックデータを Redis Stream に公開します。単一インスタンスで運用します（N 個の Pod がそれぞれ同じ取引所の WS を開くのは避けたいためです）。
- **`stream-aggregator`** — ストリームを消費し、VWAP やシンボルごとのロールアップを計算して Postgres とキャッシュに書き込みます。コンシューマーグループを用いた単一インスタンス構成にしておくことで、後からインスタンスを追加して水平スケールさせることが可能です。
- **`ohlcv-aggregator`** — CPU バウンドなローソク足生成（5分 / 1時間 / 1日）を行います。P2C 負荷分散を備えた N 個のワーカーによるプールです。
- **`http`** — 公開の読み取り API と、`topology.access` 経由で ohlcv プールに処理をディスパッチする `@Cron` トリガーを提供します。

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

依存関係の逆順でドレイン（停止処理）が行われます。最初に http がリクエストの受け付けを停止し、次に ohlcv が処理中のローソク足生成を完了させ、その後に aggregator がストリームをドレインし、最後に collector が WS 接続を閉じます。

### Pub/Sub ではなく Redis Stream を使う理由 {#why-redis-streams-not-pubsub}

- **永続性** — XADD によりデータが永続化されるため、サブスクライバーが切断されても最後に ACK した ID から再開できます。
- **コンシューマーグループ** — 複数の aggregator Pod で、at-least-once（少なくとも1回）の配信保証のもと処理を分担できます。
- **リプレイ** — 過去のストリーム ID から aggregator を再実行することでデバッグができます。

Pub/Sub はファイア・アンド・フォーゲット（送りっぱなし）であり、キャッシュの無効化には適していますが、欠損が許されない生データには不向きです。

### 注意点 {#gotchas}

- **collector プロセスは単一にする。** collector を `instances: 2` にスケールすると、両方が同じ取引所に接続してしまい、レート制限に引っかかるか、重複したティックデータを受信することになります。
- **ストリームのバックログ。** aggregator の処理が追いつかなくなると、最終的に XADD が失敗するか、ストリームが無制限に肥大化します。ストリーム長（`XLEN`）を監視し、プロデューサー側で `MAXLEN ~` によるトリミング上限を設定してください。
- **ローリングリスタート時のコンシューマーグループ ID 競合。** リバランスがクリーンに行われるよう、安定したコンシューマー ID を使用してください。Omnitron はすべての管理対象プロセスに `OMNITRON_APP_NAME`（スタックモードではさらに `OMNITRON_PROJECT` / `OMNITRON_STACK`）を注入します。起動ごとのランダムな値ではなく、これらの環境変数からコンシューマー ID を導出してください。（インスタンスごとの `OMNITRON_INSTANCE_ID` は存在せず、プール内のインスタンスを環境変数で個別にアドレス指定することはできません。これもここでストリームコンシューマーを単一インスタンスにしておく理由の 1 つです。）

## 2. P2C バランシングを用いた CPU バウンドのワーカープール {#2-cpu-bound-worker-pool-with-p2c-balancing}

**使用する場面:** リクエストパスにおいて高コストな CPU 処理（画像変換、動画トランスコード、ZK 証明の生成、ML 推論、ローソク足集約など）が必要な場合。

### トポロジ {#topology-1}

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

オーケストレーターのロードバランサーは **power-of-two-choices（P2C）** を使用します。ランダムに 2 つのワーカーを選び、負荷の低い方へディスパッチします。計算コストが低く、ほぼ最適な負荷分散を実現できるため、偏りのある負荷の下ではラウンドロビンよりも優れています。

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

- **ワーカーは呼び出し間でステートレスである必要があります。** プールのディスパッチは任意のワーカーを選択するため、リクエストが次のリクエストのためにワーカーのメモリ上に状態を保存すると、整合性が失われます。
- **ワーカーごとの起動負荷が大きい点。** N 個のフォークを作成すると、Sharp や Tensorflow などのインプロセスモジュールも N 個分コピーされ、それに応じてメモリ（RAM）を消費します。`instances` は適切なサイズに設定してください。
- **`topology.access` は必須です。** これがないと、ワーカーサービスに対する `queryInterface` は何も返さず、http プロセスが静かにインプロセス処理へフォールバックしてしまうため、プールがアイドル状態のままになっている原因が分かりにくくなります。

## 3. スケジューラをトリガーとしてプールへディスパッチする処理 {#3-scheduler-triggered-work-dispatched-to-a-pool}

**使用する場面:** 定期的な CPU 処理（夜間のローソク足生成、レポートのロールアップ、キャッシュのプリウォーミングなど）。

### トポロジ {#topology-2}

スケジューラは http プロセス（または任意の常時稼働プロセス）内で実行され、`topology` を介して兄弟プールへ処理をディスパッチします。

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

`@Cron` は `@omnitron-dev/titan-scheduler`（コアの `@omnitron-dev/titan` デコレータとは別のパッケージ）からインポートします。ここで示している 6 フィールド形式には先頭に秒フィールドが含まれていますが、標準的な 5 フィールド形式も使用できます。

パターン: **常時稼働プロセスがスケジュールを保持し、プールが処理を実行します。** これにより、http のイベントループの応答性を維持でき（ディスパッチするだけのため）、プールをリクエストトラフィックから分離できます。

### 注意点 — スケジューラホストでの `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

http プロセス自体がプールとして実行されている場合（`instances: 4`）、`@Cron` は 1 ティックあたり 4 回発火します。次のいずれかで対処してください。

- 専用の単一インスタンスプロセスでスケジューラを実行する、または
- 分散ロック付きの `titan-scheduler.persistence` を使用して、1 ティックあたり 1 つのインスタンスのみが発火するようにする。

## 4. HTTP RPC と併用する WebSocket リアルタイムアプリ {#4-websocket-realtime-app-alongside-http-rpc}

**使用する場面:** リクエスト/レスポンス型の RPC とライブプッシュの両方を提供するあらゆるアプリ（チャット、通知、ダッシュボードなど）。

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

1 つのプロセスが両方のトランスポートを提供するため、クライアントはセッションパターンに応じて適した方を使用できます。ゲートウェイは `/api/realtime/` を `:3005` へ、`/ws/` を `:3006` へルーティングします。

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

`proxy_read_timeout 7d` により、長時間の接続がゲートウェイのアイドルタイムアウトで切断されずに維持されます。

### 注意点 {#gotchas-2}

- **WS の認証** は **アップグレードリクエスト時** にのみ実行されます。トークンのローテーション後に WS を閉じて再接続するのが最も安全なパターンです。接続中のソケットに対して再認証を行おうとしないでください。
- **リアルタイム処理を複数の Pod にスケールする場合はスティッキーセッションを設定します。** スティッキーロードバランサーを使用するか、ユーザー ID のハッシュでルーティングしてください。
- **Pod 間で `realtime` ポートと `http` ポートを共有しないでください。** WS はユーザーのソケットを保持している Pod に到達する必要があります。

## 5. マルチステップの入金・決済パイプライン {#5-multi-step-deposit--settlement-pipeline}

**使用する場面:** 複数のプロセスや外部システムにまたがるワークフロー（決済処理、サプライチェーンの各ステップ、マルチステージの ML パイプラインなど）。

### トポロジ {#topology-3}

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

ワーカーは `critical: false` であるため、ワーカーが停止してもデーモン全体がダウンすることはありません。失敗した入金はメトリクスに記録され、次回のポーリング時にリトライされます。

### ワーカープロセスを分離する理由 {#why-a-separate-worker-process}

- **クラッシュの分離。** 不正な mempool エントリがあってもワーカーが終了するだけで、http サーフェスには影響しません。
- **独立した可観測性。** ワーカーのログを個別にフィルタリングでき、メトリクスもワーカー単位でタグ付けされます。
- **自由な再起動。** `omnitron restart deposit-worker` により、API を停止させることなくワーカーだけを再起動できます。

## 6. 画像変換を伴うオブジェクトストレージ {#6-object-storage-with-image-transforms}

**使用する場面:** ユーザーがアップロードしたメディアを提供し、オンデマンドの変換（リサイズ、フォーマット変換、透かし入れなど）を適用するあらゆるサービス。

### トポロジ {#topology-4}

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

- **カスタムルートは RPC 認証をバイパスする可能性があります。** 上記の例では明示的に `assertAccess('read')` を呼び出しています。これを省略しないでください。プライベートデータが漏洩した「公開プレビュー」ルートは過去に数多く存在します。
- **`maxRequestSize: '10gb'`** は、Node のデフォルト設定が現実的でない数少ない箇所の 1 つです。明示的に設定してください。
- **レスポンスをストリーム処理します。** 変換後の画像をメモリにバッファリングせず、`Response.body` へ直接パイプしてください。

## 7. RLS によるテナントごとのデータ分離 {#7-per-tenant-data-isolation-via-rls}

**使用する場面:** 1 つの Postgres インスタンスで多数のテナントのデータを保持し、アプリケーション側で分離を強制するマルチテナント SaaS。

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

ファンアウト先のすべてのバックエンドで **同じ** 呼び出しラッパーを使用するため、呼び出しが http、WebSocket、またはサービス間通信のいずれを経由しても、ポリシーが一貫して適用されます。

### 管理操作での RLS バイパス {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` はコードレビューの diff で目立つように意図的に設計されています。監査時にはこのデコレータを検索して確認できます。

## 8. ホットリロード可能なメンテナンスモード {#8-hot-reloadable-maintenance-mode}

**使用する場面:** 計画メンテナンス、緊急対応、またはグレースフルデグラデーションを行う場合。

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

ゲートウェイの Lua ブロック（[ベストプラクティス](./best-practices.md#reverse-proxy-with-maintenance-mode-flag-in-redis)を参照）は、すべてのリクエストで Redis のフラグを読み取り、1 秒間キャッシュします。CLI、Web アプリ、あるいは `redis-cli` で直接など、任意のオペレーター向けインターフェースからフラグを切り替えることができます。

```bash
# Enable maintenance
redis-cli SET platform:maintenance 1
# Disable
redis-cli DEL platform:maintenance
```

デーモンの再起動やロードバランサーの再設定なしで、即座に切り替えられます。

## 9. Onion ルーティングされたオペレーターコンソール {#9-onion-routed-operator-console}

**使用する場面:** パブリックな DNS や TLS を公開すべきでない機密性の高いオペレーター向けサーフェス（管理用 Web アプリ、インシデントダッシュボードなど）。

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

Tor コンテナのブートストラップ完了後（通常 30〜90 秒）、`omnitron tor` コマンドで `.onion` アドレスが表示されます。鍵は永続ボリュームに保存されるため、再起動後も同じアドレスが維持されます。

多層防御（Defence in depth）の一環であり、RBAC の代替にはなりませんが、オペレーター向けサーフェスをパブリックなスキャンの対象から完全に排除できます。

## 10. トポロジを介したアプリ間サービスメッシュ {#10-cross-app-service-mesh-via-topology}

**使用する場面:** 共有インフラストラクチャ（データベースやキュー）を介するだけでなく、他のアプリ内のサービスを直接呼び出す必要があるアプリ。

```typescript
// app: ledger
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { access: ['PriceFeed'] },        // ← from a different app
  // ...
}]

// app: market — exposes PriceFeed
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { expose: true },                  // ledger can now resolve it
}]
```

裏側では、`market` の起動時に Omnitron がデーモンの Netron バス上に `PriceFeed` を登録します。Ledger の `http` プロセスは、`createToken('topology:PriceFeed')` により DI を介して負荷分散されたプロキシを受け取ります。

URL も、サービスディスカバリ用のコードも、DNS も不要で、純粋に宣言的な記述だけで完結します。

## 11. 共有インフラストラクチャを用いたアプリごとのデータベース {#11-per-app-database-with-shared-infrastructure}

**使用する場面:** インフラを増やしすぎることなくデータの分離が必要なアプリ。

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

Omnitron は双方の `database: true` 宣言を認識すると、1 つの Postgres コンテナをプロビジョニングし、その中に `ledger` データベースと `media` データベースを作成して、それぞれ適切なデータベース名を含む `DATABASE_URL` を各アプリに注入します。

各アプリは環境変数から自身の `DATABASE_URL` を読み取るだけで、互いの存在を意識することはありません。バックアップも一方のデータベースに影響を与えることなく個別に取得できます。

## 12. 共有ワークスペース依存関係を使用した開発ホットリロード {#12-dev-hot-reload-with-shared-workspace-deps}

**使用する場面:** アプリケーションと共有ライブラリをソースから一緒に開発するモノレポの場合。

プロジェクト設定に対する相対パスを使用して、ソースのエントリポイントを指定します。

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

`omnitron.stacks.json` に次のように記述します。

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

ブートストラップコンパイラとアプリケーションバンドラは、同じパッケージ解決ポリシーを使用する必要があります。TypeScript のワークスペースエントリポイントは、それらの相対インポートやデコレータを含め、コンパイル済みのインポートグラフに属します。コンパイル済みパッケージと Node の組み込みモジュールは外部依存のまま維持されます。これにより、Esbuild がインポートされたワークスペースソースへの変更を監視し、影響を受けるアプリケーションを再ビルドします。ソースをエクスポートするパッケージに対して 2 つ目のライブラリウォッチャーを用意する必要はありません。

共有ライブラリは、自身の依存関係の所有権を保持します。そのライブラリ内でのみ宣言されているコンパイル済みパッケージをインポートする場合、ランタイムビルドはその正確な解決結果とバージョンを保持しなければなりません。バンドルされた開発用エントリを読み込むためだけに、アプリケーション側でそれらの依存関係を重複して宣言すべきではありません。生成されたローカルビルドはワークスペースのインストールとともに移動し、リリースアーカイブは独立して検証された依存関係クロージャを使用します。

ブートストラップアプリケーションはこのインポートグラフを使用します。`watch.directory`、`watch.include`、および `watch.ignore` はコマンドベースのアプリケーション向けにファイルシステムウォッチャーを設定するものであり、そこにディレクトリを追加してもブートストラップアプリケーションのインポートグラフは拡張されません。`dist` のみをエクスポートするパッケージはコンパイル済み依存関係であるため、インポートされていない `src` を編集しても利用側を自動的に再ビルドすることはできません。

開発セットアップを承認する前に、分離されたフィクスチャで共有ライブラリを変更し、定義の新規読み取りとアプリケーションの再ビルドの両方が行われることを検証してください。リリースビルドの成功だけでは、このソースパスは検証されません。バックエンドのアップグレード後も、古い常駐オーナーが互換性のない定義コンパイラを使用し続けている場合があります。`omnitron backend status` を確認してそのオーナーのソースパスを検証し、他のワークロードを保全するレビュー済みの移行手順を通じてのみ置き換えてください。

## 13. スタックごとの2データベースデプロイ {#13-two-database-deploy-per-stack}

**使用する場面:** 衝突を起こさずに、同じホスト上で dev と staging を実行する場合。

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

両方のスタックは並行して実行されます。`omnitron stack start <project> dev` は dev スタックを実行し、staging も同様です。これらは状態を一切共有しません。

## 14. RPCと並行したWebhookレシーバー {#14-webhook-receiver-alongside-rpc}

**使用する場面:** イベントをプッシュするサードパーティサービス（決済プロバイダ、Git プラットフォーム、SaaS 通知など）と連携する場合。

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

パターン: **素早く応答し、非同期で処理する。** サードパーティの Webhook 送信元はタイムアウトが厳格に設定されている（多くの場合 5 秒）ため、数ミリ秒以内に `200 OK` を返すことでリトライ対象リストに入るのを防げます。

## 関連項目 {#see-also}

- [ベストプラクティス](./best-practices.md) — すべてのレシピに共通するパターン
- [設定](./configuration.md) — ここで使用されているすべてのオプション
- [インフラストラクチャ](./infrastructure.md) — 宣言的プロビジョニング
- [オーケストレーター](./orchestrator.md) — オーケストレーターがこれらすべてを実行する仕組み
