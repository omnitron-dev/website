---
sidebar_position: 8
id: "zh/frontend/netron/multi-backend"
slug: "/zh/docs/frontend/netron/multi-backend"
title: "多后端"
description: "单前端连接多个 Netron 服务器——路由、Hook 与组件。"
locale: "zh"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# 多后端 {#multi-backend}

当应用需要与多个 Netron 后端通信时（常见于扇出架构），可以为它们统一构建一个客户端，并将其传递给 `MultiBackendProvider`。

由该客户端的结构衍生出两点特性，在看示例之前值得先行了解：首先，各后端位于**同一个 `baseUrl` 下，通过路径区分**——即网关之下挂载 `/auth`、`/media`、`/streams`，而非为每个主机名单独创建一个客户端。其次，Provider 并不负责创建客户端，而是接收你创建好的实例；正因如此，同一个客户端无需额外配置即可在 React 之外的环境（如 Worker、SSR 渲染过程或测试）中复用。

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

字符串模式按**前缀**匹配，而非作为 glob 通配符——参见[路由模式](#routing-patterns)。未匹配到任何模式的调用会路由至 `defaultBackend`，而不会抛出异常。

## 默认后端 {#default-backend}

`defaultBackend` 是所有未匹配到路由的请求的去向，在实际使用中属于必填项——若未指定，则会使用配置中的第一个后端，导致回退行为依赖于键的顺序。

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

所有未匹配的服务都会路由到 `defaultBackend`。当大部分服务位于同一个后端、仅少量服务被拆分出去时，这种方式非常实用。

## 指定后端的服务 Hook {#per-backend-service-hooks}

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

`useBackendService(backend, service)` 会显式寻址到指定后端，从而绕过路由器的模式匹配。当向 `useBackend` 或 `useBackendService` 传入 `autoConnect: true` 时，如果该后端已经记录了连接被拒绝错误（`backendState?.error`），自动连接就会停止，以防止无限重连循环；在连接被拒绝后，需要显式调用 `connect()` 来重试。

## 路由化的 `useService` {#routed-useservice}

使用路由化形式时，路由器会根据服务名称解析目标后端：

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

推荐使用基于路由器的写法——组件无需关心服务具体部署在哪个后端上，路由配置本身就是契约。

## 按后端使用的 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 按名称获取带类型的后端客户端 |
| `useBackendConnectionState(name)` | 获取单个后端的连接状态 |
| `useBackendService(backend, service)` | 从指定后端获取带类型的服务 |
| `useBackendQuery(backend, query)` | 针对指定后端执行查询 |
| `useBackendMutation(backend, mutation)` | 针对指定后端执行变更 |
| `useAllBackendsConnected()` | 当且仅当所有后端均已连接时返回 true |
| `useAnyBackendConnected()` | 当且仅当至少有一个后端已连接时返回 true |
| `useMultiBackendContext()` | 获取完整的上下文对象（高级用法） |
| `useMultiBackendConnectionState()` | 获取所有后端的连接状态 |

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

使用 `RequireAllBackends` 或 `RequireAnyBackend` 可检查 Provider 中的所有后端。若只需检查指定子集，请向 `MultiBackendConnectionAware` 传入 `backends` 和 `requireAll`。当你提供未连接时的兜底内容后，只要所选条件满足，其子组件便会渲染。

## 按后端配置的认证 {#per-backend-auth}

后端的 `auth` 既可以接收你已经创建好的 `AuthenticationClient`，也可以传入 `AuthOptions` 由客户端自行构建：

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

省略 `auth` 即表示该后端无需认证；不存在 `auth: false` 这一配置项。

仅当多个后端接受相同凭据时，才在它们之间共享同一个 `AuthenticationClient`；对于不同的身份，应分配各自独立的客户端。上方示例将令牌保存在内存中；若应用需要在浏览器端持久化存储，请显式使用 `LocalTokenStorage` 适配器。

## 健康检查 {#health-checks}

客户端底层的 `BackendPool` 支持对各个后端进行轮询：`enableHealthChecks`（默认关闭）与 `healthCheckInterval`（30 秒）。它所提供的是**可观测性，而非自动切换**。

库内部没有任何逻辑会读取这一状态标志：`invoke(backend, service, method)` 的后端名称由调用方直接指定，因此健康检查结果不会改变任何路由决策。唯一读取该状态的是公开方法 `getHealthyBackends()` 与 `getUnhealthyBackends()`——它们可用于实现状态指示器，也是你自行构建故障转移逻辑的切入点。

因此，这里既没有 `failover` 映射表，也没有 `onUnhealthy` 策略或请求队列。向已宕机后端发起的调用会与普通失败调用一样直接报错。

:::note{title="同名选项在服务端具有不同含义"}
`@omnitron-dev/titan` 中的多后端确实会根据健康状态进行路由——它会跳过标记为不健康的后端，并配有熔断器。同一个选项名，在同一个 Monorepo 的两个包中表现各异，而浏览器端的这个实现并不会基于健康状态做任何路由决策。
:::

## 共享缓存 {#shared-cache}

Provider 的查询引擎持有一个由所有后端共享的单一 `QueryCache`，受 `cacheOptions`（`MultiBackendQueryEngineConfig`，扩展了 `QueryLimits`，其中 `maxConcurrent` 默认为 `16`，`maxQueued` 默认为 `256`）约束。缓存条目通过缓存键区分——当多个后端存在同名服务时，请将后端名称编码进缓存键中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` 会订阅 `client.onQueryScopeChange`（监听已配置的 `AuthenticationClient` 实例及后端配置变更），同时也接收一个显式的 `cacheScope?: string | number` 属性，用于划分应用级缓存边界（例如租户、组织或权限版本——切勿传入令牌）。每当认证作用域或 `cacheScope` 发生变化时，Provider 都会重建一个新的 `MultiBackendQueryEngine`，而不会断开或重新建立传输连接（`pendingConnections` 与传输层所有权始终严格绑定在 `client` 上）。

跨后端缓存失效——桥接客户端会在共享缓存上执行失效操作：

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

若需按名称而非路由访问特定后端，`client.backend('media')` 会返回对应的 `BackendClient`。从 `@omnitron-dev/netron-browser/client/multi-backend` 导入 `createMultiBackendClient` / `MultiBackendClient`（或从 `@omnitron-dev/netron-browser/client/backend` 导入 `BackendClient`）可以延迟加载传输层，使系统仅在首次调用 `connect()` / `invoke()` 时动态导入所配置的 HTTP 或 WebSocket 客户端模块，并在并发初始化时共享状态；若在此之前执行了 `disconnect()` 或 `destroy()`，则会终止挂起的导入（抛出 `DOMException('Backend disconnected', 'AbortError')`）。无论从包根路径、`/client`、`/client/backend` 还是 `/client/multi-backend` 导入，构造函数的同一性均保持一致。位于底层的 `BackendPool` 仅作为注册表存在，提供 `get(name)`、`connect(name)` 和 `connectAll()` 方法，本身不承担任何路由职责。

`MultiBackendProvider` 接收的正是同一个客户端——路由逻辑位于客户端内部，Provider 仅负责补充 React 的订阅胶水层。正是这种职责分离，使得上述客户端无需任何修改即可运行在 Worker 或 SSR 渲染流程中。

## 路由模式 {#routing-patterns}

这里不是 glob 语法。字符串模式按**前缀**（或精确）匹配；任何更复杂的匹配规则请使用 `RegExp`。模式会按数组顺序依次尝试，首个命中的规则生效——模式字符串的长度不参与优先级比较。

| 模式 | 匹配 | 不匹配 |
| ---- | ---- | ------ |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 该精确名称，以及任何以此开头的名称 | — |

`'users.*'`、`'*.public'` 和 `'**'` 在此处均被视为普通字符串：`*` 没有任何特殊含义，因此 `'users.*'` 仅匹配字面名称以 `users.*…` 开头的服务。若要处理“其他所有情况”，请设置 `defaultBackend`——它作为默认回退项，会在没有任何显式映射和模式匹配时生效。

解析顺序：`routing.services`（精确匹配，直接胜出）→ `routing.patterns`（按顺序匹配）→ `defaultBackend`。

这里不提供函数形式的路由规则：`routing` 仅接受 `services` 与 `patterns`，当前缀无法表达某些匹配需求时，`RegExp` 模式便是相应的扩展出口。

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

`@omnitron-dev/prism/netron` 直接从 `@omnitron-dev/netron-react` 重新导出了 `MultiBackendProvider`（以及 `createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits` 和各类 Netron Hook），从而与 Prism 的 UI 组件和认证守卫组件一起构成统一的导入入口：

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

这只是一个透传的重导出，其行为与 `@omnitron-dev/netron-react` 中的 `MultiBackendProvider` 完全一致——如需使用 Prism 的主题和配置，仍需单独挂载 `<PrismProvider>`。

## 最佳实践 {#best-practices}

- **每个应用仅使用一个 `MultiBackendProvider`**，并挂载在应用根部。
- **以路由配置作为契约。** 组件不应知晓自己请求的是哪个后端。
- **按逻辑职责划分后端边界。** 不要随意拆分；仅当扩缩容需求、归属权或生命周期确实不同时才进行拆分。
- 在扇出架构中，跨后端**共享 `AuthenticationClient`**。
- 对于需要特定后端处于可用状态的路由，**使用 `RequireBackendConnection`**——快速失败的用户体验优于莫名其妙的加载状态。
- **在能够做出响应的层级处理后端宕机。** 客户端不会将请求自动重路由至其他健康后端，因此必须在某个后端离线时仍能存活的组件需要自行提供降级方案。

## 反模式 {#anti-patterns}

- **按路由挂载 `MultiBackendProvider`。** 这会导致连接共享和缓存失效，并在每次路由切换时重新建立连接。
- **在扇出架构中为每个后端创建独立的 `AuthenticationClient`。** 这会产生多个实例、导致令牌不一致，且登出操作无法同步传播。
- **编写兜底匹配模式。** 这里不支持通配符语法来编写兜底规则，而且 `defaultBackend` 本身就承担了回退职责。
- **在组件中硬编码后端名称。** 请使用（路由化的）`useService`，以保持组件与传输拓扑解耦。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 单后端对应文档
- [认证管理器](./auth.md) — 跨后端共享认证
- [缓存](./caching.md) — 跨后端共享缓存
- [传输层](./transports.md) — 按后端配置传输方式
