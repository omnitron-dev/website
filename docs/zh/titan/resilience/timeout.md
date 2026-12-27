---
sidebar_position: 4
id: "zh/titan/resilience/timeout"
slug: "/zh/docs/titan/resilience/timeout"
title: "超时"
description: "有界调用——每个外部依赖都需要设置截止期限。"
locale: "zh"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# 超时 {#timeout}

对外部依赖的每次调用都应该设置超时时间。没有设置超时的调用可能会无限期挂起，持续占用请求槽位、连接或工作线程。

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

`TimeoutOptions` 的类型为 `{ timeout: number; errorMessage?: string }`（详见 `utils/resilience.ts`）。发生超时时，`withTimeout` 会以一个 `name` 为 `'TimeoutError'` 的 `Error` 拒绝 Promise（可使用 `isTimeoutError(e)` 进行检查）。

底层操作**不会**自动取消——请参阅下文的“取消”部分。

## `@Timeout` —— 装饰器 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` 导出了一个 `Timeout` 方法拦截器：

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

将方法体包装在超时控制中。与 `withTimeout` 相同，它不会取消底层操作。

## 取消 {#cancellation}

不取消底层操作的超时只是*忽略*了结果——该操作仍会继续运行并占用资源。若要实现协作式取消，请传入 `AbortSignal`：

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

对于不支持中止操作的库，操作会在后台继续运行直至完成。不过你的方法仍会返回超时错误。

## 选择超时时间 {#choosing-a-timeout}

超时时间应该长于预期的最差正常延迟，并留出一定余量：

| 操作 | 合理范围 |
| ------------------------------------------ | ----------------- |
| 缓存查询 | 100 ms |
| 集群内 RPC | 1–5 s |
| 外部 HTTP API | 5–30 s |
| 长耗时上游服务 | 60 s+ |

过短 → 正常的慢路径会频繁出现误报超时。
过长 → 当依赖挂起时会导致资源耗尽。

请先进行测量；建议将超时时间设为 p99.9 × 2。

## 级联超时 {#cascading-timeouts}

调用链（你的服务 → A → B → C）上的整体超时取决于链路上的*最小值*。如果最内层的 C 设置了 30 s 超时，而你的服务设置了 10 s 超时，那么用户会在 10 s 后看到超时，而你则会看到 C 仍在后台继续运行。

推荐模式：向下传递截止时间。让内层超时比外层超时更短，并留出一定余量。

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

- **对出站调用不设超时。** 这是分布式系统中最常见的生产环境缺陷。
- **所有场景都用相同的超时时间。** 给缓存查询设置 30 s 超时毫无意义；给长文件上传设置 5 s 超时则必然失败。请根据具体操作匹配超时时间。
- **只设超时而不取消。** 框架层面返回了，但操作仍在继续运行，资源会不断累积。请使用中止信号。
- **捕获 `TimeoutError` 后继续执行。** 已超时的操作仍可能在后台完成。捕获异常后继续执行可能会在两条路径同时运行时产生重复的副作用。

→ 返回 [韧性概览](./overview.md)。
