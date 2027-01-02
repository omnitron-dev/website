---
sidebar_position: 8
id: "zh/frontend/netron/multi-backend"
slug: "/zh/docs/frontend/netron/multi-backend"
title: "多后端"
description: "单一前端对接多个 Netron 服务端——路由、Hook 与组件。"
locale: "zh"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# 多后端 {#multi-backend}

当应用需要与多个 Netron 后端通信时（在扇出架构中十分常见），可为它们构建一个统一客户端，并将其传递给 `MultiBackendProvider`。

由该客户端的设计形态引出两点注意事项，值得在查看示例前先了解清楚。各个后端位于**同一个 `baseUrl` 之下，按路径划分**——即由一个网关统一承载 `/auth`、`/media`、`/streams`，而不是为每个主机名单独创建一个客户端。此外，Provider 本身不会构建客户端，而是接收你已构建好的客户端实例；正因如此，同一个客户端无需二次配置即可在 React 之外（如 Worker、SSR 渲染过程或测试）直接使用。

## 配置 {#setup}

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

字符串模式按**前缀**匹配，而非 glob 通配符——详见[路由模式](#routing-patterns)。未匹配任何规则的调用会路由到 `defaultBackend`，不会抛出异常。

## 默认后端 {#default-backend}

`defaultBackend` 用于承接所有未显式路由的请求，实际使用中建议务必配置——若未指定，则会使用配置中的第一个后端，使兜底行为依赖于对象键的顺序。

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

任何未匹配规则的请求都会路由到 `defaultBackend`。当大多数服务集中在同一个后端、仅少量服务被拆分出去时，这种方式非常实用。

## 按后端调用的服务 Hook {#per-backend-service-hooks}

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

`useBackendService(backend, service)` 会显式指定目标后端，绕过路由器的模式匹配。向 `useBackend` 或 `useBackendService` 传入 `autoConnect: true` 时，如果该后端已记录连接被拒错误（`backendState?.error`），自动连接会停止，从而避免无限重连循环；连接被拒后如需重试，请显式调用 `connect()`。

## 经由路由的 `useService` {#routed-useservice}

`useService` 仅适用于单后端的 `<NetronProvider>` 上下文——在 `<MultiBackendProvider>` 内调用它会失败，因为 `MultiBackendQueryEngine` 未暴露 `invoke()`。在 `<MultiBackendProvider>` 内部，若需指向特定后端，请使用 `useBackendService(backend, service)`（或 `useBackendQuery` / `useBackendMutation`）；若需按路由解析，可通过 `useMultiBackend().client.service<T>(name)` 获取经路由器解析的服务代理，再将其调用传给 `useQuery` / `useMutation`：

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

通过 `client.service<T>()` 进行路由可使组件与后端名称解耦——路由配置始终作为唯一契约。

## 按后端区分的 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 按名称获取带类型的后端客户端 |
| `useBackendConnectionState(name)` | 获取单个后端的连接状态 |
| `useBackendService(backend, service)` | 从指定后端获取带类型的服务 |
| `useBackendQuery(backend, query)` | 针对指定后端执行查询 |
| `useBackendMutation(backend, mutation)` | 针对指定后端执行变更 |
| `useAllBackendsConnected()` | 当且仅当所有后端均已连接时返回 `true` |
| `useAnyBackendConnected()` | 当且仅当至少有一个后端已连接时返回 `true` |
| `useMultiBackendContext()` / `useMultiBackend()` | 获取完整上下文值（进阶用法；`useMultiBackend` 为其别名；同时还导出了安全的可空变体 `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` 以及原始上下文 `MultiBackendContext` / `MultiBackendConnectionContext`） |
| `useMultiBackendConnectionState()` | 获取所有后端的连接状态 |

（`@omnitron-dev/netron-react/hooks` 还导出了默认上下文 Hook 别名 `useQueryDefault`、`useQueriesDefault`、`useInfiniteQueryDefault`、`useMutationDefault`、`useSubscriptionDefault` 和 `useServiceDefault`。）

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

使用 `RequireAllBackends` 或 `RequireAnyBackend` 可检查 Provider 中的全部后端。若只需检查指定子集，请向 `MultiBackendConnectionAware` 传入 `backends` 与 `requireAll`。当你提供了断连状态的回退内容时，一旦所选条件满足，其子组件便会渲染。

## 按后端鉴权 {#per-backend-auth}

后端配置中的 `auth` 可接收你已构建的 `AuthenticationClient`，或由客户端据此构建实例的 `AuthOptions`：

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

若某后端不需要鉴权，直接省略 `auth` 即可；不存在 `auth: false` 选项。

仅当多个后端接受相同凭据时，才在它们之间共享同一个 `AuthenticationClient`。不同身份应分配各自独立的客户端。示例将令牌保存在内存中；如果应用需要在浏览器中持久化存储，请显式使用 `LocalTokenStorage` 适配器。

## 健康检查 {#health-checks}

客户端底层的 `BackendPool` 支持轮询各后端的健康状态：`enableHealthChecks`（默认关闭）和 `healthCheckInterval`（30 秒）。它提供的是**可观测性，而非自动切换**。

库内部不会读取该健康标记：`invoke(backend, service, method)` 直接采用调用方传入的后端名称，因此不存在可由健康检查结果改写的路由决策。唯一使用这些状态的只有公开方法 `getHealthyBackends()` / `getUnhealthyBackends()`——它们可用于实现状态指示器，也是自行构建故障转移逻辑的切入点。

因此，这里没有 `failover` 映射、`onUnhealthy` 策略或请求队列。对已宕机后端发起的调用会像其他普通失败调用一样直接报错。

### 对指定后端执行排空 {#draining-a-named-backend}

若要在维护或下线期间暂停向特定后端发送新的 RPC 请求，同时允许在途调用正常完成，可在启动时设置 `draining: true` 或调用 `client.setBackendDraining('core', true)`，并通过 `client.getBackendStatus('core')` 查看状态（`BackendAdmission`：`{ draining, inFlight }`）：

- 新的调用（包括通过此前已获取的服务代理发起的调用）会立即以 `TitanError`（`ErrorCode.SERVICE_UNAVAILABLE`，`details: { draining: true }`）拒绝，HTTP 鉴权/网络重试也会停止，并且该后端会从 `getHealthyBackends()` 与 `ServiceRouter.isBackendAvailable()` 中排除。
- 指定后端的服务**绝不会**被重新路由到其他后端。
- `BackendPool.removeBackend` 和 `BackendPool.updateBackend` 会在等待 `destroy()` 完成之前立即使旧的连接池条目退役，从而确保已持有的代理无法在同名替换后端上重新打开（除非提供了 `config.draining`，否则 `updateBackend` 会保留原有的 `draining` 状态）。

### `MultiBackendProvider` 下的 WebSocket 订阅 {#multi-backend-subscriptions}

在 `MultiBackendProvider` 内使用 [`useSubscription`](./react.md#usesubscription--live-data) 时，请传入指向支持 WebSocket 后端的 `backend: '<ws-backend-name>'`（在 `MultiBackendProvider` 下为必填项，在单后端 `NetronProvider` 下则禁止传入）。若该后端采用延迟初始化，订阅会在其首次 `connect` 时自动挂载。

:::note{title="同名选项在服务端具有不同含义"}
`@omnitron-dev/titan` 的多后端实现确实会依据健康状态进行路由——它会跳过被标记为不健康的后端，并内置断路器。同一个选项名在同一个 Monorepo 的两个包中有不同语义，而浏览器端包中的该选项并不参与任何路由决策。
:::

## 共享缓存 {#shared-cache}

Provider 的查询引擎持有一个在所有后端间共享的单一 `QueryCache`，受 `cacheOptions` 约束（类型为 `MultiBackendQueryEngineConfig`，扩展自 `QueryLimits`，其中 `maxConcurrent` 默认为 `16`，`maxQueued` 默认为 `256`）。缓存条目通过缓存键区分——当多个后端存在同名服务时，请将后端名称编码到键中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` 会订阅 `client.onQueryScopeChange`（监听已配置的 `AuthenticationClient` 实例及后端配置变更），同时还支持传入显式的 `cacheScope?: string | number` 属性以区分应用级边界（例如租户、组织或权限修订版本——切勿传入令牌）。当鉴权作用域或 `cacheScope` 任意一方发生变化时，Provider 会重建一个新的 `MultiBackendQueryEngine`，而不会断开或重新打开传输连接（`pendingConnections` 和传输连接所有权始终严格绑定在 `client` 上）。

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

适用于原生 JS / Web Worker / SSR 场景：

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

若想按名称而非通过路由访问特定后端，`client.backend('media')` 会返回对应的 `BackendClient`。从 `@omnitron-dev/netron-browser/client/multi-backend` 导入 `createMultiBackendClient` / `MultiBackendClient`（或从 `@omnitron-dev/netron-browser/client/backend` 导入 `BackendClient`）会延迟加载传输层，仅在首次调用 `connect()` / `invoke()` 时动态导入已配置的 HTTP 或 WebSocket 客户端模块，同时共享并发初始化并在 `disconnect()` 或 `destroy()` 先行执行时中止尚未完成的导入（抛出 `DOMException('Backend disconnected', 'AbortError')`）。构造函数同一性在根入口、`/client`、`/client/backend` 与 `/client/multi-backend` 之间保持一致。底层的 `BackendPool` 仅承担注册表职责：提供 `get(name)`、`connect(name)`、`connectAll()`，自身不包含路由逻辑。

`MultiBackendProvider` 接收的正是同一个客户端——路由逻辑位于客户端内部，Provider 仅负责补充 React 订阅胶水层。正是这种分离设计，使得上述客户端无需任何修改即可在 Worker 或 SSR 渲染过程中正常运行。

## 路由模式 {#routing-patterns}

并非 glob 语法。字符串模式按**前缀**（或精确）匹配；需要更强的表达能力时请使用 `RegExp`。模式会按数组顺序依次尝试，首个命中即生效——与模式长度无关。

| 模式 | 匹配 | 不匹配 |
| ---- | ---- | ------ |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 该确切名称，以及任何以此开头的名称 | — |

`'users.*'`、`'*.public'` 和 `'**'` 在这里都只是普通字符串：`*` 没有任何特殊含义，因此 `'users.*'` 仅匹配字面名称以 `users.*` 开头的服务。要承接“其余所有服务”，请设置 `defaultBackend`——它就是兜底目标，只要没有任何显式映射或模式匹配成功就会生效。

解析顺序：`routing.services`（精确匹配，直接胜出） → `routing.patterns`（按顺序匹配） → `defaultBackend`。

不支持函数形式的路由规则：`routing` 仅接受 `services` 和 `patterns`，遇到前缀匹配无法表达的场景时可使用 `RegExp` 模式作为补充手段。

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

`@omnitron-dev/prism/netron` 直接从 `@omnitron-dev/netron-react` 重新导出 `MultiBackendProvider`（连同 `createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits` 以及各 Netron Hook），从而与 Prism 的 UI 及鉴权守卫组件共同构成单一导入入口：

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

该导出为透传重导出，行为与 `@omnitron-dev/netron-react` 中的 `MultiBackendProvider` 完全一致——如需启用 Prism 主题和设置，请另行挂载 `<PrismProvider>`。

## 最佳实践 {#best-practices}

- **每个应用只配置一个 `MultiBackendProvider`**，并挂载在根组件处。
- **以路由配置作为契约。** 组件不应感知自身请求落在哪个后端上。
- **按逻辑职责划分后端边界。** 不要随意拆分，仅当扩缩容、归属权或生命周期确实存在差异时再进行拆分。
- **在扇出架构中跨后端共享 `AuthenticationClient`**。
- **为依赖特定后端的路由使用 `RequireBackendConnection`**——快速失败（fail-fast）的用户体验优于令人困惑的加载中状态。
- **在能够做出响应的层级处理后端宕机。** 客户端不会将请求从不健康的后端自动改道，因此必须在某个后端不可用时仍能运行的组件需要自行提供降级方案。

## 反模式 {#anti-patterns}

- **按路由分别挂载 `MultiBackendProvider`。** 会失去连接共享与缓存共享，导致每次路由切换都重新建连。
- **在扇出架构中为每个后端配置独立的 `AuthenticationClient`。** 会产生多个实例、令牌不一致，且登出操作无法联动传播。
- **编写兜底通配模式。** 这里既没有可用于编写通配规则的 glob 语法，`defaultBackend` 本身也已经承担了兜底职责。
- **在 `MultiBackendProvider` 内调用 `useService`，或在各组件中硬编码后端名称。** `useService` 仅适用于单后端 `<NetronProvider>`；在 `<MultiBackendProvider>` 中，请通过 `useMultiBackend().client.service<T>(name)` 进行路由，或将后端名称集中封装在基于 `useBackendService` 的领域 Hook 中。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 单后端等效实现
- [认证管理器](./auth.md) — 跨后端共享认证
- [缓存](./caching.md) — 跨后端共享缓存
- [传输层](./transports.md) — 每个后端对应的传输层
