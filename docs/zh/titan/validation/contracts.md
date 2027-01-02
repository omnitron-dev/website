---
sidebar_position: 2
id: "zh/titan/validation/contracts"
slug: "/zh/docs/titan/validation/contracts"
title: "契约"
description: "方法契约 — 将输入与输出 schema 绑定为单一声明。"
locale: "zh"
canonicalId: "titan/validation/contracts"
canonicalSha256: "e53df0dfc3e42e68"
---

# 契约 {#contracts}

`Contract` 为整个服务按方法打包输入/输出 schema（以及可选元数据）。`@Contract` 将其应用于服务**类**，并将每个方法名映射到其 `{ input, output, … }`。

## 基本结构 {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="在 WebSocket / TCP / Unix 上需注意装饰器顺序"}
TypeScript 按自下而上的顺序执行类装饰器，且 `@Contract` 仅在 `'netron:service'` 元数据已存在时才合并进其中。将 `@Contract(...)` 放在 `@Service(...)` **下方**会导致 `@Service` 用 `contract: undefined` 覆盖 `'netron:service'`：HTTP 会回退到 `'validation:contract'`，但 WebSocket、TCP 和 Unix（`RemotePeer`）仅读取 `stub.definition.meta`，从而会静默跳过校验。请始终将 `@Contract(...)` 放在 `@Service(...)` **上方**，或直接传入 `@Service({ name, version, contract })`。
:::

每个 `MethodContract` 都可以声明 `input`、`output`、`errors`（类型为 `Record<httpStatus, ZodSchema>`）、`stream`、`options`（`ValidationOptions`）以及 `http` 扩展（`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`）。`v0.4.48` 中的运行时强制校验分为两层：

1. **Netron RPC 自动输入校验（`validateMethodInput`）。** 在每次传入的 HTTP、WebSocket、TCP 和 Unix RPC 调用中，Netron 都会在调用处理函数之前，根据方法的 `input` schema 解析第一个参数。校验失败时将抛出带有 `ErrorCode.INVALID_ARGUMENT` 的 `TitanError`（状态码 `400`，仅当 `NODE_ENV === 'development'` 时才包含 `details.fields`）。Netron **不会**自动执行 `output` 或 `stream` 校验。
2. **完整的 `ValidationMiddleware` 强制校验（`applyToInstance` / `wrapService`）。** 使用来自 `@omnitron-dev/titan/validation` 的 `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（或 `wrapService(instance, UsersContract)`）包装服务实例后，将强制执行 `input`、`output` 和 `stream` 分块校验（而 `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` 会强制执行方法级 `@Validate` 装饰器），校验失败时抛出 `ValidationError`（状态码 `422`）。
3. **服务端元数据暴露。** `@Contract` 将契约存储在 `validation:contract` 中，并将其合并进 `netron:service` 以供服务端分发和 HTTP OpenAPI 生成使用。由于 Zod schema 无法通过 msgpack 序列化，`publicServiceMetadata` 会在通过二进制 Netron 传输层发送服务定义之前显式剥离 `contract`。

## 为什么使用契约，而不仅仅是 schema {#why-contracts-not-just-schemas}

方法级 `@Validate(mc)` 会就地为单个方法记录供 `ValidationMiddleware` 使用的元数据。而类级 `@Contract` 还增加了以下能力：

- **Netron RPC 自动输入校验。** 直接接入 HTTP、WebSocket、TCP 和 Unix 分发流程，无需手动包装实例。
- **面向整个服务的统一契约对象。** 在单个映射中定义每个方法的 `input`/`output`，随处导入并在客户端复用。
- **通过 `ValidationMiddleware` 实现可选的输出校验。** 当通过 `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（或 `wrapService(instance, contract)`）包装时，可在返回值离开服务前捕获“承诺返回 `User` 却返回了 `undefined`”这类缺陷。
- **服务端 OpenAPI 与自省元数据。** 存储在服务端的服务定义上（由于 Zod schema 无法通过 msgpack 序列化，二进制 Netron 传输定义会将其剥离）。
- **版本控制。** 契约会在其元数据中携带包含 `version` 在内的信息，与服务版本并存。
- **按状态码划分的错误 schema。** `MethodContract` 的 `errors` 映射会为该方法可能返回的每个 HTTP 状态码绑定一个 Zod schema。

## 版本控制 {#versioning}

契约的 `version` 位于其元数据中，独立于服务版本：

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## 响应发布兼容性（`checkResponseCompatibility`） {#response-rollout-compatibility}

