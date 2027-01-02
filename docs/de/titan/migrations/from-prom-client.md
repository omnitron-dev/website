---
sidebar_position: 4
id: "de/titan/migrations/from-prom-client"
slug: "/de/docs/titan/migrations/from-prom-client"
title: "Von prom-client"
description: "prom-client durch titan-metrics ersetzen."
locale: "de"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# Von prom-client {#from-prom-client}

Dieser Leitfaden richtet sich an Anwendungen, die bereits `prom-client` verwenden und eine In-Process-Instrumentierung sowie Zeitreihenspeicherung mit Titan nutzen möchten. `titan-metrics` verfügt über eine eigene Registry; es ist kein Wrapper um `prom-client` und keine Drop-in-Implementierung von dessen API. Die Text-Exposition ist optional. Prüfen Sie Metriknamen, Einheiten, Bucket-Grenzen, Labels und Counter-Semantik, bevor Sie ein bestehendes Dashboard ändern.

## Auf einen Blick {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (per DI bereitgestellter Singleton) |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)`           |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (anderer Metriksatz) |
| Eigene Registry pro App                   | Collector `appName`; explizite `app`-Labels auf benutzerdefinierten Samples |
| (kein integrierter Speicher)              | Standardmäßig In-Memory; SQL-Adapter + Verbindung + Schema für Persistenz |
| (manuelle Bereinigung)                    | `retention: { maxAge: '7d' }` (automatisch)    |
| (manuelle Exposition-Route)               | HTTP-Route der Anwendung; Netron RPC ist ein anderes Protokoll |

## Ein konkretes Beispiel im direkten Vergleich {#a-side-by-side-concrete-example}

Angenommen, Sie instrumentieren derzeit einen HTTP-Handler wie folgt:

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

Das Titan-Beispiel erfasst einen expliziten Counter. Für die Zeitmessung von Methoden verwenden Sie `recordTyped('histogram', ...)` rund um die Operation, deren Dauer Sie benötigen:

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
`@Metrics()` erfasst erst dann Daten, wenn die Instanz über `attachMetricsService(instance, service)` mit dem `MetricsService` verknüpft ist — `forRoot()` übernimmt das nicht für Sie. Der imperative `recordTyped`-Pfad (über den injizierten Service) funktioniert ohne zusätzliche Verkabelung.
:::

