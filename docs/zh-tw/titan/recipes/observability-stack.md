---
sidebar_position: 4
id: "zh-tw/titan/recipes/observability-stack"
slug: "/zh-tw/docs/titan/recipes/observability-stack"
title: "可觀測性堆疊"
description: "日誌、指標、追蹤與健康檢查 — 透過遙測中繼站收集與傳送。"
locale: "zh-tw"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# 可觀測性堆疊 {#observability-stack}

組合應用程式所需的訊號：結構化日誌、明確指標、追蹤內容與拉取式（pull-based）健康檢查。選用的遙測中繼站會將應用程式提供的記錄傳送至應用程式提供的接收端（sink）。這些模組都不會自動安裝外部可觀測性後端。

## 組成架構 {#shape}

| 元件 | 應用程式取得的項目 | 應用程式須提供的項目 |
| --- | --- | --- |
| 日誌記錄器（Logger） | 結構化 Pino 日誌、處理器與傳輸器 | 輸出目的地與任何追蹤內容處理器 |
| 指標（Metrics） | 登錄檔（Registry）、處理程序取樣、歷史記錄佇列與儲存配接器 | 業務/RPC 量測程式碼、自訂 `app` 標籤與 SQL 連線/結構描述 |
| 追蹤（Tracing） | 追蹤內容與非同步作用域傳播 | 視需要提供的 Span 記錄/匯出 |
| 健康檢查（Health） | 指標結果與選用的 Netron RPC 服務 | HTTP 探測路由與任何自訂相依性檢查 |
| 中繼站（Relay） | 有界緩衝區、選用的 WAL、重試/確認處理 | 來自訊號的橋接器、經身分驗證的傳輸與持久性接收端 |

## 架構 {#architecture}

```mermaid
flowchart LR
  App[Application] --> Logs[Logger]
  App --> Metrics[MetricsService]
  App --> Context[Trace context]
  App --> Health[HealthService]
  Logs -- configured transport --> Dest[Log destination]
  Metrics -- flush --> History[(Metric storage)]
  History -- querySeries --> Charts[Application charts]
  App -- explicit emit calls --> Relay[Telemetry relay]
  Relay -- configured WAL and transport --> Sink[Application sink]
```

標記為「configured」（已設定）或「explicit」（明確）的箭頭需要應用程式程式碼支援。僅有追蹤內容本身並不會匯出持續時間 Span；讀取登錄檔也不會自動填入指標歷史記錄。

## `AppModule` — 生產端 {#appmodule--producer-side}

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';
import { TitanHealthModule } from '@omnitron-dev/titan-health';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanMetricsModule.forRoot({
      appName: 'my-service',
      collection: { enabled: true, process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
      retention: { maxAge: '24h' },
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
      enableCaching: true,
      cacheTtl: 1_000,
    }),
  ],
})
export class AppModule {}
```

這會在建立指標提供者時啟動本地處理程序收集。記憶體中的歷史記錄會在重新啟動時消失。若要持久化儲存，請提供[指標儲存](../modules/metrics.mdx#storage-and-commit-boundaries)中所述的 SQL 配接器、連線與結構描述。`collection.rpc` 與 `collection.custom` 並不控制執行時期的量測程式碼。

## 連接遙測中繼站 {#wiring-the-telemetry-relay}

```typescript
import { TelemetryRelayService } from '@omnitron-dev/titan-telemetry-relay';

