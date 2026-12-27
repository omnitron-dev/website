---
sidebar_position: 1
id: "zh/titan/validation/overview"
slug: "/zh/docs/titan/validation/overview"
title: "校验"
description: "在服务边界处进行基于 Schema 的输入校验。"
locale: "zh"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# 校验 {#validation}

服务的职责之一是能够信任其接收到的输入。为此，框架需要明确输入应当具备的*结构形状*。Titan 的校验系统在服务边界处使用 Zod Schema——声明式、快速且类型安全。

## Titan 会校验哪些内容 {#what-titan-validates}

默认情况下，**仅校验你显式要求校验的内容**。Titan 不会自动校验每一个参数——否则即使类型系统已经提供了保障，也会迫使每个方法都必须编写 Schema。

适合进行校验的边界如下：

| 边界                                                     | 是否校验 |
| -------------------------------------------------------- | -------- |
| 由 Netron 客户端调用的 `@Public` 方法                    | 是       |
| 由进程内另一个 `@Service` 调用的内部方法                 | 可选     |
| 类内部的私有辅助方法                                     | 否       |
| 构造函数参数                                             | 否       |

基本原则是：在*信任边界*处进行校验。`@Public` 方法是典型的信任边界；通过网络传输过来的数据在依据 Schema 解析之前都是不可信的。

## 最简示例 {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate` 会根据 `input` 校验方法的**第一个参数**。对于常见场景，也可以使用简写装饰器 `@ValidateInput(schema, options?)` 和 `@ValidateOutput(schema, options?)`。

只有在输入通过校验时，`create` 的方法体才会执行。否则，调用方会收到一个带类型的 `ValidationError`，其中包含 Schema 生成的字段级错误信息。

## 校验的执行流程 {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

校验作为 Netron 调用分发的一部分，在方法体**之前**执行：

1. 传输层接收字节流。
2. msgpack 将其解码为调用的参数对象。
3. `@Validate({ input })`（或类级别的 `@Contract`）使用 Schema 校验方法的第一个参数。
4. 校验成功：解析（以及可能经过转换）后的值会替换原始输入，方法体随后使用这个可信的值运行。
5. 校验失败：向客户端返回 `ValidationError`，方法体不会执行。

Schema 会在装饰器求值阶段**预编译**，而不是在每次调用时重新编译。对于常见 Schema，每次调用的校验开销仅为微秒级。

## 可表达的校验规则 {#what-you-can-express}

Zod 为你提供了完整的工具集：

- 原始类型（`string`、`number`、`boolean`、`date`）。
- 复合类型（`object`、`array`、`tuple`、`union`、`intersection`）。
- 细化约束（`min`、`max`、`regex`、`email`、自定义谓词）。
- 数据转换（`trim`、`toLowerCase`、自定义映射）。
- 可辨识联合类型（`z.discriminatedUnion`）。
- 递归 Schema（`z.lazy`）。
- 品牌类型（`.brand<'UserId'>`）。

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

方法体中所见到的输入类型即为 TypeScript 类型 `z.infer<typeof OrderSchema>`。

## 校验结果选项 {#validation-result-options}

校验行为由契约的 `options`（`ValidationOptions`）控制。其中 `mode` 字段决定如何处理未知键：

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

其他 `ValidationOptions` 还包括 `abortEarly`、`coerce`、`errorFormat`（`'simple' | 'detailed'`）、`errorMap` 以及 `cacheValidators`。具体默认行为取决于 Schema 本身（普通的 `z.object` 除非显式调用 `.strict()` 或 `.passthrough()`，否则会剔除未知键）；对于生产环境 API，建议显式指定。

## 延伸阅读 {#read-on}

| 页面                                              | 适用场景                                       |
| ------------------------------------------------- | ---------------------------------------------- |
| [契约](./contracts.md)                            | 将每个方法的输入与输出 Schema 定义为契约       |
| [错误处理](./error-handling.md)                   | 了解校验失败时客户端会收到什么响应             |
