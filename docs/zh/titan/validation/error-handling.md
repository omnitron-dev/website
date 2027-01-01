---
sidebar_position: 3
id: "zh/titan/validation/error-handling"
slug: "/zh/docs/titan/validation/error-handling"
title: "校验错误处理"
description: "校验失败时客户端会收到什么——以及如何自定义其格式。"
locale: "zh"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# 校验错误处理 {#validation-error-handling}

根据所执行的层不同，校验失败会呈现为以下两种错误形态之一：

- **Netron RPC `@Contract` 自动输入校验（`validateMethodInput`）** 会抛出 `TitanError`，其中 `code` 为 `ErrorCode.INVALID_ARGUMENT`（`400`），`message` 为 `'Input validation failed'`，并且**仅**在 `NODE_ENV === 'development'` 时填充 `details.fields`（生产环境中仅返回最精简的详细信息，以防泄露 Schema 结构）。
- **`ValidationEngine` / `ValidationMiddleware`（显式包装 `@Validate` 或 `@Contract`）** 会抛出 `ValidationError`（状态码 `422`），并附带按字段划分的结构化错误信息。

本页介绍这两种错误形态，以及如何自定义面向客户端的校验提示消息。

## 默认错误形态 {#default-error-shape}

### Netron RPC `@Contract` 自动校验失败（`400 INVALID_ARGUMENT`） {#automatic-netron-rpc-contract-failure-400-invalidargument}

当 Netron 内置的 RPC 分发器拒绝无效的 `@Contract` `input` 参数时，客户端收到的是 `TitanError`（`400`），而不是 `ValidationError`（`422`）：

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### 来自 `@omnitron-dev/titan/errors` 和 `ValidationMiddleware` 的 `ValidationError`（`422`） {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

规范的 `ValidationError`（来自 `@omnitron-dev/titan/errors`）继承自 `TitanError`，因此与其它错误一样带有 `code` / `httpStatus` / `details`。校验问题列表存放在 `details.errors` 中，每个问题的位置均以**点分隔字符串 `path`** 表示：

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> 来自 `@omnitron-dev/titan/validation`（由 `ValidationEngine` 使用）的轻量级 `ValidationError` 有所不同：在其中，`code` 是字符串 `'VALIDATION_ERROR'`，`statusCode` 是 `422`，且其 `toJSON()` 输出 `{ code, message, errors }`。两者都将问题列表暴露在 `errors` 数组下，而非 `fields`。

状态码 `422` 遵循 REST 惯例，表示“语法有效但语义有误”。对于根本无法解析的请求（格式错误的 msgpack、未知服务），框架则使用 `400`。

## 在客户端处理 {#on-the-client-side}

请同时检查 `ValidationError`（`422`，当你的服务抛出规范的 `ValidationError` 或使用 `ValidationMiddleware` 包装时）和 `ErrorCode.INVALID_ARGUMENT`（`400`，当 Netron 的自动 `@Contract` 输入检查拒绝调用时）：

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

当服务抛出 `@omnitron-dev/titan/errors` 中的规范 `ValidationError`（或 Netron 自动 `@Contract` 检查抛出的 `TitanError`）时，Netron 会序列化该 `TitanError`，并在二进制对端重新水合（rehydrate）它（在 HTTP 上则映射为 HTTP 状态码 + JSON 响应体），同时保留 `code`、`httpStatus` 和 `details`。

:::caution{title="进程内双类陷阱"}
当在**进程内**捕获来自 `ValidationEngine` 或 `ValidationMiddleware`（包装 `@Validate` / `@Contract`）的校验错误时，抛出的对象是来自 `@omnitron-dev/titan/validation` 的轻量级 `ValidationError`——**而不是**来自 `@omnitron-dev/titan/errors` 的 `TitanError` 子类。在进程内使用 `/errors` 中的类执行 `e instanceof ValidationError` 会返回 `false`；请从 `@omnitron-dev/titan/validation` 导入对应的 `ValidationError`，或检查 `e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`。
:::

## 结构化字段错误 {#structured-field-errors}

`validationErrors` 中的每一项（同样镜像在 `details.errors` 中）：

| 字段 | 类型 | 含义 |
| ---------- | ---------- | --------------------------------------------- |
| `path` | `string` | 指向错误字段的点分隔路径（`'address.zip'`） |
| `message` | `string` | 人类可读的提示消息（来自 Zod 或自定义覆盖） |
| `code` | `string` | Zod 问题代码（`invalid_format`、`too_small`） |
| `expected` | `unknown?` | 期望的值（适用时提供） |
| `received` | `unknown?` | 实际收到的值（适用时提供） |

`path` 通过用 `.` 连接 Zod 的 issue path 构建而成——因此嵌套字段会表示为类似 `'address.zip'` 的形式。前端表单可以直接使用它：

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## 自定义消息 {#customising-messages}

通过 Zod 为单个字段设置消息：

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

或者通过自定义 error map 进行全局设置：

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## 转换为客户端格式 {#translating-to-client-formats}

规范的 `ValidationError` 提供了用于常见格式和按字段查询的辅助方法：

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

（`getSimpleFormat` / `getDetailedFormat` 也同样适合直接放入 API 响应体中。）

## 校验错误与领域错误 {#validation-vs-domain-errors}

以下两类错误很容易混淆：

- **`ValidationError`** —— 输入不符合 Schema。状态码 422。客户端应当修正输入。
- **冲突 / 领域错误** —— 输入符合 Schema，但无法应用（邮箱已被占用、订单已发货）。状态码 409，通过 `Errors.conflict(...)`（一个带有 `ErrorCode.CONFLICT` 的 `TitanError`）或 `DomainError` 抛出。客户端应当更换输入重试，或展示领域提示信息。

请选用正确的错误类型。为“邮箱已被占用”抛出 `ValidationError` 会告知客户端“你的邮箱格式有误”，这是不对的。

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## 反模式 {#anti-patterns}

- **捕获 `ValidationError` 后将其重新包装为 `Error` 抛出。** 这会剥离结构化详细信息，导致客户端收到一个不透明的 500 错误。
- **在方法体中手动进行校验。** 这会抵消预编译校验器的性能优势，并使 Schema 定义重复。请使用 `@Validate` 或 `@Contract`。
- **将校验错误作为成功返回值返回。** 在 200 响应中附带 `errors` 数组会迫使客户端同时检查 HTTP 状态码和响应体。请直接抛出错误，让框架来标识失败。

→ 返回 [校验概览](./overview.md)。

## 被拒绝的 HTTP 上传 {#rejected-http-uploads}

当声明的长度或流式请求体超过 `maxRequestSize` 时，原生 Node HTTP 传输层会在调用服务之前返回一个关联的 `413` 响应。它会丢弃剩余的输入数据，而不会保留其中的数据块。如果在发送拒绝响应后立即关闭套接字，可能会重置仍在进行中的上传，从而导致客户端看到 `EPIPE` 或 `ECONNRESET`，而不是 HTTP 响应结果。因此，传输层会在执行请求的关闭操作之前，允许响应和请求两个方向完成收尾。

被拒绝的上传仍然受 `requestTimeout` 约束；如果常规请求执行显式禁用了该超时，默认的常规 30 秒超时仍会限制被拒绝请求体的清理时长。未能完成上传的客户端无法使该被拒绝的请求无限期保持存活。准入限制与服务校验彼此保持独立。
