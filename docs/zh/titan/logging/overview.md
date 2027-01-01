---
sidebar_position: 1
id: "zh/titan/logging/overview"
slug: "/zh/docs/titan/logging/overview"
title: "日志"
description: "基于 pino 的结构化日志记录，支持子日志器、传输器和处理器。"
locale: "zh"
canonicalId: "titan/logging/overview"
canonicalSha256: "1c3df92c5ea9f048"
---

# 日志 {#logging}

`LoggerModule` 是每个 Titan 应用自动加载的核心服务之一（与 `ConfigModule` 和 `NETRON_TOKEN` `Netron` 单例一同加载）。如果需要自行提供日志模块，可通过 `disableCoreModules: true` 禁用自动加载。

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

> **六个日志级别。** `ILogger` 暴露了完整的 Pino 级别集 ——
> `trace`、`debug`、`info`、`warn`、`error`、`fatal`。`LogLevel` 类型为
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`。

> **对象优先的签名。** 遵循 Pino v9 的约定，**先**传入结构化数据，再传入消息：`logger.info({ userId }, 'login')`。仅传入纯字符串的调用同样有效：`logger.info('login')`。

## 最小化用法 {#the-minimal-usage}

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

输出（JSON，采用 pino 格式）：

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## 为什么使用结构化日志器 {#why-a-structured-logger}

有三个原因：

1. **可搜索性。** 每行日志都是一个带有命名字段的 JSON 对象。`level=error service=users method=findById userId=u_42` 是可查询的，而自由格式的字符串则不是。
2. **上下文传播。** 子日志器会继承其父日志器的上下文。请求作用域的日志器会自动为每条日志打上链路追踪 ID、用户 ID 和调用 ID。
3. **性能。** Pino 是异步的，并且避免了在热路径中进行 JSON 序列化。

## 设置日志级别 {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

通过子日志器可以实现按上下文覆盖级别（`child` 接收一个选项对象，其中包含 pino 的 `level` 字段）。

## 输出格式（JSON，或开发环境下美化输出） {#output-format-json-or-pretty-in-dev}

默认情况下，日志器以**结构化 JSON** 格式输出，每行一条记录 —— 这正是日志收集器（Loki、ELK、Datadog）所期望的格式。请在生产环境中保持此设置。

为了获得便于本地阅读的输出，请设置 `prettyPrint`（或其别名 `pretty`，或 ConfigService 的 `logger.prettyPrint` 配置键）。日志器随后会将已声明的依赖 [`pino-pretty`](https://github.com/pinojs/pino-pretty) 作为标准输出（stdout）目标，生成带颜色的易读日志行。pino-pretty 会直接写入文件描述符 1（fd 1）：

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

`LoggerService` **仅在标准输出为 TTY（`process.stdout.isTTY === true`）**，且 `prettyPrint === true`、`pretty === true` 或 `environment === 'development'`（同时两个标志均未设为 `false`）时，才会选择美化输出（`prettyDecision()`）。当标准输出**不是** TTY 时（如管道、守护进程、未分配 TTY 的 Docker 容器），`LoggerService` 始终会拒绝美化输出并保持结构化 JSON（如果显式请求了美化输出，则会记录一次提示）。美化输出的时间戳采用 UTC（`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`）。请在生产环境中关闭美化输出，以便日志收集器能够解析每一行日志。

如果你愿意，仍然可以在外部将 JSON 输出通过管道传递给 `pino-pretty`（`node dist/main.js | npx pino-pretty`），因为该日志器输出的 JSON 与 `pino-pretty` 兼容。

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

`@Logger(name?)` 会在首次访问属性时通过容器反向引用**延迟**解析 `LOGGER_SERVICE_TOKEN`，并绑定 `name || this.constructor.name`。如果在容器附加到实例*之前*就在构造函数内部读取该属性，它将返回一个未缓存的空日志器（构造完成后的后续读取会解析并缓存真正的子日志器）。

## 与链路追踪集成 {#integration-with-tracing}

如果存在活跃的链路追踪上下文，同一异步作用域中的每条日志都可以携带 `traceId` 和 `spanId`。可以通过一个读取 `currentTrace()` 的 `ILogProcessor` 来接入该能力：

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

在日志聚合器中通过 `traceId` 关联跨服务的日志。

## 辅助函数 {#helpers}

- `createNullLogger()` —— 返回一个丢弃所有日志的 `ILogger`，在测试中非常有用。
- `isLogger(value)` —— 类型守卫。

## 注入令牌 {#tokens}

| 令牌                           | 用途                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | 默认的 `ILogger`                     |
| `LOGGER_SERVICE_TOKEN`         | `LoggerService` 封装                 |
| `LOGGER_OPTIONS_TOKEN`         | 解析后的选项包                       |
| `LOGGER_TRANSPORTS_TOKEN`      | 已注册的传输器                       |
| `LOGGER_PROCESSORS_TOKEN`      | 已注册的处理器                       |

## 延伸阅读 {#read-on}

- [传输器](./transports.md) —— 可插拔的日志输出目标。
- [处理器](./processors.md) —— 转换 / 过滤管道。
- [子日志器](./child-loggers.md) —— 绑定上下文。
