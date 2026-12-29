---
sidebar_position: 8
id: "zh-tw/frontend/netron/multi-backend"
slug: "/zh-tw/docs/frontend/netron/multi-backend"
title: "多後端架構"
description: "單一前端連接多個 Netron 伺服器 — 路由、Hook 與元件。"
locale: "zh-tw"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# 多後端架構 {#multi-backend}

當應用程式需要與多個 Netron 後端通訊時（這在扇出（fan-out）架構中相當常見），您可以為所有後端建置單一用戶端並將其傳遞給 `MultiBackendProvider`。

在看範例之前，有兩件由該用戶端結構所衍生的重要特性值得先了解。所有後端皆位於**同一個 `baseUrl` 之下，並透過路徑區隔**——亦即一個閘道器底下掛載 `/auth`、`/media`、`/streams`，而非為每個主機名稱建立獨立用戶端。此外，Provider 並不負責建置用戶端，而是接收您已建置好的實例；這也是為何同一個用戶端無需第二套設定即可在 React 以外的環境（例如 Worker、SSR 流程或測試）中直接使用。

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

字串模式是依據**前綴（prefix）**進行比對，而非 glob 語法——詳見[路由模式](#routing-patterns)。未匹配到任何規則的呼叫會導向 `defaultBackend`，而不會拋出錯誤。

## 預設後端 {#default-backend}

`defaultBackend` 是所有未路由流量的預設去處，且在實務上是必要的設定——若未指定，系統會使用設定中的第一個後端，這將導致後備行為相依於物件鍵的順序。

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

任何未匹配到的請求都會路由至 `defaultBackend`。當大多數服務集中於單一後端，僅有少數服務被拆分出去時，這項設定非常實用。

## 針對特定後端的服務 Hook {#per-backend-service-hooks}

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

`useBackendService(backend, service)` 會明確指定目標後端，略過路由器的模式比對。當傳入 `autoConnect: true` 給 `useBackend` 或 `useBackendService` 時，若該後端已經記錄了連線遭拒錯誤（`backendState?.error`），自動連線便會停止以防止無限重連迴圈；在連線遭拒後，請明確呼叫 `connect()` 以進行重試。

## 透過路由解析的 `useService` {#routed-useservice}

使用路由解析形式時，路由器會根據服務名稱自動解析對應的後端：

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

建議採用基於路由器的形式——元件無需知道服務實際位於哪個後端，路由設定本身即為合約。

## 針對特定後端的 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ------- |
| `useBackend(name)` | 依據名稱取得具型別的後端用戶端 |
| `useBackendConnectionState(name)` | 針對特定後端的連線狀態 |
| `useBackendService(backend, service)` | 從指定後端取得具型別的服務 |
| `useBackendQuery(backend, query)` | 對指定後端執行查詢 |
| `useBackendMutation(backend, mutation)` | 對指定後端執行異動（Mutation） |
| `useAllBackendsConnected()` | 僅當所有後端皆已連線時為 `true` |
| `useAnyBackendConnected()` | 僅當至少有一個後端已連線時為 `true` |
| `useMultiBackendContext()` / `useMultiBackend()` | 完整 Context 值（進階用法；`useMultiBackend` 為別名；亦匯出安全的可為空變體 `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` 以及原始 Context `MultiBackendContext` / `MultiBackendConnectionContext`） |
| `useMultiBackendConnectionState()` | 所有後端的連線狀態 |

（`@omnitron-dev/netron-react/hooks` 亦匯出預設 Context 的 Hook 別名：`useQueryDefault`、`useQueriesDefault`、`useInfiniteQueryDefault`、`useMutationDefault`、`useSubscriptionDefault` 與 `useServiceDefault`。）

## 連線感知算繪 {#connection-aware-rendering}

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

使用 `RequireAllBackends` 或 `RequireAnyBackend` 來檢查 Provider 中的所有後端。若只需檢查特定子集，請將 `backends` 與 `requireAll` 傳遞給 `MultiBackendConnectionAware`。當您提供斷線時的後備畫面（fallback）時，其子元件會在滿足所選條件後立即算繪。

## 針對特定後端的驗證 {#per-backend-auth}

後端的 `auth` 選項可接收您已建置的 `AuthenticationClient`，或是讓用戶端據此建置實例的 `AuthOptions`：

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

省略 `auth` 即代表該後端不進行驗證；系統中並無 `auth: false` 的寫法。

僅當後端接受相同憑證時，才在後端之間共用 `AuthenticationClient`；不同身分請指派各自獨立的用戶端。範例中將權杖（token）保存於記憶體中；若應用程式需要瀏覽器持久化儲存，請明確使用 `LocalTokenStorage` 配接器（adapter）。

## 健康檢查 {#health-checks}

位於用戶端底層的 `BackendPool` 可定期輪詢其後端：`enableHealthChecks`（預設關閉）與 `healthCheckInterval`（30 秒）。這項機制帶來的是**可觀測性，而非切換路由**。

套件內部不會讀取產生的健康狀態旗標：`invoke(backend, service, method)` 由呼叫端明確指定後端名稱，因此不存在可供健康檢查結果改變的路由決策。唯一的使用者是公開的 `getHealthyBackends()` / `getUnhealthyBackends()` 方法——適合用於狀態指示器，或是作為您自行實作容錯移轉（failover）的依據。

因此，套件中沒有 `failover` 對應表、沒有 `onUnhealthy` 原則，也沒有請求佇列。對已停機後端的呼叫會像其他一般呼叫一樣失敗。

:::note{title="相同選項在伺服器端有不同的含義"}
`@omnitron-dev/titan` 的多後端機制確實會依據健康狀態進行路由——它會跳過被標記為不健康的後端，並具備斷路器（circuit breaker）。在同一個 monorepo 中的兩個套件使用了相同的選項名稱，而在瀏覽器端這邊並不會做任何自動路由決策。
:::

## 共用快取 {#shared-cache}

Provider 的查詢引擎擁有單一的 `QueryCache`，由所有後端共用，並受 `cacheOptions` 限制（`MultiBackendQueryEngineConfig`，擴充自 `QueryLimits`，其中 `maxConcurrent` 預設為 `16`、`maxQueued` 預設為 `256`）。快取鍵負責區分項目——當相同的服務名稱存在於多個後端時，請將後端名稱編碼至鍵中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` 會訂閱 `client.onQueryScopeChange`（監聽已設定的 `AuthenticationClient` 實例與後端設定變更），並接受明確的 `cacheScope?: string | number` prop 用於應用程式層級的邊界區隔（例如租戶、組織或權限版本——切勿傳入權杖）。當驗證範圍或 `cacheScope` 任一者變更時，Provider 會建置全新的 `MultiBackendQueryEngine`，而不會中斷或重新開啟傳輸連線（`pendingConnections` 與傳輸擁有權仍嚴格繫結於 `client`）。

跨後端失效（invalidation）——橋接後的用戶端會在共用快取上進行失效操作：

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

若要依名稱而非路由存取後端，`client.backend('media')` 會回傳其 `BackendClient`。從 `@omnitron-dev/netron-browser/client/multi-backend` 匯入 `createMultiBackendClient` / `MultiBackendClient`（或從 `@omnitron-dev/netron-browser/client/backend` 匯入 `BackendClient`）會延遲載入傳輸層，因此僅在首次呼叫 `connect()` / `invoke()` 時動態匯入已設定的 HTTP 或 WebSocket 用戶端模組，同時共用並行初始化，且若 `disconnect()` 或 `destroy()` 先行執行，則會中止待處理的匯入（`DOMException('Backend disconnected', 'AbortError')`）。建構函式的識別性在根路徑、`/client`、`/client/backend` 與 `/client/multi-backend` 之間均保持一致。位於底層的 `BackendPool` 僅作為登錄表使用：提供 `get(name)`、`connect(name)`、`connectAll()`，本身不包含路由邏輯。

`MultiBackendProvider` 接收的正是這同一個用戶端——路由邏輯位於用戶端中，而 Provider 僅負責加上 React 的訂閱黏合層。這樣的職責分離正是上述用戶端得以在 Worker 或 SSR 流程中無需修改即可運作的原因。

## 路由模式 {#routing-patterns}

並非 glob 語法。字串模式是依據**前綴**（或完全相符）進行比對；任何更富表達力的規則請使用 `RegExp`。系統會依陣列順序逐一嘗試比對模式，並以第一個符合的規則為準——模式長度不影響優先順序。

| 模式 | 符合項目 | 不符合項目 |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 該名稱完全相符者，以及任何以其開頭的名稱 | — |

在此處，`'users.*'`、`'*.public'` 與 `'**'` 都只是一般字串：`*` 沒有特殊意義，因此 `'users.*'` 僅會匹配字面上以 `users.*…` 命名的服務。若要設定「其他所有項目」，請設定 `defaultBackend`——這就是後備目標，只要沒有明確的對應關係且無任何模式匹配時就會套用。

解析順序：`routing.services`（精確匹配，直接勝出）→ `routing.patterns`（依序比對）→ `defaultBackend`。

不提供函式形式：`routing` 僅接受 `services` 與 `patterns`，若需要前綴無法表達的規則，`RegExp` 模式便是您的彈性逃生門。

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

`@omnitron-dev/prism/netron` 直接從 `@omnitron-dev/netron-react` 重新匯出了 `MultiBackendProvider`（連同 `createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits` 以及各項 Netron Hook），作為與 Prism UI 及驗證守衛元件並列的單一匯入介面：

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

這是一個透傳（pass-through）重新匯出，其行為與 `@omnitron-dev/netron-react` 的 `MultiBackendProvider` 完全一致——請另行掛載 `<PrismProvider>` 以套用 Prism 主題與設定。

## 最佳實務 {#best-practices}

- **每個應用程式僅使用一個 `MultiBackendProvider`**，並掛載於根節點。
- **路由設定即為合約。**元件不應知道自己正在呼叫哪個後端。
- **將後端邊界對應至邏輯關注點。**切勿任意拆分；僅在擴展性、擁有權或生命週期確實不同時才進行拆分。
- **在扇出架構中跨後端共用 `AuthenticationClient`。**
- **針對需要特定後端連線的路由使用 `RequireBackendConnection`**——快速失敗（fail-fast）的使用者體驗遠勝於令人困惑的載入中狀態。
- **在有能力採取行動的地方處理後端停機。**用戶端不會將流量重新路由至其他後端來避開不健康的後端，因此必須在某個後端斷線時仍能運作的元件，需自行提供後備方案。

## 反模式 {#anti-patterns}

- **為每個路由建立獨立的 `MultiBackendProvider`。**這會喪失連線共用與快取共享的優勢，並導致每次切換路由時重新連線。
- **在扇出架構中為每個後端建立獨立的 `AuthenticationClient`。**這會產生多個實例、權杖不一致，且登出狀態無法跨後端傳遞。
- **撰寫萬用捕捉（catch-all）模式。**這裡沒有可用來撰寫萬用規則的 glob 語法，且 `defaultBackend` 本身就已經是後備機制。
- **在元件中寫死後端名稱。**請使用 `useService`（透過路由解析），讓元件保持與傳輸層無關的特性。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 單一後端的對應功能
- [驗證管理器](./auth.md) — 跨後端共用驗證
- [快取](./caching.md) — 跨後端共用快取
- [傳輸層](./transports.md) — 各後端的傳輸層設定
