---
sidebar_position: 6
id: "ja/titan/netron/multi-backend"
slug: "/ja/docs/titan/netron/multi-backend"
title: "マルチバックエンド"
description: "1 つのクライアントで多数のサーバーへ対応 — プール、フェイルオーバー、メソッド単位のルーティングを解説します。"
locale: "ja"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# マルチバックエンド {#multi-backend}

`MultiBackendClient` は、複数のサーバーへリクエストを振り分ける Netron クライアントです。単一バックエンドのクライアントと同じインターフェースを公開しており、バックエンドの選択処理は内部で完結します。これは `@omnitron-dev/titan/netron/multi-backend` からエクスポートされ、オプションの型定義は `packages/titan/src/netron/multi-backend/types.ts` の `MultiBackendClientOptions` インターフェースです。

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
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

以下のような構成の場合に使用します。

- **リードレプリカ:** 読み取りはレプリカ間でラウンドロビンし、書き込みはプライマリへ送信します。
- **シャーディングされたバックエンド:** リクエストキー（ユーザー ID やテナント ID）に応じてルーティングします。
- **フェイルオーバー対象:** 健全なバックエンドがトラフィックを処理し、不健全なバックエンドは切り離された後、プローブが成功すると復帰します。

## 最小限の例 {#the-minimal-example}

すべてのバックエンドには、一意の `id` と `url` が必要です。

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

`MultiBackendClient` のライフサイクルおよびトポロジー関連のメソッドには、`connect()`、`disconnect()`、`addBackend(config)`、`removeBackend(id)`、`getMetrics()`、`getBackendStatuses()` があります。クライアントは `'backendConnect'`、`'backendDisconnect'`、`'backendHealthChange'`、`'backendError'`、`'failover'` イベントを発行します。

呼び出しが失敗し、`failover` が有効（デフォルト）になっている場合、クライアントは別のバックエンドで再試行します（最大 `maxFailoverAttempts` 回、デフォルトは 2）。

## 戦略 {#strategies}

ロードバランシング戦略は `LoadBalancingStrategy`（`types.ts` の `LoadBalancingStrategy`）で、ルート単位（`router.routes[].strategy`）または `router.defaultStrategy`（デフォルトは `round-robin`）として設定します。ルーターは `ServiceRouter.selectBackend` でこの戦略に基づいてディスパッチします。

| 戦略 | 動作 |
| -------------------- | ------------------------------------------------------ |
| `round-robin` | バックエンドを均等に順番に巡回します（デフォルト） |
| `random` | バックエンドをランダムに選択します |
| `least-connections` | アクティブな接続数が最も少ないバックエンドに送信します |
| `weighted` | `BackendConfig.weight` を使用した重み付きランダム選択を行います（`BackendStatus.weight` に保持されます。未設定時のデフォルトは `1`、明示的に `<= 0` を指定すると重み `0` としてトラフィックをドレインし、合計の重みが `<= 0` の場合のみ一様ランダムにフォールバックします） |

型定義およびディスパッチで許可されているのはこれら 4 つの値のみです。`sticky`、`least-busy`、`primary` といった戦略や、`stickyKey` / `sessionAffinity` フックは存在しません。「プライマリ／フォールバック」のセマンティクスは、戦略名ではなく、ルートの `backends` リストと `fallback` リスト（`ServiceRouter` におけるルートの `backends` / `fallback` 処理）によって表現します。

## サービス単位のルーティングルール {#service-level-routing-rules}

ルーティングはメソッド単位ではなく、**サービス名**（`*` ワイルドカードを使用可能）に対してマッチングを行います。設定は `router.routes` の下に記述します。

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

ルートはバックエンドの **ID** を指定します。プライマリの `backends` が利用できない場合、`fallback` の ID が試行されます。`router.localityAware: true` とともに `router.clientRegion` およびバックエンドごとの `BackendConfig.region` を設定すると、別リージョンへフォールバックする前にローカルのバックエンドを優先します。また、呼び出しごとに `context.backendId` を渡すことで特定のバックエンドへのルーティングを強制できます。メソッドごとに読み取りと書き込みを分けたい場合は、それぞれ別のサービス（例：`orders` と `orders-read`）として公開し、サービスごとにルーティングしてください。

## ヘルスモニタリング {#health-monitoring}

ヘルスチェックのオプションは、ネストされた `health` オブジェクトではなく、**フラットな**トップレベルフィールド（`types.ts` の `MultiBackendClientOptions`）として指定します。

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

