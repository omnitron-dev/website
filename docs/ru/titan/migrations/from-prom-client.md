---
sidebar_position: 4
id: "ru/titan/migrations/from-prom-client"
slug: "/ru/docs/titan/migrations/from-prom-client"
title: "Переход с prom-client"
description: "Замена prom-client на titan-metrics."
locale: "ru"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# Переход с prom-client {#from-prom-client}

Это руководство предназначено для приложений, которые уже используют `prom-client` и хотят перейти на внутрипроцессную инструментацию и хранилище временных рядов Titan. У `titan-metrics` собственный реестр; это не обёртка вокруг `prom-client` и не прямая замена его API. Текстовая экспозиция необязательна. Перед изменением существующего дашборда проверьте имена метрик, единицы измерения, границы бакетов, метки и семантику счётчиков.

## Краткое сравнение {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (синглтон, предоставляемый через DI) |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (другой набор метрик) |
| Пользовательский реестр на приложение     | `appName` коллектора; явные метки `app` в пользовательских выборках |
| (нет встроенного хранилища)               | Память по умолчанию; SQL-адаптер + подключение + схема для персистентности |
| (ручная очистка)                          | `retention: { maxAge: '7d' }` (автоматическая) |
| (ручной маршрут экспозиции)               | HTTP-маршрут приложения; Netron RPC — это другой протокол |

## Конкретный пример для сравнения {#a-side-by-side-concrete-example}

Предположим, сейчас вы инструментируете HTTP-обработчик следующим образом:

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

В примере для Titan счётчик записывается явно. Для измерения длительности метода используйте `recordTyped('histogram', ...)` вокруг нужной операции:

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
Декоратор `@Metrics()` записывает данные только после того, как экземпляр связан с `MetricsService` через `attachMetricsService(instance, service)` — `forRoot()` не делает этого за вас. Императивный вызов `recordTyped` (с использованием внедрённого сервиса) работает без дополнительной настройки.
:::

Если вам нужен необработанный текст в формате Prometheus:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Пошаговая миграция {#step-by-step-migration}

### 1. Установите модуль, но пока оставьте `prom-client` {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Пока не удаляйте `prom-client` — вы уберёте его в последнюю очередь.

### 2. Подключите модуль {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` заменяет `collectDefaultMetrics()` — RSS, heap, CPU, время работы. (Задержка цикла событий не встроена; при необходимости зарегистрируйте gauge самостоятельно.)

### 3. Переносите по одной метрике за раз {#3-migrate-one-metric-at-a-time}

Для каждого существующего counter / gauge / histogram напишите эквивалент для Titan:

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

`recordTyped` — это канонический API: он обновляет реестр Prometheus и очередь истории за один вызов. История становится доступной для запросов после сброса; пользовательские метки `app` должны задаваться явно. История счётчика содержит переданные наблюдения, а не накопительное значение из реестра.

### 4. Перенесите маршрут экспозиции {#4-migrate-the-exposition-route}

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

### 5. Удалите `prom-client` {#5-drop-prom-client}

Когда все `Counter` / `Gauge` / `Histogram` будут удалены:

```bash
pnpm remove prom-client
```

## Соглашения об именовании {#naming-conventions}

`prom-client` использует `snake_case`. **`titan-metrics` не нормализует имена метрик** — `getPrometheusText()` выводит имя ровно так, как вы его зарегистрировали. Имена метрик Prometheus могут содержать только `[a-zA-Z0-9_:]`, поэтому имя с точками вроде `users.created.total` будет выведено дословно и приведёт к **некорректной** экспозиции.

Используйте `snake_case` непосредственно в месте вызова:

| Что вы записываете       | Экспозиция Prometheus       |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Встроенные коллекторы уже следуют этому правилу (`rpc_requests_total`, `heap_used_bytes`, …); придерживайтесь его, чтобы ваши пользовательские метрики собирались без ошибок.

## Метки {#labels}

Рекомендация та же, что и для `prom-client`: сохраняйте низкую кардинальность меток.

- **Хорошо:** `tier`, `region`, `status`, `route`, `version`.
- **Плохо:** `userId`, `requestId`, `email` — каждое значение создаёт новый временной ряд.

`titan-metrics` с радостью примет метки с высокой кардинальностью, и ваше хранилище быстро заполнится. Дисциплина должна поддерживаться в местах вызова.

## Гистограммы {#histograms}

`prom-client` позволяет задавать бакеты отдельно для каждой гистограммы. `titan-metrics` вместо этого применяет единый набор бакетов **на уровне всего реестра**: `recordTyped('histogram', …)` записывает значения в настроенные бакеты реестра (набор по умолчанию, если реестр не создан с пользовательским массивом `buckets`) — аргумента бакетов для отдельного вызова нет.

Обычно достаточно от пяти до десяти бакетов. Каждый бакет представляет собой отдельный временной ряд, поэтому избыточное число бакетов имеет реальную цену.

## Метрики по умолчанию {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (реестр управляется модулем; передавать ничего не нужно) |
| heap / RSS / CPU / uptime      | Включены через `collection.process`; выборка с интервалом `collection.interval` (по умолчанию 5 с). Задержка цикла событий / GC / файловые дескрипторы не встроены. |

## Персистентность — то, чего не делает `prom-client` {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` сбрасывает выборки в хранилище с настраиваемой периодичностью через `storage.flushInterval` (по умолчанию `5_000` мс). Это открывает возможность выполнять запросы прямо из вашего приложения:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Сценарии использования:

- **Консоль оператора** без Prometheus.
- **Логика автодеградации**, которая читает собственные метрики.
- **Общая SQL-история** за счёт передачи `PostgresMetricsStorage` с подключением Kysely и схемой, принадлежащими приложению. `storage.type` не является URL-адресом или настройкой автоматической репликации по парку инстансов.

Бэкенд `'memory'` ограничен по размеру и энергозависим (не сохраняется при перезапуске). Он по-прежнему потребляет ресурсы CPU и памяти; ограничение его кольцевого буфера не ограничивает кардинальность меток независимого реестра.

## В чём отличия {#whats-different}

- **Раздельные реестр и история.** DI предоставляет сервис для модуля; вызывающий код также может создавать независимые экземпляры `MetricsRegistry`. `appName` не создаёт пространство имён в реестре и не перемаркировывает пользовательские выборки.
- **`recordTyped` вместо типизированных конструкторов.** Меньше шаблонного кода и предварительно объявленных объектов, но вы теряете проверку на этапе компиляции, что набор меток соответствует объявлению.
- **Декоратор `@Metrics()`** автоматически инструментирует метод Netron фиксированным набором метрик `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`. Он принимает только необязательную строку метки метода и требует вызова `attachMetricsService`. Он записывает метрики только в реестр, не в историю. `collection.rpc: true` не устанавливает этот декоратор и не добавляет middleware.

## Смотрите также {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — полный справочник
- [Рекомендации / Наблюдаемость](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — буферизованная отправка с промежуточным хранением (store-and-forward) для автономных (offline) и edge-развёртываний
