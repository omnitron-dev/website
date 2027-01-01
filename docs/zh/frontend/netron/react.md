---
sidebar_position: 4
id: "zh/frontend/netron/react"
slug: "/zh/docs/frontend/netron/react"
title: "netron-react React 绑定"
description: "面向 Netron RPC 的生产级 React 绑定——提供类型安全的 Hook、多后端支持与身份认证。"
locale: "zh"
canonicalId: "frontend/netron/react"
canonicalSha256: "93eed083fb133c35"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` 是建立在 [netron-browser](./browser.md) 之上的**可选 React 适配层**，提供面向 React 18+ / 19 的绑定能力：用于查询、变更、订阅和无限查询的类型安全 Hook；查询与变更缓存；多后端支持；带路由守卫的身份认证系统；以及开发者工具脚手架。

> **仅在前端使用 React 时安装。** 若使用 Vue / Svelte / Solid / Angular / Lit / 原生 JS，请直接使用 [`netron-browser`](./browser.md)，并在对应框架的响应式原语中封装调用。
>
> **请勿与 `@omnitron-dev/titan/netron` 中的服务端 Netron 混淆**——后者属于 Titan 框架的一部分。本包通过 `netron-browser` 来消费服务端能力。

在 React Server Component 应用中，请在渲染 Provider 的客户端组件内部创建 Netron 客户端。发布包中的根入口、Hook、身份认证以及 React 测试入口均保留了客户端指令（`'use client'`）。服务端代码可以直接导入 `@omnitron-dev/netron-react/cache`，而 CommonJS 使用方解析出的 `@omnitron-dev/netron-protocol` 导出（`TitanError`、`ErrorCode`、`isRetryableError`）与 ESM 使用方完全一致。

已针对 `packages/netron-react/src/` 完成验证（全部三个查询 Hook 的数据层实现保持一致；无外部数据请求依赖）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 是对等依赖（peer dependency）——请同时安装这两个包。

## 提供器（Provider） {#provider}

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

`new NetronReactClient(config)` 与 `createNetronClient(config)` 工厂函数返回相同的 React 客户端。对于带有 Netron WebSocket 监听器的端点，请使用 `'websocket'`。仅在 React 中提供的默认 `'auto'` 模式会在服务端初始化 HTTP；而在浏览器中，它必须先完成 WebSocket 握手，然后才会初始化 HTTP。参见[传输方式选择](./transports.md#react-transport-selection)。

> 配置字段名称必须精确匹配：应使用 `cacheTime`（而非 `gcTime`），且 `retry` 接受纯数字**或** `RetryConfig` 对象（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）——不存在 `maxAttempts` 字段。`defaults` 是一个扁平对象，而不是 `{ queryOptions: … }`。

## Hook 概览 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ---- |
| `useQuery` | 独立调用或代理调用 | 从服务方法进行带缓存的数据获取 |
| `useSensitiveQuery` | 独立调用 | 访问作用域内的私有读取：在 `pagehide`/隐藏/失焦时撤回，排除 SSR 与脱水，并对恢复请求去重 |
| `useMutation` | 独立调用或代理调用 | 支持缓存失效与乐观更新的变更调用 |
| `useInfiniteQuery` | 独立调用 | 分页 / 基于游标的查询 |
| `useQueries` | 独立调用 | 并行查询——同时发起多个查询，可选 `combine` |
| `useSubscription` | 独立调用 | 与 React 状态同步的实时事件订阅 |
| `useService` | — | 类型化的服务代理，按方法提供 `.call` / `.useQuery` / `.useMutation` |
| `createServiceHook` | — | 预先绑定服务名称的柯里化 `useService` |

以及上下文 Hook：

| Hook | 用途 |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | 从上下文访问原始客户端实例 |
| `useNetronConnection` | 响应式连接状态 |
| `useDefaults` | 读取 Provider 级默认配置 |
| `useHydration` | SSR 水合状态 |

> **代理调用与独立调用。** `useService` 代理为每个方法暴露了 `.call`、`.useQuery` 和 `.useMutation`。而 `useInfiniteQuery`、`useQueries` 和 `useSubscription` 属于**独立 Hook**——它们并不是代理上的方法。请直接调用这些 Hook，并自行构造 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` —— 核心查询 Hook {#usequery--the-workhorse}

通过类型化代理调用（推荐方式——传入位置参数数组，选项中无需指定 `queryKey`/`queryFn`，因为代理会自动提供它们）：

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

独立调用形式——自行提供 `queryKey` 与 `queryFn`：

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

- `lastReadRevision` 从 `0` 开始，每当所有观察者之间完成一次已接受的缓存读取时单调递增 1（即使载荷或时间戳完全相同也会递增）。
- `isReadConfirmed` 仅在当前展示的值来自针对当前键的已接受读取时才为 `true`：在后台刷新期间它会保持为 `true` 直至首次失败，并在发生以下情况时立即被清除：重试退避（`onBackoff`）、本地缓存写入（`set`/`update`）、`invalidate`、错误、选择器错误、`initialData`/`placeholderData`/`keepPreviousData`、水合的 SSR 快照，或向已失效的无限查询追加新页。
- **被动禁用的观察者（`QueryObserverOptions`）：** `useQuery` 和 `useQueries` 允许传入**不带** `queryFn` 的 `{ queryKey, enabled: false }`，从而在不派发 RPC 请求的情况下观察共享键（未提供 `queryFn` 时调用 `refetch()` 会返回当前已提交的快照）。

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

重试次数默认为 3 次，硬性上限为 `MAX_RETRIES = 10`。遇到不可重试的错误（`retryable === false`，包括 `QueryCapacityError`）、中止/取消错误、身份认证失败或不可重试的 HTTP 状态码（`ErrorCode.TOO_EARLY` 与可重试状态码除外）时，重试会立即停止。当服务端返回重试窗口（`retryAfterMs` 或 `details.retryAfter`）时，`fetchWithRetry` 会使用来自 `@omnitron-dev/netron-protocol` 的 `retryDelayFloorMs(err)`，取退避延迟与服务端窗口中的较大值；如果所需的等待时间超过 `maxDelay` 或定时器上限（`2_147_483_647` ms），则会立即拒绝。定时轮询按 `(cache, delay, queryKey)` 在所有已挂载的观察者之间共享同一个 `setInterval`，在 `fetchStatus === 'fetching'`（包括排队中的读取和重试退避等待）期间会跳过触发，并在标签页处于隐藏状态时暂停，除非设置了 `refetchIntervalInBackground: true`。

### 缓存键 {#cache-key}

在代理形式中，缓存键为 `[service, method, ...args]`。两个调用同一查询的组件会共享数据；一次失效操作会同时刷新两者。在独立调用形式中，则由你直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

当 `queryKey` 发生变化时（如分页、筛选、切换选中项），在新数据加载期间继续显示上一个键的数据，而不是直接变为空白的加载中状态。延续展示的渲染会被标记为 `isPreviousData: true`：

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

一旦新键解析完成，`isPreviousData` 会恢复为 `false`；同时 `previousDataRef` 会将 `{ key, data, dataUpdatedAt }` 绑定在一起，以便在键出错、客户端变更或缓存被移除时立即撤销陈旧数据。`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的单个查询均支持该选项。跨越账户或权限边界时请禁用 `keepPreviousData`，以免在加载未授权视图期间显示上一个主体的快照（参见[缓存 —— 账户与权限边界](./caching.md#account-and-permission-boundaries)）。

## `useSensitiveQuery` —— 访问作用域内的私有读取 {#usesensitivequery}

当展示凭证、恢复码、钱包余额或其他不应在隐藏标签页、页面导航或访问权限变更后继续滞留在内存中的敏感记录时，请使用 `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（由 `@omnitron-dev/netron-react` 与 `@omnitron-dev/netron-react/hooks` 导出，并在 `@omnitron-dev/prism/netron` 中重新导出为 `useNetronSensitiveQuery`）：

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

`SensitiveQueryOptions` 接受 `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`，外加 `isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（默认 `false`）以及 `visitKey?: string | number`。它有意省去了自动重试（`retry: false`）、轮询、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus` 和 `refetchOnReconnect`：

- **SSR 与可见性屏障：** 在 SSR 期间、处于禁用状态时或处于隐藏/失焦状态时返回空闲状态（并自动从 `QueryCache.dehydrate()` 中排除）。当触发 `pagehide`、隐藏态 `visibilitychange` 或 `blur`（当 `clearOnWindowBlur: true` 时，包括通过 `document.hasFocus()` 强制执行的漏失失焦检测）时，它会通过 `flushSync` 同步撤回结果、删除私有缓存条目并中止挂起中的读取。`pagehide` 屏障会在观察者卸载与新访问之间持续存在，直到 `pageshow` 到达为止。
- **访问与缓存隔离：** 按策略、代次（generation）和 `visitKey` 将条目存储在私有缓存命名空间中，与使用相同公共 `queryKey` 的普通 `useQuery` 条目完全隔离，且绝不会在挂载时使用即将离开的读取器数据进行预填充。不过，公共的 `remove`、`invalidate`、`cancelAll` 以及 401/403 吊销操作仍然会作用于匹配该公共 `queryKey` 的所有活跃敏感变体。
- **去重恢复与 `refetch()`：** 通过 `pageshow` / 可见 / 聚焦返回时，无论 `staleTime` 如何设置，每个缓存、策略、访问和键只会触发一次共享的全新读取。调用 `refetch()` 会同步在所有共享观察者之间撤回当前私有结果，并在重新获取前中止任何先前的读取（刷新失败时会将 `data` 清空为 `undefined`）。最后一个观察者卸载时，已完成的读取结果会立即过期，而在途读取则会保留一个微任务时间，以兼容 React StrictMode 的重新连接。

## `useMutation` —— 变更操作 {#usemutation--for-writes}

通过代理调用（`mutationFn` 会自动提供；`mutate` 的参数即为该服务方法的参数）：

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
| ---- | ---- |
| `mutate(variables)` | 即发即忘（fire-and-forget）的变更调用 |
| `mutateAsync(variables)` | 返回包含结果的 `Promise` |
| `isLoading` | 当前是否正在执行（**不是** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 状态标志 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 结果、错误及最近一次传入的变量 |
| `context` | 由 `onMutate` 返回的上下文值 |
| `reset()` | 将状态重置为空闲 |

可用选项：`mutationFn`（仅限独立调用）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay` 以及 `invalidateQueries: QueryKey[]`（在变更成功时使其失效）。

### 乐观更新 {#optimistic-updates}

通过 `client.getQueryCache()` 可直接对缓存进行读取/写入（`get` / `set`），而客户端本身也暴露了 `*Queries` 辅助方法（`cancelQueries`、`invalidateQueries`）：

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

## `useSubscription` —— 实时数据订阅 {#usesubscription--live-data}

`useSubscription` 是一个**基于事件的独立 Hook**（它不是服务代理上的方法）。它在首次连接及重连时会使用原生的 Netron 线缆任务（`CORE_TASK_SUBSCRIBE`、`CORE_TASK_UNSUBSCRIBE` 以及传入的 `CORE_TASK_EMIT`），在 `<NetronProvider>`（省略 `backend`）与 `<MultiBackendProvider>`（传入指定 WebSocket 后端名称的 `backend`）下均可使用，并将服务端的 `emit` 参数作为元组投递：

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

`SubscriptionResult` 包含：`data`（最新条目）、`history`（已接收条目，上限为 100）、`isConnected`、`isSubscribed`、`status`（`SubscriptionStatus`：`'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`）、`generation`（每个连接单调递增的计数器）、`gap`（漏失事件计数器）、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。可用选项：`event`（必填）、`backend`（在 `MultiBackendProvider` 下必填，在 `NetronProvider` 下禁止传入）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onGap(reason: SubscriptionGap)`、`onError`、`onConnect`、`onDisconnect`。

`isSubscribed` 和 `onConnect` **仅在收到服务端 `accepted` 回复后触发**（`null`/`undefined` 或 `{ success: true }`）：远端返回否定答复会将状态置为 `status: 'refused'`，而传输/超时错误或无效载荷则会置为 `'unconfirmed'`。调用 `resubscribe()` 可按需重试被拒绝或未确认的订阅，取消订阅则会取消已缓冲的 Hook 更新。在暂停回退 HTTP 轮询之前，请先针对当前的后端、事件、访问作用域、`generation` 和 `gap` 完成一次权威读取。

## `useInfiniteQuery` — 分页 {#useinfinitequery--pagination}

独立 Hook。传入 `queryKey`、接收类型化 `pageParam` 的 `queryFn`、`getNextPageParam` 以及 `initialPageParam`：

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

> 无限查询相关类型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）均从包根目录导出。

## `useQueries` — 并行读取 {#usequeries--parallel-reads}

独立 Hook。每一项都是一个**完整的查询配置**（`queryKey` + `queryFn`，以及任意单条查询选项），而不是 `{ service, method, args }` 的形式。可选的 `combine` 可将结果归约为自定义值：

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

每一项的结果均为 `QueryObserverResult<T>`（结构与 `QueryResult` 相同，包含 `isPreviousData`、`lastReadRevision` 和 `isReadConfirmed`，并接受不带 `queryFn` 的被动配置项 `{ queryKey, enabled: false }`）；所有查询均并行触发。`suspense`、`useErrorBoundary` 和 `keepPreviousData` 均**按单个查询**生效。

## Suspense 与错误边界 {#suspense--error-boundaries}

本包中**没有** `useSuspenseQuery` Hook。Suspense 是现有 Hook 上的一个**选项**——设置 `suspense: true` 后，Hook 会抛出正在进行的请求 Promise，使最近的 `<Suspense>` 边界展示其 fallback，直到数据解析完成：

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

`useErrorBoundary` 会将查询错误重新抛出给最近的 React 错误边界，而不是通过 `error` 字段返回。它支持布尔值或用于选择性上抛的谓词函数 `(error) => boolean`：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的每个查询均支持 `suspense` 和 `useErrorBoundary`。（当开启 `suspense` 时，查询错误会自动上抛至错误边界。）

## `useService` — 类型化代理 {#useservice--typed-proxy}

推荐的入口方式。返回一个代理对象，其中每个方法都暴露 `.call`、`.useQuery` 和 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

类型直接由导入的接口推导——无需同步 schema、无需代码生成，也不会出现结构漂移。（`useInfiniteQuery`、`useQueries` 和 `useSubscription` 为独立 Hook，详见各自章节。）

### 自定义服务 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是对 `useService` 绑定服务名称后的柯里化封装——当多个组件频繁调用同一服务时非常实用。

## 身份验证 {#authentication}

`@omnitron-dev/netron-react/auth` 提供了身份验证上下文与路由守卫。配置 Provider 时需传入 `config` 配置块以及执行实际登录（例如运行你的 Netron auth core-task）并返回 `AuthResult` 的 `onLogin` 处理函数：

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

`useAuth()` 返回 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。（`useUser`、`useIsAuthenticated` 和 `useAuthRequired` 是便捷选择器。）`AuthProvider` 会监听来自 `AuthenticationClient` 的 `cross-tab-sync` 事件，并直接从 `AuthContext.roles` / `permissions` 中提取 `user.roles` 和 `user.permissions`。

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

当应用需要与多个 Netron 服务器通信时——例如一个负责身份认证、一个负责媒体服务、一个负责数据分析——可使用 `createMultiBackendClient`（来自 **netron-browser**）配合 `MultiBackendProvider`：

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

`MultiBackendClientOptions` 还支持 `defaultBackend` 和 `shared` 配置块（对所有后端生效的超时时间 / 请求头 / 鉴权配置）；`routing` 支持 `patterns` 以及显式的 `services` 映射。

### 后端感知 Hook {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 按名称获取带类型的后端客户端 |
| `useBackendConnectionState(name)` | 获取指定后端的连接状态 |
| `useBackendService(backend, service)` | 从指定后端获取带类型的服务代理 |
| `useBackendQuery(backend, query)` | 针对指定后端发起查询 |
| `useBackendMutation(backend, mutation)` | 针对指定后端发起变更 |
| `useAllBackendsConnected()` | 当且仅当所有后端均已连接时返回 `true` |
| `useAnyBackendConnected()` | 当且仅当至少有一个后端已连接时返回 `true` |

### 后端感知组件 {#backend-aware-components}

关于单个命名后端、一组必需后端以及故障转移后端对的完整示例，请参阅[连接感知渲染](./multi-backend.md#connection-aware-rendering)。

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

**客户端**提供粗粒度的缓存操作；`QueryCache`（通过 `client.getQueryCache()` 获取）则提供按键粒度的读写操作。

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
| `invalidateQueries(filters?)` | 将匹配的查询标记为陈旧；已订阅的组件将重新拉取 |
| `removeQueries(filters?)` | 从缓存中移除匹配的查询 |
| `cancelQueries(filters?)` | 中止正在进行的匹配查询 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 在不渲染组件的情况下预热缓存（对进行中的请求去重；当读取队列已满时跳过） |
| `resetQueryScope()` / `getQueryScopeRevision()` | 清空查询和变更缓存并递增作用域版本号，使 `<NetronProvider>` 在不断开连接的情况下重新挂载观察者 |
| `clear()` | 清空所有缓存 |
| `getQueryCache()` / `getMutationCache()` | 获取底层缓存实例（`getQueryCache().getReadStats()` 返回聚合读取准入统计计数） |
| `getQueryState(queryKey)` | 读取查询的完整状态 |
| `dehydrate()` / `hydrate(state)` | 用于 SSR（见下文） |

`QueryCache` 方法（用于在 `onMutate` 中直接读写缓存）：

| 方法 | 作用 |
| ---- | ---- |
| `get(queryKey)` | 在不建立订阅的情况下读取缓存数据 |
| `set(queryKey, data, staleTime?)` | 向缓存写入数据 |
| `invalidate(queryKey)` | 将单个键标记为陈旧 |
| `remove(queryKey)` | 移除单个键 |
| `findAll(filters?)` | 列出匹配的查询 |
| `cancelAll(filters?)` | 中止匹配且正在进行的查询 |
| `subscribe(queryKey, observer, cacheTime?)` | 底层变更订阅 |

过滤器是一个 `QueryFilters` 对象——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`——**而非**裸键数组。默认采用部分键前缀匹配：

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

在客户端配置中设置 `ssr: { enabled: true, dehydrateTimeout? }` 即可启用 SSR 模式。`useHydration()` 暴露了水合状态标志，供需要在首次渲染时避免水合不匹配的组件使用。`<NetronProvider>` 还会保护 `dehydratedState` 的水合过程，防止在首次渲染与 effect 执行之间发生查询作用域变更，从而避免在身份验证或作用域重置后误应用陈旧的 SSR 数据。

## 状态管理 {#state-management}

`netron-react` **不提供**通用状态管理库。（早期未导出的 `state/` atom 模块已被移除——并不存在 `@omnitron-dev/netron-react/state` 子路径。）对于局部 UI 状态，请使用 React 原生原语；对于应用级 store，优先使用来自 `@omnitron-dev/prism/state` 的 `createPrismStore` / `createPersistedStore`（支持版本感知的持久化）。服务端状态应存放在查询缓存中，而不是单独的状态 store 里。

## 开发者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **仅搭建了脚手架，尚未实现渲染。** `NetronDevtools` 目前是一个占位组件，仅渲染 `null`（完整面板仍在开发中）。`/devtools` 子路径还导出了日志辅助工具（`setLogger`、`getLogger`、`setLogLevel`、`log`）以及 `DevToolsConfig` 类型。现阶段请勿依赖可视化开发者工具面板。

## 测试 {#testing}

`@omnitron-dev/netron-react/test` 提供了内存测试 Provider 与 mock 辅助工具（无需真实的 WebSocket / fetch）：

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

`TestNetronProvider` 接受 `testConfig`（据此构建测试客户端）或由你自己通过 `createTestClient` 构建的 `client`——它没有 `services` 属性。Mock 按 `service.method` 键对进行匹配，并以**静态**的 `response` 或抛出的 `error` 作答；`delay` 为单条 mock 的延迟，未设置时回退到 `defaultDelay`。这里不提供按调用传参动态返回的函数形式，因此如果 mock 响应必须依赖入参，应自行构建测试客户端而非在此配置。

`createMockService<T>(implementations)` 是另一个独立工具，只接收**一个**参数——即包含各方法实现的对象，方法可以是动态函数。它返回一个普通桩对象（stub），用于注入到需要服务实例的位置；它不会向 Provider 注册任何内容。

针对 Hook 测试，`createWrapper(client?, testConfig?)` 会返回一个包裹同一 Provider 的 `renderHook` wrapper。

此外还导出了：`createTestClient`、查询辅助函数 `waitForQuery` / `createQueryKey`、断言辅助函数 `expectLoading` / `expectSuccess` / `expectError`，以及定时器工具 `advanceTimersAndFlush` / `nextTick`。

## 子路径导出 {#subpaths}

本包严格暴露以下入口点：

| 子路径 | 内容 |
| ------ | ---- |
| `@omnitron-dev/netron-react` | 根入口——客户端、Provider、全部 Hook（`useSensitiveQuery`、`SensitiveQueryOptions`）、`QueryRead`、`QueryObserverOptions`、`SubscriptionStatus`、`SubscriptionGap`、`SubscriptionObserver`、`SubscriptionReading`、缓存类（`QueryCapacityError`、`QueryLimits`）、多后端、上下文 Hook |
| `@omnitron-dev/netron-react/hooks` | 独立导出的 Hook（`useQuery`、`useSensitiveQuery`、`useMutation` 等） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、键工具函数 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守卫组件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（占位）+ 日志辅助工具 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、测试工具集 |

`NetronReactClient`、`MultiBackendProvider`、多后端 Hook 以及 `useService` 均位于**根**入口下——不存在 `/core`、`/service`、`/multi-backend` 或 `/state` 子路径。

## 最佳实践 {#best-practices}

- **优先使用 `useService` 而非原始 `useQuery`。** 类型从接口自动流转，重构更安全。
- **每个后端对应一个客户端。** 请将其视为长生命周期单例——在渲染过程中重建客户端会销毁缓存和连接。
- **使用合理范围内最宽泛的过滤器进行失效。** 影响多个视图的变更应以最宽泛的共享前缀调用 `invalidateQueries({ queryKey })`。
- **使用 `select` 提取数据切片。** 当 `data` 仅部分发生变化时减少不必要的重渲染。
- **分页/筛选时使用 `keepPreviousData`**，避免界面在切换查询键期间闪烁为空白。
- **乐观更新**可提供即时反馈；在 `onError` 中回滚，在 `onSettled` 中触发失效刷新。
- **条件查询使用 `enabled: false`**——比在组件中提前 `return` 更好（可保留缓存与 Hook 调用顺序）。

## 反模式 {#anti-patterns}

- **在循环或条件语句中调用 `useQuery`。** 违反 React Hook 规则——对于动态集合请使用 `useQueries`。
- **将查询结果存放在组件 state 中。** 这会破坏缓存共享机制；应直接从缓存读取。
- **试图寻找 `useSuspenseQuery` Hook。** 该 Hook 并不存在——请向 `useQuery` 传入 `suspense: true`。
- **向 `invalidateQueries` 传入裸键数组。** 它接收的是 `QueryFilters` 对象：`{ queryKey: [...] }`。
- **在 Provider 重试之上再叠加自定义重试。** 双重重试会成倍放大故障负载。
- **按路由挂载 `<MultiBackendProvider>`。** 它是应用级状态——应在根节点挂载一次。
- **当服务端会主动推送事件时仍用轮询替代 `useSubscription`。** 订阅开销更低，响应也更及时。

## 另请参阅 {#see-also}

- [netron-browser](./browser.md) — 底层传输
- [缓存](./caching.md) — 缓存内部机制与失效
- [SSR](./ssr.md) — 服务端渲染与水合
- [测试](./testing.md) — 测试 Provider 与 Mock
- [多后端](./multi-backend.md) — 多服务器路由
- [Prism](../prism/index.md) — 与这些 Hook 配套的 UI 组件
- [前端概览](../overview.md) — 三个包的整体概览
