---
sidebar_position: 4
id: "zh-tw/titan/errors/classification"
slug: "/zh-tw/docs/titan/errors/classification"
title: "錯誤分類"
description: "為遙測、重試與告警決策進行錯誤分類。"
locale: "zh-tw"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# 錯誤分類 {#error-classification}

不同種類的失敗值得採取不同的回應方式。404 不是 500；逾時也不是驗證失敗。Titan 在兩個地方提供了分類器輔助函式。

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

這些輔助函式僅根據錯誤碼運作——不需要完整的錯誤實體。這在只有錯誤碼可用的中介軟體與遙測中特別實用。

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

從 `ErrorCode` 對應到 `ErrorCategory` 是實作的責任（`getErrorCategory(code)`）；該列舉則是分類詞彙表。

## `isOperationalError(error)` — 用於重試決策 {#isoperationalerrorerror--for-retry-decisions}

營運錯誤（operational error）是由外部系統（網路、磁碟、資料庫、第三方 API）所引起的錯誤——有別於程式設計上的錯誤（bug）。這類錯誤通常是可以重試的。

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

分類器能辨識：

- 屬於營運錯誤集合中的 Postgres `SQLSTATE` 錯誤碼（連線失敗、逾時、序列化失敗等）。
- 網路錯誤碼（`ECONNREFUSED`、`ETIMEDOUT`、`EHOSTUNREACH`、`ENETUNREACH` 等）。
- 帶有重試提示的特定框架錯誤。

你可以使用 `createOperationalErrorRecorder` 來擴充營運錯誤集合——詳情請參閱 `utils/error-classification.ts` 的原始碼。

## 整合應用 {#putting-it-together}

典型的重試／遙測模式：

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

若需要現成的韌性機制，請使用 `@omnitron-dev/titan/utils/resilience.ts` 中的 `retry()` 與 `CircuitBreaker`——請參閱[韌性機制](../resilience/overview.md)。

## 遙測切分 {#telemetry-partitioning}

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

現在你的儀表板就能將「用戶端錯誤」與「伺服器錯誤」分開顯示——前者通常是用戶端程式的錯誤，後者則通常表示你的系統端出了問題。

## 告警政策 {#alerting-policy}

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

## 反模式 {#anti-patterns}

- **依據 `instanceof Error` 進行重試。** 這會擷取所有錯誤，包括程式設計上的 bug（重試一樣會失敗）與驗證錯誤（結果不會改變）。請先分類再重試。
- **對錯誤訊息進行字串比對。** 這種做法非常脆弱。一旦訊息變更（多語系化、套件升級），分類就會無聲無息地失效。請使用錯誤碼。
- **將所有 5xx 視為暫時性錯誤。** 500 通常代表程式錯誤，而非暫時性失敗。請明確指定哪些錯誤碼值得重試（`isRetryableError(code)` 是安全的預設做法）。

→ 返回 [錯誤概觀](./overview.md)。
