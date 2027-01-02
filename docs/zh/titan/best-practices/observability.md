---
sidebar_position: 3
id: "zh/titan/best-practices/observability"
slug: "/zh/docs/titan/best-practices/observability"
title: "可观测性"
description: "日志、指标、链路追踪——三大支柱及其各自的使用方法。"
locale: "zh"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "5af01d4b42502ae1"
---

# 可观测性 {#observability}

三大支柱，各自承担不同职责：

| 支柱 | 回答的问题 | 单事件开销 |
| ---- | ---------- | ---------- |
| 日志 | “发生了什么？”——单个事件的精确上下文 | 最高 |
| 指标 | “有多少、多频繁？”——大量事件的聚合统计 | 最低 |
| 链路追踪 | “请求是如何流转的？”——事件之间的关联关系 | 中等 |

每项支柱都能回答其他支柱无法回答的问题，三者缺一不可。

## 日志 {#logs}

用于记录日后可能需要排查的每一个事件。结构化、上下文完整、日志级别恰当。

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

避免以下做法：

- 在高频循环中不经采样直接输出日志。
- 记录敏感信息（请使用 `RedactionProcessor`）。
- 不限制对象大小直接打印日志——这会导致单条日志长达数兆字节。

→ 参见[日志](../logging/overview.md)。

## 指标 {#metrics}

用于记录你希望绘制图表、配置告警或进行聚合查询的每一个度量值。

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

三种指标类型：

- **Counter（计数器）**——单调递增，用于统计事件总次数。
- **Gauge（仪表盘）**——瞬时值，用于反映当前大小、当前连接数等状态。
- **Histogram（直方图）**——数值分布，用于统计延迟、数据大小等分布情况。

基数（Cardinality）至关重要：标签值的每一种唯一组合都会创建一个独立的时间序列。`tier=basic|pro|enterprise` 是合理的（仅 3 条序列）；`userId=…` 则不可取（会产生数百万条序列）。

→ 参见 [titan-metrics](../modules/metrics)。

## 链路追踪 {#traces}

用于定位究竟是哪个服务的哪一次调用导致了变慢或失败。每次请求对应一条 trace，子操作则记录为 span。

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

不要为每一次函数调用都创建 span。应当为以下操作埋点 span：

- 入站 RPC / HTTP 调用（在入口中间件中串联 `extractTraceparent(req.headers)` 与 `withTrace` —— Netron 在 `v0.4.51` 中不会自动提取 `traceparent`）。
- 出站 HTTP / 数据库 / RPC 调用（显式注入 `formatTraceparent(currentTrace())`）。
- 可能发生失败的耗时工作单元。

→ 参见[链路追踪](../tracing.md)。

## 需要埋点的内容 {#what-to-instrument}

规范的服务通常会暴露以下信号：

| 信号 | 类型 | 用途 |
| ---- | ---- | ---- |
| `rpc_requests_total{method,status}` | Counter | 吞吐量、错误率 |
| `rpc_request_duration_seconds{method}` | Histogram | 延迟分布 |
| `db.query.duration_ms{table}` | Histogram | 数据库长尾延迟 |
| `outbound.duration_ms{provider}` | Histogram | 第三方服务性能 |
| `cache.hit_rate{cache}` | Gauge | 缓存命中效果 |
| `app.active_connections{transport}` | Gauge | 资源利用率 |
| `lifecycle.boot_ms` | Histogram | 启动 SLA |

`rpc_requests_total` 与 `rpc_request_duration_seconds` 这组指标由 `titan-metrics` 针对使用 `@omnitron-dev/titan-metrics` 中 `@TrackMetrics` 装饰器修饰的方法自动上报（未修饰的 RPC 方法不会自动上报；注意耗时单位遵循 Prometheus 惯例，以**秒**为单位）。其余指标均为示例名称，供你在各服务中按需接入。自定义指标用于记录特定业务领域的度量值。

## 告警策略 {#alerting-policy}

应对以下情况配置告警：

- **错误率**——`rpc_requests_total{status=error}` 除以 `rpc_requests_total` 超出阈值。
- **延迟**——`rpc_request_duration_seconds` 的 P99 > SLO。
- **资源耗尽**——连接池已满、队列深度过高。
- **健康状态**——就绪状态（readiness）变为 `unhealthy`。

不要对以下情况配置告警：

- 单条日志（日志用于排查问题，而非触发告警）。
- 非错误类的计数器速率变化（info 级别的变化无需呼叫值班人员）。
- 微小波动（延迟增加 5% 属于正常噪声）。

## 关联 {#correlation}

三大支柱通过共享标识符实现关联：

- **`traceId`**——同一条链路中的所有日志行和所有 span 共享同一个 `traceId`。
- **`service` / `method`**——同时作为指标的标签和日志的字段。
- **`userId` / `requestId`**——同时作为日志字段和 span 属性。

实际排查流程：在监控面板中发现某个慢请求（指标）带有 `traceId`；根据该 `traceId` 拉取链路（span）以查看耗时瓶颈所在；再按 `traceId` 检索日志，查看每个 span 内具体发生了什么。

## 反模式 {#anti-patterns}

- **只用单一支柱。**只有日志无法做聚合；只有指标无法深入排查；只有链路追踪无法量化统计。请同时使用三者。
- **把日志当指标用。**通过 `grep error /var/log/app.log` 统计数量既缓慢、脆弱又容易丢失数据。应上报计数器，并基于计数器告警。
- **把指标当日志用。**带有 `userId` 标签的指标会产生高基数时间序列，从而撑爆指标后端。按用户维度的数据应记录在日志中。
- **不采样直接全量追踪。**每一个 span 都会写入采集器，带来实打实的成本开销。大规模场景下应进行采样（由 relay 负责处理）。
