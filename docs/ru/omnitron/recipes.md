---
sidebar_position: 13
id: "ru/omnitron/recipes"
slug: "/ru/docs/omnitron/recipes"
title: "Рецепты"
description: "Пошаговые решения для распространённых многопроцессных паттернов."
locale: "ru"
canonicalId: "omnitron/recipes"
canonicalSha256: "46bd29a56229bd24"
---

# Рецепты {#recipes}

Готовые к копированию и адаптации паттерны для эксплуатационных конфигураций, которые
регулярно встречаются в продакшене. В каждом рецепте показаны топология,
конфигурация `defineSystem`, которая её реализует, а также подводные камни,
о которых стоит знать.

Повсюду используются обобщённые имена примеров — замените их на подходящие для вашей
предметной области.

## 1. Потоковый сбор и агрегация данных (приём → агрегация → отдача) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Когда использовать:** данные в реальном времени поступают из множества внешних
источников (WebSocket-соединения бирж, IoT-датчики, партнёрские API);
перед сохранением и отдачей требуется агрегация.

### Топология {#topology}

```mermaid
flowchart LR
  Ext1[Exchange A WS] -->|tick| C
  Ext2[Exchange B WS] -->|tick| C
  Ext3[Exchange C WS] -->|tick| C

  subgraph App["App: market"]
    C[collector<br/>process]
    SA[stream-aggregator<br/>process]
    O1[ohlcv-aggregator #1]
    O2[ohlcv-aggregator #2]
    H[http<br/>process]
  end

  C -- Redis stream XADD --> RS[(Redis Stream:<br/>raw.ticks)]
  RS -- XREADGROUP --> SA
  SA -- VWAP + write --> DB[(Postgres)]
  SA -- publish --> Cache[(Redis cache)]

  H -- @Cron triggers --> O1
  H -- @Cron triggers --> O2
  O1 -- candle compute --> DB
  O2 -- candle compute --> DB

  Browser -- REST/RPC --> H
  H -- read --> DB
  H -- read --> Cache
```

Четыре записи `IProcessEntry`, каждая со своей задачей:

- **`collector`** — один процесс держит все внешние WS-соединения
  и публикует сырые тики в поток Redis. Один экземпляр
  (вы не хотите, чтобы N подов открывали одно и то же WS-соединение к бирже).
- **`stream-aggregator`** — читает поток, вычисляет VWAP /
  сводки по тикерам и записывает их в Postgres + кэш. Один
  экземпляр с группой потребителей позволяет позже масштабироваться горизонтально,
  просто добавляя новые экземпляры.
- **`ohlcv-aggregator`** — CPU-интенсивное формирование свечей
  (5m / 1h / 1d). Пул из N воркеров с балансировкой нагрузки P2C.
- **`http`** — публичный API для чтения + триггеры `@Cron`, отправляющие
  задачи в пул ohlcv через `topology.access`.

### `defineSystem` {#definesystem}

```typescript
export default defineSystem({
  name: 'market',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      transports: { http: { port: 3003, host: '0.0.0.0', cors: true } },
      topology: { access: ['OhlcvAggregatorWorker'] },   // ← consume sibling
      hooks: { afterCreate: wireAuth },
    },
    {
      name: 'collector',
      module: './workers/collector.module.js',
      health: { enabled: true, interval: 15_000, timeout: 10_000 },
    },
    {
      name: 'stream-aggregator',
      module: './workers/stream-aggregator.module.js',
      health: { enabled: true, interval: 15_000, timeout: 5_000 },
    },
    {
      name: 'ohlcv-aggregator',
      module: './workers/ohlcv-aggregator.module.js',
      instances: 2,
      health: { enabled: true, interval: 30_000, timeout: 5_000 },
      topology: { expose: true },                        // ← exposed for siblings
    },
  ],
  shutdown: { timeout: 15_000, drainConnections: true },
});
```

