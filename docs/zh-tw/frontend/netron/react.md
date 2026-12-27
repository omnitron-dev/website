---
sidebar_position: 4
id: "zh-tw/frontend/netron/react"
slug: "/zh-tw/docs/frontend/netron/react"
title: "netron-react 套件"
description: "適用於 Netron RPC 的正式環境等級 React 繫結——提供型別安全的 Hook、多後端支援與身分驗證。"
locale: "zh-tw"
canonicalId: "frontend/netron/react"
canonicalSha256: "99d164b8eb74e245"
---

# netron-react 套件 {#netron-react}

`@omnitron-dev/netron-react` 是建立於 [netron-browser](./browser.md) 之上的**選用 React 層**。它提供適用於 React 18+ / 19 的繫結：支援查詢（query）、變更（mutation）、訂閱（subscription）與無限查詢（infinite query）的型別安全 Hook；查詢與變更快取；多後端支援；附帶路由守衛的身分驗證系統；以及開發者工具架構。

> **僅在前端使用 React 時安裝。** 若使用 Vue / Svelte / Solid / Angular / Lit / 原生 JS，請直接使用 [`netron-browser`](./browser.md)，並以該框架的響應式原語包裝呼叫。
>
> **請勿與伺服器端 Netron 混淆**（位於 `@omnitron-dev/titan/netron`）——那是 Titan 框架的一部分。本套件透過 `netron-browser` 存取伺服器。

在 React Server Component 應用程式中，請在轉譯 Provider 的用戶端元件內建立 Netron 用戶端。已發佈套件中的根進入點、Hook、身分驗證與 React 測試進入點皆保留了用戶端指令（client directive）。伺服器端程式碼可直接匯入 `@omnitron-dev/netron-react/cache`。

已針對 `packages/netron-react/src/` 驗證（資料層在所有三個查詢 Hook 間行為一致；無外部資料擷取相依套件）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 為對等相依套件（peer dependency）——兩者皆須安裝。

## Provider 設定 {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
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

