---
sidebar_position: 4
id: "zh-tw/frontend/netron/react"
slug: "/zh-tw/docs/frontend/netron/react"
title: "netron-react React 繫結"
description: "適用於 Netron RPC 的正式環境級 React 繫結 —— 提供型別安全 hooks、多後端支援與身分驗證。"
locale: "zh-tw"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` 是建立在 [netron-browser](./browser.md) 之上的**選用性 React 層**。它提供 React 18+ / 19 的繫結功能：用於查詢（query）、變更（mutation）、訂閱（subscription）與無限查詢（infinite query）的型別安全 hooks；查詢與變更快取；多後端支援；包含路由守衛（route guards）的身分驗證系統；以及開發者工具（devtools）鷹架。

> **僅在您的前端使用 React 時才需要安裝。** 對於 Vue / Svelte / Solid / Angular / Lit / 原生 JS —— 請直接使用 [`netron-browser`](./browser.md)，並以您框架的響應式原語封裝呼叫。
>
> **請勿與位於 `@omnitron-dev/titan/netron` 的伺服器端 Netron 混淆** —— 那是 Titan 框架的一部分。此套件是透過 `netron-browser` 來消費伺服器端服務。

在 React Server Component 應用程式中，請在渲染 provider 的用戶端元件內建立 Netron 用戶端。已發佈套件中的根進入點、hooks、身分驗證與 React 測試進入點皆保留了用戶端指令（client directive）。伺服器端程式碼可以直接匯入 `@omnitron-dev/netron-react/cache`，而 CommonJS 消費者也能像 ESM 消費者一樣解析相同的 `@omnitron-dev/netron-protocol` 匯出項目（`TitanError`、`ErrorCode`、`isRetryableError`）。

已針對 `packages/netron-react/src/` 進行驗證（資料層在所有三個查詢 hooks 間保持功能對等；無外部資料擷取相依套件）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 是 `netron-react` 的直接相依套件（當您直接匯入 `AuthenticationClient` 或傳輸層輔助函式時，建議同時明確安裝兩者）。

## 提供者（Provider） {#provider}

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

`new NetronReactClient(config)` 與 `createNetronClient(config)` 工廠函式會回傳相同的 React 用戶端。對於設有 Netron WebSocket 監聽器的端點，請使用 `'websocket'`。僅限 React 的 `'auto'` 預設值會在伺服器上初始化 HTTP；在瀏覽器中，它必須先完成 WebSocket 交握，才會初始化 HTTP。請參閱[傳輸層選擇](./transports.md#react-transport-selection)。

> 設定欄位名稱必須完全精確：應為 `cacheTime`（而非 `gcTime`），且 `retry` 接受純數字**或** `RetryConfig` 物件（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）—— 沒有 `maxAttempts` 欄位。`defaults` 是一個扁平物件，而非 `{ queryOptions: … }`。

## Hooks 一覽 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ---- |
| `useQuery` | 獨立呼叫或代理（proxy） | 從服務方法進行快取資料擷取 |
| `useSensitiveQuery` | 獨立呼叫 | 造訪範圍（visit-scoped）的私密讀取，會在 `pagehide`/hidden/blur 時撤回、排除 SSR/脫水（dehydration），並對還原請求進行去重複處理 |
| `useMutation` | 獨立呼叫或代理 | 具備快取失效與樂觀更新的變更呼叫 |
| `useInfiniteQuery` | 獨立呼叫 | 分頁／游標式（cursor-based）查詢 |
| `useQueries` | 獨立呼叫 | 並行查詢 —— 一次執行多個查詢，支援選用的 `combine` |
| `useSubscription` | 獨立呼叫 | 同步至 React 狀態的即時事件訂閱 |
| `useService` | — | 具有每個方法 `.call` / `.useQuery` / `.useMutation` 的型別化服務代理 |
| `createServiceHook` | — | 預先柯里化（curried）服務名稱的 `useService` |

外加 context hooks：

| Hook | 用途 |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | 從 context 存取原始用戶端 |
| `useNetronConnection` | 響應式連線狀態 |
| `useDefaults` | 讀取 provider 層級預設值 |
| `useHydration` | SSR 水合（hydration）狀態 |

> **代理（Proxy）對比獨立呼叫（Standalone）。** `useService` 代理會為每個方法公開 `.call`、`.useQuery` 與 `.useMutation`。`useInfiniteQuery`、`useQueries` 與 `useSubscription` 則是**獨立 hooks** —— 它們並非代理上的方法。請直接呼叫它們，並自行建構 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` —— 核心主力 {#usequery--the-workhorse}

透過型別化代理（建議使用 —— 傳入位置參數陣列，選項中省略 `queryKey`/`queryFn`，因為代理會自動提供它們）：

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

獨立呼叫形式 —— 自行提供 `queryKey` + `queryFn`：

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

您會取得的回傳值（`QueryResult<T>`）：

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

- `lastReadRevision` 從 `0` 開始，並在所有觀察者之間，每次發生已接受的快取讀取時單調遞增一次（即使 payload 或時間戳記相同亦然）。
- 只有當顯示的值來自目前鍵的已接受讀取時，`isReadConfirmed` 才會為 `true`：在背景重新整理期間它會維持為 `true`，直到第一次失敗發生；並在重試退避（`onBackoff`）、本地快取寫入（`set`/`update`）、`invalidate`、錯誤、選擇器錯誤（selection errors）、`initialData`/`placeholderData`/`keepPreviousData`、已水合的 SSR 快照，或將頁面附加至已失效的無限查詢時立即清除。
- **被動停用的觀察者（`QueryObserverOptions`）：** `useQuery` 與 `useQueries` 允許傳入**不含** `queryFn` 的 `{ queryKey, enabled: false }`，以便在不分派 RPC 工作的情況下觀察共享鍵（在沒有 `queryFn` 的情況下呼叫 `refetch()` 會回傳目前提交的快照）。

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

重試預設為 3 次嘗試，並設有硬性上限 `MAX_RETRIES = 10`。遇到不可重試的錯誤（`retryable === false`，包含 `QueryCapacityError`）、中止／取消錯誤、驗證失敗或不可重試的 HTTP 狀態碼（`ErrorCode.TOO_EARLY` 與可重試狀態碼除外）時，重試會立即停止。當伺服器回傳重試視窗（`retryAfterMs` 或 `details.retryAfter`）時，`fetchWithRetry` 會使用來自 `@omnitron-dev/netron-protocol` 的 `retryDelayFloorMs(err)`，取退避延遲與伺服器視窗兩者中的較大值，並在所需等待時間超過 `maxDelay` 或計時器上限（`2_147_483_647` 毫秒）時立即拒絕。區間輪詢（interval polling）會在已掛載的觀察者之間為每個 `(cache, delay, queryKey)` 共享一個 `setInterval`，在 `fetchStatus === 'fetching'`（包含排隊中的讀取與重試退避等待）期間略過滴答（tick），並在隱藏的分頁中暫停，除非設定了 `refetchIntervalInBackground: true`。

### 快取鍵 {#cache-key}

在代理形式中，快取鍵為 `[service, method, ...args]`。兩個呼叫相同查詢的元件會共享資料；一次失效（invalidation）會同時重新整理兩者。在獨立呼叫形式中，您則直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

當 `queryKey` 變更時（分頁、篩選、切換選擇項目），持續顯示前一個鍵的資料，直到新資料載入完成，而不是空白跳回載入中狀態。延續顯示的渲染會被標記為 `isPreviousData: true`：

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

一旦新鍵解析完成，`isPreviousData` 就會變回 `false`，且 `previousDataRef` 會將 `{ key, data, dataUpdatedAt }` 繫結在一起，因此當發生鍵錯誤、用戶端變更或快取移除時，過時資料會立即被撤銷。此選項支援於 `useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢。當跨越帳號或權限邊界時，請停用 `keepPreviousData`，以免在載入未授權檢視時顯示前一位主體（principal）的快照（請參閱[快取 —— 帳號與權限邊界](./caching.md#account-and-permission-boundaries)）。

## `useSensitiveQuery` —— 造訪範圍的私密讀取 {#usesensitivequery}

當顯示憑證、復原碼、錢包餘額或其他絕不可在分頁隱藏、導覽切換或存取權變更後仍留存於記憶體中的敏感紀錄時，請使用 `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（由 `@omnitron-dev/netron-react` 與 `@omnitron-dev/netron-react/hooks` 匯出，並由 `@omnitron-dev/prism/netron` 重新匯出為 `useNetronSensitiveQuery`）：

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

`SensitiveQueryOptions` 接受 `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`，外加 `isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（預設為 `false`）以及 `visitKey?: string | number`。自動重試（`retry: false`）、輪詢、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus` 與 `refetchOnReconnect` 皆經過刻意省略：

- **SSR 與可見性屏障：** 在 SSR 期間、停用時或處於隱藏／失焦狀態時會回傳閒置狀態（並自動排除於 `QueryCache.dehydrate()` 之外）。在觸發 `pagehide`、隱藏狀態的 `visibilitychange` 或 `blur`（當 `clearOnWindowBlur: true` 時，包含透過 `document.hasFocus()` 執行的遺漏 blur 強制檢查）時，它會透過 `flushSync` 同步撤回、刪除其私密快取項目並中止進行中的讀取。`pagehide` 屏障會在觀察者卸載與新造訪期間持續生效，直到 `pageshow` 到達為止。
- **造訪與快取隔離：** 將項目儲存在以原則（policy）、世代（generation）與 `visitKey` 為鍵的私密快取命名空間中，與具有相同公開 `queryKey` 的一般 `useQuery` 項目隔離，且絕不會在掛載時從離開中的讀取器（departing reader）植入初始資料。公開的 `remove`、`invalidate`、`cancelAll` 以及 401/403 撤銷操作仍會觸及符合該公開 `queryKey` 的每一個作用中敏感變體。
- **去重複還原與 `refetch()`：** 透過 `pageshow` / visible / focus 返回時，無論 `staleTime` 為何，每個快取、原則、造訪與鍵只會觸發一次共享的全新讀取。呼叫 `refetch()` 會在所有共享觀察者之間同步撤回目前的私密結果，並在重新擷取前中止先前的任何讀取（重新整理失敗時會將 `data` 清除為 `undefined`）。在最後一個觀察者卸載時，已完成的結果會立即過期，而進行中的讀取則會保留一個微任務（microtask）的時間，以供 React StrictMode 重新連線使用。

## `useMutation` —— 用於寫入操作 {#usemutation--for-writes}

透過代理呼叫（系統會自動提供 `mutationFn`；`mutate` 的引數為該方法的引數元組 `TArgs`）：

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

`MutationResult` 欄位：

| 欄位 | 用途 |
| ---- | ---- |
| `mutate(variables)` | 射後不理（Fire-and-forget）的變更呼叫 |
| `mutateAsync(variables)` | 回傳結果的 `Promise` |
| `isLoading` | 目前正在執行中（**不是** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 狀態旗標 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、錯誤、最後一次的變數 |
| `context` | 從 `onMutate` 回傳的值 |
| `reset()` | 將狀態清除並重設回閒置（idle） |

選項：`mutationFn`（僅限獨立呼叫形式）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`，以及 `invalidateQueries: QueryKey[]`（成功時使其失效）。

### 樂觀更新 {#optimistic-updates}

透過 `client.getQueryCache()` 存取快取以進行直接讀取／寫入（`get` / `set`），而用戶端本身則公開 `*Queries` 輔助函式（`cancelQueries`、`invalidateQueries`）：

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

## `useSubscription` — 即時資料 {#usesubscription--live-data}

`useSubscription` 是一個**獨立的事件驅動** hook（它不是服務代理上的方法）。它在首次連線與重新連線時會使用原生的 Netron 傳輸任務（`CORE_TASK_SUBSCRIBE`、`CORE_TASK_UNSUBSCRIBE` 以及傳入的 `CORE_TASK_EMIT`），同時適用於 `<NetronProvider>`（省略 `backend`）與 `<MultiBackendProvider>`（傳入指定 WebSocket 後端名稱的 `backend`），並將伺服器 `emit` 的引數作為元組（tuple）傳遞：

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

`SubscriptionResult`：`data`（最新項目）、`history`（已接收的項目，上限為 100 筆）、`isConnected`、`isSubscribed`、`status`（`SubscriptionStatus`：`'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`）、`generation`（每次連線單調遞增的計數器）、`gap`（漏失事件計數器）、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。選項包含：`event`（必填）、`backend`（在 `MultiBackendProvider` 下為必填，在 `NetronProvider` 下禁止使用）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onGap(reason: SubscriptionGap)`、`onError`、`onConnect`、`onDisconnect`。

`isSubscribed` 與 `onConnect` **僅在伺服器回覆 `accepted` 後才會觸發**（`null`/`undefined` 或 `{ success: true }`）：遠端的否定回覆會將狀態設為 `status: 'refused'`，而傳輸或逾時錯誤以及無效的承載資料（payload）則會設為 `'unconfirmed'`。呼叫 `resubscribe()` 可依需求重試遭拒或未確認的訂閱，而取消訂閱則會中止緩衝中的 hook 更新。在暫停備援的 HTTP 輪詢（polling）之前，請先針對目前的後端、事件、存取範圍、`generation` 與 `gap` 完成一次權威讀取（authoritative read）。

## `useInfiniteQuery` — 分頁 {#useinfinitequery--pagination}

獨立的 hook。請提供 `queryKey`、接收具型別 `pageParam` 的 `queryFn`、`getNextPageParam` 以及 `initialPageParam`：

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

`InfiniteQueryResult`：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`lastReadRevision`、`isReadConfirmed`、`refetch()`。選項亦接受 `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError`，以及 `suspense`、`useErrorBoundary` 與 `keepPreviousData`（語意與 `useQuery` 相同）。

> 無限查詢相關型別（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）皆從套件根目錄匯出。

## `useQueries` — 平行讀取 {#usequeries--parallel-reads}

獨立的 hook。每個項目都是一個**完整的查詢設定**（`queryKey` + `queryFn`，加上任何個別查詢選項）——而非 `{ service, method, args }` 格式。可選的 `combine` 會將結果化簡為自訂的值：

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

每個項目皆為 `QueryObserverResult<T>`（結構與 `QueryResult` 相同，包含 `isPreviousData`、`lastReadRevision` 與 `isReadConfirmed`，且接受不含 `queryFn` 的被動 `{ queryKey, enabled: false }` 項目）；所有查詢都會平行發出。`suspense`、`useErrorBoundary` 與 `keepPreviousData` 皆會**針對個別查詢**生效。

## Suspense 與錯誤邊界 {#suspense--error-boundaries}

本套件**沒有** `useSuspenseQuery` hook。Suspense 是現有 hooks 上的一個**選項**——設定 `suspense: true` 會讓 hook 拋出進行中的擷取作業，使最近的 `<Suspense>` 邊界顯示其備用內容（fallback），直到資料解析完成為止：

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

`useErrorBoundary` 會將查詢錯誤重新拋出至最近的 React 錯誤邊界，而非透過 `error` 回傳。它接受布林值或述詞函式 `(error) => boolean`，以選擇性地將錯誤向上提升：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢皆支援 `suspense` 與 `useErrorBoundary`。（當啟用 `suspense` 時，查詢錯誤會自動向上提升至錯誤邊界。）

## `useService` — 具型別代理 {#useservice--typed-proxy}

建議的進入點。會回傳一個代理（proxy），其中每個方法都公開了 `.call`、`.useQuery` 與 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型別直接源自匯入的介面——無需結構描述（schema）同步、無需程式碼產生（codegen），也不會有結構偏移。（`useInfiniteQuery`、`useQueries` 與 `useSubscription` 為獨立 hook——請參閱各自的章節。）

### 自訂服務 hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是將服務名稱柯里化（curried）後的 `useService`——當許多元件都會呼叫同一個服務時非常實用。

## 身分驗證 {#authentication}

`@omnitron-dev/netron-react/auth` 提供了身分驗證上下文（context）與路由守衛（route guards）。請建立**一個**共用的 `AuthenticationClient`，並同時傳遞給 `NetronReactClient({ auth: { client: auth } })` 與 `<AuthProvider client={auth} ...>`，使外發的 RPC 呼叫能攜帶工作階段權杖（session token），並讓 `NetronReactClient` 在登入、登出或切換帳號時清除快取的查詢（若僅傳入 `config={...}` 而未共用 `client`，會使 `AuthProvider` 與 `NetronReactClient` 彼此隔離）：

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

`useAuth()` 會回傳 `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。（`useUser`、`useIsAuthenticated` 與 `useAuthRequired` 為便利選擇器。）`AuthProvider` 會監聽來自 `AuthenticationClient` 的 `cross-tab-sync` 事件，並直接從 `AuthContext.roles` / `permissions` 提取 `user.roles` 與 `user.permissions`。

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

`MultiBackendClientOptions` 亦接受 `defaultBackend` 與 `shared` 區塊（套用至所有後端的逾時／標頭／身分驗證設定）；`routing` 支援 `patterns` 與明確的 `services` 對應表。

### 後端感知 hooks {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 依名稱取得具型別的後端用戶端 |
| `useBackendConnectionState(name)` | 個別後端的連線狀態 |
| `useBackendService(backend, service)` | 從特定後端取得具型別的服務 |
| `useBackendQuery(backend, query)` | 對特定後端執行查詢 |
| `useBackendMutation(backend, mutation)` | 對特定後端執行變更 |
| `useAllBackendsConnected()` | 當且僅當所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 當且僅當至少一個後端已連線時為 true |

### 後端感知元件 {#backend-aware-components}

如需單一具名後端、一組必要後端以及容錯移轉（failover）配對的實際運作範例，請參閱[連線感知算繪](./multi-backend.md#connection-aware-rendering)。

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

**用戶端（client）** 公開了全域範圍的快取操作；`QueryCache`（透過 `client.getQueryCache()` 取得）則公開了針對個別鍵值的讀取與寫入操作。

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
| ---- | ---- |
| `invalidateQueries(filters?)` | 將符合條件的查詢標記為過時；已訂閱的元件會重新擷取 |
| `removeQueries(filters?)` | 從快取中移除符合條件的查詢 |
| `cancelQueries(filters?)` | 中止進行中且符合條件的查詢 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 在不算繪的情況下預先載入快取（會與進行中的請求去重複；當讀取佇列已滿時略過） |
| `resetQueryScope()` / `getQueryScopeRevision()` | 清除查詢與變更快取，並遞增範圍修訂版號，使 `<NetronProvider>` 在不重新連線的情況下重新掛載觀察者 |
| `clear()` | 清除所有快取資料 |
| `getQueryCache()` / `getMutationCache()` | 取得底層快取（`getQueryCache().getReadStats()` 會回傳彙總的讀取准許計數器） |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | 直接讀取或以函式更新快取資料（會發出 `'queryUpdated'`） |
| `getQueryState(queryKey)` | 讀取查詢的完整狀態 |
| `dehydrate()` / `hydrate(state)` | 伺服器端算繪（SSR，見下文） |

`QueryCache` 方法（用於在 `onMutate` 中直接讀取與寫入）：

| 方法 | 效果 |
| ---- | ---- |
| `get(queryKey)` | 不建立訂閱直接讀取快取資料 |
| `set(queryKey, data, staleTime?)` | 寫入快取 |
| `invalidate(queryKey)` | 將單一鍵值標記為過時 |
| `remove(queryKey)` | 移除單一鍵值 |
| `findAll(filters?)` | 列出符合條件的查詢 |
| `cancelAll(filters?)` | 中止進行中且符合條件的查詢 |
| `subscribe(queryKey, observer, cacheTime?)` | 低階變更訂閱 |

篩選條件是一個 `QueryFilters` 物件——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`——**而非**單純的鍵值陣列。預設行為為部分鍵值比對：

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

`client.dehydrate()` 與 `client.hydrate(dehydratedState)` 可直接運作，無需額外的 SSR 旗標（`ssr.enabled` 目前未使用，且 `ssr.dehydrateTimeout` 尚未實作）。將 `dehydratedState` 傳遞給 `<NetronProvider>` 後，`useHydration()` 便會公開注水（hydration）旗標，供必須在首次算繪時避免注水不一致（hydration mismatch）的元件使用。`<NetronProvider>` 亦會防範在初始算繪與 effect 執行之間發生的查詢範圍變更對 `dehydratedState` 注水造成影響，避免在身分驗證或範圍重設後套用過時的 SSR 資料。

## 狀態管理 {#state-management}

`netron-react` **不**隨附通用狀態管理函式庫。（早期未匯出的 `state/` atom 模組已移除——目前不存在 `@omnitron-dev/netron-react/state` 子路徑。）對於本機 UI 狀態，請使用 React 自身的原語；對於應用程式層級的 store，建議優先使用來自 `@omnitron-dev/prism/state` 的 Prism `createPrismStore` / `createPersistedStore`（具備版本感知的持久化機制）。伺服器狀態應存放於查詢快取中，而非獨立的 store。

## 開發者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **僅具骨架，尚未算繪畫面。** `NetronDevtools` 目前只是一個算繪 `null` 的預留位置（完整面板實作尚待完成）。`/devtools` 子路徑亦匯出了日誌輔助函式（`setLogger`、`getLogger`、`setLogLevel`、`log`）以及 `DevToolsConfig` 型別。目前請勿依賴視覺化的開發者工具面板。

## 測試 {#testing}

`@omnitron-dev/netron-react/test` 隨附了記憶體內測試提供者（in-memory test provider）與模擬（mock）輔助函式（無需實際的 WebSocket／fetch）：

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

`TestNetronProvider` 接受 `testConfig`（據此建立用戶端）或您自行透過 `createTestClient` 建立的 `client`——不存在 `services` prop。模擬項目會根據 `service.method` 配對進行比對，並以**靜態**的 `response` 或拋出的 `error` 回應；`delay` 為個別模擬的設定，而 `defaultDelay` 則是預設的備用延遲時間。此處不支援每次呼叫的函式形式，因此若模擬的回應必須依據引數而定，應放入手動建立的用戶端中，而非此處。

`createMockService<T>(implementations)` 是一個獨立的工具，僅接受**一個**引數——即包含方法實作的物件（可為動態實作）。它會回傳一個單純的虛設（stub）物件，用於注入到預期服務執行個體的位置；它不會向提供者註冊任何內容。

針對 hooks，`createWrapper(client?, testConfig?)` 會回傳一個包裝相同提供者的 `renderHook` wrapper。

同時亦有匯出：`createTestClient`、查詢輔助函式 `waitForQuery` / `createQueryKey`、斷言輔助函式 `expectLoading` / `expectSuccess` / `expectError`，以及計時器公用程式 `advanceTimersAndFlush` / `nextTick`。

## 子路徑 {#subpaths}

此套件僅公開以下這些進入點：

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 根進入點 — 用戶端、Provider、所有 hooks（`useSensitiveQuery`、`SensitiveQueryOptions`）、`QueryRead`、`QueryObserverOptions`、`SubscriptionStatus`、`SubscriptionGap`、`SubscriptionObserver`、`SubscriptionReading`、快取類別（`QueryCapacityError`、`QueryLimits`）、多後端、context hooks |
| `@omnitron-dev/netron-react/hooks` | 獨立的 hooks（`useQuery`、`useSensitiveQuery`、`useMutation` 等） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、鍵值公用程式 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守衛元件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（預留佔位）+ 記錄輔助函式 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、測試公用程式 |

`NetronReactClient`、`MultiBackendProvider`、多後端 hooks 與 `useService` 全部都位於**根**進入點 — 沒有 `/core`、`/service`、`/multi-backend` 或 `/state` 子路徑。

## 最佳實踐 {#best-practices}

- **優先使用 `useService` 而非原始的 `useQuery`。** 型別會從介面自動推導傳遞，重構更安全。
- **每個後端對應一個用戶端。** 將其視為長生命週期的單例 — 在渲染時重新建立會破壞快取與連線。
- **使用合理範圍內最廣泛的篩選條件進行失效處理。** 會影響多個檢視的變更操作，應該以最廣泛的共用前綴呼叫 `invalidateQueries({ queryKey })`。
- **使用 `select` 擷取資料片段。** 當僅有部分 `data` 變更時，可減少重新渲染。
- 在分頁／篩選時使用 **`keepPreviousData`**，避免 UI 在切換鍵值期間閃現空白。
- 使用**樂觀更新**以獲得即時回饋；在 `onError` 中回滾；在 `onSettled` 中使快取失效。
- 使用 **`enabled: false`** 處理條件式查詢 — 這比在元件中提早返回更佳（能保留快取與 hook 呼叫順序）。

## 反模式 {#anti-patterns}

- **在迴圈或條件式中呼叫 `useQuery`。** 違反 React hooks 規則 — 針對動態集合請改用 `useQueries`。
- **將查詢結果儲存在元件狀態中。** 這會破壞快取共用機制；請直接從快取讀取。
- **嘗試尋找 `useSuspenseQuery` hook。** 此 hook 並不存在 — 請將 `suspense: true` 傳入 `useQuery`。
- **將單純的鍵值陣列傳入 `invalidateQueries`。** 它接受的是 `QueryFilters` 物件：`{ queryKey: [...] }`。
- **在 provider 重試機制之上再加入自訂重試。** 雙重重試會放大失敗時的負載。
- **在每個路由都掛載 `<MultiBackendProvider>`。** 它是應用程式層級的狀態 — 請在根節點掛載一次即可。
- **當伺服器會發送事件時，仍使用輪詢而非 `useSubscription`。** 訂閱機制成本更低且反應更即時。

## 延伸閱讀 {#see-also}

- [netron-browser](./browser.md) — 底層傳輸層
- [快取機制](./caching.md) — 快取內部運作與失效處理
- [SSR](./ssr.md) — 伺服器端渲染與 hydration
- [測試](./testing.md) — 測試用 provider 與模擬物件
- [多後端](./multi-backend.md) — 多伺服器路由
- [Prism](../prism/index.md) — 與這些 hooks 搭配使用的 UI 元件
- [前端概觀](../overview.md) — 三大套件的整體架構