Wenn Sie den rohen Prometheus-Text benötigen:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Schritt-für-Schritt-Migration {#step-by-step-migration}

### 1. Modul installieren und `prom-client` vorerst behalten {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Deinstallieren Sie `prom-client` noch nicht — es wird ganz zum Schluss entfernt.

### 2. Modul initialisieren {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` ersetzt `collectDefaultMetrics()` — RSS, Heap, CPU, Uptime. (Event-Loop-Lag ist nicht integriert; registrieren Sie bei Bedarf selbst einen Gauge dafür.)

### 3. Metriken schrittweise migrieren {#3-migrate-one-metric-at-a-time}

Schreiben Sie für jeden vorhandenen Counter, Gauge oder jedes Histogramm das Titan-Äquivalent:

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

`recordTyped` ist die kanonische API — sie aktualisiert die Prometheus-Registry und die History-Queue in einem einzigen Aufruf. Die History wird nach dem Flush abfragbar; benutzerdefinierte `app`-Labels müssen explizit angegeben werden. Die Counter-History enthält die übergebenen Beobachtungen, nicht den kumulativen Wert der Registry.

### 4. Exposition-Route migrieren {#4-migrate-the-exposition-route}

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

### 5. `prom-client` entfernen {#5-drop-prom-client}

Sobald jeder `Counter`, `Gauge` und jedes `Histogram` entfernt wurde:

```bash
pnpm remove prom-client
```

## Namenskonventionen {#naming-conventions}

`prom-client` verwendet `snake_case`. **`titan-metrics` normalisiert Metriknamen nicht** — `getPrometheusText()` gibt den Namen exakt so aus, wie Sie ihn registriert haben. Prometheus-Metriknamen dürfen nur `[a-zA-Z0-9_:]` enthalten; ein Name mit Punkten wie `users.created.total` würde daher unverändert ausgegeben und eine **ungültige** Exposition erzeugen.

Verwenden Sie am Aufrufort `snake_case`:

| Was Sie erfassen         | Prometheus-Exposition       |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Die integrierten Collectors folgen diesem Schema bereits (`rpc_requests_total`, `heap_used_bytes`, …); halten Sie sich daran, damit Ihre benutzerdefinierten Metriken sauber gescraped werden.

## Labels {#labels}

Derselbe Rat wie bei `prom-client`: Halten Sie die Label-Kardinalität gering.

- **Gut:** `tier`, `region`, `status`, `route`, `version`.
- **Schlecht:** `userId`, `requestId`, `email` — jeder Wert erzeugt eine neue Zeitreihe.

`titan-metrics` akzeptiert auch Labels mit hoher Kardinalität anstandslos, wodurch Ihr Storage-Backend vollläuft. Die Disziplin liegt an den Aufruforten.

## Histogramme {#histograms}

Bei `prom-client` können Sie Buckets pro Histogramm festlegen. `titan-metrics` verwendet stattdessen einen einzigen **registry-weiten** Bucket-Satz: `recordTyped('histogram', …)` erfasst gegen die konfigurierten Buckets der Registry (einen Standardsatz, sofern die Registry nicht mit einem benutzerdefinierten `buckets`-Array erstellt wurde) — es gibt kein Bucket-Argument pro Aufruf.

Fünf bis zehn Buckets sind in der Regel richtig. Jeder Bucket ist eine eigene Zeitreihe, sodass zu viele Buckets reale Kosten verursachen.

## Standardmetriken {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (Registry wird vom Modul verwaltet; nichts zu übergeben) |
| Heap / RSS / CPU / Uptime      | Über `collection.process` enthalten; Abtastung mit `collection.interval` (Standard 5s). Event-Loop-Lag / GC / FDs sind nicht integriert. |

## Persistenz — der Teil, den `prom-client` nicht bietet {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` schreibt Samples in einem konfigurierbaren Intervall über `storage.flushInterval` (Standard `5_000` ms) in das Storage-Backend. Das ermöglicht Abfragen direkt aus Ihrer App heraus:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Anwendungsfälle:

- **Operator-Konsole** ohne Prometheus.
- **Auto-Degradation-Logik**, die ihre eigenen Metriken ausliest.
- **Gemeinsame SQL-History** durch Bereitstellung eines `PostgresMetricsStorage` mit einer anwendungseigenen Kysely-Verbindung und einem Schema. `storage.type` ist keine URL und keine automatische Einstellung für Flottenreplikation.

Das `'memory'`-Backend ist begrenzt und flüchtig. Es verbraucht dennoch CPU und Arbeitsspeicher; sein Ring-Limit begrenzt nicht die Label-Kardinalität der unabhängigen Registry.

## Was anders ist {#whats-different}

- **Getrennte Registry und History.** DI stellt einen Service für das Modul bereit; Aufrufer können auch unabhängige `MetricsRegistry`-Instanzen erstellen. `appName` erzeugt keinen Registry-Namespace und versieht benutzerdefinierte Samples nicht mit neuen Labels.
- **`recordTyped` statt typisierter Builder.** Weniger ausführlich, weniger vordeklarierte Objekte, aber Sie verlieren die Compile-Time-Garantie, dass der Label-Satz zur Deklaration passt.
- **`@Metrics()`-Decorator** instrumentiert eine Netron-Methode automatisch mit dem festen Satz `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`. Er akzeptiert nur einen optionalen Methoden-Label-String und erfordert `attachMetricsService`. Er schreibt nur Registry-Metriken, keine History. `collection.rpc: true` installiert weder diesen Decorator noch eine Middleware.

## Siehe auch {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — vollständige Referenz
- [Best Practices / Observability](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — Store-and-Forward-Übermittlung für Offline-/Edge-Deployments
