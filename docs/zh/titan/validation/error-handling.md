---
sidebar_position: 3
id: "zh/titan/validation/error-handling"
slug: "/zh/docs/titan/validation/error-handling"
title: "验证错误处理"
description: "验证失败时客户端会看到什么——以及如何定制其结构。"
locale: "zh"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# 验证错误处理 {#validation-error-handling}

当验证失败时，框架会抛出 `ValidationError`。客户端通过网络会接收到携带相同载荷的同名错误类。本页介绍该错误中包含的内容，以及如何自定义面向客户端的错误结构。

## 默认错误结构 {#default-error-shape}

来自 `@omnitron-dev/titan/errors` 的标准 `ValidationError` 继承自 `TitanError`，因此与其他错误一样携带 `code`、`httpStatus` 和 `details`。验证问题存放在 `details.errors` 中，每个问题的位置均由**点分字符串 `path`** 表示：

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

> 来自 `@omnitron-dev/titan/validation`（由 `ValidationEngine` 使用）的轻量级 `ValidationError` 有所不同：其中的 `code` 为字符串 `'VALIDATION_ERROR'`，`statusCode` 为 `422`，且其 `toJSON()` 返回 `{ code, message, errors }`。两者都将问题暴露在 `errors` 数组中，而不是 `fields`。

状态码 `422` 遵循 REST 惯例，表示“语法正确但语义有误”。对于完全无法解析的请求（格式错误的 msgpack、未知服务），框架则使用 `400`。

## 在客户端 {#on-the-client-side}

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

该错误在网络传输过程中会被完整保留——Netron 会序列化 `TitanError` 并将其重新还原为相同的类（类层次结构通过 `@omnitron-dev/netron-protocol` 共享），因此 `code`、`httpStatus` 和 `details` 都会完好无损地保留下来。

## 结构化字段错误 {#structured-field-errors}

`validationErrors`（与 `details.errors` 中的内容一致）中的每一项都包含以下字段：

| 字段       | 类型       | 含义                                          |
| ---------- | ---------- | --------------------------------------------- |
| `path`     | `string`   | 出错字段的点分路径（`'address.zip'`）         |
| `message`  | `string`   | 人类可读的错误消息（来自 Zod 或自定义覆盖）   |
| `code`     | `string`   | Zod 问题代码（`invalid_format`、`too_small`） |
| `expected` | `unknown?` | 期望的类型或值（适用时提供）                  |
| `received` | `unknown?` | 实际收到的类型或值（适用时提供）              |

`path` 是通过用 `.` 连接 Zod 问题路径生成的——因此嵌套字段会表示为 `'address.zip'`。前端表单可以直接使用它：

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

通过 Zod 为单个字段设置消息：

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

或者通过自定义错误映射（error map）进行全局设置：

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

标准 `ValidationError` 提供了用于常见格式转换和按字段查询的辅助方法：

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

## 验证错误与领域错误 {#validation-vs-domain-errors}

有两类错误很容易混淆：

- **`ValidationError`** —— 输入不符合 schema 约束。状态码为 422。客户端应修正输入内容。
- **冲突 / 领域错误** —— 输入符合 schema 约束但无法执行（例如邮箱已被占用、订单已发货）。状态码为 409，通过 `Errors.conflict(...)`（带有 `ErrorCode.CONFLICT` 的 `TitanError`）或 `DomainError` 抛出。客户端应更换输入重试或展示业务提示信息。

请务必使用正确的错误类型。针对“邮箱已被占用”抛出 `ValidationError` 会向客户端传达“你的邮箱格式不正确”的错误信号，这是不恰当的。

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

- **捕获 `ValidationError` 并重新抛出为 `Error`。** 这会剥离结构化的错误详情，导致客户端只看到一个不透明的 500 错误。
- **在方法体中手动进行验证。** 这会抵消预编译验证器带来的性能优势，并导致 schema 重复定义。请使用 `@Validate` 或 `@Contract`。
- **将验证错误作为成功结果返回。** 带有 `errors` 数组的 200 响应会迫使客户端同时检查 HTTP 状态码和响应体。请直接抛出错误，由框架来标识请求失败。

→ 返回 [验证概述](./overview.md)。

## 被拒绝的 HTTP 上传 {#rejected-http-uploads}

当声明的内容长度或流式请求体超过 `maxRequestSize` 时，原生 Node HTTP 传输层会在调用服务之前返回对应的 `413` 响应，并丢弃剩余的输入数据而不会保留其数据块。如果在发送拒绝响应后立即关闭套接字，可能会重置仍在传输中的上传连接，从而导致客户端看到 `EPIPE` 或 `ECONNRESET` 而不是 HTTP 响应结果。因此，传输层会等待响应和请求两个方向都完成后，再执行所请求的关闭操作。

被拒绝的上传请求仍受 `requestTimeout` 限制；即使普通请求执行阶段显式禁用了该超时设置，常规的 30 秒默认值仍会限制被拒绝请求体的清理时长。永不完成上传的客户端无法使该被拒绝的请求无限期保持存活。准入限制与服务验证之间依然保持独立。
