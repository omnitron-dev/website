---
sidebar_position: 3
id: "ja/titan/resilience/circuit-breaker"
slug: "/ja/docs/titan/resilience/circuit-breaker"
title: "サーキットブレーカー"
description: "障害が発生している依存先の呼び出しを停止し、クールダウンさせて段階的に再開します。"
locale: "ja"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "10a197e230f2a300"
---

# サーキットブレーカー {#circuit-breaker}

`CircuitBreaker` は `@omnitron-dev/titan/utils` のクラスです。`@CircuitBreaker` デコレーターは存在しません。クラスをインスタンス化し、保護したい処理の周囲で `.execute()` を使用します。

## 状態 {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| 状態         | 動作                                                                 |
| ------------ | -------------------------------------------------------------------- |
| **Closed**   | 呼び出しがそのまま通過します。失敗はしきい値に向けてカウントされます。 |
| **Open**     | 呼び出しは即座に失敗します。バックエンドへのアクセスは行われません。   |
| **HalfOpen** | プローブ呼び出しが 1 回だけ通過します。成功すると Closed、失敗すると Open に遷移します。 |

状態遷移：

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

`CircuitBreakerConfig` の完全な定義は `utils/resilience.ts` にあります。主な設定項目は次のとおりです（正規の一覧はソースコードを参照してください）：

- `name` — エラーメッセージに含まれる任意の識別子。
- `failureThreshold` — サーキットをオープンするまでの連続失敗回数（デフォルトは `5`。1 回でも成功すると `failureCount` は `0` にリセットされます）。
- `resetTimeout` — `Open` 状態から `HalfOpen` 状態へ遷移するまでの待機時間（ミリ秒、デフォルトは `30000`）。
- `successThreshold` — `HalfOpen` 状態から `Closed` 状態に戻るまでに必要なプローブの成功回数（デフォルトは `1`）。`HalfOpen` 状態では同時に 1 つのプローブのみが実行され、並行する呼び出しは即座に失敗します（`'... is testing recovery'`）。
- `volumeThreshold` — スライディングウィンドウ内の最小合計呼び出し回数（デフォルトは `10`）。失敗回数を評価する前にチェックされるため、未設定の場合は少なくとも 10 回の呼び出しが行われるまで 5 回の失敗があってもサーキットはオープンしません。
- `slidingWindowSize` — ローリング呼び出しウィンドウのサイズ（デフォルトは `100`）。
- `failureRateThreshold` — 絶対回数ではなく、スライディングウィンドウにおける失敗*率*（0〜100）がこの値を超えた場合にオープンします。
- `requestTimeout` — `execute()` 内で適用される任意の呼び出しごとのタイムアウト（ミリ秒）。解決（resolve）または拒否（reject）されると、期限タイマーは即座にクリアされます。

## インスタンスごとの状態 {#per-instance-state}

各 `CircuitBreaker` インスタンスはそれぞれ独自の状態を持ちます。保護したい依存先ごとに 1 つのインスタンスを使用してください：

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

`chargeStripe` で障害が発生した場合、Stripe のサーキット*のみ*がオープンになり、PayPal は引き続き利用可能な状態のままとなります。

## オブザーバビリティ {#observability}

`CircuitBreaker` は `EventEmitter` を継承しています。発行されるイベントは `stateChange`、`success`、`failure`、`rejected`、および `reset` であり、個別の `open` / `close` / `halfOpen` イベントはありません。`stateChange` を監視して、新しい状態に応じて分岐してください：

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

命令的なゲート制御やオペレーターによる手動オーバーライドのために、ブレーカーは `isOpen()`、`recordSuccess()`、`recordFailure()`、`forceOpen()`、`forceClosed()`、および `reset()` も公開しています。

## リトライとの組み合わせ {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

外側をブレーカー、内側をリトライにします。サーキットがオープン状態のときはリトライは実行されません。`retry()` が呼ばれる前にブレーカーが処理を拒否します。

## アンチパターン {#anti-patterns}

- **しきい値が低すぎる。** 最初の失敗でオープンするようなブレーカーは、頻繁に開閉を繰り返してしまいます（フラッピング）。`failureThreshold` は `volumeThreshold`（またはウィンドウ単位のカウント）と組み合わせて使用してください。
- **`resetTimeout` が短すぎる。** 依存先がまだ回復していない状態でプローブが失敗し、サーキットが再びオープンしてしまいます。実際の回復には数秒から数分かかります。
- **無関係な依存先で同じブレーカーを共有する。** あるサービスでの障害によって別のサービスのサーキットまでオープンしてしまいます。依存先ごとに 1 つのブレーカーを使用してください。
- **フォールバックがない。** すべてのブレーカーには「サーキットがオープンしたときにどうするか」という計画が必要です。キャッシュされた値を返すのか、デフォルト値を使うのか、ユーザーにエラーを返すのかを明示的に決めておいてください。
