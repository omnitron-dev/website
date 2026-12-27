---
sidebar_position: 6
id: "zh-tw/titan/netron/multi-backend"
slug: "/zh-tw/docs/titan/netron/multi-backend"
title: "多後端"
description: "單一用戶端對應多台伺服器——後端池、容錯移轉與方法層級路由。"
locale: "zh-tw"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# 多後端 {#multi-backend}

`MultiBackendClient` 是一個可將請求分發至多台伺服器的 Netron 用戶端。它對外公開與單一後端用戶端相同的介面，並於內部處理後端選取。此類別由 `@omnitron-dev/titan/netron/multi-backend` 匯出，其選項結構對應於 `packages/titan/src/netron/multi-backend/types.ts` 中的 `MultiBackendClientOptions` 介面。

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

適用情境：

- **讀取複本（Read replicas）。** 以輪詢方式將讀取請求分散至各複本；寫入請求則送往主節點。
- **分片後端（Sharded backends）。** 依據請求鍵值（例如使用者 ID、租戶 ID）進行路由。
- **容錯移轉目標（Failover targets）。** 由健康的後端提供流量服務；不健康的後端會暫時移出，並在探測成功後重新加入。

## 最小範例 {#the-minimal-example}

每個後端都需要一個唯一的 `id` 與 `url`：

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

若呼叫失敗且 `failover` 處於開啟狀態（預設值），用戶端會在其他後端上重試（最多至 `maxFailoverAttempts` 次，預設為 2）。

## 策略 {#strategies}

負載平衡策略的型別為 `LoadBalancingStrategy`（定義於 `types.ts` 中的 `LoadBalancingStrategy`），可設定於個別路由（`router.routes[].strategy`）或作為 `router.defaultStrategy`（預設為 `round-robin`）。路由器會在 `ServiceRouter.selectBackend` 中依據該設定進行分派：

| 策略 | 行為 |
| -------------------- | ------------------------------------------------------ |
| `round-robin` | 平均輪流巡覽各後端（預設） |
| `random` | 隨機挑選一個後端 |
| `least-connections` | 傳送至目前作用中連線數最少的後端 |
| `weighted` | 原本設計依 `BackendConfig.weight` 加權，但**目前會退回隨機選取**——由於選取依據的個別後端狀態並未攜帶 `weight`，`selectWeighted` 會直接委派給 `selectRandom`（`selectWeighted`） |

型別定義與分派邏輯僅允許上述這四個值。系統不支援 `sticky`、`least-busy` 或 `primary` 策略，也沒有 `stickyKey`/`sessionAffinity` 掛鉤。「主要／備援（Primary/fallback）」語意是透過路由的 `backends` 與 `fallback` 清單來表達（即 `ServiceRouter` 中對路由 `backends`/`fallback` 的處理方式），而非透過策略名稱。

## 服務層級路由規則 {#service-level-routing-rules}

路由比對的對象是**服務名稱**（支援 `*` 萬用字元），而非方法名稱。請於 `router.routes` 下進行設定：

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

路由會指定目標後端 **id**。當主要的 `backends` 無法使用時，系統會嘗試使用 `fallback` 所列的 id。若需要依方法將讀取與寫入分離，請將其公開為不同的服務（例如 `orders` 與 `orders-read`），再針對各服務分別設定路由。

## 健康狀態監控 {#health-monitoring}

健康檢查選項為**扁平**的頂層欄位（位於 `types.ts` 的 `MultiBackendClientOptions`），而非巢狀的 `health` 物件：

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

系統不提供每次檢查的 `timeoutMs` 欄位。路由器在進行選取前（於 `ServiceRouter` 選取步驟之前）會先過濾掉所有 `health` 為 `'unhealthy'` 的後端，使不健康的後端退出輪替；後端池仍會持續輪詢這些節點，一旦達到連續成功次數 `healthyThreshold`，它們就會重新加入輪替。

## 容錯移轉 {#failover}

`failover` 是一個**布林值**（預設為 `true`），而非選項物件；`maxFailoverAttempts`（預設為 2）則用來限制重試次數上限：

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

容錯移轉迴圈（`MultiBackendClient` 容錯移轉迴圈中的 catch 區塊）會在捕捉到**任何**拋出的錯誤時進行重試——目前沒有 `retriableErrors` 分類掛鉤，因此 catch 區塊在重試前不會檢查錯誤內容。不過，系統會跳過斷路器處於開啟狀態（`isCircuitClosed`）的候選後端。單次呼叫也可透過每次請求的 `hints.noFailover`（`hints.noFailover`）完全停用容錯移轉。

若要實現故障*隔離*，請設定**斷路器（circuit breaker）**（位於 `types.ts` 中的 `circuitBreaker`）——這才是真正用來隔離異常後端的機制。它會追蹤個別後端的失敗狀況，並在 closed → open → half-open 之間轉換狀態（`recordFailure` / `isCircuitClosed`）：

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

只有發生在 `window` 時間視窗內的失敗才會計入 `threshold`；較早的失敗紀錄會隨著時間失效。處於 half-open 狀態時若呼叫成功，斷路器便會關閉並清除歷史紀錄。因此，斷路器衡量的是失敗*率*——在 60 秒的時間視窗設定下，每分鐘一次、共三次的失敗永遠不會重疊累計，斷路器也會維持在 closed 狀態。

## 連線模型 {#connection-model}

此處並無固定大小的連線池。`BackendPool` 會為每個後端 id 維護一個 `BackendClient`（`BackendPool`），而每個 `BackendClient` 最多只持有一個傳輸層實例——依據該後端的 `transport` 欄位，選擇單一 `HttpTransportClient` *或*單一 `WebSocketConnection`（`BackendClient`）。個別後端的 `pool: { min, max, idleTimeoutMs }` 並非實際存在的選項。

## 可觀測性 {#observability}

追蹤每次呼叫的延遲時間與所選取的後端（實際指標結構取決於您的指標層，以下僅為示意）：

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

這有助於及早發現流量分配不均、回應緩慢的後端，或遭到忽略的容錯移轉事件。

## 何時不該使用 MultiBackend {#when-not-to-use-multibackend}

- **單一後端。** 直接連線至單一對等節點（`netron.connect(url)` → `queryInterface`）會更單純。
- **跨區域路由。** 位於單一區域的用戶端若直接跨區路由，會增加往返延遲，而區域型負載平衡器能更妥善地隱藏這類延遲。請將多後端邏輯放在負載平衡器層。
- **有狀態工作階段（Stateful sessions）。** WebSocket 連線帶有工作階段狀態，而多後端用戶端可能在工作階段中途重新路由，導致狀態中斷。針對有狀態工作階段，請固定連線至單一後端。

## 反模式 {#anti-patterns}

- **將整個熱門服務路由至單一後端。** 若路由將高流量服務固定導向單一後端 id，便會失去分散負載的意義。請為繁忙的服務配置多個後端，並搭配 `round-robin` 或 `least-connections` 策略。
- **過於激進的 `unhealthyThreshold` 設定。** 只發生一次失敗就將後端標記為不健康，容易受到暫時性雜訊干擾。預設值 3 是不錯的基準；若網路環境極不穩定，則應調高此數值。
- **依賴容錯移轉來掩蓋應用程式錯誤。** 目前容錯移轉會在任何錯誤發生時進行重試，因此確定性的應用程式錯誤會在每個後端上逐一重試並依然失敗。基礎設施故障請優先使用斷路器，切勿仰賴容錯移轉來掩蓋 4xx 類型的錯誤。
