---
sidebar_position: 2
id: "zh-tw/titan/recipes/api-service"
slug: "/zh-tw/docs/titan/recipes/api-service"
title: "API 服務堆疊"
description: "以明確的身份驗證、快取、健康檢查與監測邊界組合 API 基礎設施。"
locale: "zh-tw"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# API 服務堆疊 {#api-service-stack}

本方案為 API 應用程式組合所需的提供者（provider）。匯入這些模組並不會自動公開 HTTP 伺服器、授權請求或監測每個方法；應用程式必須自行將這些提供者連接到其服務與傳輸路徑。

## 架構組成 {#shape}

| 需求 | 實作邊界 |
| --- | --- |
| 身份驗證 | 設定 Netron 身份驗證與應用程式授權；`titan-auth` 提供驗證基本元件 |
| 資料庫 | 提供連線、結構描述與儲存庫（repository）政策 |
| 快取 | 從本機快取開始；共用 L2 快取需要實作 `IL2CacheAdapter` |
| 速率限制 | 檢查由已驗證呼叫端身份衍生出的鍵值；共用儲存體必須實際完成連線 |
| 健康檢查 | 註冊相依性指標並明確公開任何 HTTP 探測路由 |
| 指標 | 記錄應用程式觀測資料並選擇歷史儲存體；選用的文字輸出則獨立處理 |

## 架構 {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

應用程式負責實作從請求處理到速率限制、快取與指標的流程箭頭。請為就緒（readiness）政策所需的相依性設定健康檢查指標；匯入模組並不會自動註冊所有相依性。

## `AppModule` {#appmodule}

此提供者設定假設 PostgreSQL 與 Redis 均已就緒。它使用記憶體內快取與指標歷史記錄，使其生命週期保持明確。

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

請在啟動前驗證必要的設定。在公開監聽器之前，先註冊應用程式的服務提供者並設定其 [Netron 身份驗證](../netron/authentication.md)。驗證設定請參閱[身份驗證模組](../modules/auth.mdx)；單獨匯入該模組並不會驗證 Netron 呼叫。

當設定 `storageType: 'redis'` 時，速率限制工廠會使用預設的 Redis 服務。若未註冊預設的 Titan Redis 用戶端，該工廠會擲回錯誤（它**不會**退回至記憶體模式），因此在使用以 Redis 為後端的速率限制之前，請先註冊 `TitanRedisModule`。Redis 名稱不會隱式將用戶端指派給其他模組。請透過[儲存配接器合約](../modules/metrics.mdx#storage-and-commit-boundaries)新增 SQL 指標持久層。

## 典型的 `@Service` {#a-typical-service}

服務可以建立一次此讀取器，並在授權與速率限制之後呼叫它。呼叫端提供快取、指標提供者與儲存庫查詢；此輔助函式屬於應用程式程式碼，而非 Titan 匯出的元件。

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

針對相依於租戶的結果，請在鍵值中包含已驗證的租戶，並在回傳資料前強制執行儲存庫的存取政策。切勿將結果快取在由不同存取權限呼叫端共用的鍵值下。在寫入成功後，請使受影響的鍵值失效。此輔助函式僅在該輔助函式執行個體內部合併並行載入；它既非分散式交易，也不是冪等性帳本。

`recordTyped` 會更新登錄表並將歷史樣本排入佇列。相對地，`@Metrics` 需要搭配 `attachMetricsService(instance, service)` 使用，且僅會更新登錄表。這兩條路徑都不會由 `collection.rpc` 自動安裝。

## 跨模組接線注意事項 {#cross-module-wiring-notes}

| 考量項目 | 必要接線方式 |
| --- | --- |
| 共用快取 | 實作或提供 `IL2CacheAdapter`；原始的 `ioredis` 用戶端無法滿足快取配接器合約 |
| 資料庫健康狀態 | 透過配接器提供 `execute`、`raw` 或 `query`；無法直接傳入 Kysely 物件 |
| Redis 健康狀態 | 明確將選定的用戶端傳入指標中 |
| JWT 撤銷 | 驗證快取到期並不等於權杖撤銷；請另外實作所需的撤銷／工作階段政策 |
| 方法驗證裝飾器 | `@RequireAuth` 需要 `__authMiddleware__` 以及包含標頭的類請求引數；任意的 RPC 引數無法提供該上下文 |
| 速率限制裝飾器 | 會解析 `__rateLimitService__` 或環境中已設定的服務；若無服務則會允許呼叫。請使用已驗證的身份作為鍵值 |
| 健康檢查端點 | `HealthService` 提供檢查結果；由應用程式路由決定 HTTP 狀態碼、存取權限與存活／就緒（liveness/readiness）政策 |
| 清理作業 | 停止生產者並等待持久化完成；明確呼叫[生命週期合約](../modules/lifecycle-reference.mdx)所要求的清理函式 |

## 正式環境檢查清單 {#production-checklist}

- 驗證已通過身份驗證的用戶端路徑，以及對未授權操作的拒絕處理。
- 透過服務實際測試快取未命中、寫入、失效與租戶隔離。
- 使用實際的共用後端驗證跨應用程式執行個體的速率限制。
- 註冊並測試相依性健康檢查指標；切勿僅依據記憶體檢查即標記為就緒（ready）。
- 記錄、排清（flush）並查詢已知指標；記憶體內的歷史記錄會在重新啟動後消失。
- 使用選定的儲存體與連線擁有者測試關機與復原流程。

這些模組並未內建 `/metrics`、`/healthz` 或 `/readyz` HTTP 監聽器。請自行公開並保護部署實際所需的路由。

## 延伸閱讀 {#see-also}

- [Worker 叢集](./worker-fleet.md) — 當工作負載為非同步作業而非請求處理常式時
- [可觀測性堆疊](./observability-stack.md) — 超越指標：結合追蹤（traces）與 telemetry-relay 進行跨 Pod 傳輸
- [多租戶 SaaS](./multi-tenant-saas.md) — 以 RLS 驅動的租戶隔離擴充此堆疊