const relay = new TelemetryRelayService({
  role: 'producer',
  nodeId: 'service-node-1',
  buffer: { maxBufferSize: 10_000, flushIntervalMs: 5_000, maxBatchSize: 500 },
  wal: { directory: './data/telemetry-wal', maxSizeBytes: 10 * 1024 * 1024, maxSegments: 7 },
});
relay.setTransport(myAuthenticatedTransport); // application implementation
await relay.start();
relay.emitMetric('jobs_completed_total', 1, { queue: 'default' }, 'my-service');
// After stopping all producers:
await relay.stop();
```

請使用穩定的節點 ID 與持久性目錄。`record` 最初會將資料寫入記憶體；WAL 寫入則發生在排清（flush）時。若在該邊界之前發生當機、有界緩衝區丟棄或 WAL 區段逐出，都可能導致記錄遺失。請檢查 `stats()` 以監控這些狀況。對於生產者（producer）或雙重角色（both），WAL 預設為啟用；設定 `wal: false` 可將其停用。此中繼站沒有內建 Netron 傳輸或日誌記錄器/指標橋接器。

## 彙總器 Pod {#aggregator-pod}

實作 `TelemetryAggregator.ingest(nodeId, entries)` 與 `query(filter)`，接著將該物件傳遞給 `relay.setAggregator(...)`。經身分驗證的接收處理常式會呼叫 `relay.receive(nodeId, entries)`；中繼站本身不會開啟網路連接埠。

請僅在完成所需的持久性寫入後才回傳已確認數量。重試的批次可能會重複傳送記錄，因此請針對每個經身分驗證的生產者對穩定的項目 ID 進行去重複處理。部分確認會保留整個快照以供重試。系統未內建封裝好的 OTLP、Loki、Tempo 或 Prometheus 遠端寫入匯出器；使用這些協定需要另外實作接收端。

## 在程式碼中傳播追蹤 {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` 會建立追蹤內容；`withTrace` 則將其作用域套用至非同步工作。Netron 會在支援的 RPC 呼叫之間攜帶該內容。在日誌記錄器處理器中讀取 `currentTrace()` 可一致地附加 ID。這不會測量 Span 持續時間，也不會將追蹤傳送至外部收集器。

## 典型的已量測服務 {#a-typical-instrumented-service}

服務可以在想要測量的作業周圍呼叫此包裝函式：

```typescript
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export async function measure<T>(
  metrics: IMetricsService,
  method: string,
  operation: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const labels = { app: 'my-service', method };
  try {
    const result = await operation();
    metrics.recordTyped('counter', 'work_completed_total', labels, 1);
    return result;
  } catch (error) {
    metrics.recordTyped('counter', 'work_errors_total', labels, 1);
    throw error;
  } finally {
    metrics.recordTyped('histogram', 'work_duration_seconds', labels,
      (performance.now() - started) / 1000);
  }
}
```

請保持 `method` 值的種類數量受限。`recordTyped` 會同時寫入登錄檔與歷史記錄佇列；`await metrics.flush()` 會讓已接受的觀測值可供歷史記錄查詢。此處儲存的計數器觀測值為增量，而登錄檔則公開其累計總和。`@Metrics` 是另一條路徑：需明確附加該服務，且只會輸出至登錄檔。

## 跨模組連接注意事項 {#cross-module-wiring-notes}

| 關注點 | 邊界說明 |
| --- | --- |
| RPC 測量 | 需明確進行量測；`collection.rpc` 不會安裝自動處理常式 |
| 健康檢查探測 | `isAlive()` 在可呼叫時回傳 true；`isReady()` 會拒絕 `unhealthy` 並接受 `degraded`；HTTP 路由屬於應用程式程式碼 |
| 指標文字格式 | `getPrometheusText()` 是選用的登錄檔匯出功能，與 SQL 歷史記錄分離 |
| 中繼站 | 應用程式需呼叫發射器或提供橋接器；沒有自動的指標/日誌/Span 訂閱 |
| SQL 與中繼站傳遞 | 指標提交與中繼站確認為各自獨立的操作；若需兩者的不可分割性，請使用交易型寄件匣（transactional outbox）模式 |

## 正式環境檢查清單 {#production-checklist}

- 透過一般記錄、排清與查詢路徑驗證自訂觀測值。
- 檢查佇列遺失/錯誤讀數，並驗證所選儲存區在重新啟動後的復原能力。
- 從實際用戶端驗證探測路由與存取原則。
- 在排空（drain）中繼站之前先停止生產者；預留時間讓待處理的寫入完成。
- 在模擬中斷期間測試接收端確認、重試與重複資料處理。
- 僅在部署需要時才設定抓取器（scraper）或外部匯出器。

## 延伸閱讀 {#see-also}

- [日誌記錄 / 概觀](../logging/overview.md) 與各頁面參考文件
- [追蹤](../tracing.md) — 完整追蹤基本元件參考
- [`titan-metrics`](../modules/metrics.mdx) — 完整指標參考
- [`titan-health`](../modules/health.mdx) — 完整健康檢查參考
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — 中繼站參考
- [最佳實務 / 可觀測性](../best-practices/observability.md)
