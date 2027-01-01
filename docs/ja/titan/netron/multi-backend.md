---
sidebar_position: 6
id: "ja/titan/netron/multi-backend"
slug: "/ja/docs/titan/netron/multi-backend"
title: "マルチバックエンド"
description: "1つのクライアントで複数サーバーを扱う — プール、フェイルオーバー、メソッドレベルのルーティング。"
locale: "ja"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# マルチバックエンド {#multi-backend}

`MultiBackendClient` は、複数のサーバーへファンアウトする Netron クライアントです。単一バックエンドのクライアントと同じインターフェースを公開しており、バックエンドの選択は内部で行われます。`@omnitron-dev/titan/netron/multi-backend` からエクスポートされており、オプションの型定義は `packages/titan/src/netron/multi-backend/types.ts` の `MultiBackendClientOptions` インターフェースです。

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

次のような場合に利用します。

- **読み取りレプリカ。** 読み取りをレプリカ間でラウンドロビンし、書き込みはプライマリへ送信します。
- **シャーディングされたバックエンド。** リクエストキー（ユーザー ID、テナント ID）に基づいてルーティングします。
- **フェイルオーバー対象。** 正常なバックエンドがトラフィックを処理し、異常なものは切り離され、プローブが成功すると復帰します。

## 最小構成の例 {#the-minimal-example}

各バックエンドには一意の `id` と `url` が必要です。

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

`MultiBackendClient` のライフサイクルおよびトポロジー関連のメソッドには、`connect()`、`disconnect()`、`addBackend(config)`、`removeBackend(id)`、`setBackendDraining(id, draining)`、`getMetrics()`、および `getBackendStatuses()`（各 `BackendStatus` は `draining` と `inFlight` を公開します）があります。クライアントは `'backendConnect'`、`'backendDisconnect'`、`'backendHealthChange'`、`'backendError'`、および `'failover'` イベントを発行します。

デフォルトでは、`failover` が `true` であっても、すべての呼び出し（`client.service<T>()` 経由の呼び出しを含む）は **1 回のみ試行** されます。フェイルオーバーが実行されるのは、`failover: true` が設定されており、**かつ** 個別の呼び出しで `hints: { idempotent: true }` を指定してオプトインした場合（`hints.noFailover: true` が設定されていないこと）に限られ、最大 `maxFailoverAttempts` 回（デフォルトは 2）まで再試行されます。

## 戦略 {#strategies}

負荷分散戦略は `LoadBalancingStrategy`（`types.ts` 内の `LoadBalancingStrategy`）であり、ルート（`router.routes[].strategy`）または `router.defaultStrategy`（デフォルトは `round-robin`）として設定します。ルーターは `ServiceRouter.selectBackend` でこれに基づいてディスパッチします。

| 戦略                 | 動作                                                   |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | バックエンドを均等に循環させます（デフォルト）         |
| `random`             | バックエンドをランダムに選択します                     |
| `least-connections`  | アクティブな接続数が最も少ないバックエンドに送信します |
| `weighted`           | `BackendConfig.weight` を使用した重み付きランダム選択を行います（`BackendStatus.weight` に引き継がれます。未設定の場合はデフォルトで `1` になり、明示的に `<= 0` を指定すると重み `0` としてトラフィックをドレインし、合計の重みが `<= 0` の場合にのみ一様ランダムにフォールバックします） |

型定義およびディスパッチで許可されている値はこの 4 つのみです。`sticky`、`least-busy`、`primary` といった戦略や、`stickyKey`/`sessionAffinity` フックはありません。「プライマリ／フォールバック」のセマンティクスは、戦略名ではなく、ルートの `backends` リストと `fallback` リスト（`ServiceRouter` におけるルートの `backends`/`fallback` の処理）によって表現されます。

## サービスレベルのルーティングルール {#service-level-routing-rules}

ルーティングはメソッドではなく **サービス名**（`*` ワイルドカードを使用可能）で一致判定を行います。設定は `router.routes` の下に記述します。

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

ルートはバックエンドの **id** を指定対象とします。プライマリの `backends` が利用できない場合は `fallback` の id が試行されます。明示的なルートのプライマリリストとフォールバックリストの両方を使い切った場合、`defaultBackends` にはフォールバックせず `null` が返されます。`router.localityAware: true` を `router.clientRegion` および各バックエンドの `BackendConfig.region` と併用すると、リージョンをまたいでフォールバックする前にローカルのバックエンドを優先します。`context.backendId` だけを渡した場合はルート許可リスト内での **優先指定** となりますが、`context.backendId` と `hints: { noFailover: true }` を組み合わせるとそのバックエンドを厳密に必須とします（利用不可の場合はディスパッチ前に失敗します）。読み取りと書き込みをメソッド単位で分けたい場合は、それぞれ別のサービス（例: `orders` と `orders-read`）として公開し、サービス単位でルーティングしてください。

## ヘルスモニタリング {#health-monitoring}

ヘルスチェックのオプションは、ネストされた `health` オブジェクトではなく、**フラットな**トップレベルフィールド（`types.ts` の `MultiBackendClientOptions`）です。

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

チェックごとの `timeoutMs` フィールドはありません。ルーターは選択前に `health` が `'unhealthy'` のバックエンドを除外する（`ServiceRouter` での選択前フィルタリング）ため、異常なバックエンドはローテーションから外れます。プールはその後もポーリングを継続し、`healthyThreshold` 回の連続成功が満たされると再びローテーションに復帰します。

## フェイルオーバー {#failover}

