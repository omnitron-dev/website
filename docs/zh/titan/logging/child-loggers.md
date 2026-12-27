---
sidebar_position: 4
id: "zh/titan/logging/child-loggers"
slug: "/zh/docs/titan/logging/child-loggers"
title: "子日志记录器"
description: "将上下文绑定到日志记录器实例——服务、请求、链路追踪。"
locale: "zh"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# 子日志记录器 {#child-loggers}

子日志记录器（child logger）是绑定了额外上下文的日志记录器。通过该子日志记录器写入的每一行日志都会自动携带这些已绑定的字段。

这是添加单次调用（per-call）或单次请求（per-request）字段的正确方式，无需在每个调用点重复传入。

## 创建子日志记录器 {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

子日志记录器会永久携带所绑定的字段。将其向下传递给辅助函数、其他服务或队列处理器——通过它输出的所有日志行都会带有相同的上下文。

## 按服务自动绑定 {#per-service-binding-automatic}

注入到 `@Service` 类中的每个 `LoggerService` 都会自动成为一个绑定了 `service: <ClassName>` 的子日志记录器：

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

你无需手动设置，框架会自动完成连接。

## 通过上下文按调用绑定 {#per-call-binding-via-context}

对于 Netron 调用，`NetronContext` 中提供了一个请求作用域（request-scoped）的日志记录器。它已预先绑定以下字段：

| 字段 | 来源 |
| --------------- | --------------------------------------- |
| `service` | 服务标识符 |
| `method` | 当前调用的方法 |
| `traceId` | 链路追踪上下文 |
| `spanId` | 链路追踪上下文 |
| `requestId` | 每次调用自动生成 |
| `userId` | 认证上下文（如已认证） |

通过 `@Context()` 使用它：

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

该方法输出的每一行日志都会自动携带请求上下文——无需手动传递。

## 跨异步边界传递 {#across-async-boundaries}

子日志记录器通过*传递引用*来跨越异步边界。与链路追踪上下文不同，它们不会通过 `AsyncLocalStorage` 自动传播。如果你启动了一个后台任务，请将日志记录器传过去：

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

对于不方便逐层传参的深层调用链，请使用链路追踪集成——日志行会自动携带当前活跃链路追踪上下文中的 `traceId` 和 `spanId`。

## 不要传递父日志记录器 {#dont-pass-the-parent-logger}

一个常见错误是：

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

应改为注入 `@Context()` 并使用 `ctx.logger`。父级 `this.logger` 不包含单次调用上下文。

## 性能 {#performance}

创建子日志记录器的开销极低（只是对父级绑定字段的浅拷贝）。通过子日志记录器记录日志与通过父级记录日志的成本相同。

在高频循环中的常见用法：

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

子日志记录器只需创建一次；每次记录日志仍为常规开销。

## 反模式 {#anti-patterns}

- **每次调用都重复创建相同的子日志记录器。** 如果你发现自己到处都在写 `this.logger.child({ service: 'X' })`，这正是 `@Context()` 已经为你提供好的能力。
- **在绑定后修改已绑定的字段。** 子日志记录器的字段在创建时即被冻结。如需变更上下文，请创建一个新的子日志记录器。
- **通过 `console.log` 记录日志。** 这会绕过框架——丢失上下文、日志级别以及传输路由（transport routing）。请始终使用注入的日志记录器。

→ 返回[日志概述](./overview.md)。
