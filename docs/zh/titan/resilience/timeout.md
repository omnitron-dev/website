---
sidebar_position: 4
id: "zh/titan/resilience/timeout"
slug: "/zh/docs/titan/resilience/timeout"
title: "超时控制"
description: "有界调用——每个外部依赖都需要设定截止时间。"
locale: "zh"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# 超时控制 {#timeout}

对外部依赖的每次调用都应该设置超时。没有超时的调用可能会无限期挂起，持续占用请求槽位、连接或工作线程。

## `withTimeout()` — 函数 {#withtimeout--the-function}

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

`TimeoutOptions` 的类型为 `{ timeout: number; errorMessage?: string }`（见 `utils/resilience.ts`）。超时发生时，`withTimeout` 会以一个 `name` 为 `'TimeoutError'` 的 `Error` 拒绝（可使用 `isTimeoutError(e)` 进行判断）。一旦传入的 Promise 完成（resolve）或拒绝（reject），其内部截止计时器就会立即清除，因此快速完成的调用不会留下挂起的计时器。

底层操作**不会**被自动取消——请参阅下文的“取消机制”。

## `@Timeout` — 装饰器 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` 导出了一个 `Timeout` 方法拦截器：

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

用超时控制包裹方法体。与 `withTimeout` 相同，它不会取消底层操作。

## 取消机制 {#cancellation}

不取消底层操作的超时仅仅是*忽略*结果——操作仍会继续运行并占用资源。若需协作式取消，请传入 `AbortSignal`：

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

对于不支持中止信号的库，该操作会在后台继续执行直至完成；而你的方法仍会直接返回超时错误。

## 选择合适的超时时间 {#choosing-a-timeout}

超时时间应大于预期的最坏正常延迟，并留出一定余量：

| 操作类型           | 合理范围 |
| ------------------ | -------- |
| 缓存查询           | 100 ms   |
| 集群内 RPC         | 1–5 s    |
| 外部 HTTP API      | 5–30 s   |
| 耗时较长的上游服务 | 60 s+    |

过短 → 正常慢路径上会频繁出现误超时。
过长 → 依赖项挂起时会导致资源耗尽。

先进行测量；再按 p99.9 × 2 来选定超时时间。

## 级联超时 {#cascading-timeouts}

调用链（你的服务 → A → B → C）上的有效超时时间取决于链路中的*最小值*。如果内层服务 C 的超时为 30 s，而你的服务超时为 10 s，用户会在 10 s 后看到超时，但 C 仍在后台继续运行。

推荐模式：向下传递截止时间。让内层超时比外层超时更短，并保留一定余量。

## 检测超时 {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## 反模式 {#anti-patterns}

- **出站调用未设置超时。** 这是分布式系统中最常见的生产环境缺陷。
- **所有地方使用相同的超时。** 给缓存查询设置 30 s 超时毫无意义，而给大文件上传设置 5 s 超时则会导致正常请求失败。请根据具体操作匹配超时。
- **只超时不取消。** 框架已提前返回，但底层操作仍在继续运行，导致资源不断堆积。请使用中止信号。
- **捕获 `TimeoutError` 后继续执行。** 已超时的操作仍可能在后台完成。若两条路径同时运行，捕获异常后继续执行可能会产生重复的副作用。

→ 返回 [弹性概览](./overview.md)。
