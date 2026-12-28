---
sidebar_position: 4
id: "zh/titan/logging/child-loggers"
slug: "/zh/docs/titan/logging/child-loggers"
title: "子日志器"
description: "将服务、请求和链路追踪等上下文绑定到日志器实例。"
locale: "zh"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# 子日志器 {#child-loggers}

子日志器是绑定了额外上下文的日志器。通过该子日志器写入的每一行日志都会自动携带这些绑定的字段。

这是添加单次调用或单次请求字段的正确方式，无需在每个调用点重复传入这些字段。

## 创建子日志器 {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

子日志器会持久保留已绑定的字段。将其传递给辅助函数、其他服务或队列处理器——通过它输出的每一行日志都将带有相同的上下文。

## 按服务绑定 {#per-service-binding-automatic}

通过 `LOGGER_TOKEN` 注入 `ILogger`（而非 `LoggerService`，它是暴露 `create`、`child`、`setLevel` 和 `logger` 的 `ILoggerModule` 工厂），并在构造函数中一次性绑定服务级子日志器——框架不会自动绑定类名：

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## 通过调用上下文和追踪上下文按次绑定 {#per-call-binding-via-context}

在任意 Netron `@Public()` 处理器内部，可以从 `getCurrentInvocationContext()`（`@omnitron-dev/titan/netron`）读取当前活动调用上下文，并从 `currentTrace()`（`@omnitron-dev/titan/tracing`）读取当前活动 Span，从而创建单次请求级的子日志器：

| 字段 | 来源 |
| --- | --- |
| `serviceName` | `invocation?.serviceName` |
| `methodName` | `invocation?.methodName` |
| `requestId` | `invocation?.requestId` |
| `peerId` | `invocation?.peerId` |
| `userId` | `invocation?.auth?.userId` |
| `traceId` | `currentTrace()?.traceId` |
| `spanId` | `currentTrace()?.spanId` |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## 跨异步边界 {#across-async-boundaries}

子日志器通过*传递引用*来跨越后台异步边界。如果你在请求生命周期之外启动了一个后台任务，请捕获已绑定的子日志器并将其传入：

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

对于同一次请求内看似同步的调用链，`currentTrace()` 和 `getCurrentInvocationContext()` 会通过 `AsyncLocalStorage` 自动传播。

## 不要使用未绑定的根日志器记录日志 {#dont-pass-the-parent-logger}

一个常见错误是在未绑定服务或请求字段的情况下直接使用根 `ILogger` 记录日志——由此产生的日志条目缺少 `service`、`requestId` 或 `userId`，会拖慢故障排查速度。请在构造函数中绑定服务级子日志器，并在入口处通过 `getCurrentInvocationContext()` 和 `currentTrace()` 派生请求级子日志器。

## 性能 {#performance}

创建子日志器的开销很小（只是对父日志器已绑定字段的浅拷贝）。通过子日志器记录日志的开销与直接通过父日志器相同。

紧凑循环中的常见用法：

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

子日志器只创建一次；每次日志记录保持正常开销。

## 反模式 {#anti-patterns}

- **在每次调用时重复创建相同的静态子日志器。** 应在构造函数中一次性绑定 `this.log = logger.child({ service: 'X' })`，而不是在每次方法调用时重新构造。
- **在绑定后修改已绑定字段。** 子日志器的字段在创建时即被冻结。如需更改上下文，请创建一个新的子日志器。
- **通过 `console.log` 记录日志。** 这会绕过框架——没有上下文、没有日志级别，也无法进行传输路由。请始终使用注入的日志器。

→ 返回[日志系统概述](./overview.md)。
