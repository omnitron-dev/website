---
sidebar_position: 4
id: "zh/titan/resilience/timeout"
slug: "/zh/docs/titan/resilience/timeout"
title: "超时"
description: "有界调用——每个外部依赖都需要设置截止期限。"
locale: "zh"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# 超时 {#timeout}

每次对外部依赖的调用都应该设置超时。没有超时的调用可能会永久挂起，持续占用请求槽位、连接或工作线程。

## `withTimeout()` —— 函数 {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` 的类型为 `{ timeout: number; errorMessage?: string }`（参见 `utils/resilience.ts`；可使用 `createTimeoutError(operation, timeoutMs)` 手动构造匹配的超时错误）。超时时，`withTimeout` 会以一个 `name` 为 `'TimeoutError'` 的 `Error` 拒绝（可通过 `e instanceof Error && isTimeoutError(e)` 检查）。一旦输入的 Promise 兑现或拒绝，其内部的截止定时器会立即被清除，因此快速完成的调用不会留下挂起的定时器。

底层操作**不会**被自动取消——请参见下方的“取消”部分。

## `@Timeout` —— 装饰器 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` 导出了一个 `Timeout` 方法拦截器（默认 `ms: 5_000`，到期时抛出 `@omnitron-dev/titan/decorators` 的 `TimeoutError` 类）：

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

使用超时包装方法体。与 `withTimeout` 一样，它不会取消底层操作。

## 取消 {#cancellation}

不取消底层操作的超时仅仅是*忽略*了结果——该操作仍在继续运行并占用资源。若要实现协作式取消，请传入 `AbortSignal`：

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

对于不支持中止（abort）的库，操作会在后台运行直至完成。不过你的方法仍会返回超时错误。

## 选择超时时间 {#choosing-a-timeout}

超时时间应当大于预期的最差正常延迟，并留出余量：

| 操作 | 合理范围 |
| ------------------------------------------ | ----------------- |
| 缓存查询 | 100 ms |
| 集群内 RPC | 1–5 s |
| 外部 HTTP API | 5–30 s |
| 耗时较长的上游服务 | 60 s+ |

太短 → 正常的慢路径会出现误报超时。
太长 → 当依赖挂起时会导致资源耗尽。

先进行测量；建议将超时设为 p99.9 × 2。

## 级联超时 {#cascading-timeouts}

调用链（你的服务 → A → B → C）上的有效超时是整条链路上的*最小值*。如果内部的 C 设置了 30 s 超时，而你的服务设置了 10 s 超时，用户会在 10 s 时收到超时，而 C 仍会在后台继续运行。

常见模式：向下传递截止时间。让内层超时比外层超时更短，并留出一定余量。

## 检测超时 {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## 反模式 {#anti-patterns}

- **出站调用没有设置超时。** 这是分布式系统中最常见的生产故障。
- **所有地方使用相同的超时。** 对缓存查询设置 30 s 超时毫无意义；对大文件上传设置 5 s 超时则会直接失败。应根据具体操作进行匹配。
- **有超时但没有取消。** 框架返回了错误，但操作仍在继续运行，资源不断累积。请使用 abort 信号。
- **捕获 `TimeoutError` 后继续执行。** 已超时的操作仍可能在后台完成。捕获异常并继续执行可能会导致两条路径同时运行，从而产生重复的副作用。

→ 返回[韧性概览](./overview.md)。
