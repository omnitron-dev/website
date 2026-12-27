---
sidebar_position: 1
id: "zh/titan/logging/overview"
slug: "/zh/docs/titan/logging/overview"
title: "日志记录"
description: "基于 Pino 的结构化日志记录，支持子日志记录器、传输器与处理器。"
locale: "zh"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# 日志记录 {#logging}

`LoggerModule` 是每个 Titan 应用自动加载的两个核心模块之一（另一个是 `ConfigModule`）。如果需要提供自定义实现，可通过 `disableCoreModules: true` 禁用。

```typescript
import {
  LoggerModule,
  LoggerService,
  ConsoleTransport,
  RedactionProcessor,
  Logger,
  Log,
  Monitor,
  LOGGER_TOKEN,
  LOGGER_SERVICE_TOKEN,
  type ILogger,
  type ILoggerOptions,
  type ILoggerModuleOptions,
  type ITransport,
  type ILogProcessor,
} from '@omnitron-dev/titan/module/logger';
```

## `ILogger` 接口 {#the-ilogger-interface}

```typescript
interface ILogger {
  // Six levels (Pino-compatible). Each is overloaded: object-first
  // (Pino v9 style) or message-first.
  trace(obj: object, msg?: string, ...args: any[]): void;
  trace(msg: string, ...args: any[]): void;
  debug(obj: object, msg?: string, ...args: any[]): void;
  debug(msg: string, ...args: any[]): void;
  info(obj: object, msg?: string, ...args: any[]): void;
  info(msg: string, ...args: any[]): void;
  warn(obj: object, msg?: string, ...args: any[]): void;
  warn(msg: string, ...args: any[]): void;
  error(obj: object, msg?: string, ...args: any[]): void;
  error(msg: string, ...args: any[]): void;
  fatal(obj: object, msg?: string, ...args: any[]): void;
  fatal(msg: string, ...args: any[]): void;

  // Child logger with bound context
  child(bindings: object): ILogger;

  // Timing + level control
  time(label?: string): () => void;       // returns a stop() that logs elapsed ms
  isLevelEnabled(level: LogLevel): boolean;
  setLevel(level: LogLevel): void;
  getLevel(): LogLevel;
}
```

> **六个日志级别。** `ILogger` 暴露了完整的 Pino 级别集合 ——
> `trace`、`debug`、`info`、`warn`、`error`、`fatal`。`LogLevel` 的类型为
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`。

> **对象优先签名。** 遵循 Pino v9 的规范，请**先**传入结构化数据，
> 再传入日志消息：`logger.info({ userId }, 'login')`。
> 仅传入字符串也同样有效：`logger.info('login')`。

## 最简用法 {#the-minimal-usage}

```typescript
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  // LOGGER_TOKEN yields an ILogger — the thing with the level methods.
  // `LoggerService` is the module facade and has no `.info()`; from it you
  // reach a logger through `.logger` or `.child({ … })`.
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');   // object first, message second
    return this.repo.findById(id);
  }
}
```

输出（经过 Pino 格式化的 JSON）：

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## 为什么使用结构化日志记录器 {#why-a-structured-logger}

原因有三：

1. **可检索性。** 每条日志都是带有命名字段的 JSON 对象。
   `level=error service=users method=findById userId=u_42`
   可以直接查询，而自由文本字符串则无法做到。
2. **上下文传播。** 子日志记录器会继承父级的上下文。
   请求作用域的日志记录器会自动为每条日志打上 trace ID、user ID 和 call ID 标签。
3. **性能。** Pino 采用异步方式，并避免了热路径中的 JSON 序列化开销。

## 设置日志级别 {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

可通过子日志记录器按上下文覆盖级别（`child` 接收一个包含 Pino `level` 属性的选项对象）。

## 输出格式（JSON，或开发环境中的美化输出） {#output-format-json-or-pretty-in-dev}

默认情况下，日志记录器按行写入**结构化 JSON**，每行一条记录——这正是日志收集器（Loki、ELK、Datadog）所期望的格式。请在生产环境中保持此设置。

若要在本地获得更便于阅读的输出，可设置 `prettyPrint`（或其别名 `pretty`，或 `ConfigService` 配置键 `logger.prettyPrint`）。此时日志记录器会将已声明的依赖 [`pino-pretty`](https://github.com/pinojs/pino-pretty) 作为标准输出目标，生成带颜色的易读日志行。pino-pretty 会直接写入文件描述符 1（fd 1）：

```typescript
LoggerModule.forRoot({
  prettyPrint: true,   // colorised human-readable output for dev
})
```

```yaml
# or via ConfigService
logger:
  prettyPrint: true
```

当 `prettyPrint === true`、`pretty` 别名为 `true`，或当前环境为 `development` 且两个标志均未显式设为 `false` 时，`LoggerService` 会选择美化输出；否则保持结构化 JSON 输出（参见 `packages/titan/src/modules/logger/logger.service.ts` 中 `LoggerService.initialize` 的 `prettyPrint` 分支）。生产环境中请保持关闭（使用 JSON），以便日志收集器逐行解析。

如有需要，你仍可以通过管道在外部将 JSON 输出传给 `pino-pretty`（`node dist/main.js | npx pino-pretty`），因为该日志记录器输出的 JSON 与 `pino-pretty` 完全兼容。

## 装饰器 {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

## 与链路追踪集成 {#integration-with-tracing}

如果存在活动的链路追踪上下文，同一异步作用域中的每条日志都可以携带 `traceId` 和 `spanId`。通过读取 `currentTrace()` 的 `ILogProcessor` 即可实现这一关联：

```typescript
import { currentTrace } from '@omnitron-dev/titan/tracing';
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

const TraceContextProcessor: ILogProcessor = {
  process(record) {
    const trace = currentTrace();
    if (trace) {
      record.traceId = trace.traceId;
      record.spanId  = trace.spanId;
    }
    return record;
  },
};

LoggerModule.forRoot({ processors: [TraceContextProcessor] });
```

随后即可在日志聚合系统中通过 `traceId` 关联跨服务的日志。

## 辅助函数 {#helpers}

- `createNullLogger()` — 返回一个丢弃所有日志的 `ILogger`，适用于测试场景。
- `isLogger(value)` — 类型守卫。

## 令牌 {#tokens}

| 令牌                           | 用途                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | 默认的 `ILogger` 实例                |
| `LOGGER_SERVICE_TOKEN`         | `LoggerService` 封装器               |
| `LOGGER_OPTIONS_TOKEN`         | 解析后的选项集合                     |
| `LOGGER_TRANSPORTS_TOKEN`      | 已注册的传输器                       |
| `LOGGER_PROCESSORS_TOKEN`      | 已注册的处理器                       |

## 延伸阅读 {#read-on}

- [传输器](./transports.md) — 可插拔的输出目标。
- [处理器](./processors.md) — 转换/过滤管道。
- [子日志记录器](./child-loggers.md) — 绑定上下文的日志记录器。
