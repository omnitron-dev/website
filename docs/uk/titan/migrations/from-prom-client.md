---
sidebar_position: 4
id: "uk/titan/migrations/from-prom-client"
slug: "/uk/docs/titan/migrations/from-prom-client"
title: "Перехід із prom-client"
description: "Заміна prom-client на titan-metrics."
locale: "uk"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "2badd730beea2436"
---

# Перехід із prom-client {#from-prom-client}

Цей посібник призначений для застосунків, які вже використовують `prom-client` і потребують вбудованої інструментації Titan та сховища часових рядів. `titan-metrics` має власний реєстр; це не обгортка навколо `prom-client` і не пряма заміна його API. Текстова експозиція є опційною. Перед зміною наявних дашбордів перевірте назви метрик, одиниці вимірювання, межі кошиків (buckets), мітки та семантику лічильників.

## Короткий огляд {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (синглтон, що надається через DI) |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (інший набір метрик) |
| Власний реєстр для кожного застосунку     | `appName` колектора; явні мітки `app` у власних вибірках |
| (немає вбудованого сховища)               | Пам'ять за замовчуванням; SQL-адаптер + з'єднання + схема для постійного зберігання |
| (очищення вручну)                         | `retention: { maxAge: '7d' }` (автоматичне)    |
| (маршрут експозиції вручну)               | HTTP-маршрут застосунку; Netron RPC є іншим протоколом |

## Конкретний приклад у порівнянні {#a-side-by-side-concrete-example}

Припустімо, зараз ви інструментуєте HTTP-обробник таким чином:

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

Приклад для Titan записує лічильник явно. Для вимірювання часу виконання методу використовуйте `recordTyped('histogram', ...)` навколо операції, тривалість якої вам потрібно виміряти:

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
`@Metrics()` виконує запис лише після того, як екземпляр зв'язано з `MetricsService` через `attachMetricsService(instance, service)` — `forRoot()` не робить цього автоматично. Імперативний підхід `recordTyped` (з використанням інжектованого сервісу) працює без додаткового налаштування.
:::

Якщо вам потрібен сирий текст у форматі Prometheus:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Покрокова міграція {#step-by-step-migration}

### 1. Встановіть модуль, поки що залишивши `prom-client` {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Поки що не видаляйте `prom-client` — ви приберете його наприкінці.

### 2. Запустіть модуль {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` замінює `collectDefaultMetrics()` — RSS, купа (heap), CPU, час безперервної роботи (uptime). (Затримка циклу подій не вбудована; за потреби зареєструйте gauge самостійно.)

### 3. Переносьте по одній метриці {#3-migrate-one-metric-at-a-time}

Для кожного наявного `Counter` / `Gauge` / `Histogram` напишіть еквівалент у Titan:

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

`recordTyped` є канонічним API — він оновлює реєстр Prometheus і чергу історії за один виклик. Історія стає доступною для запитів після скидання (flush); власні мітки `app` мають бути вказані явно. Історія лічильників містить передані спостереження, а не накопичувальне значення реєстру.

### 4. Перенесіть маршрут експозиції {#4-migrate-the-exposition-route}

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

### 5. Видаліть `prom-client` {#5-drop-prom-client}

Коли всі `Counter` / `Gauge` / `Histogram` буде прибрано:

```bash
pnpm remove prom-client
```

## Правила іменування {#naming-conventions}

`prom-client` використовує `snake_case`. **`titan-metrics` не нормалізує назви метрик** — `getPrometheusText()` виводить назву точно так, як ви її зареєстрували. Назви метрик Prometheus можуть містити лише `[a-zA-Z0-9_:]`, тому назва з крапками на кшталт `users.created.total` буде виведена дослівно і дасть **невалідну** експозицію.

Використовуйте `snake_case` у місці виклику:

| Що ви записуєте          | Експозиція Prometheus       |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Вбудовані колектори вже дотримуються цього правила (`rpc_requests_total`, `heap_used_bytes`, …); дотримуйтеся його й ви, щоб ваші власні метрики коректно збиралися.

## Мітки {#labels}

Та сама порада, що й для `prom-client`: тримайте кардинальність міток низькою.

- **Добре:** `tier`, `region`, `status`, `route`, `version`.
- **Погано:** `userId`, `requestId`, `email` — кожне значення створює новий часовий ряд.

`titan-metrics` без проблем прийме мітки з високою кардинальністю, і ваше сховище переповниться. Дотримання дисципліни залежить від місць виклику.

## Гістограми {#histograms}

`prom-client` дає змогу задавати кошики (buckets) окремо для кожної гістограми. Натомість `titan-metrics` застосовує один набір кошиків **на весь реєстр**: `recordTyped('histogram', …)` записує значення відповідно до налаштованих кошиків реєстру (стандартний набір, якщо реєстр не створено з власним масивом `buckets`) — аргументу кошиків для окремого виклику немає.

Зазвичай оптимально мати від п'яти до десяти кошиків. Кожен кошик є окремим часовим рядом, тому надмірна кількість кошиків має відчутну вартість.

## Стандартні метрики {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (реєстр керується модулем; нічого передавати не потрібно) |
| heap / RSS / CPU / uptime      | Включено через `collection.process`; збір відбувається з інтервалом `collection.interval` (за замовчуванням 5 с). Затримка циклу подій / GC / файлові дескриптори не вбудовані. |

## Збереження даних — те, чого не робить `prom-client` {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` скидає вибірки у бекенд сховища з фіксованим інтервалом у 5 с. Це відкриває можливість виконувати запити зсередини вашого застосунку:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Сценарії використання:

- **Консоль оператора** без Prometheus.
- **Логіка автоматичної деградації**, яка читає власні метрики.
- **Спільна SQL-історія** шляхом передачі `PostgresMetricsStorage` зі з'єднанням Kysely та схемою, що належать застосунку. `storage.type` не є URL або налаштуванням автоматичної реплікації в кластері.

Бекенд `'memory'` є обмеженим і енергозалежним (volatile). Він усе одно споживає CPU та пам'ять; його кільцевий ліміт не обмежує кардинальність міток незалежного реєстру.

## У чому різниця {#whats-different}

- **Окремі реєстр та історія.** DI надає сервіс для модуля; код виклику також може створювати незалежні екземпляри `MetricsRegistry`. `appName` не створює простір імен реєстру і не змінює мітки власних вибірок.
- **`recordTyped` замість типізованих білдерів.** Менше шаблонного коду та менше попередньо оголошених об'єктів, але ви втрачаєте гарантію під час компіляції, що набір міток відповідає оголошенню.
- **Декоратор `@Metrics()`** автоматично інструментує метод Netron фіксованим набором метрик `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`. Він приймає лише опційний рядок мітки методу і вимагає `attachMetricsService`. Він записує лише метрики реєстру, а не історію. `collection.rpc: true` не встановлює цей декоратор або проміжне ПЗ (middleware).

## Дивіться також {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — повний довідник
- [Найкращі практики / Спостережуваність](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — доставка за принципом збереження та пересилання для офлайн- та edge-розгортань
