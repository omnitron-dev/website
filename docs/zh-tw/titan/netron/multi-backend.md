---
sidebar_position: 6
id: "zh-tw/titan/netron/multi-backend"
slug: "/zh-tw/docs/titan/netron/multi-backend"
title: "多後端"
description: "單一用戶端對應多部伺服器 — 集區、容錯移轉與方法層級路由。"
locale: "zh-tw"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# 多後端 {#multi-backend}

`MultiBackendClient` 是能將請求扇出至多部伺服器的 Netron 用戶端。它公開與單一後端用戶端相同的介面；後端選擇則在內部進行。它從 `@omnitron-dev/titan/netron/multi-backend` 匯出，其選項結構為 `packages/titan/src/netron/multi-backend/types.ts` 中的 `MultiBackendClientOptions` 介面。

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
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

適用情境包括：

- **讀取複本（Read replicas）。** 以輪詢（round-robin）方式將讀取分散到各個複本；寫入則傳送至主節點。
- **分片後端（Sharded backends）。** 依據請求鍵值（使用者 ID、租戶 ID）進行路由。
- **容錯移轉目標（Failover targets）。** 由健康的後端處理流量；不健康的後端會退出服務，待探測成功後再重新加入。

## 最簡範例 {#the-minimal-example}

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

`MultiBackendClient` 上的生命週期與拓樸方法包括 `connect()`、`disconnect()`、`addBackend(config)`、`removeBackend(id)`、`setBackendDraining(id, draining)`、`getMetrics()` 以及 `getBackendStatuses()`（每個 `BackendStatus` 都會公開 `draining` 與 `inFlight`）。該用戶端會發出 `'backendConnect'`、`'backendDisconnect'`、`'backendHealthChange'`、`'backendError'` 與 `'failover'` 事件。

在預設情況下，即使 `failover` 為 `true`，每次呼叫（包含透過 `client.service<T>()` 進行的呼叫）都只會**嘗試一次**。僅當 `failover: true` **且**個別呼叫透過 `hints: { idempotent: true }` 主動啟用（且未設定 `hints.noFailover: true`）時，才會執行容錯移轉，最多重試 `maxFailoverAttempts` 次（預設為 2）。

## 策略 {#strategies}

負載平衡策略為 `LoadBalancingStrategy`（位於 `types.ts` 中的 `LoadBalancingStrategy`），可設定於路由（`router.routes[].strategy`）或作為 `router.defaultStrategy`（預設為 `round-robin`）。路由器會在 `ServiceRouter.selectBackend` 中依據此策略進行分派：

| 策略 | 行為 |
| ---- | ---- |
| `round-robin` | 依序平均輪詢各個後端（預設） |
| `random` | 隨機挑選一個後端 |
| `least-connections` | 傳送至目前作用中連線數最少的後端 |
| `weighted` | 使用 `BackendConfig.weight` 進行加權隨機選擇（記錄於 `BackendStatus.weight`；未設定時預設為 `1`，明確設為 `<= 0` 會以權重 `0` 排空流量，僅在總權重 `<= 0` 時才退回均勻隨機選擇） |

這四種是該型別與分派邏輯唯一允許的值。系統不提供 `sticky`、`least-busy` 或 `primary` 策略，也沒有 `stickyKey`/`sessionAffinity` 掛鉤。「主要／備援（Primary/fallback）」語意是透過路由的 `backends` 與 `fallback` 清單（即 `ServiceRouter` 中路由的 `backends`/`fallback` 處理邏輯）來表達，而非透過策略名稱。

## 服務層級路由規則 {#service-level-routing-rules}

路由是依據**服務名稱**（支援 `*` 萬用字元）進行比對，而非依據方法。請在 `router.routes` 下進行設定：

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

路由的目標為後端 **ID**。當主要 `backends` 無法使用時，系統會嘗試 `fallback` 中的 ID；若明確設定的路由其主要與備援清單皆已耗盡，會回傳 `null`，而不會退回使用 `defaultBackends`。將 `router.localityAware: true` 搭配 `router.clientRegion` 與各後端的 `BackendConfig.region` 使用，即可在跨區域備援之前優先選擇本地後端。單獨傳入 `context.backendId` 僅表示在路由允許清單內的**偏好**；若將 `context.backendId` 與 `hints: { noFailover: true }` 結合使用，則會嚴格要求使用該後端（若無法使用則會在分派前直接失敗）。若要依方法區分讀取與寫入，請將它們公開為獨立的服務（例如 `orders` 與 `orders-read`），並依服務進行路由。

## 健康狀態監控 {#health-monitoring}

健康檢查選項為**扁平的**頂層欄位（位於 `types.ts` 的 `MultiBackendClientOptions`），而非巢狀的 `health` 物件：

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

系統沒有針對單次檢查的 `timeoutMs` 欄位。路由器會在進行選擇之前（於 `ServiceRouter` 選取前）過濾掉任何 `health` 為 `'unhealthy'` 的後端，因此不健康的後端會退出輪替清單；後端集區仍會持續輪詢它們，並在連續成功次數達到 `healthyThreshold` 時重新將其納入服務。

## 容錯移轉 {#failover}

