---
sidebar_position: 4
id: "zh/frontend/netron/react"
slug: "/zh/docs/frontend/netron/react"
title: "netron-react（React 绑定）"
description: "Netron RPC 的生产级 React 绑定——类型安全 Hook、多后端与身份认证。"
locale: "zh"
canonicalId: "frontend/netron/react"
canonicalSha256: "3cd6cc73797288ad"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` 是构建在 [netron-browser](./browser.md) 之上的**可选 React 适配层**，提供 React 18+ / 19 绑定：用于查询（query）、变更（mutation）、订阅（subscription）和无限查询（infinite query）的类型安全 Hook；查询与变更缓存；多后端支持；带路由守卫的身份认证系统；以及开发者工具脚手架。

> **仅在前端使用 React 时安装。** 若使用 Vue / Svelte / Solid / Angular / Lit / 原生 JS，请直接使用 [`netron-browser`](./browser.md)，并在对应框架的响应式原语中封装调用。
>
> **请勿将其与 `@omnitron-dev/titan/netron` 中的服务端 Netron 混淆**——后者属于 Titan 框架的一部分。本包通过 `netron-browser` 消费服务端能力。

在 React Server Component 应用中，应在渲染 Provider 的客户端组件内部创建 Netron 客户端。已发布包的根入口、Hooks、身份认证及 React 测试入口均保留了客户端指令（client directive）。服务端代码可以直接导入 `@omnitron-dev/netron-react/cache`，CommonJS 使用方也能解析与 ESM 使用方相同的 `@omnitron-dev/netron-protocol` 导出项（`TitanError`、`ErrorCode`、`isRetryableError`）。

已对照 `packages/netron-react/src/` 验证（所有三个查询 Hook 的数据层保持一致；无外部数据请求依赖）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 是对等依赖（peer dependency）——请同时安装这两个包。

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

`new NetronReactClient(config)` 与 `createNetronClient(config)` 工厂函数返回相同的 React 客户端。对于带有 Netron WebSocket 监听器的端点，请使用 `'websocket'`。仅在 React 中提供的 `'auto'` 默认值会在服务端初始化 HTTP；而在浏览器中，它必须先完成 WebSocket 握手，再初始化 HTTP。详见[传输方式选择](./transports.md#react-transport-selection)。

> 配置字段名称必须精确对应：应使用 `cacheTime`（而非 `gcTime`），且 `retry` 接受纯数字**或** `RetryConfig` 对象（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）——不存在 `maxAttempts` 字段。`defaults` 是一个扁平对象，而非 `{ queryOptions: … }`。

## Hook 概览 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ---- |
| `useQuery` | 独立调用或代理 | 从服务方法进行带缓存的数据获取 |
| `useSensitiveQuery` | 独立调用 | 访问作用域内的私密读取，在 `pagehide`/hidden/blur 时撤回，排除 SSR/脱水，并对恢复去重 |
| `useMutation` | 独立调用或代理 | 支持缓存失效与乐观更新的变更调用 |
| `useInfiniteQuery` | 独立调用 | 分页 / 基于游标的查询 |
| `useQueries` | 独立调用 | 并行查询——一次发起多个查询，支持可选的 `combine` |
| `useSubscription` | 独立调用 | 同步到 React 状态的实时事件订阅 |
| `useService` | — | 类型化服务代理，每个方法均带有 `.call` / `.useQuery` / `.useMutation` |
| `createServiceHook` | — | 柯里化绑定了服务名称的 `useService` |

以及上下文 Hook：

| Hook | 用途 |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | 从上下文访问原始客户端 |
| `useNetronConnection` | 响应式连接状态 |
| `useDefaults` | 读取 Provider 级默认配置 |
| `useHydration` | SSR 水合状态 |

> **代理形式 vs. 独立形式。** `useService` 代理会在每个方法上暴露 `.call`、`.useQuery` 和 `.useMutation`。而 `useInfiniteQuery`、`useQueries` 和 `useSubscription` 属于**独立 Hook**——它们不是代理上的方法，需要直接调用并自行构建 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` — 核心查询 Hook {#usequery--the-workhorse}

通过类型化代理调用（推荐方式——传入位置参数数组，选项中无需提供 `queryKey`/`queryFn`，因为代理会自动提供）：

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

独立调用形式——自行提供 `queryKey` + `queryFn`：

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

返回值（`QueryResult<T>`）：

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

重试次数默认为 3 次，硬上限为 `MAX_RETRIES = 10`。遇到不可重试的错误（`retryable === false`，包括 `QueryCapacityError`）、中止/取消错误、认证失败或不可重试的 HTTP 状态码（除 `ErrorCode.TOO_EARLY` 及可重试状态码外）时，重试会立即停止。当服务端返回重试窗口（`retryAfterMs` 或 `details.retryAfter`）时，`fetchWithRetry` 会使用来自 `@omnitron-dev/netron-protocol` 的 `retryDelayFloorMs(err)`，取退避延迟与服务端窗口中的较大值；若所需等待时间超过 `maxDelay` 或定时器上限（`2_147_483_647` 毫秒），则会立即拒绝。轮询间隔会在已挂载的观察者之间为每个 `(cache, delay, queryKey)` 共享同一个 `setInterval`，在 `fetchStatus === 'fetching'`（包括排队中的读取和重试退避等待）期间跳过触发，并在标签页处于隐藏状态时暂停，除非设置了 `refetchIntervalInBackground: true`。

### 缓存键 {#cache-key}

在代理形式中，缓存键为 `[service, method, ...args]`。调用相同查询的两个组件会共享数据；一次失效操作会同时刷新两者。在独立形式中，你需要直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

当 `queryKey` 发生变化时（如翻页、筛选、切换选项），在加载新键的过程中继续展示上一个键的数据，而不是直接闪烁为空白加载状态。沿用旧数据的本次渲染会带有 `isPreviousData: true` 标记：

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

一旦新键解析完成，`isPreviousData` 会恢复为 `false`。`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的单个查询均支持该选项。跨越账户或权限边界时请禁用 `keepPreviousData`，以免在加载未授权视图期间显示上一个主体的快照（参见[缓存 — 账户与权限边界](./caching.md#account-and-permission-boundaries)）。

## `useSensitiveQuery` — 访问作用域内的私密读取 {#usesensitivequery}

当展示凭据、恢复码、钱包余额或其他敏感记录，且这些数据绝不能在标签页隐藏、页面导航或访问权限变更后继续留存在内存中时，请使用 `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（由 `@omnitron-dev/netron-react` 和 `@omnitron-dev/netron-react/hooks` 导出，并由 `@omnitron-dev/prism/netron` 以 `useNetronSensitiveQuery` 重新导出）：

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions` 接受 `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`，外加 `isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（默认 `false`）以及 `visitKey?: string | number`。自动重试（`retry: false`）、轮询、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus` 和 `refetchOnReconnect` 均被刻意省略：

- **SSR 与可见性屏障：** 在 SSR 期间、禁用期间或页面处于隐藏/失焦状态时返回空闲态（会自动从 `QueryCache.dehydrate()` 中排除）。在触发 `pagehide`、隐藏态 `visibilitychange` 或 `blur`（当 `clearOnWindowBlur: true` 时，包括通过 `document.hasFocus()` 强制处理的漏检失焦）时，它会通过 `flushSync` 同步撤回结果、删除其私有缓存条目并中止挂起的读取。`pagehide` 屏障会跨越观察者卸载与新的访问持续生效，直到 `pageshow` 到来。
- **访问与缓存隔离：** 将条目存储在按策略、代数（generation）和 `visitKey` 键控的私有缓存命名空间中，与具有相同公开 `queryKey` 的普通 `useQuery` 条目相互隔离，且挂载时绝不会从即将离开的读取器中预填充数据。公开的 `remove`、`invalidate`、`cancelAll` 以及 401/403 吊销仍会作用于匹配该公开 `queryKey` 的所有活跃敏感变体。
- **去重恢复与 `refetch()`：** 通过 `pageshow` / 可见 / 聚焦返回时，无论 `staleTime` 为何值，每个缓存、策略、访问与键只会触发一次共享的全新读取。调用 `refetch()` 会在所有共享观察者间同步撤回当前私有结果，并在重新获取前中止任何先前的读取（刷新失败会将 `data` 清空为 `undefined`）。最后一个观察者卸载时，已完成的结果会立即过期，而进行中的读取会保留一个微任务周期以支持 React StrictMode 的重连。

## `useMutation` — 用于写入操作 {#usemutation--for-writes}

通过代理调用（`mutationFn` 会自动提供；`mutate` 的参数即为该方法的参数）：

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

`MutationResult` 字段：

| 字段 | 用途 |
| ---- | ---- |
| `mutate(variables)` | 触发即忘（fire-and-forget）的变更调用 |
| `mutateAsync(variables)` | 返回结果的 `Promise` |
| `isLoading` | 当前是否正在运行（**不是** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 状态标志 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 结果、错误、最近一次传入的变量 |
| `context` | `onMutate` 返回的值 |
| `reset()` | 将状态重置回空闲态（idle） |

选项包括：`mutationFn`（仅独立形式）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`，以及 `invalidateQueries: QueryKey[]`（成功时自动使指定查询失效）。

### 乐观更新 {#optimistic-updates}

通过 `client.getQueryCache()` 访问缓存以执行直接读写（`get` / `set`），客户端本身则暴露了 `*Queries` 辅助方法（`cancelQueries`、`invalidateQueries`）：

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

## `useSubscription` — 实时数据订阅 {#usesubscription--live-data}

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

`SubscriptionResult` 包含：`data`（最新一条数据）、`history`（已接收的数据列表，上限为 100 条）、`isConnected`、`isSubscribed`、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。选项包括：`event`（必填）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onError`、`onConnect`、`onDisconnect`。React 订阅管理器会在 WebSocket 重连后重新注册事件。遗漏的事件可通过服务的游标或全新快照来恢复。

## `useInfiniteQuery` — 分页查询 {#useinfinitequery--pagination}

独立 Hook。提供 `queryKey`、接收类型化 `pageParam` 的 `queryFn`、`getNextPageParam` 以及 `initialPageParam`：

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

> 无限查询相关类型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）均从包根入口导出。

## `useQueries` — 并行读取 {#usequeries--parallel-reads}

独立 Hook。每一项都是一个**完整的查询配置**（`queryKey` + `queryFn` 以及任意单查询选项）——而非 `{ service, method, args }` 结构。可选的 `combine` 可将多个结果归约为自定义值：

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

每一项都是一个 `QueryObserverResult<T>`（结构与 `QueryResult` 相同，包含 `isPreviousData`）；所有查询都会并行发起。`suspense`、`useErrorBoundary` 和 `keepPreviousData` 均**按单个查询分别**生效。

## Suspense 与错误边界 {#suspense--error-boundaries}

不存在 `useSuspenseQuery` Hook。Suspense 是现有 Hook 上的一个**选项**——设置 `suspense: true` 会使 Hook 在请求进行中时抛出正在执行的 fetch Promise，从而让最近的 `<Suspense>` 边界显示其 fallback，直到数据解析完成：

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

`useErrorBoundary` 会将查询错误重新抛出给最近的 React 错误边界，而不是在 `error` 中返回。它接收布尔值或谓词函数 `(error) => boolean`，以实现选择性上报：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的单个查询均支持 `suspense` 和 `useErrorBoundary`。（启用 `suspense` 时，查询错误会自动升级并抛出至错误边界。）

## `useService` —— 类型化代理 {#useservice--typed-proxy}

这是推荐的入口。它会返回一个代理对象，其中每个方法都暴露 `.call`、`.useQuery` 和 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

类型直接从导入的接口流转——无需模式同步、无需代码生成，也不会出现结构漂移。（`useInfiniteQuery`、`useQueries` 和 `useSubscription` 为独立 Hook —— 参见各自章节。）

### 自定义服务 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是对 `useService` 按服务名称进行柯里化的结果——当多个组件都访问同一个服务时非常实用。

## 身份认证 {#authentication}

`@omnitron-dev/netron-react/auth` 提供了认证上下文和路由守卫。配置提供程序时需传入 `config` 配置块以及用于执行实际登录的 `onLogin` 处理函数（例如通过运行你的 Netron 认证 core-task），并返回 `AuthResult`：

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

`useAuth()` 返回 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。（`useUser`、`useIsAuthenticated` 和 `useAuthRequired` 为便捷选择器。）`AuthProvider` 会监听来自 `AuthenticationClient` 的 `cross-tab-sync` 事件，并直接从 `AuthContext.roles` / `permissions` 中提取 `user.roles` 和 `user.permissions`。

### 守卫组件 {#guards}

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

当应用需要与多个 Netron 服务器通信时——例如一个用于身份认证、一个用于媒体服务、一个用于数据分析——请结合使用 `createMultiBackendClient`（来自 **netron-browser**）和 `MultiBackendProvider`：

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

`MultiBackendClientOptions` 还接受 `defaultBackend` 和 `shared` 配置块（作用于所有后端的超时、请求头及认证配置）；`routing` 支持 `patterns` 和显式的 `services` 映射。

### 后端感知 Hook {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 按名称获取类型化的后端客户端 |
| `useBackendConnectionState(name)` | 获取指定后端的连接状态 |
| `useBackendService(backend, service)` | 获取来自特定后端的类型化服务 |
| `useBackendQuery(backend, query)` | 针对特定后端执行查询 |
| `useBackendMutation(backend, mutation)` | 针对特定后端执行变更 |
| `useAllBackendsConnected()` | 当且仅当所有后端均已连接时返回 true |
| `useAnyBackendConnected()` | 当至少有一个后端已连接时返回 true |

### 后端感知组件 {#backend-aware-components}

参见[连接状态感知渲染](./multi-backend.md#connection-aware-rendering)，了解包含单个具名后端、一组必需后端以及故障转移配对的完整示例。

## 连接状态感知渲染（单后端） {#connection-aware-rendering-single-backend}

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

**客户端**暴露宏观层面的缓存操作；`QueryCache`（通过 `client.getQueryCache()` 获取）则暴露按键（per-key）的读写接口。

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
| ---- | ---- |
| `invalidateQueries(filters?)` | 将匹配的查询标记为过期；已订阅的组件将重新获取数据 |
| `removeQueries(filters?)` | 从缓存中移除匹配的查询 |
| `cancelQueries(filters?)` | 中止正在进行中的匹配查询 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 在不触发渲染的情况下预热缓存（与进行中的请求去重；当读取队列已满时跳过） |
| `resetQueryScope()` / `getQueryScopeRevision()` | 清空查询和变更缓存并递增作用域修订版本号，使 `<NetronProvider>` 在不断开连接的情况下重新挂载观察者 |
| `clear()` | 清空全部缓存 |
| `getQueryCache()` / `getMutationCache()` | 获取底层缓存实例（`getQueryCache().getReadStats()` 返回聚合的读取准入统计计数） |
| `getQueryState(queryKey)` | 读取查询的完整状态 |
| `dehydrate()` / `hydrate(state)` | SSR 脱水与水合（见下文） |

`QueryCache` 方法（用于在 `onMutate` 中直接读写缓存）：

| 方法 | 作用 |
| ---- | ---- |
| `get(queryKey)` | 读取缓存数据但不建立订阅 |
| `set(queryKey, data, staleTime?)` | 写入缓存数据 |
| `invalidate(queryKey)` | 将单个键标记为过期 |
| `remove(queryKey)` | 移除单个键 |
| `findAll(filters?)` | 列出匹配的查询 |
| `cancelAll(filters?)` | 中止正在进行中的匹配查询 |
| `subscribe(queryKey, observer, cacheTime?)` | 底层变更订阅接口 |

过滤器是一个 `QueryFilters` 对象——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`——而**不是**裸键数组。默认采用部分键匹配（partial key matching）：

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

在客户端配置中设置 `ssr: { enabled: true, dehydrateTimeout? }` 即可启用 SSR 模式。`useHydration()` 暴露水合状态标志，供必须在首次渲染时避免水合不匹配（hydration mismatch）的组件使用。`<NetronProvider>` 还会防范在初始渲染与副作用执行之间发生查询作用域变更时错误应用 `dehydratedState`，确保在认证状态或作用域重置后不会应用过期的 SSR 数据。

## 状态管理 {#state-management}

`netron-react` **不提供**通用状态管理库。（早期一个未导出的 `state/` atom 模块已被移除——不存在 `@omnitron-dev/netron-react/state` 子路径。）对于局部 UI 状态，请使用 React 原生原语；对于应用级存储，推荐优先使用来自 `@omnitron-dev/prism/state` 的 Prism `createPrismStore` / `createPersistedStore`（支持版本感知的持久化）。服务端状态应存放在查询缓存中，而不应放入独立的状态存储。

## 开发者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **脚手架已就绪，尚未渲染。** `NetronDevtools` 目前仅为一个渲染 `null` 的占位组件（完整面板实现仍在开发中）。`/devtools` 子路径同时导出了日志辅助工具（`setLogger`、`getLogger`、`setLogLevel`、`log`）以及 `DevToolsConfig` 类型。目前请勿依赖可视化的开发者工具面板。

## 测试 {#testing}

`@omnitron-dev/netron-react/test` 提供了内存测试提供程序和 Mock 辅助工具（无需真实的 WebSocket 或 fetch 请求）：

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

`TestNetronProvider` 接受 `testConfig`（据此自动构建客户端）或你通过 `createTestClient` 自行构建的 `client`——不存在 `services` 属性。Mock 基于 `service.method` 键值对进行匹配，并以**静态** `response` 或抛出的 `error` 进行响应；`delay` 为单条 Mock 配置，`defaultDelay` 为回退默认值。这里不支持按每次调用动态求值的函数形式，因此若 Mock 的返回值必须依赖调用参数，应通过手动构建客户端来实现。

`createMockService<T>(implementations)` 是一个独立工具，仅接收**一个**参数——包含方法实现的对象（支持动态实现）。它返回一个用于注入到需要服务实例位置的普通存根（stub）对象；它不会向提供程序注册任何内容。

针对 Hook 测试，`createWrapper(client?, testConfig?)` 会返回一个包裹在同一个提供程序中的 `renderHook` 包装器。

同时导出的还有：`createTestClient`、查询辅助函数 `waitForQuery` / `createQueryKey`、断言辅助函数 `expectLoading` / `expectSuccess` / `expectError`，以及定时器工具函数 `advanceTimersAndFlush` / `nextTick`。

## 子路径导出 {#subpaths}

该包精确暴露了以下入口点：

| 子路径 | 内容 |
| ------ | ---- |
| `@omnitron-dev/netron-react` | 根入口 —— 客户端、提供程序、全部 Hook（`useSensitiveQuery`、`SensitiveQueryOptions`）、缓存类（`QueryCapacityError`、`QueryLimits`）、多后端支持、上下文 Hook |
| `@omnitron-dev/netron-react/hooks` | 独立的 Hook 集合（`useQuery`、`useSensitiveQuery`、`useMutation` 等） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、键工具函数 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守卫组件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（占位组件）+ 日志辅助工具 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、测试工具集 |

`NetronReactClient`、`MultiBackendProvider`、多后端相关 Hook 以及 `useService` 均位于**根**入口中——不存在 `/core`、`/service`、`/multi-backend` 或 `/state` 子路径。

## 最佳实践 {#best-practices}

- **优先使用 `useService` 而非原始 `useQuery`。** 类型直接从接口流转，重构安全可靠。
- **每个后端对应一个客户端实例。** 将其视为长生命周期单例——在渲染过程中重建客户端会销毁缓存和连接。
- **使用合理范围内最宽泛的过滤器进行失效处理。** 影响多个视图的变更操作应在最宽泛的共享前缀处调用 `invalidateQueries({ queryKey })`。
- **使用 `select` 提取数据切片。** 当 `data` 仅有局部变化时可减少不必要的重新渲染。
- **使用 `keepPreviousData`** 处理分页与筛选场景，避免在切换查询键时界面闪烁空白。
- **使用乐观更新**提供即时反馈；在 `onError` 中回滚；在 `onSettled` 中触发缓存失效。
- **使用 `enabled: false`** 控制条件查询——这比在组件中提前 return 更优（可保留缓存与 Hook 调用顺序）。

## 反模式 {#anti-patterns}

- **在循环或条件语句中调用 `useQuery`。** 这违反了 React Hook 规则——对于动态查询集合，请使用 `useQueries`。
- **将查询结果转存到组件状态中。** 这会破坏缓存共享机制；请直接从缓存中读取。
- **试图调用 `useSuspenseQuery` Hook。** 该 Hook 并不存在——请向 `useQuery` 传入 `suspense: true`。
- **向 `invalidateQueries` 传入裸键数组。** 该方法接收的是 `QueryFilters` 对象：`{ queryKey: [...] }`。
- **在提供程序重试机制之上再叠加自定义重试。** 双重重试会成倍放大故障负载。
- **在每个路由下挂载 `<MultiBackendProvider>`。** 它属于应用级状态——请在根组件处挂载一次即可。
- **在服务端已推送事件时仍使用轮询代替 `useSubscription`。** 订阅不仅开销更低，而且响应更及时。

## 另请参阅 {#see-also}

- [netron-browser](./browser.md) —— 底层传输实现
- [缓存机制](./caching.md) —— 缓存内部原理与失效策略
- [SSR](./ssr.md) —— 服务端渲染与水合
- [测试](./testing.md) —— 测试提供程序与 Mock
- [多后端支持](./multi-backend.md) —— 多服务器路由配置
- [Prism](../prism/index.md) —— 与这些 Hook 配套使用的 UI 组件
- [前端概览](../overview.md) —— 三个前端包的全貌
