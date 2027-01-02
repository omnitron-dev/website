---
sidebar_position: 4
id: "zh/frontend/netron/react"
slug: "/zh/docs/frontend/netron/react"
title: "netron-react React 绑定"
description: "面向 Netron RPC 的生产级 React 绑定 —— 提供类型安全的 Hooks、多后端支持及身份验证。"
locale: "zh"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# netron-react React 绑定 {#netron-react}

`@omnitron-dev/netron-react` 是构建在 [netron-browser](./browser.md) 之上的**可选 React 封装层**，提供 React 18+ / 19 绑定：用于查询（queries）、变更（mutations）、订阅（subscriptions）和无限查询（infinite queries）的类型安全 Hooks；查询与变更缓存；多后端支持；带路由守卫的身份验证系统；以及开发者工具脚手架。

> **仅在前端使用 React 时安装。** 对于 Vue / Svelte / Solid / Angular / Lit / 原生 JS —— 请直接使用 [`netron-browser`](./browser.md)，并将其调用封装在对应框架的响应式原语中。
>
> **请勿与 `@omnitron-dev/titan/netron` 中的服务端 Netron 混淆** —— 后者属于 Titan 框架的一部分，而本包通过 `netron-browser` 来消费服务端能力。

在 React Server Component 应用中，请在渲染 Provider 的客户端组件内部创建 Netron 客户端。在已发布的包中，根入口、Hooks、身份验证及 React 测试入口均保留了客户端指令（`'use client'`）。服务端代码可以直接导入 `@omnitron-dev/netron-react/cache`，且 CommonJS 使用方解析到的 `@omnitron-dev/netron-protocol` 导出（`TitanError`、`ErrorCode`、`isRetryableError`）与 ESM 使用方完全一致。

已基于 `packages/netron-react/src/` 验证（所有三个查询 Hook 的数据层保持对等；无外部数据请求依赖）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 是 `netron-react` 的直接依赖（当你需要直接导入 `AuthenticationClient` 或传输辅助工具时，建议显式同时安装两者）。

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

