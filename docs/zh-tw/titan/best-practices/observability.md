---
sidebar_position: 3
id: "zh-tw/titan/best-practices/observability"
slug: "/zh-tw/docs/titan/best-practices/observability"
title: "可觀測性"
description: "日誌、指標與追蹤——三大支柱及各自的運用方式。"
locale: "zh-tw"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "3aaf409da85e542b"
---

# 可觀測性 {#observability}

三大支柱，三種用途：

| 支柱 | 回答的問題 | 每筆事件的成本 |
| ------- | -------------------------------------------------------- | -------------- |
| 日誌（Logs） | 「發生了什麼事？」—— 單一事件的精確上下文 | 最高 |
| 指標（Metrics） | 「有多少、多頻繁？」—— 多筆事件的彙總統計 | 最低 |
| 追蹤（Traces） | 「工作是如何流轉的？」—— 事件之間的關聯性 | 中等 |

每個支柱都回答了其他支柱無法回答的問題。這三者缺一不可。

## 日誌 {#logs}

記錄未來某天可能需要調查的每一個事件。結構化、具備上下文且符合適當的層級。

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

避免以下做法：

- 在緊密迴圈中未經取樣就寫入日誌。
- 記錄機密資訊（請使用 `RedactionProcessor`）。
- 記錄未限制大小的物件——它們最終可能長達數 MB。

→ 請參閱[日誌記錄](../logging/overview.md)。

## 指標 {#metrics}

用於記錄你想要繪製圖表、設定告警或進行彙總查詢的每一項數值。

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

三種指標類型：

- **Counter（計數器）** —— 單調遞增。事件的總次數。
- **Gauge（量表）** —— 時間點數值。目前大小、目前連線數。
- **Histogram（直方圖）** —— 數值分佈。延遲時間、大小。

基數（cardinality）至關重要：標籤值的每一種獨特組合都會建立一個獨立的時間序列。`tier=basic|pro|enterprise` 沒問題（3 個序列）；`userId=…` 則不行（數百萬個序列）。

→ 請參閱 [titan-metrics](../modules/metrics)。

## 追蹤 {#traces}

用於找出是哪個服務的哪一次呼叫導致了緩慢或失敗。每個請求對應一筆追蹤（trace），子操作則以跨度（span）表示。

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

- 入站 RPC 呼叫（Netron 會自動處理）。
- 出站 HTTP / DB 呼叫（由你負責）。
- 可能會失敗的長耗時工作單元。

→ 請參閱[追蹤](../tracing.md)。

## 應監測的項目 {#what-to-instrument}

標準服務會公開以下訊號：

| 訊號 | 類型 | 原因 |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}` | Counter | 吞吐量、錯誤率 |
| `rpc_request_duration_seconds{method}` | Histogram | 延遲分佈 |
| `db.query.duration_ms{table}` | Histogram | 資料庫尾端延遲 |
| `outbound.duration_ms{provider}` | Histogram | 第三方服務效能 |
| `cache.hit_rate{cache}` | Gauge | 快取有效性 |
| `app.active_connections{transport}` | Gauge | 資源使用率 |
| `lifecycle.boot_ms` | Histogram | 啟動 SLA |

`rpc_requests_total` / `rpc_request_duration_seconds` 這組指標會由 `titan-metrics` 自動發送（請注意：持續時間依照 Prometheus 慣例以**秒**為單位）。其餘項目則為你為各服務串接的訊號範例名稱。自訂指標用於領域特定的量化數據。

## 告警政策 {#alerting-policy}

針對以下情況觸發告警：

- **錯誤率** —— `rpc_requests_total{status=error}` 除以 `rpc_requests_total` 超過閾值。
- **延遲** —— `rpc_request_duration_seconds` 的 p99 > SLO。
- **資源耗盡** —— 連線池已滿、佇列深度過高。
- **健康狀態** —— 就緒狀態（readiness）轉變為 `unhealthy`。

不要針對以下情況觸發告警：

- 單筆日誌行（日誌用於調查問題，而非用於告警）。
- 非錯誤性的計數器速率變化（資訊層級的變動不應呼叫值班人員）。
- 無關痛癢的微小偏差（延遲增加 5% 屬於正常雜訊）。

## 關聯性 {#correlation}

三大支柱透過共用的識別碼彼此關聯：

- **`traceId`** —— 在同一筆追蹤中的每一行日誌與每一個 span 都相同。
- **`service` / `method`** —— 在指標上作為標籤，在日誌上作為欄位。
- **`userId` / `requestId`** —— 日誌上的欄位與 span 的屬性。

實務運作方式：儀表板（指標）上出現一個緩慢的請求時，它會帶有一個 `traceId`；依據該筆追蹤（spans）找出時間花在哪裡；再透過 `traceId` 拉取日誌，查看每個 span 內具體發生了什麼事。

## 反模式 {#anti-patterns}

- **只用單一支柱。** 只有日誌：無法彙總。只有指標：無法調查原因。只有追蹤：無法量化統計。三者皆須併用。
- **將日誌當作指標使用。** 計算 `grep error /var/log/app.log` 既慢又脆弱，而且容易遺漏資料。請改為發送計數器並對其設定告警。
- **將指標當作日誌使用。** 帶有 `userId` 標籤的指標會產生高基數的時間序列，進而撐爆指標後端系統。針對每位使用者的資料請改用日誌。
- **未經取樣就進行追蹤。** 每一個 span 最終都會進入收集器（collector），帶來真實的成本負擔。達到一定規模時請進行取樣（relay 會處理這部分）。
