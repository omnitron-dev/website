---
sidebar_position: 6
id: "zh/titan/netron/multi-backend"
slug: "/zh/docs/titan/netron/multi-backend"
title: "多后端"
description: "单个客户端连接多个服务端——连接池、故障转移与方法级路由。"
locale: "zh"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# 多后端 {#multi-backend}

`MultiBackendClient` 是一个向多个服务端扇出的 Netron 客户端。它对外暴露与单后端客户端相同的接口，后端选择逻辑则在内部完成。该客户端从 `@omnitron-dev/titan/netron/multi-backend` 导出，其配置项类型定义位于 `packages/titan/src/netron/multi-backend/types.ts` 中的 `MultiBackendClientOptions` 接口。

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

适用于以下场景：

- **只读副本。** 在副本之间轮询读取；写入请求发送到主节点。
- **分片后端。** 按请求键（用户 ID、租户 ID）进行路由。
- **故障转移目标。** 健康的后端承载流量；不健康的后端退出服务，待探测成功后再重新加入。

## 最小示例 {#the-minimal-example}

每个后端都需要唯一的 `id` 和 `url`：

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

`MultiBackendClient` 上的生命周期与拓扑方法包括 `connect()`、`disconnect()`、`addBackend(config)`、`removeBackend(id)`、`setBackendDraining(id, draining)`、`getMetrics()` 和 `getBackendStatuses()`（每个 `BackendStatus` 都会暴露 `draining` 和 `inFlight`）。客户端会触发 `'backendConnect'`、`'backendDisconnect'`、`'backendHealthChange'`、`'backendError'` 和 `'failover'` 事件。

默认情况下，即使 `failover` 为 `true`，每次调用（包括通过 `client.service<T>()` 发起的调用）也仅执行**一次尝试**。只有在 `failover: true` **且**单次调用通过 `hints: { idempotent: true }` 显式启用（且未设置 `hints.noFailover: true`）时，才会执行故障转移，最多重试 `maxFailoverAttempts` 次（默认为 2）。

## 策略 {#strategies}

负载均衡策略是一个 `LoadBalancingStrategy`（定义在 `types.ts` 中的 `LoadBalancingStrategy`），可在路由上通过 `router.routes[].strategy` 设置，或通过 `router.defaultStrategy` 设置（默认为 `round-robin`）。路由器在 `ServiceRouter.selectBackend` 中依据该策略进行分发：

| 策略                 | 行为                                                   |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | 均匀轮询各后端（默认）                                 |
| `random`             | 随机选择一个后端                                       |
| `least-connections`  | 发送到当前活跃连接数最少的后端                         |
| `weighted`           | 使用 `BackendConfig.weight` 进行加权随机选择（记录在 `BackendStatus.weight` 上；未设置时默认为 `1`，显式设为 `<= 0` 时以权重 `0` 排空流量，仅当总权重 `<= 0` 时回退为均匀随机） |

以上四种是类型定义与分发逻辑所允许的全部策略值。不存在 `sticky`、`least-busy` 或 `primary` 策略，也没有 `stickyKey` / `sessionAffinity` 钩子。“主/备（Primary/fallback）”语义通过路由的 `backends` 与 `fallback` 列表（即 `ServiceRouter` 中对路由 `backends`/`fallback` 的处理）来表达，而不是通过策略名称。

## 服务级路由规则 {#service-level-routing-rules}

路由基于**服务名**（支持 `*` 通配符）进行匹配——而非基于方法名。请在 `router.routes` 下进行配置：

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

路由针对的是后端 **id**。当主 `backends` 不可用时，会尝试 `fallback` 中的 id；如果显式路由的主列表和备选列表均已耗尽，将返回 `null`，而不会回退到 `defaultBackends`。将 `router.localityAware: true` 与 `router.clientRegion` 及各后端的 `BackendConfig.region` 配合使用，可优先选择本地后端，仅在必要时跨区域回退。单独传入 `context.backendId` 仅表示在路由允许列表中的**偏好**；将 `context.backendId` 与 `hints: { noFailover: true }` 结合使用，则可强制要求使用该后端（若不可用则在分发前即失败）。若需按方法区分读写流量，请将其暴露为独立的服务（例如 `orders` 与 `orders-read`），并按服务进行路由。

## 健康监控 {#health-monitoring}

健康检查选项是**扁平的**顶层字段（位于 `types.ts` 的 `MultiBackendClientOptions` 中），而非嵌套的 `health` 对象：

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

不存在按单次检查设置的 `timeoutMs` 字段。路由器会在选择前过滤掉任何 `health` 为 `'unhealthy'` 的后端（在 `ServiceRouter` 选择之前），因此不健康的后端会退出轮转；连接池仍会持续对其进行探测，一旦连续成功次数达到 `healthyThreshold`，该后端就会重新加入。

## 故障转移 {#failover}

