---
sidebar_position: 3
id: "zh-tw/titan/recipes/worker-fleet"
slug: "/zh-tw/docs/titan/recipes/worker-fleet"
title: "Worker 叢集"
description: "跨 Pod 的背景工作處理 — 程序管理員、分散式鎖、排程器與指標。"
locale: "zh-tw"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Worker 叢集 {#worker-fleet}

使用排程器派送、Redis 租約（lease）與受監管的 Worker 來處理背景工作。租約負責協調時間區間，並無法保證業務副作用僅執行一次（exactly-once）；請在擁有該操作的儲存空間中持久化冪等性（idempotency）與完成狀態。

## 架構組成 {#shape}

- `titan-scheduler` 負責註冊並呼叫 cron、interval 與 timeout 處理函式。
- `titan-lock` 可為排程器提供每次觸發的協調租約。
- `titan-pm` 透過明確的 API 呼叫建立受監管的 Worker 或 Worker 池。
- `titan-metrics` 記錄明確埋點的工作項目，並查詢已寫入的歷史紀錄。

請在每次啟動時註冊處理函式。序列化的排程器狀態無法重建任意的函式閉包（closure），而程序重新啟動也可能會中斷已受理的工作。

## 架構 {#architecture}

```mermaid
flowchart TB
  subgraph "Pod A"
    SchedA[titan-scheduler<br/>cron tick]
    SchedA --> WL_A{distributed lock?}
    WL_A -- acquired --> RunA[run job]
    WL_A -- held --> SkipA[skip]
    RunA --> PoolA[titan-pm worker pool]
    PoolA --> WorkerA1[Worker]
    PoolA --> WorkerA2[Worker]
  end

  subgraph "Pod B"
    SchedB[titan-scheduler<br/>cron tick]
    SchedB --> WL_B{distributed lock?}
    WL_B -- held --> SkipB[skip]
  end

  WL_A -.atomic.-> Redis[(Redis)]
  WL_B -.atomic.-> Redis
  RunA --> Metrics[titan-metrics]
  Health[titan-health] -.indicators.-> Redis
```

## `AppModule` {#appmodule}

```typescript
import { Module } from '@omnitron-dev/titan';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanLockModule, LOCK_SERVICE_TOKEN, type IDistributedLockService }
  from '@omnitron-dev/titan-lock';
import { SchedulerModule } from '@omnitron-dev/titan-scheduler';
import { ProcessManagerModule } from '@omnitron-dev/titan-pm';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanRedisModule.forRoot({ config: { url: process.env.REDIS_URL } }),
    TitanLockModule.forRoot({ keyPrefix: 'worker-locks', defaultTtl: 60_000 }),
    SchedulerModule.forRootAsync({
      inject: [LOCK_SERVICE_TOKEN],
      useFactory: (lockProvider: IDistributedLockService) => ({
        enabled: true,
        timezone: 'UTC',
        distributed: { enabled: true, lockTTL: 60_000 },
        lockProvider,
        shutdownTimeout: 30_000,
      }),
    }),
    ProcessManagerModule.forRoot({ isolation: 'worker', handleSignals: false }),
    TitanMetricsModule.forRoot({ appName: 'worker-fleet', storage: { type: 'memory' } }),
  ],
})
export class AppModule {}
```

將您的工作提供者（provider）加入功能模組，或使用 `SchedulerModule.forFeature([...])`。此範例刻意使用揮發性（volatile）指標歷史紀錄：若要使用 SQL，需明確設定介面卡、連線與結構描述（schema）。Redis 排程器持久化同樣需要明確建構的提供者，且不會將處理函式轉換為持久化工作流程。

## 經協調的排程任務 {#a-scheduled-task-exactly-once}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { Schedulable, Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Injectable()
@Schedulable()
class CleanupTasks {
  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup:hourly', timezone: 'UTC' })
  async hourlyCleanup() {
    await deleteExpiredRecords(); // application operation with idempotent effects
  }
}
```

透過上述設定中的 `distributed.enabled` 與 `lockProvider`，排程觸發會競爭一個由工作項目與時間區間衍生而來的鍵值。排程器會持續持有該租約直到 TTL 到期，而不會在處理函式快速結束後就立即釋放。單純使用 `@WithDistributedLock` 會在函式回傳時釋放鎖定，因此稍後的 Pod 仍可能取得鎖定並在同一小時內再次執行。這兩種方式都無法提供「精確一次」（exactly-once）的保證：程序暫停、TTL 過期、副作用執行失敗，以及取得鎖定的節點當機等情況，依然需要復原邏輯。手動呼叫 `triggerJob` 會略過排程觸發的協調機制。

## CPU 密集型 Worker 池 {#a-cpu-bound-worker-pool}

建立一次 Worker 池並在多個請求之間重複使用。Worker 池本身就是服務代理（service proxy），請直接在其上呼叫 Worker 的公開方法：

```typescript
import { Process, Public, ProcessManager } from '@omnitron-dev/titan-pm';

@Process({ name: 'calculation-worker' })
export class CalculationWorker {
  @Public()
  sumSquares(limit: number): number {
    if (!Number.isInteger(limit) || limit < 0 || limit > 100_000) {
      throw new RangeError('limit must be an integer from 0 to 100000');
    }
    let total = 0;
    for (let i = 0; i < limit; i++) total += i * i;
    return total;
  }
}

export async function createCalculationPool(pm: ProcessManager) {
  return pm.pool(CalculationWorker, { size: 2 });
}
```

請遵循 [PM 進入點需求](../modules/pm.mdx)，將 Worker 類別放在可匯入的模組中。宿主（host）會在相依項目仍可用時停止受理新請求，並等待 `pm.shutdown()` 完成。`ProcessManagerModule` 不會自動安裝該關閉橋接機制；`handleSignals: true` 是一個獨立的選用（opt-in）設定。切勿為每個請求建立新的 Worker 池。

## 跨模組接線注意事項 {#cross-module-wiring-notes}

| 關注項目 | 必要行為 |
| --- | --- |
| 排程器協調 | 提供鎖定提供者並啟用分散式模式；僅有 Redis 連線並不足夠 |
| 處理函式復原 | 在每次啟動時註冊可呼叫的處理函式；持久化無法還原閉包 |
| 業務副作用 | 以交易方式儲存冪等性與完成狀態；持有租約不等於完成憑證 |
| PM 關閉 | 由宿主等待 `shutdown`；訊號處理常式為選用設定 |
| 資源限制 | 驗證所選 spawner 的強制執行機制；`resources.maxCpu` 並非 CPU 配額（quota）實作 |
| 指標 | 提供自訂的 `app` 標籤並進行明確埋點；設定 SQL 介面卡以進行持久化 |

## 正式環境檢查清單 {#production-checklist}

- 在相互競爭的節點上實際演練排程觸發路徑，包含模擬停滯的租約持有者。
- 驗證業務操作本身的重新啟動復原能力與冪等性。
- 在啟動時重新註冊處理函式，並確認預期的排程工作皆已成功探索。
- 重複使用 Worker 池、停止受理請求、等待 PM 關閉完成，然後再關閉共用連線。
- 透過記錄、排清（flush）與查詢來驗證指標歷史紀錄，並檢查儲存錯誤或遺失情況。
- 在需要作業系統配額的位置設定主機或容器層級的資源限制。

## 延伸閱讀 {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — 完整排程器參考文件
- [`titan-lock`](../modules/lock.mdx) — 分散式鎖定語意
- [`titan-pm`](../modules/pm.mdx) — 程序管理員完整參考文件
- [韌性 / 重試](../resilience/retry.md) — 搭配重試機制以處理暫時性失敗
