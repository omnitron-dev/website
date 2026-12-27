---
sidebar_position: 3
id: "ja/titan/resilience/circuit-breaker"
slug: "/ja/docs/titan/resilience/circuit-breaker"
title: "サーキットブレーカー"
description: "障害が発生している依存先の呼び出しを停止し、クールダウンさせた後に段階的に再開します。"
locale: "ja"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# サーキットブレーカー {#circuit-breaker}

`CircuitBreaker` は `@omnitron-dev/titan/utils` が提供するクラスです。
`@CircuitBreaker` デコレーターは存在しません — クラスをインスタンス化し、保護したい処理の周囲で `.execute()` を使用してください。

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
| **Closed**   | 呼び出しはそのまま通過します。失敗はしきい値に向けてカウントされます。                   |
| **Open**     | 呼び出しは即座に失敗します。バックエンドにはアクセスしません。                           |
| **HalfOpen** | プローブ用の呼び出しが 1 回だけ通過します。成功すると Closed、失敗すると Open に遷移します。 |

状態遷移：

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## 基本的な使い方 {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // 5 failures opens the circuit
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open, .execute throws immediately.
}
```

`CircuitBreakerConfig` の完全な型定義は `utils/resilience.ts` にあります。
主な設定項目は以下のとおりです（正規の一覧はソースコードを参照してください）。

- `failureThreshold` — Open に遷移するまでの失敗回数（デフォルト: `5`）。
- `resetTimeout` — `Open` 状態から `HalfOpen` に遷移するまでの待機時間（ミリ秒、デフォルト: `30000`）。
- `successThreshold` — `HalfOpen` 状態から `Closed` に戻るまでに必要なプローブの成功回数（デフォルト: `1`）。
- `volumeThreshold` — 失敗しきい値が有効になるまでの最小呼び出し回数（デフォルト: `10`。単一の異常サンプルで即座にトリップするのを防ぎます）。
- `failureRateThreshold` — 絶対回数ではなく、スライディングウィンドウ内の失敗*率*（0〜100）がこの値を超えたときに Open にします。
- `requestTimeout` — `execute()` 内で適用される呼び出しごとのオプションのタイムアウト（ミリ秒）。

## インスタンスごとの状態管理 {#per-instance-state}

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

`chargeStripe` での失敗は Stripe 側のサーキット*のみ*を Open にし、PayPal は引き続き利用可能なまま維持されます。

## オブザーバビリティ {#observability}

`CircuitBreaker` は `EventEmitter` を継承しています。発行されるイベントは `stateChange`、`success`、`failure`、`rejected`、および `reset` です — 独立した `open` / `close` / `halfOpen` イベントはありません。
`stateChange` を監視し、新しい状態に応じて分岐してください。

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## 状態の読み取り {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

`execute()` を使わずに命令的なゲーティングを行うために、ブレーカーは `isOpen()`、`recordSuccess()`、`recordFailure()` も公開しています。

## リトライとの組み合わせ {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

外側をブレーカー、内側をリトライにします。サーキットが Open のときは、`retry()` が呼ばれる前にブレーカーが拒否するため、リトライは実行されません。

## アンチパターン {#anti-patterns}

- **しきい値が低すぎる。** 最初の失敗で Open になるブレーカーは頻繁にフラッピング（開閉の繰り返し）を起こします。`failureThreshold` は `volumeThreshold`（またはウィンドウ単位のカウント）と組み合わせて使用してください。
- **`timeout` が短すぎる。** 依存先がまだ回復していないのにプローブが失敗し、サーキットが再び Open になってしまいます。実際の回復には数秒から数分かかります。
- **無関係な依存先で同じブレーカーを共有する。** あるサービスの障害によって別のサービスのサーキットまで Open になってしまいます。依存先ごとに 1 つのブレーカーを使用してください。
- **フォールバックがない。** すべてのブレーカーには「サーキットが Open のときにどうするか」の計画が必要です。キャッシュされた値を返すのか、デフォルト値を使うのか、ユーザーにエラーを返すのかを明示的に決めておきましょう。
