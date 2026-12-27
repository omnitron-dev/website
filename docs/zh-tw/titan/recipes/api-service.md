---
sidebar_position: 2
id: "zh-tw/titan/recipes/api-service"
slug: "/zh-tw/docs/titan/recipes/api-service"
title: "API 服務堆疊"
description: "以明確的身份驗證、快取、健康狀態與檢測邊界組合 API 基礎設施。"
locale: "zh-tw"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# API 服務堆疊 {#api-service-stack}

這份實作指南為 API 應用程式組合所需的提供者（provider）。匯入這些模組並不會公開 HTTP 伺服器、授權請求或檢測每個方法。應用程式必須將這些提供者連接至其服務與傳輸路徑。

## 架構輪廓 {#shape}

| 需求 | 實作邊界 |
| --- | --- |
| 身份驗證 | 設定 Netron 身份驗證與應用程式授權；`titan-auth` 提供驗證基礎原語 |
| 資料庫 | 提供連線、結構描述（schema）與存放庫（repository）策略 |
| 快取 | 先從本機快取開始；共用 L2 快取需要 `IL2CacheAdapter` |
| 速率限制 | 檢查衍生自已驗證呼叫端身份的鍵值；共用儲存體必須實際完成連線 |
| 健康檢查 | 註冊相依性指標並明確公開所需的 HTTP 探針路由 |
| 指標 | 記錄應用程式觀測資料並選擇歷史紀錄儲存體；選用的文字輸出為獨立功能 |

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

應用程式負責實作從請求處理指向速率限制、快取與指標的箭頭流程。請為就緒（readiness）策略所需的相依性設定健康狀態指標；匯入模組並不會自動註冊每個相依性。

## `AppModule` {#appmodule}

此提供者組態假設 PostgreSQL 與 Redis 皆已就緒可用，並採用記憶體內快取與指標歷史紀錄，使兩者的生命週期明確可控。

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

請在啟動前驗證必要組態。在公開監聽器之前，先註冊應用程式的服務提供者並設定其 [Netron 身份驗證](../netron/authentication.md)。驗證組態請參閱 [auth](../modules/auth.mdx)；單純匯入該模組並不會對 Netron 呼叫進行身份驗證。

速率限制工廠會使用預設的 Redis 服務。若無法取得用戶端，其工廠可能會退回使用記憶體，因此請務必在執行中的應用程式裡確認實際選用的儲存體。Redis 名稱不會隱含指派用戶端給其他模組。若要加入 SQL 指標持久化，請使用[儲存配接器契約](../modules/metrics.mdx#storage-and-commit-boundaries)。

## 典型的 `@Service` {#a-typical-service}

服務可建立一次此讀取器，並在授權與速率限制之後呼叫它。呼叫端負責提供快取、指標提供者與存放庫查詢；此輔助程式屬於應用程式程式碼，而非 Titan 匯出的 API。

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

針對相依於租戶的結果，請在鍵值中包含已驗證的租戶，並在回傳資料前強制執行存放庫的存取策略。切勿將結果快取在由不同可見權限呼叫端共用的鍵值下。寫入成功後，請使受影響的鍵值失效。此輔助程式僅會在該輔助程式執行個體內合併並行載入請求；它並非分散式交易或冪等性帳本。

`recordTyped` 會更新登錄表（registry）並將歷史樣本排入佇列。相對地，`@Metrics` 需要呼叫 `attachMetricsService(instance, service)`，且只會更新登錄表。這兩條路徑都不會由 `collection.rpc` 自動安裝。

## 跨模組接線注意事項 {#cross-module-wiring-notes}

| 關注項目 | 必要接線設定 |
| --- | --- |
| 共用快取 | 實作或提供 `IL2CacheAdapter`；原始的 `ioredis` 用戶端無法滿足快取配接器契約 |
| 資料庫健康檢查 | 透過配接器提供 `execute`、`raw` 或 `query`；無法直接傳入 Kysely 物件 |
| Redis 健康檢查 | 將選用的用戶端明確傳遞給指標 |
| JWT 撤銷 | 驗證快取過期不等同於權杖撤銷；請另外實作所需的撤銷或工作階段策略 |
| 方法驗證裝飾器 | `@RequireAuth` 需要 `__authMiddleware__` 以及含有標頭的類請求引數；任意 RPC 引數不會提供該上下文 |
| 速率限制裝飾器 | 解析 `__rateLimitService__` 或環境中已設定的服務；若服務不存在則會放行該次呼叫。請使用已驗證的身份作為鍵值 |
| 健康檢查端點 | `HealthService` 提供檢查結果；由應用程式路由決定 HTTP 狀態碼、存取控制與存活／就緒（liveness/readiness）策略 |
| 清理作業 | 停止生產者並等待持久化完成；明確呼叫[生命週期契約](../modules/lifecycle-reference.mdx)所要求的清理程序 |

## 正式環境檢查清單 {#production-checklist}

- 驗證已通過身份驗證的用戶端路徑，以及對未授權操作的拒絕行為。
- 透過服務實際測試快取未命中（cache miss）、寫入、失效與租戶隔離。
- 使用實際的共用後端驗證跨應用程式執行個體的速率限制。
- 註冊並測試相依性健康狀態指標；切勿僅依據記憶體檢查就標記為就緒狀態。
- 記錄、排清（flush）並查詢已知指標；記憶體內歷史紀錄會在重啟後消失。
- 使用選定的儲存體與連線擁有者測試關閉與復原流程。

這些模組並未內建 `/metrics`、`/healthz` 或 `/readyz` HTTP 監聽器。請公開並保護部署實際需要的路由。

## 延伸閱讀 {#see-also}

- [Worker 機群](./worker-fleet.md) — 當工作負載為非同步任務而非請求處理常式時適用
- [可觀測性堆疊](./observability-stack.md) — 超越指標：結合追蹤（trace）與 telemetry-relay 進行跨 Pod 傳送
- [多租戶 SaaS](./multi-tenant-saas.md) — 以 RLS 驅動的租戶隔離擴充此堆疊
