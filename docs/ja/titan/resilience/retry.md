---
sidebar_position: 2
id: "ja/titan/resilience/retry"
slug: "/ja/docs/titan/resilience/retry"
title: "リトライ"
description: "retry() 関数、@Retry デコレーター、およびバックオフヘルパーについて説明します。"
locale: "ja"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# リトライ {#retry}

最もシンプルなものから最も柔軟なものまで、3つのリトライ手段を提供します。

## `@Retry` デコレーター（最もシンプル） {#the-retry-decorator-simplest}

メソッドに対する固定遅延リトライです。デフォルトでは試行回数が3回、試行間の遅延が 1000 ms です。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| オプション | デフォルト | 効果 |
| ---------- | ---------- | -------------------------------------- |
| `attempts` | `3`        | 合計の試行回数（初回試行を含む） |
| `delay`    | `1000`     | 試行間の遅延（ms） |

`@Retry` はスローされた**すべての**エラーでリトライを行います。このデコレーターにはエラーの分類機能はありません。特定のエラー（一時的なエラー）でのみリトライする必要がある場合は、後述の `retry()` 関数を使用して処理をご自身でラップしてください。

## `retry()` 関数（柔軟） {#the-retry-function-flexible}

`@omnitron-dev/titan/utils` から提供されています:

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

- `maxRetries` — 最大リトライ回数（初回試行を除く）。デフォルトは `3` です。
- `initialDelay` / `maxDelay` — 遅延の下限と上限（ms）。デフォルトは `100` / `30_000` です。
- `backoffMultiplier` — 指数バックオフの乗数。デフォルトは `2` です。
- `jitterFactor` — 遅延に適用される `0..1` のランダムな揺らぎ。デフォルトは `0.1` です。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`。デフォルトは `.Exponential` です。
- `shouldRetry(error, attempt)` — リトライ可否を判定する述語関数。デフォルトではすべてをリトライします。
- `onRetry(error, attempt, delay)` — 各リトライ試行時に呼び出されるコールバックです。

## `computeBackoff` ヘルパー {#the-computebackoff-helper}

`retry()` が適さないカスタムのリトライループ向けです。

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

`IBackoffOptions` はジッター付き指数バックオフを扱います。これは `retry()` が内部で使用している計算と同じものです。

## リトライ戦略レジストリ {#retry-strategies-registry}

`utils/retry.ts` では、より豊富な名前付き戦略群が公開されています。

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` は名前付き遅延関数（exponential、linear、fixed、fibonacci、custom）のレジストリです。設定から戦略を名前で指定して組み込みたい場合に使用します。

## リトライすべきでないケース {#when-not-to-retry}

- **バリデーション失敗。** リトライしても再び失敗します。
- **認証・認可エラー（401、403）。** リトライしても結果は変わりません。
- **べき等性のない操作。** リソースを作成する POST リクエストは、べき等性キー（idempotency key）がない限りリトライすべきではありません。

デフォルトでは、`retry()` は `shouldRetry = () => true` を設定しているため、述語関数を渡さない限りスローされた**すべての**エラーでリトライを行います。バリデーションエラーや認証エラーで即座に停止するには、必ず `shouldRetry: isOperationalError`（`@omnitron-dev/titan/utils` からインポート）を渡してください。また、べき等性に敏感な書き込み処理は、バックエンドが解釈できるべき等性キーでラップしてください。

## サーキットブレーカーとの組み合わせ {#compose-with-a-circuit-breaker}

サーキットブレーカーなしのリトライは、障害が発生しているバックエンドに過剰な負荷をかける可能性があります。

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

サーキットが開いている（open）状態では、リトライは即座に失敗（fail fast）し、バックエンドを呼び出さないため、指数的なリクエストの積み上がりは発生しません。

## アンチパターン {#anti-patterns}

- **無制限のリトライ。** 必ず `maxRetries` で上限を設定してください。
- **すべてのエラーでのリトライ。** 必ず `shouldRetry` 述語関数を指定してください（組み込みのデフォルトはすべてのエラーをリトライするため、`isOperationalError` の使用を推奨します）。
- **バックオフなし。** 即時リトライはサンダリングハード（thundering herd）を引き起こします。名前付き戦略のいずれかを使用してください。
- **ジッターなし。** 多くのクライアントからの同期したリトライはバースト負荷を生み出します。`jitterFactor` にゼロ以外の値（例: `0.3`）を設定するか、`BackoffStrategy.ExponentialWithJitter` を使用してください。