Приложения останавливаются в порядке, обратном `dependsOn` (`defineSystem().shutdown.priority`
в настоящее время не используется функцией `stopAll()`), при этом процессы внутри приложения
корректно завершают активные соединения и пулы перед выходом.

### Почему Redis Streams (а не pub/sub)? {#why-redis-streams-not-pubsub}

- **Долговечность** — XADD сохраняет данные; подписчики могут отключаться и
  возобновлять чтение с последнего подтверждённого ID.
- **Группы потребителей** — несколько подов агрегатора могут делить работу
  с гарантией доставки at-least-once.
- **Повторное воспроизведение** — при отладке можно перезапустить агрегатор
  с более раннего ID потока.

Pub/sub работает по принципу «отправил и забыл» — отлично подходит для инвалидации кэша,
но не для сырых данных, потерю которых вы не можете себе позволить.

### Подводные камни {#gotchas}

- **Единственный процесс collector.** Если вы масштабируете collector до `instances: 2`,
  оба экземпляра подключатся к одной и той же бирже — вы либо упрётесь в лимиты запросов,
  либо получите дубликаты тиков.
- **Накопление очереди в потоке.** Если агрегатор отстаёт, XADD со временем
  начнёт завершаться с ошибкой либо поток разрастётся бесконтрольно. Отслеживайте длину потока
  (`XLEN`) и задайте ограничение обрезки `MAXLEN ~` на стороне продюсера.
- **Конфликты ID в группе потребителей при скользящем перезапуске.** Используйте стабильные
  идентификаторы потребителей, чтобы ребалансировка проходила чисто. Omnitron передаёт
  `OMNITRON_APP_NAME` (а также `OMNITRON_PROJECT` / `OMNITRON_STACK`
  в режиме стека) в каждый управляемый процесс — формируйте ID потребителя
  на их основе, а не из случайного значения при каждом запуске. (Переменной
  `OMNITRON_INSTANCE_ID` для отдельного экземпляра не существует; экземпляры пула нельзя
  адресовать по отдельности через переменные окружения, что является ещё одной причиной
  оставлять потребителей потоков в единственном экземпляре.)

## 2. Пул воркеров для CPU-интенсивных задач с балансировкой P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Когда использовать:** пути обработки запросов, требующие тяжёлых вычислений на CPU
(преобразование изображений, транскодирование видео, генерация ZK-доказательств,
ML-инференс, агрегация свечей).

### Топология {#topology-1}

```mermaid
flowchart LR
  HTTP[http process<br/>request thread]
  HTTP -- queryInterface<br/>'topology:Worker' --> Pool
  subgraph Pool["Worker pool"]
    W1[worker #1]
    W2[worker #2]
    W3[worker #3]
  end
  Pool -- power-of-two-choices<br/>pick least-busy of 2 random --> Selected
  Selected --> Compute[CPU work]
  Compute --> HTTP
```

### `defineSystem` {#definesystem-1}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['ImageTransformWorker'] },
  },
  {
    name: 'image-transform',
    module: './workers/image-transform.module.js',
    instances: 4,                          // 4 forks — one CPU core each
    health: { enabled: true, interval: 30_000, timeout: 5_000 },
    topology: { expose: true },            // exposed to siblings
    // Optional autoscaling — pool resizes between 4 and 8:
    scaling: { strategy: 'auto', maxInstances: 8, targetCPU: 70 },
  },
]
```

Балансировщик нагрузки оркестратора использует алгоритм **power-of-two-choices**:
выбирает 2 случайных воркера и отправляет задачу менее нагруженному из них. Дёшево
вычисляется и даёт почти оптимальную балансировку — превосходит round-robin при неравномерной
нагрузке.

### Вызов пула {#calling-the-pool}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

const TRANSFORM_POOL_TOKEN = createToken<ImageTransformWorker>('topology:ImageTransformWorker');

@Injectable()
class ImageService {
  constructor(@Inject(TRANSFORM_POOL_TOKEN) private readonly pool: ImageTransformWorker) {}

  async transform(buffer: Buffer, opts: TransformOptions) {
    return this.pool.transform(buffer, opts);   // dispatches to least-busy
  }
}
```

