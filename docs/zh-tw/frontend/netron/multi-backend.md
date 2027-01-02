---
sidebar_position: 8
id: "zh-tw/frontend/netron/multi-backend"
slug: "/zh-tw/docs/frontend/netron/multi-backend"
title: "多後端"
description: "單一前端對應多個 Netron 伺服器 — 路由、Hook 與元件。"
locale: "zh-tw"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# 多後端 {#multi-backend}

當應用程式需要與多個 Netron 後端通訊時（這在扇出架構中十分常見），請為所有後端建立一個用戶端，並將其傳遞給 `MultiBackendProvider`。

在進入範例之前，基於該用戶端的結構有兩件值得了解的事。後端皆位於**同一個 `baseUrl` 之下，並以路徑區分**——例如在同一個閘道器下設有 `/auth`、`/media`、`/streams`，而不是為每個主機名稱建立一個用戶端。此外，Provider 並不會自行建立用戶端：它接收的是您已建立好的用戶端，這也是為什麼同一個用戶端可以在 React 之外的環境（如 Worker、SSR 階段或測試）中直接使用，而無需第二份設定。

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

字串模式是依**前綴**比對，而非 glob——請參閱[路由模式](#routing-patterns)。沒有符合任何規則的呼叫會導向 `defaultBackend`，而不會擲出錯誤。

## 預設後端 {#default-backend}

`defaultBackend` 是所有未經路由之呼叫的落腳處，在實務上為必填項目——若未設定，系統會使用設定中的第一個後端，導致備援目標取決於鍵值順序。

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

任何未比對到的請求都會路由至 `defaultBackend`。當大多數服務位於單一後端，只有少數服務被拆分出去時，這非常實用。

## 依後端區分的服務 Hook {#per-backend-service-hooks}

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

`useBackendService(backend, service)` 會明確指定目標後端，並繞過路由器的模式比對。當傳入 `autoConnect: true` 至 `useBackend` 或 `useBackendService` 時，若該後端已記錄連線拒絕錯誤（`backendState?.error`），自動連線便會停止，以防止無限重連迴圈；若要在連線被拒後重試，請明確呼叫 `connect()`。

## 經路由的 `useService` {#routed-useservice}

`useService` 僅針對單一後端的 `<NetronProvider>` Context——在 `<MultiBackendProvider>` 內部呼叫它會失敗，因為 `MultiBackendQueryEngine` 並未公開 `invoke()`。在 `<MultiBackendProvider>` 內部，當要指定特定後端時，請使用 `useBackendService(backend, service)`（或 `useBackendQuery` / `useBackendMutation`）；或者從 `useMultiBackend().client.service<T>(name)` 取得經路由器解析的服務代理，並將其呼叫傳遞給 `useQuery` / `useMutation`：

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

透過 `client.service<T>()` 進行路由可讓元件與後端名稱保持解耦——路由設定依然是唯一的契約。

## 依後端區分的 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ------- |
| `useBackend(name)` | 依名稱取得具型別的後端用戶端 |
| `useBackendConnectionState(name)` | 單一後端的連線狀態 |
| `useBackendService(backend, service)` | 來自特定後端的具型別服務 |
| `useBackendQuery(backend, query)` | 針對特定後端的查詢 |
| `useBackendMutation(backend, mutation)` | 針對特定後端的變更操作 |
| `useAllBackendsConnected()` | 僅當所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 至少有一個後端已連線時為 true |
| `useMultiBackendContext()` / `useMultiBackend()` | 完整的 Context 值（進階用法；`useMultiBackend` 為別名；亦匯出可為 null 的安全變體 `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` 以及原始 Context `MultiBackendContext` / `MultiBackendConnectionContext`） |
| `useMultiBackendConnectionState()` | 所有後端的連線狀態 |

（`@omnitron-dev/netron-react/hooks` 亦匯出預設 Context 的 Hook 別名：`useQueryDefault`、`useQueriesDefault`、`useInfiniteQueryDefault`、`useMutationDefault`、`useSubscriptionDefault` 與 `useServiceDefault`。）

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

使用 `RequireAllBackends` 或 `RequireAnyBackend` 來檢查 Provider 中的每個後端。針對具名子集，請將 `backends` 與 `requireAll` 傳遞給 `MultiBackendConnectionAware`。當您提供未連線時的備援畫面且所選條件滿足時，其子元件就會進行渲染。

## 依後端區分的驗證 {#per-backend-auth}

後端的 `auth` 接受您已建立的 `AuthenticationClient`，或是供用戶端建立執行個體的 `AuthOptions`：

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

省略 `auth` 即代表該後端不進行驗證；這裡並沒有 `auth: false` 的寫法。

僅當多個後端接受相同憑證時，才在它們之間共用 `AuthenticationClient`；若對應不同身分，請指派各自獨立的用戶端。此範例將權杖保存在記憶體中；若應用程式需要瀏覽器持久化儲存，請使用明確的 `LocalTokenStorage` 配接器。

## 健康檢查 {#health-checks}

`BackendPool`（用戶端底層的層級）可以輪詢其後端：`enableHealthChecks`（預設關閉）與 `healthCheckInterval`（30 秒）。這項功能提供的是**可觀測性，而非自動切換**。

程式庫內部沒有任何地方會讀取產生的健康狀態旗標：`invoke(backend, service, method)` 是直接採用呼叫端傳入的後端名稱，因此健康檢查結果不會改變任何路由決策。唯一的取用者是公開的 `getHealthyBackends()` / `getUnhealthyBackends()`——這對狀態指示器很有用，也是您自行建置容錯移轉機制的切入點。

因此，這裡沒有 `failover` 對應表、沒有 `onUnhealthy` 原則，也沒有請求佇列。對已離線後端的呼叫會像其他任何呼叫一樣失敗。

### 排空具名後端 {#draining-a-named-backend}

若要在維護或汰除期間暫停傳送至特定後端的新 RPC，同時允許進行中的呼叫完成，請在啟動時設定 `draining: true`，或呼叫 `client.setBackendDraining('core', true)`，並透過 `client.getBackendStatus('core')`（`BackendAdmission`：`{ draining, inFlight }`）檢查狀態：

- 新的呼叫（包括透過先前取得的服務代理所發起的呼叫）會立即以 `TitanError`（`ErrorCode.SERVICE_UNAVAILABLE`，`details: { draining: true }`）拒絕、HTTP 驗證／網路重試會停止，且該後端會從 `getHealthyBackends()` 與 `ServiceRouter.isBackendAvailable()` 中排除。
- 具名服務**永遠不會**重新路由至另一個後端。
- `BackendPool.removeBackend` 與 `BackendPool.updateBackend` 會在等候 `destroy()` 之前立即讓先前的集區項目退役，使保留的代理無法在具有相同名稱的替換後端上重新開啟（除非提供了 `config.draining`，否則 `updateBackend` 會保留 `draining` 狀態）。

### `MultiBackendProvider` 下的 WebSocket 訂閱 {#multi-backend-subscriptions}

在 `MultiBackendProvider` 內部使用 [`useSubscription`](./react.md#usesubscription--live-data) 時，請傳入指向啟用 WebSocket 之候選後端的 `backend: '<ws-backend-name>'`（在 `MultiBackendProvider` 下為必填，在單一後端的 `NetronProvider` 下則禁止使用）。若該後端採延遲初始化，訂閱會在它首次 `connect` 時自動掛載。

:::note{title="相同選項在伺服器端有不同的含義"}
`@omnitron-dev/titan` 的多後端確實會根據健康狀態進行路由——它會略過標記為不健康的後端並具備斷路器機制。同一個 Monorepo 中兩個套件使用了相同的選項名稱，而在瀏覽器端它並不會決定任何路由行為。
:::

## 共用快取 {#shared-cache}

Provider 的查詢引擎擁有一個由所有後端共用的單一 `QueryCache`，並受 `cacheOptions`（`MultiBackendQueryEngineConfig`，擴充自 `QueryLimits`，預設 `maxConcurrent` 為 `16`、`maxQueued` 為 `256`）的限制。快取鍵會區分項目——當同一個服務名稱存在於多個後端上時，請將後端編碼進鍵值中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` 會訂閱 `client.onQueryScopeChange`（監看已設定的 `AuthenticationClient` 執行個體與後端設定變更），同時也接受明確的 `cacheScope?: string | number` 屬性來設定應用程式層級的邊界（例如租戶、組織或權限修訂版——切勿傳入權杖）。當驗證範疇或 `cacheScope` 任一發生變更時，Provider 會建立一個全新的 `MultiBackendQueryEngine`，而不會中斷連線或重新開啟傳輸連線（`pendingConnections` 與傳輸擁有權仍嚴格繫結於 `client`）。

跨後端失效——橋接後的用戶端會在共用快取上執行失效操作：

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

若要依名稱而非透過路由來存取後端，`client.backend('media')` 會傳回其 `BackendClient`。從 `@omnitron-dev/netron-browser/client/multi-backend` 匯入 `createMultiBackendClient` / `MultiBackendClient`（或從 `@omnitron-dev/netron-browser/client/backend` 匯入 `BackendClient`）會延遲載入傳輸層，因此在首次呼叫 `connect()` / `invoke()` 時僅會動態匯入已設定的 HTTP 或 WebSocket 用戶端模組，共用並行初始化程序，並在 `disconnect()` 或 `destroy()` 先執行時退役擱置中的匯入（`DOMException('Backend disconnected', 'AbortError')`）。建構函式識別在根路徑、`/client`、`/client/backend` 與 `/client/multi-backend` 之間皆保持一致。底層的 `BackendPool` 僅作為登錄檔使用：`get(name)`、`connect(name)`、`connectAll()`，本身不包含路由邏輯。

`MultiBackendProvider` 接收的正是這同一個用戶端——路由邏輯存在於用戶端中，而 Provider 則負責加上 React 訂閱的銜接層。這樣的分離正是上述用戶端能原封不動地在 Worker 或 SSR 階段中運作的原因。

## 路由模式 {#routing-patterns}

並非 glob。字串模式是依**前綴**（或完全相符）進行比對；任何更進階的表達式請使用 `RegExp`。模式會依陣列順序逐一嘗試，且最先符合者勝出——長度不列入考量。

| 模式 | 符合項目 | 不符合項目 |
| ------- | ------- | -------------- |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 完全符合該名稱，以及任何以此開頭的名稱 | — |

在這裡，`'users.*'`、`'*.public'` 與 `'**'` 都是普通字串：`*` 沒有任何特殊含義，因此 `'users.*'` 只會符合字面名稱為 `users.*…` 的服務。對於「其他所有項目」，請設定 `defaultBackend`——這就是備援目標，每當沒有明確對應且沒有任何模式符合時就會套用。

解析順序：`routing.services`（完全比對，直接勝出） → `routing.patterns`（依序比對） → `defaultBackend`。

此處沒有函式形式：`routing` 接受 `services` 與 `patterns`，而任何前綴無法表達的規則都可以透過 `RegExp` 模式作為逃生口。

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

`@omnitron-dev/prism/netron` 直接從 `@omnitron-dev/netron-react` 重新匯出 `MultiBackendProvider`（連同 `createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits` 以及 Netron Hook），作為與 Prism UI 及驗證守衛元件並列的單一匯入介面：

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

這是一個透傳式重新匯出，行為與 `@omnitron-dev/netron-react` 的 `MultiBackendProvider` 完全相同——請另行掛載 `<PrismProvider>` 以取得 Prism 主題與設定。

## 最佳實務 {#best-practices}

- **每個應用程式只使用一個 `MultiBackendProvider`**，並掛載於根節點。
- **路由設定即是契約。** 元件不應該知道自己連線到哪個後端。
- **使後端邊界符合邏輯關注點。** 不要隨意拆分；僅在擴展性／擁有權／生命週期確實不同時才拆分。
- 在扇出架構中**跨後端共用 `AuthenticationClient`**。
- 對於需要特定後端保持連線的路由，**使用 `RequireBackendConnection`**——快速失敗的使用者體驗遠勝過令人困惑的載入狀態。
- **在能夠採取行動的地方處理後端離線的情況。** 用戶端不會將請求重新路由至離開不健康後端的其他節點，因此必須在其中一個後端離線時仍能運作的元件需要自行準備備援機制。

## 反模式 {#anti-patterns}

- **為每個路由設定獨立的 `MultiBackendProvider`。** 這會失去連線共用與快取能力，並在每次路由切換時重新連線。
- 在扇出架構中**為每個後端建立各自的 `AuthenticationClient`**。這會產生多個執行個體、權杖不一致，且登出狀態無法傳播。
- **設定包羅萬象的通用模式。** 這裡沒有可供撰寫這類規則的 glob 語法，而且 `defaultBackend` 本身就已是備援機制。
- **在 `MultiBackendProvider` 內部呼叫 `useService`，或在元件中寫死後端名稱。** `useService` 僅適用於單一後端的 `<NetronProvider>`；在 `<MultiBackendProvider>` 內部，請透過 `useMultiBackend().client.service<T>(name)` 進行路由，或將後端名稱集中封裝在包裝了 `useBackendService` 的領域 Hook 中。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 單一後端對應功能
- [驗證管理器](./auth.md) — 跨後端共用驗證
- [快取](./caching.md) — 跨後端共用快取
- [傳輸層](./transports.md) — 各後端的傳輸層
