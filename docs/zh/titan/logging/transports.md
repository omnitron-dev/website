---
sidebar_position: 2
id: "zh/titan/logging/transports"
slug: "/zh/docs/titan/logging/transports"
title: "日志传输器"
description: "日志记录的去向——异步 stdout、额外目标流以及异步 ITransport 接收器。"
locale: "zh"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# 日志传输器 {#log-transports}

Titan 的日志记录器基于 Pino。每条日志都会输出到 stdout（异步输出，或在存在额外接收器时通过 `multistream` 输出）。在此基础上，你有**两种**方式将日志记录分发到其他位置：

- **`destinations`** —— 原始 Pino 流。每个流都会以 `Buffer`/chunk 的形式接收序列化后的 JSON 日志行，并直接接入 Pino 的 `multistream`。
- **`transports`**（`ITransport`）—— 其 `write(log)` 方法会接收**经完整序列化后再解析回对象的日志记录**，在 Pino 热路径**之外**投递，并通过 try/catch 进行**错误隔离**。`LoggerService.flush()` 会 await 其 `flush()` 方法。

两者均已完整可用。本页将依次介绍写入路径、`destinations`、`transports`，以及两者的适用场景。

## 真实写入路径：异步 Pino 流 {#the-real-write-path-async-pino-streams}

当模块启动时（`LoggerModule.forRoot(...)`），`LoggerService` 会以下列形态之一构建根 Pino 日志记录器：

- **无 `destinations`、无 `transports` 且为 JSON 输出** —— Pino 写入**异步 stdout 目标**（`pino.destination({ dest: 1, sync: false })`）。日志调用不会因 `write()` 系统调用而阻塞事件循环。这是几乎所有生产应用的默认配置。
- **Pretty 美化输出且无额外接收器** —— Pino 通过 `pino-pretty` 流直接写入 stdout（参见[输出格式](./overview.md)）。
- **配置了 `destinations` 和/或 `transports`** —— Pino 通过 `multistream` 同时写入 stdout 流**以及**每个 `destinations` 流，并在注册了任意 transport 时，再**加上**一个驱动所有 `ITransport` 接收器的单一扇出（fan-out）流。用户传入的每个 `destinations` 流都会被包装在 **`LogSinkGuard`**（`packages/titan/src/modules/logger/sink-guard.ts`）中；该包装器支持 `delivery?: 'sync' | 'async'`，将待处理缓冲数据上限限制为 **1 MiB**（`MAX_PENDING_BYTES`），强制执行 **30 s** 写入确认超时，并隔离流错误，确保缓慢或故障的接收器绝不会使包装器进入 `Writable` 的 errored 状态或阻塞同级流。

源码位置：`LoggerService.initialize`（`packages/titan/src/modules/logger/logger.service.ts`）中的流选择分支以及 `LogSinkGuard`（`packages/titan/src/modules/logger/sink-guard.ts`）。

### 使用 `destinations` 扇出到额外流 {#fanning-out-to-extra-streams-with-destinations}

`destinations` 是通过原始流将相同的 JSON 日志行发送到 stdout 之外位置（如文件、套接字或第二个接收器）的方式。每个条目可以是一个原始 `WritableStream` 或 `{ stream, level?, delivery?: 'sync' | 'async' }`，并以 chunk 形式接收 Pino 格式化的 JSON：

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

可在运行时通过 `loggerService.getSinkHealth(): LogSinkHealth[]` 检查各接收器的缓冲、丢弃与错误情况。

stdout 流始终作为第一个流包含在内；你的条目会与它并列添加。对于文件目标，请使用 `pino.destination()` 或 `fs.createWriteStream()`。该选项的类型定义在 `ILoggerModuleOptions.destinations` 上（位于 `logger.types.ts` 中的 `ILoggerModuleOptions.destinations`）。

### 异步 stdout 与关闭流程 {#async-stdout-and-shutdown}

当 stdout 作为异步目标时，如果进程被强制终止，缓冲中的日志行可能会丢失。为了在正常退出时尽可能恢复数据，`LoggerService` 会在 `beforeExit`、`SIGTERM` 和 `SIGINT` 上安装一个进程级刷新钩子，对每个已注册的异步目标调用 `flushSync()`（`LoggerService.installFlushOnExit`）。`SIGKILL` 仍会导致未刷新的数据丢失——对此用户态无法恢复。

该刷新钩子**每个进程仅安装一次**，并在共享 `Set` 中追踪每个 `LoggerService` 实例的目标，因此重复初始化（如测试或热重载）既不会跳过刷新，也不会重复刷新。

## `ITransport` 接口 {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

只有 `name` 和 `write` 是必需的；`flush` 为可选。不存在 `dispose()` 方法、`filter` 钩子或 `bufferSize`/`flushEveryMs` 选项。（定义位置：`logger.types.ts` 中的 `ITransport` 接口。）

### `write()` 的驱动方式 {#how-write-is-driven}

已注册传输器的 `write()` 方法**会针对每一条日志行被调用**，并具备以下保证（`LoggerService.createTransportFanout`）：

