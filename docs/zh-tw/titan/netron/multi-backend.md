---
sidebar_position: 6
id: "zh-tw/titan/netron/multi-backend"
slug: "/zh-tw/docs/titan/netron/multi-backend"
title: "多後端"
description: "單一用戶端連接多台伺服器 — 連線池、容錯移轉與方法層級路由。"
locale: "zh-tw"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# 多後端 {#multi-backend}

`MultiBackendClient` 是一個會將請求分派至多台伺服器的 Netron 用戶端。它對外公開與單一後端用戶端相同的介面；後端的選擇則在內部完成。它從 `@omnitron-dev/titan/netron/multi-backend` 匯出，其選項結構為 `packages/titan/src/netron/multi-backend/types.ts` 中的 `MultiBackendClientOptions` 介面。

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

適用於以下情境：

- **讀取複本（Read replicas）。** 以輪詢（round-robin）方式將讀取請求分散到各複本；寫入請求則送往主節點。
- **分片後端（Sharded backends）。** 依據請求鍵值（使用者 ID、租戶 ID）進行路由。
- **容錯移轉目標（Failover targets）。** 健康的後端負責處理流量；不健康的後端會被移出清單，並在探測成功後重新加入。

## 最小範例 {#the-minimal-example}

每個後端都需要一個唯一的 `id` 與一個 `url`：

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

`MultiBackendClient` 上的生命週期與拓撲方法包含 `connect()`、`disconnect()`、`addBackend(config)`、`removeBackend(id)`、`getMetrics()` 與 `getBackendStatuses()`。此用戶端會發出 `'backendConnect'`、`'backendDisconnect'`、`'backendHealthChange'`、`'backendError'` 與 `'failover'` 事件。

如果呼叫失敗且啟用了 `failover`（預設為開啟），用戶端會在另一個後端上重試（最多重試 `maxFailoverAttempts` 次，預設為 2）。

## 策略 {#strategies}

負載平衡策略屬於 `LoadBalancingStrategy`（位於 `types.ts` 的 `LoadBalancingStrategy`），可設定在路由上（`router.routes[].strategy`）或作為 `router.defaultStrategy`（預設為 `round-robin`）。路由器會在 `ServiceRouter.selectBackend` 中依此進行分派：

| 策略 | 行為 |
| -------------------- | ------------------------------------------------------ |
| `round-robin` | 平均輪流循環各後端（預設） |
| `random` | 隨機挑選一個後端 |
| `least-connections` | 傳送至目前作用中連線數最少的後端 |
| `weighted` | 使用 `BackendConfig.weight` 進行加權隨機選擇（記錄於 `BackendStatus.weight`；未設定時預設為 `1`，明確設為 `<= 0` 時會以權重 `0` 排空流量，僅在總權重 `<= 0` 時才會退回均勻隨機選擇） |

這四種是此型別與分派邏輯唯一允許的值。目前沒有 `sticky`、`least-busy` 或 `primary` 策略，也沒有 `stickyKey`/`sessionAffinity` 掛鉤。「主／備援（Primary/fallback）」語意是透過路由的 `backends` 與 `fallback` 清單來表達（即 `ServiceRouter` 中對路由 `backends`/`fallback` 的處理方式），而非使用策略名稱。

## 服務層級路由規則 {#service-level-routing-rules}

路由是依據**服務名稱**（支援 `*` 萬用字元）進行比對，而非依據方法名稱。請在 `router.routes` 下設定：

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

路由的目標是後端 **id**。當主要 `backends` 無法使用時，會嘗試 `fallback` 清單中的 id。搭配設定 `router.localityAware: true`、`router.clientRegion` 以及各後端的 `BackendConfig.region`，即可在跨區域容錯移轉前優先選擇本地後端；若要強制路由至特定後端，則可於單次呼叫傳入 `context.backendId`。若需要依方法區分讀取與寫入，請將其公開為不同的服務（例如 `orders` 與 `orders-read`），並依服務分別設定路由。

## 健康狀態監控 {#health-monitoring}

健康檢查選項是**扁平化**的頂層欄位（位於 `types.ts` 的 `MultiBackendClientOptions`），而非巢狀的 `health` 物件：

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

