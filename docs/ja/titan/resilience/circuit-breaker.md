---
sidebar_position: 3
id: "ja/titan/resilience/circuit-breaker"
slug: "/ja/docs/titan/resilience/circuit-breaker"
title: "サーキットブレーカー"
description: "障害が発生している依存先の呼び出しを停止し、冷却期間を置いてから段階的に再開します。"
locale: "ja"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# サーキットブレーカー {#circuit-breaker}

`CircuitBreaker` は `@omnitron-dev/titan/utils` が提供するクラスです。`@CircuitBreaker` デコレーターは存在しないため、クラスをインスタンス化し、保護したい処理の周囲で `.execute()` を使用します。

## 状態 {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| 状態         | 動作                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------- |
| **Closed**   | 呼び出しを通過させます。失敗はしきい値に向けてカウントされます。                         |
| **Open**     | 呼び出しは即座に失敗します。バックエンドにはアクセスしません。                           |
| **HalfOpen** | 1 回のプローブ呼び出しを通過させます。成功すると Closed、失敗すると Open に遷移します。  |

状態遷移:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## 基本的な使い方 {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // consecutive failures needed to open
  volumeThreshold:  5,             // min calls in window (default is 10 — set <= failureThreshold if opening on 5 calls)
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open (or a HalfOpen probe is already in flight),
  // .execute throws a plain Error immediately (not a TitanError).
}
```

`CircuitBreakerConfig` の完全な型定義は `utils/resilience.ts` にあります。主な設定項目は次のとおりです（正式な一覧はソースコードを参照してください）。

- `name` — エラーメッセージに含められる任意の識別子。
- `failureThreshold` — Open 状態に遷移するまでの連続失敗回数（デフォルトは `5`。1 回でも成功すると `failureCount` は `0` にリセットされます）。
- `resetTimeout` — `Open` 状態から `HalfOpen` 状態へ遷移するまでの待機時間（ミリ秒、デフォルトは `30000`）。
- `successThreshold` — `Closed` 状態に戻るまでに `HalfOpen` 状態で必要なプローブの成功回数（デフォルトは `1`）。`HalfOpen` 状態では一度に 1 つのプローブのみが実行され、並行する呼び出しは即座に失敗します（`'... is testing recovery'`）。
- `volumeThreshold` — スライディングウィンドウ内の最小合計呼び出し回数（デフォルトは `10`）。失敗回数を評価する前に確認されるため、未設定のままでは 5 回の失敗でサーキットを開く前に少なくとも 10 回の呼び出しが必要になります。
- `slidingWindowSize` — ローリング呼び出しウィンドウのサイズ（デフォルトは `100`）。
- `failureRateThreshold` — 絶対回数ではなく、スライディングウィンドウ内の失敗*率*（0〜100）がこの値を超えた場合に Open 状態にします。
- `requestTimeout` — `execute()` の内部で適用される任意の呼び出しごとのタイムアウト時間（ミリ秒）。解決（resolve）または拒否（reject）されると、期限タイマーは即座にクリアされます。

## インスタンスごとの状態 {#per-instance-state}

各 `CircuitBreaker` インスタンスは独自の状態を保持します。保護したい依存先ごとに 1 つのインスタンスを使用してください。

```typescript
@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker  = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });
  private readonly paypalBreaker  = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 30_000 });

  @Public()
  async chargeStripe(req: ChargeRequest) {
    return this.stripeBreaker.execute(() => this.stripe.charge(req));
  }

  @Public()
  async chargePaypal(req: ChargeRequest) {
    return this.paypalBreaker.execute(() => this.paypal.charge(req));
  }
}
```

`chargeStripe` で障害が発生しても、開くのは Stripe のサーキット*だけ*であり、PayPal は引き続き利用できます。

## 可観測性 {#observability}

`CircuitBreaker` は `EventEmitter` を継承しています。発行されるイベントは `stateChange`、`success`、`failure`、`rejected`、`reset` であり、個別の `open` / `close` / `halfOpen` イベントはありません。`stateChange` を監視し、新しい状態に応じて分岐してください。

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## 状態の読み取り {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

命令的なゲート制御やオペレーターによる手動オーバーライドのために、ブレーカーは `isOpen()`、`recordSuccess()`、`recordFailure()`、`forceOpen()`、`forceClosed()`、`reset()` も公開しています。

## リトライとの組み合わせ {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

ブレーカーを外側、リトライを内側に配置します。サーキットが開いているときはリトライは実行されず、`retry()` が呼ばれる前にブレーカーが拒否します。

## アンチパターン {#anti-patterns}

- **しきい値が低すぎる。** 最初の失敗で開いてしまうブレーカーは、頻繁に開閉を繰り返して不安定になります。`failureThreshold` は `volumeThreshold`（またはウィンドウ単位のカウント）と組み合わせて使用してください。
- **`timeout` が短すぎる。** 依存先がまだ回復していないのにプローブが失敗し、サーキットが再び開いてしまいます。実際の回復には数秒から数分かかります。
- **無関係な依存先で同じブレーカーを共有する。** あるサービスでの障害が、別のサービスのサーキットまで開いてしまいます。依存先ごとに 1 つのブレーカーを使用してください。
- **フォールバックがない。** すべてのブレーカーには「サーキットが開いているときに何をするか」という計画が必要です。キャッシュ値を返すのか、デフォルト値を使うのか、ユーザーにエラーを返すのかを明示的に決めてください。
