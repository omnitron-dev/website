---
sidebar_position: 4
id: "zh-tw/frontend/netron/react"
slug: "/zh-tw/docs/frontend/netron/react"
title: "netron-react React 套件"
description: "適用於 Netron RPC 的生產級 React 繫結套件 — 提供型別安全的 Hooks、多後端支援與身分驗證。"
locale: "zh-tw"
canonicalId: "frontend/netron/react"
canonicalSha256: "155383d1bb91806d"
---

# netron-react React 套件 {#netron-react}

`@omnitron-dev/netron-react` 是建立於 [netron-browser](./browser.md) 之上的**選用 React 層**，提供 React 18+ / 19 繫結：用於查詢、變更、訂閱與無限捲動查詢的型別安全 Hooks、查詢與變更快取、多後端支援、具備路由守衛的身分驗證系統，以及開發者工具基礎架構。

> **僅在前端使用 React 時才需要安裝。** 若使用 Vue / Svelte / Solid / Angular / Lit / 原生 JS — 請直接使用 [`netron-browser`](./browser.md)，並將呼叫包裝在您所用框架的響應式原語中。
>
> **請勿與 `@omnitron-dev/titan/netron` 的伺服器端 Netron 混淆** — 後者屬於 Titan 框架的一部分。本套件透過 `netron-browser` 來存取伺服器。

在 React Server Component 應用程式中，請在渲染 Provider 的用戶端元件內建立 Netron 用戶端。根進入點、Hooks、身分驗證與 React 測試進入點在發佈的套件中皆保留了用戶端指令。伺服器端程式碼可以直接匯入 `@omnitron-dev/netron-react/cache`，而 CommonJS 使用者則會解析到與 ESM 使用者相同的 `@omnitron-dev/netron-protocol` 匯出項目（`TitanError`、`ErrorCode`、`isRetryableError`）。

已針對 `packages/netron-react/src/` 進行驗證（資料層在所有三個查詢 Hook 間保持一致；無外部資料擷取相依套件）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 是 `netron-react` 的直接相依套件（當您直接匯入 `AuthenticationClient` 或傳輸輔助函式時，建議同時明確安裝兩者）。

## Provider 元件 {#provider}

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

