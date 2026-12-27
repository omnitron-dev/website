---
sidebar_position: 4
id: "de/titan/migrations/from-prom-client"
slug: "/de/docs/titan/migrations/from-prom-client"
title: "Von prom-client"
description: "prom-client durch titan-metrics ersetzen."
locale: "de"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "2badd730beea2436"
---

# Von prom-client {#from-prom-client}

Dieser Leitfaden richtet sich an Anwendungen, die bereits `prom-client` verwenden und die In-Process-Instrumentierung sowie Zeitreihenspeicherung von Titan nutzen möchten. `titan-metrics` verfügt über eine eigene Registry; es ist weder ein Wrapper um `prom-client` noch eine Drop-in-Implementierung von dessen API. Die Text-Exposition ist optional. Überprüfen Sie Metriknamen, Einheiten, Bucket-Grenzen, Labels und Counter-Semantik, bevor Sie ein bestehendes Dashboard anpassen.

## Auf einen Blick {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (per DI bereitgestellter Singleton)       |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)`           |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (anderes Metrik-Set) |
| Eigene Registry pro App                   | Collector `appName`; explizite `app`-Labels für benutzerdefinierte Samples           |
| (keine integrierte Speicherung)           | Standardmäßig In-Memory; SQL-Adapter + Verbindung + Schema für Persistenz |
| (manuelle Bereinigung)                    | `retention: { maxAge: '7d' }` (automatisch)      |
| (manuelle Exposition-Route)               | HTTP-Route der Anwendung; Netron RPC ist ein anderes Protokoll |

## Ein konkretes Beispiel im direkten Vergleich {#a-side-by-side-concrete-example}

Angenommen, Sie instrumentieren einen HTTP-Handler derzeit wie folgt:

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

Das Titan-Beispiel erfasst einen expliziten Counter. Für die Zeitmessung von Methoden verwenden Sie `recordTyped('histogram', ...)` rund um den Vorgang, dessen Dauer Sie messen möchten:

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
`@Metrics()` erfasst erst dann Daten, wenn die Instanz über `attachMetricsService(instance, service)` mit dem `MetricsService` verknüpft wurde — `forRoot()` übernimmt dies nicht für Sie. Der imperative Pfad über `recordTyped` (mit dem injizierten Service) funktioniert ohne zusätzliche Verdrahtung.
:::

