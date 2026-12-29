---
sidebar_position: 2
id: "ja/titan/resilience/retry"
slug: "/ja/docs/titan/resilience/retry"
title: "リトライ"
description: "retry() 関数、@Retry デコレーター、およびバックオフヘルパーについて説明します。"
locale: "ja"
canonicalId: "titan/resilience/retry"
canonicalSha256: "38da7ddb533280e0"
---

# リトライ {#retry}

最もシンプルなものから最も柔軟なものまで、3 つのリトライ手法を紹介します。

## `@Retry` デコレーター（最もシンプル） {#the-retry-decorator-simplest}

メソッドに対する固定遅延リトライです。デフォルトでは 3 回試行し、各試行の間に 1000 ms 待機します。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| オプション | デフォルト | 効果 |
| ---------- | ---------- | ---- |
| `attempts` | `3`        | 総試行回数（初回の試行を含む） |
| `delay`    | `1000`     | 試行間の待機時間（ms） |

`@Retry` は、スローされた**あらゆる**エラーに対して固定遅延でリトライします。デコレーターベースの指数バックオフやエラーフィルタリングを使用する場合は、同じ `@omnitron-dev/titan/decorators` サブパスから `@Retryable` を使用してください。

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

呼び出しごとの制御、サーキットブレーカーとの組み合わせ、またはリトライコールバックが必要な場合は、以下で説明する `retry()` 関数で処理をラップしてください。

## `retry()` 関数（柔軟） {#the-retry-function-flexible}

`@omnitron-dev/titan/utils` からインポートします。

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

`RetryOptions` の実際の型定義は `utils/resilience.ts` にあります。よく使われる設定項目は次のとおりです（正確なフィールド名にご注意ください）。

- `maxRetries` — 最大リトライ回数（初回の試行に加えて実行される回数）。デフォルトは `3` です。
- `initialDelay` / `maxDelay` — 遅延時間の下限と上限（ms）。デフォルトはそれぞれ `100` / `30_000` です。
- `backoffMultiplier` — 指数バックオフの乗数。デフォルトは `2` です。
- `jitterFactor` — 遅延時間に適用される `0..1` のランダムな揺らぎ。デフォルトは `0.1` です（そのため、`jitterFactor: 0` を設定しない限り、`BackoffStrategy.Exponential` にはすでに ±10% のジッターが適用されます）。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`。デフォルトは `.Exponential` です。
- `shouldRetry(error, attempt)` — エラー分類用の述語関数。デフォルトではすべてのエラーをリトライします。
- `onRetry(error, attempt, delay)` — 試行ごとに呼び出されるコールバックです。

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

`IBackoffOptions` では、`jitterMode`（`'additive' | 'centered'`）、`minMs`、および（決定論的なテスト用の）`random` も指定できます。

## リトライ戦略レジストリ {#retry-strategies-registry}

`utils/retry.ts` は、一連の名前付き戦略ファクトリを公開しています。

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

`RetryStrategies` は、`RetryStrategyConfig` オブジェクトを返す名前付きファクトリメソッド（`aggressive`、`conservative`、`immediate`、`linear`、`fibonacci`、`none`、`exponential`）を提供します。返された設定を `createRetryDelayFn()` または `calculateStrategyDelay()` に渡して使用します。

## リトライすべきでない場合 {#when-not-to-retry}

- **バリデーションエラー。** リトライしても再び失敗します。
- **認証・認可エラー（401、403）。** リトライしても結果は変わりません。
- **べき等性のない操作。** リソースを作成する POST リクエストは、べき等性キーがない限りリトライすべきではありません。

デフォルトでは、`retry()` は `shouldRetry = () => true` を設定しているため、述語関数を渡さない限りスローされた**すべて**のエラーをリトライします。バリデーションエラーや認証エラーで即座に停止するために、常に `shouldRetry: isOperationalError`（`@omnitron-dev/titan/utils` からインポート）を渡してください。また、べき等性に配慮が必要な書き込み処理は、バックエンドが尊重するべき等性キーでラップしてください。

## サーキットブレーカーとの組み合わせ {#compose-with-a-circuit-breaker}

サーキットブレーカーを伴わないリトライは、障害が発生しているバックエンドに過剰な負荷をかける可能性があります。

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

サーキットが開いているときはリトライが即座に失敗（フェイルファスト）し、バックエンドが呼び出されないため、指数関数的なリクエストの滞留を防げます。

## アンチパターン {#anti-patterns}

- **無制限のリトライ。** 必ず `maxRetries` で上限を設定してください。
- **すべてのエラーでのリトライ。** 必ず `shouldRetry` 述語関数を指定してください（組み込みのデフォルトはすべてのエラーをリトライするため、`isOperationalError` の使用を推奨します）。
- **バックオフなし。** 即時リトライはサンダリングハード現象を引き起こします。名前付き戦略のいずれかを使用してください。
- **ジッターなし。** 多くのクライアントからの同期したリトライはバースト負荷を生みます。0 以外の `jitterFactor`（例: `0.3`）を設定するか、`BackoffStrategy.ExponentialWithJitter` を使用してください。
