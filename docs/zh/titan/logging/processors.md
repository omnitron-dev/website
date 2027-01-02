---
sidebar_position: 3
id: "zh/titan/logging/processors"
slug: "/zh/docs/titan/logging/processors"
title: "日志处理器"
description: "ILogProcessor 管道（转换/丢弃、由子日志器继承）及其与 Pino 原生 redact 选项的关系。"
locale: "zh"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# 日志处理器 {#log-processors}

请先了解这一点：**处理器是一个函数式的热路径（hot-path）管道。**每一个已注册的 `ILogProcessor` 都会在每一行日志上运行——它通过 Pino 的 `logMethod` 钩子实现，并由根日志器（root logger）**以及**所有子日志器（child logger）继承。每个处理器要么**转换**该日志记录（返回修改后的对象），要么完全**丢弃**该日志（返回 `null`/`undefined`）。脱敏处理有两条可行路径：Pino 原生的 `redact` 选项（推荐用于简单的路径脱敏）以及 `RedactionProcessor`（用于任意转换/丢弃逻辑）。

## 管道如何运行 {#how-the-pipeline-runs}

`LoggerService` 在构建根日志器时，会将该管道安装为 Pino 的 `logMethod` 钩子（位于 `packages/titan/src/modules/logger/logger.service.ts` 中 `LoggerService.initialize` 的 `logMethod` 钩子）。由于该钩子挂载在根日志器上，**每个子日志器都会继承它**——处理器会在所有日志器上生效，而不仅仅作用于根日志器。

对于每次日志调用，该服务都会构建处理器所见的日志记录，按顺序运行每个处理器，然后要么丢弃该日志，要么将（可能已转换的）字段转发回 Pino（`LoggerService.runProcessors`）。该记录的结构如下：

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

经过管道处理后，`level`/`time`/`msg` 会在实际调用前被剥离，因为它们由 **Pino 管理**——Pino 会重新输出自己的对应值（位于 `runProcessors` 中）。顶层的 `Error` 会作为原始对象保留下来，以便 Pino 原生的错误序列化器仍然能够生效（同样位于 `runProcessors` 中）。

**快速路径。** 当没有注册任何处理器时，该钩子仅执行一次长度检查并直接透传（即钩子中 `processors.length === 0` 的提前返回），因此在常规情况下保持了 Pino 的原生开销——没有任何额外成本。

**动态注册。** 处理器列表在**每条日志中按引用读取**，因此在初始化之后调用 `LoggerService.addProcessor()` 会立即在下一行日志生效（`LoggerService.addProcessor`，其列表在 `runProcessors` 内部使用）。你也可以在启动时通过 `LoggerModule.forRoot({ processors })` 进行注册。

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## `ILogProcessor` 接口 {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

处理器仅包含一个 `process(log)` 方法，该方法返回转换后的日志对象，或者返回 `null`/`undefined` 以丢弃该记录（位于 `logger.types.ts` 中的 `ILogProcessor` 接口）。处理器按注册顺序执行；第一个返回 `null`/`undefined` 的处理器会短路后续处理，且不输出任何内容（`runProcessors`）。

## 脱敏处理 {#redaction}

脱敏处理有两条可行路径——请按需选择：

- **`redact` 选项（推荐用于简单的路径脱敏）。** 这是 Pino 自带的脱敏功能，在模块选项中配置，运行于热路径上 Pino 的序列化阶段。它经过了 Pino 优化，并支持 `*` 通配符和方括号表示法。详见下文。
- **处理器（用于任意转换/丢弃逻辑）。** 当你需要条件脱敏、跨字段逻辑、计算值或丢弃日志时，请使用 `ILogProcessor` 管道。内置的 `RedactionProcessor`（见下文）即为其简单用例。

### `redact`（Pino 原生） {#redact-pino-native}

设置 `redact` 模块选项。`LoggerService` 在构建根日志器时会将其直接转发给 Pino（位于 `LoggerService.initialize` 中的 `redact`）：

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

