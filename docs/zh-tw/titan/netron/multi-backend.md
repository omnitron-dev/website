---
sidebar_position: 6
id: "zh-tw/titan/netron/multi-backend"
slug: "/zh-tw/docs/titan/netron/multi-backend"
title: "多後端"
description: "單一用戶端對多台伺服器 — 連線池、容錯移轉與方法層級路由。"
locale: "zh-tw"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# 多後端 {#multi-backend}

`MultiBackendClient` 是一個可將請求分派至多台伺服器的 Netron 用戶端。它對外提供與單一後端用戶端相同的介面，並將後端選擇邏輯封裝於內部。此類別從 `@omnitron-dev/titan/netron/multi-backend` 匯出，其選項結構定義於 `packages/titan/src/netron/multi-backend/types.ts` 中的 `MultiBackendClientOptions` 介面。

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

適用於以下情境：

- **讀取複本（Read replicas）。** 以輪詢（round-robin）方式分散讀取請求至各複本；寫入請求則送往主節點。
- **分片後端（Sharded backends）。** 依據請求鍵（使用者 ID、租戶 ID）進行路由。
- **容錯移轉目標（Failover targets）。** 由健康的後端處理流量；不健康的後端會暫時退出輪替，待探測成功後再重新加入。

## 最小範例 {#the-minimal-example}

每個後端都需要唯一的 `id` 與 `url`：

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

`MultiBackendClient` 上的生命週期與拓撲管理方法包含 `connect()`、`disconnect()`、`addBackend(config)`、`removeBackend(id)`、`setBackendDraining(id, draining)`、`getMetrics()` 與 `getBackendStatuses()`（每個 `BackendStatus` 都會公開 `draining` 與 `inFlight` 屬性）。用戶端會發出 `'backendConnect'`、`'backendDisconnect'`、`'backendHealthChange'`、`'backendError'` 與 `'failover'` 事件。

預設情況下，即使 `failover` 為 `true`，每次呼叫（包含透過 `client.service<T>()` 進行的呼叫）都只會執行**一次嘗試**。唯有在 `failover: true` **且**單次呼叫主動帶入 `hints: { idempotent: true }`（同時未設定 `hints.noFailover: true`）時，才會觸發容錯移轉，最多嘗試 `maxFailoverAttempts` 次（預設為 2）。

## 策略 {#strategies}

負載平衡策略的型別為 `LoadBalancingStrategy`（定義於 `types.ts` 的 `LoadBalancingStrategy`），可設定於個別路由（`router.routes[].strategy`）或作為 `router.defaultStrategy`（預設為 `round-robin`）。路由器會在 `ServiceRouter.selectBackend` 中依據此策略進行分派：

| 策略                 | 行為                                                   |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | 平均輪流依序選擇各個後端（預設）                       |
| `random`             | 隨機挑選一個後端                                       |
| `least-connections`  | 將請求送往目前作用中連線數最少的後端                   |
| `weighted`           | 使用 `BackendConfig.weight` 進行加權隨機選擇（記錄於 `BackendStatus.weight`；未設定時預設為 `1`，明確設為 `<= 0` 時會以權重 `0` 排空流量，僅在總權重 `<= 0` 時退回為均勻隨機選擇） |

這四種是型別與分派邏輯唯四允許的值。系統中並不存在 `sticky`、`least-busy` 或 `primary` 策略，也沒有 `stickyKey`/`sessionAffinity` 掛鉤（hook）。「主節點／備援（Primary/fallback）」語意是透過路由的 `backends` 與 `fallback` 清單來表達（即 `ServiceRouter` 中對路由 `backends`/`fallback` 的處理方式），而非作為策略名稱。

## 服務層級路由規則 {#service-level-routing-rules}

路由是依據**服務名稱**（支援 `*` 萬用字元）進行比對，而非依據方法名稱。請於 `router.routes` 下進行設定：

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

路由的目標為後端 **id**。當主要 `backends` 皆無法使用時，系統會嘗試 `fallback` 清單中的 id；若明確路由的主要與備援清單都已耗盡，則會回傳 `null`，而不會退回使用 `defaultBackends`。若要優先選用本地端後端再跨區備援，請將 `router.localityAware: true` 搭配 `router.clientRegion` 與各後端的 `BackendConfig.region` 一起設定。單獨傳入 `context.backendId` 僅表示在路由允許清單內的**偏好選擇**；若要嚴格指定必須使用該後端（在無法使用時於分派前即宣告失敗），請將 `context.backendId` 搭配 `hints: { noFailover: true }` 使用。若需要依方法區分讀取與寫入流量，請將它們公開為獨立的服務（例如 `orders` 與 `orders-read`），並依服務分別設定路由。

## 健康狀態監控 {#health-monitoring}

健康檢查選項為**扁平化**的頂層欄位（定義於 `types.ts` 的 `MultiBackendClientOptions`），而非巢狀的 `health` 物件：

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

此處並沒有針對單次檢查的 `timeoutMs` 欄位。路由器會在進行選擇之前（於 `ServiceRouter` 選取步驟前）過濾掉所有 `health` 狀態為 `'unhealthy'` 的後端，因此不健康的後端會退出輪替；連線池仍會持續對其進行探測，一旦連續成功次數達到 `healthyThreshold`，該後端便會重新加入輪替。

## 容錯移轉 {#failover}

