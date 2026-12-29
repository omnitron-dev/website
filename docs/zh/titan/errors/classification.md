---
sidebar_position: 4
id: "zh/titan/errors/classification"
slug: "/zh/docs/titan/errors/classification"
title: "错误分类"
description: "对错误进行分类，以支持遥测、重试和告警决策。"
locale: "zh"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# 错误分类 {#error-classification}

不同类型的故障需要不同的应对方式。404 不是 500，超时也不是认证失败。Titan 在两处提供了分类器辅助工具。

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

这些辅助函数仅基于错误码运行——无需完整的错误实例（配套导出包括 `toHttpStatus` 和 `ERROR_METADATA`），在仅有错误码的中间件和遥测场景中非常有用。请注意，`isRetryableError(code)` 对 `408`、`429`、`500`、`502`、`503`、`504`、`507` 和 `511` 会返回 `true`——其中包含 `500 INTERNAL_SERVER_ERROR`。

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

从 `ErrorCode` 到 `ErrorCategory` 的映射由具体实现负责（`getErrorCategory(code)`）；该枚举则提供了分类词汇表。

## `isOperationalError(error)` — 用于重试决策 {#isoperationalerrorerror--for-retry-decisions}

运行期错误（Operational error）是指由外部系统（网络、磁盘、数据库、第三方 API）引起的错误，区别于程序 Bug，通常可以进行重试。

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

该分类器会根据以下两个导出的集合来检查 `code` / `errno`（并递归检查 `cause`）：

- `OPERATIONAL_PG_SQLSTATES` — 运行期集合中的 Postgres `SQLSTATE` 错误码（连接失败、超时、序列化等）。
- `OPERATIONAL_NET_CODES` — 网络错误码（`ECONNREFUSED`、`ETIMEDOUT`、`EHOSTUNREACH`、`ENETUNREACH` 等）。

要检测持续的运行期错误风暴，请使用 `createOperationalErrorRecorder({ windowMs?, maxErrors? })`（来自 `@omnitron-dev/titan/utils`），它会返回一个 `() => boolean` 滑动窗口计数器（默认每 `60_000` 毫秒 `25` 次错误）——它用于追踪风暴升级情况，而非扩展运行期错误码集合。

## 综合示例 {#putting-it-together}

典型的重试 / 遥测模式：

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

## 遥测分组 {#telemetry-partitioning}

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

现在你的监控面板可以将“客户端错误”与“服务端错误”分开展示——前者通常是客户端 Bug，后者通常表示服务端存在问题。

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

- **基于 `instanceof Error` 进行重试。** 这会捕获所有错误，包括程序 Bug（重试依然会失败）和校验错误（结果不会改变）。请在重试前先进行分类。
- **对错误消息进行字符串匹配。** 这种方式非常脆弱。一旦消息文本发生变化（例如国际化或库升级），分类逻辑就会静默失效。请使用错误码。
- **盲目重试 `500 INTERNAL_ERROR`。** 由于 `isRetryableError(500)` 返回 `true`（可重试集合为 `408, 429, 500, 502, 503, 504, 507, 511`），当重试非幂等调用，或 500 错误表示应用 Bug 而非瞬时基础设施故障时，请在断言条件中显式排除 `ErrorCode.INTERNAL_ERROR`。

→ 返回[错误概述](./overview.md)。
