---
sidebar_position: 4
id: "zh-tw/frontend/netron/react"
slug: "/zh-tw/docs/frontend/netron/react"
title: "netron-react 套件"
description: "適用於 Netron RPC 的正式環境等級 React 繫結 — 型別安全的 Hook、多後端支援與身分驗證。"
locale: "zh-tw"
canonicalId: "frontend/netron/react"
canonicalSha256: "03f0acc9acf86184"
---

# netron-react 套件 {#netron-react}

`@omnitron-dev/netron-react` 是建立於 [netron-browser](./browser.md) 之上的**選用 React 層**，提供適用於 React 18+ / 19 的繫結：用於查詢（query）、變更（mutation）、訂閱（subscription）與無限查詢的型別安全 Hook；查詢與變更快取；多後端支援；附帶路由守衛的身分驗證系統；以及開發者工具（devtools）鷹架。

> **僅在前端使用 React 時安裝。** 若為 Vue / Svelte / Solid / Angular / Lit / 原生 JS — 請直接使用 [`netron-browser`](./browser.md)，並以您的框架響應式基礎元件封裝呼叫。
>
> **請勿與位於 `@omnitron-dev/titan/netron` 的伺服器端 Netron 混淆** — 那是 Titan 框架的一部分。本套件透過 `netron-browser` 消費伺服器端服務。

在 React Server Component 應用程式中，請在負責渲染 Provider 的用戶端元件內建立 Netron 用戶端。已發佈套件中的根進入點、Hook、身分驗證與 React 測試進入點均保留了 client directive。伺服器端程式碼可以直接匯入 `@omnitron-dev/netron-react/cache`，且 CommonJS 使用者會解析到與 ESM 使用者相同的 `@omnitron-dev/netron-protocol` 匯出項目（`TitanError`、`ErrorCode`、`isRetryableError`）。

已針對 `packages/netron-react/src/` 驗證（資料層在所有三個查詢 Hook 之間保持一致；無外部資料擷取相依套件）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 為同級相依套件（peer dependency）— 請一併安裝兩者。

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

