---
sidebar_position: 1
id: "zh/titan/logging/overview"
slug: "/zh/docs/titan/logging/overview"
title: "日志记录"
description: "基于 pino 的结构化日志记录，支持子日志记录器、传输器与处理器。"
locale: "zh"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# 日志记录 {#logging}

`LoggerModule` 是每个 Titan 应用自动加载的核心服务之一（与 `ConfigModule` 和 `NETRON_TOKEN` `Netron` 单例并列）。
如果您需要提供自己的日志模块，可使用 `disableCoreModules: true` 禁用。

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

> **六个级别。** `ILogger` 暴露了完整的 Pino 级别集——
> `trace`、`debug`、`info`、`warn`、`error`、`fatal`。`LogLevel` 为
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`。

> **对象优先的签名。** 遵循 Pino v9，**先**传入结构化数据，
> 再传入消息：`logger.info({ userId }, 'login')`。
> 仅传入字符串也同样适用：`logger.info('login')`。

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

输出（JSON 格式，采用 pino 格式化）：

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## 为什么使用结构化日志记录器 {#why-a-structured-logger}

三个原因：

1. **可检索性。** 每行日志都是带有命名字段的 JSON 对象。
   `level=error service=users method=findById userId=u_42`
   是可以查询的，而纯自由文本字符串则无法直接查询。
2. **上下文传播。** 子日志记录器会继承其父日志记录器的上下文。
   请求作用域的日志记录器会自动为每条日志标记 trace ID、用户 ID 和调用 ID。
3. **高性能。** Pino 采用异步处理，并避免在热路径中进行 JSON 序列化。

## 设置日志级别 {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

通过子日志记录器进行按上下文的级别覆盖——`ILogger.child(bindings)`
接收单个 bindings 对象，然后对返回的子日志记录器调用 `child.setLevel('debug')`。

## 输出格式（JSON，或开发环境下的美化输出） {#output-format-json-or-pretty-in-dev}

默认情况下，日志记录器会写入**结构化 JSON**，每行一条记录——这正是日志收集器（Loki、ELK、Datadog）所期望的格式。请在生产环境中保持此配置。

为了在本地获得便于阅读的输出，可在 `LoggerModule.forRoot(...)` 中设置 `prettyPrint: true`（或使用 `ConfigService` 中的 `logger.prettyPrint` / `logger.pretty` 配置键）。随后日志记录器会使用已声明的依赖 [`pino-pretty`](https://github.com/pinojs/pino-pretty) 作为其 stdout 目标，生成带颜色、易于人工阅读的日志行。pino-pretty 会直接写入 fd 1：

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

`LoggerService` **仅当 stdout 为 TTY（`process.stdout.isTTY === true`）**，且 `prettyPrint === true`、`pretty === true` 或 `environment === 'development'`（同时这两个标志均未设为 `false`）时，才会选择美化输出（`prettyDecision()`）。当 stdout **不是** TTY 时（如管道、守护进程、无 TTY 的 Docker 容器），`LoggerService` 始终拒绝美化输出并保持结构化 JSON（若显式请求了美化输出，则会记录一条一次性提示）。美化输出的时间戳使用 UTC（`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`）。请在生产环境中关闭美化输出，以便日志收集器解析每一行。

如果您愿意，仍然可以在外部将 JSON 输出通过管道传递给 `pino-pretty`（`node dist/main.js | npx pino-pretty`），因为日志记录器输出的 JSON 与 `pino-pretty` 兼容。

## 装饰器 {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // lazy property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

`@Logger(name?)` 会在首次访问属性时通过容器反向引用**延迟**解析 `LOGGER_SERVICE_TOKEN`，并绑定 `name || this.constructor.name`。如果在容器附加到实例*之前*就在构造函数中读取该属性，它将返回一个未缓存的空日志记录器（后续在构造完成后读取时，会解析并缓存真正的子日志记录器）。

## 与链路追踪集成 {#integration-with-tracing}

如果当前存在活跃的追踪上下文，同一异步作用域中的每行日志都可以携带 `traceId` 和 `spanId`。通过读取 `currentTrace()` 的 `ILogProcessor` 即可将其串联起来：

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

在您的日志聚合器中按 `traceId` 关联跨服务的日志。

## 辅助函数 {#helpers}

- `createNullLogger()` — 返回一个丢弃所有日志的 `ILogger`。在测试中非常有用。
- `isLogger(value)` — 类型守卫。

## 令牌 {#tokens}

| 令牌                           | 用途                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | 默认的 `ILogger`                     |
| `LOGGER_SERVICE_TOKEN`         | `LoggerService` 包装器               |
| `LOGGER_OPTIONS_TOKEN`         | 解析后的选项包                       |
| `LOGGER_TRANSPORTS_TOKEN`      | 已注册的传输器                       |
| `LOGGER_PROCESSORS_TOKEN`      | 已注册的处理器                       |

## 延伸阅读 {#read-on}

- [传输器](./transports.md) — 可插拔的输出目标。
- [处理器](./processors.md) — 转换 / 过滤管道。
- [子日志记录器](./child-loggers.md) — 绑定的上下文。
