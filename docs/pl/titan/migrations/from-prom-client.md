---
sidebar_position: 4
id: "pl/titan/migrations/from-prom-client"
slug: "/pl/docs/titan/migrations/from-prom-client"
title: "Migracja z prom-client"
description: "Zastępowanie prom-client modułem titan-metrics."
locale: "pl"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# Migracja z prom-client {#from-prom-client}

Ten przewodnik jest przeznaczony dla aplikacji, które korzystają już z biblioteki `prom-client` i chcą przejść na instrumentację wewnątrzprocesową oraz przechowywanie szeregów czasowych w Titan. Moduł `titan-metrics` ma własny rejestr; nie jest nakładką na `prom-client` ani bezpośrednim zamiennikiem (drop-in) jego API. Eksport tekstowy (text exposition) jest opcjonalny. Przed zmianą istniejących dashboardów sprawdź nazwy metryk, jednostki, granice przedziałów (bucketów), etykiety oraz semantykę liczników.

## W skrócie {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (singleton dostarczany przez DI) |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (inny zestaw metryk) |
| Własny rejestr na aplikację               | Pole `appName` kolektora; jawne etykiety `app` dla własnych próbek |
| (brak wbudowanego zapisu)                 | Domyślnie w pamięci; adapter SQL + połączenie + schemat do trwałego zapisu |
| (ręczne czyszczenie)                      | `retention: { maxAge: '7d' }` (automatyczne)   |
| (ręczna trasa ekspozycji)                 | Trasa HTTP aplikacji; Netron RPC to inny protokół |

## Konkretny przykład porównawczy {#a-side-by-side-concrete-example}

Załóżmy, że obecnie instrumentujesz handler HTTP w następujący sposób:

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

W przykładzie dla Titan rejestrowany jest jawny licznik. Do pomiaru czasu wykonywania metod użyj `recordTyped('histogram', ...)` wokół operacji, której czas trwania chcesz zmierzyć:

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
Dekorator `@Metrics()` rejestruje metryki dopiero po powiązaniu instancji z `MetricsService` za pomocą `attachMetricsService(instance, service)` — `forRoot()` nie robi tego automatycznie. Podejście imperatywne z użyciem `recordTyped` (przez wstrzyknięty serwis) działa bez dodatkowej konfiguracji.
:::

