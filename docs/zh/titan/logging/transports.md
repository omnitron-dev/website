---
sidebar_position: 2
id: "zh/titan/logging/transports"
slug: "/zh/docs/titan/logging/transports"
title: "日志传输"
description: "日志记录的去向——异步 stdout、额外目标流以及异步 ITransport 接收器。"
locale: "zh"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# 日志传输 {#log-transports}

Titan 的日志记录器基于 Pino。每条日志都会输出到 stdout（异步输出，或在存在额外接收器时通过 `multistream` 输出）。在此基础上，你有**两种**方式将日志记录扇出到其他位置：

- **`destinations`** — 原始 Pino 流。每个目标流都会以 `Buffer`/数据块的形式接收序列化后的 JSON 日志行，并直接接入 Pino 的 `multistream`。
- **`transports`**（`ITransport`）— 其 `write(log)` 方法会接收每条**完整序列化后又重新解析为对象的日志记录**，在 Pino 的热路径**之外**投递，并通过 try/catch 进行**异常隔离**。`LoggerService.flush()` 会等待其 `flush()` 完成。

这两种方式均可正常使用。本文先介绍写入路径，接着分别讲解 `destinations` 和 `transports`，最后说明各自适用的场景。

## 实际写入路径：异步 Pino 流 {#the-real-write-path-async-pino-streams}

模块启动时（`LoggerModule.forRoot(...)`），`LoggerService` 会按以下三种形式之一构建根 Pino 日志记录器：

- **无 `destinations`、无 `transports`、JSON 输出** — Pino 写入**异步 stdout 目标**（`pino.destination({ dest: 1, sync: false })`）。日志调用不会因 `write()` 系统调用而阻塞事件循环。这是几乎所有生产应用的默认配置。
- **美化输出、无额外接收器** — Pino 通过 `pino-pretty` 流直接输出到 stdout（参见[输出格式](./overview.md)）。
- **配置了 `destinations` 和/或 `transports`** — Pino 通过 `multistream` 写入 stdout 流，**加上**每个 `destinations` 流，**再加**（当注册了任意 transport 时）一个用于驱动 `ITransport` 接收器的单一扇出流。用户提供的每个 `destinations` 流都会被包装在一个异步转发器中，从而避免较慢或完全同步的消费者拖慢 Pino 的热路径或其同级流。

源码位置：`LoggerService.initialize` 中的流选择分支（`packages/titan/src/modules/logger/logger.service.ts`）以及同一文件中的 `wrapAsyncStream` 转发器。

### 使用 `destinations` 扇出到额外流 {#fanning-out-to-extra-streams-with-destinations}

`destinations` 是通过原始流将相同的 JSON 日志行发送到 stdout 之外位置（例如文件、套接字或第二个接收器）的方式。每个条目可以是原始 `WritableStream` 或 `{ stream, level }`，并以数据块的形式接收 Pino 格式化的 JSON：

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

stdout 流始终作为第一个流包含在内；你配置的条目会与之一并添加。对于文件目标，请使用 `pino.destination()` 或 `fs.createWriteStream()`。该选项的类型定义在 `ILoggerModuleOptions.destinations` 上（位于 `logger.types.ts` 中的 `ILoggerModuleOptions.destinations`）。

### 异步 stdout 与关闭 {#async-stdout-and-shutdown}

当 stdout 作为异步目标时，如果进程被强制终止，缓冲区中尚未刷新的日志行可能会丢失。为了在正常退出时尽可能恢复数据，`LoggerService` 会在 `beforeExit`、`SIGTERM` 和 `SIGINT` 上安装进程级刷新钩子，对每个已注册的异步目标调用 `flushSync()`（`LoggerService.installFlushOnExit`）。`SIGKILL` 仍会导致未刷新的数据丢失——对此用户态无法恢复。

该刷新钩子**每个进程仅安装一次**，并在共享的 `Set` 中跟踪每个 `LoggerService` 实例的目标，因此重复初始化（如测试或热重载场景）既不会跳过刷新，也不会重复刷新。

## `ITransport` 接口 {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

只有 `name` 和 `write` 是必需的；`flush` 为可选。不存在 `dispose()` 方法、`filter` 钩子，也没有 `bufferSize`/`flushEveryMs` 选项。（定义见 `logger.types.ts` 中的 `ITransport` 接口。）

### `write()` 的驱动方式 {#how-write-is-driven}

已注册传输器的 `write()` **会在每条日志行输出时被调用**，并具有以下保障（`LoggerService.createTransportFanout`）：

