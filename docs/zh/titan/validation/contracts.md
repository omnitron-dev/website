---
sidebar_position: 2
id: "zh/titan/validation/contracts"
slug: "/zh/docs/titan/validation/contracts"
title: "契约"
description: "方法契约——将输入与输出 Schema 绑定为单一声明。"
locale: "zh"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# 契约 {#contracts}

`Contract` 为整个服务打包了按方法划分的输入/输出 Schema（以及可选的元数据）。`@Contract` 将其应用到服务**类**上，把每个方法名映射到对应的 `{ input, output, … }`。

## 基本形态 {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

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

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

每个 `MethodContract` 都可以声明 `input`、`output`、`errors`（类型为 `Record<httpStatus, ZodSchema>`）、`stream`、`options`（`ValidationOptions`）以及 `http` 扩展（`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`）。应用契约时会发生什么——`ValidationMiddleware` 会包装每个在契约中声明了 `input` 或 `output` 的方法（`src/validation/validation-middleware.ts`）：

1. **输入校验。** 在方法体执行之前，先使用该方法的 `input` 解析第一个参数。校验失败时抛出 `ValidationError`（状态码 422）。
2. **输出校验。** 在方法体执行之后，使用 `output` 解析返回值。校验失败时抛出同样的 `ValidationError`——输出校验与输入校验走相同的 `validateAsync` 路径。对于 `stream` 方法，每次产出的元素都会针对 `output` 进行校验。
3. **元数据暴露。** 装饰器将契约存储在反射元数据（`validation:contract`）中，并将其合并到服务的 `netron:service` 元数据里，以便客户端（以及 Omnitron 控制台）能够对其进行内省。

## 为什么使用契约，而不仅仅是 Schema {#why-contracts-not-just-schemas}

方法级的 `@Validate(mc)` 会就地校验单个方法。而类级的 `@Contract` 则在此基础上增加了：

- **整个服务共享一个契约对象。** 在单个映射中定义每个方法的 `input`/`output`，随处导入并在客户端复用。
- **边界处的输出校验。** 在返回值离开服务之前捕获“承诺返回 `User` 却返回了 `undefined`”之类的缺陷。（在开发环境和生产环境中均会运行——见下文。）
- **传输格式内省。** 由于契约存储在服务的元数据中，Omnitron 控制台可以为任意已注册的服务渲染它。
- **版本控制。** 契约可携带包含 `version` 在内的元数据，与服务版本并行存在。
- **按状态码划分的错误 Schema。** `MethodContract` 的 `errors` 映射会为该方法可能返回的每个 HTTP 状态码绑定一个 Zod Schema。

## 版本控制 {#versioning}

契约的 `version` 存放在其元数据中，独立于服务版本：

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

在跨独立部署的读取方和提供方发布或回滚响应 Schema 变更之前，请使用 `@omnitron-dev/titan/validation` 中的 `checkResponseCompatibility({ current, next })`（`ResponseSamples`、`ResponseOrder`、`ResponseCompatibility`）检查发布顺序：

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

每个样本在校验前都会通过 `structuredClone` 进行克隆，以确保 Schema 不会修改测试夹具；如果某个 Schema 拒绝其自身版本的样本，会立即抛出错误。请在发布门禁中使用 `result.rollout` 和 `result.rollback`，以确认必须先部署读取方还是提供方，或者某个变更是否处于 `blocked` 状态而需要分多步扩展。

## 预定义契约模板 {#predefined-contract-templates}

`Contracts` 命名空间内置了开箱即用的契约形态：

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

## 按状态码划分的错误 Schema {#per-status-error-schemas}

`MethodContract` 可以为每个状态码声明错误载荷（`errors` 字段的类型为 `Record<number, ZodSchema>`——即 HTTP 状态码 → 载荷 Schema）：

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

这些 Schema 是*针对你所抛出错误的类型化契约*，而非自动拦截器。请使用 `ContractError.create(contract, method, status, payload)` 抛出经契约校验的错误——它会查找对应方法与状态码的 Schema，并使用它解析 `payload`，从而让格式错误的错误载荷在源头快速失败：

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

`payload` 的静态类型会通过 `ContractTypes.Errors` 从契约中推断出来，因此未列出的状态码或与 Schema 不匹配的载荷都会导致编译时错误。

## 何时使用 `@Validate` 与 `@Contract` {#when-to-use-validate-vs-contract}

两个装饰器承载着**相同的 `MethodContract` 结构**——`@Validate` 接收单个 `MethodContract`，而 `@Contract` 接收它们的映射。因此，选择哪一个并不取决于你想要*哪些校验特性*（两者均支持 `input`、`output`、`errors`、`stream`、`options`）；而取决于 *Schema 存放在何处*，以及你是否需要一个单一的、具名的、支持版本控制且可内省的契约对象。

| 何时使用 `@Validate(mc)`（方法级）                  | 何时使用 `@Contract(c)`（类级）                 |
| --------------------------------------------------- | ----------------------------------------------- |
| 需要就地注解单个方法                                | 需要用一份契约覆盖多个方法                      |
| Schema 仅局部用于该方法                             | 需要单一的可复用契约对象                        |
| 不需要具名或带版本的契约                            | 契约结构稳定且值得进行版本管理                  |
| 契约覆盖面较小或属于临时用途                        | 需要由客户端或控制台对整个 API 进行内省         |

`@Validate` 是按方法应用的方法装饰器；`@Contract` 是服务范围的类装饰器。当两者同时存在时，方法级的 `@Validate` 会对对应方法优先生效（中间件会先于类契约检查 `validation:method`）。便捷别名 `@ValidateInput(schema)` 和 `@ValidateOutput(schema)` 对 `@Validate` 进行了封装，分别用于仅校验输入或仅校验输出的场景。

## 输出校验 {#output-validation}

当 `MethodContract` 声明了 `output` 时，返回值就会被校验（在开发环境和生产环境中均如此）。其开销很小但非零（每个对象约 ~1µs）。契约上没有内置的按环境切换的开关字段；如果性能分析表明该开销不可忽略，请自行控制（例如在非开发环境省略 `output`，或通过 `options` 配置）。输出校验可以捕获那些否则会作为不兼容传输格式的响应发布出去的缺陷。

## 反模式 {#anti-patterns}

- **在每个方法中内联定义 Schema。** 应当在一个地方（如 `schemas.ts` 文件中）定义一次 Schema 并导入使用。内联 Schema 会导致服务端与客户端之间出现定义漂移。
- **对每个方法的输出都进行校验。** 将输出 Schema 留给 `@Public` 方法。内部方法已由 TypeScript 提供类型约束，在那里进行运行时校验只会带来开销而无益处。
