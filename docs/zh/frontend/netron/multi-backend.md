---
sidebar_position: 8
id: "zh/frontend/netron/multi-backend"
slug: "/zh/docs/frontend/netron/multi-backend"
title: "多后端"
description: "一个前端连接多个 Netron 服务器——路由、Hooks 与组件。"
locale: "zh"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# 多后端 {#multi-backend}

当应用需要与多个 Netron 后端通信时（常见于扇出架构），请为所有后端构建一个统一的客户端，并将其传递给 `MultiBackendProvider`。

由该客户端的设计形态衍生出两点特性，在查看示例前值得先了解清楚。首先，各后端共用**同一个 `baseUrl`，通过路径区分**——例如在一个网关下挂接 `/auth`、`/media`、`/streams`，而不是为每个主机名单独创建一个客户端。其次，Provider 本身不负责构建客户端，而是接收你已构建好的实例，这也是同一个客户端无需额外配置即可在 React 之外（如 Worker、SSR 渲染流程或测试环境）直接使用的原因。

## 配置与初始化 {#setup}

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

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

字符串模式采用**前缀**匹配，而非 glob 通配符——详见[路由模式](#routing-patterns)。未匹配到任何规则的调用将路由至 `defaultBackend`，不会抛出异常。

## 默认后端 {#default-backend}

`defaultBackend` 用于承接所有未被路由规则匹配的请求，在实际使用中属于必填项——若未指定，系统将默认使用配置中的第一个后端，这会导致兜底行为依赖于对象键的顺序。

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

所有未匹配的服务都会路由到 `defaultBackend`。当大多数服务位于同一个后端、仅有少数服务被拆分独立部署时，这种方式尤为实用。

## 针对特定后端的服务 Hooks {#per-backend-service-hooks}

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

`useBackendService(backend, service)` 会显式指定目标后端，从而跳过路由器的模式匹配。

## 基于路由的 `useService` {#routed-useservice}

使用路由形式的 Hook 时，路由器会根据服务名称自动解析目标后端：

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

推荐使用基于路由的方式——组件无需关心某个服务部署在哪个后端上，路由配置本身即作为双方的契约。

## 针对特定后端的 Hooks {#per-backend-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 按名称获取带类型约束的后端客户端 |
| `useBackendConnectionState(name)` | 获取单个后端的连接状态 |
| `useBackendService(backend, service)` | 从指定后端获取带类型约束的服务 |
| `useBackendQuery(backend, query)` | 针对指定后端执行查询（Query） |
| `useBackendMutation(backend, mutation)` | 针对指定后端执行变更（Mutation） |
| `useAllBackendsConnected()` | 当且仅当所有后端均已连接时返回 true |
| `useAnyBackendConnected()` | 至少有一个后端已连接时返回 true |
| `useMultiBackendContext()` | 获取完整上下文值（高级用法） |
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

使用 `RequireAllBackends` 或 `RequireAnyBackend` 可检查 Provider 中的所有后端。若需检查指定的后端子集，请向 `MultiBackendConnectionAware` 传入 `backends` 和 `requireAll`。当你提供未连接时的兜底（fallback）内容后，只有在满足所选连接条件时才会渲染其子组件。

## 按后端配置认证 {#per-backend-auth}

每个后端的 `auth` 选项既可以接收你已构建好的 `AuthenticationClient`，也可以传入 `AuthOptions` 交由客户端自动创建：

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

省略 `auth` 即表示该后端无需认证；不存在 `auth: false` 这样的配置项。

仅当多个后端接受相同的凭据时，才应在它们之间共享同一个 `AuthenticationClient`；若对应不同的身份体系，请为其分别分配独立的客户端。上述示例将令牌保存在内存中；如果应用需要在浏览器端持久化存储，请显式配置 `LocalTokenStorage` 适配器。

## 健康检查 {#health-checks}

客户端底层的 `BackendPool` 支持定期轮询各后端，相关配置为 `enableHealthChecks`（默认关闭）和 `healthCheckInterval`（30 秒）。这一机制提供的是**可观测性，而非自动切换**。

库内部没有任何逻辑会读取健康检查产生的状态标志：`invoke(backend, service, method)` 直接采用调用方传入的后端名称，因此不存在可受健康状态结果影响的路由决策。唯一会消费这些状态的是公开方法 `getHealthyBackends()` 与 `getUnhealthyBackends()`——它们可用于展示状态指示器，也可作为你自行实现故障转移逻辑的基础。

因此，库中既没有 `failover` 映射表，也没有 `onUnhealthy` 策略或请求队列。向已宕机的后端发起调用时，会像其他普通调用一样直接失败。

:::note{title="同名选项在服务端具有不同的含义"}
`@omnitron-dev/titan` 的多后端实现确实会依据健康状态进行路由——它会跳过被标记为不健康的后端，并内置了熔断器。同一个 Monorepo 中的两个包使用了相同的选项名称，但在浏览器端该选项并不会参与任何路由决策。
:::

## 共享缓存 {#shared-cache}

Provider 的查询引擎维护着一个由所有后端共享的单一 QueryCache。缓存条目通过缓存键（Cache Key）进行区分——当同一服务名称同时存在于多个后端时，请将后端标识编码进缓存键中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

跨后端缓存失效——桥接客户端（bridged client）会在共享缓存上执行失效操作：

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

## 后端池（非 React 环境） {#backend-pool-no-react}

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

若需按名称而非路由规则访问特定后端，可通过 `client.backend('media')` 获取对应的 `BackendClient`。其底层的 `BackendPool` 仅作为后端注册表，提供 `get(name)`、`connect(name)`、`connectAll()` 等方法，自身不包含任何路由逻辑。

`MultiBackendProvider` 接收的正是这个客户端实例——路由逻辑完全封装在客户端内部，而 Provider 仅负责提供 React 的订阅粘合层。正是这种分离设计，使得上述客户端无需任何修改即可在 Worker 或 SSR 渲染流程中正常运转。

## 路由模式 {#routing-patterns}

此处不支持 glob 语法。字符串模式按**前缀**（或精确）匹配；若需要更丰富的表达能力，请使用 `RegExp`。模式规则按数组顺序依次尝试，首个命中者生效——与模式字符串长度无关。

| 模式 | 匹配示例 | 不匹配示例 |
| ---- | -------- | ---------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 该精确名称，以及任何以其开头的名称 | — |

在这里，`'users.*'`、`'*.public'` 和 `'**'` 都只是普通字符串：`*` 不具有任何通配符含义，因此 `'users.*'` 仅匹配字面名称为 `users.*…` 的服务。若要匹配“其余所有服务”，请设置 `defaultBackend`——它作为兜底选项，会在没有显式映射且没有任何模式命中时生效。

解析优先级顺序：`routing.services`（精确匹配，直接胜出）→ `routing.patterns`（按顺序匹配）→ `defaultBackend`。

不支持函数形式的匹配器：`routing` 仅接受 `services` 和 `patterns`；对于前缀匹配无法表达的规则，可通过 `RegExp` 模式来解决。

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

Prism 重新导出了 `MultiBackendProvider`，并附带了额外的默认集成能力（主题系统、设置存储 Hooks、Snackbar 宿主容器）：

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

对于已经使用 Prism 的应用，建议优先选用 Prism 提供的版本——它会自动接入 Prism 上下文。

## 最佳实践 {#best-practices}

- **每个应用只挂载一个 `MultiBackendProvider`**，并置于根节点。
- **将路由配置视为契约。** 组件不应知晓自己请求的是哪个后端。
- **依据逻辑职责划分后端边界。** 不要随意拆分，仅当扩展性、归属权或生命周期确实存在差异时才进行划分。
- **在扇出架构中跨后端共享 `AuthenticationClient`**。
- **针对依赖特定后端的路由使用 `RequireBackendConnection`**——快速失败（fail-fast）的用户体验远胜于令人困惑的无限加载状态。
- **在能够采取补救措施的位置处理后端宕机。** 客户端不会自动将请求从不健康的后端切走，因此必须在某个后端离线时仍能正常运行的组件需要自行实现降级逻辑。

## 反模式 {#anti-patterns}

- **为每个路由单独挂载 `MultiBackendProvider`。** 这会丧失连接共享与缓存能力，并在每次路由切换时触发重新连接。
- **在扇出架构中为每个后端创建独立的 `AuthenticationClient`。** 这会导致实例冗余、令牌不一致，且登出状态无法同步传播。
- **编写全匹配（catch-all）通配规则。** 路由配置不支持 glob 语法，且 `defaultBackend` 本身就承担了兜底职责。
- **在组件中硬编码后端名称。** 请使用（基于路由的）`useService`，让组件保持与传输层解耦。

## 延伸阅读 {#see-also}

- [netron-react](./react.md) —— 单后端下的等价用法
- [认证管理器](./auth.md) —— 跨后端共享认证
- [缓存](./caching.md) —— 跨后端共享缓存
- [传输层](./transports.md) —— 按后端配置传输协议