Jeśli potrzebujesz surowego formatu tekstowego Prometheus:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Migracja krok po kroku {#step-by-step-migration}

### 1. Zainstaluj moduł, na razie zachowaj `prom-client` {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Nie odinstalowuj jeszcze `prom-client` — usuniesz go na samym końcu.

### 2. Uruchom moduł {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` zastępuje `collectDefaultMetrics()` — RSS, sterta (heap), CPU, czas działania (uptime). (Opóźnienie pętli zdarzeń nie jest wbudowane; jeśli go potrzebujesz, zarejestruj własny wskaźnik `gauge`.)

### 3. Migruj metryki pojedynczo {#3-migrate-one-metric-at-a-time}

Dla każdego istniejącego licznika (`counter`), wskaźnika (`gauge`) i histogramu (`histogram`) napisz odpowiednik w Titan:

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

`recordTyped` to kanoniczne API — w jednym wywołaniu aktualizuje zarówno rejestr Prometheus, jak i kolejkę historii. Historia staje się dostępna do odpytywania po zrzuceniu bufora (flush); własne etykiety `app` muszą być podawane jawnie. Historia licznika zawiera przekazane obserwacje, a nie skumulowaną wartość z rejestru.

### 4. Zmigruj trasę ekspozycji metryk {#4-migrate-the-exposition-route}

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

### 5. Usuń `prom-client` {#5-drop-prom-client}

Gdy znikną już wszystkie wystąpienia `Counter` / `Gauge` / `Histogram`:

```bash
pnpm remove prom-client
```

## Konwencje nazewnictwa {#naming-conventions}

`prom-client` używa zapisu `snake_case`. **`titan-metrics` nie normalizuje nazw metryk** — `getPrometheusText()` emituje nazwę dokładnie tak, jak została zarejestrowana. Nazwy metryk Prometheus mogą zawierać wyłącznie znaki `[a-zA-Z0-9_:]`, więc nazwa z kropkami, taka jak `users.created.total`, zostanie wyemitowana dosłownie i da **niepoprawną** ekspozycję.

Używaj `snake_case` w miejscu wywołania:

| Co rejestrujesz           | Ekspozycja Prometheus       |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Wbudowane kolektory już stosują tę konwencję (`rpc_requests_total`, `heap_used_bytes`, …); trzymaj się jej, aby Twoje własne metryki były poprawnie zbierane (scrape).

## Etykiety {#labels}

Ta sama zasada co w `prom-client`: utrzymuj niską kardynalność etykiet.

- **Dobre:** `tier`, `region`, `status`, `route`, `version`.
- **Złe:** `userId`, `requestId`, `email` — każda wartość tworzy nowy szereg czasowy.

`titan-metrics` bez problemu przyjmie etykiety o wysokiej kardynalności, co doprowadzi do zapełnienia magazynu danych. Dyscyplina musi być zachowana po stronie wywołań.

## Histogramy {#histograms}

`prom-client` pozwala definiować przedziały (buckety) osobno dla każdego histogramu. `titan-metrics` stosuje zamiast tego jeden zestaw przedziałów **dla całego rejestru**: `recordTyped('histogram', …)` zapisuje pomiary względem przedziałów skonfigurowanych w rejestrze (domyślnego zestawu, chyba że rejestr utworzono z własną tablicą `buckets`) — w pojedynczym wywołaniu nie ma argumentu określającego przedziały.

Zazwyczaj optymalne jest od pięciu do dziesięciu przedziałów. Każdy przedział to osobny szereg czasowy, więc zbyt duża liczba przedziałów wiąże się z realnym kosztem.

## Metryki domyślne {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (rejestr jest zarządzany przez moduł; nie trzeba nic przekazywać) |
| heap / RSS / CPU / uptime      | Dołączane przez `collection.process`; próbkowanie z częstotliwością `collection.interval` (domyślnie 5s). Opóźnienie pętli zdarzeń / GC / deskryptory plików (FDs) nie są wbudowane. |

## Trwałość danych — coś, czego `prom-client` nie robi {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` zrzuca próbki do magazynu danych z konfigurowalną częstotliwością poprzez `storage.flushInterval` (domyślnie `5_000` ms). Odblokowuje to możliwość wykonywania zapytań bezpośrednio z poziomu aplikacji:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Przykłady użycia:

- **Konsola operatorska** bez Prometheusa.
- **Logika automatycznej degradacji**, która odczytuje własne metryki.
- **Współdzielona historia SQL** poprzez dostarczenie `PostgresMetricsStorage` z połączeniem Kysely i schematem zarządzanymi przez aplikację. `storage.type` nie jest adresem URL ani ustawieniem automatycznej replikacji w ramach floty.

Magazyn `'memory'` jest ograniczony rozmiarowo i ulotny. Nadal zużywa CPU i pamięć, a jego limit bufora kołowego nie ogranicza kardynalności etykiet niezależnego rejestru.

## Co jest inaczej {#whats-different}

- **Oddzielny rejestr i historia.** DI dostarcza serwis dla modułu; wywołujący mogą również tworzyć niezależne instancje `MetricsRegistry`. `appName` nie tworzy przestrzeni nazw w rejestrze ani nie nadpisuje etykiet własnych próbek.
- **`recordTyped` zamiast typowanych builderów.** Mniej rozwlekły kod i mniej wcześniej zadeklarowanych obiektów, ale tracisz gwarancję na etapie kompilacji, że zestaw etykiet zgadza się z deklaracją.
- **Dekorator `@Metrics()`** automatycznie instrumentuje metodę Netron stałym zestawem metryk `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`. Przyjmuje wyłącznie opcjonalny ciąg znaków jako etykietę metody i wymaga `attachMetricsService`. Zapisuje wyłącznie metryki rejestru, bez historii. `collection.rpc: true` nie instaluje tego dekoratora ani warstwy middleware.

## Zobacz też {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — pełna dokumentacja referencyjna
- [Dobre praktyki / Obserwowalność](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — buforowane przesyłanie (store-and-forward) dla wdrożeń offline i brzegowych (edge)
