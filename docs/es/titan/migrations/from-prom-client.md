---
sidebar_position: 4
id: "es/titan/migrations/from-prom-client"
slug: "/es/docs/titan/migrations/from-prom-client"
title: "Desde prom-client"
description: "Reemplazo de prom-client por titan-metrics."
locale: "es"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# Desde prom-client {#from-prom-client}

Esta guía está dirigida a aplicaciones que ya utilizan `prom-client` y desean incorporar instrumentación en proceso y almacenamiento de series temporales con Titan. `titan-metrics` tiene su propio registro; no es un envoltorio alrededor de `prom-client` ni una implementación intercambiable de su API. La exposición en texto es opcional. Verifica los nombres de las métricas, las unidades, los límites de los buckets, las etiquetas y la semántica de los contadores antes de modificar un panel existente.

## De un vistazo {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (singleton provisto por DI)   |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (conjunto de métricas diferente) |
| Registro personalizado por aplicación       | `appName` del recolector; etiquetas `app` explícitas en muestras personalizadas |
| (sin almacenamiento integrado)            | Memoria por defecto; adaptador SQL + conexión + esquema para persistencia |
| (limpieza manual)                         | `retention: { maxAge: '7d' }` (automático)     |
| (ruta de exposición manual)               | Ruta HTTP de la aplicación; Netron RPC es un protocolo distinto |

## Un ejemplo concreto lado a lado {#a-side-by-side-concrete-example}

Supón que actualmente instrumentas un controlador HTTP de esta manera:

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

El ejemplo de Titan registra un contador explícito. Para medir la duración de métodos, utiliza `recordTyped('histogram', ...)` alrededor de la operación cuya duración necesitas medir:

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
`@Metrics()` solo registra una vez que la instancia se vincula al `MetricsService` mediante `attachMetricsService(instance, service)` — `forRoot()` no lo hace por ti. La vía imperativa con `recordTyped` (usando el servicio inyectado) funciona sin configuración adicional.
:::

Si necesitas el texto sin formato de Prometheus:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Migración paso a paso {#step-by-step-migration}

### 1. Instala el módulo y mantén `prom-client` por ahora {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

No desinstales `prom-client` todavía — lo eliminarás al final.

### 2. Inicia el módulo {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` reemplaza a `collectDefaultMetrics()` — RSS, heap, CPU y tiempo de actividad. (El retardo del bucle de eventos no viene integrado; registra un gauge por tu cuenta si lo necesitas).

### 3. Migra una métrica a la vez {#3-migrate-one-metric-at-a-time}

Para cada contador / gauge / histograma existente, escribe el equivalente en Titan:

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

`recordTyped` es la API canónica — mantiene el registro de Prometheus y la cola de historial en una sola llamada. El historial pasa a estar disponible para consultas después del volcado (*flush*); las etiquetas `app` personalizadas deben ser explícitas. El historial de contadores contiene las observaciones proporcionadas, no el valor acumulado del registro.

### 4. Migra la ruta de exposición {#4-migrate-the-exposition-route}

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

### 5. Elimina `prom-client` {#5-drop-prom-client}

Una vez que hayas eliminado cada `Counter` / `Gauge` / `Histogram`:

```bash
pnpm remove prom-client
```

## Convenciones de nombres {#naming-conventions}

`prom-client` utiliza `snake_case`. **`titan-metrics` no normaliza los nombres de las métricas** — `getPrometheusText()` emite el nombre exactamente como lo registraste. Los nombres de métricas de Prometheus solo pueden contener `[a-zA-Z0-9_:]`, por lo que un nombre con puntos como `users.created.total` se emitiría literalmente y produciría una exposición **inválida**.

Usa `snake_case` en el punto de llamada:

| Lo que registras         | Exposición en Prometheus    |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Los recolectores integrados ya siguen esta convención (`rpc_requests_total`, `heap_used_bytes`, …); síguela para que tus métricas personalizadas se recopilen sin problemas.

## Etiquetas {#labels}

El mismo consejo que en `prom-client`: mantén baja la cardinalidad de las etiquetas.

- **Recomendado:** `tier`, `region`, `status`, `route`, `version`.
- **No recomendado:** `userId`, `requestId`, `email` — cada valor crea una nueva serie temporal.

`titan-metrics` aceptará sin problema etiquetas de alta cardinalidad y tu backend de almacenamiento se llenará. La disciplina depende de los puntos de llamada.

## Histogramas {#histograms}

`prom-client` te permite definir buckets por histograma. En cambio, `titan-metrics` aplica un único conjunto de buckets **para todo el registro**: `recordTyped('histogram', …)` registra contra los buckets configurados en el registro (un conjunto predeterminado a menos que el registro se construya con un arreglo `buckets` personalizado) — no existe un argumento de buckets por llamada.

Entre cinco y diez buckets suele ser lo adecuado. Cada bucket es una serie temporal independiente, por lo que definir demasiados buckets tiene un costo real.

## Métricas predeterminadas {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (el registro es gestionado por el módulo; no hay nada que pasar) |
| heap / RSS / CPU / tiempo de actividad | Incluido mediante `collection.process`; muestrea según `collection.interval` (5s por defecto). El retardo del bucle de eventos / GC / descriptores de archivo no vienen integrados. |

## Persistencia — lo que `prom-client` no hace {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` vuelca las muestras al backend de almacenamiento con una cadencia configurable mediante `storage.flushInterval` (`5_000` ms por defecto). Esto habilita consultas desde dentro de tu aplicación:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Casos de uso:

- **Consola de operador** sin Prometheus.
- **Lógica de autodegradación** que lee sus propias métricas.
- **Historial SQL compartido** proporcionando un `PostgresMetricsStorage` con una conexión Kysely y un esquema gestionados por la aplicación. `storage.type` no es una URL ni una configuración automática de replicación de flota.

El backend `'memory'` está acotado y es volátil. Aun así consume CPU y memoria; su límite en anillo no acota la cardinalidad de etiquetas del registro independiente.

## Qué es diferente {#whats-different}

- **Registro e historial separados.** DI proporciona un servicio para el módulo; los invocadores también pueden construir instancias independientes de `MetricsRegistry`. `appName` no crea un espacio de nombres en el registro ni reetiqueta muestras personalizadas.
- **`recordTyped` en lugar de constructores tipados.** Menos verboso y con menos objetos predeclarados, pero pierdes la garantía en tiempo de compilación de que el conjunto de etiquetas coincide con la declaración.
- **El decorador `@Metrics()`** instrumenta automáticamente un método Netron con el conjunto fijo `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`. Solo acepta una cadena opcional para la etiqueta de método y requiere `attachMetricsService`. Escribe únicamente métricas en el registro, no en el historial. `collection.rpc: true` no instala este decorador ni middleware.

## Véase también {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — referencia completa
- [Buenas prácticas / Observabilidad](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — envío con almacenamiento y reenvío (*store-and-forward*) para despliegues sin conexión o en el borde
