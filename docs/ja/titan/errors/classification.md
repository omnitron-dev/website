---
sidebar_position: 4
id: "ja/titan/errors/classification"
slug: "/ja/docs/titan/errors/classification"
title: "エラー分類"
description: "テレメトリ、リトライ、アラートの判断のためにエラーを分類します。"
locale: "ja"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# エラー分類 {#error-classification}

障害の種類が異なれば、適切な対応も異なります。404 は 500 ではなく、タイムアウトは認証失敗ではありません。Titan では、2 つの場所で分類ヘルパーを提供しています。

## `ErrorCode` ベースの分類 {#errorcode-driven-classification}

最も高速な分類は、エラーコードそのものを使用する方法です。既知の `ErrorCode` に対しては次のように使用します。

```typescript
import {
  ErrorCode,
  ErrorCategory,
  getErrorCategory,
  isClientError,
  isServerError,
  isRetryableError,
  getErrorName,
  getDefaultMessage,
} from '@omnitron-dev/titan/errors';

const code = ErrorCode.SERVICE_UNAVAILABLE;

getErrorCategory(code);   // ErrorCategory.SERVER
isClientError(code);      // false  — 5xx
isServerError(code);      // true
isRetryableError(code);   // true   — 503 is retryable
getErrorName(code);       // 'SERVICE_UNAVAILABLE'
getDefaultMessage(code);  // 'The service is temporarily unavailable'
```

これらのヘルパーはコードのみで動作し、エラーインスタンス全体を必要としません（関連するエクスポートには `toHttpStatus` や `ERROR_METADATA` が含まれます）。コードしか利用できないミドルウェアやテレメトリで便利です。なお、`isRetryableError(code)` は `408`、`429`、`500`、`502`、`503`、`504`、`507`、`511`（`500 INTERNAL_SERVER_ERROR` を含む）に対して `true` を返します。

## `ErrorCategory` 列挙型 {#errorcategory-enum}

```typescript
import { ErrorCategory } from '@omnitron-dev/titan/errors';

ErrorCategory.CLIENT       // 4xx
ErrorCategory.SERVER       // 5xx
ErrorCategory.AUTH         // 401, 403, 407
ErrorCategory.VALIDATION   // 422
ErrorCategory.RATE_LIMIT   // 429
ErrorCategory.SUCCESS      // 2xx
ErrorCategory.CUSTOM       // 600+
```

`ErrorCode` から `ErrorCategory` へのマッピングは実装側の責務（`getErrorCategory(code)`）であり、この列挙型は分類の語彙を定義するものです。

## `isOperationalError(error)` — リトライ判断のために {#isoperationalerrorerror--for-retry-decisions}

運用エラー（Operational Error）とは、外部システム（ネットワーク、ディスク、データベース、サードパーティ API）によって引き起こされるエラーであり、プログラミング上のバグとは区別されます。通常、これらはリトライ可能です。

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

この分類器は `code` / `errno`（および再帰的に `cause`）を、エクスポートされている次の 2 つのセットと照合して検査します。

- `OPERATIONAL_PG_SQLSTATES` — 運用エラーのセットに含まれる Postgres の `SQLSTATE` コード（接続失敗、タイムアウト、シリアライゼーションエラーなど）。
- `OPERATIONAL_NET_CODES` — ネットワークエラーコード（`ECONNREFUSED`、`ETIMEDOUT`、`EHOSTUNREACH`、`ENETUNREACH` など）。

継続的な運用エラーの急増（エラーストーム）を検出するには、`@omnitron-dev/titan/utils` の `createOperationalErrorRecorder({ windowMs?, maxErrors? })` を使用します。これは `() => boolean` 型のスライディングウィンドウカウンター（デフォルトは `60_000` ms あたり `25` エラー）を返し、運用エラーコードのセットを拡張するのではなく、ストームのエスカレーションを追跡します。

## まとめと実践例 {#putting-it-together}

典型的なリトライ / テレメトリのパターンは次のとおりです。

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff, isOperationalError } from '@omnitron-dev/titan/utils';
import { TitanError, isRetryableError } from '@omnitron-dev/titan/errors';

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable =
        isOperationalError(e) ||
        (e instanceof TitanError && isRetryableError(e.code));
      if (!retryable) throw e;
      await delay(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

すぐに使えるレジリエンス機能については、`@omnitron-dev/titan/utils` の `retry()` および `CircuitBreaker` を使用してください。[レジリエンス](../resilience/overview.md) を参照してください。

## テレメトリの分離 {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.recordTyped('counter', 'rpc_errors_total', {
    app:      'my-api',
    code:     String(code),
    category: getErrorCategory(code),
  }, 1);
  throw e;
}
```

これにより、ダッシュボード上で「クライアントエラー」と「サーバーエラー」を分けて表示できるようになります。前者は通常クライアント側のバグであり、後者は通常サービス側の異常を示します。

## アラートポリシー {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  const code = error instanceof TitanError ? error.code : ErrorCode.INTERNAL_ERROR;

  if (isServerError(code) || isRetryableError(code)) {
    oncall.page({ error });
  }
  if (code === ErrorCode.UNAUTHORIZED || code === ErrorCode.FORBIDDEN) {
    securityFeed.report(error);
  }
});
```

## アンチパターン {#anti-patterns}

- **`instanceof Error` に基づくリトライ。** プログラミング上のバグ（再度失敗します）やバリデーションエラー（結果は変わりません）を含め、あらゆるエラーを捕捉してしまいます。リトライの前に必ず分類してください。
- **エラーメッセージの文字列マッチング。** 壊れやすい手法です。メッセージが変更されると（i18n やライブラリのアップグレードなど）、分類が静かに壊れてしまいます。エラーコードを使用してください。
- **`500 INTERNAL_ERROR` の無条件リトライ。** `isRetryableError(500)` は `true` を返すため（リトライ対象セットは `408, 429, 500, 502, 503, 504, 507, 511`）、べき等でない呼び出しをリトライする場合や、500 エラーが一時的なインフラ障害ではなくアプリケーションのバグを示している場合は、判定条件で `ErrorCode.INTERNAL_ERROR` を明示的に除外してください。

→ [エラー概要](./overview.md) に戻る。
