---
sidebar_position: 3
id: "zh/titan/logging/processors"
slug: "/zh/docs/titan/logging/processors"
title: "日志处理器"
description: "ILogProcessor 处理管线（转换/丢弃、子记录器继承）及其与 Pino 原生脱敏功能（redact）的关系。"
locale: "zh"
canonicalId: "titan/logging/processors"
canonicalSha256: "3786fea705daab24"
---

# 日志处理器 {#log-processors}

请先了解：**处理器是一条运行在热路径上的函数式处理管线。**
每一个已注册的 `ILogProcessor` 都会在每条日志上执行——通过
Pino 的 `logMethod` 钩子触发，该钩子由根记录器**以及**所有子记录器继承。
每个处理器要么**转换**日志记录（返回修改后的对象），要么直接**丢弃**
该条日志（返回 `null`/`undefined`）。脱敏有两种可行路径：Pino 原生的
`redact` 选项（推荐用于简单的路径脱敏）以及
`RedactionProcessor`（用于任意转换/丢弃逻辑）。

## 处理管线的运行方式 {#how-the-pipeline-runs}

`LoggerService` 在构建根记录器时将该管线安装为 Pino 的 `logMethod` 钩子
（位于 `packages/titan/src/modules/logger/logger.service.ts` 中
`LoggerService.initialize` 的 `logMethod` 钩子）。由于该钩子挂载在根记录器上，
**所有子记录器都会继承它**——处理器对全局所有记录器生效，而不仅限于根记录器。

对于每次日志调用，该服务都会构造处理器可见的日志记录，
按顺序执行每个处理器，随后要么丢弃该日志，要么将
（可能经过转换的）字段转发回 Pino
（`LoggerService.runProcessors`）。记录的数据结构如下：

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

经过处理管线后，`level`/`time`/`msg` 会在实际调用前被剥离，
因为它们由 **Pino 托管**——Pino 会重新输出自己的对应值
（在 `runProcessors` 中实现）。顶层的 `Error` 会保留为原始对象，
以便 Pino 的原生错误序列化器继续生效
（同样位于 `runProcessors`）。

**快速路径。** 当未注册任何处理器时，该钩子仅执行一次
长度检查并直接透传（钩子中的 `processors.length === 0` 提前返回），
因此在常见情况下可保持 Pino 的原生开销——零额外成本。

**动态注册。** 处理器列表在**每条日志输出时按引用读取**，
因此在初始化之后调用 `LoggerService.addProcessor()` 会从下一条日志开始生效
（`LoggerService.addProcessor`，列表在 `runProcessors` 中被消费）。
你也可以在启动时通过 `LoggerModule.forRoot({ processors })` 进行注册。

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

处理器只包含一个 `process(log)` 方法，返回转换后的日志对象，
或返回 `null`/`undefined` 以丢弃该条记录
（`logger.types.ts` 中的 `ILogProcessor` 接口）。处理器按注册顺序执行；
第一个返回 `null`/`undefined` 的处理器会短路跳过后续处理器，
且不输出任何日志（`runProcessors`）。

## 脱敏 {#redaction}

脱敏有两种可行路径——请按需选择：

- **`redact` 选项（推荐用于简单的路径脱敏）。** Pino 自带的脱敏机制，
  在模块选项中配置，并在热路径上的 Pino 序列化阶段执行。它针对 Pino 进行了优化，
  支持 `*` 通配符和方括号表示法。详见下文。
- **处理器（用于任意转换/丢弃逻辑）。** 当你需要条件脱敏、
  跨字段逻辑、计算值或丢弃日志时，请使用 `ILogProcessor` 管线。
  内置的 `RedactionProcessor`（见下文）即为其简单示例。

### `redact`（Pino 原生） {#redact-pino-native}

设置 `redact` 模块选项。`LoggerService` 在构建根记录器时会将其直接透传给
Pino（`LoggerService.initialize` 中的 `redact`）：

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

