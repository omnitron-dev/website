---
sidebar_position: 4
id: "zh-tw/frontend/netron/react"
slug: "/zh-tw/docs/frontend/netron/react"
title: "netron-react React 綁定"
description: "適用於 Netron RPC 的正式環境級 React 綁定 —— 型別安全 Hooks、多後端支援與身分驗證。"
locale: "zh-tw"
canonicalId: "frontend/netron/react"
canonicalSha256: "22a15d53de67f7b4"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` 是建立在 [netron-browser](./browser.md) 之上的**選用 React 層**，提供 React 18+ / 19 綁定功能：包含用於查詢（queries）、異動（mutations）、訂閱（subscriptions）與無限查詢（infinite queries）的型別安全 Hooks；查詢與異動快取；多後端支援；具備路由守衛的身分驗證系統；以及開發者工具鷹架。

> **僅在您的前端使用 React 時安裝此套件。** 若使用 Vue / Svelte / Solid / Angular / Lit / 原生 JS，請直接使用 [`netron-browser`](./browser.md)，並以您框架的響應式原語（reactivity primitives）包裝呼叫。
>
> **請勿與伺服端 Netron 混淆**：位於 `@omnitron-dev/titan/netron` 的套件屬於 Titan 框架的一部分。本套件是透過 `netron-browser` 來消費伺服端服務。

在 React Server Component 應用程式中，請於繪製 Provider 的用戶端元件內建立 Netron 用戶端。已發佈套件的根目錄、Hooks、身分驗證及 React 測試進入點皆保留了用戶端指令（client directive）。伺服端程式碼可以直接匯入 `@omnitron-dev/netron-react/cache`。

已針對 `packages/netron-react/src/` 完成驗證（三個查詢 Hooks 之間的資料層保持一致；無外部資料擷取相依套件）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` 為同伴相依套件（peer dependency）—— 請同時安裝兩者。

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

