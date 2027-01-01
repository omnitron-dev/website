---
sidebar_position: 4
id: "ja/titan/errors/classification"
slug: "/ja/docs/titan/errors/classification"
title: "エラーの分類"
description: "テレメトリ、リトライ、アラートの判断に向けてエラーを分類します。"
locale: "ja"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# エラーの分類 {#error-classification}

障害の種類が異なれば、適切な対応も異なります。404 は 500 ではありませんし、タイムアウトは認証失敗ではありません。Titan は 2 つの箇所で分類用のヘルパーを提供しています。

## `ErrorCode` ベースの分類 {#errorcode-driven-classification}

最も高速な分類方法は、エラーコードそのものを使用することです。既知の `ErrorCode` に対しては次のように使用します。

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

これらのヘルパーはコードのみで動作するため、完全なエラーインスタンスは必要ありません（関連するエクスポートには `toHttpStatus` や `ERROR_METADATA` も含まれます）。コードしか手元にないミドルウェアやテレメトリで便利です。なお、`isRetryableError(code)` は `408`、`429`、`500`、`502`、`503`、`504`、`507`、および `511`（`500 INTERNAL_SERVER_ERROR` を含む）に対して `true` を返します。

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

`ErrorCode` から `ErrorCategory` へのマッピングは実装側の責務（`getErrorCategory(code)`）であり、この列挙型はその語彙を定義するものです。

## `isOperationalError(error)` — リトライ判断用 {#isoperationalerrorerror--for-retry-decisions}

運用エラー（Operational error）とは、外部システム（ネットワーク、ディスク、データベース、サードパーティ API など）に起因するエラーであり、プログラミング上のバグとは区別されます。通常、これらはリトライ可能です。

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

この分類ヘルパーは、`code` / `errno`（および再帰的に `cause`）を、エクスポートされている次の 2 つのセットと照合して検査します。

- `OPERATIONAL_PG_SQLSTATES` — 接続およびサーバーシャットダウン障害に関する Postgres の `SQLSTATE` コード（接続例外 `08000`〜`08007`、管理者/クラッシュ/接続不可シャットダウン `57P01`〜`57P03`、接続数過多 `53300`）。なお、`40001`（直列化失敗）および `57014`（`query_canceled` / ステートメントタイムアウト）はこのセットに**含まれていない**ため、リトライポリシーの対象とする場合は明示的に一致判定を行ってください。
- `OPERATIONAL_NET_CODES` — ネットワークエラーコード（`ECONNREFUSED`、`ETIMEDOUT`、`EHOSTUNREACH`、`ENETUNREACH` など）。

持続的な運用エラーの急増（ストーム）を検知するには、`createOperationalErrorRecorder({ windowMs?, maxErrors? })`（`@omnitron-dev/titan/utils` からエクスポート）を使用します。これは `() => boolean` 型のスライディングウィンドウカウンターを返します（デフォルトは `60_000` ms あたり `25` エラー）。これは運用エラーコードセットを拡張するものではなく、エラー急増によるエスカレーションを追跡するためのものです。

## 組み合わせの例 {#putting-it-together}

典型的なリトライおよびテレメトリのパターンは次のとおりです。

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

すぐに使えるレジリエンス機能が必要な場合は、`@omnitron-dev/titan/utils` の `retry()` と `CircuitBreaker` をご利用ください。詳しくは[レジリエンス](../resilience/overview.md)を参照してください。

## テレメトリの区分分け {#telemetry-partitioning}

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

これにより、ダッシュボード上で「クライアントエラー」と「サーバーエラー」を分けて表示できるようになります。前者は通常クライアント側のバグであり、後者は通常サーバー側の異常を示します。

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

- **`instanceof Error` のみに基づくリトライ。** プログラミング上のバグ（再度失敗する）やバリデーションエラー（結果が変わらない）を含め、すべてのエラーを捕捉してしまいます。リトライする前に必ず分類を行ってください。
- **エラーメッセージの文字列一致による判定。** 壊れやすい手法です。メッセージが変更された場合（国際化対応やライブラリのアップグレードなど）、分類が気付かないうちに破綻します。エラーコードを使用してください。
- **`500 INTERNAL_ERROR` の無条件なリトライ。** `isRetryableError(500)` は `true` を返すため（リトライ可能なセットは `408, 429, 500, 502, 503, 504, 507, 511` です）、べき等でない呼び出しをリトライする場合や、500 が一時的なインフラ障害ではなくアプリケーションのバグを示している場合は、判定条件で `ErrorCode.INTERNAL_ERROR` を明示的に除外してください。

→ [エラーの概要](./overview.md)に戻る。
