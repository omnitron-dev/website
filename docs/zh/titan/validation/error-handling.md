---
sidebar_position: 3
id: "zh/titan/validation/error-handling"
slug: "/zh/docs/titan/validation/error-handling"
title: "校验错误处理"
description: "校验失败时客户端会收到什么——以及如何自定义其格式。"
locale: "zh"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# 校验错误处理 {#validation-error-handling}

当校验失败时，框架会抛出一个 `ValidationError`。客户端通过网络会收到带有相同负载的同一个错误类。本页介绍该错误包含的内容，以及如何自定义面向客户端的错误格式。

## 默认错误结构 {#default-error-shape}

标准 `ValidationError`（来自 `@omnitron-dev/titan/errors`）继承自 `TitanError`，因此像其他错误一样带有 `code` / `httpStatus` / `details`。校验问题保存在 `details.errors` 中，每个问题的位置是一个**点分字符串 `path`**：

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

> 来自 `@omnitron-dev/titan/validation` 的轻量级 `ValidationError`（由 `ValidationEngine` 使用）有所不同：其中的 `code` 为字符串 `'VALIDATION_ERROR'`，`statusCode` 为 `422`，其 `toJSON()` 输出 `{ code, message, errors }`。两者都将问题暴露在 `errors` 数组中，而不是 `fields`。

状态码 `422` 遵循 REST 惯例，表示“语法有效但语义错误”。对于完全无法解析的请求（格式错误的 msgpack、未知服务），框架使用 `400`。

## 客户端侧 {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

该错误在网络传输中会保持原样——Netron 会序列化 `TitanError` 并将其重新还原为同一个类（该继承层次结构通过 `@omnitron-dev/netron-protocol` 共享），因此 `code`、`httpStatus` 和 `details` 都会完整保留。

:::caution{title="进程内双类陷阱"}
在**进程内**（Netron 网络传输反序列化之外）捕获校验错误时，`ValidationEngine`、`@Validate` 和 `@Contract` 抛出的是来自 `@omnitron-dev/titan/validation` 的轻量级 `ValidationError`——**而不是**来自 `@omnitron-dev/titan/errors` 的 `TitanError` 子类。在进程内使用来自 `/errors` 的类测试 `e instanceof ValidationError` 会返回 `false`；请从 `@omnitron-dev/titan/validation` 导入对应的 `ValidationError`，或检查 `e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`。
:::

## 结构化字段错误 {#structured-field-errors}

`validationErrors` 中的每一项（同样镜像于 `details.errors`）：

| 字段 | 类型 | 含义 |
| ---------- | ---------- | --------------------------------------------- |
| `path` | `string` | 指向错误字段的点分路径（`'address.zip'`） |
| `message` | `string` | 人类可读的消息（来自 Zod 或自定义覆盖） |
| `code` | `string` | Zod 问题代码（`invalid_format`、`too_small`） |
| `expected` | `unknown?` | 期望的值（适用时） |
| `received` | `unknown?` | 实际收到的值（适用时） |

`path` 是通过用 `.` 连接 Zod 问题路径构建的——因此嵌套字段的格式类似于 `'address.zip'`。前端表单可以直接使用它：

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## 自定义错误消息 {#customising-messages}

通过 Zod 设置单字段消息：

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

或者通过自定义错误映射进行全局设置：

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

标准 `ValidationError` 提供了用于常见格式和按字段查询的辅助方法：

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

（`getSimpleFormat` / `getDetailedFormat` 也非常适合直接放入 API 响应体中。）

## 校验错误与领域错误 {#validation-vs-domain-errors}

有两类错误很容易混淆：

- **`ValidationError`** — 输入不符合 schema。状态码为 422。客户端应修正输入。
- **冲突 / 领域错误** — 输入符合 schema 但无法应用（邮箱已被占用、订单已发货）。状态码为 409，通过 `Errors.conflict(...)`（带有 `ErrorCode.CONFLICT` 的 `TitanError`）或 `DomainError` 抛出。客户端应使用不同的输入重试，或展示领域提示信息。

请使用正确的错误类型。因“邮箱已被占用”而抛出 `ValidationError` 会向客户端传达“你的邮箱格式有误”，这是不正确的。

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

- **捕获 `ValidationError` 后再作为 `Error` 重新抛出。** 这会剥离结构化详细信息；客户端只会看到一个不透明的 500 错误。
- **在方法体中手动校验。** 这会抵消预编译校验器带来的性能优势，并导致 schema 重复。请使用 `@Validate` 或 `@Contract`。
- **将校验错误作为成功值返回。** 带有 `errors` 数组的 200 响应会迫使客户端同时检查 HTTP 状态码和响应体。请直接抛出错误，由框架负责标识失败。

→ 返回[校验概览](./overview.md)。

## 被拒绝的 HTTP 上传 {#rejected-http-uploads}

当声明长度或流式请求体超过 `maxRequestSize` 时，原生 Node HTTP 传输层会在调用服务之前返回一个带关联信息的 `413`。它会丢弃剩余输入而不会保留其数据块。发送拒绝响应后立即关闭套接字可能会重置仍在传输中的上传，导致客户端收到 `EPIPE` 或 `ECONNRESET`，而不是 HTTP 响应结果。因此，传输层会在执行请求的关闭操作前允许响应和请求方向完成传输。

被拒绝的上传仍受 `requestTimeout` 的限制；如果普通请求执行已显式禁用该超时，常规的 30 秒默认值仍会限制对被拒绝请求体的清理时间。永远不完成上传的客户端无法无限期地使该被拒绝的请求保持存活。准入限制与服务校验保持相互独立。
