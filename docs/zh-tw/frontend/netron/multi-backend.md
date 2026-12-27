---
sidebar_position: 8
id: "zh-tw/frontend/netron/multi-backend"
slug: "/zh-tw/docs/frontend/netron/multi-backend"
title: "多後端"
description: "單一前端對接多個 Netron 伺服器 — 路由、Hook 與元件。"
locale: "zh-tw"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# 多後端 {#multi-backend}

當應用程式需要與多個 Netron 後端通訊時（常見於扇出架構），請為所有後端建立一個用戶端並將其傳遞給 `MultiBackendProvider`。

從該用戶端的結構來看，在閱讀範例之前有兩點值得先了解：各個後端都位於**同一個 `baseUrl` 之下，並透過路徑區隔**——也就是在同一個閘道器下掛載 `/auth`、`/media`、`/streams`，而不是每個主機名稱建立一個用戶端；此外，Provider 並不會自行建立用戶端，而是接收你已建立好的執行個體，這正是為什麼同一個用戶端可以在 React 之外的環境（例如 Worker、SSR 流程或測試）中直接使用，而無需第二套設定。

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

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

字串模式是依**前綴**進行比對，而非 glob 語法——請參閱[路由模式](#routing-patterns)。若呼叫沒有匹配任何規則，將會導向 `defaultBackend`，而不會擲出錯誤。

## 預設後端 {#default-backend}

`defaultBackend` 是所有未路由請求的最終去處，實務上是必填項目——若未指定，系統會使用設定中的第一個後端，這會使備援行為依賴鍵的排列順序。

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

任何未匹配的服務都會路由至 `defaultBackend`。當大多數服務集中於單一後端，僅有少數服務被拆分出去時，這會非常實用。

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

`useBackendService(backend, service)` 會明確指定目標後端，並略過路由器的模式比對。

## 路由式 `useService` {#routed-useservice}

當使用路由形式時，路由器會根據服務名稱來解析對應的後端：

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

建議優先採用基於路由器的寫法——元件不需要知道服務位於哪個後端，路由設定本身就是介面契約。

## 各後端專用 Hook {#per-backend-hooks}

| Hook | 用途 |
| ---- | ---- |
| `useBackend(name)` | 依名稱取得具備型別的後端用戶端 |
| `useBackendConnectionState(name)` | 取得特定後端的連線狀態 |
| `useBackendService(backend, service)` | 從特定後端取得具備型別的服務 |
| `useBackendQuery(backend, query)` | 針對特定後端執行查詢 |
| `useBackendMutation(backend, mutation)` | 針對特定後端執行變更（Mutation） |
| `useAllBackendsConnected()` | 若且唯若所有後端皆已連線時為 true |
| `useAnyBackendConnected()` | 至少有一個後端已連線時為 true |
| `useMultiBackendContext()` | 完整的 Context 值（進階用途） |
| `useMultiBackendConnectionState()` | 所有後端的連線狀態 |

## 連線感知轉譯 {#connection-aware-rendering}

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

使用 `RequireAllBackends` 或 `RequireAnyBackend` 可檢查 Provider 中的所有後端。若只需檢查特定後端子集，請將 `backends` 與 `requireAll` 傳入 `MultiBackendConnectionAware`。當你提供斷線時的備援畫面（fallback）後，其子元件會在滿足所選條件時進行轉譯。

## 各後端獨立驗證 {#per-backend-auth}

後端的 `auth` 屬性可接收你已建立好的 `AuthenticationClient`，或是傳入 `AuthOptions` 讓用戶端自動建立：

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

省略 `auth` 即代表該後端不需驗證；並沒有 `auth: false` 這個選項。

只有在多個後端接受相同憑證時，才應共用同一個 `AuthenticationClient`；不同的身分驗證請分配各自獨立的用戶端。上述範例將權杖保存在記憶體中；若應用程式需要在瀏覽器中持久化保存，請明確使用 `LocalTokenStorage` 配接器。

## 健康檢查 {#health-checks}

位於用戶端底層的 `BackendPool` 可定期輪詢各個後端：提供 `enableHealthChecks`（預設關閉）與 `healthCheckInterval`（30 秒）設定。這項機制提供的是**可觀測性，而非自動切換**。

套件內部並沒有任何邏輯會讀取該檢查結果旗標：`invoke(backend, service, method)` 直接採用呼叫端傳入的後端名稱，因此不存在可依據健康狀態而改變的路由決策。唯一的使用者是公開的 `getHealthyBackends()` / `getUnhealthyBackends()` 方法——這適合用來顯示狀態指示器，或是讓你自行實作容錯移轉（failover）機制。

因此，這裡沒有 `failover` 對照表、沒有 `onUnhealthy` 策略，也沒有請求佇列。呼叫已離線的後端時，會像其他一般呼叫一樣直接失敗。

:::note{title="相同選項在伺服器端有不同的含義"}
`@omnitron-dev/titan` 的多後端確實會依據健康狀態進行路由——它會略過被標記為不健康的後端，並具備斷路器（circuit breaker）機制。同一個選項名稱存在於同一個 Monorepo 的兩個套件中，而在瀏覽器端套件裡，這個選項並不會做出任何路由決策。
:::

## 共用快取 {#shared-cache}

Provider 的查詢引擎擁有一個由所有後端共用的單一 QueryCache。快取鍵負責區分各筆項目——當同一個服務名稱存在於多個後端時，請將後端名稱編碼進快取鍵中（例如 `['auth', 'users', 'getUser', 'u_42']`）。

跨後端快取失效——橋接後的用戶端會透過共用快取執行失效作業：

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

## 後端集區（無 React 環境） {#backend-pool-no-react}

適用於純 JavaScript / Web Worker / SSR 環境：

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

若要直接透過名稱而非路由來存取後端，可呼叫 `client.backend('media')` 來取得對應的 `BackendClient`。底層的 `BackendPool` 僅作為登錄表使用，提供 `get(name)`、`connect(name)`、`connectAll()` 等方法，本身不包含任何路由邏輯。

`MultiBackendProvider` 接收的正是同一個用戶端——路由邏輯封裝在用戶端之中，而 Provider 僅負責加上 React 的訂閱銜接層。正因這層分離設計，上述用戶端無需任何修改即可在 Worker 或 SSR 流程中運作。

## 路由模式 {#routing-patterns}

這不是 glob 語法。字串模式採用**前綴**比對（或完全比對）；若需要更複雜的表達方式，請使用 `RegExp`。系統會依陣列順序逐一嘗試比對模式，最先匹配者勝出——模式的長度並不影響優先順序。

| 模式 | 匹配項目 | 不匹配項目 |
| ------- | ------- | -------------- |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | 該名稱本身，以及任何以此開頭的名稱 | — |

`'users.*'`、`'*.public'` 與 `'**'` 在這裡都只是普通字串：`*` 沒有任何特殊含義，因此 `'users.*'` 只會匹配字面上名稱為 `users.*…` 的服務。若要處理「其餘所有情況」，請設定 `defaultBackend`——這才是真正的備援機制，會在沒有明確對映且無任何模式匹配時套用。

解析順序：`routing.services`（精確比對，優先勝出）→ `routing.patterns`（依序比對）→ `defaultBackend`。

這裡不支援函式形式：`routing` 僅接受 `services` 與 `patterns`，對於前綴無法表達的規則，可透過 `RegExp` 模式來處理。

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

Prism 重新匯出了附帶額外預設功能的 `MultiBackendProvider`（包含佈景主題、設定儲存區 Hook 與 Snackbar 容器）：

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

對於已經使用 Prism 的應用程式，建議優先採用 Prism 版本——它會自動整合進 Prism Context 中。

## 最佳實踐 {#best-practices}

- **每個應用程式只使用一個 `MultiBackendProvider`**，並掛載於根層級。
- **將路由設定視為介面契約。** 元件不應知曉自己實際連線的是哪一個後端。
- **依據邏輯職責劃分後端邊界。** 切勿任意拆分，應在擴展需求、權責歸屬或生命週期確實不同時才進行拆分。
- 在扇出架構中，跨後端**共用同一個 `AuthenticationClient`**。
- 對於需要特定後端保持連線的路由，使用 **`RequireBackendConnection`**——快速失敗（fail-fast）的使用者體驗遠勝於令人困惑的持續載入狀態。
- **在能夠採取應對措施的地方處理後端離線狀況。** 用戶端不會自動將請求重新導向至其他健康後端，因此必須在某個後端離線時仍能維持運作的元件，需要自行實作備援邏輯。

## 反模式 {#anti-patterns}

- **為每個路由建立獨立的 `MultiBackendProvider`。** 這會失去連線共用與快取共享的優勢，並導致每次切換路由時重新連線。
- 在扇出架構中**為每個後端建立獨立的 `AuthenticationClient`**。這會產生多個執行個體、造成權杖不一致，且登出狀態無法同步傳遞。
- **撰寫萬用匹配（catch-all）模式。** 這裡不支援 glob 語法，且 `defaultBackend` 本身就已經是預設備援。
- **在元件中寫死後端名稱。** 請改用路由式的 `useService`，讓元件與傳輸層保持解耦。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 單一後端對應項目
- [驗證管理](./auth.md) — 跨後端共用驗證機制
- [快取](./caching.md) — 跨後端共用快取
- [傳輸層](./transports.md) — 依後端設定傳輸方式
