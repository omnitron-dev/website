---
sidebar_position: 4
id: "zh-tw/titan/errors/classification"
slug: "/zh-tw/docs/titan/errors/classification"
title: "錯誤分類"
description: "將錯誤分類以用於遙測、重試與告警決策。"
locale: "zh-tw"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# 錯誤分類 {#error-classification}

不同類型的失敗應當有不同的處理方式。404 不是 500，逾時也不是驗證失敗。Titan 在兩個地方提供了分類輔助函式。

## 以 `ErrorCode` 驅動的分類 {#errorcode-driven-classification}

最快速的分類方式是直接使用錯誤碼本身。針對已知的 `ErrorCode`：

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

這些輔助函式僅依據錯誤碼運作，不需要完整的錯誤執行個體（配套匯出項目包含 `toHttpStatus` 與 `ERROR_METADATA`），非常適合用於僅取得錯誤碼的中介軟體與遙測場景。請注意，`isRetryableError(code)` 針對 `408`、`429`、`500`、`502`、`503`、`504`、`507` 及 `511` 皆會回傳 `true` —— 其中包含 `500 INTERNAL_SERVER_ERROR`。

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

從 `ErrorCode` 對應到 `ErrorCategory` 是實作層的職責（`getErrorCategory(code)`）；該列舉則定義了分類詞彙表。

## `isOperationalError(error)` —— 用於重試決策 {#isoperationalerrorerror--for-retry-decisions}

維運錯誤是指由外部系統（網路、磁碟、資料庫、第三方 API）所引起的錯誤 —— 與程式設計錯誤有所區別，這類錯誤通常可以重試。

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

此分類器會比對 `code` / `errno`（並遞迴檢查 `cause`）與兩個已匯出的集合：

- `OPERATIONAL_PG_SQLSTATES` —— 用於連線與伺服器關閉故障的 Postgres `SQLSTATE` 錯誤碼（`08000`–`08007` 連線例外、`57P01`–`57P03` 管理員/當機/無法連線關閉，以及 `53300` 連線數過多）。請注意，`40001`（序列化失敗）與 `57014`（`query_canceled` / 陳述式逾時）**不在**此集合中 —— 若您的重試原則涵蓋這些情況，請明確進行比對。
- `OPERATIONAL_NET_CODES` —— 網路錯誤碼（`ECONNREFUSED`、`ETIMEDOUT`、`EHOSTUNREACH`、`ENETUNREACH` 等）。

若要偵測持續性的維運錯誤風暴，請使用 `createOperationalErrorRecorder({ windowMs?, maxErrors? })`（來自 `@omnitron-dev/titan/utils`），它會回傳一個 `() => boolean` 滑動視窗計數器（預設為每 `60_000` 毫秒 `25` 次錯誤）—— 它用於追蹤錯誤風暴的惡化情形，而非擴充維運錯誤碼集合。

## 綜合應用 {#putting-it-together}

典型的重試 / 遙測模式：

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

若需要開箱即用的韌性機制，請使用 `@omnitron-dev/titan/utils` 中的 `retry()` 與 `CircuitBreaker` —— 詳情請參閱[韌性](../resilience/overview.md)。

## 遙測分區 {#telemetry-partitioning}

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

現在您的儀表板就能將「用戶端錯誤」與「伺服器錯誤」分開顯示 —— 前者通常是用戶端的程式錯誤；後者則通常表示您這端出了問題。

## 告警原則 {#alerting-policy}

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

- **依據 `instanceof Error` 進行重試。** 這會攔截所有錯誤，包含程式設計錯誤（重試仍會再次失敗）以及驗證錯誤（結果不會改變）。請先分類再重試。
- **比對錯誤訊息字串。** 這種做法相當脆弱。一旦訊息變更（例如多國語系或套件升級），分類就會無聲無息地失效。請使用錯誤碼。
- **盲目重試 `500 INTERNAL_ERROR`。** 由於 `isRetryableError(500)` 會回傳 `true`（可重試集合為 `408, 429, 500, 502, 503, 504, 507, 511`），因此在重試非冪等呼叫，或當 500 代表應用程式錯誤而非暫時性基礎設施故障時，請在您的判斷函式中明確排除 `ErrorCode.INTERNAL_ERROR`。

→ 返回[錯誤概覽](./overview.md)。
