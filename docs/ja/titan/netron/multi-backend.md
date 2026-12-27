---
sidebar_position: 6
id: "ja/titan/netron/multi-backend"
slug: "/ja/docs/titan/netron/multi-backend"
title: "マルチバックエンド"
description: "1つのクライアントで複数サーバーを扱う — プール、フェイルオーバー、メソッド単位のルーティング。"
locale: "ja"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# マルチバックエンド {#multi-backend}

`MultiBackendClient` は、複数のサーバーにファンアウトする Netron クライアントです。単一バックエンドのクライアントと同じインターフェースを公開しており、バックエンドの選択は内部で行われます。`@omnitron-dev/titan/netron/multi-backend` からエクスポートされており、オプションの型定義は `packages/titan/src/netron/multi-backend/types.ts` の `MultiBackendClientOptions` インターフェースです。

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

次のような場合に使用します。

- **リードレプリカ。** 読み取りはレプリカ間でラウンドロビンし、書き込みはプライマリに送信します。
- **シャーディングされたバックエンド。** リクエストキー（ユーザー ID、テナント ID）に基づいてルーティングします。
- **フェイルオーバー先。** 健全なバックエンドがトラフィックを処理し、不健全なものは切り離された後、プローブが成功すると復帰します。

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

呼び出しが失敗し、`failover` が有効（デフォルト）な場合、クライアントは別のバックエンドでリトライします（最大 `maxFailoverAttempts` 回、デフォルトは 2）。

## 戦略 {#strategies}

ロードバランシング戦略は `LoadBalancingStrategy`（`types.ts` の `LoadBalancingStrategy`）であり、ルート（`router.routes[].strategy`）または `router.defaultStrategy`（デフォルトは `round-robin`）として設定します。ルーターは `ServiceRouter.selectBackend` 内でこれに基づいてディスパッチします。

| 戦略 | 動作 |
| -------------------- | ------------------------------------------------------ |
| `round-robin` | バックエンドを均等に巡回します（デフォルト） |
| `random` | バックエンドをランダムに選択します |
| `least-connections` | アクティブな接続数が最も少ないバックエンドに送信します |
| `weighted` | `BackendConfig.weight` に基づいて重み付けする意図ですが、**現在はランダムにフォールバックします** — 選択対象となるバックエンドごとのステータスに `weight` が保持されていないため、`selectWeighted` は `selectRandom`（`selectWeighted`）に委譲します |

型とディスパッチで許可されている値はこれら 4 つのみです。`sticky`、`least-busy`、`primary` といった戦略や、`stickyKey` / `sessionAffinity` フックは存在しません。「プライマリ / フォールバック」のセマンティクスは戦略名ではなく、ルートの `backends` リストと `fallback` リスト（`ServiceRouter` におけるルートの `backends` / `fallback` の処理）によって表現されます。

## サービス単位のルーティングルール {#service-level-routing-rules}

ルーティングはメソッドではなく**サービス名**（`*` ワイルドカード対応）で一致判定を行います。設定は `router.routes` 配下で行います。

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

ルートはバックエンドの **id** を指定します。プライマリの `backends` が利用できない場合、`fallback` の id が試行されます。メソッドごとに読み取りと書き込みを分離したい場合は、別のサービス（例：`orders` と `orders-read`）として公開し、サービスごとにルーティングしてください。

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

チェックごとの `timeoutMs` フィールドはありません。ルーターは選択前に `health` が `'unhealthy'` であるバックエンドを除外する（`ServiceRouter` で選択前にフィルタリングする）ため、不健全なバックエンドはローテーションから外れます。プールはそれらへのポーリングを継続し、`healthyThreshold` で指定された回数だけ連続して成功するとローテーションに復帰します。

## フェイルオーバー {#failover}

`failover` はオプションオブジェクトではなく **boolean**（デフォルトは `true`）であり、`maxFailoverAttempts`（デフォルトは 2）でリトライ回数の上限を指定します。

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