### Подводные камни {#gotchas-1}

- **Воркеры не должны хранить состояние между вызовами.** Диспетчер пула
  выбирает любого воркера — если запрос сохраняет состояние в памяти воркера
  для следующего запроса, вы получите несогласованные данные.
- **Тяжёлый старт каждого воркера.** N форков означают N копий каждого
  внутрипроцессного модуля — Sharp / Tensorflow и т.д. потребляют RAM
  пропорционально количеству экземпляров. Подбирайте `instances` правильно.
- **`topology.access` обязателен.** Без него вызов `queryInterface`
  для сервиса воркера ничего не вернёт — процесс http
  молча переключится на выполнение работы в собственном процессе, и вы будете удивляться, почему
  пул простаивает.

## 3. Задачи по расписанию, отправляемые в пул воркеров {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Когда использовать:** периодические CPU-задачи (ночное построение свечей,
агрегация отчётов, предварительный прогрев кэша).

### Топология {#topology-2}

Планировщик работает в процессе http (или в любом другом постоянно работающем
процессе); он отправляет задачи в соседний пул через `topology`.

```typescript
// In the http process (which holds the scheduler):
import { Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron(CronExpression.EVERY_5_MINUTES)              // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron(CronExpression.EVERY_HOUR)                   // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` и `CronExpression` импортируются из `@omnitron-dev/titan-scheduler`
(отдельного пакета от основных декораторов `@omnitron-dev/titan`).
`CronExpression` — это типизированное объединение стандартных 5-польных и 6-польных
предустановленных расписаний (таких как `CronExpression.EVERY_5_MINUTES` и
`CronExpression.EVERY_HOUR`).

Паттерн: **постоянно работающие процессы держат расписание; пулы выполняют
работу.** Это сохраняет отзывчивость цикла событий http (он лишь
диспетчеризует задачи) и изолирует пул от входящего трафика запросов.

### Подводный камень — `instances > 1` на хосте планировщика {#gotcha--instances--1-on-the-scheduler-host}

Если сам процесс http запущен как пул (`instances: 4`), декоратор
`@Cron` срабатывает 4 раза за каждый тик. Выберите один из вариантов:

- Запускайте планировщик в выделенном процессе с одним экземпляром, или
- Используйте `titan-scheduler.persistence` с распределённой блокировкой, чтобы
  на каждый тик срабатывал только один экземпляр.

## 4. WebSocket-приложение реального времени рядом с HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Когда использовать:** любое приложение, которое обслуживает как RPC-запросы/ответы,
так и живые push-уведомления (чат, уведомления, дашборды).

### `defineSystem` {#definesystem-2}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  critical: true,
  transports: {
    http: {
      port: 3005, host: '0.0.0.0', cors: true,
      requestTimeout:    120_000,
      keepAliveTimeout:   65_000,
      headersTimeout:     70_000,
    },
    websocket: {
      port: 3006, host: '0.0.0.0', path: '/ws',
      keepAlive: { interval: 30_000, timeout: 10_000 },
    },
  },
  hooks: { afterCreate: wireAuth },
}],
```

Один процесс обслуживает оба транспорта; клиенты могут использовать тот, который
подходит под их модель сессии. Шлюз маршрутизирует `/api/realtime/`
на `:3005`, а `/ws/` — на `:3006`.

### Фрагмент конфигурации шлюза {#gateway-snippet}

```nginx
upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

location /api/realtime/ {
  proxy_pass http://realtime_backend;
}