`new NetronReactClient(config)` 與 `createNetronClient(config)` 工廠函式會回傳相同的 React 用戶端。對於具有 Netron WebSocket 接聽器的端點，請使用 `'websocket'`。僅限 React 使用的 `'auto'` 預設值會在伺服器上初始化 HTTP；在瀏覽器中則必須先完成 WebSocket 交握，才會初始化 HTTP。請參閱[傳輸方式選擇](./transports.md#react-transport-selection)。

> 設定欄位名稱必須精確無誤：欄位名稱是 `cacheTime`（而非 `gcTime`），且 `retry` 接受純數字**或** `RetryConfig` 物件（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）— 並沒有 `maxAttempts`。`defaults` 是扁平物件，而非 `{ queryOptions: … }`。

## Hooks 一覽 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ---- |
| `useQuery` | 獨立或 Proxy | 從服務方法擷取並快取資料 |
| `useSensitiveQuery` | 獨立 | 限單次造訪的私密讀取，會在 `pagehide`/hidden/blur 時撤回、排除於 SSR/dehydration 之外，並對還原請求進行去重複處理 |
| `useMutation` | 獨立或 Proxy | 具備快取失效與樂觀更新的變更呼叫 |
| `useInfiniteQuery` | 獨立 | 分頁 / 游標式查詢 |
| `useQueries` | 獨立 | 平行查詢 — 一次執行多個查詢，支援選用的 `combine` |
| `useSubscription` | 獨立 | 同步至 React 狀態的即時事件訂閱 |
| `useService` | — | 具有每個方法專屬 `.call` / `.useQuery` / `.useMutation` 的強型別服務 Proxy |
| `createServiceHook` | — | 已預先柯里化服務名稱的 `useService` |

外加 Context Hooks：

| Hook | 用途 |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | 從 Context 存取原始用戶端 |
| `useNetronConnection` | 響應式連線狀態 |
| `useDefaults` | 讀取 Provider 層級的預設值 |
| `useHydration` | SSR hydration 狀態 |

> **Proxy 與獨立形式比較。** `useService` Proxy 會在每個方法上公開 `.call`、`.useQuery` 與 `.useMutation`。`useInfiniteQuery`、`useQueries` 與 `useSubscription` 則是**獨立 Hooks** — 它們並非 Proxy 上的方法，請直接呼叫它們並自行建立 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` — 核心查詢 Hook {#usequery--the-workhorse}

透過強型別 Proxy（建議做法 — 傳入位置參數陣列，選項會省略 `queryKey`/`queryFn`，因為 Proxy 會自動提供）：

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

獨立形式 — 自行提供 `queryKey` + `queryFn`：

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

回傳結果（`QueryResult<T>`）：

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

### 觀察已確認的讀取（`QueryRead`） {#observing-an-accepted-read}

`useQuery`、`useQueries`、`useInfiniteQuery` 與 `useSensitiveQuery` 皆擴充自 `QueryRead`（`{ lastReadRevision, isReadConfirmed }`）：

- `lastReadRevision` 從 `0` 開始，並在所有觀察者之間於每次已確認的快取讀取後單調遞增一次（即使 payload 或時間戳記相同亦然）。
- `isReadConfirmed` 僅在顯示的值來自目前鍵值的已確認讀取時才為 `true`：在背景重新整理期間會維持為 `true` 直到第一次失敗，並在發生重試退避（`onBackoff`）、本機快取寫入（`set`/`update`）、`invalidate`、錯誤、選取錯誤、`initialData`/`placeholderData`/`keepPreviousData`、已 hydrate 的 SSR 快照，或將頁面附加到已失效的無限查詢時立即清除。
- **被動停用觀察者（`QueryObserverOptions`）：** `useQuery` 與 `useQueries` 允許**不帶** `queryFn` 傳入 `{ queryKey, enabled: false }`，以便在不分派 RPC 作業的情況下觀察共用鍵值（不帶 `queryFn` 呼叫 `refetch()` 會回傳目前提交的快照）。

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

重試次數預設為 3 次，且硬性上限為 `MAX_RETRIES = 10`。遇到不可重試的錯誤（`retryable === false`，包含 `QueryCapacityError`）、中止/取消錯誤、身分驗證失敗，或不可重試的 HTTP 狀態碼（`ErrorCode.TOO_EARLY` 與可重試代碼除外）時，重試會立即停止。當伺服器回傳重試視窗（`retryAfterMs` 或 `details.retryAfter`）時，`fetchWithRetry` 會使用來自 `@omnitron-dev/netron-protocol` 的 `retryDelayFloorMs(err)`，取退避延遲與伺服器視窗兩者之較大值，並在所需等待時間超過 `maxDelay` 或計時器上限（`2_147_483_647` ms）時立即拒絕。週期性輪詢會在已掛載的觀察者之間為每個 `(cache, delay, queryKey)` 共用一個 `setInterval`，在 `fetchStatus === 'fetching'` 期間（包含排隊中的讀取與重試退避等待）跳過該次觸發，且除非設定了 `refetchIntervalInBackground: true`，否則在隱藏的分頁中會暫停。

### 快取鍵值 {#cache-key}

在 Proxy 形式中，鍵值為 `[service, method, ...args]`。兩個元件呼叫相同的查詢時會共用資料；一次失效操作會同時重新整理兩者。在獨立形式中，則由您直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

當 `queryKey` 變更時（分頁、篩選、切換選取項目），在載入新鍵值的過程中繼續顯示上一個鍵值的資料，而非空白進入載入狀態。沿用顯示的渲染結果會標記為 `isPreviousData: true`：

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

一旦新鍵值解析完成，`isPreviousData` 就會恢復為 `false`，且 `previousDataRef` 會將 `{ key, data, dataUpdatedAt }` 綁定在一起，以便在發生鍵值錯誤、用戶端變更或快取移除時立即撤銷過時資料。此選項支援於 `useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢。跨越帳號或權限邊界時請停用 `keepPreviousData`，以免在載入未授權檢視時顯示前一位使用者的快照（請參閱[快取 — 帳號與權限邊界](./caching.md#account-and-permission-boundaries)）。

## `useSensitiveQuery` — 限單次造訪的私密讀取 {#usesensitivequery}

當需要顯示憑證、復原碼、錢包餘額或其他絕不可在隱藏分頁、頁面導覽或權限變更期間留存於記憶體中的敏感紀錄時，請使用 `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（由 `@omnitron-dev/netron-react` 與 `@omnitron-dev/netron-react/hooks` 匯出，並由 `@omnitron-dev/prism/netron` 重新匯出為 `useNetronSensitiveQuery`）：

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

`SensitiveQueryOptions` 接受 `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`，外加 `isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（預設為 `false`）以及 `visitKey?: string | number`。自動重試（`retry: false`）、輪詢、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus` 與 `refetchOnReconnect` 皆刻意予以省略：

- **SSR 與可見性屏障：** 在 SSR 期間、停用時或處於隱藏/失焦狀態時會保持閒置回傳（並自動排除於 `QueryCache.dehydrate()` 之外）。發生 `pagehide`、隱藏狀態的 `visibilitychange` 或 `blur`（當 `clearOnWindowBlur: true` 時，包含透過 `document.hasFocus()` 強制檢查遺漏的 blur 事件）時，會透過 `flushSync` 同步撤回、刪除其私密快取項目並中止待處理的讀取。`pagehide` 屏障會在觀察者卸載與新造訪之間持續生效，直到收到 `pageshow` 為止。
- **造訪與快取隔離：** 會將項目儲存在以原則、世代與 `visitKey` 為鍵值的私密快取命名空間中，與具有相同公開 `queryKey` 的一般 `useQuery` 項目完全隔離，且掛載時絕不會從正在離開的讀取端植入初始資料。公開的 `remove`、`invalidate`、`cancelAll` 與 401/403 撤銷仍會觸及符合該公開 `queryKey` 的每一個作用中敏感變體。
- **去重複還原與 `refetch()`：** 透過 `pageshow` / visible / focus 返回頁面時，無論 `staleTime` 為何，每個快取、原則、造訪與鍵值只會觸發一次共用的全新讀取。呼叫 `refetch()` 會在所有共用觀察者之間同步撤回目前的私密結果，並在重新擷取前中止先前的任何讀取（若重新整理失敗，會將 `data` 清除為 `undefined`）。當最後一個觀察者卸載時，已完成的結果會立即過期，而進行中的讀取則會保留一個微任務（microtask）以供 React StrictMode 重新連線。

## `useMutation` — 用於寫入操作 {#usemutation--for-writes}

透過 Proxy（`mutationFn` 會自動提供；`mutate` 的引數即為該方法的引數）：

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
| `mutate(variables)` | 即發即棄（fire-and-forget）的變更呼叫 |
| `mutateAsync(variables)` | 回傳包含結果的 `Promise` |
| `isLoading` | 目前正在執行中（**並非** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 狀態旗標 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、錯誤、最後一次的變數 |
| `context` | `onMutate` 回傳的值 |
| `reset()` | 將狀態重設回閒置（idle） |

選項：`mutationFn`（僅限獨立形式）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`，以及 `invalidateQueries: QueryKey[]`（成功時使其失效）。

### 樂觀更新 {#optimistic-updates}

可透過 `client.getQueryCache()` 存取快取進行直接讀寫（`get` / `set`），而用戶端本身也公開了 `*Queries` 輔助方法（`cancelQueries`、`invalidateQueries`）：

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

`useSubscription` 是一個**獨立、事件驅動**的 Hook（它並非服務代理上的方法）。它會在首次連線與重新連線時使用原生的 Netron 傳輸任務（`CORE_TASK_SUBSCRIBE`、`CORE_TASK_UNSUBSCRIBE` 與傳入的 `CORE_TASK_EMIT`），同時支援 `<NetronProvider>`（省略 `backend`）與 `<MultiBackendProvider>`（傳入指定 WebSocket 後端的 `backend`），並將伺服器的 `emit` 引數以元組（tuple）形式傳遞：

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

`SubscriptionResult` 包含：`data`（最新項目）、`history`（已接收的項目，上限為 100 筆）、`isConnected`、`isSubscribed`、`status`（`SubscriptionStatus`：`'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`）、`generation`（每個連線的單調遞增計數器）、`gap`（漏接事件計數器）、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。選項包含：`event`（必填）、`backend`（在 `MultiBackendProvider` 下為必填，在 `NetronProvider` 下禁止傳入）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onGap(reason: SubscriptionGap)`、`onError`、`onConnect`、`onDisconnect`。

`isSubscribed` 與 `onConnect` **只會在伺服器回覆 `accepted` 後觸發**（`null`/`undefined` 或 `{ success: true }`）：遠端傳回否定回覆會將狀態設為 `status: 'refused'`，而傳輸/逾時錯誤或無效的承載資料則會設為 `'unconfirmed'`。呼叫 `resubscribe()` 可依需求重試被拒絕或未確認的訂閱，而取消訂閱則會取消已緩衝的 Hook 更新。在暫停備援 HTTP 輪詢之前，請先針對目前的後端、事件、存取範圍、`generation` 與 `gap` 完成一次權威讀取（authoritative read）。

## `useInfiniteQuery` — 分頁 {#useinfinitequery--pagination}

獨立 Hook。提供 `queryKey`、接收具型別 `pageParam` 的 `queryFn`、`getNextPageParam` 以及 `initialPageParam`：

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

`InfiniteQueryResult` 包含：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`lastReadRevision`、`isReadConfirmed`、`refetch()`。選項也接受 `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError`，以及 `suspense`、`useErrorBoundary` 與 `keepPreviousData`（語意與 `useQuery` 相同）。

> 無限查詢型別（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）皆從套件根目錄匯出。

## `useQueries` — 平行讀取 {#usequeries--parallel-reads}

獨立 Hook。每個項目都是一個**完整的查詢組態**（`queryKey` + `queryFn`，加上任何個別查詢選項）——而非 `{ service, method, args }` 的形式。選用的 `combine` 可將結果歸約（reduce）為自訂值：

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

每個項目皆為 `QueryObserverResult<T>`（與 `QueryResult` 結構相同，包含 `isPreviousData`、`lastReadRevision` 與 `isReadConfirmed`，且接受不含 `queryFn` 的被動 `{ queryKey, enabled: false }` 項目）；所有查詢都會平行發出。`suspense`、`useErrorBoundary` 與 `keepPreviousData` 會**依個別查詢**套用。

## Suspense 與錯誤邊界 {#suspense--error-boundaries}

這裡**沒有** `useSuspenseQuery` Hook。Suspense 是現有 Hook 上的一個**選項**——設定 `suspense: true` 會讓 Hook 擲出正在進行中的擷取，使最近的 `<Suspense>` 邊界顯示其備援內容，直到資料解析完成為止：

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

`useErrorBoundary` 會將查詢錯誤重新擲出至最近的 React 錯誤邊界，而非在 `error` 中傳回。它接受布林值或述詞函式 `(error) => boolean`，以便進行選擇性向上呈報：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢皆支援 `suspense` 與 `useErrorBoundary`。（當啟用 `suspense` 時，查詢錯誤會自動呈報至錯誤邊界。）

## `useService` — 具型別代理 {#useservice--typed-proxy}

建議使用的進入點。會傳回一個代理物件，其中每個方法都公開了 `.call`、`.useQuery` 與 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型別直接來自匯入的介面——無須同步結構描述、無須程式碼生成，也不會有結構偏移。（`useInfiniteQuery`、`useQueries` 與 `useSubscription` 為獨立 Hook——請參閱其各自章節。）

### 自訂服務 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是以服務名稱進行柯里化（curried）的 `useService`——當許多元件需要存取同一個服務時非常實用。

## 驗證 {#authentication}

`@omnitron-dev/netron-react/auth` 提供驗證內容（auth context）與路由守衛。請建立**單一個**共用的 `AuthenticationClient`，並同時傳給 `NetronReactClient({ auth: { client: auth } })` 與 `<AuthProvider client={auth} ...>`，使外發的 RPC 呼叫能攜帶工作階段權杖（session token），且 `NetronReactClient` 能在登入、登出或切換帳號時清除快取的查詢（若在未共用 `client` 的情況下傳入 `config={...}`，將會使 `AuthProvider` 與 `NetronReactClient` 彼此隔離）：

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

`useAuth()` 會傳回 `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。（`useUser`、`useIsAuthenticated` 與 `useAuthRequired` 為便利的選擇器。）`AuthProvider` 會監聽來自 `AuthenticationClient` 的 `cross-tab-sync` 事件，並直接從 `AuthContext.roles` / `permissions` 擷取 `user.roles` 與 `user.permissions`。

### 守衛 {#guards}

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

當應用程式需要與多個 Netron 伺服器通訊時——例如一個處理身分驗證、一個處理媒體、另一個處理分析——請使用 `createMultiBackendClient`（來自 **netron-browser**）搭配 `MultiBackendProvider`：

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

`MultiBackendClientOptions` 也接受 `defaultBackend` 與 `shared` 區塊（套用至所有後端的逾時 / 標頭 / 驗證設定）；`routing` 則支援 `patterns` 與明確的 `services` 對應表。

### 後端感知 Hooks {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ------- |
| `useBackend(name)` | 依名稱取得具型別的後端用戶端 |
| `useBackendConnectionState(name)` | 各後端的連線狀態 |
| `useBackendService(backend, service)` | 來自特定後端的具型別服務 |
| `useBackendQuery(backend, query)` | 針對特定後端的查詢 |
| `useBackendMutation(backend, mutation)` | 針對特定後端的變更 |
| `useAllBackendsConnected()` | 當且僅當所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 當且僅當至少有一個後端已連線時為 true |

### 後端感知元件 {#backend-aware-components}

請參閱[連線感知轉譯](./multi-backend.md#connection-aware-rendering)，了解單一具名後端、一組必要後端與容錯移轉配對的完整範例。

## 連線感知轉譯（單一後端） {#connection-aware-rendering-single-backend}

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

**用戶端（client）**提供大範圍的快取操作；`QueryCache`（透過 `client.getQueryCache()` 取得）則提供針對單一鍵值的讀寫操作。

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
| `invalidateQueries(filters?)` | 將相符的查詢標記為過時；已訂閱的元件會重新擷取 |
| `removeQueries(filters?)` | 從快取中移除相符的查詢 |
| `cancelQueries(filters?)` | 中止進行中且相符的查詢 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 在不轉譯的情況下預先載入快取（會與進行中的請求去重複；當讀取佇列已滿時跳過） |
| `resetQueryScope()` / `getQueryScopeRevision()` | 清除查詢與變更快取並遞增範圍修訂版號，使 `<NetronProvider>` 無須重新連線即可重新掛載觀察者 |
| `clear()` | 清除所有內容 |
| `getQueryCache()` / `getMutationCache()` | 底層快取（`getQueryCache().getReadStats()` 會傳回彙總的讀取准入計數器） |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | 直接讀取或以函式更新快取資料（會發出 `'queryUpdated'`） |
| `getQueryState(queryKey)` | 讀取查詢的完整狀態 |
| `dehydrate()` / `hydrate(state)` | SSR（見下文） |

`QueryCache` 方法（用於在 `onMutate` 中直接讀寫）：

| 方法 | 效果 |
| ------ | ------ |
| `get(queryKey)` | 在不訂閱的情況下讀取快取資料 |
| `set(queryKey, data, staleTime?)` | 寫入快取 |
| `invalidate(queryKey)` | 將單一鍵標記為過時 |
| `remove(queryKey)` | 移除單一鍵 |
| `findAll(filters?)` | 列出相符的查詢 |
| `cancelAll(filters?)` | 中止進行中且相符的查詢 |
| `subscribe(queryKey, observer, cacheTime?)` | 低階變更訂閱 |

篩選條件為 `QueryFilters` 物件——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`——**而非**單純的鍵值陣列。預設採用部分鍵值比對：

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

在用戶端組態中設定 `ssr: { enabled: true, dehydrateTimeout? }` 即可啟用 SSR 模式。`useHydration()` 會公開水合（hydration）旗標，讓元件在初次轉譯時避免水合不匹配（hydration mismatch）。`<NetronProvider>` 也會在初次轉譯與 effect 執行之間保護 `dehydratedState` 的水合過程，防止查詢範圍發生變更，確保在驗證或範圍重設後不會套用過時的 SSR 資料。

## 狀態管理 {#state-management}

`netron-react` **並未**隨附通用的狀態管理程式庫。（早期未匯出的 `state/` atom 模組已被移除——目前沒有 `@omnitron-dev/netron-react/state` 子路徑。）針對本機 UI 狀態，請使用 React 原生的基本工具；針對應用程式層級的 store，請優先使用 `@omnitron-dev/prism/state` 中 Prism 的 `createPrismStore` / `createPersistedStore`（具備版本感知的持久化機制）。伺服器狀態應留在查詢快取中，而非獨立的 store。

## 開發者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **已建立骨架，尚未轉譯內容。** `NetronDevtools` 目前僅為預留位置，只會轉譯 `null`（完整面板實作尚待完成）。`/devtools` 子路徑也匯出了日誌記錄輔助函式（`setLogger`、`getLogger`、`setLogLevel`、`log`）與 `DevToolsConfig` 型別。目前請勿依賴視覺化開發者工具面板。

## 測試 {#testing}

`@omnitron-dev/netron-react/test` 隨附記憶體內測試提供者（provider）與模擬（mock）輔助函式（無須真實的 WebSocket / fetch）：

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

`TestNetronProvider` 接受 `testConfig`（會據此建立用戶端）或您自行透過 `createTestClient` 建立的 `client`——它沒有 `services` prop。模擬項目會根據 `service.method` 配對進行比對，並以**靜態**的 `response` 或擲出的 `error` 回應；`delay` 為個別模擬項目設定，`defaultDelay` 則為預設值。此處不支援依呼叫傳入函式的形式，因此若模擬的回應必須相依於引數，應改為在手動建立的用戶端中實作。

`createMockService<T>(implementations)` 是一個獨立工具，只接受**一個**引數——包含各方法實作的物件，且實作內容可以是動態的。它會傳回一個純粹的 stub 物件，用於注入預期接收服務執行個體的位置；它不會向提供者註冊任何項目。

針對 Hook 測試，`createWrapper(client?, testConfig?)` 會傳回一個包裝相同提供者的 `renderHook` 包裝器（wrapper）。

同時匯出的項目還有：`createTestClient`、查詢輔助函式 `waitForQuery` / `createQueryKey`、斷言輔助函式 `expectLoading` / `expectSuccess` / `expectError`，以及計時器公用程式 `advanceTimersAndFlush` / `nextTick`。

## 子路徑 {#subpaths}

此套件僅公開以下進入點：

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 根目錄 — 用戶端、Provider、所有 hook（`useSensitiveQuery`、`SensitiveQueryOptions`）、`QueryRead`、`QueryObserverOptions`、`SubscriptionStatus`、`SubscriptionGap`、`SubscriptionObserver`、`SubscriptionReading`、快取類別（`QueryCapacityError`、`QueryLimits`）、多後端、context hook |
| `@omnitron-dev/netron-react/hooks` | 獨立匯出的 hook（`useQuery`、`useSensitiveQuery`、`useMutation` 等） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、索引鍵公用程式 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守衛元件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（佔位元件）與記錄輔助函式 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、測試公用程式 |

`NetronReactClient`、`MultiBackendProvider`、多後端 hook
以及 `useService` 全都位於**根**進入點上 — 本套件並沒有
`/core`、`/service`、`/multi-backend` 或 `/state` 子路徑。

## 最佳實踐 {#best-practices}

- **優先使用 `useService`，而非直接使用 `useQuery`。** 型別會從介面
  自動推導，讓重構更安全。
- **每個後端對應一個用戶端。** 請將其視為長生命週期的單例（singleton）—
  在每次轉譯時重新建立會銷毀快取與連線。
- **使用合理範圍內最廣泛的篩選條件進行失效（invalidate）。** 會影響
  多個檢視的 mutation 應在最廣泛的共用前綴上呼叫 `invalidateQueries({ queryKey })`。
- **使用 `select` 擷取部分資料。** 當只有部分 `data` 變更時，
  可減少不必要的重新轉譯。
- **分頁／篩選時使用 `keepPreviousData`**，避免介面在切換索引鍵時
  短暫閃現空白。
- **樂觀更新（Optimistic updates）**可提供即時回饋；請在 `onError` 中
  復原，並在 `onSettled` 中使快取失效。
- **條件式查詢請使用 `enabled: false`** — 這比在元件中提早
  return 更好（可保留快取與 hook 呼叫順序）。

## 反模式 {#anti-patterns}

- **在迴圈／條件式內呼叫 `useQuery`。** 這違反了 React hooks
  規則 — 針對動態集合請改用 `useQueries`。
- **將查詢結果儲存在元件 state 中。** 這會破壞快取共用；
  請改為直接從快取讀取。
- **嘗試尋找 `useSuspenseQuery` hook。** 此 hook 並不存在 —
  請將 `suspense: true` 傳遞給 `useQuery`。
- **將純索引鍵陣列直接傳遞給 `invalidateQueries`。** 它接收的是
  `QueryFilters` 物件：`{ queryKey: [...] }`。
- **在 provider 重試機制之上額外實作自訂重試。** 雙重重試
  會在失敗時倍增負載。
- **在每個路由上掛載 `<MultiBackendProvider>`。** 它屬於應用程式層級的
  狀態 — 請在根節點掛載一次即可。
- **在伺服器有發送事件時改用輪詢而非 `useSubscription`。** 訂閱機制
  成本更低且回應更即時。

## 延伸閱讀 {#see-also}

- [netron-browser](./browser.md) — 底層傳輸層
- [快取機制](./caching.md) — 快取內部運作與失效機制
- [SSR](./ssr.md) — 伺服器端轉譯與 hydration
- [測試](./testing.md) — 測試用 Provider 與模擬（mock）工具
- [多後端](./multi-backend.md) — 多伺服器路由
- [Prism](../prism/index.md) — 搭配這些 hook 使用的 UI 元件
- [前端概觀](../overview.md) — 三套件的整體架構圖