由于这是 Pino 原生的脱敏机制，因此：

- 它使用 **Pino 路径语法**，包括 `*` 通配符和方括号表示法
  （`headers["x-api-key"]`）。
- 默认情况下，匹配到的值会被替换为 `[Redacted]`；Pino 也支持
  通过对象形式（`{ paths, censor, remove }`）将其替换为自定义遮蔽值，
  或完全移除对应键。
- 它在 Pino 的序列化阶段执行，作用于真正的热路径，
  涵盖每一条日志——包括子记录器。

你也可以通过 `ConfigService` 在 `logger.redact` 键下提供该列表，
`LoggerService` 会在启动时读取它（位于 `LoggerService.getConfiguration`）。
**请为每个应用单独配置该列表**——Titan 默认不对任何内容进行脱敏
（`LoggerService.initialize` 中的 `redact: config.redact || []`），
因为敏感字段的界定因项目而异。

> **脱敏是纵深防御措施，而非主要控制手段。** 它用于兜底捕获
> 意外漏出的字段，而绝非允许记录敏感信息的借口。
> 首先就不应将凭据传入日志调用中。

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` 已导出并实现了 `ILogProcessor`。它的构造函数接收一个
**位置参数**，即由点分路径组成的 `string[]`（而非选项对象）；
`process()` 会遍历每条路径，并将匹配到的叶节点替换为字面量字符串 `'[REDACTED]'`。
路径仅支持字面点分段——该类**不支持 `*` 通配符**
（源码：`logger.module.ts` 中的 `RedactionProcessor`）：

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

通过 `forRoot({ processors })` 注册后，它**确实**会对日志进行脱敏——
就像其他处理器一样运行在热路径上。对于普通的路径脱敏，
建议优先使用 Pino 的 `redact` 选项（针对 Pino 优化且支持通配符/自定义遮蔽值）；
仅当需要处理器管线的额外能力（如条件逻辑、丢弃日志）时，再选用处理器。

## 其他日志塑形机制 {#other-shaping-mechanisms}

- **若要为每条日志补充静态字段**，你也可以使用 `base`
  （`forRoot({ base: { region, version } })`）或 `setContext(...)`，
  二者都会写入 Pino 的 bindings 中——当字段值固定不变时，
  这比编写处理器更加简洁轻量。
- **若要添加单次请求上下文**（如 trace ID、user ID），请绑定一个**子记录器**
  ——参见[子记录器](./child-loggers.md)。这是附加作用域级字段的惯用方式。
- **若要按日志级别过滤**，请设置日志级别（`forRoot({ level })` 或
  `setLevel`）；Pino 会在序列化之前丢弃低于阈值的记录——
  对于纯粹的级别过滤而言，这比使用丢弃型处理器开销更低。

## 格式化输出 {#pretty-output}

面向开发者的可读输出属于 Pino 的职责，而非处理器的职责。有关该模块的
格式化打印处理（通过 pino-pretty）以及 JSON 与格式化输出之间的选择方式，
请参阅[日志概述](./overview.md)。

## 反模式 {#anti-patterns}

- **在只需按级别过滤的场景下使用丢弃型处理器。** 若要抑制整个级别的日志，
  请设置 `level`——Pino 会在序列化之前丢弃低于阈值的记录，
  比运行返回 `null` 的处理器开销更低。
- **在 `process()` 中执行耗时操作。** 该方法会在每条日志上运行（在级别过滤之后）。
  请保持其轻量高效；将高开销的日志投递工作卸载到运行在非热路径上的
  [传输器](./transports.md)中。
- **将脱敏作为唯一的隐私防护手段。** 脱敏只是纵深防御。
  从源头上就不要将敏感信息写入日志。
- **为常量字段编写处理器。** 静态值应放在 `base` 或 `setContext` 中；
  作用域级的值应放在子记录器上，而不是使用全局转换器。
