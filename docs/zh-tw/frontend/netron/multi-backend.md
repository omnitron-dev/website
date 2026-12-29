---
sidebar_position: 8
id: "zh-tw/frontend/netron/multi-backend"
slug: "/zh-tw/docs/frontend/netron/multi-backend"
title: "多重後端"
description: "單一前端對應多個 Netron 伺服器 — 路由、Hook 與元件。"
locale: "zh-tw"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# 多重後端 {#multi-backend}

當應用程式需要與多個 Netron 後端通訊時（這在扇出（fan-out）架構中相當常見），請為所有後端建立一個用戶端，並將它傳遞給 `MultiBackendProvider`。

從這個用戶端的結構可以看出兩件在看範例之前值得先了解的事。各後端位於**同一個 `baseUrl` 底下，並透過路徑區分**——例如在閘道器之下設有 `/auth`、`/media`、`/streams`，而不是為每個主機名稱各建立一個用戶端。此外，Provider 並不負責建立用戶端，而是接收由你建立好的實例；正因如此，同一個用戶端也能在 React 之外的環境（如 Worker、SSR 階段或測試）中使用，無須第二套設定。

## 設定 {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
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

字串模式是依**前綴**比對，而非 glob 模式——請參閱[路由模式](#routing-patterns)。未比對到任何規則的呼叫會導向 `defaultBackend`，不會拋出錯誤。

## 預設後端 {#default-backend}

`defaultBackend` 是所有未經路由之呼叫的最終去處，在實務上是必要設定——若未指定，系統會使用設定中的第一個後端，這會使後備目標取決於鍵值順序。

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

任何未比對到的請求都會路由至 `defaultBackend`。當大多數服務集中於單一後端、僅有少數服務被拆分出去時，這項設定非常實用。

## 各後端的服務 Hook {#per-backend-service-hooks}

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

`useBackendService(backend, service)` 會明確指定目標後端，並繞過路由器的模式比對。當對 `useBackend` 或 `useBackendService` 傳入 `autoConnect: true` 時，若該後端已記錄過連線拒絕錯誤（`backendState?.error`），自動連線便會停止，以防止陷入無限重連迴圈；若要在遭到拒絕後重試，請明確呼叫 `connect()`。

## 經路由的 `useService` {#routed-useservice}

使用經路由的形式時，路由器會根據服務名稱自動解析對應的後端：

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

建議使用基於路由器的寫法——元件無須知道服務位於哪一個後端，路由設定本身就是介面契約。

## 各後端專用 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 依名稱取得具型別的後端用戶端 |
| `useBackendConnectionState(name)` | 取得個別後端的連線狀態 |
| `useBackendService(backend, service)` | 從指定後端取得具型別的服務 |
| `useBackendQuery(backend, query)` | 對指定後端執行查詢 |
| `useBackendMutation(backend, mutation)` | 對指定後端執行變更操作（mutation） |
| `useAllBackendsConnected()` | 若且唯若所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 若且唯若至少有一個後端已連線時為 true |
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

使用 `RequireAllBackends` 或 `RequireAnyBackend` 來檢查 Provider 中的所有後端。若只想針對特定名稱的子集，可將 `backends` 與 `requireAll` 傳遞給 `MultiBackendConnectionAware`。當你提供了未連線時的後備內容（fallback）時，其子元件會在所選條件滿足後立即進行渲染。

## 各後端驗證 {#per-backend-auth}

後端的 `auth` 可接收你已建立好的 `AuthenticationClient`，或傳入 `AuthOptions` 讓用戶端代為建立：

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

省略 `auth` 即代表該後端不進行驗證；系統中沒有 `auth: false` 這種寫法。

僅當多個後端接受相同的憑證時，才在它們之間共用同一個 `AuthenticationClient`；若對應不同的身分識別，請分別指派獨立的用戶端。範例中是將權杖（token）保存在記憶體中；若應用程式需要瀏覽器持久化儲存，請明確使用 `LocalTokenStorage` 配接器（adapter）。

## 健康檢查 {#health-checks}

`BackendPool`（位於用戶端底層的模組）支援輪詢其管理的後端：提供 `enableHealthChecks`（預設為關閉）與 `healthCheckInterval`（30 秒）。這項功能提供的是**可觀測性，而非自動切換**。

函式庫內部不會讀取該檢查結果旗標：`invoke(backend, service, method)` 直接採用呼叫端傳入的後端名稱，因此健康檢查結果不會改變任何路由決策。僅有公開的 `getHealthyBackends()` / `getUnhealthyBackends()` 會取用此狀態——適合用來製作狀態指示器，或是作為自行實作容錯移轉（failover）的依據。

因此系統中沒有 `failover` 對應表、沒有 `onUnhealthy` 原則，也沒有請求佇列。呼叫已離線的後端時，會像其他一般呼叫一樣直接失敗。

:::note{title="相同選項在伺服器端有不同的含義"}
`@omnitron-dev/titan` 的多重後端確實會根據健康狀態進行路由——它會略過被標記為不健康的後端，並內建斷路器（circuit breaker）。同一個選項名稱，在同一個 monorepo 中的兩個套件卻有不同行為，而在瀏覽器端這個選項並不會做出任何路由決策。
:::

## 共用快取 {#shared-cache}

Provider 的查詢引擎擁有一個由所有後端共用的單一 `QueryCache`，並受 `cacheOptions`（`MultiBackendQueryEngineConfig`，擴充自 `QueryLimits`，其中 `maxConcurrent` 預設為 `16`、`maxQueued` 預設為 `256`）的限制約束。快取鍵值負責區分項目——當相同的服務名稱存在於多個後端時，請將後端名稱編碼進鍵值中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` 會訂閱 `client.onQueryScopeChange`（監看已設定的 `AuthenticationClient` 實例與後端設定變更），同時也接受明確的 `cacheScope?: string | number` prop 以標示應用程式層級的邊界（例如租戶、組織或權限版本——切勿傳入權杖）。當驗證範圍或 `cacheScope` 任一者發生變更時，Provider 會建立全新的 `MultiBackendQueryEngine`，而不會中斷或重新開啟傳輸層連線（`pendingConnections` 與傳輸層所有權仍嚴格綁定於 `client`）。

跨後端快取失效（invalidation）——經橋接的用戶端會在共用快取上進行失效操作：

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

## 後端集區（無須 React） {#backend-pool-no-react}

適用於純 JS / Web Worker / SSR 環境：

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

若要依名稱而非透過路由取得後端，可呼叫 `client.backend('media')` 來傳回其 `BackendClient`。從 `@omnitron-dev/netron-browser/client/multi-backend` 匯入 `createMultiBackendClient` / `MultiBackendClient`（或從 `@omnitron-dev/netron-browser/client/backend` 匯入 `BackendClient`）會延遲載入傳輸層，因此只有在第一次呼叫 `connect()` / `invoke()` 時，才會動態匯入所設定的 HTTP 或 WebSocket 用戶端模組；這不僅能共用並行初始化流程，若 `disconnect()` 或 `destroy()` 率先執行，也會終止待處理的匯入（拋出 `DOMException('Backend disconnected', 'AbortError')`）。建構函式的識別性（identity）在根路徑、`/client`、`/client/backend` 與 `/client/multi-backend` 之間皆保持一致。位於底層的 `BackendPool` 僅作為註冊表使用，提供 `get(name)`、`connect(name)`、`connectAll()`，本身不包含路由邏輯。

`MultiBackendProvider` 接收的正是這同一個用戶端——路由邏輯存在於用戶端中，而 Provider 僅負責加上 React 的訂閱黏合層。這種分離設計正是上述用戶端能原封不動地在 Worker 或 SSR 階段運作的原因。

## 路由模式 {#routing-patterns}

這並非 glob。字串模式是依**前綴**（或精確字串）進行比對；任何需要更高表達能力的需求，請使用 `RegExp`。模式會依陣列順序逐一嘗試，並由第一個比對成功者勝出——字串長度不具任何影響。

| 模式 | 符合項目 | 不符合項目 |
| ------- | ------- | -------------- |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 完全相符該名稱，以及任何以其開頭的名稱 | — |

在這裡，`'users.*'`、`'*.public'` 與 `'**'` 都只是普通字串：`*` 沒有任何特殊含義，因此 `'users.*'` 只會比對字面上確實以 `users.*…` 命名的服務。若要處理「其他所有情況」，請設定 `defaultBackend`——這就是後備機制，當沒有明確對應且無任何模式比對成功時就會套用。

解析順序：`routing.services`（精確比對，直接勝出） → `routing.patterns`（依序比對） → `defaultBackend`。

這裡不提供函式形式：`routing` 只接受 `services` 與 `patterns`，而 `RegExp` 模式則是當前綴比對無法滿足需求時的逃生出口（escape hatch）。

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

`@omnitron-dev/prism/netron` 直接從 `@omnitron-dev/netron-react` 重新匯出了 `MultiBackendProvider`（連同 `createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits` 與各項 Netron Hook），作為與 Prism 的 UI 及驗證守衛元件並列的單一匯入介面：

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

這是一個直通式（pass-through）的重新匯出，行為與 `@omnitron-dev/netron-react` 的 `MultiBackendProvider` 完全相同——若要使用 Prism 的佈景主題與設定，請另外掛載 `<PrismProvider>`。

## 最佳實踐 {#best-practices}

- **每個應用程式只使用一個 `MultiBackendProvider`**，並掛載於根元件。
- **路由設定即為契約。** 元件不應知悉自己正在存取哪一個後端。
- **依邏輯職責劃分後端邊界。** 切勿任意拆分；僅當擴展需求、擁有權或生命週期確實不同時才進行拆分。
- 在扇出架構中，各後端**共用同一個 `AuthenticationClient`**。
- 對於需要特定後端處於連線狀態才能進入的路由，**使用 `RequireBackendConnection`**——快速失敗的使用者體驗遠勝過令人困惑的載入狀態。
- **在能夠採取行動的地方處理後端離線狀況。** 用戶端不會自動將請求重新路由至健康的後端，因此必須在後端斷線時仍能維持運作的元件，需自行提供後備方案。

## 反模式 {#anti-patterns}

- **為每個路由掛載各自的 `MultiBackendProvider`。** 這會喪失連線共用與快取能力，且每次切換路由都會重新連線。
- 在扇出架構中**為每個後端建立獨立的 `AuthenticationClient`**。這會產生多個實例、導致權杖不一致，且登出操作無法同步傳遞。
- **撰寫包羅萬象（catch-all）的模式。** 這裡沒有可供撰寫萬用規則的 glob 語法，且 `defaultBackend` 本身就已是後備機制。
- **在元件中寫死後端名稱。** 請改用 `useService`（經路由版本），讓元件與底層傳輸設定保持解耦。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 單一後端對應項目
- [驗證管理員](./auth.md) — 跨後端共用驗證
- [快取](./caching.md) — 跨後端共用快取
- [傳輸層](./transports.md) — 各後端傳輸層設定
