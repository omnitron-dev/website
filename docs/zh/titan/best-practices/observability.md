---
sidebar_position: 3
id: "zh/titan/best-practices/observability"
slug: "/zh/docs/titan/best-practices/observability"
title: "可观测性"
description: "日志、指标与链路追踪——三大支柱及其各自的使用方式。"
locale: "zh"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "95dce026dfa349d4"
---

# 可观测性 {#observability}

三大支柱，三种用途：

| 支柱     | 回答的问题                                     | 单事件成本 |
| -------- | ---------------------------------------------- | ---------- |
| 日志     | “发生了什么？”——单个事件的精确上下文           | 最高       |
| 指标     | “有多少、有多频繁？”——大量事件的聚合统计       | 最低       |
| 链路追踪 | “工作流是如何流转的？”——事件之间的关联关系     | 中等       |

每个支柱都能回答其他支柱无法回答的问题，三者缺一不可。

## 日志 {#logs}

用于记录日后可能需要排查的每一个事件。结构化、包含上下文且级别恰当。

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

避免以下做法：

- 在紧凑循环中不加采样地记录日志。
- 记录敏感信息（请使用 `RedactionProcessor`）。
- 记录未限制大小的对象——它们最终可能会膨胀到数兆字节。

→ 参见[日志](../logging/overview.md)。

## 指标 {#metrics}

用于记录你希望绘制图表、配置告警或进行聚合查询的每一个量化数据。

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

三种指标类型：

- **Counter（计数器）**——单调递增，表示事件的总计数。
- **Gauge（仪表盘）**——时间点瞬时值，如当前大小、当前连接数。
- **Histogram（直方图）**——数值分布，如延迟、数据大小。

基数（Cardinality）至关重要：标签值的每一种唯一组合都会创建一个独立的时间序列。`tier=basic|pro|enterprise` 是合理的（3 个序列）；`userId=…` 则不可行（数百万个序列）。

→ 参见 [titan-metrics](../modules/metrics)。

## 链路追踪 {#traces}

用于定位是哪一次对哪个服务的调用导致了响应缓慢或请求失败。每次请求对应一条链路（Trace），子操作对应其中的跨度（Span）。

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

不要为每个函数调用都创建 Span。应当为以下操作创建 Span：

- 入站 RPC / HTTP 调用（在入口中间件中接入 `extractTraceparent(req.headers)` + `withTrace`——`Netron` 在 `v0.4.46` 中不会自动提取 `traceparent`）。
- 出站 HTTP / 数据库 / RPC 调用（显式注入 `formatTraceparent(currentTrace())`）。
- 可能发生故障的耗时工作单元。

→ 参见[链路追踪](../tracing.md)。

## 埋点内容 {#what-to-instrument}

一个规范的服务通常会暴露以下信号：

| 信号                                   | 类型                | 用途           |
| -------------------------------------- | ------------------- | -------------- |
| `rpc_requests_total{method,status}`    | Counter（计数器）   | 吞吐量、错误率 |
| `rpc_request_duration_seconds{method}` | Histogram（直方图） | 延迟分布       |
| `db.query.duration_ms{table}`          | Histogram（直方图） | 数据库尾部延迟 |
| `outbound.duration_ms{provider}`       | Histogram（直方图） | 第三方服务性能 |
| `cache.hit_rate{cache}`                | Gauge（仪表盘）     | 缓存命中效率   |
| `app.active_connections{transport}`    | Gauge（仪表盘）     | 资源利用率     |
| `lifecycle.boot_ms`                    | Histogram（直方图） | 启动 SLA       |

`rpc_requests_total` / `rpc_request_duration_seconds` 这组指标由 `titan-metrics` 自动发出（注意：遵循 Prometheus 规范，持续时间的单位为**秒**）。其余信号则是各服务自行接入的示例名称。自定义指标用于记录特定业务领域的量化数据。

## 告警策略 {#alerting-policy}

针对以下情况设置告警：

- **错误率**——`rpc_requests_total{status=error}` 除以 `rpc_requests_total` 的值超过阈值。
- **延迟**——`rpc_request_duration_seconds` p99 > SLO。
- **资源耗尽**——连接池已满、队列深度过高。
- **健康状态**——就绪状态（readiness）反转为 `unhealthy`。

不要针对以下情况设置告警：

- 单条日志（日志用于排查问题，而非触发告警）。
- 非错误类的计数器速率变化（info 级别的变化无需通知值班人员）。
- 细微的正常波动（例如 5% 的延迟上升属于正常噪声）。

## 关联 {#correlation}

三大支柱通过共享标识符实现关联：

- **`traceId`**——在同一次链路追踪的所有日志行和所有 Span 中保持一致。
- **`service` / `method`**——在指标中作为标签，在日志中作为字段。
- **`userId` / `requestId`**——在日志中作为字段，同时作为 Span 属性。

在实践中：仪表盘（指标）中的一次慢请求会带有一个 `traceId`；根据它拉取链路追踪（Span）以查看耗时分布；再按 `traceId` 拉取日志以查看每个 Span 中具体发生了什么。

## 反模式 {#anti-patterns}

- **只用单一支柱。** 仅有日志：无法聚合统计。仅有指标：无法深入排查。仅有链路追踪：无法量化评估。请结合使用全部三者。
- **将日志当作指标。** 通过 `grep error /var/log/app.log` 计数既缓慢又脆弱，还容易丢失数据。应当发出计数器指标，并针对计数器设置告警。
- **将指标当作日志。** 带有 `userId` 标签的指标会形成高基数时间序列，导致指标后端存储爆炸。请使用日志记录单用户维度的数据。
- **不带采样的全量追踪。** 每个 Span 都会进入收集器，带来实实在在的成本。在大规模场景下请启用采样（由 relay 负责处理）。
