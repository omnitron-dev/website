---
sidebar_position: 4
id: "zh/titan/migrations/from-prom-client"
slug: "/zh/docs/titan/migrations/from-prom-client"
title: "从 prom-client 迁移"
description: "使用 titan-metrics 替代 prom-client。"
locale: "zh"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "2badd730beea2436"
---

# 从 prom-client 迁移 {#from-prom-client}

本指南适用于已在使用 `prom-client` 并希望接入 Titan 进程内埋点与时序存储的应用。`titan-metrics` 拥有独立的注册表，它既不是对 `prom-client` 的封装，也不是其 API 的直接兼容替代实现。文本格式暴露是可选的。在修改现有仪表盘之前，请先核对指标名称、单位、桶边界（bucket boundary）、标签以及计数器语义。

## 概览对比 {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService`（由 DI 提供的单例）           |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }`（不同的指标集） |
| 每个应用自定义注册表                      | 采集器 `appName`；自定义样本需显式指定 `app` 标签 |
| （无内置存储）                            | 默认基于内存；持久化需配置 SQL 适配器 + 连接 + schema |
| （手动清理）                              | `retention: { maxAge: '7d' }`（自动）          |
| （手动暴露路由）                          | 应用 HTTP 路由；Netron RPC 为不同协议          |

## 并行对比示例 {#a-side-by-side-concrete-example}

假设你目前按如下方式对 HTTP 处理程序进行埋点：

```typescript
// prom-client
import { Counter, Histogram, register, collectDefaultMetrics }
  from 'prom-client';

collectDefaultMetrics();

const httpRequests = new Counter({
  name: 'http_requests_total',
  help: 'HTTP requests',
  labelNames: ['route', 'status'],
});

const httpDuration = new Histogram({
  name: 'http_request_duration_ms',
  help: 'HTTP latency (ms)',
  labelNames: ['route'],
  buckets:    [5, 25, 100, 500, 2500],
});

app.post('/orders', async (req, res) => {
  const end = httpDuration.startTimer({ route: '/orders' });
  try {
    const order = await orders.create(req.body);
    res.json(order);
    httpRequests.inc({ route: '/orders', status: '200' });
  } catch (e) {
    httpRequests.inc({ route: '/orders', status: '500' });
    throw e;
  } finally { end(); }
});

app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});
```

Titan 示例会显式记录一个计数器。若需统计方法耗时，请在需要测量时长的操作周围使用 `recordTyped('histogram', ...)`：

```typescript
// titan-metrics
import { Module, Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule, MetricsService, METRICS_SERVICE_TOKEN }
  from '@omnitron-dev/titan-metrics';

@Service('orders@1.0.0')
class OrdersService {
  constructor(
    @Inject(METRICS_SERVICE_TOKEN) private readonly metrics: MetricsService,
  ) {}

  @Public()
  async create(input: CreateOrder) {
    const order = await this.repo.create(input);
    // Custom metrics use recordTyped — there is no counter/histogram
    // option on @Metrics.
    this.metrics.recordTyped('counter', 'orders_processed_total', { app: 'orders-api', status: 'ok' }, 1);
    return order;
  }
}

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName:    'orders-api',
      collection: { enabled: true, process: true, system: false },
      storage:    { type: 'memory' },
    }),
  ],
  providers: [OrdersService],
})
class AppModule {}
```

:::note
仅当通过 `attachMetricsService(instance, service)` 将实例关联到 `MetricsService` 后，`@Metrics()` 才会开始记录——`forRoot()` 不会自动为你完成此绑定。而命令式的 `recordTyped` 路径（使用注入的服务）无需额外接线即可直接工作。
:::

如果需要原始 Prometheus 文本：

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## 分步迁移 {#step-by-step-migration}

### 1. 安装模块，暂时保留 `prom-client` {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

暂不要卸载 `prom-client`——你将在最后一步将其移除。

### 2. 启动模块 {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` 替代了 `collectDefaultMetrics()`，用于采集 RSS、堆内存、CPU 和运行时间。（未内置事件循环延迟指标；如有需要，请自行注册一个 gauge。）

### 3. 逐个迁移指标 {#3-migrate-one-metric-at-a-time}

针对每个现有的 counter / gauge / histogram，编写对应的 Titan 实现：

```typescript
// Before
const userCreated = new Counter({
  name: 'users_created_total',
  help: 'Users created',
  labelNames: ['source'],
});
userCreated.inc({ source: 'web' });

// After
metrics.recordTyped('counter', 'users_created_total', { app: 'my-service', source: 'web' }, 1);
```

