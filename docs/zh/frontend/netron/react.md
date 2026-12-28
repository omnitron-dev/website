---
sidebar_position: 4
id: "zh/frontend/netron/react"
slug: "/zh/docs/frontend/netron/react"
title: "netron-react React 绑定"
description: "面向 Netron RPC 的生产级 React 绑定 —— 提供类型安全的 Hook、多后端支持与身份认证。"
locale: "zh"
canonicalId: "frontend/netron/react"
canonicalSha256: "03f0acc9acf86184"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` 是构建在 [netron-browser](./browser.md) 之上的**可选 React 封装层**，提供 React 18+ / 19 绑定：用于查询（query）、变更（mutation）、订阅（subscription）和无限查询（infinite query）的类型安全 Hook；查询与变更缓存；多后端支持；带路由守卫的身份认证系统；以及开发者工具基础架构。

> **仅当前端使用 React 时才需要安装。** 若使用 Vue / Svelte / Solid / Angular / Lit / 原生 JS —— 请直接使用 [`netron-browser`](./browser.md)，并在对应框架的响应式原语中封装调用即可。
>
> **请勿与 `@omnitron-dev/titan/netron` 中的服务端 Netron 混淆** —— 后者属于 Titan 框架的一部分。本包通过 `netron-browser` 与服务端通信。

在 React Server Component 应用中，请在渲染 Provider 的客户端组件内创建 Netron 客户端。已发布包中的根入口、Hook、身份认证及 React 测试入口均保留了客户端指令（`'use client'`）。服务端代码可以直接导入 `@omnitron-dev/netron-react/cache`，CommonJS 使用方解析的 `@omnitron-dev/netron-protocol` 导出（`TitanError`、`ErrorCode`、`isRetryableError`）与 ESM 使用方完全一致。

已对照 `packages/netron-react/src/` 验证（所有三个查询 Hook 的数据层行为保持一致；无外部数据请求依赖）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 为对等依赖（peer dependency）—— 请同时安装两者。

## Provider 组件 {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)` 与工厂函数 `createNetronClient(config)` 返回同一个 React 客户端。对于带有 Netron WebSocket 监听器的端点，请使用 `'websocket'`。仅在 React 中提供的 `'auto'` 默认值会在服务端初始化 HTTP；而在浏览器中，它必须先完成 WebSocket 握手，再初始化 HTTP。参见[传输方式选择](./transports.md#react-transport-selection)。

> 配置字段名必须精确匹配：使用的是 `cacheTime`（而非 `gcTime`），且 `retry` 接收一个纯数字**或** `RetryConfig` 对象（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）—— 不存在 `maxAttempts`。`defaults` 是一个扁平对象，而不是 `{ queryOptions: … }`。

## Hook 概览 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ------- |
| `useQuery` | 独立调用或代理调用 | 从服务方法获取并缓存数据 |
| `useMutation` | 独立调用或代理调用 | 带缓存失效与乐观更新的变更调用 |
| `useInfiniteQuery` | 独立调用 | 基于页码或游标的分页查询 |
| `useQueries` | 独立调用 | 并行查询 —— 同时发起多个查询，支持可选的 `combine` |
| `useSubscription` | 独立调用 | 与 React 状态同步的实时事件订阅 |
| `useService` | — | 类型化的服务代理，每个方法均带有 `.call` / `.useQuery` / `.useMutation` |
| `createServiceHook` | — | 预先绑定了服务名称的柯里化 `useService` |

以及上下文 Hook：

| Hook | 用途 |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | 从上下文中获取原始客户端 |
| `useNetronConnection` | 响应式连接状态 |
| `useDefaults` | 读取 Provider 级别的默认配置 |
| `useHydration` | SSR 水合（hydration）状态 |

> **代理调用 vs. 独立调用。** `useService` 代理为每个方法暴露了 `.call`、`.useQuery` 和 `.useMutation`。`useInfiniteQuery`、`useQueries` 和 `useSubscription` 则是**独立 Hook** —— 它们不是代理上的方法，需要直接调用并自行构造 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` —— 核心主力 {#usequery--the-workhorse}

通过类型化代理调用（推荐 —— 传入位置参数数组，由于代理会自动提供 `queryKey`/`queryFn`，选项中无需包含它们）：

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

独立调用形式 —— 自行提供 `queryKey` + `queryFn`：

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

返回值（`QueryResult<T>`）包含的内容：

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:           TData | undefined;
  error:          TError | null;
  status:         'idle' | 'loading' | 'success' | 'error';
  isLoading:      boolean;
  isError:        boolean;
  isSuccess:      boolean;
  isIdle:         boolean;
  isFetching:     boolean;   // true also when refetching cached data
  isRefetching:   boolean;   // fetching while not in the initial load
  isStale:        boolean;
  isPreviousData: boolean;   // true while keepPreviousData carries a prior key over
  dataUpdatedAt:  number;
  errorUpdatedAt: number;
  refetch:        () => Promise<QueryResult<TData, TError>>;
  remove:         () => void; // drop this query from the cache
}
```

### 查询选项 {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig`（当 `retry` 为对象时）：

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

默认重试 3 次，硬上限为 `MAX_RETRIES = 10`。遇到不可重试的错误（`retryable === false`，包括 `QueryCapacityError`）、中止/取消错误、身份认证失败，或不可重试的 HTTP 状态码（`ErrorCode.TOO_EARLY` 及可重试错误码除外）时，重试会立即停止。当服务端返回重试窗口（`retryAfterMs` 或 `details.retryAfter`）时，重试延迟会取退避延迟与服务端窗口中的较大值；若所需等待时间超过 `maxDelay` 或定时器上限（`2_147_483_647` ms），则会立即拒绝。定时轮询会跳过正在请求中的键，并且在隐藏的标签页中暂停，除非设置了 `refetchIntervalInBackground: true`。

### 缓存键 {#cache-key}

在代理调用形式中，缓存键为 `[service, method, ...args]`。两个组件调用同一查询时会共享数据；一次失效（invalidation）会同时刷新两者。在独立调用形式中，则由你直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

当 `queryKey` 发生变化（如分页、筛选、切换选项）时，在新键加载期间继续展示上一个键的数据，而不是直接闪烁为空白的加载状态。保留展示的上一次渲染结果会被标记为 `isPreviousData: true`：

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

一旦新键解析完成，`isPreviousData` 会恢复为 `false`。`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的单个查询均支持该选项。当跨越账号或权限边界时，请禁用 `keepPreviousData`，以免在加载未授权视图期间显示上一个身份主体的快照（参见[缓存 —— 账号与权限边界](./caching.md#account-and-permission-boundaries)）。

## `useMutation` —— 用于写入操作 {#usemutation--for-writes}

通过代理调用（`mutationFn` 会自动提供；`mutate` 的参数即服务方法的参数）：

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate(new FormData(e.currentTarget).get('email') as string);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

`MutationResult` 字段说明：

| 字段 | 用途 |
| ----- | ------- |
| `mutate(variables)` | 触发后即忘（fire-and-forget）的变更调用 |
| `mutateAsync(variables)` | 返回包含结果的 `Promise` |
| `isLoading` | 当前是否正在执行（**不是** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 状态标志位 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 返回结果、错误、最近一次传入的变量 |
| `context` | `onMutate` 返回的值 |
| `reset()` | 将状态重置回空闲（idle） |

选项包括：`mutationFn`（仅限独立调用）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`，以及 `invalidateQueries: QueryKey[]`（成功时自动失效这些查询）。

### 乐观更新 {#optimistic-updates}

可通过 `client.getQueryCache()` 直接读写缓存（`get` / `set`），客户端本身也暴露了 `*Queries` 辅助方法（`cancelQueries`、`invalidateQueries`）：

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` —— 实时数据 {#usesubscription--live-data}

`useSubscription` 是一个**独立的、基于事件的** Hook（它不是服务代理上的方法），用于订阅通过 WebSocket 推送的具名服务端事件：

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, error } =
    useSubscription<Order>({
      event:  'orders.updated',
      filter: (o) => o.tier === 'pro',
      onData: (o) => console.log('new order', o.id),
    });

  return (
    <div>
      <Status connected={isConnected} />
      <OrderStream items={history} latest={data} />
    </div>
  );
}
```

`SubscriptionResult` 包含：`data`（最新一条数据）、`history`（已接收的历史条目，上限 100 条）、`isConnected`、`isSubscribed`、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。选项包括：`event`（必填）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onError`、`onConnect`、`onDisconnect`。React 订阅管理器会在 WebSocket 重连后重新注册事件。若需要补齐遗漏的事件，请从服务端的游标或拉取最新快照进行恢复。

## `useInfiniteQuery` —— 分页查询 {#useinfinitequery--pagination}

独立 Hook。需提供 `queryKey`、接收类型化 `pageParam` 的 `queryFn`、`getNextPageParam` 以及 `initialPageParam`：

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult` 包含：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`refetch()`。选项还支持 `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError`，以及 `suspense`、`useErrorBoundary` 和 `keepPreviousData`（语义与 `useQuery` 相同）。

> 无限查询相关类型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）均从包根路径导出。

## `useQueries` —— 并行读取 {#usequeries--parallel-reads}

独立 Hook。每一项都是一个**完整的查询配置**（`queryKey` + `queryFn` 及任意单查询选项）—— 而不是 `{ service, method, args }` 形式。可选的 `combine` 回调函数可将多个结果归约为自定义值：

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

使用 `combine`：

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

每一项都是一个 `QueryObserverResult<T>`（结构与 `QueryResult` 相同，包含 `isPreviousData`）；所有查询都会并行触发。`suspense`、`useErrorBoundary` 和 `keepPreviousData` 均**按单个查询**分别生效。

## Suspense 与错误边界 {#suspense--error-boundaries}

不存在 `useSuspenseQuery` Hook。Suspense 是现有 Hook 上的一个**选项** —— 设置 `suspense: true` 会让 Hook 抛出正在进行的请求 Promise，从而使最近的 `<Suspense>` 边界在数据就绪前展示其 fallback：

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary` 会将查询错误重新抛出给最近的 React 错误边界，而不是将其放在 `error` 字段中返回。它支持传入布尔值或谓词函数 `(error) => boolean`，以实现选择性上报：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense` 和 `useErrorBoundary` 均支持在 `useQuery`、`useInfiniteQuery` 以及 `useQueries` 的单个查询中使用。（启用 `suspense` 时，查询错误会自动上抛至错误边界。）

## `useService` —— 类型化代理 {#useservice--typed-proxy}

推荐使用的入口。它返回一个代理对象，其中每个方法都暴露了 `.call`、`.useQuery` 和 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

类型直接从导入的接口自动流转 —— 无需同步 schema、无需代码生成、不会出现结构漂移。（`useInfiniteQuery`、`useQueries` 和 `useSubscription` 为独立 Hook —— 参见各自章节。）

### 自定义服务 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是预先绑定了服务名称的柯里化 `useService` —— 当多个组件频繁访问同一服务时非常实用。

## 身份认证 {#authentication}

`@omnitron-dev/netron-react/auth` 提供了身份认证上下文和路由守卫。配置 Provider 时需要提供 `config` 配置块以及执行实际登录逻辑的 `onLogin` 处理函数（例如运行你的 Netron auth 核心任务），并返回 `AuthResult`：

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint:  '/auth/refresh',  // HTTP endpoint passed to AuthenticationClient
          logoutEndpoint:   '/auth/logout',   // HTTP endpoint passed to AuthenticationClient
          storage:          'local',          // 'local' | 'session' | 'memory'
          autoRefresh:      true,
          refreshThreshold: 5 * 60_000,
        }}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` 返回 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。（`useUser`、`useIsAuthenticated` 和 `useAuthRequired` 为便捷选择器 Hook。）`AuthProvider` 会监听来自 `AuthenticationClient` 的 `cross-tab-sync` 事件，并直接从 `AuthContext.roles` / `permissions` 中提取 `user.roles` 和 `user.permissions`。

### 路由守卫 {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

导出的守卫组件包括：`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`。

## 多后端支持 {#multi-backend-support}

当应用需要同时与多个 Netron 服务器通信时 —— 例如一个负责身份认证、一个负责媒体服务、一个负责数据分析 —— 请结合使用 `createMultiBackendClient`（来自 **netron-browser**）和 `MultiBackendProvider`：

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions` 还支持 `defaultBackend` 以及 `shared` 配置块（应用于所有后端的超时、请求头和认证配置）；`routing` 支持 `patterns` 和显式的 `services` 映射。

