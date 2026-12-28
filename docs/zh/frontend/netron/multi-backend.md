---
sidebar_position: 8
id: "zh/frontend/netron/multi-backend"
slug: "/zh/docs/frontend/netron/multi-backend"
title: "多后端"
description: "一个前端，多个 Netron 服务器——路由、Hook 与组件。"
locale: "zh"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# 多后端 {#multi-backend}

当应用需要与多个 Netron 后端通信时（常见于扇出架构），请为所有后端构建一个统一客户端，并将其传入 `MultiBackendProvider`。

在看示例之前，有两点源于该客户端设计形态的特性值得了解。各后端位于**同一个 `baseUrl` 之下，按路径区分**——即网关下挂载 `/auth`、`/media`、`/streams`，而不是为每个主机名单独创建一个客户端。此外，Provider 不会自行构建客户端，而是接收你已构建好的客户端实例；正因如此，同一个客户端无需额外配置即可在 React 之外（例如 Worker、SSR 渲染过程或测试中）复用。

## 配置 {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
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

字符串模式按**前缀**匹配，而非 glob 通配符——详见[路由模式](#routing-patterns)。未匹配到任何规则的调用会转交至 `defaultBackend`，不会抛出异常。

## 默认后端 {#default-backend}

`defaultBackend` 用于接收所有未被路由规则匹配的请求，在实际使用中应当显式指定——若不指定，则会使用配置中的第一个后端，从而使兜底行为依赖于对象键的顺序。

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

所有未匹配到的请求都会路由至 `defaultBackend`。当大多数服务都部署在同一个后端、仅少量服务被拆分出去时，这一配置非常实用。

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

`useBackendService(backend, service)` 会显式指定目标后端，从而跳过路由器的模式匹配。当向 `useBackend` 或 `useBackendService` 传入 `autoConnect: true` 时，如果该后端已记录连接被拒绝的错误（`backendState?.error`），自动连接会停止，以防止无限重连循环；在连接被拒绝后，可显式调用 `connect()` 进行重试。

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

推荐使用基于路由器的形式——组件无需关心某个服务部署在哪个后端上，路由配置本身就是契约。

## 按后端区分的 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ------- |
| `useBackend(name)` | 按名称获取带类型信息的后端客户端 |
| `useBackendConnectionState(name)` | 获取指定后端的连接状态 |
| `useBackendService(backend, service)` | 从指定后端获取带类型信息的服务 |
| `useBackendQuery(backend, query)` | 针对指定后端执行查询 |
| `useBackendMutation(backend, mutation)` | 针对指定后端执行变更操作 |
| `useAllBackendsConnected()` | 当且仅当所有后端均已连接时为 true |
| `useAnyBackendConnected()` | 当且仅当至少有一个后端已连接时为 true |
| `useMultiBackendContext()` | 获取完整的上下文值（高级用法） |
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

使用 `RequireAllBackends` 或 `RequireAnyBackend` 可检查 Provider 中的所有后端。若只需检查指定子集，请向 `MultiBackendConnectionAware` 传入 `backends` 和 `requireAll`。当你提供了断连时的兜底回退内容后，其子组件会在所选条件满足时渲染。

## 按后端配置认证 {#per-backend-auth}

后端配置的 `auth` 既可以接收你已构建好的 `AuthenticationClient` 实例，也可以传入 `AuthOptions` 由客户端自动创建：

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

省略 `auth` 即表示该后端无需认证；不存在 `auth: false` 的写法。

仅当多个后端接受相同凭据时才应在它们之间共享同一个 `AuthenticationClient`；不同身份应分配独立的客户端实例。上述示例将令牌保存在内存中。如果应用需要在浏览器端持久化保存令牌，请显式使用 `LocalTokenStorage` 适配器。

## 健康检查 {#health-checks}

客户端底层的 `BackendPool` 支持对其管理的后端进行轮询检测：`enableHealthChecks`（默认关闭）和 `healthCheckInterval`（默认 30s）。该机制带来的是**可观测性，而非自动切换**。

库内部不会读取健康检查产生的状态标志：`invoke(backend, service, method)` 由调用方直接传入后端名称，因此不存在需要依据健康状态调整的路由决策。唯一读取该状态的只有公开方法 `getHealthyBackends()` 和 `getUnhealthyBackends()`——它们适用于状态指示器，也是你自行实现故障转移逻辑的切入点。

因此，这里没有 `failover` 映射、没有 `onUnhealthy` 策略，也没有请求队列。向已宕机后端发起的调用会像其他普通调用一样直接失败。

:::note{title="服务端同名选项的含义有所不同"}
`@omnitron-dev/titan` 的多后端确实会依据健康状态进行路由——它会跳过被标记为不健康的后端，并内置了熔断器。同一个选项名在同一个 monorepo 的两个包中含义不同，而浏览器端这一侧不会据此做出任何路由决策。
:::

## 共享缓存 {#shared-cache}

Provider 的查询引擎持有单个跨所有后端共享的 `QueryCache`，受 `cacheOptions` 约束（类型为 `MultiBackendQueryEngineConfig`，继承自 `QueryLimits`，其中 `maxConcurrent` 默认为 `16`，`maxQueued` 默认为 `256`）。缓存条目通过缓存键（cache key）区分——当同一个服务名存在于多个后端时，请将后端名称编码进缓存键中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` 会订阅 `client.onQueryScopeChange`（监听已配置的 `AuthenticationClient` 实例及后端配置变更），同时还支持显式传入 `cacheScope?: string | number` 属性以划分应用级边界（例如租户、组织或权限版本——切勿传入令牌）。当认证作用域或 `cacheScope` 任一发生变更时，Provider 会构建一个新的 `MultiBackendQueryEngine`，而不会断开或重新打开传输连接（`pendingConnections` 和传输层所有权始终严格绑定在 `client` 上）。

跨后端缓存失效——桥接后的客户端会在共享缓存上执行失效操作：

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

若需按名称而非通过路由访问某个后端，`client.backend('media')` 会返回其对应的 `BackendClient`。底层的 `BackendPool` 仅作为注册表存在，提供 `get(name)`、`connect(name)`、`connectAll()` 方法，自身不包含任何路由逻辑。

`MultiBackendProvider` 接收的正是同一个客户端实例——路由逻辑位于客户端中，Provider 仅负责补充 React 订阅层粘合逻辑。正是这种职责分离，使得上述客户端无需修改即可在 Worker 或 SSR 渲染过程中直接运行。

## 路由模式 {#routing-patterns}

这里并非 glob 匹配。字符串模式按**前缀**（或精确）匹配；若需要更强的表达能力，请使用 `RegExp`。模式会按数组顺序依次尝试，最先匹配到的规则生效——模式本身的长度不影响优先级。

| 模式 | 匹配 | 不匹配 |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 精确匹配该名称，以及任何以其开头的名称 | — |

在这里，`'users.*'`、`'*.public'` 和 `'**'` 都只是普通字符串：`*` 没有特殊含义，因此 `'users.*'` 只会匹配字面名称以 `users.*` 开头的服务。若要处理“其他所有情况”，请设置 `defaultBackend`——它才是真正的兜底项，在没有任何显式映射和模式匹配时生效。

解析顺序：`routing.services`（精确匹配，直接胜出） → `routing.patterns`（按顺序匹配） → `defaultBackend`。

不支持函数形式：`routing` 仅接受 `services` 和 `patterns`，对于前缀无法表达的匹配需求，可使用 `RegExp` 模式作为逃生通道。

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

`@omnitron-dev/prism/netron` 直接从 `@omnitron-dev/netron-react` 重新导出了 `MultiBackendProvider`（连同 `createMultiBackendClient`、`QueryCapacityError`、`QueryLimits` 及相关 Netron Hook），从而与 Prism 的 UI 组件和认证守卫组件一起提供统一的导入入口：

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

它是行为与 `@omnitron-dev/netron-react` 中的 `MultiBackendProvider` 完全一致的透传重导出——如需使用 Prism 主题与设置，请另行挂载 `<PrismProvider>`。

## 最佳实践 {#best-practices}

- **每个应用只保留一个 `MultiBackendProvider`**，挂载在根组件处。
- **路由配置即契约。** 组件不应知晓请求实际发往哪个后端。
- **按逻辑职责划分后端边界。** 不要随意拆分；仅当扩展性、归属关系或生命周期确实存在差异时才进行拆分。
- **在扇出架构中跨后端共享 `AuthenticationClient`。**
- **对于依赖特定后端可用性的路由，使用 `RequireBackendConnection`**——快速失败（fail-fast）的用户体验远胜于莫名卡住的加载状态。
- **在能够处理降级的位置应对后端不可用。** 客户端不会自动将请求从不健康的后端切走，因此必须在某个后端下线时仍能正常工作的组件需要自行提供回退逻辑。

## 反模式 {#anti-patterns}

- **按路由挂载 `MultiBackendProvider`。** 这会失去连接共享和缓存共享能力，并在每次路由切换时重新建立连接。
- **在扇出架构中为每个后端创建独立的 `AuthenticationClient`。** 这会导致存在多个实例、令牌不一致，且登出状态无法同步传播。
- **编写通配兜底模式。** 这里不支持用 glob 编写此类规则，而且 `defaultBackend` 本身就已经承担了兜底职责。
- **在组件中硬编码后端名称。** 请使用（路由式的）`useService`，以保持组件与传输层的解耦。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 单后端等效用法
- [认证管理器](./auth.md) — 跨后端共享认证
- [缓存](./caching.md) — 跨后端共享缓存
- [传输层](./transports.md) — 按后端配置传输层