チェックごとの `timeoutMs` フィールドはありません。ルーターは選択前に `health` が `'unhealthy'` であるバックエンドを除外する（選択前に `ServiceRouter` 内で処理する）ため、不健全なバックエンドはローテーションから外れます。プールはそれらへのポーリングを継続し、`healthyThreshold` で指定された回数だけ連続して成功すると再びローテーションに復帰します。

## フェイルオーバー {#failover}

`failover` はオプションオブジェクトではなく **boolean**（デフォルト `true`）であり、`maxFailoverAttempts`（デフォルト 2）で再試行回数の上限を指定します。

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

フェイルオーバーループ（`MultiBackendClient` のフェイルオーバーループ内の catch 処理）は、スローされた**あらゆる**エラーに対して再試行を行います。`retriableErrors` のような分類フックは存在しないため、catch ブロックは再試行前にエラー内容を検査しません。ただし、サーキットブレーカーがオープンしている候補（`isCircuitClosed`）はスキップします。単一の呼び出しでフェイルオーバーを完全に無効にしたい場合は、リクエスト単位で `hints.noFailover`（`hints.noFailover`）を指定します。

障害の**分離**には、**サーキットブレーカー**（`types.ts` の `circuitBreaker`）を設定してください。これが不良バックエンドを切り離すための本来のメカニズムです。バックエンドごとの失敗を追跡し、closed → open → half-open と状態を遷移させます（`recordFailure` / `isCircuitClosed`）。

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

`window` 内に発生した失敗のみが `threshold` に対してカウントされ、それより古い失敗は期限切れとなります。half-open 状態で成功すると、サーキットはクローズされ履歴がクリアされます。したがって、ブレーカーは失敗の**発生率**を計測します。60 秒のウィンドウで 1 分おきに 3 回失敗しても時間枠内に重ならないため、サーキットはクローズされたままになります。

## 接続モデル {#connection-model}

サイズ指定可能なコネクションプールは存在しません。`BackendPool` はバックエンド ID ごとに 1 つの `BackendClient`（`BackendPool`）を保持し、各 `BackendClient` は最大 1 つのトランスポート、すなわちバックエンドの `transport` フィールドで選択された単一の `HttpTransportClient` **または**単一の `WebSocketConnection`（`BackendClient`）のいずれかを保持します。バックエンド単位の `pool: { min, max, idleTimeoutMs }` は実際のオプションではありません。

## オブザーバビリティ {#observability}

呼び出しごとのレイテンシと選択されたバックエンドを追跡します（メトリクスの具体的な形式は使用しているメトリクスレイヤーに依存します。以下は例示です）。

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

トラフィックの偏り、応答の遅いバックエンド、見落とされがちなフェイルオーバーイベントを検知するのに役立ちます。

## MultiBackend を使用しないほうがよい場合 {#when-not-to-use-multibackend}

- **バックエンドが 1 つだけの場合:** 単一のピアに接続する（`netron.connect(url)` → `queryInterface`）ほうがシンプルです。
- **リージョン間ルーティング:** あるリージョン内のクライアントから別リージョンへルーティングすると、リージョナルロードバランサーであれば隠蔽できる往復レイテンシが増加します。マルチバックエンドのロジックは LB 側に配置してください。
- **ステートフルなセッション:** WebSocket 接続はセッション状態を保持します。マルチバックエンドクライアントはセッション途中でルーティング先を変更することがあり、状態が壊れる原因になります。ステートフルなセッションでは単一のバックエンドに固定してください。

## アンチパターン {#anti-patterns}

- **負荷の高いサービス全体を 1 つのバックエンドへルーティングすること:** トラフィックの多いサービスを単一のバックエンド ID に固定するルートは、負荷分散の利点を損ないます。負荷の高いサービスには、`round-robin` や `least-connections` を用いて複数のバックエンドを割り当ててください。
- **厳しすぎる `unhealthyThreshold`:** 1 回の失敗でバックエンドを不健全とマークすると、一時的なノイズに対して過敏になりすぎます。デフォルトの 3 が適切な基準値であり、不安定なネットワークではさらに引き上げてください。
- **アプリケーションエラーを隠すためにフェイルオーバーに頼ること:** 現在フェイルオーバーはあらゆるエラーで再試行を行うため、決定的なアプリケーションエラーが発生するとすべてのバックエンドに対して再試行が行われ、結局失敗に終わります。インフラ障害にはサーキットブレーカーを使用し、4xx 系のエラーを取り繕う目的でフェイルオーバーに頼らないでください。