Falls Sie den rohen Prometheus-Text benötigen:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Schritt-für-Schritt-Migration {#step-by-step-migration}

### 1. Modul installieren, `prom-client` vorerst behalten {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Deinstallieren Sie `prom-client` noch nicht — das entfernen Sie ganz zum Schluss.

### 2. Modul starten {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` ersetzt `collectDefaultMetrics()` — RSS, Heap, CPU, Uptime. (Event-Loop-Lag ist nicht integriert; registrieren Sie bei Bedarf selbst einen Gauge.)

### 3. Eine Metrik nach der anderen migrieren {#3-migrate-one-metric-at-a-time}

Schreiben Sie für jeden vorhandenen Counter / Gauge / Histogram das Titan-Äquivalent:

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

`recordTyped` ist die kanonische API — sie bedient die Prometheus-Registry und die History-Queue in einem einzigen Aufruf. Die Historie wird nach dem Flush abfragbar; benutzerdefinierte `app`-Labels müssen explizit angegeben werden. Die Counter-Historie enthält die übergebenen Beobachtungswerte, nicht den kumulativen Wert der Registry.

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

Sobald jeder `Counter` / `Gauge` / `Histogram` entfernt wurde:

```bash
pnpm remove prom-client
```

## Namenskonventionen {#naming-conventions}

`prom-client` verwendet `snake_case`. **`titan-metrics` normalisiert keine Metriknamen** — `getPrometheusText()` gibt den Namen exakt so aus, wie Sie ihn registriert haben. Prometheus-Metriknamen dürfen nur `[a-zA-Z0-9_:]` enthalten; ein Name mit Punkten wie `users.created.total` würde daher unverändert ausgegeben und eine **ungültige** Exposition erzeugen.

Verwenden Sie an der Aufrufstelle `snake_case`:

| Was Sie erfassen         | Prometheus-Exposition       |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Die integrierten Collectors folgen diesem Schema bereits (`rpc_requests_total`, `heap_used_bytes`, …); passen Sie Ihre benutzerdefinierten Metriken daran an, damit sie sauber gescrapt werden können.

## Labels {#labels}

Hier gilt derselbe Rat wie bei `prom-client`: Halten Sie die Label-Kardinalität gering.

- **Gut:** `tier`, `region`, `status`, `route`, `version`.
- **Schlecht:** `userId`, `requestId`, `email` — jeder Wert erzeugt eine neue Zeitreihe.

`titan-metrics` akzeptiert problemlos Labels mit hoher Kardinalität, wodurch Ihr Storage-Backend vollläuft. Die Disziplin liegt an den Aufrufstellen.

## Histogramme {#histograms}

Mit `prom-client` können Sie Buckets pro Histogram festlegen. `titan-metrics` wendet stattdessen einen **registry-weiten** Bucket-Satz an: `recordTyped('histogram', …)` erfasst Werte gegen die konfigurierten Buckets der Registry (einen Standardsatz, sofern die Registry nicht mit einem benutzerdefinierten `buckets`-Array erstellt wurde) — es gibt kein Bucket-Argument pro Aufruf.

Fünf bis zehn Buckets sind in der Regel richtig. Jeder Bucket ist eine eigene Zeitreihe, daher verursacht Over-Bucketing reale Kosten.

## Standardmetriken {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (die Registry wird vom Modul verwaltet; es muss nichts übergeben werden) |
| Heap / RSS / CPU / Uptime      | Über `collection.process` enthalten; Abtastung im Intervall `collection.interval` (Standard: 5s). Event-Loop-Lag / GC / FDs sind nicht integriert. |

## Persistenz — was `prom-client` nicht leistet {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` schreibt Samples in einem festen 5s-Takt in das Storage-Backend. Das ermöglicht Abfragen direkt aus Ihrer Anwendung heraus:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Anwendungsfälle:

- **Operator-Console** ohne Prometheus.
- **Auto-Degradation-Logik**, die ihre eigenen Metriken ausliest.
- **Gemeinsame SQL-Historie** durch Bereitstellung eines `PostgresMetricsStorage` mit einer anwendungseigenen Kysely-Verbindung und einem eigenen Schema. `storage.type` ist weder eine URL noch eine automatische Fleet-Replikationseinstellung.

Das `'memory'`-Backend ist begrenzt und flüchtig. Es verbraucht dennoch CPU und Arbeitsspeicher; sein Ringlimit begrenzt nicht die Label-Kardinalität der unabhängigen Registry.

## Was anders ist {#whats-different}

- **Getrennte Registry und Historie.** DI stellt einen Service für das Modul bereit; Aufrufer können zudem unabhängige `MetricsRegistry`-Instanzen erstellen. `appName` erstellt keinen Registry-Namespace und versieht benutzerdefinierte Samples nicht mit neuen Labels.
- **`recordTyped` statt typisierter Builder.** Weniger Schreibaufwand und weniger vordeklarierte Objekte, allerdings verlieren Sie die Compile-Time-Garantie, dass das Label-Set zur Deklaration passt.
- **`@Metrics()`-Decorator** instrumentiert eine Netron-Methode automatisch mit dem festen Set `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`. Er akzeptiert lediglich einen optionalen Methoden-Label-String und erfordert `attachMetricsService`. Er schreibt nur Registry-Metriken, keine Historie. `collection.rpc: true` installiert weder diesen Decorator noch eine Middleware.

## Siehe auch {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — vollständige Referenz
- [Best Practices / Observability](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — Store-and-Forward-Versand für Offline-/Edge-Deployments
