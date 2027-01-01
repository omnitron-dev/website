---
sidebar_position: 4
id: "zh-tw/frontend/netron/react"
slug: "/zh-tw/docs/frontend/netron/react"
title: "netron-react — React 綁定"
description: "適用於 Netron RPC 的正式環境等級 React 綁定套件 — 提供型別安全的 Hook、多後端支援與驗證機制。"
locale: "zh-tw"
canonicalId: "frontend/netron/react"
canonicalSha256: "93eed083fb133c35"
---

# netron-react — React 綁定 {#netron-react}

`@omnitron-dev/netron-react` 是建構於 [netron-browser](./browser.md) 之上的**選用 React 層**，提供 React 18+ / 19 綁定：包含用於查詢（query）、變更（mutation）、訂閱（subscription）與無限查詢（infinite query）的型別安全 Hook；查詢與變更快取；多後端支援；附帶路由守衛（route guard）的驗證系統；以及開發者工具鷹架。

> **僅在前端使用 React 時安裝。** 若使用 Vue / Svelte / Solid / Angular / Lit / 原生 JS，請直接使用 [`netron-browser`](./browser.md)，並將呼叫包裝在該框架的響應式原語中。
>
> **請勿與伺服器端 Netron 混淆**（位於 `@omnitron-dev/titan/netron`）——那是 Titan 框架的一部分。本套件透過 `netron-browser` 來使用伺服器服務。

在 React Server Component 應用程式中，請於渲染 Provider 的用戶端元件（client component）內部建立 Netron 用戶端。已發佈套件的根目錄、Hook、驗證與 React 測試進入點皆保留了用戶端指令（client directive）。伺服器端程式碼可直接匯入 `@omnitron-dev/netron-react/cache`，而 CommonJS 使用者會解析出與 ESM 使用者相同的 `@omnitron-dev/netron-protocol` 匯出項目（`TitanError`、`ErrorCode`、`isRetryableError`）。

已依據 `packages/netron-react/src/` 完成驗證（三個查詢 Hook 的資料層完全對等；無外部資料擷取相依套件）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 為同級相依套件（peer dependency）——請同時安裝兩者。

## Provider（提供者） {#provider}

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