目前沒有針對單次檢查的 `timeoutMs` 欄位。路由器在挑選前（位於 `ServiceRouter` 選取步驟之前）會過濾掉任何 `health` 為 `'unhealthy'` 的後端，因此不健康的後端會退出輪替清單；連線池仍會持續輪詢它們，並在連續成功次數達到 `healthyThreshold` 後重新納入。

## 容錯移轉 {#failover}

`failover` 是一個**布林值**（預設為 `true`），而非選項物件；`maxFailoverAttempts`（預設為 2）則用來限制重試次數上限：

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

容錯移轉迴圈（`MultiBackendClient` 容錯移轉迴圈中的 catch 區塊）會在擲出**任何**錯誤時重試 — 目前沒有 `retriableErrors` 分類器掛鉤，因此 catch 區塊在重試前不會檢查錯誤內容。不過，它會跳過斷路器處於開啟狀態的候選後端（`isCircuitClosed`）。單次呼叫也可以透過每次請求的 `hints.noFailover`（`hints.noFailover`）完全停用容錯移轉。

若要進行故障*隔離*，請設定**斷路器**（位於 `types.ts` 的 `circuitBreaker`）— 這才是真正用來卸除異常後端的機制。它會追蹤個別後端的失敗次數，並在閉合（closed）→ 開啟（open）→ 半開（half-open）狀態之間轉換（`recordFailure` / `isCircuitClosed`）：

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

只有落在 `window` 時間視窗內的失敗才會計入 `threshold`；較舊的紀錄會過期失效。在半開狀態下只要成功一次，就會閉合斷路器並清除歷史紀錄。因此斷路器衡量的是失敗*頻率* — 若時間視窗為 60 秒，相隔一分鐘發生的三次失敗永遠不會同時落在視窗內，斷路器也就會維持閉合狀態。

## 連線模型 {#connection-model}

這裡並沒有固定大小的連線池。`BackendPool` 會為每個後端 id 保留一個 `BackendClient`（`BackendPool`），而每個 `BackendClient` 最多只會持有一個傳輸層連線 — 依據後端的 `transport` 欄位決定是單一 `HttpTransportClient` *或* 單一 `WebSocketConnection`（`BackendClient`）。每個後端個別的 `pool: { min, max, idleTimeoutMs }` 並不是實際存在的選項。

## 可觀測性 {#observability}

追蹤每次呼叫的延遲與所選用的後端（確切的指標結構取決於您的指標層 — 以下僅為示意）：

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

這有助於及早發現流量分佈不均、回應緩慢的後端，或被忽略的容錯移轉事件。

## 何時不該使用 MultiBackend {#when-not-to-use-multibackend}

- **只有單一後端。** 直接連線到單一對等節點（`netron.connect(url)` → `queryInterface`）會更簡單。
- **跨區域路由。** 位於某個區域的用戶端若直接跨區域路由，會增加來回延遲（round-trip latency），這類延遲交由區域型負載平衡器來吸收處理會更好。請將多後端邏輯放在負載平衡器（LB）層級。
- **有狀態工作階段（Stateful sessions）。** WebSocket 連線會承載工作階段狀態。多後端用戶端可能會在工作階段中途重新路由，進而破壞狀態。對於有狀態工作階段，請固定連線至單一後端。

## 反模式 {#anti-patterns}

- **將整個熱門服務路由至單一後端。** 若路由將高流量的服務固定在單一後端 id 上，就失去了分散流量的優勢。請為忙碌的服務配置多個後端，並搭配 `round-robin` 或 `least-connections`。
- **過於激進的 `unhealthyThreshold`。** 只要失敗一次就將後端標記為不健康，很容易受到網路雜訊影響。3 次（預設值）是個不錯的基準；若網路環境非常不穩定，建議調高此數值。
- **依賴容錯移轉來掩蓋應用程式錯誤。** 容錯移轉目前會在發生任何錯誤時重試，因此確定性的應用程式錯誤會在每個後端上重複嘗試後依然失敗。基礎設施故障請優先使用斷路器處理，不要依賴容錯移轉來掩飾 4xx 類型的錯誤。
