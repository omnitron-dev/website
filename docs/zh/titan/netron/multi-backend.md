---
sidebar_position: 6
id: "zh/titan/netron/multi-backend"
slug: "/zh/docs/titan/netron/multi-backend"
title: "多后端"
description: "一个客户端，多台服务器——后端池、故障转移与方法级路由。"
locale: "zh"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# 多后端 {#multi-backend}

`MultiBackendClient` 是一个能够将请求扇出至多个服务器的 Netron 客户端。它暴露了与单后端客户端相同的接口；后端选择逻辑在内部完成。它由 `@omnitron-dev/titan/netron/multi-backend` 导出，其配置选项的结构定义在 `packages/titan/src/netron/multi-backend/types.ts` 中的 `MultiBackendClientOptions` 接口内。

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

适用场景：

- **只读副本。** 在多个副本之间轮询分发读请求；写请求发送至主节点。
- **分片后端。** 根据请求键（用户 ID、租户 ID）进行路由。
- **故障转移目标。** 健康的后端承接流量；不健康的后端会被摘除，并在探测成功后重新加入。

## 最小示例 {#the-minimal-example}

每个后端都需要一个唯一的 `id` 和一个 `url`：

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

`MultiBackendClient` 上的生命周期与拓扑管理方法包括 `connect()`、`disconnect()`、`addBackend(config)`、`removeBackend(id)`、`getMetrics()` 和 `getBackendStatuses()`。该客户端会触发 `'backendConnect'`、`'backendDisconnect'`、`'backendHealthChange'`、`'backendError'` 和 `'failover'` 事件。

如果调用失败且 `failover` 处于开启状态（默认开启），客户端会在另一个后端上重试（最多 `maxFailoverAttempts` 次，默认为 2）。

## 策略 {#strategies}

负载均衡策略是一个 `LoadBalancingStrategy`（定义在 `types.ts` 中的 `LoadBalancingStrategy`），可配置在路由上（`router.routes[].strategy`）或作为 `router.defaultStrategy`（默认为 `round-robin`）。路由器在 `ServiceRouter.selectBackend` 中依据该策略进行分发：

| 策略                 | 行为                                                   |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | 均匀轮询所有后端（默认）                               |
| `random`             | 随机选择一个后端                                       |
| `least-connections`  | 发送至当前活跃连接数最少的后端                         |
| `weighted`           | 使用 `BackendConfig.weight` 进行加权随机选择（由 `BackendStatus.weight` 承载；未设置时默认为 `1`，显式设为 `<= 0` 会以权重 `0` 排空流量，仅当总权重 `<= 0` 时才回退为均匀随机） |

这四个值是类型定义和分发逻辑中唯一允许的取值。不存在 `sticky`、`least-busy` 或 `primary` 策略，也没有 `stickyKey`/`sessionAffinity` 钩子。“主/备（Primary/fallback）”语义是通过路由中的 `backends` 与 `fallback` 列表（即 `ServiceRouter` 中对路由 `backends`/`fallback` 的处理）来表达的，而非通过策略名称。

## 服务级路由规则 {#service-level-routing-rules}

路由基于**服务名称**（支持 `*` 通配符）进行匹配，而非基于方法。在 `router.routes` 下进行配置：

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

路由以后端 **id** 为目标。当主 `backends` 不可用时，会尝试 `fallback` 中的 id。设置 `router.localityAware: true` 并配合 `router.clientRegion` 与各后端的 `BackendConfig.region`，即可在跨区域回退之前优先选择本地后端；在单次调用中传入 `context.backendId` 可强制路由到指定后端。若要按方法拆分读写请求，请将它们暴露为独立的服务（例如 `orders` 和 `orders-read`），并按服务进行路由。

## 健康监控 {#health-monitoring}

健康检查选项是**扁平的**顶层字段（位于 `types.ts` 中的 `MultiBackendClientOptions`），而不是嵌套的 `health` 对象：

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

这里没有单次检查的 `timeoutMs` 字段。路由器会在选择后端之前（在 `ServiceRouter` 执行选择前）过滤掉所有 `health` 为 `'unhealthy'` 的后端，因此不健康的后端会退出轮询；后端池会持续对其轮询探测，一旦连续成功次数达到 `healthyThreshold`，它们就会重新恢复服务。

## 故障转移 {#failover}

`failover` 是一个**布尔值**（默认为 `true`），而非选项对象，同时 `maxFailoverAttempts`（默认为 2）用于限制重试次数上限：

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

故障转移循环（`MultiBackendClient` 故障转移循环中的 `catch` 逻辑）会在抛出**任何**错误时进行重试——这里没有 `retriableErrors` 分类钩子，因此 `catch` 块在重试前不会检查错误类型。不过，它会跳过熔断器处于打开状态的候选后端（`isCircuitClosed`）。单次调用可以通过请求级别的 `hints.noFailover`（`hints.noFailover`）完全禁用故障转移。

若要实现故障*隔离*，请配置**熔断器**（`types.ts` 中的 `circuitBreaker`）——这才是摘除异常后端的真正机制。它会跟踪每个后端的失败情况，并在 closed → open → half-open 状态之间流转（`recordFailure` / `isCircuitClosed`）：

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

只有在 `window` 时间窗口内的失败才会计入 `threshold`；更早的记录会过期淘汰。在 half-open 状态下的一次成功调用会关闭熔断器并清空历史记录。因此，熔断器衡量的是失败*速率*——在 60 秒窗口内间隔一分钟发生的三次失败永远不会重叠计数，熔断器也将保持闭合状态。

## 连接模型 {#connection-model}

这里并没有固定容量的连接池。`BackendPool` 为每个后端 id 维护一个 `BackendClient`（`BackendPool`），且每个 `BackendClient` 最多持有一个传输实例——由后端的 `transport` 字段决定是单个 `HttpTransportClient` *还是*单个 `WebSocketConnection`（`BackendClient`）。各后端的 `pool: { min, max, idleTimeoutMs }` 并非真实存在的配置项。

## 可观测性 {#observability}

跟踪每次调用的延迟和所选后端（具体的指标结构由你的指标层决定——以下仅为示例）：

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

这有助于及时发现流量分布不均、慢后端或被忽略的故障转移事件。

## 何时不使用 MultiBackend {#when-not-to-use-multibackend}

- **只有一个后端。** 直接连接单个对等节点（`netron.connect(url)` → `queryInterface`）更为简单。
- **跨区域路由。** 位于某个区域的客户端若直接跨区域路由，会增加往返延迟，而区域级负载均衡器能更好地屏蔽这类开销。建议将多后端逻辑放在负载均衡器层。
- **有状态会话。** WebSocket 连接携带有会话状态。多后端客户端可能会在会话中途重新路由，从而破坏状态一致性。对于有状态会话，请固定绑定到单个后端。

## 反模式 {#anti-patterns}

- **将整个热点服务路由到单个后端。** 将高流量服务固定路由到单个后端 id 会丧失负载分摊能力。应为繁忙服务配置多个后端，并采用 `round-robin` / `least-connections` 策略。
- **过于激进的 `unhealthyThreshold`。** 仅因一次失败就将后端标记为不健康，很容易受网络抖动干扰。3（默认值）是一个合理的基准；对于极不稳定的网络，建议调高该值。
- **依赖故障转移掩盖应用层错误。** 目前故障转移会在任何错误时触发重试，因此确定性的应用错误会在每个后端上重复重试并最终依然失败。基础设施故障应优先交由熔断器处理，切勿指望故障转移去掩盖 4xx 类错误。