`new NetronReactClient(config)` 与工厂函数 `createNetronClient(config)` 返回相同的 React 客户端。对于带有 Netron WebSocket 监听器的端点，请使用 `'websocket'`。仅限 React 的默认 `'auto'` 模式会在服务端初始化 HTTP；在浏览器中，它必须先完成 WebSocket 握手再初始化 HTTP。参见[传输层选择](./transports.md#react-transport-selection)。

> 配置字段名必须精确匹配：缓存时长字段为 `cacheTime`（而非 `gcTime`），`retry` 接受纯数字**或** `RetryConfig` 对象（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）—— 不存在 `maxAttempts` 字段。`defaults` 是一个扁平对象，而不是 `{ queryOptions: … }`。

## Hooks 一览 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ------- |
| `useQuery` | 独立调用或代理 | 带缓存的服务方法数据获取 |
| `useSensitiveQuery` | 独立调用 | 访问作用域内的私密读取，在 `pagehide`/hidden/blur 时撤回，排除 SSR/脱水，并去重恢复 |
| `useMutation` | 独立调用或代理 | 带缓存失效与乐观更新的变更调用 |
| `useInfiniteQuery` | 独立调用 | 分页 / 基于游标的查询 |
| `useQueries` | 独立调用 | 并行查询 —— 同时发起多个查询，支持可选 `combine` |
| `useSubscription` | 独立调用 | 与 React 状态同步的实时事件订阅 |
| `useService` | — | 带逐方法 `.call` / `.useQuery` / `.useMutation` 的类型化服务代理 |
| `createServiceHook` | — | 预先绑定服务名的柯里化 `useService` |

以及上下文 Hooks：

| Hook | 用途 |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | 从上下文访问原始客户端实例 |
| `useNetronConnection` | 响应式连接状态 |
| `useDefaults` | 读取 Provider 级别的默认配置 |
| `useHydration` | SSR 水合状态 |

> **代理调用与独立调用。** `useService` 代理为每个方法暴露了 `.call`、`.useQuery` 和 `.useMutation`。`useInfiniteQuery`、`useQueries` 和 `useSubscription` 则是**独立 Hooks** —— 它们不是代理上的方法，需要直接调用并自行构建 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` —— 核心查询 Hook {#usequery--the-workhorse}

通过类型化代理调用（推荐 —— 传入位置参数数组，选项中省略 `queryKey`/`queryFn`，因为代理会自动提供）：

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

返回值结构（`QueryResult<T>`）：

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### 观察已接受的读取（`QueryRead`） {#observing-an-accepted-read}

`useQuery`、`useQueries`、`useInfiniteQuery` 和 `useSensitiveQuery` 均扩展自 `QueryRead`（`{ lastReadRevision, isReadConfirmed }`）：

- `lastReadRevision` 从 `0` 开始，每次跨所有观察者发生一次已接受的缓存读取时单调递增（即使载荷或时间戳相同也是如此）。
- 仅当展示的值来自当前键的已接受读取时，`isReadConfirmed` 才为 `true`：它在后台刷新期间保持为 `true` 直至首次失败，并在发生重试退避（`onBackoff`）、本地缓存写入（`set`/`update`）、`invalidate`、错误、选择错误、`initialData`/`placeholderData`/`keepPreviousData`、水合的 SSR 快照，或向已失效的无限查询追加分页时立即清除。
- **被动禁用观察者（`QueryObserverOptions`）：** `useQuery` 和 `useQueries` 允许传入**不带** `queryFn` 的 `{ queryKey, enabled: false }`，用于在不触发 RPC 请求的情况下观察共享键（未提供 `queryFn` 时调用 `refetch()` 会返回当前已提交的快照）。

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

重试默认最多尝试 3 次，硬性上限为 `MAX_RETRIES = 10`。遇到不可重试的错误（`retryable === false`，包括 `QueryCapacityError`）、中止/取消错误、身份验证失败或不可重试的 HTTP 状态码（`ErrorCode.TOO_EARLY` 和可重试状态码除外）时，重试会立即停止。当服务端返回重试窗口（`retryAfterMs` 或 `details.retryAfter`）时，`fetchWithRetry` 会使用来自 `@omnitron-dev/netron-protocol` 的 `retryDelayFloorMs(err)`，取退避延迟与服务端窗口中的较大值；如果所需等待时间超过 `maxDelay` 或定时器上限（`2_147_483_647` ms），则会立即拒绝。定时轮询会在已挂载的观察者之间为每个 `(cache, delay, queryKey)` 共享同一个 `setInterval`，在 `fetchStatus === 'fetching'`（包括排队读取和重试退避等待）期间跳过触发周期，并在隐藏标签页中暂停，除非设置了 `refetchIntervalInBackground: true`。

### 缓存键 {#cache-key}

在代理形式中，缓存键为 `[service, method, ...args]`。两个调用相同查询的组件会共享数据；一次失效操作会同时刷新两者。在独立调用形式中，你需要直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

当 `queryKey` 发生变化时（分页、筛选、切换选中项），在新键加载期间继续展示上一个键的数据，而不是直接闪烁回加载状态。沿用的渲染会带有 `isPreviousData: true` 标记：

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

新键解析完成后 `isPreviousData` 会恢复为 `false`，且 `previousDataRef` 会将 `{ key, data, dataUpdatedAt }` 绑定在一起，以便在键出错、客户端变更或缓存移除时立即撤销旧数据。`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的单个查询均支持此选项。跨账号或权限边界切换时请禁用 `keepPreviousData`，以免在加载未授权视图期间展示上一主体的数据快照（参见[缓存 —— 账号与权限边界](./caching.md#account-and-permission-boundaries)）。

## `useSensitiveQuery` —— 访问作用域内的私密读取 {#usesensitivequery}

在展示凭证、恢复码、钱包余额或其他绝不能跨越隐藏标签页、导航或权限变更继续驻留在内存中的敏感记录时，请使用 `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（由 `@omnitron-dev/netron-react` 与 `@omnitron-dev/netron-react/hooks` 导出，并在 `@omnitron-dev/prism/netron` 中作为 `useNetronSensitiveQuery` 重新导出）：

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

`SensitiveQueryOptions` 接受 `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`，以及 `isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（默认 `false`）和 `visitKey?: string | number`。自动重试（`retry: false`）、轮询、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus` 和 `refetchOnReconnect` 均被刻意省略：

- **SSR 与可见性屏障：** 在 SSR 期间、禁用状态下或页面隐藏/失焦时返回空闲状态（自动从 `QueryCache.dehydrate()` 中排除）。当触发 `pagehide`、隐藏的 `visibilitychange` 或 `blur`（当 `clearOnWindowBlur: true` 时，包括通过 `document.hasFocus()` 实施的漏失焦检测）时，它会通过 `flushSync` 同步撤回结果、删除其私有缓存条目并中止挂起的读取。`pagehide` 屏障会跨越观察者卸载和新访问持续生效，直到收到 `pageshow` 为止。
- **访问与缓存隔离：** 按策略、代际和 `visitKey` 将条目存储在私有缓存命名空间中，与使用相同公共 `queryKey` 的普通 `useQuery` 条目隔离，且挂载时绝不会从即将离开的读取器中预填充数据。公共的 `remove`、`invalidate`、`cancelAll` 以及 401/403 撤销仍可作用于匹配该公共 `queryKey` 的所有活跃敏感变体。
- **去重恢复与 `refetch()`：** 通过 `pageshow` / visible / focus 返回时，无论 `staleTime` 如何，都会为每个缓存、策略、访问和键触发一次共享的全新读取。调用 `refetch()` 会在共享观察者之间同步撤回当前的私有结果，并在重新请求前中止任何先前的读取（刷新失败会将 `data` 清空为 `undefined`）。在最后一个观察者卸载时，已完成的结果会立即过期，而进行中的读取会保留一个微任务周期以供 React StrictMode 重连。

## `useMutation` —— 用于写操作 {#usemutation--for-writes}

通过代理调用（`mutationFn` 会自动提供；`mutate` 的参数为方法参数元组 `TArgs`）：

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
      invite.mutate([new FormData(e.currentTarget).get('email') as string]);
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
| `mutate(variables)` | 即发即弃（fire-and-forget）的变更调用 |
| `mutateAsync(variables)` | 返回结果的 `Promise` |
| `isLoading` | 当前是否正在执行（**不是** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 状态标志位 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 返回结果、错误、最近一次传入的变量 |
| `context` | `onMutate` 返回的上下文值 |
| `reset()` | 将状态重置回空闲（idle） |

选项：`mutationFn`（仅限独立调用）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`，以及 `invalidateQueries: QueryKey[]`（成功时使对应查询失效）。

### 乐观更新 {#optimistic-updates}

可以通过 `client.getQueryCache()` 访问缓存以执行直接读写（`get` / `set`），同时客户端自身也暴露了 `*Queries` 辅助方法（`cancelQueries`、`invalidateQueries`）：

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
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

## `useSubscription` — 实时数据 {#usesubscription--live-data}

`useSubscription` 是一个**独立的、基于事件的** Hook（它不是服务代理上的方法）。它在首次连接和重连时使用原生的 Netron 线缆任务（`CORE_TASK_SUBSCRIBE`、`CORE_TASK_UNSUBSCRIBE` 以及传入的 `CORE_TASK_EMIT`），在 `<NetronProvider>`（省略 `backend`）和 `<MultiBackendProvider>`（传入指定 WebSocket 后端名称的 `backend`）下均可工作，并以元组形式传递服务端 `emit` 参数：

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult` 包含：`data`（最新项）、`history`（已接收项，上限为 100 条）、`isConnected`、`isSubscribed`、`status`（`SubscriptionStatus`：`'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`）、`generation`（每次连接的单调递增计数器）、`gap`（遗漏事件计数器）、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。选项包括：`event`（必填）、`backend`（在 `MultiBackendProvider` 下必填，在 `NetronProvider` 下禁止传入）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onGap(reason: SubscriptionGap)`、`onError`、`onConnect`、`onDisconnect`。

`isSubscribed` 和 `onConnect` **仅在服务端返回 `accepted` 响应后**才会触发（`null`/`undefined` 或 `{ success: true }`）：远程拒绝响应会将状态设为 `status: 'refused'`，而传输/超时错误或无效载荷则会将状态设为 `'unconfirmed'`。调用 `resubscribe()` 可按需重试被拒绝或未确认的订阅，取消订阅则会取消已缓冲的 Hook 更新。在暂停回退 HTTP 轮询之前，请先针对当前后端、事件、访问作用域、`generation` 和 `gap` 完成一次权威读取。

## `useInfiniteQuery` — 分页 {#useinfinitequery--pagination}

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

`InfiniteQueryResult` 包含：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`lastReadRevision`、`isReadConfirmed`、`refetch()`。选项还支持 `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError`，以及 `suspense`、`useErrorBoundary` 和 `keepPreviousData`（语义与 `useQuery` 相同）。

> 无限查询相关类型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）从包根目录导出。

## `useQueries` — 并行读取 {#usequeries--parallel-reads}

独立 Hook。每一项都是一个**完整的查询配置**（`queryKey` + `queryFn`，外加任意单查询选项）——而非 `{ service, method, args }` 形式。可选的 `combine` 可将结果归约为自定义值：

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

每一项都是一个 `QueryObserverResult<T>`（结构与 `QueryResult` 相同，包括 `isPreviousData`、`lastReadRevision` 和 `isReadConfirmed`，并接受不带 `queryFn` 的被动配置项 `{ queryKey, enabled: false }`）；所有查询均并行发起。`suspense`、`useErrorBoundary` 和 `keepPreviousData` 均**按单个查询**分别生效。

## Suspense 与错误边界 {#suspense--error-boundaries}

不存在 `useSuspenseQuery` Hook。Suspense 是现有 Hook 的一个**选项**——设置 `suspense: true` 会使 Hook 抛出正在进行的请求，从而让最近的 `<Suspense>` 边界在数据解析前显示其 fallback：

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

`useErrorBoundary` 会将查询错误重新抛出给最近的 React 错误边界，而不是在 `error` 中返回。它接受一个布尔值或用于选择性上报的谓词函数 `(error) => boolean`：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的单个查询均支持 `suspense` 和 `useErrorBoundary`。（开启 `suspense` 时，查询错误会自动上报至错误边界。）

## `useService` — 类型化代理 {#useservice--typed-proxy}

推荐的入口方式。返回一个代理对象，其中每个方法都暴露 `.call`、`.useQuery` 和 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

类型直接从导入的接口流转——无需模式同步、无需代码生成、不会出现结构漂移。（`useInfiniteQuery`、`useQueries` 和 `useSubscription` 为独立 Hook——请参阅各自章节。）

### 自定义服务 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是对 `useService` 绑定服务名称后的柯里化封装——当多个组件频繁访问同一服务时非常有用。

## 身份验证 {#authentication}

`@omnitron-dev/netron-react/auth` 提供了身份验证上下文与路由守卫。请创建**一个**共享的 `AuthenticationClient` 实例，并将其同时传递给 `NetronReactClient({ auth: { client: auth } })` 和 `<AuthProvider client={auth} ...>`，以便发出的 RPC 调用携带会话令牌，且 `NetronReactClient` 能在登录、注销或切换账号时清除已缓存的查询（若传入 `config={...}` 而不共享 `client`，则会将 `AuthProvider` 与 `NetronReactClient` 隔离开来）：

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

const auth = new AuthenticationClient({
  refreshConfig:    { endpoint: '/auth/refresh' },
  logoutConfig:     { endpoint: '/auth/logout' },
  storage:          new LocalTokenStorage(), // or SessionTokenStorage / MemoryTokenStorage / NoopTokenStorage
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,
});

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
  auth:      { client: auth },
});

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        client={auth}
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