`failover` はオプションオブジェクトではなく **真偽値**（デフォルトは `true`）であり、`maxFailoverAttempts`（デフォルトは 2）が追加のリトライ回数の上限となります。

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**フェイルオーバーは呼び出しごとのオプトインであり、エラー分類に基づきます。** すべての呼び出し（`client.service<T>()` からのプロキシを含む）は、**デフォルトでは 1 回のみ試行** されます。フェイルオーバーが発生するのは次の条件をすべて満たす場合のみです。

1. クライアントで `failover: true` かつ `maxFailoverAttempts > 0` が設定されている。
2. 呼び出しで `hints: { idempotent: true }` が渡されており、かつ `hints.noFailover: true` が設定されて**いない**。
3. 失敗がリトライ可能な `TitanError`（`error.isRetryable()`）であり、かつ `retryDelayFloorMs(error) === 0` である — HTTP `401`/`403` の認証拒否や 0 より大きい `Retry-After` 遅延を含むレスポンスは決してフェイルオーバーせず、`401`/`403` や呼び出し元のキャンセル（`hints.signal`）はサーキットブレーカーやバックエンドの失敗カウンターを作動させません。

すべてのルーティング、フェイルオーバーリスナー、および試行は、親の呼び出し期限と `min(client.timeout, hints.timeout)` によって制限される 1 つのエンドツーエンド期限を共有します（呼び出し元によるキャンセルには `hints.signal` を渡してください）。直接の HTTP `/netron/invoke` POST リクエストでは `redirect: 'error'` が強制されます。

### ドレインと失敗の調査 {#draining-and-failure-inspection}

`BackendConfig` に `draining: true` を設定するか `client.setBackendDraining(backendId, true)` を呼び出すと、ヘルスプローブをアクティブに保ちつつ実行中の呼び出しを完了させながら（`BackendStatus.draining` および `BackendStatus.inFlight`）、バックエンドを新規のルーティング（`getHealthyBackends()`、`hasAvailableBackend()`、`ServiceRouter`、および直接の `BackendClient.invoke`）から除外します。`removeBackend(id)` はまずバックエンドをドレインし、`backendRemoved` のタイミングでルーターおよびサーキットブレーカーの状態を同期的にクリアします。

失敗した呼び出しのローカルディスパッチ証跡を調べるには、`@omnitron-dev/titan/netron/multi-backend` の `getBackendCallFailure(error)` にエラーを渡します。

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

障害の*分離*（アイソレーション）には、**サーキットブレーカー**（`types.ts` の `circuitBreaker`）を設定します。これが不調なバックエンドを切り離すための本来の仕組みです。バックエンドごとの失敗を追跡し、closed → open → half-open の状態遷移を行います（`recordFailure` / `isCircuitClosed`）。

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

`window` の範囲内で発生した失敗のみが `threshold` にカウントされ、古い失敗は期限切れとなります。half-open 状態で 1 回成功するとサーキットはクローズされ、履歴がクリアされます。つまりブレーカーは失敗*率*を測定するため、60 秒のウィンドウで 1 分おきに 3 回失敗しても重なることはなく、サーキットはクローズされたままになります。

## 接続モデル {#connection-model}

サイズ指定のあるコネクションプールはありません。`BackendPool` はバックエンド ID ごとに 1 つの `BackendClient` を保持し（`BackendPool`）、各 `BackendClient` はバックエンドの `transport` フィールドで選択された最大 1 つのトランスポート — 単一の `HttpTransportClient` *または* 単一の `WebSocketConnection`（`BackendClient`） — のみを保持します。バックエンドごとの `pool: { min, max, idleTimeoutMs }` というオプションは実際には存在しません。

## オブザーバビリティ {#observability}

呼び出しごとのレイテンシと選択されたバックエンドを追跡します（具体的なメトリクス形式はメトリクスレイヤーに依存するため、以下は説明用の例です）。

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

トラフィックの不均衡、低速なバックエンド、見落とされがちなフェイルオーバーイベントを検出するのに役立ちます。

## MultiBackend を使わないほうがよい場合 {#when-not-to-use-multibackend}

- **バックエンドが 1 つの場合。** 単一のピアに接続するほうがシンプルです（`netron.connect(url)` → `queryInterface`）。
- **クロスリージョンルーティング。** あるリージョンのクライアントがリージョンをまたいでルーティングすると、リージョナルロードバランサーであれば隠蔽できる往復レイテンシが加算されます。マルチバックエンドのロジックはロードバランサー側に配置してください。
- **ステートフルセッション。** WebSocket 接続はセッション状態を保持します。マルチバックエンドクライアントはセッション途中で別バックエンドへ再ルーティングする可能性があり、状態が壊れます。ステートフルなセッションには、特定のバックエンドに固定してください。

## アンチパターン {#anti-patterns}

- **高負荷なサービス全体を 1 つのバックエンドにルーティングする。** 高トラフィックなサービスを単一のバックエンド ID に固定するルートは分散の利点を失います。負荷の高いサービスには複数のバックエンドを割り当て、`round-robin` または `least-connections` を使用してください。
- **過度に設定を厳しくした `unhealthyThreshold`。** 1 回の失敗でバックエンドを異常と判定するとノイズに弱くなります。デフォルトの 3 が適切な基準値であり、非常に不安定なネットワークではさらに大きくしてください。
- **副作用のある書き込みに `hints.idempotent: true` を設定する。** フェイルオーバーは `idempotent: true` とマークされた呼び出しのみをリトライし、`401`/`403` および `Retry-After` レスポンスをスキップします。`idempotent: true` の使用は読み取りまたは冪等性キー付きの書き込みのみに厳格に限定し、ミューテーションをリトライする前に `outcome === 'unknown'` の場合は `getBackendCallFailure(error)` を確認してください。