`recordTyped` 是规范 API——它在单次调用中同时维护 Prometheus 注册表与历史队列。历史数据在刷写（flush）后即可查询；自定义的 `app` 标签必须显式指定。计数器历史记录保存的是传入的观测值，而非注册表中的累计值。

### 4. 迁移暴露路由 {#4-migrate-the-exposition-route}

```typescript
// Before
app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});

// After (HTTP)
app.get('/metrics', async (_req, res) => {
  res.type('text/plain; version=0.0.4').end(await metrics.getPrometheusText());
});

// After (via Netron RPC — what the Omnitron console reads)
// MetricsRpcService (Netron service name 'OmnitronMetrics') is NOT
// auto-registered by the module — expose it yourself, constructing it
// with the injected MetricsService.
```

### 5. 移除 `prom-client` {#5-drop-prom-client}

当所有 `Counter` / `Gauge` / `Histogram` 都已替换完成后：

```bash
pnpm remove prom-client
```

## 命名规范 {#naming-conventions}

`prom-client` 使用 `snake_case` 命名。**`titan-metrics` 不会对指标名称进行规范化处理**——`getPrometheusText()` 会按你注册时的原样输出名称。Prometheus 指标名称只能包含 `[a-zA-Z0-9_:]`，因此像 `users.created.total` 这样带点号的名称会被原样输出，从而产生**无效的**暴露文本。

请在调用处使用 `snake_case`：

| 你记录的名称             | Prometheus 暴露结果         |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

内置采集器已遵循此规范（`rpc_requests_total`、`heap_used_bytes` 等）；请保持一致，以确保自定义指标能够被正常抓取。

## 标签 {#labels}

与 `prom-client` 的建议相同：保持较低的标签基数（cardinality）。

- **推荐：** `tier`、`region`、`status`、`route`、`version`。
- **避免：** `userId`、`requestId`、`email`——每个不同的值都会创建一个新的时间序列。

`titan-metrics` 会直接接受高基数标签，这会导致你的存储后端被迅速填满。控制基数的约束需要落实在调用处。

## 直方图 {#histograms}

`prom-client` 允许你为每个直方图单独设置桶（bucket）。而 `titan-metrics` 则应用一套**注册表级**的桶配置：`recordTyped('histogram', …)` 会根据注册表配置好的桶进行记录（除非在构造注册表时传入了自定义的 `buckets` 数组，否则使用默认桶集合）——单次调用不提供桶参数。

通常 5 到 10 个桶比较合适。每个桶都会成为一条独立的时间序列，因此设置过多桶会带来显著开销。

## 默认指标 {#default-metrics}

| `prom-client`                         | `titan-metrics`                                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `collectDefaultMetrics()`             | `collection: { process: true }`                                                                               |
| `collectDefaultMetrics({ register })` | （注册表由模块托管，无需传入）                                                                                |
| 堆内存 / RSS / CPU / 运行时间         | 通过 `collection.process` 采集；按 `collection.interval` 采样（默认 5s）。未内置事件循环延迟 / GC / 文件描述符指标。 |

## 持久化——`prom-client` 不具备的能力 {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` 会以固定 5 秒的周期将样本刷写到存储后端。这使你能够直接在应用内部执行查询：

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

适用场景：

- **运维控制台**：无需部署 Prometheus。
- **自动降级逻辑**：应用可直接读取自身的指标数据。
- **共享 SQL 历史记录**：通过为 `PostgresMetricsStorage` 提供由应用管理的 Kysely 连接和 schema 实现。`storage.type` 并非 URL 或自动集群复制配置。

`'memory'` 后端是有界且易失的。它仍会消耗 CPU 和内存；其环形缓冲区上限不会限制独立注册表的标签基数。

## 主要差异 {#whats-different}

- **注册表与历史存储分离。** DI 为模块提供服务实例；调用方也可以自行构造独立的 `MetricsRegistry` 实例。`appName` 不会创建注册表命名空间，也不会重新标记自定义样本。
- **使用 `recordTyped` 替代强类型构建器。** 代码更简洁、需要预声明的对象更少，但会失去编译期校验标签集与声明是否一致的保证。
- **`@Metrics()` 装饰器**会自动为 Netron 方法注入固定指标集：`rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`。它仅接受一个可选的方法标签字符串参数，且必须配合 `attachMetricsService` 使用。该装饰器仅写入注册表指标，不会写入历史记录。`collection.rpc: true` 不会自动安装此装饰器或中间件。

## 另请参阅 {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) —— 完整参考文档
- [最佳实践 / 可观测性](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) —— 适用于离线/边缘部署的存储转发传输方案