`new NetronReactClient(config)` 與 `createNetronClient(config)` 工廠函式會回傳相同的 React 用戶端。若端點設有 Netron WebSocket 監聽器，請使用 `'websocket'`。僅限 React 的 `'auto'` 預設值會在伺服器端初始化 HTTP；在瀏覽器中，它必須先完成 WebSocket 交握（handshake），才會初始化 HTTP。請參閱[傳輸層選擇](./transports.md#react-transport-selection)。

> 設定欄位名稱必須精確無誤：應為 `cacheTime`（而非 `gcTime`），且 `retry` 接受純數字**或** `RetryConfig` 物件（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）——並沒有 `maxAttempts`。`defaults` 為扁平物件，而非 `{ queryOptions: … }`。

## Hooks 一覽 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ---- |
| `useQuery` | 獨立或代理 | 從服務方法取得並快取資料 |
| `useSensitiveQuery` | 獨立 | 造訪範圍的私密讀取，會在 `pagehide`／隱藏／失焦時撤回、排除 SSR／脫水（dehydration），並對還原請求進行去重複處理 |
| `useMutation` | 獨立或代理 | 帶有快取失效與樂觀更新的變更呼叫 |
| `useInfiniteQuery` | 獨立 | 分頁／游標式查詢 |
| `useQueries` | 獨立 | 平行查詢 — 同時執行多個查詢，支援選用的 `combine` |
| `useSubscription` | 獨立 | 與 React 狀態同步的即時事件訂閱 |
| `useService` | — | 具型別的服務代理，每個方法皆提供 `.call` / `.useQuery` / `.useMutation` |
| `createServiceHook` | — | 預先綁定服務名稱的柯里化（curried）`useService` |

以及 Context Hook：

| Hook | 用途 |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | 從 Context 存取原始用戶端 |
| `useNetronConnection` | 響應式連線狀態 |
| `useDefaults` | 讀取 Provider 層級的預設值 |
| `useHydration` | SSR 水合（Hydration）狀態 |

> **代理（Proxy）vs. 獨立（Standalone）。** `useService` 代理會為每個方法公開 `.call`、`.useQuery` 與 `.useMutation`。`useInfiniteQuery`、`useQueries` 與 `useSubscription` 則是**獨立 Hook**——它們並非代理上的方法，請直接呼叫它們並自行建構 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` — 核心查詢 Hook {#usequery--the-workhorse}

透過具型別的代理（建議方式——傳入位置參數陣列，選項中省略 `queryKey`/`queryFn`，因為代理會自動提供）：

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

獨立形式——需自行提供 `queryKey` 與 `queryFn`：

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

### 觀察已接受的讀取（`QueryRead`） {#observing-an-accepted-read}

`useQuery`、`useQueries`、`useInfiniteQuery` 與 `useSensitiveQuery` 皆擴充自 `QueryRead`（`{ lastReadRevision, isReadConfirmed }`）：

- `lastReadRevision` 從 `0` 開始，每次跨所有觀察者完成已接受的快取讀取時便單調遞增一次（即使 payload 或時間戳記相同亦然）。
- `isReadConfirmed` 僅在顯示的值來自目前鍵值之已接受讀取時才為 `true`：它在背景重新整理期間會維持 `true` 直到首次失敗，並在重試退避（`onBackoff`）、本機快取寫入（`set`/`update`）、`invalidate`、錯誤、選取錯誤、`initialData`/`placeholderData`/`keepPreviousData`、已水合的 SSR 快照，或將頁面附加至已失效的無限查詢時立即清除。
- **被動停用觀察者（`QueryObserverOptions`）：** `useQuery` 與 `useQueries` 允許在**不提供** `queryFn` 的情況下傳入 `{ queryKey, enabled: false }`，以便在不分派 RPC 工作的狀況下觀察共用的鍵值（在沒有 `queryFn` 的情況下呼叫 `refetch()` 會回傳目前既定的快照）。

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

重試預設為 3 次，且硬性上限為 `MAX_RETRIES = 10`。遇到不可重試的錯誤（`retryable === false`，包含 `QueryCapacityError`）、中止／取消錯誤、驗證失敗或不可重試的 HTTP 狀態碼（`ErrorCode.TOO_EARLY` 與可重試代碼除外）時，重試會立即停止。當伺服器回傳重試視窗（`retryAfterMs` 或 `details.retryAfter`）時，`fetchWithRetry` 會使用來自 `@omnitron-dev/netron-protocol` 的 `retryDelayFloorMs(err)`，以退避延遲與伺服器視窗兩者中的較大值為準，且若所需等待時間超過 `maxDelay` 或計時器上限（`2_147_483_647` ms）則會立即拒絕。定時輪詢（Interval polling）會在所有已掛載的觀察者之間為每個 `(cache, delay, queryKey)` 共用一個 `setInterval`，在 `fetchStatus === 'fetching'`（包含排隊中的讀取與重試退避等待）期間略過週期，並在分頁隱藏時暫停，除非設定了 `refetchIntervalInBackground: true`。

### 快取鍵 {#cache-key}

在代理形式中，快取鍵為 `[service, method, ...args]`。兩個呼叫相同查詢的元件會共用資料；一次失效（invalidation）會同時重新整理兩者。在獨立形式中，則由您直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

當 `queryKey` 變更時（分頁、篩選、切換選取項目），在新資料載入期間持續顯示先前鍵值的資料，而非空白並進入載入狀態。沿用的渲染狀態會標記為 `isPreviousData: true`：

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

一旦新的鍵值解析完成，`isPreviousData` 就會變回 `false`，而 `previousDataRef` 會將 `{ key, data, dataUpdatedAt }` 綁定在一起，以便在發生鍵值錯誤、用戶端變更或快取移除時立即撤銷過時資料。支援於 `useQuery`、`useInfiniteQuery`，以及 `useQueries` 中的個別查詢。當跨越帳號或權限邊界時，請停用 `keepPreviousData`，以免在載入未授權檢視期間顯示先前主體（principal）的快照（請參閱[快取 — 帳號與權限邊界](./caching.md#account-and-permission-boundaries)）。

## `useSensitiveQuery` — 造訪範圍的私密讀取 {#usesensitivequery}

當顯示憑證、復原碼、錢包餘額或其他不得在隱藏分頁、頁面導覽或存取權限變更後留存於記憶體中的敏感紀錄時，請使用 `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（由 `@omnitron-dev/netron-react` 與 `@omnitron-dev/netron-react/hooks` 匯出，並於 `@omnitron-dev/prism/netron` 重新匯出為 `useNetronSensitiveQuery`）：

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

`SensitiveQueryOptions` 接受 `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`，外加 `isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（預設為 `false`）以及 `visitKey?: string | number`。系統刻意省略了自動重試（`retry: false`）、輪詢、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus` 與 `refetchOnReconnect`：

- **SSR 與可見性屏障：** 在 SSR 期間、停用時或處於隱藏／失焦狀態時會回傳閒置狀態（並自動從 `QueryCache.dehydrate()` 中排除）。當觸發 `pagehide`、隱藏狀態的 `visibilitychange` 或 `blur`（當 `clearOnWindowBlur: true` 時，包含透過 `document.hasFocus()` 強制檢查遺漏的失焦事件）時，它會透過 `flushSync` 同步撤回、刪除其私密快取項目並中止進行中的讀取。`pagehide` 屏障會在觀察者卸載與新造訪期間持續存在，直到 `pageshow` 抵達為止。
- **造訪與快取隔離：** 將項目儲存在依原則、世代（generation）與 `visitKey` 編製鍵值的私密快取命名空間中，與具有相同公開 `queryKey` 的一般 `useQuery` 項目完全隔離，絕不會在掛載時從離開中的讀取器植入（seed）資料。公開的 `remove`、`invalidate`、`cancelAll` 以及 401/403 撤銷仍會觸及每個符合該公開 `queryKey` 的活躍敏感變體。
- **去重複還原與 `refetch()`：** 透過 `pageshow`／可見／聚焦返回時，無論 `staleTime` 為何，每個快取、原則、造訪與鍵值都只會觸發一次共用的全新讀取。呼叫 `refetch()` 會在共用觀察者之間同步撤回目前的私密結果，並在重新擷取前中止任何先前的讀取（若重新整理失敗，會將 `data` 清除為 `undefined`）。在最後一個觀察者卸載時，已完成的結果會立即過期，而進行中的讀取則會保留一個微任務（microtask）以供 React StrictMode 重新連線。

## `useMutation` — 用於寫入操作 {#usemutation--for-writes}

透過代理（系統會自動提供 `mutationFn`；`mutate` 的引數即為該方法的引數）：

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
| ----- | ------- |
| `mutate(variables)` | 即發即棄（Fire-and-forget）的變更呼叫 |
| `mutateAsync(variables)` | 回傳包含結果的 `Promise` |
| `isLoading` | 目前正在執行中（**非** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 狀態旗標 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、錯誤、最後傳入的變數 |
| `context` | 從 `onMutate` 回傳的值 |
| `reset()` | 將狀態重設回閒置（idle） |

選項：`mutationFn`（僅限獨立形式）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay` 以及 `invalidateQueries: QueryKey[]`（成功時使其失效）。

### 樂觀更新 {#optimistic-updates}

可透過 `client.getQueryCache()` 存取快取以進行直接讀取／寫入（`get` / `set`），而用戶端本身則公開了 `*Queries` 輔助函式（`cancelQueries`、`invalidateQueries`）：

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

`useSubscription` 是一個**獨立、事件驅動的** Hook（並非服務代理上的方法）。它會在首次連線與重新連線時使用原生的 Netron 傳輸任務（`CORE_TASK_SUBSCRIBE`、`CORE_TASK_UNSUBSCRIBE` 與傳入的 `CORE_TASK_EMIT`），同時支援 `<NetronProvider>`（省略 `backend`）與 `<MultiBackendProvider>`（傳入指定 WebSocket 後端的 `backend`），並將伺服器的 `emit` 引數以元組（tuple）形式傳遞：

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

`SubscriptionResult`：`data`（最新項目）、`history`（已接收的項目，上限為 100 筆）、`isConnected`、`isSubscribed`、`status`（`SubscriptionStatus`：`'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`）、`generation`（每個連線的單調遞增計數器）、`gap`（遺漏事件計數器）、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。選項：`event`（必填）、`backend`（在 `MultiBackendProvider` 下為必填，在 `NetronProvider` 下則禁止使用）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onGap(reason: SubscriptionGap)`、`onError`、`onConnect`、`onDisconnect`。

`isSubscribed` 與 `onConnect` **僅會在伺服器回覆 `accepted` 後觸發**（`null`/`undefined` 或 `{ success: true }`）：遠端回覆否定結果會將狀態設為 `status: 'refused'`，而傳輸／逾時錯誤或無效的 payload 則會設為 `'unconfirmed'`。呼叫 `resubscribe()` 可依需求重試被拒絕或未確認的訂閱，而取消訂閱則會取消已緩衝的 Hook 更新。在暫停備援的 HTTP 輪詢之前，請先針對目前的後端、事件、存取範圍、`generation` 與 `gap` 完成一次具權威性的讀取。

## `useInfiniteQuery` — 分頁 {#useinfinitequery--pagination}

獨立 Hook。提供 `queryKey`、接收具型別 `pageParam` 的 `queryFn`、`getNextPageParam` 與 `initialPageParam`：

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

`InfiniteQueryResult`：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`lastReadRevision`、`isReadConfirmed`、`refetch()`。選項亦支援 `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError`，以及 `suspense`、`useErrorBoundary` 與 `keepPreviousData`（語意與 `useQuery` 相同）。

> 無限查詢型別（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）皆自套件根路徑匯出。

## `useQueries` — 平行讀取 {#usequeries--parallel-reads}

獨立 Hook。每個項目皆為**完整的查詢設定**（`queryKey` + `queryFn`，外加任何個別查詢選項），而非 `{ service, method, args }` 的形式。選用的 `combine` 可將結果歸約為自訂值：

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

搭配 `combine`：

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

每個項目皆為 `QueryObserverResult<T>`（形狀與 `QueryResult` 相同，包含 `isPreviousData`、`lastReadRevision` 與 `isReadConfirmed`，且接受不含 `queryFn` 的被動 `{ queryKey, enabled: false }` 項目）；所有查詢會平行發出。`suspense`、`useErrorBoundary` 與 `keepPreviousData` 皆會**針對個別查詢**套用。

## Suspense 與錯誤邊界 {#suspense--error-boundaries}

此套件**沒有** `useSuspenseQuery` Hook。Suspense 是現有 Hook 上的一個**選項**——設定 `suspense: true` 會讓 Hook 拋出進行中的擷取動作，使最近的 `<Suspense>` 邊界在資料解析完成前顯示其後備內容：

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

`useErrorBoundary` 會將查詢錯誤重新拋給最近的 React 錯誤邊界，而非在 `error` 中回傳。它接受布林值或斷言函式 `(error) => boolean`，以便選擇性向上回報：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢皆支援 `suspense` 與 `useErrorBoundary`。（當啟用 `suspense` 時，查詢錯誤會自動升級至錯誤邊界。）

## `useService` — 型別化 Proxy {#useservice--typed-proxy}

推薦的進入點。回傳一個 Proxy，其中的每個方法皆會公開 `.call`、`.useQuery` 與 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型別直接來自匯入的介面——無須結構描述同步、無須程式碼產生，也不會有形狀漂移。（`useInfiniteQuery`、`useQueries` 與 `useSubscription` 為獨立 Hook——請參閱各自章節。）

### 自訂服務 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是將 `useService` 與服務名稱進行柯里化（curried）的版本——當多個元件存取同一個服務時非常實用。

## 驗證 {#authentication}

`@omnitron-dev/netron-react/auth` 提供驗證內容（context）與路由守衛。使用 `config` 區塊與執行實際登入（例如執行您的 Netron 驗證核心任務）並回傳 `AuthResult` 的 `onLogin` 處理函式來設定 Provider：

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

`useAuth()` 會回傳 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。（`useUser`、`useIsAuthenticated` 與 `useAuthRequired` 為便利的選擇器。）`AuthProvider` 會監聽來自 `AuthenticationClient` 的 `cross-tab-sync` 事件，並直接從 `AuthContext.roles` / `permissions` 擷取 `user.roles` 與 `user.permissions`。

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

匯出的守衛包含：`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`。

## 多後端支援 {#multi-backend-support}

當應用程式需要與多個 Netron 伺服器通訊時——例如一個負責身分驗證、一個負責媒體、一個負責分析——請使用 `createMultiBackendClient`（來自 **netron-browser**）搭配 `MultiBackendProvider`：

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

`MultiBackendClientOptions` 亦接受 `defaultBackend` 與 `shared` 區塊（套用於所有後端的逾時／標頭／驗證設定）；`routing` 支援 `patterns` 與明確的 `services` 對應表。

### 後端感知 Hook {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 依名稱取得具型別的後端用戶端 |
| `useBackendConnectionState(name)` | 個別後端的連線狀態 |
| `useBackendService(backend, service)` | 來自特定後端的具型別服務 |
| `useBackendQuery(backend, query)` | 針對特定後端執行查詢 |
| `useBackendMutation(backend, mutation)` | 針對特定後端執行變更 |
| `useAllBackendsConnected()` | 僅當所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 僅當至少有一個後端已連線時為 true |

### 後端感知元件 {#backend-aware-components}

請參閱[連線感知轉譯](./multi-backend.md#connection-aware-rendering)，了解包含單一具名後端、一組必要後端以及容錯移轉配對的運作範例。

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

**用戶端**提供大範圍的快取操作；`QueryCache`（透過 `client.getQueryCache()` 取得）則提供針對單一鍵值的讀取／寫入操作。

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
| `cancelQueries(filters?)` | 中止進行中且符合條件的查詢 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 在不進行轉譯的情況下預熱快取（會與進行中的請求去重複；當讀取佇列已滿時略過） |
| `resetQueryScope()` / `getQueryScopeRevision()` | 清除查詢與變更快取並遞增範圍修訂版號，使 `<NetronProvider>` 在不重新連線的情況下重新掛載觀察者 |
| `clear()` | 清除所有內容 |
| `getQueryCache()` / `getMutationCache()` | 取得底層快取（`getQueryCache().getReadStats()` 會回傳彙總的讀取准許統計數據） |
| `getQueryState(queryKey)` | 讀取查詢的完整狀態 |
| `dehydrate()` / `hydrate(state)` | SSR（請見下方說明） |

`QueryCache` 方法（用於在 `onMutate` 中直接讀取／寫入）：

| 方法 | 效果 |
| ------ | ------ |
| `get(queryKey)` | 在不訂閱的情況下讀取快取資料 |
| `set(queryKey, data, staleTime?)` | 寫入快取 |
| `invalidate(queryKey)` | 將單一鍵值標記為過期 |
| `remove(queryKey)` | 移除單一鍵值 |
| `findAll(filters?)` | 列出符合條件的查詢 |
| `cancelAll(filters?)` | 中止進行中且符合條件的查詢 |
| `subscribe(queryKey, observer, cacheTime?)` | 底層變更訂閱 |

篩選器為 `QueryFilters` 物件——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`——**而非**單純的鍵值陣列。預設採用部分鍵值比對：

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

在用戶端設定中設定 `ssr: { enabled: true, dehydrateTimeout? }` 以啟用 SSR 模式。`useHydration()` 會公開水合（hydration）旗標，供必須避免初次轉譯時發生水合不一致的元件使用。`<NetronProvider>` 亦會防護 `dehydratedState` 的水合過程，避免在初始轉譯與 effect 執行之間發生查詢範圍變更時，於驗證或範圍重設後套用過時的 SSR 資料。

## 狀態管理 {#state-management}

`netron-react` **不**附帶通用型狀態管理程式庫。（早期未匯出的 `state/` atom 模組已移除——目前沒有 `@omnitron-dev/netron-react/state` 子路徑。）針對本機 UI 狀態，請使用 React 自身的原語；針對應用程式層級的 Store，建議優先使用 `@omnitron-dev/prism/state` 中來自 Prism 的 `createPrismStore` / `createPersistedStore`（具版本感知的持久化機制）。伺服器狀態應置於查詢快取中，而非另設獨立的 Store。

## 開發者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **已完成骨架建置，尚未提供視覺化轉譯。** `NetronDevtools` 目前為一個回傳 `null` 的預留位置元件（完整的面板實作尚待完成）。`/devtools` 子路徑亦匯出日誌輔助函式（`setLogger`、`getLogger`、`setLogLevel`、`log`）與 `DevToolsConfig` 型別。目前請勿依賴視覺化的開發者工具面板。

## 測試 {#testing}

`@omnitron-dev/netron-react/test` 附帶記憶體內測試 Provider 與模擬輔助工具（無需真實的 WebSocket / fetch）：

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

`TestNetronProvider` 接受 `testConfig`（據此建立用戶端）或您自行透過 `createTestClient` 建立的 `client`——它沒有 `services` prop。模擬（mock）會根據 `service.method` 配對進行比對，並以**靜態** `response` 或拋出 `error` 回應；`delay` 為個別模擬的設定，`defaultDelay` 則為後備預設值。這裡沒有依每次呼叫執行的函式形式，因此若模擬的回應必須依據引數而定，請改用手動建置的用戶端。

`createMockService<T>(implementations)` 是一個獨立工具，接受**一個**引數——即方法實作的物件，其內容可為動態。它會回傳一個純 stub 物件，用於注入在預期服務執行個體的位置；它不會向 Provider 註冊任何內容。

針對 Hook 測試，`createWrapper(client?, testConfig?)` 會回傳一個包裹相同 Provider 的 `renderHook` 包裝函式。

同時匯出的項目還包括：`createTestClient`、查詢輔助函式 `waitForQuery` / `createQueryKey`、斷言輔助函式 `expectLoading` / `expectSuccess` / `expectError`，以及計時器公用程式 `advanceTimersAndFlush` / `nextTick`。

## 子路徑 {#subpaths}

此套件明確公開以下進入點：

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 根路徑——用戶端、Provider、所有 Hook（`useSensitiveQuery`、`SensitiveQueryOptions`）、`QueryRead`、`QueryObserverOptions`、`SubscriptionStatus`、`SubscriptionGap`、`SubscriptionObserver`、`SubscriptionReading`、快取類別（`QueryCapacityError`、`QueryLimits`）、多後端支援、Context Hook |
| `@omnitron-dev/netron-react/hooks` | 獨立匯出的 Hook（`useQuery`、`useSensitiveQuery`、`useMutation` 等） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、鍵值公用程式 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守衛（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（預留位置）與日誌輔助函式 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、測試公用程式 |

`NetronReactClient`、`MultiBackendProvider`、多後端 Hook 與 `useService` 皆位於**根**進入點上——不存在 `/core`、`/service`、`/multi-backend` 或 `/state` 子路徑。

## 最佳實踐 {#best-practices}

- **優先使用 `useService` 而非原始 `useQuery`。** 型別會直接從介面流動；重構更安全。
- **每個後端對應一個用戶端。** 請將其視為長生命週期的單例（singleton）——在轉譯時重新建立會破壞快取與連線。
- **使用最合適且最廣泛的篩選器進行失效處理。** 會影響多個檢視的變更操作，應在最廣泛的共用前綴上呼叫 `invalidateQueries({ queryKey })`。
- **使用 `select` 擷取切片。** 當只有部分 `data` 變更時，可減少重新轉譯的次數。
- **在分頁／篩選時使用 `keepPreviousData`**，讓 UI 不會在切換鍵值期間閃現空白。
- **樂觀更新（Optimistic updates）** 可提供即時回饋；於 `onError` 中回滾，並於 `onSettled` 中使其失效。
- **條件式查詢使用 `enabled: false`**——比在元件中提早回傳更好（可保留快取與 Hook 順序）。

## 反模式 {#anti-patterns}

- **在迴圈或條件判斷中呼叫 `useQuery`。** 這違反了 React Hook 規則——動態集合請改用 `useQueries`。
- **將查詢結果儲存在元件狀態中。** 這會破壞快取共享；請改為直接從快取讀取。
- **尋找 `useSuspenseQuery` Hook。** 它並不存在——請將 `suspense: true` 傳遞給 `useQuery`。
- **將單純的鍵值陣列傳遞給 `invalidateQueries`。** 它接受的是 `QueryFilters` 物件：`{ queryKey: [...] }`。
- **在 Provider 重試之上再加一層自訂重試。** 雙重重試會放大失敗時的負載。
- **在每個路由上掛載 `<MultiBackendProvider>`。** 這是應用程式層級的狀態——請只在根元件掛載一次。
- **當伺服器會發出事件時仍使用輪詢而非 `useSubscription`。** 訂閱機制成本更低且反應更即時。

## 延伸閱讀 {#see-also}

- [netron-browser](./browser.md) — 底層傳輸機制
- [快取](./caching.md) — 快取內部機制與失效處理
- [SSR](./ssr.md) — 伺服器端渲染與水合
- [測試](./testing.md) — 測試提供者與模擬物件
- [多後端](./multi-backend.md) — 多伺服器路由
- [Prism](../prism/index.md) — 搭配這些 Hook 使用的 UI 元件
- [前端概覽](../overview.md) — 三個套件的整體架構
