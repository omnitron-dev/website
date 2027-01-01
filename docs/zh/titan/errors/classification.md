---
sidebar_position: 4
id: "zh/titan/errors/classification"
slug: "/zh/docs/titan/errors/classification"
title: "错误分类"
description: "对错误进行分类，以支持遥测、重试和告警决策。"
locale: "zh"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# 错误分类 {#error-classification}

不同类型的故障应有不同的响应。404 不同于 500，超时也不同于认证失败。Titan 在两个位置提供了分类辅助函数。

## 基于 `ErrorCode` 的分类 {#errorcode-driven-classification}

最快的分类方式是直接使用错误码本身。对于已知的 `ErrorCode`：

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

这些辅助函数仅基于错误码工作，无需完整的错误实例（配套导出还包括 `toHttpStatus` 和 `ERROR_METADATA`），非常适合在仅能获取错误码的中间件和遥测逻辑中使用。请注意，`isRetryableError(code)` 对 `408`、`429`、`500`、`502`、`503`、`504`、`507` 和 `511` 均返回 `true` —— 其中包括 `500 INTERNAL_SERVER_ERROR`。

## `ErrorCategory` 枚举 {#errorcategory-enum}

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

从 `ErrorCode` 到 `ErrorCategory` 的映射由实现层负责（`getErrorCategory(code)`）；该枚举提供了分类词汇表。

## `isOperationalError(error)` —— 用于重试决策 {#isoperationalerrorerror--for-retry-decisions}

运维错误是由外部系统（网络、磁盘、数据库、第三方 API）引起的错误，区别于编程缺陷，通常是可以重试的。

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

该分类器会依据两个导出的集合检查 `code` / `errno`（并递归检查 `cause`）：

- `OPERATIONAL_PG_SQLSTATES` —— 用于连接和服务器关闭故障的 Postgres `SQLSTATE` 错误码（`08000`–`08007` 连接异常、`57P01`–`57P03` 管理/崩溃/无法连接关闭，以及 `53300` 连接数过多）。请注意，`40001`（序列化失败）和 `57014`（`query_canceled` / 语句超时）**不**在此集合中 —— 如果你的重试策略涵盖这些情况，请显式匹配它们。
- `OPERATIONAL_NET_CODES` —— 网络错误码（`ECONNREFUSED`、`ETIMEDOUT`、`EHOSTUNREACH`、`ENETUNREACH` 等）。

要检测持续性的运维错误风暴，请使用 `createOperationalErrorRecorder({ windowMs?, maxErrors? })`（来自 `@omnitron-dev/titan/utils`），它会返回一个 `() => boolean` 滑动窗口计数器（默认为每 `60_000` 毫秒 `25` 个错误）—— 它用于跟踪风暴升级，而非扩展运维错误码集合。

## 综合示例 {#putting-it-together}

一个典型的重试 / 遥测模式：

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

如需开箱即用的弹性能力，请使用 `@omnitron-dev/titan/utils` 中的 `retry()` 和 `CircuitBreaker` —— 参见[弹性能力](../resilience/overview.md)。

## 遥测分区 {#telemetry-partitioning}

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

现在，你的监控面板就可以将“客户端错误”与“服务端错误”分开展示 —— 前者通常是调用方的缺陷，而后者往往意味着服务端存在问题。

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

- **基于 `instanceof Error` 进行重试。** 这会捕获所有错误，包括编程缺陷（重试仍会失败）和校验错误（重试不会改变结果）。在重试前务必先进行分类。
- **对错误消息进行字符串匹配。** 这种方式非常脆弱。一旦消息内容发生变化（如国际化、库版本升级），分类就会静默失效。请使用错误码。
- **盲目重试 `500 INTERNAL_ERROR`。** 由于 `isRetryableError(500)` 返回 `true`（可重试集合为 `408, 429, 500, 502, 503, 504, 507, 511`），当重试非幂等调用，或当 500 错误表示应用缺陷而非瞬时基础设施故障时，请在断言条件中显式排除 `ErrorCode.INTERNAL_ERROR`。

→ 返回[错误概览](./overview.md)。
