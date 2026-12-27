---
sidebar_position: 2
id: "ja/titan/resilience/retry"
slug: "/ja/docs/titan/resilience/retry"
title: "リトライ"
description: "retry() 関数、@Retry デコレーター、およびバックオフヘルパー。"
locale: "ja"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# リトライ {#retry}

最もシンプルなものから最も柔軟なものまで、3 つのリトライ手段があります。

## `@Retry` デコレーター（最もシンプル） {#the-retry-decorator-simplest}

メソッドに対する固定遅延リトライです。デフォルトでは試行回数 3 回、試行間の待機時間 1000 ミリ秒です。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| オプション | デフォルト | 効果                                   |
| ---------- | ---------- | -------------------------------------- |
| `attempts` | `3`        | 総試行回数（初回の試行を含む）         |
| `delay`    | `1000`     | 試行間の待機時間（ミリ秒）             |

`@Retry` はスローされた**あらゆる**エラーでリトライを行います — デコレーターには分類器がありません。特定のエラー（一時的なエラー）でのみリトライしたい場合は、後述する `retry()` 関数で処理をラップしてください。

## `retry()` 関数（柔軟な設定が可能） {#the-retry-function-flexible}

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

`RetryOptions` の実際の型定義は `utils/resilience.ts` にあります。主な設定項目は以下のとおりです（正確なフィールド名に注意してください）。

- `maxRetries` — 最大リトライ回数（初回の試行に加えた回数）。デフォルトは `3`。
- `initialDelay` / `maxDelay` — 待機時間の下限・上限（ミリ秒）。デフォルトは `100` / `30_000`。
- `backoffMultiplier` — 指数バックオフの乗数。デフォルトは `2`。
- `jitterFactor` — 待機時間に適用する `0..1` のランダムなばらつき。デフォルトは `0.1`。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`。デフォルトは `.Exponential`。
- `shouldRetry(error, attempt)` — リトライ可否を判定する述語関数。デフォルトではすべてのエラーをリトライします。
- `onRetry(error, attempt, delay)` — 試行ごとに呼び出されるコールバック。

## `computeBackoff` ヘルパー {#the-computebackoff-helper}

`retry()` が適さない独自のリトライループを実装する場合に使用します。

```typescript
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    if (++attempt >= 3) throw e;
    const delayMs = computeBackoff({
      attempt,            // 0-indexed
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction, additive by default
    });
    await sleep(delayMs);
  }
}
```

`IBackoffOptions` はジッター付きの指数バックオフを扱います — これは `retry()` が内部で使用している計算と同じものです。

## リトライ戦略レジストリ {#retry-strategies-registry}

`utils/retry.ts` は、より豊富な名前付き戦略のファミリーを公開しています。

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` は名前付き遅延関数（exponential、linear、fixed、fibonacci、custom）のレジストリです。設定から名前を指定して戦略を差し替えたい場合に使用してください。

## リトライすべきでない場合 {#when-not-to-retry}

- **バリデーションエラー。** リトライしても再び失敗します。
- **認証・認可エラー（401、403）。** リトライしても結果は変わりません。
- **べき等性のない操作。** リソースを作成する POST リクエストなどは、べき等性キーがない限りリトライすべきではありません。

デフォルトの `shouldRetry: (e) => isOperationalError(e)` は最初の 2 つを適切に処理します。3 つ目は呼び出し側の責任です — べき等性に敏感な呼び出しは、バックエンドが解釈するべき等性キーでラップしてください。

## サーキットブレーカーとの組み合わせ {#compose-with-a-circuit-breaker}

サーキットブレーカーのないリトライは、障害が発生しているバックエンドに過剰な負荷をかけてしまいます。

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

サーキットが Open のときはリトライが即座に失敗するため、バックエンドを呼び出すことはなく、指数関数的なリクエストの積み上がりも起きません。

## アンチパターン {#anti-patterns}

- **無制限のリトライ。** 必ず `maxRetries` で上限を設定してください。
- **すべてのエラーでリトライする。** `shouldRetry` 述語を使用してください（`isOperationalError` が安全なデフォルトです）。
- **バックオフなし。** 即時のリトライはサンダリングハード（同時多発的な負荷集中）を引き起こします。名前付き戦略のいずれかを使用してください。
- **ジッターなし。** 多数のクライアントからの同期したリトライはバースト負荷を生みます。0 以外の `jitterFactor`（例: `0.3`）を設定するか、`BackoffStrategy.ExponentialWithJitter` を使用してください。
