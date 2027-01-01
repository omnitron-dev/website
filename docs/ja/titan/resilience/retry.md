---
sidebar_position: 2
id: "ja/titan/resilience/retry"
slug: "/ja/docs/titan/resilience/retry"
title: "リトライ"
description: "`retry()` 関数、`@Retry` デコレーター、およびバックオフヘルパーについて説明します。"
locale: "ja"
canonicalId: "titan/resilience/retry"
canonicalSha256: "54a398a445cda470"
---

# リトライ {#retry}

最もシンプルなものから柔軟性の高いものまで、3つのリトライ手段を提供します。

## `@Retry` デコレーター（最もシンプル） {#the-retry-decorator-simplest}

メソッドに対する固定遅延リトライです。デフォルトでは試行回数 3 回、試行間隔は 1000 ms です。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| オプション | デフォルト | 効果                         |
| ---------- | ---------- | ---------------------------- |
| `attempts` | `3`        | 総試行回数（初回試行を含む） |
| `delay`    | `1000`     | 試行間隔（ms）               |

`@Retry` は、送出された**あらゆる**エラーに対して固定遅延でリトライします。デコレーターベースの指数バックオフおよびエラーフィルタリングには、同じ `@omnitron-dev/titan/decorators` サブパスから `@Retryable` を使用してください。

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

呼び出しごとの制御、サーキットブレーカーとの組み合わせ、またはリトライコールバックが必要な場合は、後述の `retry()` 関数で処理をラップしてください。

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
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

`RetryOptions` の実際の定義は `utils/resilience.ts` にあります。主な設定項目（正確なフィールド名に注意してください）は以下のとおりです。

- `maxRetries` — 最大リトライ回数（初回試行に加算されます）。デフォルトは `3` です。
- `initialDelay` / `maxDelay` — 遅延の下限・上限（ms）。デフォルトは `100` / `30_000` です。
- `backoffMultiplier` — 指数バックオフの乗数。デフォルトは `2` です。
- `jitterFactor` — 遅延に適用されるランダムなばらつき（`0..1`）。デフォルトは `0.1` です（そのため、`jitterFactor: 0` を設定しない限り `BackoffStrategy.Exponential` でもすでに ±10% のジッターが適用されます）。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`。デフォルトは `.Exponential` です。
- `shouldRetry(error, attempt)` — リトライ可否を判定する述語関数。デフォルトではすべてのエラーでリトライします。
- `onRetry(error, attempt, delay)` — 試行ごとのコールバック。

## `computeBackoff` ヘルパー {#the-computebackoff-helper}

`retry()` が適さないカスタムのリトライループ向けです。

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

`IBackoffOptions` では、`jitterMode`（`'additive' | 'centered'`）、`minMs`、および `random`（決定的なテスト用）も指定できます。

`computeBackoff` には、`@omnitron-dev/titan-pm` と共有される統一された第 2 オーバーロード `computeBackoff(attempt: number, config?: BackoffConfig): number` も用意されています（`attempt` は 1 始まりで、整数ミリ秒を返します。`BackoffConfig` は `type: 'fixed' | 'linear' | 'exponential'`［デフォルト `'exponential'`］、`initial`［デフォルト `300` ms］、`max`［デフォルト `30_000` ms］、`factor`［exponential の場合はデフォルト `2`、linear の場合は `1`］、および対称ジッター `jitter`［デフォルト `0`］を受け取ります）。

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

`RetryStrategies` は、`RetryStrategyConfig` オブジェクトを返す名前付きファクトリーメソッド（`aggressive`、`conservative`、`immediate`、`linear`、`fibonacci`、`none`、`exponential`）を提供します。返された設定を `createRetryDelayFn()` または `calculateStrategyDelay()` に渡して使用してください。

## リトライすべきでない場合 {#when-not-to-retry}

- **バリデーションエラー。** リトライしても再び失敗します。
- **認証・認可エラー（401、403）。** リトライしても結果は変わりません。
- **べき等性のない操作。** リソースを作成する POST リクエストは、べき等性キーがない限りリトライすべきではありません。

デフォルトでは、`retry()` は `shouldRetry = () => true` を設定するため、述語を渡さない限り送出された**すべての**エラーをリトライします。バリデーションエラーや認証エラーで即座に停止するために、常に `shouldRetry: isOperationalError`（`@omnitron-dev/titan/utils` から提供）を指定し、べき等性に配慮が必要な書き込み処理はバックエンドが認識するべき等性キーでラップしてください。

## サーキットブレーカーとの組み合わせ {#compose-with-a-circuit-breaker}

サーキットブレーカーのないリトライは、障害が発生しているバックエンドに過剰な負荷をかける可能性があります。

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

サーキットが開いているときはリトライが即座に失敗（フェイルファスト）し、バックエンドを呼び出さないため、指数関数的なリクエストの積み上がりを防げます。

## アンチパターン {#anti-patterns}

- **無制限のリトライ。** 常に `maxRetries` で上限を設けてください。
- **あらゆるエラーでのリトライ。** 組み込みのデフォルトではすべてのエラーをリトライするため、常に `shouldRetry` 述語を指定してください（`isOperationalError` の使用を推奨します）。
- **バックオフなし。** 即時リトライはサンダリングハードを引き起こします。名前付き戦略のいずれかを使用してください。
- **ジッターなし。** 多くのクライアントからの同期したリトライはバースト負荷を生みます。0 以外の `jitterFactor`（例: `0.3`）を設定するか、`BackoffStrategy.ExponentialWithJitter` を使用してください。
