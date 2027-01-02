---
id: "titan/migrations/from-prom-client"
slug: "/docs/titan/migrations/from-prom-client"
sidebar_position: 4
title: From prom-client
description: Replacing prom-client with titan-metrics.
---

# From prom-client

This guide is for applications that already use `prom-client` and want Titan
in-process instrumentation and time-series storage. `titan-metrics` has its own
registry; it is not a wrapper around `prom-client` or a drop-in implementation
of its API. Text exposition is optional. Check metric names, units, bucket
boundaries, labels and counter semantics before changing an existing dashboard.

## At a glance {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (DI-provided singleton)       |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)`           |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (different metric set) |
| Custom registry per app                   | Collector `appName`; explicit `app` labels on custom samples           |
| (no built-in storage)                     | Memory by default; SQL adapter + connection + schema for persistence |
| (manual cleanup)                          | `retention: { maxAge: '7d' }` (automatic)      |
| (manual exposition route)                 | Application HTTP route; Netron RPC is a different protocol |

## A side-by-side concrete example {#a-side-by-side-concrete-example}

Suppose you currently instrument an HTTP handler like this:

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

The Titan example records an explicit counter. For method timing use
`recordTyped('histogram', ...)` around the operation whose duration you need:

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
`@Metrics()` only records once the instance is linked to the
`MetricsService` via `attachMetricsService(instance, service)` —
`forRoot()` does not do this for you. The imperative `recordTyped`
path (using the injected service) works with no extra wiring.
:::

If you need the raw Prometheus text:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Step-by-step migration {#step-by-step-migration}

### 1. Install the module, keep `prom-client` for now {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Don't uninstall `prom-client` yet — you'll cut it last.

### 2. Boot the module {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` replaces `collectDefaultMetrics()` —
RSS, heap, CPU, uptime. (Event-loop lag is not built in; register
a gauge yourself if you need it.)

### 3. Migrate one metric at a time {#3-migrate-one-metric-at-a-time}

For each existing counter / gauge / histogram, write the Titan
equivalent:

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

`recordTyped` is the canonical API — it keeps the Prometheus
registry and history queue in one call. History becomes queryable after flush;
custom `app` labels must be explicit. Counter history contains the supplied
observations, not the cumulative value of the registry.

### 4. Migrate the exposition route {#4-migrate-the-exposition-route}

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

### 5. Drop `prom-client` {#5-drop-prom-client}

Once every `Counter` / `Gauge` / `Histogram` is gone:

```bash
pnpm remove prom-client
```

## Naming conventions {#naming-conventions}

`prom-client` uses `snake_case`. **`titan-metrics` does not
normalise metric names** — `getPrometheusText()` emits the name
exactly as you registered it. Prometheus metric names may only
contain `[a-zA-Z0-9_:]`, so a dotted name like `users.created.total`
would be emitted verbatim and produce **invalid** exposition.

Use `snake_case` at the call site:

| What you record          | Prometheus exposition       |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

The built-in collectors already follow this (`rpc_requests_total`,
`heap_used_bytes`, …); match it so your custom metrics scrape cleanly.

## Labels {#labels}

Same advice as `prom-client`: keep label cardinality small.

- **Good:** `tier`, `region`, `status`, `route`, `version`.
- **Bad:** `userId`, `requestId`, `email` — every value creates a
  fresh time series.

`titan-metrics` will happily accept high-cardinality labels and
your storage backend will fill up. Discipline lives in the call
sites.

## Histograms {#histograms}

`prom-client` lets you set buckets per-histogram. `titan-metrics`
applies one **registry-wide** bucket set instead: `recordTyped('histogram',
…)` records against the registry's configured buckets (a default set
unless the registry is constructed with a custom `buckets` array) —
there is no per-call bucket argument.

Five-to-ten buckets is usually right. Each bucket is a separate
time-series, so over-bucketing has real cost.

## Default metrics {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (registry is module-managed; nothing to pass) |
| heap / RSS / CPU / uptime      | Included via `collection.process`; sample at `collection.interval` (default 5s). Event-loop lag / GC / FDs are not built in. |

## Persistence — the bit `prom-client` doesn't do {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` flushes samples to the storage backend on a configurable
cadence via `storage.flushInterval` (default `5_000` ms). This unlocks
queries from inside your app:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Use cases:

- **Operator console** without Prometheus.
- **Auto-degradation logic** that reads its own metrics.
- **Shared SQL history** by supplying a `PostgresMetricsStorage` with an
  application-owned Kysely connection and schema. `storage.type` is not a URL
  or automatic fleet replication setting.

The `'memory'` backend is bounded and volatile. It still consumes CPU and memory;
its ring limit does not bound the independent registry's label cardinality.

## What's different {#whats-different}

- **Separate registry and history.** DI provides a service for the module;
  callers can also construct independent `MetricsRegistry` instances. `appName`
  does not create a registry namespace or relabel custom samples.
- **`recordTyped` instead of typed builders.** Less verbose,
  fewer pre-declared objects, but you lose the compile-time
  guarantee that the label set matches the declaration.
- **`@Metrics()` decorator** auto-instruments a Netron method with
  the fixed `rpc_requests_total` / `rpc_request_duration_seconds` /
  `rpc_errors_total` set. It takes only an optional method-label
  string and requires `attachMetricsService`. It writes only registry metrics,
  not history. `collection.rpc: true` does not install this decorator or middleware.

## See also {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — full reference
- [Best Practices / Observability](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) —
  store-and-forward shipping for offline/edge deployments