location /ws/ {
  proxy_pass http://realtime_ws;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 7d;
}
```

`proxy_read_timeout 7d` позволяет долгоживущим соединениям переживать
простой на шлюзе.

### Подводные камни {#gotchas-2}

- **Аутентификация по WS** выполняется только при **запросе upgrade**. Закрытие
  и повторное открытие WS после ротации токена — самый безопасный паттерн;
  не пытайтесь повторно аутентифицировать уже открытый сокет.
- **Sticky-сессии** при масштабировании realtime на несколько подов.
  Используйте либо sticky-балансировщик нагрузки, либо маршрутизацию по хешу user-id.
- **Не делите порты `realtime` и `http` между подами.** WS-соединение
  должно попадать именно на тот под, который держит сокет пользователя.

## 5. Многоэтапный конвейер депозитов и расчётов {#5-multi-step-deposit--settlement-pipeline}

**Когда использовать:** рабочие процессы, охватывающие несколько процессов или
внешних систем (обработка платежей, этапы цепочки поставок,
многоэтапные ML-конвейеры).

### Топология {#topology-3}

```mermaid
flowchart LR
  External[External daemon] -->|polled| Worker
  subgraph App["App: ledger"]
    HTTP[http process<br/>RPC + scheduler]
    Worker[deposit-worker<br/>process]
  end
  Worker -- ACID transaction --> DB[(Postgres)]
  Worker -- enqueue notification --> Q[(Redis queue)]
  Q --> NotifyWorker[notification consumer]
```

### `defineSystem` {#definesystem-3}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    critical: true,
    transports: { http: { port: 3004 } },
    hooks: {
      afterCreate: async (app) => {
        await wireAuth(app);
        // Eager-load wallet providers so first request doesn't pay cold start:
        await app.container.resolveAsync(WALLET_PROVIDER_A);
        await app.container.resolveAsync(WALLET_PROVIDER_B);
        // Hot-reload runtime settings (commission rate, escrow days):
        const settings = await app.container.resolveAsync(RUNTIME_SETTINGS);
        await settings.loadAndApply();
      },
    },
  },
  {
    name: 'deposit-worker',
    module: './workers/deposit-worker.module.js',
    critical: false,
    startupTimeout: 120_000,         // wallet RPC warm-up takes time
    health: { enabled: true, interval: 30_000 },
  },
],
shutdown: { timeout: 10_000, drainConnections: true },
```

Для воркера задано `critical: false` — его отсутствие не помечает приложение
как упавшее/неработоспособное и не эскалирует супервизор. Неудачные депозиты отображаются через
метрики и повторяются при следующем опросе.

### Зачем отдельный процесс воркера? {#why-a-separate-worker-process}

- **Изоляция сбоев.** Некорректная запись в мемпуле завершает работу воркера,
  а не HTTP-поверхности; перезапуски после сбоев восстанавливают `deposit-worker`
  индивидуально, без перезапуска `http`.
- **Независимая наблюдаемость.** Логи воркера можно фильтровать
  отдельно; метрики размечаются тегами по каждому воркеру.
- **Скользящая перезагрузка приложения.** `omnitron reload ledger` последовательно перезапускает каждый
  дочерний процесс через `ProcessSupervisor` (обратите внимание, что
  `omnitron restart <app>` нацелен на зарегистрированное приложение верхнего уровня,
  такое как `ledger`, а не на имя отдельного подпроцесса).

## 6. Объектное хранилище с преобразованием изображений {#6-object-storage-with-image-transforms}

**Когда использовать:** любой сервис, отдающий загруженные пользователями медиафайлы и
применяющий преобразования по требованию (изменение размера, конвертация формата,
наложение водяных знаков).

### Топология {#topology-4}

```mermaid
flowchart LR
  Browser -->|GET /render/image/...| HTTP
  subgraph App["App: media"]
    HTTP[http process<br/>3002]
    TW[transform-worker pool<br/>3 instances]
  end
  HTTP -- objectService.get --> S3[(S3-compatible)]
  HTTP -- topology dispatch --> TW
  TW -- Sharp pipeline --> CDN[(transform cache)]
  CDN --> Browser
```

