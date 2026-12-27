---
sidebar_position: 3
id: "zh/titan/best-practices/observability"
slug: "/zh/docs/titan/best-practices/observability"
title: "可观测性"
description: "日志、指标、链路追踪——三大支柱及其各自的使用方式。"
locale: "zh"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "3aaf409da85e542b"
---

# 可观测性 {#observability}

三大支柱，三种用途：

| 支柱     | 回答的问题                                               | 单事件成本 |
| -------- | -------------------------------------------------------- | ---------- |
| 日志     | “发生了什么？”——单个事件的精确上下文                     | 最高       |
| 指标     | “有多少、多频繁？”——跨大量事件的聚合统计                 | 最低       |
| 链路追踪 | “工作是如何流转的？”——事件之间的关联关系                 | 中等       |

每个支柱都回答了其他支柱无法解答的问题。三者缺一不可。

## 日志 {#logs}

用于记录未来某天可能需要排查的每一个事件。结构化、包含上下文、日志级别恰当。

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

避免：

- 在高频循环中无采样地记录日志。
- 记录敏感信息（请使用 `RedactionProcessor`）。
- 记录未限制大小的对象——它们最终会膨胀到数兆字节。

→ 参见[日志记录](../logging/overview.md)。

## 指标 {#metrics}

用于任何需要绘制图表、配置告警或聚合查询的数值。

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

三种指标类型：

- **Counter（计数器）** — 单调递增。事件的总计数。
- **Gauge（仪表盘）** — 瞬时值。当前大小、当前连接数。
- **Histogram（直方图）** — 数值分布。延迟、大小。

基数（Cardinality）至关重要：标签值的每一种唯一组合都会创建一个独立的时间序列。`tier=basic|pro|enterprise` 是合理的（3 个序列）；而 `userId=…` 则不可行（数百万个序列）。

→ 参见 [titan-metrics](../modules/metrics)。

## 链路追踪 {#traces}

用于定位是哪个服务的哪次调用导致了延迟或失败。每次请求对应一条 Trace，子操作对应 Span。

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

不要为每个函数调用都创建 Span。仅对以下操作创建 Span：

- 入站 RPC 调用（Netron 会自动完成）。
- 出站 HTTP / DB 调用（需由你自行负责）。
- 可能失败的耗时工作单元。

→ 参见[链路追踪](../tracing.md)。

## 需要埋点的信号 {#what-to-instrument}

标准服务暴露以下信号：

| 信号                                           | 类型      | 用途               |
| ---------------------------------------------- | --------- | ------------------ |
| `rpc_requests_total{method,status}`            | Counter   | 吞吐量、错误率     |
| `rpc_request_duration_seconds{method}`         | Histogram | 延迟分布           |
| `db.query.duration_ms{table}`                  | Histogram | 数据库长尾延迟     |
| `outbound.duration_ms{provider}`               | Histogram | 第三方服务性能     |
| `cache.hit_rate{cache}`                        | Gauge     | 缓存命中效率       |
| `app.active_connections{transport}`            | Gauge     | 资源利用率         |
| `lifecycle.boot_ms`                            | Histogram | 启动 SLA           |

`rpc_requests_total` / `rpc_request_duration_seconds` 这组指标由 `titan-metrics` 自动上报（注意：持续时间遵循 Prometheus 规范，以**秒**为单位）。其余为各服务按需接入的示例信号名称。自定义指标用于度量特定业务领域的量化指标。

## 告警策略 {#alerting-policy}

应对以下情况配置告警：

- **错误率** — `rpc_requests_total{status=error}` 除以 `rpc_requests_total` 超过阈值。
- **延迟** — `rpc_request_duration_seconds` p99 > SLO。
- **资源耗尽** — 连接池满、队列深度过高。
- **健康状态** — 就绪状态变为 `unhealthy`。

不要对以下情况配置告警：

- 单条日志（日志用于排查问题，而非告警）。
- 非错误的计数器速率变化（info 级别的变化无需呼叫任何人处理）。
- 微小波动（5% 的延迟上升属于正常噪声）。

## 关联分析 {#correlation}

三大支柱通过共享标识符实现关联：

- **`traceId`** — 在同一条 Trace 下的每一条日志和每一个 Span 中保持一致。
- **`service` / `method`** — 指标上的标签，日志中的字段。
- **`userId` / `requestId`** — 日志中的字段和 Span 属性。

实际排查流程：监控面板（指标）中发现一个慢请求，获取其 `traceId`；拉取该 Trace（Span）查看耗时分布；再按 `traceId` 检索日志，查看每个 Span 中具体发生了什么。

## 反模式 {#anti-patterns}

- **单一支柱。** 只有日志：无法聚合统计。只有指标：无法深入排查。只有链路追踪：无法量化全局。请结合使用三大支柱。
- **把日志当指标用。** 靠统计 `grep error /var/log/app.log` 既慢又脆弱，还容易漏数据。请上报 Counter 指标，并基于该指标配置告警。
- **把指标当日志用。** 带有 `userId` 标签的指标会产生高基数时间序列，从而撑爆指标后端存储。每用户的明细数据请使用日志记录。
- **无采样的链路追踪。** 每个 Span 都会进入采集器，这会带来实实在在的成本。请在大规模场景下进行采样（中继器会自动处理）。
