---
sidebar_position: 3
id: "zh-tw/titan/best-practices/observability"
slug: "/zh-tw/docs/titan/best-practices/observability"
title: "可觀測性"
description: "日誌、指標、追蹤 — 可觀測性的三大支柱以及各自的使用方式。"
locale: "zh-tw"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "140733a4a7b4eb24"
---

# 可觀測性 {#observability}

三大支柱，三種用途：

| 支柱            | 回答的問題                                               | 單筆事件成本   |
| --------------- | -------------------------------------------------------- | -------------- |
| 日誌（Logs）    | 「發生了什麼事？」— 單一事件的精確上下文                 | 最高           |
| 指標（Metrics） | 「有多少、多頻繁？」— 多筆事件的彙總統計                 | 最低           |
| 追蹤（Traces）  | 「工作流程是如何進行的？」— 事件之間的關聯               | 中等           |

每個支柱都能回答其他支柱無法解答的問題。這三者缺一不可。

## 日誌 {#logs}

記錄未來某天可能需要調查的每個事件。結構化、具備上下文，並使用適當的日誌層級。

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

請避免：

- 在緊密迴圈中未經取樣就輸出日誌。
- 記錄機密資訊（請使用 `RedactionProcessor`）。
- 記錄未限制大小的物件 — 它們最終可能長達數 MB。

→ 請參閱[日誌](../logging/overview.md)。

## 指標 {#metrics}

用於任何你想要繪製圖表、設定告警或進行彙總查詢的數值。

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

三種指標類型：

- **Counter** — 單調遞增。事件的累計總數。
- **Gauge** — 特定時間點的數值。目前大小、目前連線數。
- **Histogram** — 數值的分佈情況。延遲、大小。

基數（Cardinality）至關重要：標籤值的每一個唯一組合都會建立一個獨立的時間序列。`tier=basic|pro|enterprise` 是沒問題的（3 個序列）；`userId=…` 則不行（數百萬個序列）。

→ 請參閱 [titan-metrics](../modules/metrics)。

## 追蹤 {#traces}

用於找出是哪個服務的哪次呼叫導致了延遲或失敗。每個請求對應一筆追蹤（trace），子操作則對應區段（span）。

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

- 傳入的 RPC / HTTP 呼叫（在入口中介軟體中串接 `extractTraceparent(req.headers)` + `withTrace` — Netron 在 `v0.4.47` 中不會自動擷取 `traceparent`）。
- 傳出的 HTTP / DB / RPC 呼叫（明確注入 `formatTraceparent(currentTrace())`）。
- 可能會失敗的長時間工作單元。

→ 請參閱[追蹤](../tracing.md)。

## 應監測的項目 {#what-to-instrument}

標準服務會公開以下訊號：

| 訊號                                           | 類型      | 原因                               |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | 吞吐量、錯誤率                     |
| `rpc_request_duration_seconds{method}`         | Histogram | 延遲分佈                           |
| `db.query.duration_ms{table}`                  | Histogram | 資料庫尾部延遲（tail latency）     |
| `outbound.duration_ms{provider}`               | Histogram | 第三方服務效能                     |
| `cache.hit_rate{cache}`                        | Gauge     | 快取有效性                         |
| `app.active_connections{transport}`            | Gauge     | 資源使用率                         |
| `lifecycle.boot_ms`                            | Histogram | 啟動 SLA                           |

`rpc_requests_total` / `rpc_request_duration_seconds` 這組指標會由 `titan-metrics` 自動發出（注意：遵循 Prometheus 慣例，持續時間的單位為**秒**）。其餘則為你在各服務中自行串接的訊號範例名稱。自訂指標用於記錄特定領域的數值。

## 告警策略 {#alerting-policy}

應針對以下項目設定告警：

- **錯誤率** — `rpc_requests_total{status=error}` 除以 `rpc_requests_total` 超過閾值。
- **延遲** — `rpc_request_duration_seconds` 的 p99 > SLO。
- **資源耗盡** — 連線池已滿、佇列深度過高。
- **健康狀態** — 就緒檢查（readiness）切換為 `unhealthy`。

不要針對以下項目設定告警：

- 個別的日誌行（日誌用於事後調查，而非告警）。
- 非錯誤性的計數器速率變化（資訊層級的變動不需要半夜叫醒任何人）。
- 細微的波動（延遲增加 5% 屬於正常雜訊）。

## 關聯性 {#correlation}

這三大支柱透過共用的識別碼相互關聯：

- **`traceId`** — 在同一筆追蹤中的所有日誌行與所有 span 之間保持一致。
- **`service` / `method`** — 指標上的標籤，日誌上的欄位。
- **`userId` / `requestId`** — 日誌上的欄位以及 span 屬性。

在實務上：你在儀表板（指標）中發現一個緩慢的請求帶有 `traceId`；依據該 ID 調出追蹤（span）以查看時間花在哪裡；再依據 `traceId` 調出日誌，查看每個 span 中具體發生了什麼事。

## 反模式 {#anti-patterns}

- **只用單一支柱。** 只有日誌：無法彙總。只有指標：無法深入調查。只有追蹤：無法量化統計。三者必須並用。
- **把日誌當指標用。** 透過 `grep error /var/log/app.log` 來計數既慢又脆弱，還容易遺漏資料。應發出計數器（counter），並針對計數器設定告警。
- **把指標當日誌用。** 帶有 `userId` 標籤的指標會產生高基數時間序列，進而撐爆指標後端。請使用日誌記錄個別使用者的資料。
- **未經取樣就進行追蹤。** 每個 span 最終都會進入收集器（collector）；這會帶來實質的成本。規模化時請務必進行取樣（relay 會處理此部分）。