`failover` 是一個**布林值**（預設為 `true`），而非選項物件，而 `maxFailoverAttempts`（預設為 2）則限制額外重試的次數上限：

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**容錯移轉為逐次呼叫主動啟用，並依錯誤分類判斷。** 每次呼叫（包含來自 `client.service<T>()` 的代理物件）在**預設情況下只會嘗試一次**。僅當符合下列條件時才會發生容錯移轉：

1. 用戶端設定了 `failover: true` 且 `maxFailoverAttempts > 0`。
2. 呼叫時傳入了 `hints: { idempotent: true }` 且**未**設定 `hints.noFailover: true`。
3. 失敗屬於可重試的 `TitanError`（`error.isRetryable()`）且 `retryDelayFloorMs(error) === 0` — HTTP `401`/`403` 驗證拒絕與帶有非零 `Retry-After` 延遲的回應絕對不會觸發容錯移轉，且 `401`/`403` 或呼叫端取消（`hints.signal`）不會觸發斷路器或累加後端失敗計數器。

所有的路由、容錯移轉監聽器與嘗試皆共用單一端對端截止時間，其上限受限於任何父層呼叫截止時間以及 `min(client.timeout, hints.timeout)`（可傳入 `hints.signal` 供呼叫端取消）。直接發出的 HTTP `/netron/invoke` POST 請求會強制執行 `redirect: 'error'`。

### 流量排空與失敗檢查 {#draining-and-failure-inspection}

在 `BackendConfig` 上設定 `draining: true` 或呼叫 `client.setBackendDraining(backendId, true)`，即可將後端從新的路由分派中排除（包含 `getHealthyBackends()`、`hasAvailableBackend()`、`ServiceRouter` 與直接呼叫 `BackendClient.invoke`），同時維持健康探測運作並讓進行中的呼叫完成（`BackendStatus.draining` 與 `BackendStatus.inFlight`）。`removeBackend(id)` 會先排空該後端，並在觸發 `backendRemoved` 時同步清除路由器與斷路器狀態。

若要檢查任何失敗呼叫的本地分派證據，請將錯誤傳入來自 `@omnitron-dev/titan/netron/multi-backend` 的 `getBackendCallFailure(error)`：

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

若要實現失敗*隔離*，請設定**斷路器**（`types.ts` 中的 `circuitBreaker`）— 這才是卸載異常後端的真正機制。它會追蹤各個後端的失敗次數，並在關閉（closed）→ 開啟（open）→ 半開（half-open）之間轉換狀態（`recordFailure` / `isCircuitClosed`）：

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

只有在 `window` 時間視窗內發生的失敗才會計入 `threshold`；較舊的失敗紀錄會隨著時間過期失效。處於半開（half-open）狀態時只要有一次成功，就會關閉斷路器並清除歷史紀錄。因此斷路器衡量的是失敗*率* — 若視窗為 60 秒，相隔一分鐘發生三次失敗永遠不會在同一個視窗內重疊，斷路器便會維持關閉狀態。

## 連線模型 {#connection-model}

系統並沒有固定大小的連線集區。`BackendPool` 會為每個後端 ID 維護一個 `BackendClient`（`BackendPool`），而每個 `BackendClient` 最多只會持有一個傳輸層 — 單一 `HttpTransportClient` *或* 單一 `WebSocketConnection`（`BackendClient`），具體由該後端的 `transport` 欄位決定。每個後端設定 `pool: { min, max, idleTimeoutMs }` 並不是實際存在的選項。

## 可觀測性 {#observability}

追蹤每次呼叫的延遲與所選用的後端（確切的指標結構由您的指標層決定 — 以下僅為示意）：

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

這有助於及早發現流量不均、回應緩慢的後端，或被忽略的容錯移轉事件。

## 何時不應使用 MultiBackend {#when-not-to-use-multibackend}

- **只有單一後端。** 直接連線至單一對等端點（`netron.connect(url)` → `queryInterface`）會更單純。
- **跨區域路由。** 位於單一區域的用戶端若跨區域路由，會增加來回延遲，而區域型負載平衡器能更有效地隱藏這類延遲。應將多後端邏輯放在負載平衡器層。
- **具狀態的工作階段。** WebSocket 連線帶有工作階段狀態。多後端用戶端可能會在工作階段中途重新路由，進而破壞狀態。對於具狀態的工作階段，請固定連線至單一後端。

## 反模式 {#anti-patterns}

- **將整個熱門服務路由至單一後端。** 若路由將高流量服務固定到單一後端 ID，就會失去分散負載的好處。請為繁忙的服務配置多個後端，並搭配 `round-robin` 或 `least-connections`。
- **過於激進的 `unhealthyThreshold`。** 僅因一次失敗就將後端標記為不健康，很容易受到短暫雜訊干擾。設定為 3（預設值）是良好的基準；若網路環境非常不穩定，則應再調高此值。
- **在具有副作用的寫入操作上設定 `hints.idempotent: true`。** 容錯移轉只會重試標記為 `idempotent: true` 的呼叫，並會跳過 `401`/`403` 與 `Retry-After` 回應；請嚴格將 `idempotent: true` 保留給讀取操作或具備冪等鍵（idempotency-keyed）的寫入操作，並在重試變更操作前先檢查 `outcome === 'unknown'` 時的 `getBackendCallFailure(error)`。