### 后端感知 Hook {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ------- |
| `useBackend(name)` | 按名称获取类型化的后端客户端 |
| `useBackendConnectionState(name)` | 单个后端的连接状态 |
| `useBackendService(backend, service)` | 来自指定后端的类型化服务 |
| `useBackendQuery(backend, query)` | 针对指定后端的查询 |
| `useBackendMutation(backend, mutation)` | 针对指定后端的变更调用 |
| `useAllBackendsConnected()` | 当且仅当所有后端均已连接时返回 true |
| `useAnyBackendConnected()` | 当且仅当至少有一个后端已连接时返回 true |

### 后端感知组件 {#backend-aware-components}

参见[连接感知渲染](./multi-backend.md#connection-aware-rendering)，查看包含单个具名后端、一组必需后端以及主备故障转移对的完整示例。

## 连接感知渲染（单后端） {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## 缓存管理 {#cache-management}

**客户端**提供全局层面的缓存操作；`QueryCache`（通过 `client.getQueryCache()` 获取）则提供按键（per-key）的读写操作。

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

客户端方法：

| 方法 | 作用 |
| ------ | ------ |
| `invalidateQueries(filters?)` | 将匹配的查询标记为陈旧（stale）；已订阅的组件将重新获取数据 |
| `removeQueries(filters?)` | 从缓存中移除匹配的查询 |
| `cancelQueries(filters?)` | 中止正在进行中的匹配查询 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 在不渲染组件的情况下预热缓存（对进行中的请求去重；当读取队列已满时跳过） |
| `resetQueryScope()` / `getQueryScopeRevision()` | 清空查询和变更缓存，并递增作用域修订号，使 `<NetronProvider>` 在不断开连接的情况下重新挂载观察者 |
| `clear()` | 清空所有缓存 |
| `getQueryCache()` / `getMutationCache()` | 获取底层缓存实例（`getQueryCache().getReadStats()` 返回聚合读取准入计数器） |
| `getQueryState(queryKey)` | 读取查询的完整状态 |
| `dehydrate()` / `hydrate(state)` | 用于 SSR（见下文） |

`QueryCache` 方法（用于在 `onMutate` 中直接读写）：

| 方法 | 作用 |
| ------ | ------ |
| `get(queryKey)` | 读取缓存数据而不建立订阅 |
| `set(queryKey, data, staleTime?)` | 写入缓存 |
| `invalidate(queryKey)` | 将单个键标记为陈旧（stale） |
| `remove(queryKey)` | 移除单个键 |
| `findAll(filters?)` | 列出匹配的查询 |
| `cancelAll(filters?)` | 中止匹配的进行中查询 |
| `subscribe(queryKey, observer, cacheTime?)` | 底层变更订阅 |

过滤器是一个 `QueryFilters` 对象——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`——而**不是**裸键数组。默认采用部分键匹配：

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## SSR 支持 {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

在客户端配置中设置 `ssr: { enabled: true, dehydrateTimeout? }` 以启用 SSR 模式。`useHydration()` 暴露水合（hydration）标志，供必须在首次渲染时避免水合不匹配的组件使用。`<NetronProvider>` 还会针对初始渲染与 effect 执行之间发生的查询作用域变更保护 `dehydratedState` 水合过程，从而避免在认证或作用域重置后应用陈旧的 SSR 数据。

## 状态管理 {#state-management}

`netron-react` **不**附带通用状态管理库。（早期未导出的 `state/` 原子模块已被移除——不存在 `@omnitron-dev/netron-react/state` 子路径。）对于局部 UI 状态，请使用 React 原生原语；对于应用级 store，建议优先使用 Prism 提供的 `@omnitron-dev/prism/state` 中的 `createPrismStore` / `createPersistedStore`（支持版本感知持久化）。服务端状态应存储在查询缓存中，而不是单独的 store 中。

## 开发者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **已完成脚手架搭建，尚未渲染界面。** `NetronDevtools` 目前是一个仅渲染 `null` 的占位组件（完整面板仍在实现中）。`/devtools` 子路径还导出了日志辅助工具（`setLogger`、`getLogger`、`setLogLevel`、`log`）以及 `DevToolsConfig` 类型。目前请勿依赖可视化的开发者工具面板。

## 测试 {#testing}

`@omnitron-dev/netron-react/test` 提供了一个内存测试 Provider 及 mock 辅助工具（无需真实的 WebSocket / fetch）：

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider` 接收 `testConfig`（据此构建客户端）或你使用 `createTestClient` 自行构建的 `client`——它没有 `services` 属性。Mock 按 `service.method` 键值对进行匹配，并以**静态** `response` 或抛出的 `error` 作为响应；`delay` 为单个 mock 的延迟配置，`defaultDelay` 作为回退默认值。它不支持按每次调用传入函数的形式，因此若某个 mock 的返回值需要依赖入参，应放在手动构建的客户端中，而不是这里。

`createMockService<T>(implementations)` 是一个独立工具，接收**一个**参数——包含方法实现的对象（可以是动态实现）。它会返回一个普通的桩对象（stub object），用于注入到需要服务实例的位置；它不会向 Provider 注册任何内容。

针对 Hook 测试，`createWrapper(client?, testConfig?)` 会返回一个基于同一 Provider 的 `renderHook` 包装器。

同时还导出了以下内容：`createTestClient`、查询辅助函数 `waitForQuery` / `createQueryKey`、断言辅助函数 `expectLoading` / `expectSuccess` / `expectError`，以及定时器工具 `advanceTimersAndFlush` / `nextTick`。

## 子路径 {#subpaths}

该包仅暴露以下入口点：

| 子路径 | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 根入口——客户端、Provider、所有 Hook、缓存类（`QueryCapacityError`、`QueryLimits`）、多后端支持、上下文 Hook |
| `@omnitron-dev/netron-react/hooks` | 独立的 Hook 集合（`useQuery`、`useMutation` 等） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、键工具函数 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守卫组件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（占位组件）以及日志辅助工具 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、测试工具 |

`NetronReactClient`、`MultiBackendProvider`、多后端 Hook 以及 `useService` 全部位于**根**入口下——不存在 `/core`、`/service`、`/multi-backend` 或 `/state` 子路径。

## 最佳实践 {#best-practices}

- **优先使用 `useService` 而非原始 `useQuery`。** 类型会从接口自动推导，重构更安全。
- **每个后端对应一个客户端。** 请将其视为长生命周期的单例——在渲染期间重新创建客户端会销毁缓存并断开连接。
- **使用合理范围内最宽泛的过滤器进行失效操作。** 影响多个视图的变更应在最宽泛的共享前缀处调用 `invalidateQueries({ queryKey })`。
- **使用 `select` 提取数据切片。** 当仅 `data` 的一部分发生变化时，可减少不必要的重新渲染。
- **在分页/筛选时启用 `keepPreviousData`**，避免界面在键切换之间闪烁为空白。
- **使用乐观更新**提供即时反馈；在 `onError` 中回滚；在 `onSettled` 中使查询失效。
- **使用 `enabled: false`** 处理条件查询——这比在组件中提前返回更好（可保留缓存与 Hook 调用顺序）。

## 反模式 {#anti-patterns}

- **在循环或条件语句中调用 `useQuery`。** 违反 React Hook 规则——对于动态集合请使用 `useQueries`。
- **将查询结果存储在组件状态中。** 这会破坏缓存共享；请直接从缓存读取。
- **尝试寻找 `useSuspenseQuery` Hook。** 该 Hook 并不存在——请向 `useQuery` 传入 `suspense: true`。
- **向 `invalidateQueries` 传入裸键数组。** 它接收的是 `QueryFilters` 对象：`{ queryKey: [...] }`。
- **在 Provider 重试机制之上叠加自定义重试。** 双重重试会放大故障负载。
- **按路由挂载 `<MultiBackendProvider>`。** 它是应用级状态——请在根部挂载一次。
- **当服务端主动推送事件时仍采用轮询而非 `useSubscription`。** 订阅方式的开销更低且响应更及时。

## 另请参阅 {#see-also}

- [netron-browser](./browser.md) — 底层传输层
- [缓存](./caching.md) — 缓存内部机制与失效策略
- [SSR](./ssr.md) — 服务端渲染与水合
- [测试](./testing.md) — 测试 Provider 与 Mock
- [多后端](./multi-backend.md) — 多服务端路由
- [Prism](../prism/index.md) — 与这些 Hook 配合使用的 UI 组件
- [前端概览](../overview.md) — 三个核心包的整体概览
