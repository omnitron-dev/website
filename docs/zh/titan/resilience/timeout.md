---
sidebar_position: 4
id: "zh/titan/resilience/timeout"
slug: "/zh/docs/titan/resilience/timeout"
title: "超时"
description: "有界调用 —— 每个外部依赖都需要设定截止时间。"
locale: "zh"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# 超时 {#timeout}

对外部依赖的每一次调用都应设置超时。没有超时限制的调用可能会无限期挂起，持续占用请求槽位、连接或工作线程。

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

`TimeoutOptions` 为 `{ timeout: number; errorMessage?: string }`（参见 `utils/resilience.ts`；可使用 `createTimeoutError(message)` 手动构建匹配的超时错误）。超时时，`withTimeout` 会以一个 `name` 为 `'TimeoutError'` 的 `Error` 拒绝（可通过 `e instanceof Error && isTimeoutError(e)` 检查）。一旦传入的 Promise 兑现（resolve）或拒绝（reject），其内部的截止时间定时器就会立即被清除，因此快速完成的调用不会留下悬空的定时器。

底层操作**不会**被自动取消 —— 请参见下文“取消操作”。

## `@Timeout` —— 装饰器 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` 导出了一个 `Timeout` 方法拦截器（默认 `ms: 5_000`，超时后抛出 `@omnitron-dev/titan/decorators` 中的 `TimeoutError` 类）：

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

将方法体包裹在超时控制中。与 `withTimeout` 类似，它不会取消底层操作。

## 取消操作 {#cancellation}

不取消底层操作的超时只是*忽略*结果 —— 操作仍会继续运行并占用资源。要实现协作式取消，请传入一个 `AbortSignal`：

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

对于不支持中止（abort）的库，该操作会在后台运行直至完成。无论如何，你的方法都会返回超时错误。

## 选择合适的超时时间 {#choosing-a-timeout}

超时时间应长于你预期的最差正常延迟，并留出一定余量：

| 操作类型 | 合理范围 |
| ------------------------------------------ | ----------------- |
| 缓存查询 | 100 ms |
| 集群内 RPC | 1–5 s |
| 外部 HTTP API | 5–30 s |
| 长耗时上游服务 | 60 s+ |

太短 → 正常的慢路径上会出现误报超时。
太长 → 当依赖挂起时会导致资源耗尽。

先进行测量；选择 p99.9 × 2 作为超时时间。

## 级联超时 {#cascading-timeouts}

调用链（你的服务 → A → B → C）上的超时时间取决于整条链中的*最小值*。如果内层的 C 超时为 30 s，而你的服务超时为 10 s，用户会在 10 s 时看到超时，而此时 C 仍在后台继续运行。

最佳实践：向下游传递截止时间（deadline）。让内层的超时时间比外层更短，并留出适当余量。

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

- **出站调用不设超时。** 分布式系统中最常见的生产环境缺陷。
- **所有地方使用相同的超时时间。** 给缓存查询设置 30 s 超时毫无意义；给长耗时上传设置 5 s 超时则会导致功能不可用。应根据具体操作进行匹配。
- **只设超时而不取消。** 框架层面返回了，但操作仍在继续运行，资源会不断累积。请使用中止信号（abort signal）。
- **捕获 `TimeoutError` 后继续执行。** 已超时的操作仍可能在后台完成。捕获后继续执行可能导致两条路径同时运行，从而产生重复的副作用。

→ 返回[弹性机制概览](./overview.md)。