`failover` 是一個**布林值**（預設為 `true`），而非選項物件，而 `maxFailoverAttempts`（預設為 2）則用於限制額外重試的次數上限：

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**容錯移轉採取逐次呼叫主動啟用（opt-in）機制，並依據錯誤類型進行分類判斷。**每次呼叫（包含來自 `client.service<T>()` 的 Proxy）**預設只會執行一次嘗試**。唯有滿足以下條件時，才會進行容錯移轉：

1. 用戶端設定了 `failover: true` 且 `maxFailoverAttempts > 0`。
2. 該次呼叫傳入了 `hints: { idempotent: true }`，且**未**設定 `hints.noFailover: true`。
3. 該失敗屬於可重試的 `TitanError`（`error.isRetryable()`）且 `retryDelayFloorMs(error) === 0` —— HTTP `401`/`403` 驗證拒絕以及帶有非零 `Retry-After` 延遲的回應永遠不會觸發容錯移轉，且 `401`/`403` 或呼叫端取消（`hints.signal`）也不會觸發斷路器或累計後端失敗計數器。

所有的路由選擇、容錯移轉監聽器與重試嘗試共用同一個端對端截止時間（deadline），其上限受任何上層呼叫的截止時間與 `min(client.timeout, hints.timeout)` 約束（如需由呼叫端取消，請傳入 `hints.signal`）。直接發送的 HTTP `/netron/invoke` POST 請求會強制套用 `redirect: 'error'`。

### 排空流量與失敗檢查 {#draining-and-failure-inspection}

在 `BackendConfig` 上設定 `draining: true` 或呼叫 `client.setBackendDraining(backendId, true)`，可將特定後端從新的路由分派中排除（包含 `getHealthyBackends()`、`hasAvailableBackend()`、`ServiceRouter` 以及直接呼叫的 `BackendClient.invoke`），同時維持健康探測運作，並讓執行中的呼叫順利完成（對應 `BackendStatus.draining` 與 `BackendStatus.inFlight`）。`removeBackend(id)` 會先排空該後端，並在觸發 `backendRemoved` 時同步清除路由器與斷路器狀態。

若要檢視任何失敗呼叫的本地端分派證據，請將該錯誤傳入從 `@omnitron-dev/titan/netron/multi-backend` 匯出的 `getBackendCallFailure(error)`：

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

若需要失敗*隔離*，請設定**斷路器**（定義於 `types.ts` 的 `circuitBreaker`）—— 這才是真正用來卸載異常後端的機制。它會追蹤各後端的失敗情況，並在閉合（closed）→ 斷開（open）→ 半開（half-open）狀態之間轉換（`recordFailure` / `isCircuitClosed`）：

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

只有在 `window` 時間視窗內的失敗才會計入 `threshold`；較舊的紀錄會隨時間失效。處於半開狀態時只要有一次成功請求，斷路器便會回到閉合狀態並清除歷史紀錄。因此斷路器衡量的是失敗*率* —— 若在 60 秒視窗設定下，三次失敗各自間隔一分鐘發生，它們永遠不會同時落入視窗內，斷路器也就會維持閉合狀態。

## 連線模型 {#connection-model}

系統中並沒有可調整大小的連線池。`BackendPool` 會為每個後端 id 維護一個 `BackendClient`（`BackendPool`），而每個 `BackendClient` 最多只會持有一個傳輸通道 —— 單一的 `HttpTransportClient` *或*單一的 `WebSocketConnection`（`BackendClient`），具體類型取決於後端的 `transport` 欄位。各後端的 `pool: { min, max, idleTimeoutMs }` 並非實際存在的選項。

## 可觀測性 {#observability}

追蹤每次呼叫的延遲時間與所選用的後端（確切的指標結構由您的指標層決定，以下僅為示意）：

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

這有助於及早發現流量分配不均、回應緩慢的後端，或遭忽略的容錯移轉事件。

## 何時不應使用 MultiBackend {#when-not-to-use-multibackend}

- **只有單一後端。** 直接連線至單一對等節點（`netron.connect(url)` → `queryInterface`）會更單純。
- **跨區域路由。** 位於單一區域的用戶端若進行跨區域路由，會增加往返延遲，而區域型負載平衡器能更妥善地隱藏這類延遲。請將多後端邏輯放在負載平衡器層處理。
- **有狀態的工作階段。** WebSocket 連線會帶有工作階段狀態。多後端用戶端可能會在工作階段中途重新路由，進而破壞狀態。對於有狀態的工作階段，請固定連線至單一後端。

## 反模式 {#anti-patterns}

- **將整個高負載服務路由至單一後端。** 若路由將高流量服務固定到單一後端 id，就無法達到負載分散的效果。請為高負載服務配置多個後端，並搭配 `round-robin` 或 `least-connections` 策略。
- **過於激進的 `unhealthyThreshold`。** 只發生一次失敗就將後端標記為不健康，容易受到網路雜訊影響。預設值 3 是不錯的基準；若網路環境極度不穩定，請適度調高此數值。
- **在具副作用的寫入操作上設定 `hints.idempotent: true`。** 容錯移轉只會重試標記為 `idempotent: true` 的呼叫，並會跳過 `401`/`403` 與 `Retry-After` 回應；請嚴格將 `idempotent: true` 保留給讀取操作或具備冪等鍵（idempotency key）的寫入操作，且在 `outcome === 'unknown'` 時先透過 `getBackendCallFailure(error)` 檢查狀態，再決定是否重試變更操作。