- **接收经完整序列化后再解析回对象的记录。** 扇出流位于 Pino 的 `multistream` 中，因此它获取的正是 Pino 发出的内容——JSON，服务在调用 `write(record)` 前会先对其执行 `JSON.parse`。（如果某一行因某种原因不是有效 JSON，则会直接传递原始字符串。）
- **在处理器与级别过滤之后执行。** 日志记录会在经过[处理器管道](./processors.md)转换/丢弃之后到达，且仅限于通过级别过滤器的日志。
- **脱离热路径。** 投递会延迟一个宏任务（`setImmediate`）执行，因此较慢或同步阻塞的 `transport.write` 绝不会阻塞 Pino 的热路径（即 `createTransportFanout` 中的 `setImmediate`）。
- **有界且错误隔离。** 每个传输器都会通过 `deliverTransport()` 在各自的 try/catch 中运行，并带有 **5 s** 确认超时（在传输中/退避窗口期间丢弃写入，而不是让队列无限增长）；被拒绝的 Promise 会记录到接收器健康状态中，而不会使日志系统崩溃或影响同级传输器。

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()` 会确认所有受保护的 `destinations`，并 await 每个定义了 `flush()` 的已注册传输器（`LoggerService.flush`）。如果任何目标或传输器存在未确认字节、已丢弃字节或已记录的投递错误，**`flush()` 会抛出 `AggregateError`**，而不是静默成功。你可以随时通过 `loggerService.getSinkHealth(): LogSinkHealth[]` 检查接收器计数器。

### 注意事项：在 `forRoot` 时配置传输器 {#caveat-configure-transports-at-forroot}

驱动传输器的扇出流**在初始化时**创建，并且仅在当时至少注册了一个传输器的情况下才会创建——它是由 multistream 分支接入的（即 `LoggerService.initialize` 中的 multistream 分支）。由此产生的影响如下：

- **在 `forRoot` 时**（或通过构造函数）配置传输器，以确保投递保证。每次写入都会读取实时的 `this.transports` 列表，因此初始化时添加的传输器都能收到日志记录。
- **初始化后调用 `addTransport()`** **仅当日志记录器在初始化时已包含至少一个传输器**时才会生效（因为正是它创建了扇出流，随后读取的实时列表会包含新加入的传输器）。如果日志记录器启动时有**零个**传输器，则不存在扇出流，之后调用 `addTransport()` 虽然会收集该传输器（且其 `flush()` 仍会运行），但它的 `write()` 不会收到任何日志记录。如有疑问，请提前注册传输器。

## 内置传输器 {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

这是随附的唯一示例传输器。它的构造函数接受一个**可选的** `ILogger`（按位置传参——没有选项对象，也没有 `pretty`/`stderr`/`filter` 选项），且 `write(log)` 会转发给 `logger?.info({ log }, 'Console transport log')`。若未传入 logger，则为空操作。（源码位置：`logger.module.ts` 中的 `ConsoleTransport`。）

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

它更像是一个参考实现而非生产级接收器——对于常规输出，你完全不需要传输器（默认即为 stdout，而额外的原始流可由 `destinations` 处理）。这里**没有 `FileTransport`**，也没有内置轮转功能：请将 `destinations` 与支持轮转的写入流配合使用，或者（生产环境中的常见做法）将 JSON 写入 stdout，交由操作系统层级的日志收集器处理文件与轮转。

## `destinations` 与 `transports`：如何选择 {#destinations-vs-transports-which-to-use}

两者都会将日志记录扇出，但接收的数据形态与运行方式有所不同：

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| 接收内容 | 原始序列化 JSON 数据块（`Buffer`） | 解析后的记录**对象** |
| 接入方式 | Pino `multistream` 分支 | 扇出流 → `write(record)` |
| 调度机制 | 包装在 `LogSinkGuard` 中的 Pino multistream（`delivery?: 'sync' \| 'async'`，1 MiB 上限，30 s 确认超时） | 延迟宏任务，带 5 s 确认超时及传输中/退避期间丢弃机制 |
| 错误处理 | 由 `LogSinkGuard` 隔离（永不进入 `Writable` errored 状态；记录在 `getSinkHealth()` 中） | 按传输器独立 try/catch 隔离（记录在 `getSinkHealth()` 中） |
| 生命周期 | 退出时调用 `flushSync()`（异步 stdout）+ 由 `LoggerService.flush()` 确认（发生丢弃或错误时抛出 `AggregateError`） | 由 `LoggerService.flush()` await 其 `flush()`（发生丢弃或错误时抛出 `AggregateError`） |
| 动态添加 | 不适用（在 `forRoot` 时设置） | `addTransport()` **仅当**初始化时已有 ≥1 个传输器时有效 |
| 最适用于 | 高吞吐原始字节接收器（文件、套接字） | 需要解析后对象与错误隔离的结构化接收器 |

经验法则：当你希望在流上获取原始 JSON 字节（文件轮转、套接字、操作系统级日志收集器）时，选择 **`destinations`**；当你需要解析后的记录对象、希望投递与热路径及同级接收器隔离，或者需要 `flush()` 生命周期钩子时，选择 **`transports`**。

## 反模式 {#anti-patterns}

- **在初始化之后才添加第一个传输器。** 如果 `forRoot` 时传输器数量为零，就不会创建扇出流，因此后续调用 `addTransport()` 不会触发 `write()` 投递。请预先注册至少一个传输器。
- **在 `write()` 中执行繁重的同步工作。** 虽然投递已脱离热路径，但阻塞的传输器仍会占用其所在宏任务的事件循环。请采用批量处理并异步发送（参见 `flush()`）。
- **在 `destinations` 流中进行同步文件写入。** 这会阻塞事件循环。建议优先使用异步流配合操作系统级日志收集器。
- **将结构化记录当作纯文本写入。** 执行 `String(log)` 的接收器会破坏结构化日志的意义。请保持 JSON / 对象结构的完整。
- **依赖内置的 `FileTransport` / 日志轮转。** 平台并未提供该组件。请将 `destinations` 与轮转流配合使用，或直接将 stdout 交由外部收集器转发。