`failover` 是一个**布尔值**（默认为 `true`），而非选项对象，且 `maxFailoverAttempts`（默认为 2）用于限制额外的重试次数：

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**故障转移需按次显式启用，并依据错误类型进行分类。** 每次调用（包括来自 `client.service<T>()` 的代理调用）**默认仅尝试一次**。仅当满足以下全部条件时才会发生故障转移：

1. 客户端上设置了 `failover: true` 且 `maxFailoverAttempts > 0`。
2. 调用传入了 `hints: { idempotent: true }`，且**未**设置 `hints.noFailover: true`。
3. 失败属于可重试的 `TitanError`（`error.isRetryable()`），且 `retryDelayFloorMs(error) === 0` —— HTTP `401`/`403` 鉴权拒绝以及携带非零 `Retry-After` 延迟的响应永远不会触发故障转移，并且 `401`/`403` 或调用方取消（`hints.signal`）不会触发熔断器或计入后端失败计数器。

所有路由、故障转移监听器以及重试尝试共享同一个端到端截止时间，其上限受限于任意父级调用截止时间及 `min(client.timeout, hints.timeout)`（传入 `hints.signal` 以支持调用方取消）。直接发起的 HTTP `/netron/invoke` POST 请求会强制启用 `redirect: 'error'`。

### 排空与失败检查 {#draining-and-failure-inspection}

在 `BackendConfig` 上设置 `draining: true` 或调用 `client.setBackendDraining(backendId, true)`，可将某个后端从新的路由选择中排除（影响 `getHealthyBackends()`、`hasAvailableBackend()`、`ServiceRouter` 以及直接调用 `BackendClient.invoke`），同时保持健康探测处于活跃状态，并允许正在进行的调用完成（通过 `BackendStatus.draining` 和 `BackendStatus.inFlight` 体现）。`removeBackend(id)` 会先排空该后端，并在触发 `backendRemoved` 时同步清理路由器与熔断器状态。

要在任意失败调用上检查本地分发证据，请将错误对象传递给 `@omnitron-dev/titan/netron/multi-backend` 导出的 `getBackendCallFailure(error)`：

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

要实现故障*隔离*，请配置**熔断器**（`types.ts` 中的 `circuitBreaker`）——这是摘除异常后端的真正机制。它会跟踪每个后端的失败次数，并在关闭（closed）→ 打开（open）→ 半开（half-open）状态之间转换（`recordFailure` / `isCircuitClosed`）：

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

只有落在 `window` 时间窗口内的失败才会计入 `threshold`；更早的失败记录会随时间过期。在半开状态下取得一次成功调用会关闭熔断器并清空历史记录。因此熔断器衡量的是失败*速率*——在 60 秒窗口内每隔一分钟发生一次的连续三次失败永远不会重合，熔断器也会保持关闭状态。

## 连接模型 {#connection-model}

这里并没有按大小配置的连接池。`BackendPool` 为每个后端 id 维护一个 `BackendClient`（`BackendPool`），而每个 `BackendClient` 最多持有一个传输层实例——即单个 `HttpTransportClient` *或*单个 `WebSocketConnection`（`BackendClient`），具体由后端的 `transport` 字段决定。诸如每个后端的 `pool: { min, max, idleTimeoutMs }` 并非真实存在的配置项。

## 可观测性 {#observability}

跟踪每次调用的延迟以及所选后端（具体的指标结构由你的指标层决定——以下仅为示例）：

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

这有助于及时发现流量分布不均、响应缓慢的后端或被忽略的故障转移事件。

## 何时不使用 MultiBackend {#when-not-to-use-multibackend}

- **只有一个后端。** 直接连接单个对端（`netron.connect(url)` → `queryInterface`）——更简单。
- **跨区域路由。** 位于某一区域的客户端直接进行跨区域路由会增加往返延迟，区域级负载均衡器能更好地隐藏这一延迟。请将多后端逻辑放在负载均衡器层。
- **有状态会话。** WebSocket 连接携带有会话状态。多后端客户端可能在会话中途重新路由，从而破坏会话状态。对于有状态会话，请固定到单个后端。

## 反模式 {#anti-patterns}

- **将整个高并发服务路由到单个后端。** 将高流量服务固定到单个后端 id 的路由会丧失流量分散能力。请为繁忙服务配置多个后端，并搭配 `round-robin` / `least-connections`。
- **过于激进的 `unhealthyThreshold`。** 仅一次失败就将后端标记为不健康很容易受到网络抖动影响。3（默认值）是一个不错的基线；对于极不稳定的网络可适当调高。
- **在具有副作用的写操作上设置 `hints.idempotent: true`。** 故障转移仅会重试标记为 `idempotent: true` 的调用，并会跳过 `401`/`403` 与 `Retry-After` 响应；请严格将 `idempotent: true` 保留给读取操作或带有幂等键的写操作，并在重试变更操作前检查 `getBackendCallFailure(error)` 是否出现 `outcome === 'unknown'`。
