---
sidebar_position: 4
id: "zh/titan/recipes/observability-stack"
slug: "/zh/docs/titan/recipes/observability-stack"
title: "可观测性技术栈"
description: "日志、指标、链路追踪与健康检查——通过遥测中继完成采集与传输。"
locale: "zh"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# 可观测性技术栈 {#observability-stack}

组合应用所需的可观测性信号：结构化日志、显式指标、链路追踪上下文以及基于拉取的健康检查。可选的遥测中继会将应用提供的记录转发至应用提供的接收端。这些模块均不会自动安装外部可观测性后端。

## 组件形态 {#shape}

| 组件 | 应用获得的能力 | 应用需提供的部分 |
| --- | --- | --- |
| 日志（Logger） | 结构化 Pino 日志、处理器与传输目标（transport） | 输出目标及任意链路追踪上下文处理器 |
| 指标（Metrics） | 注册表、进程采样、历史队列与存储适配器 | 业务/RPC 埋点、自定义 `app` 标签以及 SQL 连接与 Schema |
| 链路追踪（Tracing） | 链路追踪上下文与异步作用域传播 | 按需自行实现的 Span 记录与导出 |
| 健康检查（Health） | 指示器检测结果及可选的 Netron RPC 服务 | HTTP 探针路由及任意自定义依赖检查 |
| 中继（Relay） | 有界缓冲区、可选 WAL、重试与确认（ack）处理 | 信号桥接逻辑、经过认证的传输通道以及持久化接收端 |

## 架构 {#architecture}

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

图中标注为 configured 或 explicit 的箭头均需编写应用代码实现。仅链路追踪上下文（trace context）本身并非可导出的耗时 Span；读取注册表也不会自动填充指标历史记录。

## `AppModule` — 生产者端 {#appmodule--producer-side}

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

这会在创建指标提供程序时启动本地进程采集。内存中的历史记录在重启后会丢失。如需持久化，请按照[指标存储](../modules/metrics.mdx#storage-and-commit-boundaries)中的说明提供 SQL 适配器、连接及 Schema。`collection.rpc` 和 `collection.custom` 不控制运行时埋点。

## 接入遥测中继 {#wiring-the-telemetry-relay}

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

请使用稳定的节点 ID 和持久化目录。`record` 最初仅将数据写入内存；WAL 写入发生在刷新（flush）时。在此边界之前发生崩溃、有界缓冲区丢弃以及 WAL 分段淘汰都可能导致记录丢失，可通过 `stats()` 检查这些情况。对于 producer/both 角色，默认启用 WAL；`wal: false` 可将其禁用。该中继没有内置的 Netron 传输通道，也没有内置的日志或指标桥接器。

## 聚合器 Pod {#aggregator-pod}

实现 `TelemetryAggregator.ingest(nodeId, entries)` 和 `query(filter)`，然后将该对象传入 `relay.setAggregator(...)`。经过认证的接收处理程序会调用 `relay.receive(nodeId, entries)`；中继本身不会开放端口。

仅在完成所需的持久化写入后再返回已确认的条目数。重试的批次可能包含重复记录，因此请按已认证的生产者对稳定的条目 ID 进行去重。部分确认会保留整个快照以供重试。平台未内置打包的 OTLP、Loki、Tempo 或 Prometheus remote-write 导出器；使用这些协议需要单独实现接收端。

## 在代码中传播链路追踪 {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` 用于创建上下文；`withTrace` 将其作用域绑定到异步任务。Netron 会在受支持的 RPC 调用之间传递该上下文。在日志处理器中读取 `currentTrace()` 可以一致地附加追踪 ID。这不会测量 Span 耗时，也不会将链路数据发送至外部收集器。

## 典型的已埋点服务 {#a-typical-instrumented-service}

服务可以在需要度量的操作外围调用如下包装器：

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

请确保 `method` 的取值集合有限（有界）。`recordTyped` 会同时写入注册表和历史队列；`await metrics.flush()` 会使已接收的观测数据可用于历史查询。此处存储的计数器观测值为增量，而注册表暴露的是其累计总和。`@Metrics` 则是另一条路径：需要显式挂载服务，且仅输出到注册表。

## 跨模块连接注意事项 {#cross-module-wiring-notes}

| 关注点 | 边界 |
| --- | --- |
| RPC 度量 | 需显式埋点；`collection.rpc` 不会安装自动处理器 |
| 健康探针 | 当可调用时 `isAlive()` 返回 true；`isReady()` 拒绝 `unhealthy` 并接受 `degraded`；HTTP 路由由应用代码负责 |
| 指标文本 | `getPrometheusText()` 是可选的注册表导出方式，与 SQL 历史记录相互独立 |
| 中继 | 应用需调用发送器或提供桥接器；不会自动订阅指标、日志或 Span |
| SQL 与中继投递 | 指标提交与中继确认是相互独立的操作；在需要原子性的场景下请使用事务性发件箱（transactional outbox） |

## 生产环境检查清单 {#production-checklist}

- 通过常规的记录、刷新与查询路径验证自定义观测数据。
- 检查队列丢失/错误计数，并验证所选存储在重启后的恢复能力。
- 从真实客户端验证探针路由与访问策略。
- 在排空（drain）中继之前先停止生产者，并为待处理的写入留出充足时间。
- 在模拟故障期间测试接收端确认、重试与重复数据处理逻辑。
- 仅当部署确实需要时，再配置抓取器（scraper）或外部导出器。

## 另请参阅 {#see-also}

- [日志 / 概览](../logging/overview.md)及各分页参考文档
- [链路追踪](../tracing.md) — 完整链路追踪原语参考
- [`titan-metrics`](../modules/metrics.mdx) — 完整指标参考
- [`titan-health`](../modules/health.mdx) — 完整健康检查参考
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — 中继参考
- [最佳实践 / 可观测性](../best-practices/observability.md)