在跨独立部署的读取方和提供方发布或回滚响应 schema 变更之前，请使用来自 `@omnitron-dev/titan/validation` 的 `checkResponseCompatibility({ current, next })`（`ResponseSamples`、`ResponseOrder`、`ResponseCompatibility`）检查发布顺序：

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

在校验之前，每个样本都会通过 `structuredClone` 进行克隆，以确保 schema 无法修改测试夹具；如果某个 schema 拒绝了其自身版本的样本，将会立即抛出错误。请在发布门禁中使用 `result.rollout` 和 `result.rollback` 来确认必须先部署读取方还是提供方，或者变更是否被判定为 `blocked` 而需要多阶段扩展。

## 预定义契约模板 {#predefined-contract-templates}

`Contracts` 命名空间提供了开箱即用的模板结构：

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

对于完全自定义的契约，还可以使用流式的 `contractBuilder()`：`contractBuilder().method(name, mc).withMetadata({ … }).build()`。

## 按状态码划分的错误 schema {#per-status-error-schemas}

`MethodContract` 可以为每个状态码声明错误负载（`errors` 字段类型为 `Record<number, ZodSchema>` — HTTP 状态码 → 负载 schema）：

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

这些 schema 是*用于你所抛出错误的类型化契约*，而不是自动拦截器。使用 `ContractError.create(contract, method, status, payload)` 抛出受契约校验的错误 — 它会查找对应方法与状态码的 schema 并据此解析 `payload`，从而让格式错误的负载在源头快速失败：

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

`payload` 的静态类型会通过 `ContractTypes.Errors` 从契约中推导出来，因此未列出的状态码或与 schema 不匹配的负载都会触发编译期错误。

## 何时使用 `@Validate` 与 `@Contract` {#when-to-use-validate-vs-contract}

两个装饰器承载着**相同的 `MethodContract` 结构** — `@Validate` 接收单个 `MethodContract`，而 `@Contract` 接收它们的映射。不过在 `v0.4.48` 中，只有类级的 **`@Contract`** 会由 Netron RPC 分发自动强制执行（且仅针对 `input`）；方法级的 **`@Validate`**、`@ValidateInput`、`@ValidateOutput` 以及 `output`/`stream` 检查都需要使用 `new ValidationMiddleware(new ValidationEngine())`（`applyToInstance` / `wrapService` / `wrapMethod`）进行包装。

| 何时使用 `@Validate(mc)`（方法级）… | 何时使用 `@Contract(c)`（类级）… |
| --------------------------------------------------- | ----------------------------------------------- |
| 需要使用 `ValidationMiddleware` 包装服务 | 需要 Netron RPC 自动执行输入校验 |
| 希望就地注解单个方法 | 希望用一份契约覆盖多个方法 |
| schema 仅局部用于该方法 | 需要一份可复用、带版本控制的单一契约 |
| 同时需要 `output` 或 `stream` 校验 | 需要服务端 HTTP OpenAPI 元数据 |

`@Validate` 是按方法使用的装饰器；`@Contract` 是服务范围的类装饰器。当 `ValidationMiddleware` 运行且两者同时存在时，该方法会以方法级 `@Validate` 为准（中间件会先于类契约检查 `validation:method`）。便捷别名 `@ValidateInput(schema)` 和 `@ValidateOutput(schema)` 封装了 `@Validate`，分别用于仅校验输入和仅校验输出的场景。

## 输出校验 {#output-validation}

当 `MethodContract` 声明了 `output` **且**服务使用 `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（或 `wrapService(instance, contract)`）包装时，返回值会接受校验（开发环境和生产环境均会执行；Netron RPC 分发本身仅校验 `input`）。其开销很小但并非为零（每个对象约 ~1µs）。契约上没有内置按环境切换的开关字段；如果性能剖析表明确有必要，请自行控制（例如在非开发环境省略 `output`，或通过 `options` 控制）。输出校验可以拦截那些否则会作为与传输协议不兼容的响应发布的缺陷。

## 反模式 {#anti-patterns}

- **在每个方法中内联 schema。** 应集中定义一次 schema（例如放在 `schemas.ts` 文件中）并导入使用。内联 schema 会导致服务端与客户端之间产生漂移。
- **校验每个方法的输出。** 应将输出 schema 保留给 `@Public` 方法使用。内部方法已由 TypeScript 提供类型约束，在那里进行运行时校验只会带来额外开销而无实质收益。