### Пользовательский маршрут рядом с RPC {#custom-route-alongside-rpc}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: {
    http: {
      port: 3002,
      requestTimeout: 300_000,             // big uploads
      maxRequestSize: '10gb',
    },
  },
  topology: { access: ['ImageTransformWorker'] },
  customRoutes: [{
    method: 'GET',
    pattern: '/render/image/*',
    handler: async (req: Request): Promise<Response | null> => {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/render/image/')) return null;

      const { bucketId, objectName } = parsePath(url.pathname);
      const opts = transformService.parseTransformOptions(url.searchParams);

      // SAME auth gate as the RPC path — no auth bypass.
      const bucket = await bucketService.get('default', bucketId);
      if (!bucket.public) {
        const token = extractBearer(req);
        if (!token) return new Response('Unauthorized', { status: 401 });
        const authCtx = await jwtService.verify(token);
        await bucketService.assertAccess(bucket, authCtx, 'read');
      }

      const out = await transformService.render(bucketId, objectName, opts);
      return new Response(out.stream, {
        headers: {
          'content-type':   out.mime,
          'cache-control':  'public, max-age=31536000, immutable',
          'etag':           out.etag,
        },
      });
    },
  }],
}]
```

### Подводные камни {#gotchas-3}

- **Пользовательские маршруты могут обходить аутентификацию RPC.** Приведённый выше пример
  явно вызывает `assertAccess('read')`. Не забывайте об этом —
  история полна «публичных предпросмотров», через которые утекали
  приватные данные.
- **`maxRequestSize: '10gb'`** — одно из немногих мест, где
  значения по умолчанию в Node нереалистичны. Задавайте его явно.
- **Передавайте ответ потоком.** Не буферизуйте преобразованные изображения в
  памяти целиком; направляйте поток напрямую в `Response.body`.

## 7. Изоляция данных по арендаторам с помощью RLS {#7-per-tenant-data-isolation-via-rls}

**Когда использовать:** мультитенантный SaaS, где один экземпляр Postgres
хранит данные множества арендаторов, а изоляция обеспечивается на уровне
приложения.

### Паттерн {#pattern}

```typescript
import { defineRLSSchema, filter } from '@kysera/rls';   // re-exported by @omnitron-dev/titan-database

// 1. Define the policy — policies are factory functions (filter / allow / validate),
//    and a filter returns a column-value object, not a raw sql`` fragment:
const schema = defineRLSSchema({
  users: {
    policies: [
      filter('read', ctx => ({ tenant_id: ctx.auth.tenantId })),
    ],
  },
});

// 2. Wire the RLS context wrapper
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),   // sets tenantId in AsyncLocalStorage
},

// 3. Repositories pick it up automatically. Inject the Kysely connection
//    directly with @InjectConnection() (DatabaseManager has no `.connection`
//    getter — it exposes `await db.getConnection()`):
@Injectable()
class UserRepository {
  constructor(@InjectConnection() private db: Kysely<Database>) {}

  async findAll() {
    return this.db.selectFrom('users').selectAll().execute();
    // Kysera RLS plugin auto-adds `WHERE tenant_id = $current_tenant`
  }
}
```

Каждый бэкенд в вашей схеме распределения вызовов использует **одну и ту же** обёртку
вызова — поэтому политика применяется единообразно независимо от того, приходит ли вызов
по http, websocket или в рамках межсервисного взаимодействия.

### Обход RLS для административных операций {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` намеренно сделан заметным — он бросается в глаза в диффах при
код-ревью. Ищите его во время аудита.

## 8. Режим обслуживания с горячей перезагрузкой {#8-hot-reloadable-maintenance-mode}

