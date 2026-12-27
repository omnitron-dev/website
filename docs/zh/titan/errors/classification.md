---
sidebar_position: 4
id: "zh/titan/errors/classification"
slug: "/zh/docs/titan/errors/classification"
title: "错误分类"
description: "对错误进行分类，以支持遥测、重试与告警决策。"
locale: "zh"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# 错误分类 {#error-classification}

不同类型的故障应当采取不同的响应策略。404 不同于 500，超时也不同于认证失败。Titan 在两个位置提供了分类辅助工具。

## 基于 `ErrorCode` 的分类 {#errorcode-driven-classification}

最快速的分类方式是直接使用错误码本身。对于已知的 `ErrorCode`：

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

这些辅助函数仅基于错误码工作，无需完整的错误实例。在只持有错误码的中间件与遥测场景中非常实用。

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

从 `ErrorCode` 到 `ErrorCategory` 的映射由具体实现负责（`getErrorCategory(code)`）；该枚举提供了统一的分类词汇表。

## `isOperationalError(error)` —— 用于重试决策 {#isoperationalerrorerror--for-retry-decisions}

操作性错误（Operational errors）是指由外部系统（网络、磁盘、数据库、第三方 API）引起的错误，与程序缺陷（Bug）不同，它们通常是可以重试的。

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

该分类器能够识别：

- 属于操作性错误集合的 Postgres `SQLSTATE` 错误码（连接失败、超时、序列化冲突等）。
- 网络错误码（`ECONNREFUSED`、`ETIMEDOUT`、`EHOSTUNREACH`、`ENETUNREACH` 等）。
- 带有重试提示的特定框架错误。

你可以使用 `createOperationalErrorRecorder` 扩展操作性错误集合——请参阅 `utils/error-classification.ts` 中的源码。

## 综合示例 {#putting-it-together}

典型的重试与遥测处理模式：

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

如需开箱即用的韧性能力，请使用 `@omnitron-dev/titan/utils/resilience.ts` 中的 `retry()` 和 `CircuitBreaker`——请参阅[韧性设计](../resilience/overview.md)。

## 遥测数据分区 {#telemetry-partitioning}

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

这样你的监控面板就可以将“客户端错误”与“服务端错误”分开展示——前者通常是调用方的 Bug，而后者通常意味着服务端自身出现了问题。

## 告警策略 {#alerting-policy}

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

- **基于 `instanceof Error` 进行重试。** 这会捕获所有错误，包括程序 Bug（重试仍会失败）和校验错误（重试也不会改变结果）。请先分类再决定是否重试。
- **对错误消息进行字符串匹配。** 这种方式非常脆弱。一旦错误消息发生变化（例如国际化改造、依赖库升级），分类逻辑就会静默失效。请始终使用错误码。
- **将所有 5xx 错误都视为瞬态故障。** 500 错误通常意味着代码 Bug，而非暂时性故障。请明确界定哪些错误码值得重试（使用 `isRetryableError(code)` 是安全的默认做法）。

→ 返回 [错误处理概述](./overview.md)。
