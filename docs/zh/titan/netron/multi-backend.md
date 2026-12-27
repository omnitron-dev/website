---
sidebar_position: 6
id: "zh/titan/netron/multi-backend"
slug: "/zh/docs/titan/netron/multi-backend"
title: "多后端"
description: "一个客户端，多个服务端——连接池、故障转移与方法级路由。"
locale: "zh"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# 多后端 {#multi-backend}

`MultiBackendClient` 是一个可将请求扇出到多个服务端的 Netron 客户端。它对外暴露与单后端客户端相同的接口；后端选择在内部完成。它从 `@omnitron-dev/titan/netron/multi-backend` 导出，其选项结构对应 `packages/titan/src/netron/multi-backend/types.ts` 中的 `MultiBackendClientOptions` 接口。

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

- **只读副本。**在多个副本之间轮询读取；写入请求发送到主节点。
- **分片后端。**按请求键（用户 ID、租户 ID）进行路由。
- **故障转移目标。**由健康的后端提供服务；不健康的后端会退出轮询，并在探测成功后重新加入。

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

如果调用失败且启用了 `failover`（默认开启），客户端会在另一个后端上重试（最多 `maxFailoverAttempts` 次，默认为 2）。

## 策略 {#strategies}

负载均衡策略的类型为 `LoadBalancingStrategy`（定义于 `types.ts` 中的 `LoadBalancingStrategy`），可在路由上设置（`router.routes[].strategy`）或作为 `router.defaultStrategy`（默认为 `round-robin`）。路由器在 `ServiceRouter.selectBackend` 中依据该策略进行分发：

| 策略                 | 行为                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| `round-robin`        | 均匀轮询各后端（默认）                                                                                   |
| `random`             | 随机选择一个后端                                                                                         |
| `least-connections`  | 发送至当前活跃连接数最少的后端                                                                           |
| `weighted`           | 原本计划按 `BackendConfig.weight` 加权，但**当前会回退到随机选择**——由于所选用的单后端状态对象上未携带 `weight`，`selectWeighted` 会委托给 `selectRandom`（`selectWeighted`） |

该类型和分发逻辑仅允许上述四个值。不存在 `sticky`、`least-busy` 或 `primary` 策略，也没有 `stickyKey`/`sessionAffinity` 钩子。“主/备（Primary/fallback）”语义是通过路由中的 `backends` 与 `fallback` 列表（即 `ServiceRouter` 中对路由 `backends`/`fallback` 的处理）来表达的，而不是通过策略名称。

## 服务级路由规则 {#service-level-routing-rules}

路由基于**服务名称**（支持 `*` 通配符）进行匹配，而非基于方法。请在 `router.routes` 下进行配置：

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

路由面向后端 **id** 进行配置。当主 `backends` 不可用时，会尝试 `fallback` 中的 id。若需按方法拆分读操作与写操作，请将它们暴露为独立的服务（例如 `orders` 和 `orders-read`），并按服务分别路由。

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

这里没有单次检查的 `timeoutMs` 字段。路由器在选择前会过滤掉所有 `health` 为 `'unhealthy'` 的后端（在 `ServiceRouter` 选择之前执行），因此不健康的后端会退出轮询；连接池会持续对其进行探测，一旦连续成功次数达到 `healthyThreshold`，它们就会重新回到可用列表。

## 故障转移 {#failover}

`failover` 是一个**布尔值**（默认为 `true`），而非选项对象，且 `maxFailoverAttempts`（默认为 2）用于限制最大重试次数：

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

故障转移循环（`MultiBackendClient` 故障转移循环中的 catch 块）会在抛出**任何**错误时进行重试——不存在 `retriableErrors` 分类器钩子，因此 catch 块在重试前不会检查错误类型。不过，它会跳过断路器处于打开状态的候选后端（`isCircuitClosed`）。单次调用可以通过请求级别的 `hints.noFailover`（`hints.noFailover`）完全禁用故障转移。

若要实现故障*隔离*，请配置**断路器**（`types.ts` 中的 `circuitBreaker`）——这才是剔除异常后端的真正机制。它会跟踪每个后端的失败情况，并在关闭（closed）→ 打开（open）→ 半开（half-open）状态之间转换（`recordFailure` / `isCircuitClosed`）：

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

只有处于 `window` 时间窗口内的失败才会计入 `threshold`；更早的记录会过期淘汰。半开状态下的单次成功调用会关闭断路器并清空历史记录。因此，断路器衡量的是失败*速率*——在 60 秒窗口下，每隔一分钟发生一次的三次失败永远不会重叠到同一窗口内，断路器也会保持关闭状态。

## 连接模型 {#connection-model}

这里并不存在固定容量大小的连接池。`BackendPool` 为每个后端 id 维护一个 `BackendClient`（`BackendPool`），而每个 `BackendClient` 最多持有一个传输实例——由后端的 `transport` 字段决定是单个 `HttpTransportClient` *还是*单个 `WebSocketConnection`（`BackendClient`）。单后端级别的 `pool: { min, max, idleTimeoutMs }` 并非真实存在的选项。

## 可观测性 {#observability}

跟踪每次调用的延迟以及所选后端（具体指标结构取决于你的指标层——以下仅作示例）：

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

这有助于及时发现流量不均、慢后端或被忽略的故障转移事件。

## 何时不应使用 MultiBackend {#when-not-to-use-multibackend}

- **只有一个后端。**直接连接单个对端节点（`netron.connect(url)` → `queryInterface`）——更加简单。
- **跨区域路由。**位于某区域的客户端跨区域路由会增加往返延迟，而区域级负载均衡器能更好地屏蔽这一问题。建议将多后端逻辑放在负载均衡器（LB）层。
- **有状态会话。**WebSocket 连接携带会话状态。多后端客户端可能在会话中途重新路由，从而破坏状态。对于有状态会话，请固定连接到单个后端。

## 反模式 {#anti-patterns}

- **将整个热点服务路由到单个后端。**将高流量服务固定到单个后端 id 的路由方式会丧失负载分摊能力。请为高负载服务配置多个后端，并搭配 `round-robin` 或 `least-connections` 策略。
- **过于激进的 `unhealthyThreshold`。**仅因一次失败就将后端标记为不健康，很容易受到瞬时抖动的影响。3（默认值）是一个不错的基线；对于极不稳定的网络，建议适当调高该值。
- **依赖故障转移掩盖应用错误。**故障转移当前会在遇到任何错误时重试，因此确定性的应用错误会在每个后端上都重试一遍，最终仍然失败。对于基础设施故障应优先使用断路器，切勿指望用故障转移来掩盖 4xx 级别的错误。