**Когда использовать:** плановые технические работы, экстренное реагирование или
плавная деградация.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Для окон обслуживания, управляемых стеком, используйте встроенную команду обслуживания
стека (или опубликуйте `[{ "path": "/", "deny": 503 }]` через
[публичный ingress под управлением хоста](./infrastructure.md#host-owned-public-ingress), чтобы
ограничить одного арендатора, не затрагивая остальных):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Никакого перезапуска демона, никакой перенастройки балансировщика нагрузки — мгновенное переключение.

## 9. Консоль оператора с маршрутизацией через Onion {#9-onion-routed-operator-console}

**Когда использовать:** чувствительные операторские интерфейсы (веб-приложения администрирования,
дашборды инцидентов), которые не должны иметь публичных DNS или TLS.

```typescript
infrastructure: {
  services: {
    gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    tor: {
      preset: 'tor',
      config: {
        hiddenServices: [
          { name: 'webapp', virtualPort: 80, target: 'host.docker.internal:9800' },
          { name: 'admin',  virtualPort: 80, target: 'host.docker.internal:8080' },
        ],
      },
    },
  },
},
```

`omnitron tor` выводит `.onion`-адреса после того, как контейнер tor
завершит инициализацию (обычно 30–90 с). Ключи хранятся в
постоянном томе; тот же адрес сохраняется после перезапуска.

Глубокоэшелонированная защита — это не замена RBAC, но она полностью убирает
операторскую поверхность из публичного сканирования.

## 10. Внутриприкладная сеть процессов через topology {#10-cross-app-service-mesh-via-topology}

**Когда использовать:** разделение одного приложения на специализированные процессы (например,
процесс HTTP-шлюза и масштабируемый пул воркеров), которые вызывают
сервисы Netron друг друга без ручной настройки URL или портов.

```typescript
// apps/trading/src/bootstrap.ts — one defineSystem({ ... })
processes: [
  // Worker pool exposes PriceFeed inside this application's private Netron bus:
  {
    name: 'market-worker',
    module: './market.module.js',
    instances: 2,
    topology: { expose: true },
  },
  // Sibling HTTP process receives a load-balanced proxy via DI:
  {
    name: 'http',
    module: './http.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['PriceFeed'] },
  },
]
```

Под капотом Omnitron создаёт приватное пространство имён Netron и Unix-сокет
(`rpc.sock`) для этого запуска приложения. Процесс `http` получает
прокси с балансировкой нагрузки, внедряемый через DI под токеном `createToken('topology:PriceFeed')`.

:::note{title="Границы приложения"}
`topology.expose` и `topology.access` разрешаются только **в пределах одного
запуска приложения** (`ApplicationTopology` изолирует шину каждого приложения —
см. [изоляцию сервисов приложения](./topology.md#application-service-isolation)).
Чтобы вызвать сервис, размещённый в *другом* приложении, подключайтесь явно через
его настроенную конечную точку Netron HTTP/WebSocket (`netron.connect(...)`) или обменивайтесь
данными через инфраструктуру.
:::

## 11. Отдельная база данных на приложение с общей инфраструктурой {#11-per-app-database-with-shared-infrastructure}

**Когда использовать:** приложениям нужна изоляция данных без разрастания
инфраструктуры.

```jsonc
// apps/ledger/config/default.json
{
  "omnitron": {
    "database": true,        // ← shared Postgres, dedicated database
    "redis":    true,
    "services": { "notifications": true }
  }
}

// apps/media/config/default.json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       true
  }
}
```

Omnitron видит оба объявления `database: true`, разворачивает
один контейнер Postgres, создаёт внутри него базу данных `ledger` и базу данных
`media` и передаёт каждому приложению собственный `DATABASE_URL` с
нужным именем базы данных.

Каждое приложение считывает свой `DATABASE_URL` из переменных окружения и ничего не знает
о существовании другого. Резервное копирование может затрагивать одну базу данных, не касаясь
другой.

## 12. Горячая перезагрузка в разработке с общими зависимостями рабочего пространства {#12-dev-hot-reload-with-shared-workspace-deps}

**Когда использовать:** монорепозиторий, в котором приложения и общие библиотеки разрабатываются из исходников совместно.

Используйте исходные точки входа с путями относительно конфигурации проекта:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

В `omnitron.stacks.json`:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

Bootstrap-компилятор и сборщик приложения должны использовать одну и ту же политику разрешения пакетов. Точки входа рабочего пространства на TypeScript входят в скомпилированный граф импортов, включая их относительные импорты и декораторы. Скомпилированные пакеты и встроенные модули Node остаются внешними. Затем Esbuild отслеживает изменения в импортированных исходниках рабочего пространства и пересобирает затронутое приложение; для пакетов, экспортирующих исходники, второй наблюдатель за библиотекой не требуется.

Общая библиотека сохраняет владение своими зависимостями. Если она импортирует скомпилированный пакет, объявленный только в этой библиотеке, сборка времени выполнения должна сохранять именно это разрешение и версию. Приложения не должны дублировать эти зависимости лишь для того, чтобы загрузилась собранная точка входа для разработки. Сгенерированные локальные сборки перемещаются вместе с установкой рабочего пространства; релизные архивы используют своё независимо проверенное замыкание зависимостей.

Bootstrap-приложения используют этот граф импортов. `watch.directory`, `watch.include` и `watch.ignore` настраивают наблюдатель файловой системы для приложений на базе команд; добавление туда каталогов не расширяет граф импортов bootstrap-приложения. Пакет, экспортирующий только `dist`, является скомпилированной зависимостью: редактирование его неимпортированного `src` не может автоматически пересобрать потребителя.

Перед принятием конфигурации разработки измените общую библиотеку в изолированной фикстуре и проверьте как свежее чтение определения, так и пересборку приложения. Одна лишь успешная релизная сборка не проверяет этот путь исходников. Более старый резидентный владелец всё ещё может использовать несовместимый компилятор определений после обновления бэкенда. Проверьте `omnitron backend status` и квалифицируйте путь к исходникам этого владельца; заменяйте его только через проверенный переход, который сохраняет остальные рабочие нагрузки.

## 13. Развёртывание с двумя базами данных на каждый стек {#13-two-database-deploy-per-stack}

**Когда использовать:** запуск dev + staging на одном хосте без коллизий.

```typescript
stacks: {
  dev: {
    type: 'local',
    settings: {
      redisDbOffset:  0,
      portOffsets:    { postgres: 0,  redis: 0,  minio: 0  },
      containerPrefix: 'platform-dev',
    },
  },
  staging: {
    type: 'local',
    settings: {
      redisDbOffset:  5,
      portOffsets:    { postgres: 10, redis: 10, minio: 10 },
      containerPrefix: 'platform-staging',
    },
  },
}
```

Оба стека работают бок о бок. `omnitron stack start <project> dev` запускает dev-стек; то же самое для staging. Они не разделяют состояние.

## 14. Приёмник вебхуков наряду с RPC {#14-webhook-receiver-alongside-rpc}

**Когда использовать:** интеграция со сторонними сервисами, которые отправляют события (платёжные провайдеры, git-платформы, уведомления SaaS).

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  customRoutes: [{
    method: 'POST',
    pattern: '/webhooks/payments',
    handler: async (req: Request): Promise<Response> => {
      // 1. Verify signature
      const body = await req.text();
      const sig  = req.headers.get('x-signature');
      if (!verifySignature(body, sig)) return new Response('unauthorized', { status: 401 });

      // 2. Idempotency
      const id = JSON.parse(body).id;
      if (await redis.exists(`webhook:processed:${id}`)) {
        return new Response('already processed', { status: 200 });
      }
      await redis.setex(`webhook:processed:${id}`, 86_400, '1');

      // 3. Hand off to a worker (no inline DB writes here)
      await queueClient.publish('payment.event', body);
      return new Response('ok', { status: 200 });
    },
  }],
}]
```

Паттерн: **подтверждайте быстро, обрабатывайте асинхронно.** Сторонние отправители вебхуков имеют агрессивные таймауты (часто 5 с); ответ `200 OK` за миллисекунды избавит вас от попадания в их список повторных попыток.

## См. также {#see-also}

- [Лучшие практики](./best-practices.md) — паттерны, которые встречаются во всех рецептах
- [Конфигурация](./configuration.md) — все используемые здесь параметры
- [Инфраструктура](./infrastructure.md) — декларативное выделение ресурсов
- [Оркестратор](./orchestrator.md) — как оркестратор запускает всё это