フェイルオーバーループ（`MultiBackendClient` のフェイルオーバーループ内の catch 処理）は、スローされた**あらゆる**エラーに対してリトライを行います。`retriableErrors` のような分類フックは存在しないため、catch ブロックはリトライ前にエラーの内容を検査しません。ただし、サーキットブレーカーが開いている候補（`isCircuitClosed`）はスキップされます。個別の呼び出しでは、リクエストごとの `hints.noFailover`（`hints.noFailover`）を使用してフェイルオーバーを完全にオプトアウトできます。

障害の*分離*には、**サーキットブレーカー**（`types.ts` の `circuitBreaker`）を設定してください。これが不良なバックエンドを切り離すための実質的なメカニズムです。バックエンドごとの失敗を追跡し、closed → open → half-open と状態遷移します（`recordFailure` / `isCircuitClosed`）。

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

`window` 内に発生した失敗のみが `threshold` にカウントされ、それより古いものは期限切れになります。half-open 状態で成功するとサーキットが閉じ、履歴がクリアされます。つまり、ブレーカーは失敗の*発生率*を測定します。60 秒のウィンドウで 1 分間隔の失敗が 3 回起きてもウィンドウ内で重なることはなく、サーキットは closed のまま維持されます。

## 接続モデル {#connection-model}

サイズ指定されたコネクションプールは存在しません。`BackendPool` はバックエンド id ごとに 1 つの `BackendClient`（`BackendPool`）を保持し、各 `BackendClient` は最大 1 つのトランスポート — 単一の `HttpTransportClient` *または* 単一の `WebSocketConnection`（`BackendClient`）のいずれかを、バックエンドの `transport` フィールドに応じて保持します。バックエンドごとの `pool: { min, max, idleTimeoutMs }` のようなオプションは実在しません。

## オブザーバビリティ {#observability}

呼び出しごとのレイテンシと選択されたバックエンドを追跡します（具体的なメトリクスの形式はメトリクス層に依存します — 以下は例示です）。

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

偏ったトラフィック、応答の遅いバックエンド、見落とされたフェイルオーバーイベントの検出に役立ちます。

## MultiBackend を使用しない方がよいケース {#when-not-to-use-multibackend}

- **バックエンドが 1 つの場合。** 単一のピアに接続する（`netron.connect(url)` → `queryInterface`）方がシンプルです。
- **クロスリージョンルーティング。** あるリージョン内のクライアントがリージョンをまたいでルーティングすると、リージョナルロードバランサーであれば隠蔽できる往復レイテンシが加算されます。マルチバックエンドのロジックはロードバランサー側に配置してください。
- **ステートフルセッション。** WebSocket 接続はセッション状態を保持します。マルチバックエンドクライアントはセッションの途中で再ルーティングする可能性があり、その場合状態が失われます。ステートフルセッションでは特定のバックエンドに固定してください。

## アンチパターン {#anti-patterns}

- **高負荷なサービス全体を 1 つのバックエンドにルーティングする。** トラフィックの多いサービスを単一のバックエンド id に固定するルートは、負荷分散の利点を放棄することになります。負荷の高いサービスには複数のバックエンドを割り当て、`round-robin` や `least-connections` を使用してください。
- **厳しすぎる `unhealthyThreshold`。** 1 回の失敗でバックエンドを不健全とマークする設定は、一時的なノイズに対して脆弱です。3（デフォルト値）が適切な基準値であり、不安定なネットワークではさらに大きくしてください。
- **アプリケーションエラーを隠蔽するためにフェイルオーバーに頼る。** 現在のフェイルオーバーはあらゆるエラーでリトライするため、決定論的なアプリケーションエラーもすべてのバックエンドに対してリトライされた上で結局失敗します。インフラストラクチャ障害にはサーキットブレーカーを優先して使用し、4xx 系のエラーをごまかすためにフェイルオーバーに頼らないでください。
