---
sidebar_position: 3
id: "zh-tw/titan/best-practices/observability"
slug: "/zh-tw/docs/titan/best-practices/observability"
title: "可觀測性"
description: "日誌、指標、追蹤——三大支柱以及各自的使用方式。"
locale: "zh-tw"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "fec1df0a1866c473"
---

# 可觀測性 {#observability}

三大支柱，三種用途：

| 支柱 | 解答的問題 | 每筆事件的成本 |
| ------- | -------------------------------------------------------- | -------------- |
| 日誌 | 「發生了什麼事？」——單一事件的精確上下文 | 最高 |
| 指標 | 「有多少、多頻繁？」——跨多筆事件的彙總統計 | 最低 |
| 追蹤 | 「工作是如何流轉的？」——事件之間的關聯性 | 中等 |

每一項支柱都回答了其他兩者無法解答的問題。這三者缺一不可。

## 日誌 {#logs}

用於記錄未來某天可能需要調查的每一個事件。應保持結構化、具備上下文資訊，並使用適當的日誌等級。

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

避免事項：

- 在緊密迴圈中未經取樣就輸出日誌。
- 記錄機密資訊（請使用 `RedactionProcessor`）。
- 記錄未限制大小的物件——它們最終可能長達數 MB。

→ 參閱[日誌記錄](../logging/overview.md)。

## 指標 {#metrics}

用於記錄所有你想要繪製圖表、設定告警或進行彙總查詢的數值。

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

三種指標類型：

- **Counter（計數器）**——單調遞增。事件的總計次數。
- **Gauge（量表）**——時間點數值。目前的大小、目前的連線數。
- **Histogram（直方圖）**——數值的分佈情況。延遲時間、資料大小。

基數（Cardinality）至關重要：標籤值的每一種唯一組合都會建立一個獨立的時間序列。`tier=basic|pro|enterprise` 是合適的（3 個序列）；`userId=…` 則不合適（會產生數百萬個序列）。

→ 參閱 [titan-metrics](../modules/metrics)。

## 追蹤 {#traces}

用於找出是對哪個服務的哪一次呼叫導致了緩慢或失敗。每個請求對應一筆 trace，子操作則以 span 表示。

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

不要為每個函式呼叫都建立 span。應為以下項目建立 span：

- 傳入的 RPC / HTTP 呼叫（在入口中介軟體中串接 `extractTraceparent(req.headers)` + `withTrace`——Netron 在 `v0.4.49` 中不會自動擷取 `traceparent`）。
- 傳出的 HTTP / DB / RPC 呼叫（明確注入 `formatTraceparent(currentTrace())`）。
- 可能失敗的長時間工作單元。

→ 參閱[追蹤](../tracing.md)。

## 應檢測的訊號 {#what-to-instrument}

標準服務會公開以下訊號：

| 訊號                                           | 類型      | 用途                               |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | 吞吐量、錯誤率                     |
| `rpc_request_duration_seconds{method}`         | Histogram | 延遲分佈                           |
| `db.query.duration_ms{table}`                  | Histogram | 資料庫長尾延遲                     |
| `outbound.duration_ms{provider}`               | Histogram | 第三方服務效能                     |
| `cache.hit_rate{cache}`                        | Gauge     | 快取效率                           |
| `app.active_connections{transport}`            | Gauge     | 資源使用率                         |
| `lifecycle.boot_ms`                            | Histogram | 啟動 SLA                           |

`rpc_requests_total` 與 `rpc_request_duration_seconds` 這組指標是由 `titan-metrics` 針對套用了 `@omnitron-dev/titan-metrics` 中 `@TrackMetrics` 裝飾器的方法所發出（未套用裝飾器的 RPC 方法不會自動發出；請注意，遵循 Prometheus 慣例，持續時間的單位為**秒**）。其餘則為你在各個服務中自行串接的訊號範例名稱。自訂指標用於記錄領域專屬的量化數值。

## 告警原則 {#alerting-policy}

應設定告警的情況：

- **錯誤率**——`rpc_requests_total{status=error}` 除以 `rpc_requests_total` 超過閾值。
- **延遲**——`rpc_request_duration_seconds` 的 p99 > SLO。
- **資源耗盡**——連線池已滿、佇列深度過高。
- **健康狀態**——就緒檢查（readiness）切換為 `unhealthy`。

不應設定告警的情況：

- 單筆日誌行（日誌用於調查，而非告警）。
- 非錯誤類型的計數器速率變化（info 等級的變化不應呼叫值班人員）。
- 微小波動（延遲增加 5% 屬於正常雜訊）。

## 關聯性 {#correlation}

三大支柱透過共用的識別碼相互關聯：

- **`traceId`**——在同一筆 trace 的每一行日誌與每一個 span 中皆相同。
- **`service` / `method`**——在指標中作為標籤，在日誌中作為欄位。
- **`userId` / `requestId`**——在日誌中作為欄位，同時作為 span 屬性。

在實務上：儀表板（指標）中的慢速請求會帶有一個 `traceId`；透過它調出該筆 trace（spans）以查看時間耗費在哪裡；再依據 `traceId` 查詢日誌，以了解每個 span 中發生了什麼事。

## 反模式 {#anti-patterns}

- **只用單一支柱。**只看日誌：無法彙總。只看指標：無法深入調查。只看追蹤：無法量化統計。請同時使用這三者。
- **把日誌當指標用。**用 `grep error /var/log/app.log` 計算次數既緩慢、脆弱又容易遺漏。請發出計數器指標，並針對該計數器設定告警。
- **把指標當日誌用。**帶有 `userId` 標籤的指標屬於高基數時間序列，會使指標後端負載暴增。請使用日誌來記錄個別使用者的資料。
- **未經取樣的追蹤。**每個 span 都會送進收集器，這會產生實質成本。在具規模的環境中請進行取樣（relay 會處理這件事）。
