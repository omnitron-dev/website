---
sidebar_position: 8
id: "zh-tw/frontend/netron/multi-backend"
slug: "/zh-tw/docs/frontend/netron/multi-backend"
title: "多後端"
description: "單一前端連接多個 Netron 伺服器 — 路由、Hook 與元件。"
locale: "zh-tw"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# 多後端 {#multi-backend}

當應用程式需要與多個 Netron 後端通訊時（這在扇出架構中相當常見），請為所有後端建立一個用戶端並交給 `MultiBackendProvider`。

從這個用戶端的設計形態可以推導出兩項特點，在看範例前值得先了解。各個後端位於**同一個 `baseUrl` 下，透過路徑區隔** — 例如閘道器底下的 `/auth`、`/media`、`/streams`，而不是每個主機名稱各自對應一個用戶端。此外，Provider 本身並不負責建立用戶端，而是接收由你建立的用戶端；這也是為什麼同一個用戶端可以在 React 之外的環境（例如 Worker、SSR 流程或測試）中直接使用，無需第二份設定。

## 設定 {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

字串模式是依**前綴**比對，而非 glob — 請參閱[路由模式](#routing-patterns)。沒有符合任何模式的呼叫會送往 `defaultBackend`，而不會擲出錯誤。

## 預設後端 {#default-backend}

`defaultBackend` 是所有未匹配路由的請求最終導向的目的地，實務上是必填的 — 若未指定，系統會使用設定中的第一個後端，這會使後備行為取決於鍵值順序。

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

所有未匹配的呼叫都會路由到 `defaultBackend`。當大部分服務位於單一後端，僅有少數服務被拆分出去時，這項設定相當實用。

## 個別後端的服務 Hook {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` 會明確指定目標後端，並繞過路由器的模式比對。當對 `useBackend` 或 `useBackendService` 傳入 `autoConnect: true` 時，若該後端已記錄連線被拒錯誤（`backendState?.error`），自動連線就會停止，以避免無限重連迴圈；在連線被拒後，請明確呼叫 `connect()` 來重試。

## 路由式 `useService` {#routed-useservice}

使用路由形式時，路由器會根據服務名稱解析出對應的後端：

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

建議採用基於路由器的寫法 — 元件不需要知道服務位於哪個後端，路由設定本身就是介面契約。

## 個別後端 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 依名稱取得具型別的後端用戶端 |
| `useBackendConnectionState(name)` | 單一後端的連線狀態 |
| `useBackendService(backend, service)` | 從指定後端取得具型別的服務 |
| `useBackendQuery(backend, query)` | 針對指定後端執行查詢 |
| `useBackendMutation(backend, mutation)` | 針對指定後端執行異動 |
| `useAllBackendsConnected()` | 僅當所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 僅當至少有一個後端已連線時為 true |
| `useMultiBackendContext()` | 完整的 Context 值（進階用途） |
| `useMultiBackendConnectionState()` | 所有後端的連線狀態 |

## 連線狀態感知渲染 {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

使用 `RequireAllBackends` 或 `RequireAnyBackend` 來檢查 Provider 中的所有後端。若只需檢查特定後端子集，請將 `backends` 和 `requireAll` 傳給 `MultiBackendConnectionAware`。當你提供未連線時的後備元件時，其子元件會在所選條件滿足後立即渲染。

## 個別後端驗證 {#per-backend-auth}

後端的 `auth` 選項可接收你已建立的 `AuthenticationClient`，或傳入 `AuthOptions` 讓用戶端自行建立一個：

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

省略 `auth` 即代表該後端不進行驗證；並不存在 `auth: false` 的寫法。

僅當多個後端接受相同的憑證時，才在它們之間共用同一個 `AuthenticationClient`。不同身分請指派各自獨立的用戶端。範例中是將權杖保存於記憶體內；若應用程式需要瀏覽器持久化儲存，請明確使用 `LocalTokenStorage` 配接器。

## 健康檢查 {#health-checks}

用戶端底層的 `BackendPool` 可以對其後端進行輪詢：`enableHealthChecks`（預設關閉）與 `healthCheckInterval`（30 秒）。這項功能提供的是**可觀測性，而非切換機制**。

程式庫內部沒有任何地方會讀取此檢查產生的旗標：`invoke(backend, service, method)` 是直接從呼叫端接收後端名稱，因此健康檢查結果不會影響任何路由決策。唯一的使用者是公開的 `getHealthyBackends()` / `getUnhealthyBackends()` 方法 — 適合用於顯示狀態指示器，也是你自行實作容錯移轉（failover）的依據。

因此，這裡沒有 `failover` 對應表、沒有 `onUnhealthy` 策略，也沒有請求佇列。呼叫已離線的後端會如同其他一般呼叫一樣失敗。

:::note{title="相同選項在伺服器端有不同的意義"}
`@omnitron-dev/titan` 的多後端確實會依據健康狀態進行路由 — 它會跳過標記為不健康的後端，並具備斷路器（circuit breaker）機制。同一份 monorepo 中的兩個套件使用了相同的選項名稱，但在瀏覽器端它不會做任何路由決策。
:::

## 共用快取 {#shared-cache}

Provider 的查詢引擎擁有一份由所有後端共用的單一 `QueryCache`，並受 `cacheOptions`（`MultiBackendQueryEngineConfig`，擴充自 `QueryLimits`，其中 `maxConcurrent` 預設為 `16`，`maxQueued` 預設為 `256`）限制。快取鍵會用來區分資料項目 — 當相同的服務名稱存在於多個後端時，請將後端名稱編碼進鍵值中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` 會訂閱 `client.onQueryScopeChange`（監看已設定的 `AuthenticationClient` 執行個體與後端設定變更），同時也接受明確的 `cacheScope?: string | number` prop 來處理應用程式層級的邊界（例如租戶、組織或權限修訂版 — 切勿傳入權杖）。當驗證範圍或 `cacheScope` 任一者變更時，Provider 會建立全新的 `MultiBackendQueryEngine`，而不會中斷或重新開啟傳輸連線（`pendingConnections` 與傳輸擁有權仍嚴格繫結於 `client`）。

跨後端快取失效 — 橋接後的用戶端會在共用快取上進行失效操作：

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## 後端集區（無 React） {#backend-pool-no-react}

適用於原生 JS / Web Worker / SSR 環境：

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

若要依名稱而非透過路由存取特定後端，`client.backend('media')` 會傳回其 `BackendClient`。底層的 `BackendPool` 僅作為登錄表（registry）使用：提供 `get(name)`、`connect(name)`、`connectAll()`，自身不包含任何路由邏輯。

`MultiBackendProvider` 接收的是同一個用戶端 — 路由邏輯位於用戶端內部，Provider 僅負責加上 React 訂閱的銜接層。這樣的職責分離正是上述用戶端無需修改即可在 Worker 或 SSR 流程中運作的原因。

## 路由模式 {#routing-patterns}

非 glob 語法。字串模式採用**前綴**比對（或完全相符）；若需要更具表達力的規則，請使用 `RegExp`。系統會依陣列順序測試各模式，並以第一個符合的規則為準 — 長度不影響優先順序。

| 模式 | 符合 | 不符合 |
| ---- | ---- | ------ |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 該確切名稱，以及任何以此開頭的名稱 | — |

在這裡，`'users.*'`、`'*.public'` 與 `'**'` 都只是普通字串：`*` 不具備任何特殊含義，因此 `'users.*'` 只會比對字面上以 `users.*…` 命名的服務。若要設定「其他所有項目」，請設定 `defaultBackend` — 那才是後備選項，會在沒有明確對應且沒有任何模式符合時套用。

解析順序：`routing.services`（精確比對，直接勝出）→ `routing.patterns`（依序比對）→ `defaultBackend`。

這裡不支援函式形式：`routing` 接收 `services` 與 `patterns`，而 `RegExp` 模式則是用來處理前綴比對無法表達情境的逃生出口。

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Prism 整合 {#prism-integration}

`@omnitron-dev/prism/netron` 直接從 `@omnitron-dev/netron-react` 重新匯出 `MultiBackendProvider`（連同 `createMultiBackendClient`、`QueryCapacityError`、`QueryLimits` 與 Netron Hook），作為與 Prism 的 UI 及驗證守衛元件並列的單一匯入介面：

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

這是一個直通式重新匯出，其行為與 `@omnitron-dev/netron-react` 的 `MultiBackendProvider` 完全相同 — 請另外掛載 `<PrismProvider>` 以取得 Prism 的主題與設定。

## 最佳實踐 {#best-practices}

- **每個應用程式只使用一個 `MultiBackendProvider`**，並掛載於根節點。
- **路由設定即為介面契約。** 元件不應該知道請求打向哪一個後端。
- **依據邏輯職責劃分後端邊界。** 不要任意拆分；僅當擴展性、擁有權或生命週期確實不同時才進行拆分。
- **共用 `AuthenticationClient`** — 在扇出架構中跨後端共用驗證用戶端。
- **使用 `RequireBackendConnection`** 保護需要特定後端運作的路由 — 快速失敗（fail-fast）的使用者體驗優於令人困惑的載入狀態。
- **在可採取應對措施的地方處理後端離線狀況。** 用戶端不會自動將請求重新路由至其他健康後端，因此必須在特定後端中斷時仍能運作的元件，需要自行實作後備處理。

## 反模式 {#anti-patterns}

- **為每個路由建立 `MultiBackendProvider`。** 這會失去連線共用與快取共享，且每次路由切換都會重新連線。
- **在扇出架構中為每個後端建立獨立的 `AuthenticationClient`。** 這會導致產生多個執行個體、權杖不一致，以及登出狀態無法同步傳播。
- **撰寫全匹配（catch-all）模式。** 這裡沒有可用的 glob 語法，且 `defaultBackend` 本身就已經是後備機制。
- **在元件中寫死後端名稱。** 請使用（路由式的）`useService`，讓元件與傳輸層保持解耦。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 單一後端的對應功能
- [驗證管理員](./auth.md) — 跨後端共用驗證
- [快取](./caching.md) — 跨後端共用快取
- [傳輸層](./transports.md) — 個別後端的傳輸設定
