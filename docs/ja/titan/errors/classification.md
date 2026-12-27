---
sidebar_position: 4
id: "ja/titan/errors/classification"
slug: "/ja/docs/titan/errors/classification"
title: "エラー分類"
description: "テレメトリ、リトライ、アラート通知の判断のためにエラーを分類します。"
locale: "ja"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# エラー分類 {#error-classification}

障害の種類が異なれば、それに応じた適切な対処も異なります。404 は 500 ではありませんし、タイムアウトは認証エラーではありません。Titan は2つの箇所で分類用ヘルパーを提供しています。

## `ErrorCode` に基づく分類 {#errorcode-driven-classification}

最も高速な分類方法は、エラーコードそのものを使うことです。既知の `ErrorCode` に対して次のように使用します。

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

これらのヘルパーはコード単体で動作するため、完全なエラーインスタンスは必要ありません。コードしか手元にないミドルウェアやテレメトリで便利です。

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

## `isOperationalError(error)` — リトライ判断のために {#isoperationalerrorerror--for-retry-decisions}

運用エラー（Operational error）とは、プログラミングのバグではなく外部システム（ネットワーク、ディスク、データベース、サードパーティ API）に起因するエラーです。通常、これらはリトライ可能です。

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

この分類器は次のものを認識します。

- 運用セットに含まれる Postgres の `SQLSTATE` コード（接続障害、タイムアウト、シリアライゼーションエラーなど）。
- ネットワークエラーコード（`ECONNREFUSED`、`ETIMEDOUT`、`EHOSTUNREACH`、`ENETUNREACH` など）。
- リトライヒントを持つ特定のフレームワークエラー。

`createOperationalErrorRecorder` を使って運用エラーセットを拡張できます。詳細は `utils/error-classification.ts` のソースを参照してください。

## 組み合わせた使い方 {#putting-it-together}

典型的なリトライ／テレメトリのパターンは次のとおりです。

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';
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
      await sleep(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

あらかじめ用意されたレジリエンス機能を使う場合は、`@omnitron-dev/titan/utils/resilience.ts` の `retry()` および `CircuitBreaker` を使用してください。詳しくは [レジリエンス](../resilience/overview.md) を参照してください。

## テレメトリの分割 {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.counter('rpc.errors', {
    code:    String(code),
    category: getErrorCategory(code),
  }).inc();
  throw e;
}
```

これにより、ダッシュボード上で「クライアントエラー」と「サーバーエラー」を分けて表示できるようになります。前者は通常クライアント側のバグであり、後者は通常こちら側の問題を示しています。

## アラートポリシー {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, ({ error }) => {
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

- **`instanceof Error` に基づいてリトライすること。** これでは（再実行しても失敗する）プログラミングのバグや（結果が変わらない）バリデーションエラーまで含めてすべて捕捉してしまいます。リトライする前に必ず分類を行ってください。
- **エラーメッセージの文字列一致で判定すること。** 脆弱な方法です。メッセージが変更されると（i18n やライブラリのアップグレードなど）、分類が静かに壊れてしまいます。コードを使用してください。
- **すべての 5xx を一時的障害として扱うこと。** 500 は通常、一時的な障害ではなくバグです。どのコードがリトライに値するかを明確に指定してください（`isRetryableError(code)` が安全なデフォルトです）。

→ [エラーの概要](./overview.md) に戻る。
