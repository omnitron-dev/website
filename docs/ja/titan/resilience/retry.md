---
sidebar_position: 2
id: "ja/titan/resilience/retry"
slug: "/ja/docs/titan/resilience/retry"
title: "リトライ"
description: "`retry()` 関数、`@Retry` デコレーター、およびバックオフヘルパー。"
locale: "ja"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# リトライ {#retry}

最もシンプルなものから最も柔軟なものまで、3 種類のリトライ機能が用意されています。

## `@Retry` デコレーター（最もシンプル） {#the-retry-decorator-simplest}

メソッドに対する固定遅延リトライです。デフォルトでは 3 回試行し、各試行の間は 1000 ms 待機します。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| オプション | デフォルト | 効果                           |
| ---------- | ---------- | ------------------------------ |
| `attempts` | `3`        | 総試行回数（初回試行を含む）   |
| `delay`    | `1000`     | 試行間の待機時間（ms）         |

`@Retry` は、スローされた**あらゆる**エラーに対して固定遅延でリトライします。デコレーターベースの指数バックオフとエラーフィルタリングを使用する場合は、同じ `@omnitron-dev/titan/decorators` サブパスから提供される `@Retryable` を使用してください。

```typescript
import { Retryable } from '@omnitron-dev/titan/decorators';
import { isOperationalError } from '@omnitron-dev/titan/utils';

@Retryable({
  attempts: 4,
  delay:    100,
  maxDelay: 5_000,
  backoff:  2,
  retryOn:  (err) => isOperationalError(err),
})
async fetchUpstream() {
  return await fetch(this.url);
}
```

呼び出しごとの制御、サーキットブレーカーとの組み合わせ、またはリトライコールバックが必要な場合は、後述する `retry()` 関数で処理をラップしてください。

## `retry()` 関数（柔軟） {#the-retry-function-flexible}

`@omnitron-dev/titan/utils` から提供されます。

```typescript
import { retry, BackoffStrategy } from '@omnitron-dev/titan/utils';
import { isOperationalError } from '@omnitron-dev/titan/utils';

await retry(
  () => fetch(url),
  {
    maxRetries:       3,
    initialDelay:     100,
    maxDelay:         5_000,
    backoffMultiplier: 2,
    jitterFactor:     0.1,
    backoffStrategy:  BackoffStrategy.Exponential,
    shouldRetry:      (error) => isOperationalError(error),
    onRetry:          (error, attempt, delay) => log.warn({ attempt, delay }, 'retry'),
  },
);
```

`RetryOptions` の実際の型定義は `utils/resilience.ts` にあります。主な設定項目は次のとおりです（正確なフィールド名に注意してください）。

- `maxRetries` — 最大リトライ回数（初回試行を除く）。デフォルトは `3` です。
- `initialDelay` / `maxDelay` — 待機時間の下限と上限（ms）。デフォルトは `100` / `30_000` です。
- `backoffMultiplier` — 指数バックオフの乗数。デフォルトは `2` です。
- `jitterFactor` — 遅延時間に適用する `0..1` のランダムな揺らぎ。デフォルトは `0.1` です（そのため、`jitterFactor: 0` を指定しない限り、`BackoffStrategy.Exponential` でもすでに ±10% のジッターが適用されます）。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`。デフォルトは `.Exponential` です。
- `shouldRetry(error, attempt)` — エラーを分類する述語関数。デフォルトではすべてのエラーをリトライします。
- `onRetry(error, attempt, delay)` — 各試行時に呼び出されるコールバック。

## `computeBackoff` ヘルパー {#the-computebackoff-helper}

`retry()` が適さないカスタムリトライループ向けです。

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    const delayMs = computeBackoff({
      attempt,            // 0-indexed (0 on first retry, 1 on second, …)
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction (optional `jitterMode`: 'additive' | 'centered')
    });
    if (++attempt >= 3) throw e;
    await delay(delayMs);
  }
}
```

`IBackoffOptions` は `jitterMode`（`'additive' | 'centered'`）、`minMs`、および `random`（決定論的なテスト用）も受け付けます。

`computeBackoff` には、`@omnitron-dev/titan-pm` と共有される統一された 2 つ目のオーバーロードも用意されています: `computeBackoff(attempt: number, config?: BackoffConfig): number`（1 始まりの `attempt` を受け取り、整数のミリ秒を返します。`BackoffConfig` は `type: 'fixed' | 'linear' | 'exponential'`［デフォルト `'exponential'`］、`initial`［デフォルト `300` ms］、`max`［デフォルト `30_000` ms］、`factor`［指数バックオフのデフォルト `2`、線形バックオフのデフォルト `1`］、および対称的な `jitter`［デフォルト `0`］を受け付けます）。

## リトライ戦略レジストリ {#retry-strategies-registry}

`utils/retry.ts` は、名前付き戦略ファクトリー群を公開しています。

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';

const nextDelay = createRetryDelayFn(RetryStrategies.aggressive());
```

`RetryStrategies` は `RetryStrategyConfig` オブジェクトを返す名前付きファクトリーメソッド（`aggressive`、`conservative`、`immediate`、`linear`、`fibonacci`、`none`、`exponential`）を提供しています。返された設定を `createRetryDelayFn()` または `calculateStrategyDelay()` に渡して使用します。

## リトライすべきでないケース {#when-not-to-retry}

- **バリデーション失敗。** リトライしても同じように失敗します。
- **認証エラー（401、403）。** リトライしても結果は変わりません。
- **べき等ではない操作。** リソースを作成する POST リクエストは、べき等キーがない限りリトライすべきではありません。

デフォルトでは、`retry()` は `shouldRetry = () => true` を設定するため、述語関数を渡さない限りスローされた**すべての**エラーをリトライします。バリデーションエラーや認証エラーで即座に停止するには、必ず `shouldRetry: isOperationalError`（`@omnitron-dev/titan/utils` から提供）を渡し、べき等性に配慮が必要な書き込み処理は、バックエンドが尊重するべき等キーで保護してください。

## サーキットブレーカーとの組み合わせ {#compose-with-a-circuit-breaker}

サーキットブレーカーのないリトライは、障害が発生しているバックエンドに過剰な負荷をかけるおそれがあります。

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

サーキットが開いているときは、リトライは即座に失敗（フェイルファスト）します。バックエンドが呼び出されることはないため、指数的な負荷の集中は発生しません。

## アンチパターン {#anti-patterns}

- **無制限のリトライ。** 必ず `maxRetries` で上限を設けてください。
- **すべてのエラーでのリトライ。** 必ず `shouldRetry` 述語関数を指定してください（組み込みのデフォルトはすべてのエラーをリトライするため、`isOperationalError` の使用が推奨されます）。
- **バックオフなし。** 即時リトライはサンダリングハード現象を引き起こします。名前付き戦略のいずれかを使用してください。
- **ジッターなし。** 多くのクライアントからの同期したリトライはバースト負荷を生み出します。ゼロ以外の `jitterFactor`（例: `0.3`）を設定するか、`BackoffStrategy.ExponentialWithJitter` を使用してください。
