---
sidebar_position: 3
id: "zh/titan/recipes/worker-fleet"
slug: "/zh/docs/titan/recipes/worker-fleet"
title: "Worker 集群"
description: "跨 Pod 后台任务处理——进程管理器、分布式锁、调度器与指标监控。"
locale: "zh"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Worker 集群 {#worker-fleet}

使用调度器分发、Redis 租约和受监控的 Worker 来处理后台任务。租约仅用于协调时间窗口，并不能保证业务副作用恰好执行一次。请在管理该操作的存储中持久化幂等性与完成状态。

## 核心组成 {#shape}

- `titan-scheduler` 用于注册并调用 cron、间隔（interval）与超时（timeout）处理器。
- `titan-lock` 可为调度器提供每次触发时的协同租约。
- `titan-pm` 通过显式 API 调用创建受监控的 Worker 或 Worker 池。
- `titan-metrics` 记录显式埋点的工作负载，并查询已提交的历史指标。

每次启动时都必须重新注册处理器。序列化的调度器状态无法重建任意函数闭包，且进程重启可能会中断已准入的任务。

## 架构 {#architecture}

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

请将你的任务提供者添加到功能模块或 `SchedulerModule.forFeature([...])` 中。示例刻意使用了易失性的指标历史记录：如需 SQL 持久化，必须显式配置适配器、连接与 Schema。Redis 调度器持久化同样需要显式构造的提供者，且不会将处理器自动转换为持久化工作流。

## 协同调度的定时任务 {#a-scheduled-task-exactly-once}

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

在按上述方式配置 `distributed.enabled` 和 `lockProvider` 后，定时触发会竞争一个由任务与时间窗口派生出的键。调度器会一直持有该租约直到 TTL 过期，而不会在快速处理器执行完毕后立即释放。普通的 `@WithDistributedLock` 会在方法返回时释放锁，因此同一小时内后续的 Pod 仍可能获取该锁并再次运行。但这两种方式均无法保证精确一次（exactly-once）语义：进程暂停、TTL 过期、副作用失败以及抢锁成功的节点崩溃等情况，仍然需要恢复逻辑来处理。此外，手动调用 `triggerJob` 会绕过定时触发协调机制。

## CPU 密集型 Worker 池 {#a-cpu-bound-worker-pool}

池只需创建一次，并在各请求之间复用。池本身即服务代理，直接在其上调用 Worker 的公共方法即可：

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

请遵循 [PM 入口点要求](../modules/pm.mdx)，将 Worker 类存放在可导入的模块中。宿主会在依赖项仍可用时停止准入并等待 `pm.shutdown()` 完成。`ProcessManagerModule` 不会自动安装该关闭桥接逻辑；`handleSignals: true` 是一个单独的可选配置。切勿为每个请求创建新的池。

## 跨模块装配注意事项 {#cross-module-wiring-notes}

| 关注点 | 必需行为 |
| --- | --- |
| 调度器协同 | 必须提供锁提供者并启用分布式模式；仅配置 Redis 连接是不够的 |
| 处理器恢复 | 每次启动时重新注册可调用的处理器；持久化无法恢复闭包 |
| 业务副作用 | 以事务方式存储幂等性与完成状态；持有租约不代表任务已完成 |
| PM 关闭 | 由宿主等待 `shutdown`；信号处理器为可选配置 |
| 资源限制 | 验证所选启动器（spawner）的强制执行能力；`resources.maxCpu` 并非 CPU 配额实现 |
| 指标 | 提供自定义 `app` 标签并显式埋点；如需持久化请配置 SQL 适配器 |

## 生产环境检查清单 {#production-checklist}

- 在相互竞争的节点上验证定时触发路径，包括模拟租约持有者停滞的场景。
- 验证业务操作自身的重启恢复能力与幂等性。
- 在启动时重新注册处理器，并观察确认预期的任务已被发现。
- 复用 Worker 池，依次执行停止准入、等待 PM 关闭，然后再关闭共享连接。
- 通过记录、刷写和查询流程验证指标历史，检查是否存在存储错误或数据丢失。
- 在需要操作系统级配额的场景下，设置宿主机或容器的资源限制。

## 另请参阅 {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — 调度器完整参考
- [`titan-lock`](../modules/lock.mdx) — 分布式锁语义
- [`titan-pm`](../modules/pm.mdx) — 进程管理器完整参考
- [韧性 / 重试](../resilience/retry.md) — 配合重试机制应对瞬时故障