`new NetronReactClient(config)` 與 `createNetronClient(config)` 工廠函式會傳回相同的 React 用戶端。若端點設有 Netron WebSocket 監聽器，請使用 `'websocket'`。僅限 React 使用的 `'auto'` 預設值會在伺服端初始化 HTTP；而在瀏覽器中，它必須先完成 WebSocket 交握（handshake）後才會初始化 HTTP。請參閱[傳輸層選擇](./transports.md#react-transport-selection)。

> 設定欄位名稱必須完全相符：是 `cacheTime`（而非 `gcTime`），且 `retry` 接受純數字**或** `RetryConfig` 物件（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）—— 沒有 `maxAttempts` 欄位。`defaults` 是扁平物件，而非 `{ queryOptions: … }`。

## Hooks 一覽 {#hooks-at-a-glance}

| Hook | 形式 | 用途 |
| ---- | ---- | ---- |
| `useQuery` | 獨立或代理 | 從服務方法進行具快取機制的資料擷取 |
| `useMutation` | 獨立或代理 | 具備快取失效與樂觀更新的異動呼叫 |
| `useInfiniteQuery` | 獨立 | 分頁／游標式查詢 |
| `useQueries` | 獨立 | 平行查詢 —— 一次執行多個查詢，支援選用的 `combine` |
| `useSubscription` | 獨立 | 同步至 React 狀態的即時事件訂閱 |
| `useService` | — | 具各方法 `.call` / `.useQuery` / `.useMutation` 的型別化服務代理 |
| `createServiceHook` | — | 預先綁定服務名稱的柯里化 `useService` |

以及情境（Context）Hooks：

| Hook | 用途 |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | 從情境存取原始用戶端 |
| `useNetronConnection` | 響應式連線狀態 |
| `useDefaults` | 讀取 Provider 層級的預設設定 |
| `useHydration` | SSR 水合（hydration）狀態 |

> **代理形式與獨立形式。** `useService` 代理為每個方法公開 `.call`、`.useQuery` 與 `.useMutation`。`useInfiniteQuery`、`useQueries` 與 `useSubscription` 則是**獨立 Hooks** —— 它們不是代理上的方法，請直接呼叫並自行建構 `queryKey` / `queryFn`（或 `event`）。

## `useQuery` —— 核心主力 Hook {#usequery--the-workhorse}

透過型別化代理呼叫（建議方式 —— 傳入位置參數陣列，選項可省略 `queryKey`/`queryFn`，因為代理會自動提供）：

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

獨立形式 —— 需自行提供 `queryKey` 與 `queryFn`：

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

傳回值內容（`QueryResult<T>`）：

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

在代理形式中，快取鍵為 `[service, method, ...args]`。兩個呼叫相同查詢的元件會共用資料；只要執行一次快取失效，兩者皆會重新整理。在獨立形式中，則由您直接提供 `queryKey`。

### `keepPreviousData` {#keeppreviousdata}

當 `queryKey` 變更時（分頁切換、篩選條件調整、切換選取項目），在新資料載入期間繼續顯示前一個鍵的資料，而非直接清空進入載入狀態。延續顯示的畫面會標記為 `isPreviousData: true`：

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

一旦新的快取鍵解析完成，`isPreviousData` 就會恢復為 `false`。`useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢皆支援此選項。

## `useMutation` —— 寫入操作 {#usemutation--for-writes}

透過代理呼叫（系統會自動提供 `mutationFn`；`mutate` 的引數即為該服務方法的引數）：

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
| `mutate(variables)` | 射後不理（Fire-and-forget）的異動呼叫 |
| `mutateAsync(variables)` | 傳回包含結果的 `Promise` |
| `isLoading` | 目前是否正在執行（**並非** `isPending`） |
| `isIdle` / `isSuccess` / `isError` | 狀態旗標 |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 執行結果、錯誤物件、最後傳入的變數 |
| `context` | 由 `onMutate` 傳回的內容值 |
| `reset()` | 將狀態清除並重設為 idle |

選項包含：`mutationFn`（僅限獨立形式）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`，以及 `invalidateQueries: QueryKey[]`（於成功時使指定查詢失效）。

### 樂觀更新 {#optimistic-updates}

可透過 `client.getQueryCache()` 取得快取以直接讀取／寫入（`get` / `set`），而用戶端本身也公開了 `*Queries` 輔助方法（`cancelQueries`、`invalidateQueries`）：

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

## `useSubscription` —— 即時資料 {#usesubscription--live-data}

`useSubscription` 是一個**獨立且基於事件的** Hook（它並非服務代理上的方法）。用於訂閱透過 WebSocket 傳送的具名伺服端事件：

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

`SubscriptionResult` 包含：`data`（最新項目）、`history`（已接收的項目，上限為 100 筆）、`isConnected`、`isSubscribed`、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。選項包含：`event`（必填）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onError`、`onConnect`、`onDisconnect`。React 訂閱管理員會在 WebSocket 重新連線後自動重新註冊事件；若有遺漏的事件，請從服務的游標或取得新的快照（snapshot）來復原。

## `useInfiniteQuery` —— 分頁查詢 {#useinfinitequery--pagination}

獨立 Hook。請提供 `queryKey`、接收具型別 `pageParam` 的 `queryFn`、`getNextPageParam` 與 `initialPageParam`：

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

`InfiniteQueryResult` 包含：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`refetch()`。選項亦支援 `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError`，以及 `suspense`、`useErrorBoundary` 與 `keepPreviousData`（語意與 `useQuery` 相同）。

> 無限查詢相關型別（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）皆已從套件根目錄匯出。

## `useQueries` —— 平行讀取 {#usequeries--parallel-reads}

獨立 Hook。每個項目都必須是**完整的查詢設定**（`queryKey` + `queryFn` 及任何個別查詢選項）—— 而非 `{ service, method, args }` 結構。選用的 `combine` 函式可將結果歸約為自訂值：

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

每個項目皆為 `QueryObserverResult<T>`（與 `QueryResult` 結構相同，包含 `isPreviousData`）；所有查詢皆會平行觸發。`suspense`、`useErrorBoundary` 與 `keepPreviousData` 皆會依**個別查詢**生效。

## Suspense 與錯誤邊界 {#suspense--error-boundaries}

套件中**沒有** `useSuspenseQuery` Hook。Suspense 是現有 Hooks 上的一個**選項** —— 設定 `suspense: true` 會讓 Hook 在擷取進行中時擲出請求，使最近的 `<Suspense>` 邊界顯示其後備（fallback）介面，直到資料解析完成：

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

`useErrorBoundary` 會將查詢錯誤重新擲出至最近的 React 錯誤邊界，而不是透過 `error` 屬性傳回。它接受布林值或述詞函式 `(error) => boolean` 以進行選擇性上報：

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

`suspense` 與 `useErrorBoundary` 皆支援於 `useQuery`、`useInfiniteQuery` 以及 `useQueries` 中的個別查詢。（當啟用 `suspense` 時，查詢錯誤會自動升級並交由錯誤邊界處理。）

## `useService` —— 型別化代理 {#useservice--typed-proxy}

建議使用的進入點。會傳回一個代理物件，其中每個方法皆公開 `.call`、`.useQuery` 與 `.useMutation`：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型別會直接從匯入的介面流向呼叫端 —— 無須進行結構描述同步、無須程式碼產生（codegen），也不會發生型別結構偏移。（`useInfiniteQuery`、`useQueries` 與 `useSubscription` 為獨立 Hooks —— 請參閱各自章節。）

### 自訂服務 Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` 是預先綁定服務名稱的柯里化 `useService` —— 當多個元件需要存取同一項服務時非常實用。

## 身分驗證 {#authentication}

`@omnitron-dev/netron-react/auth` 提供身分驗證情境與路由守衛。請使用 `config` 區塊與實際執行登入的 `onLogin` 處理常式（例如執行您的 Netron 驗證核心任務）來設定 Provider，並傳回 `AuthResult`：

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

`useAuth()` 會傳回 `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`。（`useUser`、`useIsAuthenticated` 與 `useAuthRequired` 則為便利型選擇器 Hooks。）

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

已匯出的守衛元件：`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`。

## 多後端支援 {#multi-backend-support}

當應用程式需要與多個 Netron 伺服器通訊時 —— 例如一個負責身分驗證、一個負責媒體、一個負責分析 —— 請搭配使用 `createMultiBackendClient`（來自 **netron-browser**）與 `MultiBackendProvider`：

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

`MultiBackendClientOptions` 亦接受 `defaultBackend` 與 `shared` 區塊（套用至所有後端的逾時／標頭／驗證設定）；`routing` 則支援 `patterns` 與明確的 `services` 對應表。

### 後端感知 Hooks {#backend-aware-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 依名稱取得具型別的後端用戶端 |
| `useBackendConnectionState(name)` | 取得指定後端的連線狀態 |
| `useBackendService(backend, service)` | 從特定後端取得具型別的服務代理 |
| `useBackendQuery(backend, query)` | 針對特定後端執行查詢 |
| `useBackendMutation(backend, mutation)` | 針對特定後端執行異動 |
| `useAllBackendsConnected()` | 若且唯若所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 若至少有一個後端已連線時為 true |

### 後端感知元件 {#backend-aware-components}

請參閱[連線狀態感知繪製](./multi-backend.md#connection-aware-rendering)，了解單一具名後端、一組必要後端以及容錯移轉配對的運作範例。

## 連線狀態感知繪製（單一後端） {#connection-aware-rendering-single-backend}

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

**用戶端（client）** 提供大範圍的快取操作；`QueryCache`（透過 `client.getQueryCache()` 取得）則提供針對單一鍵值的讀寫操作。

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

| 方法 | 作用 |
| ------ | ------ |
| `invalidateQueries(filters?)` | 將符合條件的查詢標記為過時（stale）；已訂閱的元件會重新擷取資料 |
| `removeQueries(filters?)` | 從快取中移除符合條件的查詢 |
| `cancelQueries(filters?)` | 中止進行中且符合條件的查詢 |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | 在不進行算繪的情況下預熱快取（會與進行中的請求去重複） |
| `clear()` | 清除所有快取資料 |
| `getQueryCache()` / `getMutationCache()` | 取得底層快取實例 |
| `getQueryState(queryKey)` | 讀取查詢的完整狀態 |
| `dehydrate()` / `hydrate(state)` | SSR 用途（請見下文） |

`QueryCache` 方法（用於在 `onMutate` 中直接讀寫）：

| 方法 | 作用 |
| ------ | ------ |
| `get(queryKey)` | 在不訂閱的情況下讀取快取資料 |
| `set(queryKey, data, staleTime?)` | 寫入快取 |
| `invalidate(queryKey)` | 將單一鍵值標記為過時 |
| `remove(queryKey)` | 移除單一鍵值 |
| `findAll(filters?)` | 列出符合條件的查詢 |
| `cancelAll(filters?)` | 中止符合條件且進行中的查詢 |
| `subscribe(queryKey, observer, cacheTime?)` | 底層變更訂閱 |

篩選條件（filters）為 `QueryFilters` 物件——`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`——**而非**單純的鍵值陣列。預設採用部分鍵值比對（partial key matching）：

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

在用戶端設定中指定 `ssr: { enabled: true, dehydrateTimeout? }` 以啟用 SSR 模式。`useHydration()` 會公開水合（hydration）旗標，供必須在首次算繪時避免水合不一致（hydration mismatch）的元件使用。

## 狀態管理 {#state-management}

`netron-react` **並未** 內建通用的狀態管理函式庫。（早期未匯出的 `state/` atom 模組已經移除——目前已無 `@omnitron-dev/netron-react/state` 子路徑。）對於區域 UI 狀態，請使用 React 原生的基礎功能；對於應用程式層級的 store，建議使用 `@omnitron-dev/prism/state` 所提供的 Prism `createPrismStore` / `createPersistedStore`（支援版本感知的持久化機制）。伺服器狀態（server state）應存放在查詢快取中，而非獨立的 store。

## 開發者工具 {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **僅建置骨架，尚未實作算繪。** `NetronDevtools` 目前僅為預留位置，會算繪為 `null`（完整面板實作尚待完成）。`/devtools` 子路徑亦匯出了日誌記錄輔助函式（`setLogger`、`getLogger`、`setLogLevel`、`log`）以及 `DevToolsConfig` 型別。請勿依賴視覺化的開發者工具面板。

## 測試 {#testing}

`@omnitron-dev/netron-react/test` 提供了記憶體內的測試 Provider 與模擬（mock）輔助函式（無須真實的 WebSocket / fetch）：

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

`TestNetronProvider` 接受 `testConfig`（會據此建立用戶端），或接收您自行以 `createTestClient` 建立的 `client`——它沒有 `services` prop。Mock 會依據 `service.method` 配對進行比對，並以**靜態**的 `response` 或擲出 `error` 回應；`delay` 為個別 mock 的設定，`defaultDelay` 則為預設值。目前不支援依每次呼叫傳入函式的形式，因此若模擬回應必須依據參數動態決定，應在手動建立的用戶端中處理，而非使用此設定。

`createMockService<T>(implementations)` 是另一個獨立工具，只接受**一個**參數——包含各方法實作的物件，且實作內容可為動態。它會回傳一個單純的 stub 物件，用於注入在預期傳入服務實例的位置；它不會向 Provider 註冊任何內容。

針對 hook 的測試，`createWrapper(client?, testConfig?)` 會回傳一個包裹相同 Provider 的 `renderHook` wrapper。

此外亦匯出了：`createTestClient`、查詢輔助函式 `waitForQuery` / `createQueryKey`、斷言輔助函式 `expectLoading` / `expectSuccess` / `expectError`，以及計時器公用程式 `advanceTimersAndFlush` / `nextTick`。

## 子路徑 {#subpaths}

此套件明確公開了以下進入點：

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | 根目錄 — 用戶端、Provider、所有 hook、快取類別、多後端、context hook |
| `@omnitron-dev/netron-react/hooks` | 獨立匯出的 hook（`useQuery`、`useMutation` 等） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、鍵值公用程式 |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、守衛元件（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（預留位置）＋ 日誌記錄輔助函式 |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、測試公用程式 |

`NetronReactClient`、`MultiBackendProvider`、多後端 hook 以及 `useService` 全都位於**根目錄**進入點——並不存在 `/core`、`/service`、`/multi-backend` 或 `/state` 子路徑。

## 最佳實務 {#best-practices}

- **優先使用 `useService` 而非直接使用原始 `useQuery`。** 型別會從介面自動推導流轉，重構時更安全。
- **每個後端配置一個用戶端。** 將其視為長生命週期的單例（singleton）——在算繪期間重新建立會摧毀快取與連線。
- **使用範圍最廣且合理的篩選條件進行失效（invalidate）。** 會影響多個檢視畫面的異動（mutation），應在最廣的共用前綴上呼叫 `invalidateQueries({ queryKey })`。
- **使用 `select` 擷取所需片段。** 當僅有部分 `data` 變更時，可減少不必要的重新算繪。
- **搭配 `keepPreviousData`** 進行分頁或篩選，使 UI 在切換鍵值之間不會閃現空白畫面。
- **使用樂觀更新（optimistic updates）** 以提供即時回饋；在 `onError` 中回滾，並在 `onSettled` 中使其失效。
- **使用 `enabled: false`** 處理條件式查詢——這比在元件中提早回傳（early return）更好（能保留快取與 hook 呼叫順序）。

## 反模式 {#anti-patterns}

- **在迴圈或條件判斷式內呼叫 `useQuery`。** 這違反 React hooks 規則——動態數量的查詢請改用 `useQueries`。
- **將查詢結果存入元件狀態。** 這會破壞快取共享機制；請改為直接從快取讀取。
- **試圖尋找 `useSuspenseQuery` hook。** 此 hook 並不存在——請改為將 `suspense: true` 傳遞給 `useQuery`。
- **將單純的鍵值陣列傳遞給 `invalidateQueries`。** 它接受的是 `QueryFilters` 物件：`{ queryKey: [...] }`。
- **在 Provider 的重試機制之上再自訂重試。** 重複疊加的重試會放大失敗時的負載。
- **在每個路由掛載 `<MultiBackendProvider>`。** 它是應用程式層級的狀態——請在根目錄掛載一次即可。
- **在伺服器會主動推送事件時仍使用輪詢而非 `useSubscription`。** 訂閱機制成本更低且反應更即時。

## 延伸閱讀 {#see-also}

- [netron-browser](./browser.md) — 底層傳輸層
- [快取](./caching.md) — 快取內部運作與失效機制
- [SSR](./ssr.md) — 伺服器端算繪與水合
- [測試](./testing.md) — 測試 Provider 與 mock 工具
- [多後端](./multi-backend.md) — 多伺服器路由
- [Prism](../prism/index.md) — 與這些 hook 搭配使用的 UI 元件
- [前端概觀](../overview.md) — 三大套件的整體架構圖
