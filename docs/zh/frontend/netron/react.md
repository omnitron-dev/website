---
sidebar_position: 4
id: "zh/frontend/netron/react"
slug: "/zh/docs/frontend/netron/react"
title: "netron-react React 绑定"
description: "面向生产环境的 Netron RPC React 绑定 —— 提供类型安全 Hooks、多后端支持与身份验证。"
locale: "zh"
canonicalId: "frontend/netron/react"
canonicalSha256: "155383d1bb91806d"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` 是构建在 [netron-browser](./browser.md) 之上的**可选 React 绑定层**，提供 React 18+ / 19 绑定：用于查询（query）、变更（mutation）、订阅（subscription）和无限查询（infinite query）的类型安全 Hooks；查询与变更缓存；多后端支持；带路由守卫的身份验证系统；以及开发者工具基础架构。

> **仅当你的前端使用 React 时才需要安装。** 对于 Vue / Svelte / Solid / Angular / Lit / 原生 JS —— 请直接使用 [`netron-browser`](./browser.md)，并将调用包装在对应框架的响应式原语中。
>
> **不要与服务端 Netron（位于 `@omnitron-dev/titan/netron`）混淆** —— 后者属于 Titan 框架的一部分。本包通过 `netron-browser` 来消费服务端能力。

在 React Server Component 应用中，请在渲染 Provider 的客户端组件内部创建 Netron 客户端。发布包中的根入口、Hooks、身份验证及 React 测试入口均保留了客户端指令（client directive）。服务端代码可以直接导入 `@omnitron-dev/netron-react/cache`，且 CommonJS 消费方会解析到与 ESM 消费方相同的 `@omnitron-dev/netron-protocol` 导出（`TitanError`、`ErrorCode`、`isRetryableError`）。

已对照 `packages/netron-react/src/` 验证（数据层在全部三个查询 Hooks 间保持一致；无外部数据获取依赖）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 是 `netron-react` 的直接依赖（当你直接导入 `AuthenticationClient` 或传输层辅助函数时，建议同时显式安装两者）。

## Provider（提供器） {#provider}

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

`new NetronReactClient(config)` 与 `createNetronClient(config)` 工厂函数返回相同的 React 客户端。对于带有 Netron WebSocket 监听器的端点，请使用 `'websocket'`。仅限 React 的 `'auto'` 默认值会在服务端初始化 HTTP；在浏览器中，它必须先完成 WebSocket 握手，然后才能初始化 HTTP。参见[传输方式选择](./transports.md#react-transport-selection)。

> 配置字段名称必须精确匹配：它是 `cacheTime`（而不是 `gcTime`），并且 `retry` 接受纯数字**或** `RetryConfig` 对象（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）—— 不存在 `maxAttempts` 字段。`defaults` 是一个扁平对象，而不是 `{ queryOptions: … }`。

## Hooks 概览 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ------- |
| `useQuery` | 独立调用或代理调用 | 从服务方法获取带缓存的数据 |
| `useSensitiveQuery` | 独立调用 | 访问作用域（visit-scoped）的私密读取，在 `pagehide`/hidden/blur 时撤回，排除在 SSR/脱水之外，并去重恢复 |
| `useMutation` | 独立调用或代理调用 | 带缓存失效与乐观更新的变更调用 |
| `useInfiniteQuery` | 独立调用 | 分页 / 基于游标的查询 |
| `useQueries` | 独立调用 | 并行查询 —— 一次执行多个，可选 `combine` |
| `useSubscription` | 独立调用 | 同步到 React 状态的实时事件订阅 |
| `useService` | — | 带按方法 `.call` / `.useQuery` / `.useMutation` 的类型化服务代理 |
| `createServiceHook` | — | 柯里化绑定服务名称的 `useService` |

以及上下文 Hooks：

| Hook | 用途 |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | 从上下文中访问原始客户端 |
| `useNetronConnection` | 响应式连接状态 |
| `useDefaults` | 读取 Provider 级默认配置 |
| `useHydration` | SSR 水合状态 |

> **代理调用 vs. 独立调用。** `useService` 代理为每个方法暴露 `.call`、`.useQuery` 和 `.useMutation`。`useInfiniteQuery`、`useQueries` 和 `useSubscription` 则是**独立 Hooks** —— 它们不是代理上的方法。请直接调用它们，并自行构建 `queryKey` / `queryFn`（或 `event`）。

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

- `lastReadRevision` 从 `0` 开始，每当所有观察者之间完成一次已接受的缓存读取时单调递增一次（即使载荷或时间戳相同）。
- `isReadConfirmed` 仅在当前显示的值来自当前键的一次已接受读取时才为 `true`：在后台刷新期间它会保持为 `true` 直到首次失败，并在重试退避（`onBackoff`）、本地缓存写入（`set`/`update`）、`invalidate`、错误、选择器错误、`initialData`/`placeholderData`/`keepPreviousData`、水合的 SSR 快照，或向已失效的无限查询追加分页时立即被清除。
- **被动禁用观察者（`QueryObserverOptions`）：** `useQuery` 和 `useQueries` 允许传入**不带** `queryFn` 的 `{ queryKey, enabled: false }`，从而在不触发 RPC 请求的情况下观察共享键（不带 `queryFn` 调用 `refetch()` 会返回当前已提交的快照）。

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

重试默认最多 3 次尝试，并设有硬性上限 `MAX_RETRIES = 10`。遇到不可重试的错误（`retryable === false`，包括 `QueryCapacityError`）、中止/取消错误、身份验证失败或不可重试的 HTTP 状态码（`ErrorCode.TOO_EARLY` 与可重试状态码除外）时，重试会立即停止。当服务端返回重试窗口（`retryAfterMs` 或 `details.retryAfter`）时，`fetchWithRetry` 会使用来自 `@omnitron-dev/netron-protocol` 的 `retryDelayFloorMs(err)`，取退避延迟与服务端窗口中的较大值；如果所需的等待时间超过 `maxDelay` 或定时器上限（`2_147_483_647` ms），则会立即拒绝。轮询间隔会在已挂载的观察者之间为每个 `(cache, delay, queryKey)` 共享同一个 `setInterval`，在 `fetchStatus === 'fetching'`（包括排队中的读取和重试退避等待）期间跳过触发，并在隐藏标签页中暂停，除非设置了 `refetchIntervalInBackground: true`。

### 缓存键 {#cache-key}

在代理形式中，缓存键为 `[service, method, ...args]`。两个调用相同查询的组件会共享数据；一次失效操作会同时刷新两者。在独立调用形式中，由你直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

当 `queryKey` 发生变化时（分页、筛选、切换选项），在新数据加载期间继续显示上一个键的数据，而不是直接变成空白加载状态。保留延续的渲染会被标记为 `isPreviousData: true`：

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

新键解析完成后，`isPreviousData` 会恢复为 `false`，且 `previousDataRef` 会将 `{ key, data, dataUpdatedAt }` 绑定在一起，以便在键出错、客户端变更或缓存移除时立即撤销陈旧数据。该选项支持 `useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的单个查询。跨越账号或权限边界时请禁用 `keepPreviousData`，以免在加载未授权视图时显示上一个主体的快照（参见[缓存 —— 账号与权限边界](./caching.md#account-and-permission-boundaries)）。

## `useSensitiveQuery` —— 访问作用域的私密读取 {#usesensitivequery}

当展示凭据、恢复码、钱包余额或其他绝不能在标签页隐藏、页面导航或访问权限变更后继续驻留在内存中的敏感记录时，请使用 `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（从 `@omnitron-dev/netron-react` 和 `@omnitron-dev/netron-react/hooks` 导出，并在 `@omnitron-dev/prism/netron` 中以 `useNetronSensitiveQuery` 重新导出）：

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

`SensitiveQueryOptions` 接受 `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`，外加 `isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（默认 `false`）以及 `visitKey?: string | number`。本 Hook 刻意省去了自动重试（`retry: false`）、轮询、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus` 和 `refetchOnReconnect`：

- **SSR 与可见性屏障：** 在 SSR 期间、处于禁用状态时，或处于隐藏/失焦状态时返回空闲状态（并自动排除在 `QueryCache.dehydrate()` 之外）。在触发 `pagehide`、隐藏态 `visibilitychange` 或 `blur`（当 `clearOnWindowBlur: true` 时，包括通过 `document.hasFocus()` 强制执行的漏失失焦检测）时，它会通过 `flushSync` 同步撤回结果、删除其私密缓存条目并中止挂起的读取。`pagehide` 屏障会跨越观察者卸载与新的访问持续生效，直到收到 `pageshow` 为止。
- **访问与缓存隔离：** 按策略、代次（generation）和 `visitKey` 键控存储在私密缓存命名空间中，与使用相同公共 `queryKey` 的普通 `useQuery` 条目完全隔离，且绝不会在挂载时从即将离开的读取器中预填充数据。公共的 `remove`、`invalidate`、`cancelAll` 以及 401/403 吊销操作仍会作用于匹配该公共 `queryKey` 的所有活跃敏感变体。
- **去重恢复与 `refetch()`：** 通过 `pageshow` / visible / focus 返回时，无论 `staleTime` 为何，都会针对每个缓存、策略、访问与键触发一次共享的新鲜读取。调用 `refetch()` 会在所有共享观察者间同步撤回当前私密结果，并在重新获取前中止任何先前的读取（刷新失败会将 `data` 清除为 `undefined`）。在最后一个观察者卸载时，已完成的结果会立即过期，而正在进行的读取会保留一个微任务以供 React StrictMode 重新连接。

## `useMutation` —— 用于写入操作 {#usemutation--for-writes}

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
| ----- | ------- |
| `mutate(variables)` | 即发即弃（fire-and-forget）的变更调用 |
| `mutateAsync(variables)` | 返回包含结果的 `Promise` |
| `isLoading` | 当前正在运行（**不是** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 状态标志 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 结果、错误、上次传入的变量 |
| `context` | `onMutate` 返回的值 |
| `reset()` | 将状态重置回空闲（idle） |

选项包括：`mutationFn`（仅限独立调用）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay` 以及 `invalidateQueries: QueryKey[]`（成功时使其失效）。

### 乐观更新 {#optimistic-updates}

通过 `client.getQueryCache()` 访问缓存以执行直接读写（`get` / `set`），同时客户端本身暴露了 `*Queries` 辅助方法（`cancelQueries`、`invalidateQueries`）：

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

## `useSubscription` — 实时数据 {#usesubscription--live-data}

`useSubscription` 是一个**独立的、基于事件的** Hook（它不是服务代理上的方法）。它在首次连接和重连时使用原生 Netron 传输任务（`CORE_TASK_SUBSCRIBE`、`CORE_TASK_UNSUBSCRIBE`、传入的 `CORE_TASK_EMIT`），在 `<NetronProvider>`（省略 `backend`）和 `<MultiBackendProvider>`（传入指定 WebSocket 后端名称的 `backend`）下均可工作，并将服务器 `emit` 的参数作为元组传递：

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

`SubscriptionResult`：`data`（最新项）、`history`（已接收的项，上限为 100 条）、`isConnected`、`isSubscribed`、`status`（`SubscriptionStatus`：`'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`）、`generation`（每次连接的单调递增计数器）、`gap`（漏掉的事件计数器）、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。选项包括：`event`（必填）、`backend`（在 `MultiBackendProvider` 下必填，在 `NetronProvider` 下禁止使用）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onGap(reason: SubscriptionGap)`、`onError`、`onConnect`、`onDisconnect`。

`isSubscribed` 和 `onConnect` **仅在收到服务器的 `accepted` 回复后**触发（`null`/`undefined` 或 `{ success: true }`）：远程拒绝回复会将 `status` 设为 `'refused'`，而传输/超时错误或无效负载则会设为 `'unconfirmed'`。调用 `resubscribe()` 会按需重试被拒绝或未确认的订阅，取消订阅则会取消已缓冲的 Hook 更新。在暂停回退 HTTP 轮询之前，请先针对当前后端、事件、访问作用域、`generation` 和 `gap` 完成一次权威读取。

## `useInfiniteQuery` — 分页 {#useinfinitequery--pagination}

独立 Hook。传入 `queryKey`、接收带类型的 `pageParam` 的 `queryFn`、`getNextPageParam` 以及 `initialPageParam`：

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

`InfiniteQueryResult`：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`lastReadRevision`、`isReadConfirmed`、`refetch()`。选项还支持 `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError`，以及 `suspense`、`useErrorBoundary` 和 `keepPreviousData`（语义与 `useQuery` 相同）。

> 无限查询相关类型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）均从包根目录导出。

## `useQueries` — 并行读取 {#usequeries--parallel-reads}

独立 Hook。每一项都是一个**完整的查询配置**（`queryKey` + `queryFn`，以及任意单条查询选项）——而不是 `{ service, method, args }` 形式。可选的 `combine` 可将结果归约为自定义值：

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

每一项都是一个 `QueryObserverResult<T>`（结构与 `QueryResult` 相同，包含 `isPreviousData`、`lastReadRevision` 和 `isReadConfirmed`，并支持不带 `queryFn` 的被动配置项 `{ queryKey, enabled: false }`）；所有查询会并行发起。`suspense`、`useErrorBoundary` 和 `keepPreviousData` 均**按单个查询**独立生效。

## Suspense 与错误边界 {#suspense--error-boundaries}

这里**没有** `useSuspenseQuery` Hook。Suspense 是现有 Hook 上的一个**选项**——设置 `suspense: true` 会使 Hook 抛出正在进行的请求，从而让最近的 `<Suspense>` 边界在数据就绪前显示其降级内容：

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

`useErrorBoundary` 会将查询错误重新抛出给最近的 React 错误边界，而不是通过 `error` 返回。它接受布尔值或用于选择性上报的谓词函数 `(error) => boolean`：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense` 和 `useErrorBoundary` 均在 `useQuery`、`useInfiniteQuery` 中受支持，也可在 `useQueries` 中按单个查询配置。（启用 `suspense` 时，查询错误会自动上报至错误边界。）

## `useService` — 类型化代理 {#useservice--typed-proxy}

推荐的入口。返回一个代理对象，其中每个方法都暴露 `.call`、`.useQuery` 和 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

类型直接来自导入的接口——无需同步 Schema、无需代码生成、也不会出现结构漂移。（`useInfiniteQuery`、`useQueries` 和 `useSubscription` 是独立 Hook——请参阅各自章节。）

### 自定义服务 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是对 `useService` 绑定服务名后的柯里化封装——当多个组件访问同一个服务时非常有用。

## 身份认证 {#authentication}

`@omnitron-dev/netron-react/auth` 提供了认证上下文与路由守卫。创建**一个**共享的 `AuthenticationClient`，并将其同时传给 `NetronReactClient({ auth: { client: auth } })` 和 `<AuthProvider client={auth} ...>`，这样发出的 RPC 调用就会携带会话令牌，且 `NetronReactClient` 会在登录、注销或切换账号时清除已缓存的查询（如果只传 `config={...}` 而不传共享的 `client`，会将 `AuthProvider` 与 `NetronReactClient` 隔离开来）：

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

导出的守卫组件：`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`。

## 多后端支持 {#multi-backend-support}

当应用需要与多个 Netron 服务器通信时——例如一个用于身份认证、一个用于媒体、一个用于分析——请使用 `createMultiBackendClient`（来自 **netron-browser**）+ `MultiBackendProvider`：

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

`MultiBackendClientOptions` 还支持 `defaultBackend` 和 `shared` 配置块（应用于所有后端的超时 / 请求头 / 认证）；`routing` 支持 `patterns` 和显式的 `services` 映射。

### 后端感知 Hook {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ------- |
| `useBackend(name)` | 按名称获取带类型的后端客户端 |
| `useBackendConnectionState(name)` | 获取单个后端的连接状态 |
| `useBackendService(backend, service)` | 从指定后端获取带类型的服务 |
| `useBackendQuery(backend, query)` | 针对指定后端发起查询 |
| `useBackendMutation(backend, mutation)` | 针对指定后端发起变更 |
| `useAllBackendsConnected()` | 当且仅当所有后端均已连接时返回 true |
| `useAnyBackendConnected()` | 当且仅当至少有一个后端已连接时返回 true |

### 后端感知组件 {#backend-aware-components}

有关单个具名后端、一组必需后端以及故障转移对的完整示例，请参阅[连接感知渲染](./multi-backend.md#connection-aware-rendering)。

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

**客户端**提供了全局粒度的缓存操作；`QueryCache`（通过 `client.getQueryCache()` 获取）则提供了按键粒度的读写能力。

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
| `invalidateQueries(filters?)` | 将匹配的查询标记为过期；已订阅的组件会重新请求 |
| `removeQueries(filters?)` | 从缓存中移除匹配的查询 |
| `cancelQueries(filters?)` | 中止正在进行中的匹配查询 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 无需渲染即可预热缓存（会与进行中的请求去重；当读取队列已满时跳过） |
| `resetQueryScope()` / `getQueryScopeRevision()` | 清空查询和变更缓存并递增作用域修订号，使 `<NetronProvider>` 在不断开重连的情况下重新挂载观察者 |
| `clear()` | 清空所有缓存 |
| `getQueryCache()` / `getMutationCache()` | 获取底层缓存（`getQueryCache().getReadStats()` 返回聚合的读取准入计数器） |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | 直接读取或以函数式方式更新缓存数据（触发 `'queryUpdated'`） |
| `getQueryState(queryKey)` | 读取查询的完整状态 |
| `dehydrate()` / `hydrate(state)` | SSR 支持（见下文） |

`QueryCache` 方法（用于在 `onMutate` 中直接读写）：

| 方法 | 作用 |
| ------ | ------ |
| `get(queryKey)` | 不建立订阅直接读取缓存数据 |
| `set(queryKey, data, staleTime?)` | 写入缓存 |
| `invalidate(queryKey)` | 将单个键标记为过期 |
| `remove(queryKey)` | 移除单个键 |
| `findAll(filters?)` | 列出匹配的查询 |
| `cancelAll(filters?)` | 中止正在进行中的匹配查询 |
| `subscribe(queryKey, observer, cacheTime?)` | 底层变更订阅 |

过滤器是一个 `QueryFilters` 对象——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`——**而非**裸键数组。默认采用部分键匹配：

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

在客户端配置中设置 `ssr: { enabled: true, dehydrateTimeout? }` 以启用 SSR 模式。`useHydration()` 会暴露水合标志，供组件在首次渲染时避免水合不匹配。`<NetronProvider>` 还会保护 `dehydratedState` 的水合过程，防止在初次渲染与 effect 执行之间发生查询作用域变更时，在认证或作用域重置之后错误地应用过时的 SSR 数据。

## 状态管理 {#state-management}

`netron-react` **不**附带通用状态管理库。（早先未导出的 `state/` 原子模块已被移除——不存在 `@omnitron-dev/netron-react/state` 子路径。）对于局部 UI 状态，请使用 React 自带的原生能力；对于应用级 Store，建议优先使用来自 `@omnitron-dev/prism/state` 的 Prism `createPrismStore` / `createPersistedStore`（支持版本感知的持久化）。服务端状态应存放在查询缓存中，而不是单独的 Store 里。

## 开发者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **已搭建骨架，暂未渲染界面。** `NetronDevtools` 目前是一个占位组件，仅渲染 `null`（完整面板实现尚待完成）。`/devtools` 子路径还导出了日志辅助工具（`setLogger`、`getLogger`、`setLogLevel`、`log`）以及 `DevToolsConfig` 类型。目前请勿依赖可视化的开发者工具面板。

## 测试 {#testing}

`@omnitron-dev/netron-react/test` 提供了一个内存测试 Provider 和 Mock 辅助工具（无需真实 WebSocket / fetch）：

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

`TestNetronProvider` 接收 `testConfig`（据此自动构建客户端）或你通过 `createTestClient` 自行构建的 `client`——它没有 `services` 属性。Mock 按 `service.method` 对进行匹配，并以**静态** `response` 或抛出的 `error` 进行响应；`delay` 针对单个 Mock 配置，`defaultDelay` 为默认回退延迟。此处不支持按调用动态执行的回调函数形式，因此如果 Mock 的返回值必须依赖传入参数，应放在自行构建的客户端中而非此处。

`createMockService<T>(implementations)` 是一个独立工具，接收**一个**参数——方法实现对象（可以是动态逻辑）。它返回一个普通桩对象，用于注入到需要服务实例的位置；它不会向 Provider 注册任何内容。

对于 Hook 测试，`createWrapper(client?, testConfig?)` 会返回一个围绕同一 Provider 的 `renderHook` 包装器。

同时还导出了：`createTestClient`、查询辅助函数 `waitForQuery` / `createQueryKey`、断言辅助函数 `expectLoading` / `expectSuccess` / `expectError`，以及定时器工具 `advanceTimersAndFlush` / `nextTick`。

## 子路径 {#subpaths}

该包精确暴露了以下入口点：

| 子路径 | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 根入口 — 客户端、Provider、所有 Hook（`useSensitiveQuery`、`SensitiveQueryOptions`）、`QueryRead`、`QueryObserverOptions`、`SubscriptionStatus`、`SubscriptionGap`、`SubscriptionObserver`、`SubscriptionReading`、缓存类（`QueryCapacityError`、`QueryLimits`）、多后端、上下文 Hook |
| `@omnitron-dev/netron-react/hooks` | 独立的 Hook（`useQuery`、`useSensitiveQuery`、`useMutation` 等） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、键工具函数 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守卫组件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（占位符）与日志辅助工具 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、测试工具 |

`NetronReactClient`、`MultiBackendProvider`、多后端 Hook 以及 `useService` 均位于**根**入口中——不存在 `/core`、`/service`、`/multi-backend` 或 `/state` 子路径。

## 最佳实践 {#best-practices}

- **优先使用 `useService` 而非原始的 `useQuery`。** 类型会自动从接口推导；重构更加安全。
- **每个后端对应一个客户端。** 请将其视为长生命周期单例——在渲染期间重新创建会破坏缓存并断开连接。
- **使用最宽泛的合理过滤器进行失效处理。** 影响多个视图的变更操作应在最宽泛的共享前缀处调用 `invalidateQueries({ queryKey })`。
- **使用 `select` 提取数据切片。** 当仅有部分 `data` 发生变化时，可减少不必要的重渲染。
- 在分页或筛选时使用 **`keepPreviousData`**，避免界面在切换键时闪烁为空白。
- 使用**乐观更新**实现快速反馈；在 `onError` 中回滚；在 `onSettled` 中使缓存失效。
- 对条件查询使用 **`enabled: false`**——这优于在组件中提前返回（可保留缓存与 Hook 调用顺序）。

## 反模式 {#anti-patterns}

- **在循环或条件语句中调用 `useQuery`。** 这违反了 React Hook 规则——对于动态集合请使用 `useQueries`。
- **将查询结果保存在组件状态中。** 这会破坏缓存共享；请直接从缓存读取。
- **尝试寻找 `useSuspenseQuery` Hook。** 该 Hook 并不存在——请向 `useQuery` 传入 `suspense: true`。
- **向 `invalidateQueries` 传入裸键数组。** 它接收的是 `QueryFilters` 对象：`{ queryKey: [...] }`。
- **在 Provider 重试之上叠加自定义重试。** 双重重试会放大失败时的负载。
- **为每个路由挂载 `<MultiBackendProvider>`。** 它是应用级状态——请在根部挂载一次即可。
- 在服务端主动发送事件时**使用轮询而非 `useSubscription`**。订阅开销更低且响应更及时。

## 另请参阅 {#see-also}

- [netron-browser](./browser.md) — 底层传输层
- [缓存](./caching.md) — 缓存内部机制与失效处理
- [SSR](./ssr.md) — 服务端渲染与水合
- [测试](./testing.md) — 测试 Provider 与模拟工具
- [多后端](./multi-backend.md) — 多服务器路由
- [Prism](../prism/index.md) — 与这些 Hook 配套使用的 UI 组件
- [前端概览](../overview.md) — 三包架构全景
