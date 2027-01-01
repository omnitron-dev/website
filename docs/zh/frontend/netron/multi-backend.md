---
sidebar_position: 8
id: "zh/frontend/netron/multi-backend"
slug: "/zh/docs/frontend/netron/multi-backend"
title: "多后端"
description: "单一前端连接多个 Netron 服务端——路由、Hook 与组件。"
locale: "zh"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# 多后端 {#multi-backend}

当应用需要与多个 Netron 后端通信时（常见于扇出架构），请为所有后端构建一个客户端，并将其交给 `MultiBackendProvider`。

基于该客户端的设计形态，在看示例之前有两点值得先了解。首先，各后端位于**同一个 `baseUrl` 下，按路径区分**——即在同一个网关下挂载 `/auth`、`/media`、`/streams`，而不是为每个主机名单独创建一个客户端。其次，Provider 本身不负责构建客户端，而是接收你已构建好的客户端实例，因此同一个客户端无需第二套配置即可在 React 之外的环境（如 Worker、SSR 渲染过程或测试）中使用。

## 基本配置 {#setup}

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

字符串模式按**前缀**匹配，而非 glob 通配符——参见[路由模式](#routing-patterns)。未匹配到任何规则的调用会路由至 `defaultBackend`，不会抛出异常。

## 默认后端 {#default-backend}

`defaultBackend` 用于接收所有未被路由规则命中的请求，实际使用中建议务必指定——若不设置，系统会默认使用配置中的第一个后端，从而使兜底目标依赖对象键的顺序。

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

所有未命中的服务都会路由到 `defaultBackend`。当大部分服务集中在一个后端、仅有少数服务被拆分出去时，这种配置非常实用。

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

`useBackendService(backend, service)` 会显式指定目标后端，从而跳过路由器的模式匹配。当向 `useBackend` 或 `useBackendService` 传入 `autoConnect: true` 时，如果该后端已记录连接拒绝错误（`backendState?.error`），自动连接会停止，以防止无限重连循环；在连接被拒绝后，请显式调用 `connect()` 进行重试。

## 路由式 `useService` {#routed-useservice}

使用路由形式时，路由器会根据服务名称自动解析目标后端：

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

推荐使用基于路由的形式——组件无需知道服务部署在哪个后端上，路由配置本身就是契约。

## 按后端使用的 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 按名称获取带类型的后端客户端 |
| `useBackendConnectionState(name)` | 获取单个后端的连接状态 |
| `useBackendService(backend, service)` | 从指定后端获取带类型的服务 |
| `useBackendQuery(backend, query)` | 针对指定后端发起查询 |
| `useBackendMutation(backend, mutation)` | 针对指定后端发起变更 |
| `useAllBackendsConnected()` | 仅当所有后端均已连接时返回 `true` |
| `useAnyBackendConnected()` | 只要至少有一个后端已连接即返回 `true` |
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

使用 `RequireAllBackends` 或 `RequireAnyBackend` 可以检查 Provider 中的所有后端。若只需检查指定子集，请向 `MultiBackendConnectionAware` 传入 `backends` 和 `requireAll`。当你提供未连接时的降级内容（fallback）后，其子组件会在所选条件满足时渲染。

## 按后端认证 {#per-backend-auth}

后端的 `auth` 字段可以接收你已构建好的 `AuthenticationClient`，也可以传入用于由客户端创建实例的 `AuthOptions`：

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

省略 `auth` 即表示该后端不启用认证；不存在 `auth: false` 这种写法。

仅当多个后端接受相同凭据时，才在它们之间共享同一个 `AuthenticationClient`。对于不同的身份，请分配各自独立的客户端。上例将令牌保存在内存中；如果应用需要在浏览器中持久化存储，请使用显式的 `LocalTokenStorage` 适配器。

## 健康检查 {#health-checks}

客户端底层的 `BackendPool` 可以轮询各个后端：配置项为 `enableHealthChecks`（默认关闭）和 `healthCheckInterval`（30 秒）。它提供的是**可观测性，而非路由切换**。

库内部没有任何逻辑会读取该检查结果标志：`invoke(backend, service, method)` 的后端名称由调用方指定，因此健康检查结果不会改变任何路由决策。唯一的消费方是公开的 `getHealthyBackends()` / `getUnhealthyBackends()` 方法——它们可用于状态指示器，或者作为你自己实现故障转移的入口。

因此，库中没有 `failover` 映射、`onUnhealthy` 策略或请求队列。向已宕机的后端发起调用时，会像其他普通调用一样直接失败。

### 排空指定后端 {#draining-a-named-backend}

若要在维护或下线期间暂停向特定后端发送新的 RPC 请求，同时允许进行中的调用正常完成，可以在启动时设置 `draining: true`，或调用 `client.setBackendDraining('core', true)`，并通过 `client.getBackendStatus('core')` 查看状态（`BackendAdmission`：`{ draining, inFlight }`）：

- 新发起的调用（包括通过此前获取的服务代理发起的调用）会立即以 `TitanError`（`ErrorCode.SERVICE_UNAVAILABLE`，`details: { draining: true }`）拒绝，HTTP 认证及网络重试会停止，并且该后端会从 `getHealthyBackends()` 和 `ServiceRouter.isBackendAvailable()` 中排除。
- 已命名的服务**绝不会**被重新路由到其他后端。
- `removeBackend` 和 `updateBackend` 会在等待 `destroy()` 之前立即退役先前的连接池条目，从而确保已持有的代理不会在同名替代后端上重新打开连接（除非传入了 `config.draining`，否则 `updateBackend` 会保留当前的 `draining` 状态）。

### `MultiBackendProvider` 下的 WebSocket 订阅 {#multi-backend-subscriptions}

在 `MultiBackendProvider` 内使用 [`useSubscription`](./react.md#usesubscription--live-data) 时，请传入指向已启用 WebSocket 后端的 `backend: '<ws-backend-name>'`（在 `MultiBackendProvider` 下为必填项，在单后端 `NetronProvider` 下禁止传入）。如果该后端采用延迟初始化，订阅会在其首次 `connect` 时自动挂载。

:::note{title="同名选项在服务端具有不同含义"}
`@omnitron-dev/titan` 的多后端实现确实会依据健康状态进行路由——它会跳过标记为不健康的后端，并内置断路器。同一个选项名在同一个 Monorepo 的两个包中含义不同，而浏览器端这一侧不会据此做任何决策。
:::

## 共享缓存 {#shared-cache}

Provider 的查询引擎持有一个由所有后端共享的单一 `QueryCache`，受 `cacheOptions` 约束（`MultiBackendQueryEngineConfig`，扩展自 `QueryLimits`，其中 `maxConcurrent` 默认为 `16`，`maxQueued` 默认为 `256`）。缓存键用于区分不同条目——当多个后端存在同名服务时，请将后端名称编码到缓存键中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` 会订阅 `client.onQueryScopeChange`（监听已配置的 `AuthenticationClient` 实例及后端配置变更），同时还支持显式的 `cacheScope?: string | number` 属性，用于划分应用级边界（例如租户、组织或权限修订版本——切勿传入令牌）。当认证作用域或 `cacheScope` 任一发生变更时，Provider 会构建一个新的 `MultiBackendQueryEngine`，而不会断开或重新打开传输连接（`pendingConnections` 和传输所有权始终严格绑定到 `client`）。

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

## 后端池（无 React） {#backend-pool-no-react}

适用于原生 JS / Web Worker / SSR：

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

如需按名称而非路由访问后端，`client.backend('media')` 会返回对应的 `BackendClient`。从 `@omnitron-dev/netron-browser/client/multi-backend` 导入 `createMultiBackendClient` / `MultiBackendClient`（或从 `@omnitron-dev/netron-browser/client/backend` 导入 `BackendClient`）会延迟加载传输模块，仅在首次调用 `connect()` / `invoke()` 时动态导入所配置的 HTTP 或 WebSocket 客户端模块，共享并发初始化过程，并在 `disconnect()` 或 `destroy()` 先行执行时中止挂起的导入（`DOMException('Backend disconnected', 'AbortError')`）。构造函数身份在根入口、`/client`、`/client/backend` 和 `/client/multi-backend` 之间保持一致。其底层的 `BackendPool` 仅作为注册表使用：提供 `get(name)`、`connect(name)`、`connectAll()`，自身不包含任何路由逻辑。

`MultiBackendProvider` 接收的正是这个客户端——路由逻辑位于客户端内，Provider 只负责添加 React 订阅胶水层。正是这种分离设计，使上述客户端无需修改即可在 Worker 或 SSR 渲染过程中运行。

## 路由模式 {#routing-patterns}

不是 glob 通配符。字符串模式按**前缀**（或精确）匹配；任何更复杂的匹配需求都应使用 `RegExp`。模式会按数组顺序依次尝试，首个匹配项胜出——与模式长度无关。

| 模式 | 匹配 | 不匹配 |
| ---- | ---- | ------ |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 与该名称完全一致，以及任何以其开头的名称 | — |

在这里，`'users.*'`、`'*.public'` 和 `'**'` 都只是普通字符串：`*` 没有任何特殊含义，因此 `'users.*'` 只会匹配字面以 `users.*…` 命名的服务。如需“匹配其余所有服务”，请设置 `defaultBackend`——它就是兜底目标，会在没有任何显式映射或模式匹配时生效。

解析顺序：`routing.services`（精确匹配，直接胜出） → `routing.patterns`（按顺序匹配） → `defaultBackend`。

路由不支持函数形式：`routing` 接收 `services` 和 `patterns`，而 `RegExp` 模式则是前缀匹配无法表达时的逃生出口。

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

`@omnitron-dev/prism/netron` 直接从 `@omnitron-dev/netron-react` 重新导出了 `MultiBackendProvider`（以及 `createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits` 和各类 Netron Hook），与 Prism 的 UI 及认证守卫组件一起构成统一的导入入口：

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

这是一个透传重导出，其行为与 `@omnitron-dev/netron-react` 的 `MultiBackendProvider` 完全一致——如需使用 Prism 主题与设置，请单独挂载 `<PrismProvider>`。

## 最佳实践 {#best-practices}

- **每个应用只使用一个 `MultiBackendProvider`**，并挂载在根组件。
- **路由配置即契约。** 组件不应关心请求具体发往哪个后端。
- **按逻辑边界划分后端。** 不要随意拆分；仅在扩展性、归属权或生命周期确实存在差异时再拆分。
- **在扇出架构中跨后端共享 `AuthenticationClient`。**
- **对依赖特定后端就绪的路由使用 `RequireBackendConnection`**——快速失败的用户体验胜过莫名其妙的加载中状态。
- **在能够处理的位置应对后端不可用的情况。** 客户端不会将请求从不健康的后端重新路由，因此必须在某个后端离线时保持可用的组件，需要自行提供降级逻辑。

## 反模式 {#anti-patterns}

- **按路由挂载 `MultiBackendProvider`。** 会失去连接共享和缓存共享，并在每次路由切换时重新建立连接。
- **在扇出架构中为每个后端创建独立的 `AuthenticationClient`。** 会产生多个实例、令牌不一致，且登出操作无法同步传播。
- **编写全匹配模式（catch-all）。** 这里没有可用于编写此类规则的 glob 语法，而且 `defaultBackend` 本身就已经承担了兜底职责。
- **在组件中硬编码后端名称。** 请使用（路由式的）`useService`，使组件与传输和后端拓扑解耦。

## 另请参阅 {#see-also}

- [netron-react](./react.md) —— 单后端对应文档
- [认证管理器](./auth.md) —— 跨后端共享认证
- [缓存](./caching.md) —— 跨后端共享缓存
- [传输层](./transports.md) —— 按后端配置传输