`useAuth()` 返回 `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。（`useUser`、`useIsAuthenticated` 和 `useAuthRequired` 是便捷选择器。）`AuthProvider` 会监听来自 `AuthenticationClient` 的 `cross-tab-sync` 事件，并直接从 `AuthContext.roles` / `permissions` 中提取 `user.roles` 和 `user.permissions`。

### 守卫 {#guards}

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

当应用需要与多个 Netron 服务器通信时——例如一个用于身份认证、一个用于媒体服务、一个用于数据分析——请使用 `createMultiBackendClient`（来自 **netron-browser**）和 `MultiBackendProvider`：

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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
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

`MultiBackendClientOptions` 还接受 `defaultBackend` 和 `shared` 配置块（应用于所有后端的超时 / 请求头 / 身份验证）；`routing` 支持 `patterns` 和显式的 `services` 映射表。

### 感知后端的 Hook {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 按名称获取类型化的后端客户端 |
| `useBackendConnectionState(name)` | 获取特定后端的连接状态 |
| `useBackendService(backend, service)` | 从指定后端获取类型化的服务 |
| `useBackendQuery(backend, query)` | 针对指定后端发起查询 |
| `useBackendMutation(backend, mutation)` | 针对指定后端发起变更 |
| `useAllBackendsConnected()` | 当且仅当所有后端均已连接时返回 true |
| `useAnyBackendConnected()` | 当至少有一个后端已连接时返回 true |

### 感知后端的组件 {#backend-aware-components}

请参阅[感知连接的渲染](./multi-backend.md#connection-aware-rendering)，了解针对单个命名后端、一组必需后端以及故障转移双后端的完整示例。

## 感知连接的渲染（单后端） {#connection-aware-rendering-single-backend}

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

**客户端**暴露了全局缓存操作；`QueryCache`（通过 `client.getQueryCache()` 获取）则暴露了按键粒度的读写操作。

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
| `cancelQueries(filters?)` | 中止正在进行的匹配查询 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 在不渲染组件的情况下预热缓存（对正在进行的请求去重；当读取队列已满时跳过） |
| `resetQueryScope()` / `getQueryScopeRevision()` | 清空查询和变更缓存并递增作用域版本号，使 `<NetronProvider>` 在不重连的情况下重新挂载观察者 |
| `clear()` | 清空所有缓存 |
| `getQueryCache()` / `getMutationCache()` | 获取底层缓存实例（`getQueryCache().getReadStats()` 返回聚合读取准入计数器） |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | 直接读取或以函数式更新缓存数据（触发 `'queryUpdated'` 事件） |
| `getQueryState(queryKey)` | 读取查询的完整状态 |
| `dehydrate()` / `hydrate(state)` | SSR 支持（见下文） |

`QueryCache` 方法（用于在 `onMutate` 中直接读写）：

| 方法 | 作用 |
| ---- | ---- |
| `get(queryKey)` | 在不订阅的情况下读取缓存数据 |
| `set(queryKey, data, staleTime?)` | 写入缓存 |
| `invalidate(queryKey)` | 将单个键标记为过期 |
| `remove(queryKey)` | 移除单个键 |
| `findAll(filters?)` | 列出匹配的查询 |
| `cancelAll(filters?)` | 中止匹配的正在进行的查询 |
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

`client.dehydrate()` 和 `client.hydrate(dehydratedState)` 可直接使用，无需额外的 SSR 标志（`ssr.enabled` 当前未使用，且 `ssr.dehydrateTimeout` 尚未实现）。将 `dehydratedState` 传给 `<NetronProvider>`，即可通过 `useHydration()` 向需要在首次渲染时避免水合不匹配的组件暴露水合标志。`<NetronProvider>` 还会针对首次渲染与 effect 执行之间发生的查询作用域变更保护 `dehydratedState` 的水合过程，从而确保不会在身份验证或作用域重置后应用过期的 SSR 数据。

## 状态管理 {#state-management}

`netron-react` **不**附带通用状态管理库。（早期未导出的 `state/` atom 模块已被移除——不存在 `@omnitron-dev/netron-react/state` 子路径。）对于局部 UI 状态，请使用 React 自带的原语；对于应用级存储，推荐优先使用来自 `@omnitron-dev/prism/state` 的 Prism `createPrismStore` / `createPersistedStore`（支持版本感知的持久化）。服务端状态属于查询缓存，而不应放在单独的 store 中。

## 开发者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **仅搭好脚手架，尚未渲染界面。** `NetronDevtools` 目前是一个渲染 `null` 的占位组件（完整面板实现尚待完成）。`/devtools` 子路径还导出了日志辅助工具（`setLogger`、`getLogger`、`setLogLevel`、`log`）以及 `DevToolsConfig` 类型。现阶段请勿依赖可视化的开发工具面板。

## 测试 {#testing}

`@omnitron-dev/netron-react/test` 附带了一个内存测试提供器与 mock 辅助工具（无需真实的 WebSocket / fetch）：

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

`TestNetronProvider` 接受 `testConfig`（内部据此构建客户端）或你使用 `createTestClient` 自行构建的 `client`——不存在 `services` prop。Mock 基于 `service.method` 键对进行匹配，并以**静态的** `response` 或抛出的 `error` 进行应答；`delay` 按单个 mock 配置，`defaultDelay` 作为回退默认值。此处没有按次调用的函数形式，因此如果 mock 的应答需要依赖于传入参数，应当在手动构建的客户端中实现，而非在此处配置。

`createMockService<T>(implementations)` 是一个独立工具，接受**一个**参数——方法实现对象（可以是动态实现的）。它返回一个用于注入到需要服务实例之处的普通存根对象；它不会向提供器注册任何内容。

对于 Hook 测试，`createWrapper(client?, testConfig?)` 会返回一个围绕同一提供器的 `renderHook` 包装器。

同时导出的还有：`createTestClient`、查询辅助函数 `waitForQuery` / `createQueryKey`、断言辅助函数 `expectLoading` / `expectSuccess` / `expectError`，以及定时器工具 `advanceTimersAndFlush` / `nextTick`。

## 子路径 {#subpaths}

该包仅暴露以下入口点：

| 子路径 | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 根入口 —— 客户端、Provider、所有 Hook（`useSensitiveQuery`、`SensitiveQueryOptions`）、`QueryRead`、`QueryObserverOptions`、`SubscriptionStatus`、`SubscriptionGap`、`SubscriptionObserver`、`SubscriptionReading`、缓存类（`QueryCapacityError`、`QueryLimits`）、多后端、上下文 Hook |
| `@omnitron-dev/netron-react/hooks` | 独立的 Hook（`useQuery`、`useSensitiveQuery`、`useMutation` 等） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、键工具函数 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守卫组件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（占位）及日志辅助函数 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、测试工具函数 |

`NetronReactClient`、`MultiBackendProvider`、多后端 Hook 以及 `useService` 均位于**根**入口中——不存在 `/core`、`/service`、`/multi-backend` 或 `/state` 子路径。

## 最佳实践 {#best-practices}

- **优先使用 `useService` 而非原始 `useQuery`。** 类型会直接从接口推导，重构安全可靠。
- **每个后端对应一个客户端。** 将其视为长生命周期单例——在渲染期间重建会销毁缓存与连接。
- **使用合理范围内最宽泛的过滤器进行失效。** 影响多个视图的变更应在其共同的最宽泛前缀上调用 `invalidateQueries({ queryKey })`。
- **使用 `select` 提取数据切片。** 当仅有部分 `data` 发生变化时，可减少不必要的重新渲染。
- **分页与筛选使用 `keepPreviousData`**，避免键切换期间界面闪烁为空。
- **乐观更新**提供即时反馈；在 `onError` 中回滚；在 `onSettled` 中触发失效。
- **条件查询使用 `enabled: false`** —— 优于在组件中提前返回（可保留缓存与 Hook 调用顺序）。

## 反模式 {#anti-patterns}

- **在循环或条件语句中调用 `useQuery`。** 违反 React Hook 规则——对于动态集合请使用 `useQueries`。
- **将查询结果存入组件状态。** 这会破坏缓存共享；请直接从缓存读取。
- **尝试寻找 `useSuspenseQuery` Hook。** 该 Hook 并不存在——请向 `useQuery` 传入 `suspense: true`。
- **向 `invalidateQueries` 传入裸键数组。** 它接收的是 `QueryFilters` 对象：`{ queryKey: [...] }`。
- **在 Provider 重试之上叠加自定义重试。** 双重重试会放大失败时的负载压力。
- **按路由挂载 `<MultiBackendProvider>`。** 它属于应用级状态——应在根节点挂载一次。
- **在服务端会主动推送事件时仍使用轮询而非 `useSubscription`。** 订阅的开销更低，响应也更及时。

## 另请参阅 {#see-also}

- [netron-browser](./browser.md) —— 底层传输层
- [缓存](./caching.md) —— 缓存内部机制与失效
- [SSR](./ssr.md) —— 服务端渲染与注水
- [测试](./testing.md) —— 测试 Provider 与 Mock
- [多后端](./multi-backend.md) —— 多服务端路由
- [Prism](../prism/index.md) —— 与这些 Hook 配套的 UI 组件
- [前端概览](../overview.md) —— 三个包的全景图
