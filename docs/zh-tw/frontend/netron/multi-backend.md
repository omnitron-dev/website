---
sidebar_position: 8
id: "zh-tw/frontend/netron/multi-backend"
slug: "/zh-tw/docs/frontend/netron/multi-backend"
title: "多後端"
description: "單一前端，多個 Netron 伺服器 — 路由、Hook 與元件。"
locale: "zh-tw"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# 多後端 {#multi-backend}

當應用程式需要與多個 Netron 後端通訊時（這在扇出（fan-out）架構中很常見），請為所有後端建立一個用戶端並交給 `MultiBackendProvider`。

該用戶端的設計結構有兩個特點，在查看範例之前值得先了解。各個後端位於**同一個 `baseUrl` 之下，透過路徑區分**——也就是在一個閘道器底下掛載 `/auth`、`/media`、`/streams`，而不是為每個主機名稱建立各自的用戶端。此外，Provider 不會自行建立用戶端，而是接收您所建立的用戶端實例；正因如此，同一個用戶端也能在 React 之外（例如 Worker、SSR 流程或測試環境）重複使用，無需第二份設定。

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

字串模式是依據**前綴**比對，而非 glob 語法——請參閱[路由模式](#routing-patterns)。沒有符合任何規則的呼叫會導向 `defaultBackend`，不會擲出錯誤。

## 預設後端 {#default-backend}

`defaultBackend` 是所有未經路由匹配之呼叫的最終去處，在實務上為必填項目——若未指定，系統會採用設定中的第一個後端，這會讓備援行為依賴於物件鍵的順序。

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

任何未匹配的項目都會路由至 `defaultBackend`。當大多數服務位於單一後端、僅有少數服務被拆分出去時，這非常實用。

## 各後端服務 Hook {#per-backend-service-hooks}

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

`useBackendService(backend, service)` 會明確指定目標後端，略過路由器的模式比對。當對 `useBackend` 或 `useBackendService` 傳入 `autoConnect: true` 時，若該後端已記錄連線拒絕錯誤（`backendState?.error`），自動連線便會停止，以防止無限重連迴圈；在連線被拒後，請明確呼叫 `connect()` 來重試。

## 路由式 `useService` {#routed-useservice}

使用路由形式時，路由器會根據服務名稱解析對應的後端：

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

建議使用基於路由的形式——元件不需要知道服務位於哪個後端，路由設定本身即是契約。

## 各後端 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 依名稱取得具型別的後端用戶端 |
| `useBackendConnectionState(name)` | 各後端的連線狀態 |
| `useBackendService(backend, service)` | 來自特定後端的具型別服務 |
| `useBackendQuery(backend, query)` | 針對特定後端的查詢 |
| `useBackendMutation(backend, mutation)` | 針對特定後端的變更操作 |
| `useAllBackendsConnected()` | 僅當所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 只要至少有一個後端已連線即為 true |
| `useMultiBackendContext()` / `useMultiBackend()` | 完整 Context 值（進階用法；`useMultiBackend` 為別名；同時也匯出了可為 null 的安全變體 `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` 以及原始 Context `MultiBackendContext` / `MultiBackendConnectionContext`） |
| `useMultiBackendConnectionState()` | 所有後端的連線狀態 |

（`@omnitron-dev/netron-react/hooks` 亦匯出了預設 Context 的 Hook 別名：`useQueryDefault`、`useQueriesDefault`、`useInfiniteQueryDefault`、`useMutationDefault`、`useSubscriptionDefault` 與 `useServiceDefault`。）

## 連線感知渲染 {#connection-aware-rendering}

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

使用 `RequireAllBackends` 或 `RequireAnyBackend` 可檢查 Provider 中的所有後端。若需針對具名子集檢查，請將 `backends` 與 `requireAll` 傳給 `MultiBackendConnectionAware`。當您提供未連線時的後備元件時，其子元件會在滿足所選條件後才進行渲染。

## 各後端驗證 {#per-backend-auth}

後端的 `auth` 可接受您已建立的 `AuthenticationClient`，或是供用戶端自行建立實例的 `AuthOptions`：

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

省略 `auth` 即代表該後端不進行驗證；系統中沒有 `auth: false` 選項。

僅當多個後端接受相同的憑證時，才在它們之間共用 `AuthenticationClient`。不同身分請指派各自獨立的用戶端。範例中將權杖保留在記憶體中；若應用程式需要瀏覽器持久化儲存，請明確使用 `LocalTokenStorage` 配接器。

## 健康檢查 {#health-checks}

位於用戶端底層的 `BackendPool` 可以輪詢其後端：透過 `enableHealthChecks`（預設關閉）與 `healthCheckInterval`（30 秒）設定。這項機制提供的是**可觀測性，而非自動切換**。

套件內部沒有任何程式碼會讀取此檢查產生的狀態旗標：`invoke(backend, service, method)` 直接從呼叫端取得後端名稱，因此健康檢查結果不會改變任何路由決策。唯一會讀取這些狀態的只有公開的 `getHealthyBackends()` / `getUnhealthyBackends()` 方法——這適合用來實作狀態指示器，以及讓您自行建構容錯移轉邏輯。

因此系統中沒有 `failover` 對照表、沒有 `onUnhealthy` 原則，也沒有請求佇列。對已離線的後端發起呼叫，會像其他一般呼叫一樣直接失敗。

### 排空具名後端 {#draining-a-named-backend}

若要在維護或下線期間暫停向特定後端發送新的 RPC，同時讓進行中的呼叫完成，請在啟動時設定 `draining: true` 或呼叫 `client.setBackendDraining('core', true)`，並透過 `client.getBackendStatus('core')`（`BackendAdmission`：`{ draining, inFlight }`）查看狀態：

- 新的呼叫（包括透過先前取得的服務代理所發起的呼叫）會立即以 `TitanError`（`ErrorCode.SERVICE_UNAVAILABLE`、`details: { draining: true }`）拒絕，HTTP 驗證／網路重試會停止，且該後端會從 `getHealthyBackends()` 與 `ServiceRouter.isBackendAvailable()` 中排除。
- 具名服務**永遠不會**被重新路由至其他後端。
- `removeBackend` 與 `updateBackend` 會在等待 `destroy()` 完成前立即淘汰先前的集區項目，使既有的代理參照無法在同名的替換後端上重新開啟（`updateBackend` 會保留 `draining` 狀態，除非另外提供 `config.draining`）。

### `MultiBackendProvider` 下的 WebSocket 訂閱 {#multi-backend-subscriptions}

在 `MultiBackendProvider` 中使用 [`useSubscription`](./react.md#usesubscription--live-data) 時，請傳入 `backend: '<ws-backend-name>'` 以指向啟用了 WebSocket 的後端（在 `MultiBackendProvider` 下為必填，在單一後端的 `NetronProvider` 下則禁止使用）。若該後端採用延遲初始化，訂閱會在它首次執行 `connect` 時自動掛載。

:::note{title="相同選項在伺服器端代表不同含義"}
`@omnitron-dev/titan` 的多後端機制確實會依據健康狀態進行路由——它會略過被標記為不健康的後端，並具備斷路器（circuit breaker）功能。同一個選項名稱，在同一個 Monorepo 裡的兩個套件中各有不同用途，而在瀏覽器端的這個套件中它不會做出任何路由決策。
:::

## 共用快取 {#shared-cache}

Provider 的查詢引擎擁有一份跨所有後端共用的單一 `QueryCache`，並受 `cacheOptions` 限制（`MultiBackendQueryEngineConfig`，擴充自 `QueryLimits`，其中 `maxConcurrent` 預設為 `16`，`maxQueued` 預設為 `256`）。快取鍵用於區分各個項目——當相同名稱的服務存在於多個後端時，請將後端名稱編碼進快取鍵中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` 會訂閱 `client.onQueryScopeChange`（監聽已設定的 `AuthenticationClient` 實例與後端設定變更），同時也接受明確的 `cacheScope?: string | number` 屬性作為應用程式層級的邊界（例如租戶、組織或權限版本——切勿傳入權杖）。當驗證範圍或 `cacheScope` 任一發生變更時，Provider 會建立一個全新的 `MultiBackendQueryEngine`，而不會中斷或重新開啟傳輸連線（`pendingConnections` 與傳輸層所有權仍嚴格綁定於 `client`）。

跨後端快取失效——橋接後的用戶端會對共用快取執行失效操作：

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

## 後端集區（不使用 React） {#backend-pool-no-react}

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

若要依名稱而非透過路由存取後端，`client.backend('media')` 會傳回其 `BackendClient`。從 `@omnitron-dev/netron-browser/client/multi-backend` 匯入 `createMultiBackendClient` / `MultiBackendClient`（或從 `@omnitron-dev/netron-browser/client/backend` 匯入 `BackendClient`）會延遲載入傳輸層，因此僅在首次呼叫 `connect()` / `invoke()` 時動態匯入已設定的 HTTP 或 WebSocket 用戶端模組，並共用並行初始化作業；若 `disconnect()` 或 `destroy()` 先執行，則會中止待處理的匯入（`DOMException('Backend disconnected', 'AbortError')`）。建構函式識別性在根路徑、`/client`、`/client/backend` 與 `/client/multi-backend` 之間皆保持一致。底層的 `BackendPool` 僅作為登錄表使用：提供 `get(name)`、`connect(name)`、`connectAll()`，本身不具備任何路由邏輯。

`MultiBackendProvider` 接收的是同一個用戶端——路由邏輯存在於用戶端中，而 Provider 僅負責加上 React 的訂閱黏合層。正是這樣的職責分離，使上述用戶端無需修改即可在 Worker 或 SSR 流程中運作。

## 路由模式 {#routing-patterns}

並非 glob 語法。字串模式是依**前綴**（或完全相符）進行比對；任何更富表現力的規則都應使用 `RegExp`。模式會依照陣列順序逐一嘗試，並採用第一個匹配的項目——字串長度不影響優先順序。

| 模式 | 匹配項目 | 不匹配項目 |
| ---- | -------- | ---------- |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 完全相符該名稱，以及任何以此開頭的名稱 | — |

`'users.*'`、`'*.public'` 與 `'**'` 在此僅為一般字串：`*` 沒有任何特殊意義，因此 `'users.*'` 只會匹配字面上名為 `users.*…` 的服務。至於「其餘所有項目」，請設定 `defaultBackend`——這就是後備目標，每當沒有明確對應且沒有模式匹配時便會套用。

解析順序：`routing.services`（精確匹配，直接勝出） → `routing.patterns`（依序比對） → `defaultBackend`。

這裡不支援函式形式：`routing` 接受 `services` 與 `patterns`，而任何前綴無法表達的規則，都可以透過 `RegExp` 模式作為彈性替代方案。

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

`@omnitron-dev/prism/netron` 直接從 `@omnitron-dev/netron-react` 重新匯出 `MultiBackendProvider`（連同 `createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits` 以及 Netron 的各項 Hook），與 Prism 的 UI 及驗證守衛元件整合成單一的匯入介面：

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

這是一個透傳式重新匯出，其行為與 `@omnitron-dev/netron-react` 的 `MultiBackendProvider` 完全相同——請另外掛載 `<PrismProvider>` 以提供 Prism 主題與相關設定。

## 最佳實踐 {#best-practices}

- **每個應用程式只使用一個 `MultiBackendProvider`**，並掛載於根節點。
- **路由設定即是契約。** 元件不應該知道它們呼叫的是哪個後端。
- **使後端邊界對應至邏輯職責。** 不要隨意拆分；僅在擴展性、擁有權或生命週期確實不同時才進行拆分。
- **在扇出架構中跨後端共用 `AuthenticationClient`**。
- **對需要特定後端連線的路由使用 `RequireBackendConnection`**——快速失敗（fail-fast）的使用者體驗遠勝於令人困惑的載入狀態。
- **在您能處理的層級妥善應對後端斷線狀況。** 用戶端不會將請求從不健康的後端重新導向，因此必須在某個後端停止服務時仍能維持運作的元件，需要自行實作後備方案。

## 反模式 {#anti-patterns}

- **為每個路由各自掛載 `MultiBackendProvider`。** 這會失去連線共用與快取共享效果，且每次切換路由都會重新連線。
- **在扇出架構中為每個後端配置各自的 `AuthenticationClient`。** 這會產生多個實例、導致權杖不一致，且登出狀態無法同步傳播。
- **撰寫萬用匹配模式。** 這裡沒有可供撰寫萬用規則的 glob 語法，且 `defaultBackend` 本身就已擔任後備角色。
- **在元件中寫死後端名稱。** 請使用（路由式的）`useService`，讓元件保持與傳輸層無關。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 單一後端的對應功能
- [驗證管理員](./auth.md) — 跨後端共用驗證
- [快取](./caching.md) — 跨後端共用快取
- [傳輸層](./transports.md) — 各後端的傳輸設定