`new NetronReactClient(config)` 與 `createNetronClient(config)` 工廠函式會傳回相同的 React 用戶端。若端點具有 Netron WebSocket 接聽器，請使用 `'websocket'`。僅限 React 使用的預設值 `'auto'` 會在伺服器上初始化 HTTP；在瀏覽器中則必須先完成 WebSocket 交握，才會初始化 HTTP。請參閱[傳輸方式選擇](./transports.md#react-transport-selection)。

> 設定欄位名稱必須完全相符：欄位為 `cacheTime`（而非 `gcTime`），且 `retry` 接受純數字**或** `RetryConfig` 物件（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）— 並沒有 `maxAttempts`。`defaults` 為扁平物件，而非 `{ queryOptions: … }`。

## Hook 一覽 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ---- |
| `useQuery` | 獨立式或代理式 | 從服務方法進行快取資料擷取 |
| `useMutation` | 獨立式或代理式 | 具備快取失效與樂觀更新的變更呼叫 |
| `useInfiniteQuery` | 獨立式 | 分頁或游標型查詢 |
| `useQueries` | 獨立式 | 平行查詢 — 同時執行多個查詢，可選用 `combine` |
| `useSubscription` | 獨立式 | 同步至 React 狀態的即時事件訂閱 |
| `useService` | — | 型別化服務代理，每個方法皆提供 `.call` / `.useQuery` / `.useMutation` |
| `createServiceHook` | — | 預先綁定服務名稱的柯里化（curried）版 `useService` |

此外還有 Context Hook：

| Hook | 用途 |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | 從 Context 存取原始用戶端 |
| `useNetronConnection` | 響應式連線狀態 |
| `useDefaults` | 讀取 Provider 層級的預設值 |
| `useHydration` | SSR 注水（hydration）狀態 |

> **代理式與獨立式比較。** `useService` 代理會為每個方法公開 `.call`、`.useQuery` 與 `.useMutation`。`useInfiniteQuery`、`useQueries` 與 `useSubscription` 則為**獨立式 Hook** — 它們並非代理上的方法。請直接呼叫這些 Hook，並自行建構 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` — 核心查詢 Hook {#usequery--the-workhorse}

透過型別化代理（建議方式 — 傳入位置參數陣列，選項會省略 `queryKey`/`queryFn`，因為代理由內部提供）：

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

獨立式形式 — 自行提供 `queryKey` + `queryFn`：

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

傳回結果（`QueryResult<T>`）：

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

重試預設為 3 次，且硬性上限為 `MAX_RETRIES = 10`。若遇到不可重試的錯誤（`retryable === false`，包含 `QueryCapacityError`）、中止／取消錯誤、身分驗證失敗，或不可重試的 HTTP 狀態碼（`ErrorCode.TOO_EARLY` 與可重試狀態碼除外），重試將會立即停止。當伺服器傳回重試時間視窗（`retryAfterMs` 或 `details.retryAfter`）時，重試延遲會採用退避延遲與伺服器視窗兩者中的較大值，且若所需等待時間超過 `maxDelay` 或計時器上限（`2_147_483_647` 毫秒）則會立即拒絕。除非設定了 `refetchIntervalInBackground: true`，否則間隔輪詢會略過正在擷取中的鍵，並在隱藏分頁中暫停。

### 快取鍵 {#cache-key}

在代理形式中，快取鍵為 `[service, method, ...args]`。兩個呼叫相同查詢的元件會共用資料；一次快取失效即可重新整理兩者。在獨立式形式中，您需要直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

當 `queryKey` 變更時（分頁、篩選、切換選取項目），持續顯示前一個鍵的資料直到新鍵載入完成，而非直接空白並顯示載入狀態。沿用的渲染結果會標記為 `isPreviousData: true`：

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

一旦新鍵解析完成，`isPreviousData` 即會恢復為 `false`。此選項支援於 `useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢。跨越帳號或權限邊界時請停用 `keepPreviousData`，以免在載入未授權檢視期間顯示前一個主體的快照（請參閱[快取 — 帳號與權限邊界](./caching.md#account-and-permission-boundaries)）。

## `useMutation` — 用於寫入操作 {#usemutation--for-writes}

透過代理（會自動提供 `mutationFn`；`mutate` 的引數即為該方法的引數）：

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
| `mutate(variables)` | 射後不理（fire-and-forget）變更呼叫 |
| `mutateAsync(variables)` | 傳回結果的 `Promise` |
| `isLoading` | 目前正在執行中（**並非** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 狀態旗標 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、錯誤、最後一次的變數 |
| `context` | 從 `onMutate` 傳回的值 |
| `reset()` | 將狀態清除並重置回閒置 |

選項：`mutationFn`（僅限獨立式）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`，以及 `invalidateQueries: QueryKey[]`（於成功時使其失效）。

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

`useSubscription` 是**獨立式、事件驅動**的 Hook（它並非服務代理上的方法）。訂閱透過 WebSocket 傳送的具名伺服器事件：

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

`SubscriptionResult`：`data`（最新項目）、`history`（已接收項目，上限為 100 筆）、`isConnected`、`isSubscribed`、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。選項：`event`（必填）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onError`、`onConnect`、`onDisconnect`。React 訂閱管理員會在 WebSocket 重新連線後重新註冊事件。請透過服務的游標或全新快照來復原遺漏的事件。

## `useInfiniteQuery` — 分頁查詢 {#useinfinitequery--pagination}

獨立式 Hook。請提供 `queryKey`、接收型別化 `pageParam` 的 `queryFn`、`getNextPageParam` 以及 `initialPageParam`：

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

`InfiniteQueryResult`：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`refetch()`。選項同時支援 `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError`，以及 `suspense`、`useErrorBoundary` 與 `keepPreviousData`（語意與 `useQuery` 相同）。

> 無限查詢型別（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）均從套件根目錄匯出。

## `useQueries` — 平行讀取 {#usequeries--parallel-reads}

獨立式 Hook。每個項目皆為**完整的查詢設定**（`queryKey` + `queryFn`，加上任何個別查詢選項）— 而非 `{ service, method, args }` 的形狀。可選用的 `combine` 會將結果化簡為自訂值：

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

每個項目皆為 `QueryObserverResult<T>`（形狀與 `QueryResult` 相同，包含 `isPreviousData`）；所有查詢都會平行觸發。`suspense`、`useErrorBoundary` 與 `keepPreviousData` 皆依**個別查詢**生效。

## Suspense 與錯誤邊界 {#suspense--error-boundaries}

這裡**沒有** `useSuspenseQuery` Hook。Suspense 是現有 Hook 上的一個**選項** — `suspense: true` 會讓 Hook 拋出進行中的擷取作業，使最近的 `<Suspense>` 邊界顯示其備援介面（fallback），直到資料解析完成：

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

`useErrorBoundary` 會將查詢錯誤重新拋出至最近的 React 錯誤邊界，而非在 `error` 中傳回。它接受布林值或述詞 `(error) => boolean` 以進行選擇性上報：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense` 與 `useErrorBoundary` 皆支援於 `useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢。（當開啟 `suspense` 時，查詢錯誤會自動上報至錯誤邊界。）

## `useService` — 型別化代理 {#useservice--typed-proxy}

建議的進入點。會傳回一個代理，其中每個方法皆公開 `.call`、`.useQuery` 與 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型別直接從匯入的介面流動 — 無須結構描述同步、無須程式碼產生（codegen）、也不會產生形狀漂移。（`useInfiniteQuery`、`useQueries` 與 `useSubscription` 為獨立式 Hook — 請參閱其各自章節。）

### 自訂服務 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是預先綁定服務名稱的柯里化版 `useService` — 當多個元件需要存取相同服務時非常實用。

## 身分驗證 {#authentication}

`@omnitron-dev/netron-react/auth` 提供身分驗證 Context 與路由守衛。使用 `config` 區塊與執行實際登入作業的 `onLogin` 處理函式（例如執行您的 Netron auth core-task）設定 Provider，並傳回 `AuthResult`：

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

`useAuth()` 會傳回 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。（`useUser`、`useIsAuthenticated` 與 `useAuthRequired` 為便利選取器。）`AuthProvider` 會監聽來自 `AuthenticationClient` 的 `cross-tab-sync` 事件，並直接從 `AuthContext.roles` / `permissions` 擷取 `user.roles` 與 `user.permissions`。

### 路由守衛 {#guards}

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

當應用程式需要與多個 Netron 伺服器通訊時 — 例如一個負責身分識別、一個負責媒體、一個負責分析 — 請搭配使用 `createMultiBackendClient`（來自 **netron-browser**）與 `MultiBackendProvider`：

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

`MultiBackendClientOptions` 亦接受 `defaultBackend` 與 `shared` 區塊（套用至所有後端的逾時／標頭／身分驗證設定）；`routing` 則支援 `patterns` 與明確的 `services` 對應表。

### 後端感知 Hook {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 依名稱取得型別化的後端用戶端 |
| `useBackendConnectionState(name)` | 個別後端的連線狀態 |
| `useBackendService(backend, service)` | 來自特定後端的型別化服務 |
| `useBackendQuery(backend, query)` | 針對特定後端執行的查詢 |
| `useBackendMutation(backend, mutation)` | 針對特定後端執行的變更 |
| `useAllBackendsConnected()` | 當且僅當所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 當且僅當至少有一個後端已連線時為 true |

### 後端感知元件 {#backend-aware-components}

請參閱[連線感知渲染](./multi-backend.md#connection-aware-rendering)，取得包含單一具名後端、一組必要後端以及容錯移轉（failover）配對的完整運作範例。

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

**用戶端（client）** 公開大範圍的快取操作；`QueryCache`（透過 `client.getQueryCache()` 取得）則公開每個鍵值的讀寫操作。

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
| `invalidateQueries(filters?)` | 將符合條件的查詢標記為過期（stale）；已訂閱的元件會重新擷取 |
| `removeQueries(filters?)` | 從快取中移除符合條件的查詢 |
| `cancelQueries(filters?)` | 中止進行中且符合條件的查詢 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | 在不進行算繪的情況下預熱快取（會與進行中的請求去重複；當讀取佇列已滿時跳過） |
| `resetQueryScope()` / `getQueryScopeRevision()` | 清除查詢與變更快取並遞增作用域修訂版號，使 `<NetronProvider>` 在不重新連線的情況下重新掛載觀察者 |
| `clear()` | 清除所有內容 |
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
| `subscribe(queryKey, observer, cacheTime?)` | 底層變更訂閱 |

篩選條件為 `QueryFilters` 物件 — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — **並非**單純的鍵值陣列。預設採用部分鍵值比對：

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

在用戶端設定中設定 `ssr: { enabled: true, dehydrateTimeout? }` 以啟用 SSR 模式。`useHydration()` 會公開 hydration 旗標，供必須在首次算繪時避免 hydration 不一致的元件使用。`<NetronProvider>` 也會在初始算繪與 effect 執行之間發生查詢作用域變更時保護 `dehydratedState` 的 hydration，以避免在驗證或作用域重設後套用過期的 SSR 資料。

## 狀態管理 {#state-management}

`netron-react` **並未**附帶通用的狀態管理程式庫。（早期未匯出的 `state/` atom 模組已移除 — 並沒有 `@omnitron-dev/netron-react/state` 子路徑。）對於本機 UI 狀態，請使用 React 內建的基本功能；對於應用程式層級的 store，請優先使用來自 `@omnitron-dev/prism/state` 的 Prism `createPrismStore` / `createPersistedStore`（具備版本感知的持久化功能）。伺服器狀態應存放在查詢快取中，而非獨立的 store。

## 開發者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **僅建立架構，尚未實際算繪。** `NetronDevtools` 目前是一個會算繪 `null` 的佔位元件（完整面板實作尚待完成）。`/devtools` 子路徑亦匯出了記錄輔助函式（`setLogger`、`getLogger`、`setLogLevel`、`log`）以及 `DevToolsConfig` 型別。目前請勿依賴視覺化的開發者工具面板。

## 測試 {#testing}

`@omnitron-dev/netron-react/test` 附帶了記憶體內測試 Provider 與模擬（mock）輔助工具（不使用真實的 WebSocket / fetch）：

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

`TestNetronProvider` 接受 `testConfig`（據此建立用戶端）或您自行使用 `createTestClient` 建立的 `client` — 沒有 `services` prop。模擬項目會依據 `service.method` 配對進行比對，並回傳**靜態**的 `response` 或擲出 `error`；`delay` 為個別模擬項目設定，`defaultDelay` 則為後備值。這裡不支援逐次呼叫的函式形式，因此若模擬回應必須依據引數動態決定，應放入手動建立的用戶端中，而非使用此處的設定。

`createMockService<T>(implementations)` 是一個獨立的工具，接受**單一**引數 — 即包含方法實作的物件，該實作可以是動態的。它會回傳一個純粹的虛設（stub）物件，供您在預期傳入服務執行個體的地方注入；它不會向 Provider 註冊任何項目。

針對 hooks，`createWrapper(client?, testConfig?)` 會回傳一個包裹在相同 Provider 外的 `renderHook` 包裝函式。

同時匯出的還有：`createTestClient`、查詢輔助函式 `waitForQuery` / `createQueryKey`、斷言輔助函式 `expectLoading` / `expectSuccess` / `expectError`，以及計時器公用函式 `advanceTimersAndFlush` / `nextTick`。

## 子路徑 {#subpaths}

此套件明確公開以下進入點：

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 根進入點 — 用戶端、Provider、所有 hooks、快取類別（`QueryCapacityError`、`QueryLimits`）、多後端、context hooks |
| `@omnitron-dev/netron-react/hooks` | 獨立的 hooks（`useQuery`、`useMutation`、…） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、鍵值公用函式 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守衛元件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（佔位元件）+ 記錄輔助函式 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、測試公用函式 |

`NetronReactClient`、`MultiBackendProvider`、多後端 hooks 與 `useService` 全都位於**根**進入點上 — 並沒有 `/core`、`/service`、`/multi-backend` 或 `/state` 子路徑。

## 最佳實踐 {#best-practices}

- **優先使用 `useService` 而非直接使用 `useQuery`。** 型別會從介面自動流轉；重構也更加安全。
- **每個後端對應一個用戶端。** 請將其視為長生命週期的單例（singleton）— 在算繪期間重新建立會摧毀快取與連線。
- **使用合理範圍內最廣泛的篩選條件來使快取失效。** 會影響多個檢視畫面的變更操作應在最廣泛的共用前綴上呼叫 `invalidateQueries({ queryKey })`。
- **使用 `select` 來擷取資料片段。** 當僅有部分 `data` 變更時，可減少重新算繪次數。
- **在分頁／篩選時使用 `keepPreviousData`**，讓 UI 在切換鍵值之間不會閃爍空白畫面。
- **樂觀更新（Optimistic updates）** 可提供快速回饋；請在 `onError` 中回滾，並在 `onSettled` 中使快取失效。
- **對條件式查詢使用 `enabled: false`** — 這比在元件中提早返回（early return）更好（能保留快取與 hook 呼叫順序）。

## 反模式 {#anti-patterns}

- **在迴圈或條件判斷內呼叫 `useQuery`。** 這違反 React hooks 規則 — 動態數量的查詢請改用 `useQueries`。
- **將查詢結果儲存在元件狀態（component state）中。** 這會破壞快取共用機制；請改為直接從快取讀取。
- **尋找並使用 `useSuspenseQuery` hook。** 該 hook 並不存在 — 請將 `suspense: true` 傳遞給 `useQuery`。
- **將單純的鍵值陣列傳遞給 `invalidateQueries`。** 它接受的是 `QueryFilters` 物件：`{ queryKey: [...] }`。
- **在 Provider 的重試機制之上再自訂重試。** 雙重重試會在失敗時成倍放大負載。
- **在每個路由掛載 `<MultiBackendProvider>`。** 它是應用程式層級的狀態 — 請只在根節點掛載一次。
- **在伺服器會主動發送事件時仍使用輪詢（polling）而非 `useSubscription`。** 訂閱機制成本更低且反應更即時。

## 延伸閱讀 {#see-also}

- [netron-browser](./browser.md) — 底層傳輸層
- [快取機制](./caching.md) — 快取內部運作與失效機制
- [SSR](./ssr.md) — 伺服器端算繪與 hydration
- [測試](./testing.md) — 測試 Provider 與模擬物件
- [多後端](./multi-backend.md) — 多伺服器路由
- [Prism](../prism/index.md) — 與這些 hooks 搭配使用的 UI 元件
- [前端概覽](../overview.md) — 三大套件的整體架構