这是 Pino 自身的脱敏机制，因此：

- 它使用 **Pino 路径语法**，包括 `*` 通配符和方括号表示法（`headers["x-api-key"]`）。
- 匹配到的值默认会被替换为 `[Redacted]`。在 `ILoggerModuleOptions` 中，`redact` 的类型为 `string[]`——如果你需要自定义屏蔽文本或移除键，请使用自定义的 `ILogProcessor`（传入 Pino 的 `{ paths, censor, remove }` 对象形式需要显式类型转换）。
- 它运行在 Pino 的序列化阶段，位于实际的热路径上，对每一行日志生效——包括子日志器。

你也可以通过 `ConfigService` 在 `logger.redact` 键下提供该列表，`LoggerService` 会在启动时读取它（位于 `LoggerService.getConfiguration` 中）。**请为每个应用单独设置该列表**——Titan 默认不进行任何脱敏（`LoggerService.initialize` 中的 `redact: config.redact || []`），因为什么属于敏感信息取决于具体项目。

> **脱敏是一种纵深防御措施，而非主要控制手段。** 它用于兜底捕获意外漏出的字段，绝不意味着可以随意将机密信息写入日志。从一开始就不应把凭据传入日志调用中。

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` 是导出的类，并实现了 `ILogProcessor`。其构造函数接收一个**位置参数**形式的点分路径 `string[]`（而非选项对象），而 `process()` 会遍历每个路径，并将匹配到的叶子节点替换为字面量字符串 `'[REDACTED]'`。路径仅支持字面点分段——该类**不支持 `*` 通配符**（源码：`logger.module.ts` 中的 `RedactionProcessor`）：

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

通过 `forRoot({ processors })` 注册后，它**确实**会对日志进行脱敏——就像任何处理器一样运行在热路径上。对于普通的路径脱敏，请优先使用 Pino 的 `redact` 选项（它经过了 Pino 优化，并支持通配符和自定义屏蔽文本）；当你需要处理器管道的额外能力（条件逻辑、丢弃日志）时，再使用处理器。

## 其他日志塑形机制 {#other-shaping-mechanisms}

- **若要丰富**每一行日志的静态字段，你也可以使用 `base`（`forRoot({ base: { region, version } })`）或 `setContext(...)`，两者都会进入 Pino 的绑定（bindings）中——当字段为常量时，这比使用处理器更简洁。
- **若要添加每请求上下文**（如追踪 ID、用户 ID），请绑定一个**子日志器**——参见[子日志器](./child-loggers.md)。这是附加作用域级字段的惯用方式。
- **若要按日志级别过滤**，请设置日志级别（`forRoot({ level })` 或 `setLevel`）；Pino 会在序列化之前丢弃低于阈值的记录——对于纯粹按级别截断的场景，这比使用丢弃处理器开销更低。

## 美化输出 {#pretty-output}

面向人工阅读的开发环境输出属于 Pino 的职责，而非处理器。有关该模块的美化打印处理（通过 pino-pretty）以及如何选择 JSON 或美化输出，请参阅[日志概述](./overview.md)。

## 反模式 {#anti-patterns}

- **在只需按级别截断的场景使用丢弃处理器。** 若要抑制整个日志级别，请直接设置 `level`——Pino 会在序列化前丢弃低于阈值的记录，比运行一个返回 `null` 的处理器开销更低。
- **在 `process()` 中执行繁重操作。** 它会在每一行日志上运行（在级别过滤之后）。请保持其轻量高效；将耗时的日志投递工作卸载到[传输器](./transports.md)中，后者运行在热路径之外。
- **将脱敏作为唯一的隐私保护手段。** 它只是纵深防御措施。从一开始就不应记录机密信息。
- **使用处理器添加常量字段。** 静态值应放在 `base` 或 `setContext` 中；作用域级的值应放在子日志器上，而不是通过全局转换来添加。