`new NetronReactClient(config)` 與 `createNetronClient(config)` 工廠函式會回傳相同的 React 用戶端。對於設有 Netron WebSocket 監聽器的端點，請使用 `'websocket'`。僅限 React 的 `'auto'` 預設值會在伺服器上初始化 HTTP；在瀏覽器中則必須先完成 WebSocket 交握，才會初始化 HTTP。詳情請參閱[傳輸方式選擇](./transports.md#react-transport-selection)。

> 設定欄位名稱必須精確一致：快取時間為 `cacheTime`（而非 `gcTime`），而 `retry` 接受純數字**或** `RetryConfig` 物件（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）——沒有 `maxAttempts` 欄位。`defaults` 是扁平物件，而非 `{ queryOptions: … }`。

## Hook 一覽 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ---- |
| `useQuery` | 獨立或 Proxy | 從服務方法快取並擷取資料 |
| `useMutation` | 獨立或 Proxy | 執行具備快取失效與樂觀更新的變更呼叫 |
| `useInfiniteQuery` | 獨立 | 分頁／游標式查詢 |
| `useQueries` | 獨立 | 平行查詢——一次執行多個查詢，可選配 `combine` |
| `useSubscription` | 獨立 | 同步至 React 狀態的即時事件訂閱 |
| `useService` | — | 具有每個方法 `.call` / `.useQuery` / `.useMutation` 的型別化服務 Proxy |
| `createServiceHook` | — | 預先綁定服務名稱的柯里化 `useService` |

另有 Context Hook：

| Hook | 用途 |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | 從 Context 取得原始用戶端實例 |
| `useNetronConnection` | 響應式連線狀態 |
| `useDefaults` | 讀取 Provider 層級的預設值 |
| `useHydration` | SSR 水合（Hydration）狀態 |

> **Proxy 與獨立形式比較。** `useService` Proxy 會為每個方法公開 `.call`、`.useQuery` 與 `.useMutation`。`useInfiniteQuery`、`useQueries` 與 `useSubscription` 則是**獨立 Hook**——它們並非 Proxy 上的方法。請直接呼叫這些 Hook，並自行建構 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` — 核心查詢 Hook {#usequery--the-workhorse}

透過型別化 Proxy（建議作法——傳入位置引數陣列，選項中省略 `queryKey`/`queryFn`，因為 Proxy 會自動提供）：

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

回傳結果（`QueryResult<T>`）：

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
  refetchOnWindowFocus: true,
  refetchOnReconnect:   true,
  refetchInterval:      60_000,          // number | false
  retry:                3,               // number | boolean | RetryConfig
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

### 快取鍵 {#cache-key}

在 Proxy 形式中，快取鍵為 `[service, method, ...args]`。呼叫相同查詢的兩個元件會共用資料；只要觸發一次快取失效（invalidation），兩者皆會重新整理。在獨立形式中，則由您直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

當 `queryKey` 變更時（例如分頁、篩選、切換選取項目），可保留顯示前一個鍵值的資料，直到新鍵值載入完成，而不致於直接跳回空白的載入中狀態。沿用前次資料的轉譯結果會標記為 `isPreviousData: true`：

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

一旦新鍵值解析完成，`isPreviousData` 即會變回 `false`。`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢皆支援此選項。當跨越帳號或權限邊界時，請停用 `keepPreviousData`，以免在載入未授權檢視期間顯示前一個主體（principal）的資料快照（請參閱[快取機制 — 帳號與權限邊界](./caching.md#account-and-permission-boundaries)）。

## `useMutation` — 用於資料寫入 {#usemutation--for-writes}

透過 Proxy（`mutationFn` 會自動提供；`mutate` 的引數即為該服務方法的引數）：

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
| `data` / `error` / `variables` | 結果、錯誤與最後傳入的變數 |
| `context` | 從 `onMutate` 回傳的值 |
| `reset()` | 將狀態清除回閒置（idle） |

選項：`mutationFn`（僅限獨立形式）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`，以及 `invalidateQueries: QueryKey[]`（成功後使對應快取失效）。

### 樂觀更新 {#optimistic-updates}

可透過 `client.getQueryCache()` 直接存取快取進行讀寫（`get` / `set`），而用戶端本身亦公開了 `*Queries` 輔助函式（`cancelQueries`、`invalidateQueries`）：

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

`useSubscription` 是一個**獨立、事件驅動的** Hook（它並非服務 Proxy 上的方法）。可訂閱透過 WebSocket 傳遞的具名伺服器事件：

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

`SubscriptionResult` 包含：`data`（最新項目）、`history`（已接收的項目，上限為 100 筆）、`isConnected`、`isSubscribed`、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。選項包含：`event`（必填）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onError`、`onConnect`、`onDisconnect`。React 訂閱管理員會在 WebSocket 重新連線後自動重新註冊事件。請從服務的游標或全新快照還原漏接的事件。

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

> 無限查詢相關型別（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）皆自套件根目錄匯出。

## `useQueries` — 平行讀取 {#usequeries--parallel-reads}

獨立 Hook。每個項目都是一個**完整的查詢設定**（`queryKey` + `queryFn`，加上任何個別查詢選項）——而非 `{ service, method, args }` 結構。選用的 `combine` 函式可將結果歸納為自訂值：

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

每個項目皆為 `QueryObserverResult<T>`（結構與 `QueryResult` 相同，包含 `isPreviousData`）；所有查詢會平行觸發。`suspense`、`useErrorBoundary` 與 `keepPreviousData` 皆會**針對個別查詢**生效。

## Suspense 與錯誤邊界 {#suspense--error-boundaries}

本套件**沒有** `useSuspenseQuery` Hook。Suspense 是現有 Hook 上的**選項**——設定 `suspense: true` 會使 Hook 拋出進行中的擷取 Promise，讓最近的 `<Suspense>` 邊界顯示其備援介面，直到資料解析完成：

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

`useErrorBoundary` 會將查詢錯誤重新拋出至最近的 React 錯誤邊界，而非透過 `error` 屬性回傳。它接受布林值或述詞函式 `(error) => boolean`，以便選擇性地上報錯誤：

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢皆支援 `suspense` 與 `useErrorBoundary`。（當啟用 `suspense` 時，查詢錯誤會自動上報至錯誤邊界。）

## `useService` — 型別化 Proxy {#useservice--typed-proxy}

建議使用的進入點。會回傳一個 Proxy，其中每個方法皆公開 `.call`、`.useQuery` 與 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型別會直接從匯入的介面流出——無須結構同步、無須程式碼產生（codegen），也不會發生結構偏移（shape drift）。（`useInfiniteQuery`、`useQueries` 與 `useSubscription` 為獨立 Hook——請參閱各自章節。）

### 自訂服務 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是預先綁定服務名稱的柯里化 `useService`——當多個元件存取同一個服務時特別實用。

## 身分驗證 {#authentication}

`@omnitron-dev/netron-react/auth` 提供身分驗證 Context 與路由守衛。請使用 `config` 區塊以及負責執行實際登入（例如執行您的 Netron 驗證 core-task）並回傳 `AuthResult` 的 `onLogin` 處理常式來設定 Provider：

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint: 'OmnitronAuth.refreshSession',
          logoutEndpoint:  'OmnitronAuth.signOut',
          storage:         'local',           // 'local' | 'session' | 'memory'
          autoRefresh:     true,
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

`useAuth()` 會回傳 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。（`useUser`、`useIsAuthenticated` 與 `useAuthRequired` 為便利選取器。）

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

當應用程式需要與多個 Netron 伺服器通訊時——例如分別負責身分識別、媒體與分析的伺服器——請搭配使用 `createMultiBackendClient`（來自 **netron-browser**）與 `MultiBackendProvider`：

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

`MultiBackendClientOptions` 亦接受 `defaultBackend` 與 `shared` 區塊（套用至所有後端的逾時／標頭／驗證設定）；`routing` 支援 `patterns` 與明確的 `services` 對應表。

### 感知後端的 Hook {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 依名稱取得型別化的後端用戶端 |
| `useBackendConnectionState(name)` | 每個後端的連線狀態 |
| `useBackendService(backend, service)` | 從指定後端取得型別化服務 |
| `useBackendQuery(backend, query)` | 針對指定後端執行查詢 |
| `useBackendMutation(backend, mutation)` | 針對指定後端執行變更 |
| `useAllBackendsConnected()` | 若且唯若所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 若且唯若至少一個後端已連線時為 true |

### 感知後端的元件 {#backend-aware-components}

請參閱[感知連線狀態的轉譯](./multi-backend.md#connection-aware-rendering)，查看包含單一具名後端、一組必要後端以及容錯移轉（failover）配對的完整運作範例。

## 感知連線狀態的轉譯（單一後端） {#connection-aware-rendering-single-backend}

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

**客戶端**（client）提供大範圍的快取操作；`QueryCache`（透過 `client.getQueryCache()` 取得）則提供針對單一鍵值（per-key）的讀寫操作。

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

客戶端方法：

| 方法 | 效果 |
| ---- | ---- |
| `invalidateQueries(filters?)` | 將符合條件的查詢標記為過期；已訂閱的元件會重新擷取資料 |
| `removeQueries(filters?)` | 從快取中移除符合條件的查詢 |
| `cancelQueries(filters?)` | 中止正在進行中且符合條件的查詢 |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | 在不進行算繪的情況下預熱快取（會與進行中的請求去重複） |
| `clear()` | 清除所有快取資料 |
| `getQueryCache()` / `getMutationCache()` | 取得底層的快取實例 |
| `getQueryState(queryKey)` | 讀取查詢的完整狀態 |
| `dehydrate()` / `hydrate(state)` | SSR（請見下方說明） |

`QueryCache` 方法（用於在 `onMutate` 中直接讀寫）：

| 方法 | 效果 |
| ---- | ---- |
| `get(queryKey)` | 讀取快取資料而不建立訂閱 |
| `set(queryKey, data, staleTime?)` | 寫入資料至快取 |
| `invalidate(queryKey)` | 將單一鍵值標記為過期 |
| `remove(queryKey)` | 移除單一鍵值 |
| `findAll(filters?)` | 列出符合條件的查詢 |
| `cancelAll(filters?)` | 中止正在進行中且符合條件的查詢 |
| `subscribe(queryKey, observer, cacheTime?)` | 底層的變更訂閱機制 |

篩選條件是一個 `QueryFilters` 物件 —— `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` —— **而非**單純的鍵值陣列。預設會採用部分鍵值比對（partial key matching）：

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

若要啟用 SSR 模式，請在客戶端設定中指定 `ssr: { enabled: true, dehydrateTimeout? }`。`useHydration()` 會公開 hydration 旗標，供必須在首次算繪時避免 hydration mismatch 的元件使用。

## 狀態管理 {#state-management}

`netron-react` **並未**內建通用的狀態管理函式庫。（早期未匯出的 `state/` atom 模組已遭移除 —— 不存在 `@omnitron-dev/netron-react/state` 子路徑。）對於本機 UI 狀態，請使用 React 本身的原語；對於應用程式層級的 store，建議優先使用來自 `@omnitron-dev/prism/state` 的 Prism `createPrismStore` / `createPersistedStore`（具備版本感知的持久化機制）。伺服器狀態應該存放在查詢快取中，而非獨立的 store。

## 開發者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **已完成架構搭建，尚未實際算繪。** `NetronDevtools` 目前僅為一個會算繪 `null` 的佔位元件（完整面板實作尚待完成）。`/devtools` 子路徑亦匯出了記錄輔助函式（`setLogger`、`getLogger`、`setLogLevel`、`log`）以及 `DevToolsConfig` 型別。現階段請勿依賴視覺化的開發者工具面板。

## 測試 {#testing}

`@omnitron-dev/netron-react/test` 內建記憶體內（in-memory）測試提供者與模擬輔助工具（不會使用真實的 WebSocket / fetch）：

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

`TestNetronProvider` 接收 `testConfig`（據此建立客戶端）或您自行透過 `createTestClient` 建立的 `client` —— 並沒有 `services` prop。模擬項目是依據 `service.method` 配對進行比對，並以**靜態**的 `response` 或拋出的 `error` 回應；`delay` 為個別模擬項目的延遲設定，`defaultDelay` 則作為備援預設值。此機制不支援依每次呼叫執行函式的形式，因此若模擬回應必須取決於傳入參數，請將該邏輯實作於手動建立的客戶端中，而非放在此處。

`createMockService<T>(implementations)` 是一個獨立的工具，接收**單一**參數 —— 包含方法實作的物件，這些實作可以是動態的。它會回傳一個純 stub 物件，用於注入到預期接收服務實例的位置；它不會向提供者註冊任何內容。

針對 hooks，可使用 `createWrapper(client?, testConfig?)` 回傳一個包裝了相同提供者的 `renderHook` wrapper。

同時亦有匯出：`createTestClient`、查詢輔助函式 `waitForQuery` / `createQueryKey`、斷言輔助函式 `expectLoading` / `expectSuccess` / `expectError`，以及計時器公用函式 `advanceTimersAndFlush` / `nextTick`。

## 子路徑 {#subpaths}

此套件確切公開了以下進入點：

| 子路徑 | 內容 |
| ------ | ---- |
| `@omnitron-dev/netron-react` | 根進入點 —— 客戶端、提供者、所有 hooks、快取類別、多後端支援、context hooks |
| `@omnitron-dev/netron-react/hooks` | 獨立的 hooks（`useQuery`、`useMutation` 等） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、鍵值公用函式 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守衛元件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（佔位元件）+ 記錄輔助函式 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、測試公用函式 |

`NetronReactClient`、`MultiBackendProvider`、多後端相關 hooks 與 `useService` 全部都位於**根**進入點 —— 並不存在 `/core`、`/service`、`/multi-backend` 或 `/state` 子路徑。

## 最佳實踐 {#best-practices}

- **優先使用 `useService` 而非原始的 `useQuery`。** 型別會直接從介面推導流動；重構時更安全。
- **每個後端對應一個客戶端。** 將其視為長生命週期的單例（singleton）—— 在算繪時重新建立會銷毀快取與連線。
- **使用合理範圍內最廣泛的篩選條件進行失效處理。** 會影響多個檢視的突變（mutation），應在最廣泛的共用前綴層級呼叫 `invalidateQueries({ queryKey })`。
- **使用 `select` 擷取資料片段。** 當僅有部分 `data` 變更時，可減少不必要的重新算繪。
- **在分頁／篩選時使用 `keepPreviousData`**，避免 UI 在鍵值切換之間閃爍空白畫面。
- **使用樂觀更新**以提供即時回饋；於 `onError` 中回滾，並於 `onSettled` 中使快取失效。
- **使用 `enabled: false`** 處理條件式查詢 —— 這比在元件中提早返回（early return）更佳（可保留快取與 hook 呼叫順序）。

## 反模式 {#anti-patterns}

- **在迴圈或條件判斷內呼叫 `useQuery`。** 這違反了 React hooks 規則 —— 面對動態查詢集合時請改用 `useQueries`。
- **將查詢結果儲存於元件狀態中。** 這會破壞快取共享機制；請直接從快取讀取資料。
- **嘗試尋找 `useSuspenseQuery` hook。** 該 hook 並不存在 —— 請改為將 `suspense: true` 傳遞給 `useQuery`。
- **將單純的鍵值陣列傳遞給 `invalidateQueries`。** 它接收的是 `QueryFilters` 物件：`{ queryKey: [...] }`。
- **在提供者層級的重試機制之上額外實作自訂重試。** 雙重重試會放大失敗時的系統負載。
- **在每個路由各自掛載 `<MultiBackendProvider>`。** 它是應用程式層級的狀態 —— 請在根元件處掛載一次即可。
- **當伺服器會主動發送事件時，仍使用輪詢（polling）而非 `useSubscription`。** 訂閱機制的成本更低且反應更即時。

## 延伸閱讀 {#see-also}

- [netron-browser](./browser.md) — 底層傳輸機制
- [快取機制](./caching.md) — 快取內部實作 + 失效機制
- [SSR](./ssr.md) — 伺服器端算繪 + hydration
- [測試](./testing.md) — 測試提供者 + 模擬工具
- [多後端架構](./multi-backend.md) — 多伺服器路由
- [Prism](../prism/index.md) — 與這些 hooks 搭配使用的 UI 元件
- [前端概覽](../overview.md) — 三個套件的整體架構圖
