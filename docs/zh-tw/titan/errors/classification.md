---
sidebar_position: 4
id: "zh-tw/titan/errors/classification"
slug: "/zh-tw/docs/titan/errors/classification"
title: "錯誤分類"
description: "為遙測、重試與告警決策進行錯誤分類。"
locale: "zh-tw"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# 錯誤分類 {#error-classification}

不同種類的失敗需要不同的處理方式。404 不是 500，逾時也不是驗證失敗。Titan 在兩個地方提供了分類輔助工具。

## 由 `ErrorCode` 驅動的分類 {#errorcode-driven-classification}

最快的分類方式是直接使用錯誤代碼本身。針對已知的 `ErrorCode`：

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

這些輔助函式僅依據錯誤代碼運作——不需要完整的錯誤實例（隨附匯出的項目包含 `toHttpStatus` 與 `ERROR_METADATA`）。這在您只有錯誤代碼的中介軟體與遙測中非常實用。請注意，`isRetryableError(code)` 對 `408`、`429`、`500`、`502`、`503`、`504`、`507` 與 `511` 皆會回傳 `true`——包含 `500 INTERNAL_SERVER_ERROR`。

## `ErrorCategory` 列舉 {#errorcategory-enum}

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

從 `ErrorCode` 對應到 `ErrorCategory` 是實作端的責任（`getErrorCategory(code)`）；該列舉則是定義分類詞彙。

## `isOperationalError(error)` — 用於重試決策 {#isoperationalerrorerror--for-retry-decisions}

營運錯誤（Operational errors）是指由外部系統（網路、磁碟、資料庫、第三方 API）引起的錯誤——有別於程式設計錯誤（bugs）。這類錯誤通常是可以重試的。

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

此分類器會比對 `code` / `errno`（並遞迴檢查 `cause`）與兩個匯出的集合：

- `OPERATIONAL_PG_SQLSTATES` — 屬於營運錯誤集合的 Postgres `SQLSTATE` 代碼（連線失敗、逾時、序列化錯誤等）。
- `OPERATIONAL_NET_CODES` — 網路錯誤代碼（`ECONNREFUSED`、`ETIMEDOUT`、`EHOSTUNREACH`、`ENETUNREACH`……）。

若要偵測持續性的營運錯誤風暴，請使用 `createOperationalErrorRecorder({ windowMs?, maxErrors? })`（來自 `@omnitron-dev/titan/utils`），它會回傳一個 `() => boolean` 的滑動視窗計數器（預設為每 `60_000` 毫秒 `25` 個錯誤）——它用於追蹤錯誤風暴的升級狀況，而非擴充營運錯誤代碼集合。

## 整合應用 {#putting-it-together}

典型的重試與遙測模式：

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

若需要開箱即用的韌性機制，請使用 `@omnitron-dev/titan/utils` 中的 `retry()` 與 `CircuitBreaker`——請參閱[韌性](../resilience/overview.md)。

## 遙測資料分區 {#telemetry-partitioning}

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

如此一來，您的儀表板就能將「用戶端錯誤」與「伺服器錯誤」分開呈現——前者通常是用戶端的程式錯誤；後者則通常表示您這端出了問題。

## 告警策略 {#alerting-policy}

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

## 反模式 {#anti-patterns}

- **依據 `instanceof Error` 進行重試。** 這會攔截所有錯誤，包含程式設計錯誤（重試仍會再次失敗）與驗證錯誤（重試也不會改變結果）。請先分類再重試。
- **對錯誤訊息進行字串比對。** 這種做法相當脆弱。一旦訊息變更（例如多語系 i18n、函式庫升級），分類就會靜默失效。請改用錯誤代碼。
- **盲目重試 `500 INTERNAL_ERROR`。** 由於 `isRetryableError(500)` 會回傳 `true`（可重試集合包含 `408, 429, 500, 502, 503, 504, 507, 511`），在重試非冪等呼叫，或當 500 代表應用程式錯誤而非暫時性基礎設施故障時，請在您的判斷條件中明確排除 `ErrorCode.INTERNAL_ERROR`。

→ 返回[錯誤概覽](./overview.md)。
