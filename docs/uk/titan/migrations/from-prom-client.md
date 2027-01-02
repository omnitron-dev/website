---
sidebar_position: 4
id: "uk/titan/migrations/from-prom-client"
slug: "/uk/docs/titan/migrations/from-prom-client"
title: "Перехід із prom-client"
description: "Заміна prom-client на titan-metrics."
locale: "uk"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# Перехід із prom-client {#from-prom-client}

Цей посібник призначено для застосунків, які вже використовують `prom-client` і
хочуть отримати інструментування всередині процесу та зберігання часових рядів
за допомогою Titan. `titan-metrics` має власний реєстр; це не обгортка над
`prom-client` і не пряма заміна його API. Текстова експозиція є необов'язковою.
Перед зміною наявної панелі моніторингу перевірте назви метрик, одиниці
вимірювання, межі кошиків (buckets), мітки та семантику лічильників.

## Короткий огляд {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (синглтон, наданий через DI)  |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)`           |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (інший набір метрик) |
| Власний реєстр для кожного застосунку     | Колектор `appName`; явні мітки `app` у власних вимірюваннях |
| (немає вбудованого сховища)               | У пам'яті за замовчуванням; SQL-адаптер + підключення + схема для постійного зберігання |
| (очищення вручну)                         | `retention: { maxAge: '7d' }` (автоматично)    |
| (маршрут експозиції вручну)               | HTTP-маршрут застосунку; Netron RPC — це інший протокол |

## Порівняння на конкретному прикладі {#a-side-by-side-concrete-example}

Припустімо, зараз ви інструментуєте HTTP-обробник ось так:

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

У прикладі Titan явно записується лічильник. Для вимірювання часу виконання
методу використовуйте `recordTyped('histogram', ...)` навколо операції,
тривалість якої потрібно зафіксувати:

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
`@Metrics()` записує дані лише після зв'язування екземпляра з
`MetricsService` через `attachMetricsService(instance, service)` —
`forRoot()` не робить цього за вас. Імперативний підхід із `recordTyped`
(через інжектований сервіс) працює без додаткового налаштування.
:::

Якщо вам потрібен сирий текст у форматі Prometheus:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Покрокова міграція {#step-by-step-migration}

### 1. Установіть модуль, поки що залиште `prom-client` {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Поки не видаляйте `prom-client` — ви приберете його останнім кроком.

### 2. Запустіть модуль {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` замінює `collectDefaultMetrics()` —
RSS, heap, CPU, uptime. (Затримка циклу подій не вбудована; якщо вона вам
потрібна, зареєструйте gauge самостійно.)

### 3. Переносьте метрики по одній {#3-migrate-one-metric-at-a-time}

Для кожного наявного лічильника / gauge / гістограми напишіть еквівалент
на Titan:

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

`recordTyped` — це канонічний API, який одним викликом оновлює і реєстр
Prometheus, і чергу історії. Історія стає доступною для запитів після скидання
буфера (flush); власні мітки `app` потрібно передавати явно. Історія лічильника
містить передані спостереження, а не накопичувальне значення з реєстру.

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

Коли всі `Counter` / `Gauge` / `Histogram` буде замінено:

```bash
pnpm remove prom-client
```

## Правила іменування {#naming-conventions}

`prom-client` використовує `snake_case`. **`titan-metrics` не нормалізує
назви метрик** — `getPrometheusText()` виводить назву точно так, як ви її
зареєстрували. Назви метрик Prometheus можуть містити лише символи `[a-zA-Z0-9_:]`,
тому назва з крапками на кшталт `users.created.total` буде виведена без змін
і дасть **невалідну** експозицію.

Використовуйте `snake_case` у місці виклику:

| Що ви записуєте          | Експозиція Prometheus       |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Вбудовані колектори вже дотримуються цього правила (`rpc_requests_total`,
`heap_used_bytes`, …); дотримуйтеся його і ви, щоб ваші власні метрики
збиралися без помилок.

## Мітки {#labels}

Рекомендація така сама, як і для `prom-client`: тримайте кардинальність міток
низькою.

- **Добре:** `tier`, `region`, `status`, `route`, `version`.
- **Погано:** `userId`, `requestId`, `email` — кожне нове значення створює
  новий часовий ряд.

`titan-metrics` без заперечень прийме мітки з високою кардинальністю, і ваше
сховище швидко заповниться. Дисципліна має забезпечуватися в місцях виклику.

## Гістограми {#histograms}

`prom-client` дає змогу задавати кошики (buckets) для кожної гістограми окремо.
Натомість `titan-metrics` застосовує один спільний набір кошиків **на весь
реєстр**: `recordTyped('histogram', …)` записує значення у кошики, налаштовані
для реєстру (набір за замовчуванням, якщо реєстр не створено з власним масивом
`buckets`) — аргументу кошиків для окремого виклику немає.

Зазвичай оптимально мати від п'яти до десяти кошиків. Кожен кошик є окремим
часовим рядом, тому надмірна кількість кошиків створює реальне навантаження.

## Стандартні метрики {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (реєстром керує модуль; передавати нічого не потрібно) |
| heap / RSS / CPU / uptime      | Включається через `collection.process`; вибірка виконується з інтервалом `collection.interval` (за замовчуванням 5s). Затримка циклу подій / GC / файлові дескриптори не вбудовані. |

## Збереження даних — те, чого не робить `prom-client` {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` скидає вимірювання у сховище із заданою періодичністю через
`storage.flushInterval` (за замовчуванням `5_000` мс). Це відкриває можливість
виконувати запити безпосередньо із вашого застосунку:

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
- **Спільна SQL-історія** шляхом передавання `PostgresMetricsStorage` із
  підключенням Kysely та схемою, якими керує застосунок. `storage.type` не є URL
  або параметром автоматичної реплікації парку серверів.

Бекенд `'memory'` має обмежений розмір і є енергозалежним (volatile). Він усе
одно споживає CPU та пам'ять; обмеження його кільцевого буфера не лімітує
кардинальність міток незалежного реєстру.

## Що відрізняється {#whats-different}

- **Окремі реєстр та історія.** DI надає сервіс для модуля; клієнти також
  можуть створювати незалежні екземпляри `MetricsRegistry`. `appName` не створює
  простір імен у реєстрі й не додає мітки до власних вимірювань.
- **`recordTyped` замість типізованих конструкторів.** Менше шаблонного коду
  та менше заздалегідь оголошених об'єктів, але ви втрачаєте перевірку на етапі
  компіляції того, що набір міток відповідає оголошенню.
- **Декоратор `@Metrics()`** автоматично інструментує метод Netron фіксованим
  набором `rpc_requests_total` / `rpc_request_duration_seconds` /
  `rpc_errors_total`. Він приймає лише необов'язковий рядок мітки методу й
  вимагає `attachMetricsService`. Він записує метрики лише в реєстр, а не в
  історію. `collection.rpc: true` не встановлює цей декоратор чи проміжне ПЗ.

## Дивіться також {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — повний довідник
- [Найкращі практики / Спостережуваність](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) —
  доставка з буферизацією (store-and-forward) для офлайн- і edge-розгортань