- **接收完整序列化后重新解析为对象的记录。** 扇出流位于 Pino 的 `multistream` 中，因此它拿到的是 Pino 输出的原始内容——即 JSON；服务会在调用 `write(record)` 之前对其执行 `JSON.parse`。（如果某一行因某种原因不是有效 JSON，则会直接传递原始字符串。）
- **位于处理器与级别过滤之后。** 记录是在经过[处理器管线](./processors.md)转换或丢弃之后才到达的，且仅包含通过了级别过滤器的日志。
- **脱离热路径。** 投递会延迟一个宏任务（`setImmediate`），因此缓慢或同步的 `transport.write` 绝不会阻塞 Pino 的热路径（`createTransportFanout` 中的 `setImmediate`）。
- **错误隔离。** 每个传输器都在各自的 try/catch 中运行，且被拒绝的 Promise 会被吞掉——抛出异常或拒绝 Promise 的传输器绝不会破坏日志记录或影响同级传输器（`createTransportFanout` 中针对每个传输器的 try/catch）。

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

`LoggerService.flush()` 会等待所有已注册且定义了 `flush()` 的传输器完成 `flush()`（`LoggerService.flush`）。请在关闭应用时调用它，以排空传输器中缓冲的所有数据。

### 注意事项：在 `forRoot` 中配置传输器 {#caveat-configure-transports-at-forroot}

用于驱动传输器的扇出流是**在初始化时**创建的，且仅当此时至少注册了一个传输器时才会创建——由 multistream 分支负责将其接入（`LoggerService.initialize` 中的 multistream 分支）。这带来以下影响：

- **在 `forRoot` 中配置传输器**（或通过构造函数传入），以确保日志能够可靠投递。每次写入都会读取实时的 `this.transports` 列表，因此初始化时添加的所有传输器都能接收到记录。
- **仅当日志记录器在初始化时至少包含一个传输器**，初始化之后调用 `addTransport()` 才会生效（正是初始化时的传输器促使扇出流得以创建；之后它读取的实时列表便会包含新添加的传输器）。如果日志记录器启动时有 **0 个**传输器，则不存在扇出流，后续调用 `addTransport()` 虽然会登记该传输器（且其 `flush()` 仍会执行），但它的 `write()` 不会收到任何记录。如有疑问，请提前在初始化时注册传输器。

## 内置传输器 {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

唯一自带的示例传输器。其构造函数接收一个**可选**的 `ILogger`（位置参数——没有选项对象，也没有 `pretty`/`stderr`/`filter` 选项），且 `write(log)` 会转发给 `logger?.info({ log }, 'Console transport log')`。若未传入 logger，则为空操作。（源码位于 `logger.module.ts` 中的 `ConsoleTransport`。）

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

它更多是一个参考实现而非生产级接收器——对于常规输出，你根本不需要传输器（默认即为 stdout，额外的原始流可由 `destinations` 覆盖）。这里**没有 `FileTransport`**，也没有内置的日志轮转：请搭配轮转写入流使用 `destinations`，或者（生产环境中常见的做法）将 JSON 写入 stdout，交由操作系统级的日志采集器处理文件与轮转。

## `destinations` 与 `transports`：如何选择 {#destinations-vs-transports-which-to-use}

两者都会将记录扇出；它们的区别在于接收的内容以及运行方式：

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| 接收内容 | 原始序列化 JSON 数据块（`Buffer`） | 解析后的记录**对象** |
| 接入方式 | Pino 的 `multistream` 分支 | 扇出流 → `write(record)` |
| 调度方式 | Pino 的 multistream（用户流经过异步包装） | 始终延迟一个宏任务执行 |
| 错误处理 | `_write` 抛出异常会表现为流错误 | 按传输器隔离的 try/catch |
| 生命周期 | 退出时执行 `flushSync()`（仅异步 stdout） | 由 `LoggerService.flush()` 等待 `flush()` 完成 |
| 动态添加 | 不适用（在 `forRoot` 时设置） | **当且仅当**初始化时已有 ≥1 个传输器，调用 `addTransport()` 才有效 |
| 最适合 | 高吞吐量原始字节接收器（文件、套接字） | 需要已解析对象及错误隔离的结构化接收器 |

经验法则：当你需要向流写入原始 JSON 字节（文件轮转、套接字、操作系统级采集器）时，选择 **`destinations`**；当你需要已解析的记录对象、希望投递与热路径及同级接收器隔离，或者需要 `flush()` 生命周期钩子时，选择 **`transports`**。

## 反模式 {#anti-patterns}

- **在初始化之后才添加第一个传输器。** 如果在 `forRoot` 时传输器数量为零，就不会创建扇出流，因此后续通过 `addTransport()` 添加的传输器无法收到 `write()` 调用。请提前注册至少一个传输器。
- **在 `write()` 中执行繁重的同步工作。** 虽然投递已脱离热路径，但阻塞型传输器仍会在其所在的宏任务中占用事件循环。请采用异步批量发送（参见 `flush()`）。
- **在 `destinations` 流中进行同步文件写入。** 这会阻塞事件循环。建议优先使用异步流配合操作系统级的日志采集器。
- **将结构化记录当作纯文本写入。** 执行 `String(log)` 的接收器会破坏结构化日志的意义。请保持 JSON / 对象的完整性。
- **依赖内置的 `FileTransport` 或日志轮转。** 并不存在此类内置组件。请使用搭配轮转流的 `destinations`，或直接采集 stdout。
