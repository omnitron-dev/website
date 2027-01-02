---
sidebar_position: 1
id: "zh/titan/validation/overview"
slug: "/zh/docs/titan/validation/overview"
title: "校验"
description: "服务边界处基于 Schema 的输入校验。"
locale: "zh"
canonicalId: "titan/validation/overview"
canonicalSha256: "9a2e8d464d062b81"
---

# 校验 {#validation}

服务必须能够信任其输入。为此，框架需要知道输入应当具备的*数据结构*。Titan 的校验系统在服务边界处使用 Zod Schema——声明式、高速且类型安全。

## Titan 校验哪些内容 {#what-titan-validates}

默认情况下，**仅校验你显式要求校验的内容**。Titan 不会自动校验所有参数——否则即使类型系统已经提供了保障，也会强迫每个方法都定义一套 Schema。

适合进行校验的位置：

| 边界                                             | 是否校验 |
| ------------------------------------------------ | -------- |
| 从 Netron 客户端调用的 `@Public` 方法            | 是       |
| 进程内从另一个 `@Service` 调用的内部方法         | 可选     |
| 类内部的私有辅助方法                             | 否       |
| 构造函数参数                                     | 否       |

通用原则是：在*信任边界*进行校验。`@Public` 方法是最典型的信任边界；经由网络传输的数据在依据 Schema 完成解析之前都是不可信的。

## 最小示例 {#the-minimal-example}

Netron RPC 自动分发会校验通过类级 `@Contract(...)` 声明的 **`input` Schema**，该装饰器需放置在 `@Service(...)` **上方**（或通过 `@Service({ name, version, contract })` 传入）：

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

当 Netron RPC 调用中的 `@Contract` 自动输入校验失败时，方法体不会执行，且 Netron 会抛出错误码为 `INVALID_ARGUMENT`（`400`）的 `TitanError`；为避免泄露 Schema，字段级错误详情仅在 `NODE_ENV === 'development'` 时包含在内。

### 方法级 `@Validate` 与 `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

方法装饰器 `@Validate({ input?, output?, options? })`、`@ValidateInput(schema, options?)` 和 `@ValidateOutput(schema, options?)` 会在方法上记录校验元数据，但**在 `v0.4.47` 中，Netron RPC 分发不会自动调用 `ValidationMiddleware`**。要强制执行 `@Validate`、`@ValidateInput`、`@ValidateOutput` 或契约的 `output` / `stream` 校验（失败时抛出状态码为 `422` 的 `ValidationError`），请从 `@omnitron-dev/titan/validation` 构造 `new ValidationMiddleware(new ValidationEngine())`，并调用 `applyToInstance(instance)` / `wrapService(instance, contract)`（对于仅使用 `@Validate` 的方法，可调用 `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`）：

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## 校验如何运行 {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

对于 Netron RPC 自动分发：

1. 传输层接收字节流。
2. msgpack 将其解码为调用的参数列表。
3. Netron 查找该方法的类级 `@Contract` 条目（`validateMethodInput`），并使用 `contract.input` 解析第一个参数。
4. 成功时：将解析后的值传入方法体。
5. 失败时：Netron 抛出 `TitanError`（`ErrorCode.INVALID_ARGUMENT` / `400`）。方法体不会执行。

如果还希望运行 `@Validate` 装饰器、`output` Schema 或 `stream` 分块校验，请使用 `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（或 `wrapService(instance, contract)` / `wrapMethod(...)`）包装服务——该包装器会在方法体执行前后进行校验，并在失败时抛出 `ValidationError`（`422`）。`ValidationEngine` 会在首次使用后无条件缓存已编译的校验器。

## 可表达的校验规则 {#what-you-can-express}

Zod 为你提供了完整的工具集：

- 基本类型（`string`、`number`、`boolean`、`date`）。
- 复合类型（`object`、`array`、`tuple`、`union`、`intersection`）。
- 约束校验（`min`、`max`、`regex`、`email`、自定义断言）。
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

TypeScript 类型 `z.infer<typeof OrderSchema>` 即为方法体内部接收到的参数类型。

## 校验结果选项 {#validation-result-options}

校验行为由契约的 `options`（`ValidationOptions`）控制。其中的 `mode` 字段决定了如何处理未知键：

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

其他生效的 `ValidationOptions` 字段包括 `abortEarly`、`coerce` 和 `errorFormat`（`'simple' | 'detailed'`）。在 `v0.4.47` 中，`cacheValidators`、`lazyCompilation` 以及单次调用的 `errorMap` 虽然存在于类型定义中，但在运行时无效（no-op）——已编译的校验器会无条件缓存，且自定义错误映射必须通过 `z.setErrorMap(...)` 全局注册。未知键的默认处理行为取决于具体 Schema（普通的 `z.object` 会剥离未知键，除非应用了 `.strict()` / `.passthrough()`）；在生产环境的 API 中，建议显式指定该行为。

## 延伸阅读 {#read-on}

| 页面                              | 何时阅读                                     |
| --------------------------------- | -------------------------------------------- |
| [契约](./contracts.md)            | 将每个方法的输入与输出 Schema 作为契约定义   |
| [错误处理](./error-handling.md)   | 校验失败时客户端会收到什么响应               |
