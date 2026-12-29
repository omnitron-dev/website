---
sidebar_position: 4
id: "zh-tw/frontend/netron/react"
slug: "/zh-tw/docs/frontend/netron/react"
title: "netron-react 套件"
description: "適用於 Netron RPC 的生產級 React 繫結——提供型別安全 Hooks、多後端支援與驗證系統。"
locale: "zh-tw"
canonicalId: "frontend/netron/react"
canonicalSha256: "3cd6cc73797288ad"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` 是建置於 [netron-browser](./browser.md) 之上的**選用 React 層**，提供 React 18+ / 19 繫結：涵蓋查詢（query）、變更（mutation）、訂閱（subscription）與無限查詢（infinite query）的型別安全 Hooks；查詢與變更快取；多後端支援；具路由守衛的驗證系統；以及開發者工具（devtools）鷹架。

> **僅在前端使用 React 時安裝。** 若使用 Vue / Svelte / Solid / Angular / Lit / 原生 JS，請直接使用 [`netron-browser`](./browser.md)，並將呼叫包裝在該框架的響應式原語（reactivity primitives）中。
>
> **請勿與伺服器端 Netron 混淆**：位於 `@omnitron-dev/titan/netron` 的套件屬於 Titan 框架的一部分；本套件則是透過 `netron-browser` 來消費伺服器端服務。

在 React Server Component 應用程式中，請於渲染 Provider 的用戶端元件內建立 Netron 用戶端。套件發布的根目錄、Hooks、驗證與 React 測試進入點皆保留了 client 指令。伺服器端程式碼可直接匯入 `@omnitron-dev/netron-react/cache`，而 CommonJS 消費者則會解析出與 ESM 消費者相同的 `@omnitron-dev/netron-protocol` 匯出項目（`TitanError`、`ErrorCode`、`isRetryableError`）。

已針對 `packages/netron-react/src/` 進行驗證（三個查詢 Hooks 之間的資料層保持一致；無外部資料擷取相依套件）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 為對等相依套件（peer dependency）——請同時安裝兩者。

## Provider {#provider}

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

`new NetronReactClient(config)` 與 `createNetronClient(config)` 工廠函式會回傳相同的 React 用戶端。若端點具備 Netron WebSocket 監聽器，請使用 `'websocket'`。僅限 React 使用的 `'auto'` 預設值會在伺服器端初始化 HTTP；在瀏覽器中，則必須先完成 WebSocket 交握（handshake）才會初始化 HTTP。請參閱[傳輸方式選擇](./transports.md#react-transport-selection)。

> 設定欄位名稱必須精確一致：快取保留時間為 `cacheTime`（而非 `gcTime`），且 `retry` 接受純數字**或** `RetryConfig` 物件（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）——並無 `maxAttempts`。`defaults` 為扁平物件，而非 `{ queryOptions: … }`。

## Hooks 一覽 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ---- |
| `useQuery` | 獨立或代理（proxy） | 從服務方法進行快取資料擷取 |
| `useSensitiveQuery` | 獨立 | 造訪範圍的私密讀取，於 `pagehide`/hidden/blur 時撤銷、排除 SSR/dehydration，並對還原進行去重複 |
| `useMutation` | 獨立或代理 | 帶有快取失效（invalidation）與樂觀更新的變更呼叫 |
| `useInfiniteQuery` | 獨立 | 分頁 / 游標式查詢 |
| `useQueries` | 獨立 | 平行查詢——同時執行多個查詢，支援選用的 `combine` |
| `useSubscription` | 獨立 | 與 React 狀態同步的即時事件訂閱 |
| `useService` | — | 具各方法 `.call` / `.useQuery` / `.useMutation` 的型別化服務代理 |
| `createServiceHook` | — | 以服務名稱進行柯里化（curried）的 `useService` |

以及 Context Hooks：

| Hook | 用途 |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | 從 Context 存取原始用戶端 |
| `useNetronConnection` | 響應式連線狀態 |
| `useDefaults` | 讀取 Provider 層級的預設值 |
| `useHydration` | SSR hydration 狀態 |

> **代理（Proxy）vs. 獨立（Standalone）。** `useService` 代理會為每個方法公開 `.call`、`.useQuery` 與 `.useMutation`。`useInfiniteQuery`、`useQueries` 與 `useSubscription` 則屬於**獨立 Hooks**——它們並非代理上的方法。請直接呼叫它們，並自行建構 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` — 核心查詢 Hook {#usequery--the-workhorse}

透過型別化代理（建議方式——傳入位置參數陣列，選項中省略 `queryKey`/`queryFn`，因為代理會自動提供）：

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

獨立形式——自行提供 `queryKey` + `queryFn`：

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

回傳內容（`QueryResult<T>`）：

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

### 查詢選項 {#query-options}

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

`RetryConfig`（當 `retry` 為物件時）：

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

重試預設為 3 次，且硬性上限為 `MAX_RETRIES = 10`。遇到不可重試的錯誤（`retryable === false`，包含 `QueryCapacityError`）、中止／取消錯誤、驗證失敗，或不可重試的 HTTP 狀態碼（`ErrorCode.TOO_EARLY` 與可重試代碼除外）時，重試會立即停止。當伺服器回傳重試時間窗（`retryAfterMs` 或 `details.retryAfter`）時，`fetchWithRetry` 會使用來自 `@omnitron-dev/netron-protocol` 的 `retryDelayFloorMs(err)`，取退避延遲與伺服器時間窗兩者中的較大值，並在所需等待時間超過 `maxDelay` 或計時器上限（`2_147_483_647` 毫秒）時立即拒絕。間隔輪詢（interval polling）會在已掛載的觀察者之間為每個 `(cache, delay, queryKey)` 共用一個 `setInterval`，在 `fetchStatus === 'fetching'`（包含排隊中的讀取與重試退避等待）期間略過觸發，並在分頁隱藏時暫停，除非設定了 `refetchIntervalInBackground: true`。

### 快取鍵 {#cache-key}

在代理形式中，快取鍵為 `[service, method, ...args]`。兩個呼叫相同查詢的元件會共用資料；一次快取失效會同時重新整理兩者。在獨立形式中，則由您直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

當 `queryKey` 變更時（分頁、篩選、切換選擇），保留顯示上一個鍵的資料直到新資料載入完成，而非直接空白進入載入狀態。沿用舊資料的渲染會以 `isPreviousData: true` 標記：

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

一旦新鍵解析完成，`isPreviousData` 會恢復為 `false`。支援於 `useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的單一查詢。跨帳號或權限邊界時請停用 `keepPreviousData`，以免在載入未授權檢視期間顯示前一位主體的快照（請參閱[快取 — 帳號與權限邊界](./caching.md#account-and-permission-boundaries)）。

## `useSensitiveQuery` — 造訪範圍的私密讀取 {#usesensitivequery}

當顯示憑證、復原碼、錢包餘額或其他不應在隱藏分頁、導覽或存取權限變更後仍留存於記憶體中的敏感記錄時，請使用 `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（由 `@omnitron-dev/netron-react` 與 `@omnitron-dev/netron-react/hooks` 匯出，並由 `@omnitron-dev/prism/netron` 重新匯出為 `useNetronSensitiveQuery`）：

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

`SensitiveQueryOptions` 接受 `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`，外加 `isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（預設為 `false`）與 `visitKey?: string | number`。系統刻意省略了自動重試（`retry: false`）、輪詢、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus` 與 `refetchOnReconnect`：

- **SSR 與可見性屏障：** 在 SSR 期間、停用時或處於隱藏／失焦狀態時會回傳閒置狀態（自動從 `QueryCache.dehydrate()` 中排除）。當發生 `pagehide`、隱藏狀態的 `visibilitychange` 或 `blur`（當 `clearOnWindowBlur: true` 時，包含透過 `document.hasFocus()` 強制檢查錯過的失焦事件）時，它會透過 `flushSync` 同步撤銷結果、刪除其私密快取項目並中止待處理的讀取。`pagehide` 屏障會在觀察者卸載與新造訪期間持續生效，直到收到 `pageshow` 為止。
- **造訪與快取隔離：** 將項目儲存於以原則、世代（generation）與 `visitKey` 為鍵的私密快取命名空間中，與具有相同公開 `queryKey` 的一般 `useQuery` 項目隔離，且在掛載時絕不會從即將離開的讀取器預填資料。公開的 `remove`、`invalidate`、`cancelAll` 以及 401/403 撤銷仍會觸及所有符合該公開 `queryKey` 的作用中敏感變體。
- **去重複還原與 `refetch()`：** 透過 `pageshow` / visible / focus 返回時，不論 `staleTime` 為何，每個快取、原則、造訪與鍵皆僅會觸發一次共用的重新讀取。呼叫 `refetch()` 會在共用的觀察者之間同步撤銷目前的私密結果，並在重新擷取前中止任何先前的讀取（若重新整理失敗，會將 `data` 清除為 `undefined`）。在最後一個觀察者卸載時，已完成的結果會立即過期，而進行中的讀取則會保留一個微任務（microtask）供 React StrictMode 重新連線。

## `useMutation` — 寫入操作 {#usemutation--for-writes}

透過代理呼叫（`mutationFn` 會自動提供；`mutate` 的引數即為該方法的引數）：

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

`MutationResult` 欄位：

| 欄位 | 用途 |
| ---- | ---- |
| `mutate(variables)` | 射後不理（Fire-and-forget）的變更呼叫 |
| `mutateAsync(variables)` | 回傳包含結果的 `Promise` |
| `isLoading` | 目前正在執行（**並非** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 狀態旗標 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、錯誤、最後一次的變數 |
| `context` | 從 `onMutate` 回傳的值 |
| `reset()` | 將狀態清除回閒置（idle） |

選項包含：`mutationFn`（僅限獨立形式）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`，以及 `invalidateQueries: QueryKey[]`（於成功時使其失效）。

### 樂觀更新 {#optimistic-updates}

可透過 `client.getQueryCache()` 存取快取以進行直接讀寫（`get` / `set`），而用戶端本身也公開了 `*Queries` 輔助方法（`cancelQueries`、`invalidateQueries`）：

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

## `useSubscription` — 即時資料 {#usesubscription--live-data}

`useSubscription` 是一個**獨立的、事件驅動**的 Hook（它不是服務代理上的方法），用於訂閱透過 WebSocket 傳送的具名伺服器事件：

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

`SubscriptionResult` 包含：`data`（最新項目）、`history`（已接收的項目，上限為 100 筆）、`isConnected`、`isSubscribed`、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。選項包含：`event`（必填）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onError`、`onConnect`、`onDisconnect`。在 WebSocket 重新連線後，React 訂閱管理器會重新註冊事件。請透過服務的游標或重新擷取快照來復原錯過的事件。

## `useInfiniteQuery` — 分頁查詢 {#useinfinitequery--pagination}

獨立 Hook。請提供 `queryKey`、接收型別化 `pageParam` 的 `queryFn`、`getNextPageParam` 以及 `initialPageParam`：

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

`InfiniteQueryResult` 包含：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`refetch()`。選項亦接受 `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError`，以及 `suspense`、`useErrorBoundary` 與 `keepPreviousData`（語意與 `useQuery` 相同）。

> 無限查詢型別（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）皆從套件根目錄匯出。

## `useQueries` — 平行讀取 {#usequeries--parallel-reads}

獨立 Hook。每個項目都是一個**完整的查詢設定**（`queryKey` + `queryFn`，加上任何單一查詢選項）——而非 `{ service, method, args }` 的格式。選用的 `combine` 可將結果歸約為自訂值：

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

搭配 `combine` 使用：

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

每個項目都是一個 `QueryObserverResult<T>`（與 `QueryResult` 結構相同，包含 `isPreviousData`）；所有查詢會平行觸發。`suspense`、`useErrorBoundary` 與 `keepPreviousData` 皆會**針對個別查詢**套用。

## Suspense 與錯誤邊界 {#suspense--error-boundaries}

套件中**沒有** `useSuspenseQuery` Hook。Suspense 是現有 Hooks 上的一個**選項**——設定 `suspense: true` 會讓 Hook 拋出進行中的擷取操作，使最近的 `<Suspense>` 邊界顯示其備援（fallback）畫面，直到資料解析完成：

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

`useErrorBoundary` 會將查詢錯誤重新拋出給最近的 React 錯誤邊界，而非在 `error` 中回傳。它接受布林值或斷言函式 `(error) => boolean` 以進行選擇性上報：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense` 與 `useErrorBoundary` 皆支援於 `useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的單一查詢。（當開啟 `suspense` 時，查詢錯誤會自動上報至錯誤邊界。）

## `useService` — 型別化代理 {#useservice--typed-proxy}

建議使用的進入點。會回傳一個代理（proxy），其中每個方法皆公開 `.call`、`.useQuery` 與 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型別會直接從匯入的介面流動——無需同步結構定義（schema）、無需程式碼產生（codegen），也不會發生結構偏移。（`useInfiniteQuery`、`useQueries` 與 `useSubscription` 為獨立函式——請參閱其各自章節。）

### 自訂服務 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是預先綁定服務名稱的柯里化（curried）版本 `useService`——當許多元件都會呼叫同一個服務時特別有用。

## 身分驗證 {#authentication}

`@omnitron-dev/netron-react/auth` 提供了身分驗證 context 與路由守衛（route guards）。使用 `config` 區塊與 `onLogin` 處理函式設定 provider，由該處理函式執行實際的登入動作（例如執行你的 Netron 身分驗證 core-task）並回傳 `AuthResult`：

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

`useAuth()` 會回傳 `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`。（`useUser`、`useIsAuthenticated` 與
`useAuthRequired` 為便利的選擇器。）`AuthProvider` 會監聽來自 `AuthenticationClient` 的 `cross-tab-sync` 事件，並直接從 `AuthContext.roles` / `permissions` 擷取 `user.roles` 與 `user.permissions`。

### 守衛元件 {#guards}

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

匯出的守衛元件：`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`。

## 多後端支援 {#multi-backend-support}

當應用程式需要與多個 Netron 伺服器通訊時——例如一個負責身分驗證、一個負責媒體、一個負責分析——請搭配使用 `createMultiBackendClient`（來自 **netron-browser**）與 `MultiBackendProvider`：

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

`MultiBackendClientOptions` 亦接受 `defaultBackend` 與 `shared` 區塊（套用至所有後端的逾時／標頭／身分驗證設定）；`routing` 支援 `patterns` 與明確的 `services` 對應表。

### 後端感知 Hook {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 依名稱取得具型別的後端用戶端 |
| `useBackendConnectionState(name)` | 個別後端的連線狀態 |
| `useBackendService(backend, service)` | 來自特定後端的具型別服務 |
| `useBackendQuery(backend, query)` | 針對特定後端的查詢 |
| `useBackendMutation(backend, mutation)` | 針對特定後端的變更 |
| `useAllBackendsConnected()` | 若且唯若所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 若且唯若至少有一個後端已連線時為 true |

### 後端感知元件 {#backend-aware-components}

請參閱[連線感知算繪](./multi-backend.md#connection-aware-rendering)，以取得包含單一具名後端、必要後端群組以及容錯移轉配對的完整運作範例。

## 連線感知算繪（單一後端） {#connection-aware-rendering-single-backend}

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

## 快取管理 {#cache-management}

**用戶端（client）**公開了大範圍的快取操作；而 `QueryCache`（透過 `client.getQueryCache()` 取得）則公開了針對單一鍵值的讀寫操作。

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

用戶端方法：

| 方法 | 效果 |
| ------ | ------ |
| `invalidateQueries(filters?)` | 將符合條件的查詢標記為過期；已訂閱的元件會重新擷取 |
| `removeQueries(filters?)` | 從快取中移除符合條件的查詢 |
| `cancelQueries(filters?)` | 中止進行中的符合條件查詢 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 在不進行算繪的情況下預熱快取（會與進行中的請求去重複；當讀取佇列已滿時會略過） |
| `resetQueryScope()` / `getQueryScopeRevision()` | 清除查詢與變更快取並遞增範圍修訂版號，使 `<NetronProvider>` 在不重新連線的情況下重新掛載觀察者 |
| `clear()` | 清除所有快取內容 |
| `getQueryCache()` / `getMutationCache()` | 取得底層快取（`getQueryCache().getReadStats()` 會回傳彙總的讀取准入計數器） |
| `getQueryState(queryKey)` | 讀取查詢的完整狀態 |
| `dehydrate()` / `hydrate(state)` | SSR（請見下方說明） |

`QueryCache` 方法（用於在 `onMutate` 中直接讀寫）：

| 方法 | 效果 |
| ------ | ------ |
| `get(queryKey)` | 在不訂閱的情況下讀取快取資料 |
| `set(queryKey, data, staleTime?)` | 寫入快取 |
| `invalidate(queryKey)` | 將單一鍵值標記為過期 |
| `remove(queryKey)` | 移除單一鍵值 |
| `findAll(filters?)` | 列出符合條件的查詢 |
| `cancelAll(filters?)` | 中止符合條件的進行中查詢 |
| `subscribe(queryKey, observer, cacheTime?)` | 低階變更訂閱 |

篩選條件是一個 `QueryFilters` 物件——`{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }`——而**不是**單純的鍵值陣列。預設行為為部分鍵值比對：

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## SSR 支援 {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

在用戶端設定中設定 `ssr: { enabled: true, dehydrateTimeout? }` 即可啟用 SSR 模式。`useHydration()` 會為必須避免首次算繪發生水合（hydration）不匹配的元件提供水合旗標。`<NetronProvider>` 亦會防範在初始算繪與 effect 執行之間發生的查詢範圍變更影響 `dehydratedState` 水合，確保在身分驗證或範圍重設之後不會套用過時的 SSR 資料。

## 狀態管理 {#state-management}

`netron-react` **並未**內建通用的狀態管理函式庫。（早期未匯出的 `state/` atom 模組已被移除——目前沒有 `@omnitron-dev/netron-react/state` 子路徑。）對於本機 UI 狀態，請使用 React 本身的原語；對於應用程式層級的 store，建議使用來自 `@omnitron-dev/prism/state` 的 Prism `createPrismStore` / `createPersistedStore`（具備版本感知的持久化機制）。伺服器狀態應該存放在查詢快取中，而不是獨立的 store 裡。

## 開發者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **已建立骨架，尚未算繪內容。** `NetronDevtools` 目前僅為會算繪 `null` 的佔位元件（完整面板實作尚待完成）。`/devtools` 子路徑亦匯出了日誌輔助函式（`setLogger`、`getLogger`、`setLogLevel`、`log`）與 `DevToolsConfig` 型別。目前請勿依賴視覺化的開發者工具面板。

## 測試 {#testing}

`@omnitron-dev/netron-react/test` 內建了記憶體內（in-memory）測試 provider 與模擬輔助工具（不需要真實的 WebSocket / fetch）：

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

`TestNetronProvider` 接受 `testConfig`（據此建構用戶端）或你自行使用 `createTestClient` 建構的 `client`——沒有 `services` prop。模擬項目會依據 `service.method` 配對進行比對，並以**靜態** `response` 或拋出的 `error` 回應；`delay` 為個別模擬項目的設定，`defaultDelay` 則為後備預設值。這裡不支援依每次呼叫執行的函式形式，因此若模擬回應必須取決於傳入引數，應放在手動建構的用戶端中，而非此處。

`createMockService<T>(implementations)` 是另一個獨立工具，接受**單一**引數——包含方法實作的物件（可為動態實作）。它會回傳一個單純的 stub 物件，用於注入預期為服務執行個體的位置；它不會向 provider 註冊任何內容。

針對 Hook 測試，`createWrapper(client?, testConfig?)` 會回傳一個包裝了相同 provider 的 `renderHook` wrapper。

另外也匯出了：`createTestClient`、查詢輔助函式 `waitForQuery` / `createQueryKey`、斷言輔助函式 `expectLoading` / `expectSuccess` / `expectError`，以及計時器公用函式 `advanceTimersAndFlush` / `nextTick`。

## 子路徑 {#subpaths}

此套件明確公開了以下進入點：

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 根目錄——用戶端、provider、所有 Hook（`useSensitiveQuery`、`SensitiveQueryOptions`）、快取類別（`QueryCapacityError`、`QueryLimits`）、多後端支援、context Hook |
| `@omnitron-dev/netron-react/hooks` | 獨立的 Hook（`useQuery`、`useSensitiveQuery`、`useMutation`、…） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、鍵值公用函式 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守衛元件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（佔位元件）+ 日誌輔助函式 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、測試公用函式 |

`NetronReactClient`、`MultiBackendProvider`、多後端 Hook 與 `useService` 全都位於**根**進入點——不存在 `/core`、`/service`、`/multi-backend` 或 `/state` 子路徑。

## 最佳實務 {#best-practices}

- **優先使用 `useService`，而非直接使用原始的 `useQuery`。** 型別會從介面自動流動，讓重構更安全。
- **每個後端對應一個用戶端。** 請將其視為長期存活的單例（singleton）——在算繪時重新建立會破壞快取與連線。
- **使用合理範圍內最廣泛的篩選條件進行失效處理。** 影響多個檢視的變更應該在最廣泛的共用前綴上呼叫 `invalidateQueries({ queryKey })`。
- **使用 `select` 擷取資料片段。** 當只有部分 `data` 變更時，可減少重新算繪次數。
- **在分頁／篩選時使用 `keepPreviousData`**，避免 UI 在切換鍵值之間閃現空白。
- **使用樂觀更新（Optimistic updates）**以提供即時回饋；在 `onError` 中復原，並在 `onSettled` 中使其失效。
- **使用 `enabled: false`** 處理條件式查詢——這比在元件中提早返回（early return）更好（可保留快取與 Hook 呼叫順序）。

## 反模式 {#anti-patterns}

- **在迴圈或條件判斷內呼叫 `useQuery`。** 這違反 React Hook 規則——動態集合請改用 `useQueries`。
- **將查詢結果儲存在元件狀態中。** 這會失去快取共用的效益；請改為直接從快取讀取。
- **試圖尋找 `useSuspenseQuery` Hook。** 該 Hook 並不存在——請將 `suspense: true` 傳遞給 `useQuery`。
- **直接將單純的鍵值陣列傳遞給 `invalidateQueries`。** 它接受的是 `QueryFilters` 物件：`{ queryKey: [...] }`。
- **在 provider 的重試機制之上再自訂重試邏輯。** 重複的重試會放大失敗時的負載。
- **在每個路由中各自掛載 `<MultiBackendProvider>`。** 它屬於應用程式層級的狀態——請在根目錄掛載一次即可。
- **在伺服器會主動發送事件的情況下，仍使用輪詢而非 `useSubscription`。** 訂閱機制成本更低且反應更即時。

## 延伸閱讀 {#see-also}

- [netron-browser](./browser.md) — 底層傳輸層
- [快取機制](./caching.md) — 快取內部運作與失效處理
- [SSR](./ssr.md) — 伺服器端算繪與水合（hydration）
- [測試](./testing.md) — 測試 provider 與模擬工具
- [多後端支援](./multi-backend.md) — 多伺服器路由
- [Prism](../prism/index.md) — 與這些 Hook 搭配使用的 UI 元件
- [前端概觀](../overview.md) — 三個套件的整體架構
