---
sidebar_position: 8
id: "zh/frontend/netron/multi-backend"
slug: "/zh/docs/frontend/netron/multi-backend"
title: "多后端"
description: "单一前端，多个 Netron 服务器 — 路由、Hook 与组件。"
locale: "zh"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# 多后端 {#multi-backend}

当应用需要与多个 Netron 后端通信时（常见于扇出架构），可为所有后端构建一个统一的客户端，并将其传递给 `MultiBackendProvider`。

在查看示例之前，由该客户端形态引出的两点特性值得提前了解。所有后端均位于**同一个 `baseUrl` 下，通过路径区分**——即在一个网关下挂载 `/auth`、`/media`、`/streams`，而不是为每个主机名单独创建一个客户端。此外，Provider 并不负责构建客户端，而是接收你已构建好的实例，这也是同一个客户端可以在 React 之外（例如 Worker、SSR 渲染过程或测试中）直接复用的原因，无需二次配置。

## 配置与初始化 {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

字符串模式按**前缀**匹配，而非 glob 通配符——参见[路由模式](#routing-patterns)。未匹配到任何规则的调用将路由至 `defaultBackend`，不会抛出异常。

## 默认后端 {#default-backend}

`defaultBackend` 是所有未匹配到路由规则的请求的默认去向，在实践中建议显式指定——如果省略，则会使用配置中的第一个后端，这会导致兜底行为依赖于键的声明顺序。

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

所有未匹配的服务都会路由至 `defaultBackend`。当大多数服务集中在同一个后端、仅少量服务被拆分出来时，这种配置非常实用。

## 按后端指定的服务 Hook {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` 会显式指定目标后端，跳过路由器的模式匹配。当向 `useBackend` 或 `useBackendService` 传入 `autoConnect: true` 时，如果该后端已记录连接被拒绝的错误（`backendState?.error`），自动连接将会停止，从而防止无限重连循环；若要在连接被拒绝后重试，请显式调用 `connect()`。

## 基于路由的 `useService` {#routed-useservice}

当使用基于路由的写法时，路由器会根据服务名称自动解析目标后端：

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

推荐使用基于路由的写法——组件无需关心某个服务部署在哪个后端上，路由配置本身即作为契约。

## 按后端操作的 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ------- |
| `useBackend(name)` | 按名称获取强类型后端客户端 |
| `useBackendConnectionState(name)` | 获取单个后端的连接状态 |
| `useBackendService(backend, service)` | 从指定后端获取强类型服务 |
| `useBackendQuery(backend, query)` | 针对指定后端执行 Query 查询 |
| `useBackendMutation(backend, mutation)` | 针对指定后端执行 Mutation 变更 |
| `useAllBackendsConnected()` | 当且仅当所有后端均已连接时返回 `true` |
| `useAnyBackendConnected()` | 当且仅当至少有一个后端已连接时返回 `true` |
| `useMultiBackendContext()` / `useMultiBackend()` | 获取完整的上下文值（高级用法；`useMultiBackend` 为别名；同时还导出了安全的可空变体 `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` 以及原始上下文 `MultiBackendContext` / `MultiBackendConnectionContext`） |
| `useMultiBackendConnectionState()` | 获取所有后端的连接状态 |

（`@omnitron-dev/netron-react/hooks` 还导出了默认上下文 Hook 别名：`useQueryDefault`、`useQueriesDefault`、`useInfiniteQueryDefault`、`useMutationDefault`、`useSubscriptionDefault` 和 `useServiceDefault`。）

## 连接状态感知渲染 {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

使用 `RequireAllBackends` 或 `RequireAnyBackend` 可检查 Provider 中的所有后端。若只需检查指定名称的后端子集，可将 `backends` 和 `requireAll` 传入 `MultiBackendConnectionAware`。当你提供未连接时的兜底回退时，子组件会在所选条件满足后立即渲染。

## 按后端配置认证 {#per-backend-auth}

后端的 `auth` 选项接收你已构建好的 `AuthenticationClient` 实例，或用于由客户端自行构建的 `AuthOptions` 配置：

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

省略 `auth` 即表示该后端无需认证；不存在 `auth: false` 这一配置。

仅当多个后端接受相同凭据时，才在它们之间共享同一个 `AuthenticationClient`；不同身份请分配独立的客户端。上述示例将令牌保存在内存中；当应用需要浏览器持久化存储时，请显式使用 `LocalTokenStorage` 适配器。

## 健康检查 {#health-checks}

位于客户端底层的 `BackendPool` 支持对各个后端进行轮询检测：`enableHealthChecks`（默认关闭）和 `healthCheckInterval`（30 秒）。它提供的是**可观测性，而非自动切换**。

库内部没有任何逻辑会读取检测结果标志：`invoke(backend, service, method)` 的后端名称由调用方传入，因此健康检查结果不会改变任何路由决策。唯一使用该结果的是公开方法 `getHealthyBackends()` 和 `getUnhealthyBackends()`——它们适用于展示状态指示器，也是你自行实现故障转移的切入点。

因此，这里没有 `failover` 映射表、没有 `onUnhealthy` 策略，也没有请求队列。向已宕机后端发起的调用会与普通调用一样直接失败。

:::note{title="同名选项在服务端具有不同含义"}
`@omnitron-dev/titan` 的多后端确实会根据健康状态进行路由——它会跳过被标记为不健康的后端，并内置断路器。同一个配置项名称、同一 Monorepo 下的两个包，而在浏览器端包中它并不参与任何路由决策。
:::

## 共享缓存 {#shared-cache}

Provider 的查询引擎持有一个在所有后端之间共享的单一 `QueryCache`，其容量和并发受 `cacheOptions`（即 `MultiBackendQueryEngineConfig`，在 `QueryLimits` 基础上扩展了默认值为 `16` 的 `maxConcurrent` 与默认值为 `256` 的 `maxQueued`）约束。缓存键用于区分不同条目——当同一服务名存在于多个后端上时，请将后端标识编码进缓存键中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` 会订阅 `client.onQueryScopeChange`（监听已配置的 `AuthenticationClient` 实例及后端配置变更），同时还接收一个显式的 `cacheScope?: string | number` prop，用于划分应用级缓存边界（如租户、组织或权限修订版本——切勿传入令牌）。每当认证作用域或 `cacheScope` 发生变化时，Provider 都会重建一个新的 `MultiBackendQueryEngine`，而不会断开或重新打开传输连接（`pendingConnections` 和传输层所有权始终严格绑定在 `client` 上）。

跨后端失效——桥接客户端会在共享缓存上执行失效操作：

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## 后端池（无 React 环境） {#backend-pool-no-react}

适用于原生 JS / Web Worker / SSR 环境：

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

如需按名称（而非通过路由）直接访问某个后端，`client.backend('media')` 会返回对应的 `BackendClient`。从 `@omnitron-dev/netron-browser/client/multi-backend` 导入 `createMultiBackendClient` / `MultiBackendClient`（或从 `@omnitron-dev/netron-browser/client/backend` 导入 `BackendClient`）会延迟加载传输层，仅在首次调用 `connect()` / `invoke()` 时动态导入配置所需的 HTTP 或 WebSocket 客户端模块，同时共享并发初始化流程；如果在此之前执行了 `disconnect()` 或 `destroy()`，则会自动中止挂起的导入（抛出 `DOMException('Backend disconnected', 'AbortError')`）。构造函数引用在根路径、`/client`、`/client/backend` 和 `/client/multi-backend` 之间保持一致。底层的 `BackendPool` 仅作为注册表存在，提供 `get(name)`、`connect(name)` 和 `connectAll()` 方法，自身不包含路由逻辑。

`MultiBackendProvider` 接收的正是这个客户端——路由逻辑存在于客户端内部，而 Provider 仅负责添加 React 订阅胶水层。正是这种分离设计，使得上述客户端无需任何修改即可在 Worker 或 SSR 渲染过程中正常运行。

## 路由模式 {#routing-patterns}

这里不使用 glob 语法。字符串模式按**前缀**（或精确）匹配；如需更丰富的匹配能力，请使用 `RegExp`。模式会按照数组顺序依次尝试，首个匹配项胜出——模式长度本身不起作用。

| 模式 | 匹配项 | 不匹配项 |
| ------- | ------- | -------------- |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 精确匹配该名称，以及任何以此名称开头的服务 | — |

`'users.*'`、`'*.public'` 和 `'**'` 在此处只是普通字符串：`*` 没有任何特殊含义，因此 `'users.*'` 仅匹配字面名称为 `users.*…` 的服务。若需匹配“其余所有服务”，请设置 `defaultBackend`——它就是兜底策略，当没有任何显式映射或模式匹配成功时便会生效。

解析优先级：`routing.services`（精确匹配，直接胜出） → `routing.patterns`（按数组顺序） → `defaultBackend`。

路由不支持函数形式：`routing` 仅接收 `services` 和 `patterns`，对于前缀匹配无法表达的规则，可使用 `RegExp` 作为兜底扩展手段。

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Prism 集成 {#prism-integration}

`@omnitron-dev/prism/netron` 直接从 `@omnitron-dev/netron-react` 重新导出了 `MultiBackendProvider`（以及 `createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits` 和各 Netron Hook），从而与 Prism 的 UI 及认证守卫组件共同组成统一的导入入口：

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

这是一个透传重导出，行为与 `@omnitron-dev/netron-react` 的 `MultiBackendProvider` 完全一致——如需启用 Prism 主题与设置，请单独挂载 `<PrismProvider>`。

## 最佳实践 {#best-practices}

- **每个应用只配置一个 `MultiBackendProvider`**，并挂载在根组件处。
- **路由配置即契约。** 组件不应关心或感知自己访问的是哪个后端。
- **按逻辑职责划分后端边界。** 不要随意拆分；仅当扩展性、归属权或生命周期确实存在差异时再进行拆分。
- **在扇出架构中跨后端共享 `AuthenticationClient`。**
- **对依赖特定后端在线的路由使用 `RequireBackendConnection`** —— 快速失败（fail-fast）的用户体验远胜于不明原因的持续加载状态。
- **在可处理的位置妥善应对后端宕机。** 客户端不会自动将请求从不健康的后端重新路由走，因此必须在某个后端离线时仍保持可用的组件，需要自行实现降级方案。

## 反模式 {#anti-patterns}

- **按路由分别挂载 `MultiBackendProvider`。** 这会破坏连接共享与共享缓存，导致每次路由切换都重新建立连接。
- **在扇出架构中为每个后端创建独立的 `AuthenticationClient`。** 这会导致多个实例并存、令牌不一致，且登出状态无法同步传播。
- **试图编写通配符兜底模式。** 这里不支持 glob 语法，且 `defaultBackend` 本身就承担了兜底职责。
- **在组件中硬编码后端名称。** 请使用（基于路由的）`useService`，让组件保持与传输层和后端分布无关。

## 延伸阅读 {#see-also}

- [netron-react](./react.md) — 单后端对应的用法
- [认证管理器](./auth.md) — 跨后端共享认证
- [缓存](./caching.md) — 跨后端共享缓存
- [传输层](./transports.md) — 按后端配置传输层
