---
sidebar_position: 4
id: "it/titan/migrations/from-prom-client"
slug: "/it/docs/titan/migrations/from-prom-client"
title: "Da prom-client"
description: "Sostituire prom-client con titan-metrics."
locale: "it"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# Da prom-client {#from-prom-client}

Questa guida è pensata per le applicazioni che utilizzano già `prom-client` e vogliono adottare la strumentazione in-process e l'archiviazione delle serie temporali di Titan. `titan-metrics` dispone di un proprio registry; non è un wrapper intorno a `prom-client` né un'implementazione drop-in della sua API. L'esposizione testuale è opzionale. Verifica i nomi delle metriche, le unità di misura, i limiti dei bucket, le etichette e la semantica dei contatori prima di modificare una dashboard esistente.

## Panoramica rapida {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (singleton fornito tramite DI) |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (set di metriche differente) |
| Registry personalizzato per app           | `appName` del collector; etichette `app` esplicite sui campioni personalizzati |
| (nessuno storage integrato)               | In memoria per impostazione predefinita; adattatore SQL + connessione + schema per la persistenza |
| (pulizia manuale)                         | `retention: { maxAge: '7d' }` (automatica)     |
| (rotta di esposizione manuale)            | Rotta HTTP dell'applicazione; Netron RPC è un protocollo diverso |

## Un esempio concreto fianco a fianco {#a-side-by-side-concrete-example}

Supponiamo che al momento tu stia strumentando un handler HTTP in questo modo:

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

L'esempio Titan registra un contatore esplicito. Per misurare i tempi dei metodi, usa `recordTyped('histogram', ...)` attorno all'operazione di cui ti serve conoscere la durata:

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
`@Metrics()` registra solo dopo che l'istanza è stata collegata a `MetricsService` tramite `attachMetricsService(instance, service)` — `forRoot()` non lo fa automaticamente. Il percorso imperativo `recordTyped` (usando il servizio iniettato) funziona senza alcuna configurazione aggiuntiva.
:::

Se ti serve il testo Prometheus grezzo:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Migrazione passo dopo passo {#step-by-step-migration}

### 1. Installa il modulo, mantieni `prom-client` per ora {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Non disinstallare ancora `prom-client` — lo rimuoverai per ultimo.

### 2. Avvia il modulo {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` sostituisce `collectDefaultMetrics()` — RSS, heap, CPU, uptime. (Il lag dell'event loop non è integrato; registra manualmente un gauge se ti serve.)

### 3. Migra una metrica alla volta {#3-migrate-one-metric-at-a-time}

Per ogni counter / gauge / histogram esistente, scrivi l'equivalente Titan:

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

`recordTyped` è l'API canonica — aggiorna il registry Prometheus e la coda della cronologia in un'unica chiamata. La cronologia diventa interrogabile dopo il flush; le etichette `app` personalizzate devono essere esplicite. La cronologia dei contatori contiene le osservazioni fornite, non il valore cumulativo del registry.

### 4. Migra la rotta di esposizione {#4-migrate-the-exposition-route}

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

### 5. Rimuovi `prom-client` {#5-drop-prom-client}

Una volta rimosso ogni `Counter` / `Gauge` / `Histogram`:

```bash
pnpm remove prom-client
```

## Convenzioni di denominazione {#naming-conventions}

`prom-client` usa `snake_case`. **`titan-metrics` non normalizza i nomi delle metriche** — `getPrometheusText()` emette il nome esattamente come lo hai registrato. I nomi delle metriche Prometheus possono contenere solo `[a-zA-Z0-9_:]`, quindi un nome con punti come `users.created.total` verrebbe emesso così com'è e produrrebbe un'esposizione **non valida**.

Usa `snake_case` nel punto di chiamata:

| Cosa registri             | Esposizione Prometheus      |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

I collector integrati seguono già questa convenzione (`rpc_requests_total`, `heap_used_bytes`, …); seguila anche tu così le tue metriche personalizzate verranno raccolte correttamente.

## Etichette {#labels}

Stesso consiglio di `prom-client`: mantieni bassa la cardinalità delle etichette.

- **Consigliate:** `tier`, `region`, `status`, `route`, `version`.
- **Sconsigliate:** `userId`, `requestId`, `email` — ogni valore crea una nuova serie temporale.

`titan-metrics` accetterà senza problemi etichette ad alta cardinalità e il tuo backend di storage si riempirà. La disciplina spetta ai punti di chiamata.

## Istogrammi {#histograms}

`prom-client` ti permette di impostare i bucket per singolo istogramma. `titan-metrics` applica invece un unico set di bucket **a livello di registry**: `recordTyped('histogram', …)` registra i valori rispetto ai bucket configurati nel registry (un set predefinito, a meno che il registry non venga costruito con un array `buckets` personalizzato) — non è previsto un argomento bucket per singola chiamata.

Da cinque a dieci bucket è di solito la scelta giusta. Ogni bucket è una serie temporale distinta, quindi usare troppi bucket ha un costo reale.

## Metriche predefinite {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (il registry è gestito dal modulo; nulla da passare) |
| heap / RSS / CPU / uptime      | Inclusi tramite `collection.process`; campionamento a `collection.interval` (predefinito 5s). Lag dell'event loop / GC / FD non sono integrati. |

## Persistenza — ciò che `prom-client` non fa {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` esegue il flush dei campioni verso il backend di storage con una cadenza configurabile tramite `storage.flushInterval` (predefinito `5_000` ms). Questo abilita le query dall'interno della tua app:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Casi d'uso:

- **Console operatore** senza Prometheus.
- **Logica di autodegradazione** che legge le proprie metriche.
- **Cronologia SQL condivisa** fornendo un `PostgresMetricsStorage` con una connessione Kysely e uno schema di proprietà dell'applicazione. `storage.type` non è un URL né un'impostazione automatica di replica della flotta.

Il backend `'memory'` è limitato e volatile. Consuma comunque CPU e memoria; il limite del suo ring non vincola la cardinalità delle etichette del registry indipendente.

## Cosa cambia {#whats-different}

- **Registry e cronologia separati.** La DI fornisce un servizio per il modulo; i chiamanti possono anche costruire istanze `MetricsRegistry` indipendenti. `appName` non crea un namespace del registry né rietichetta i campioni personalizzati.
- **`recordTyped` invece di builder tipizzati.** Meno verboso, meno oggetti pre-dichiarati, ma si perde la garanzia a tempo di compilazione che il set di etichette corrisponda alla dichiarazione.
- **Il decoratore `@Metrics()`** strumenta automaticamente un metodo Netron con il set fisso `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`. Accetta solo una stringa opzionale per l'etichetta del metodo e richiede `attachMetricsService`. Scrive solo le metriche del registry, non nella cronologia. `collection.rpc: true` non installa questo decoratore né il middleware.

## Vedi anche {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — riferimento completo
- [Best practice / Osservabilità](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — invio store-and-forward per deployment offline/edge
