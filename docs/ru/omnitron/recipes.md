---
sidebar_position: 13
id: "ru/omnitron/recipes"
slug: "/ru/docs/omnitron/recipes"
title: "Рецепты"
description: "Пошаговые решения для распространённых многопроцессных паттернов."
locale: "ru"
canonicalId: "omnitron/recipes"
canonicalSha256: "fd7e9ee1228310f4"
---

# Рецепты {#recipes}

Готовые паттерны для операционных архитектур, которые регулярно
встречаются в продакшене: копируйте и адаптируйте под свои задачи.
В каждом рецепте показана топология, конфигурация `defineSystem`,
которая её реализует, а также важные нюансы, о которых стоит знать.

Во всех примерах используются обобщённые имена — замените их на
подходящие для вашей предметной области.

## 1. Потоковый fan-in (приём → агрегация → отдача) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Когда использовать:** данные в реальном времени поступают из
множества внешних источников (биржевые WebSocket-подключения,
IoT-датчики, партнёрские API) и требуют агрегации перед сохранением
и отдачей.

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

Четыре `IProcessEntry`, у каждого из которых своя чёткая роль:

- **`collector`** — один процесс удерживает все внешние
  WS-подключения и публикует сырые тики в поток Redis. Запускается
  в одном экземпляре (вам не нужно, чтобы N подов открывали одно и то
  же биржевое WS-подключение).
- **`stream-aggregator`** — читает поток, вычисляет VWAP и сводки по
  символам, записывает результаты в Postgres и кэш. Один экземпляр с
  группой потребителей (consumer group) позволит позже легко
  масштабироваться горизонтально за счёт добавления новых экземпляров.
- **`ohlcv-aggregator`** — CPU-ёмкое формирование свечей
  (5m / 1h / 1d). Пул из N воркеров с балансировкой нагрузки P2C.
- **`http`** — публичное API для чтения и `@Cron`-триггеры, которые
  отправляют задачи в пул ohlcv через `topology.access`.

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
  shutdown: { priority: 20, timeout: 15_000, drainConnections: true },
});
```

Завершение работы происходит в порядке, обратном зависимостям: сначала
`http` перестаёт принимать запросы, затем `ohlcv` завершает обработку
текущих свечей, далее агрегаторы вычитывают остаток потока, а затем
`collector` закрывает WS-подключения.

### Почему Redis Streams (а не pub/sub)? {#why-redis-streams-not-pubsub}

- **Надёжность хранения** — `XADD` сохраняет записи; подписчики могут
  отключаться и возобновлять чтение с последнего подтверждённого ID.
- **Группы потребителей** — несколько подов-агрегаторов могут делить
  нагрузку между собой с гарантией доставки at-least-once.
- **Повторное воспроизведение** — при отладке можно перезапустить
  агрегатор с более раннего ID потока.

Pub/sub работает по принципу «отправил и забыл» — это подходит для
инвалидации кэша, но не годится для сырых данных, которые нельзя
терять.

### Подводные камни {#gotchas}

- **Единственный процесс коллектора.** Если вы масштабируете коллектор
  до `instances: 2`, оба процесса подключатся к одной и той же бирже —
  вы либо упрётесь в ограничения частоты запросов (rate limits), либо
  получите дублирующиеся тики.
- **Накопление очереди в потоке.** Если агрегатор не успевает за
  входящим потоком, `XADD` в конце концов завершится ошибкой либо
  поток разрастётся бесконтрольно. Отслеживайте длину потока (`XLEN`)
  и задайте ограничение обрезки `MAXLEN ~` на стороне продюсера.
- **Конфликты ID потребителей в группе при плавающем перезапуске
  (rolling restart).** Используйте стабильные ID потребителей, чтобы
  ребалансировка проходила чисто. Omnitron передаёт в каждый
  управляемый процесс переменную `OMNITRON_APP_NAME` (а в режиме
  стека — ещё и `OMNITRON_PROJECT` / `OMNITRON_STACK`); формируйте ID
  потребителя на их основе, а не из случайного значения при каждом
  запуске. (Переменной `OMNITRON_INSTANCE_ID` для отдельных экземпляров
  нет — к экземплярам пула нельзя обращаться индивидуально через env,
  что является ещё одной причиной держать потребителей потока здесь в
  одном экземпляре.)

## 2. Пул CPU-ёмких воркеров с балансировкой P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Когда использовать:** обработчики запросов, которым требуются
ресурсоёмкие вычисления на CPU (преобразование изображений,
перекодирование видео, генерация ZK-доказательств, ML-инференс,
агрегация свечей).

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
выбирает 2 случайных воркера и отправляет задачу менее нагруженному из
них. Это дёшево по вычислениям и даёт баланс, близкий к оптимальному, —
при неравномерной нагрузке он превосходит round-robin.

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

- **Воркеры не должны сохранять состояние между вызовами.**
  Диспетчер пула может выбрать любой воркер — если запрос сохранит
  состояние в памяти воркера для следующего запроса, вы получите
  несогласованное поведение.
- **Тяжёлый старт каждого воркера.** N форков означают N копий каждого
  внутрипроцессного модуля — Sharp, TensorFlow и т. д. потребляют RAM
  пропорционально количеству экземпляров. Подбирайте `instances` точно
  под доступные ресурсы.
- **`topology.access` обязателен.** Без него `queryInterface` для
  сервиса воркера ничего не вернёт — процесс http незаметно перейдёт
  на выполнение работы внутри себя, а вы будете гадать, почему пул
  простаивает.

## 3. Задачи по расписанию, отправляемые в пул {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Когда использовать:** периодические вычисления на CPU (ночная
генерация свечей, формирование сводных отчётов, предварительный прогрев
кэша).

### Топология {#topology-2}

Планировщик работает в процессе http (или в любом другом постоянно
работающем процессе) и отправляет задачи в соседний пул через
`topology`.

```typescript
// In the http process (which holds the scheduler):
@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron('0 */5 * * * *')                            // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron('0 0 * * * *')                              // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` импортируется из `@omnitron-dev/titan-scheduler` (это отдельный
пакет, не входящий в базовые декораторы `@omnitron-dev/titan`).
Показанная здесь 6-польная форма включает ведущее поле секунд;
стандартная 5-польная форма также поддерживается.

Паттерн: **постоянно работающие процессы хранят расписание; пулы
выполняют работу.** Это сохраняет отзывчивость цикла событий http
(он лишь отправляет задачи) и изолирует пул от пользовательского
трафика запросов.

### Подводный камень — `instances > 1` на хосте планировщика {#gotcha--instances--1-on-the-scheduler-host}

Если сам процесс http запущен как пул (`instances: 4`), декоратор
`@Cron` сработает 4 раза на каждом тике. Варианты решения:

- Запускайте планировщик в выделенном процессе с одним экземпляром, либо
- Используйте `titan-scheduler.persistence` с распределённой
  блокировкой, чтобы на каждом тике срабатывал только один экземпляр.

## 4. Realtime-приложение на WebSocket рядом с HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Когда использовать:** любое приложение, обслуживающее как RPC по
схеме запрос/ответ, так и push-уведомления в реальном времени (чат,
оповещения, дашборды).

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

Один процесс обслуживает оба транспорта; клиенты могут использовать
тот, который лучше подходит для их сценария сессии. Шлюз маршрутизирует
`/api/realtime/` на `:3005`, а `/ws/` — на `:3006`.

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

Директива `proxy_read_timeout 7d` позволяет долгоживущим соединениям
переживать периоды простоя без разрыва со стороны шлюза.

### Подводные камни {#gotchas-2}

- **Аутентификация для WS** выполняется только на **запросе upgrade**.
  Закрыть и переоткрыть WS после ротации токена — самый надёжный
  паттерн; не пытайтесь повторно аутентифицировать уже открытый сокет.
- **Sticky sessions (привязка сессий)** при масштабировании realtime на
  несколько подов. Используйте либо sticky LB, либо маршрутизацию по
  хэшу ID пользователя.
- **Не делите порты `realtime` и `http` между подами.** WS-запрос
  должен попадать именно на тот под, который удерживает сокет
  пользователя.

## 5. Многоэтапный конвейер депозитов и расчётов {#5-multi-step-deposit--settlement-pipeline}

**Когда использовать:** рабочие процессы, затрагивающие несколько
процессов или внешних систем (обработка платежей, этапы цепочки
поставок, многоступенчатые ML-конвейеры).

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
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

У воркера задано `critical: false` — его отсутствие не останавливает
демон. Неуспешные депозиты отображаются в метриках и повторяются при
следующем опросе.

### Зачем отдельный процесс воркера? {#why-a-separate-worker-process}

- **Изоляция сбоев.** Битая запись в mempool уронит воркер, а не
  публичную поверхность http.
- **Независимая наблюдаемость.** Логи воркера фильтруются отдельно;
  метрики тегируются по каждому воркеру.
- **Свобода перезапуска.** Команда `omnitron restart deposit-worker`
  перезапускает воркер, не останавливая API.

## 6. Объектное хранилище с преобразованием изображений {#6-object-storage-with-image-transforms}

**Когда использовать:** любой сервис, отдающий загруженные
пользователями медиафайлы и выполняющий преобразования по требованию
(изменение размера, конвертация формата, нанесение водяных знаков).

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

- **Пользовательские маршруты могут обходить аутентификацию RPC.** В
  примере выше явно вызывается `assertAccess('read')`. Не опускайте
  этот вызов — в истории индустрии полно маршрутов «публичного
  предпросмотра», через которые утекали приватные данные.
- **`maxRequestSize: '10gb'`** — одно из немногих мест, где значения по
  умолчанию в Node нереалистичны. Задавайте его явно.
- **Отдавайте ответ потоком.** Не буферизуйте преобразованные
  изображения в памяти целиком; передавайте поток напрямую в
  `Response.body`.

## 7. Изоляция данных по тенантам через RLS {#7-per-tenant-data-isolation-via-rls}

**Когда использовать:** мультитенантные SaaS-приложения, где один
экземпляр Postgres хранит данные множества тенантов, а изоляцию
обеспечивает само приложение.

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

Каждый бэкенд в вашем fan-out использует **одну и ту же** обёртку
вызова — благодаря этому политика применяется единообразно,
независимо от того, пришёл ли запрос по HTTP, WebSocket или по
межсервисному каналу.

### Обход RLS для административных операций {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

Декоратор `@BypassRLS()` намеренно бросается в глаза — он сразу виден в
диффах при код-ревью. Ищите его при проведении аудита.

## 8. Режим обслуживания с горячим переключением {#8-hot-reloadable-maintenance-mode}

**Когда использовать:** плановые технические работы, реагирование на
инциденты или плавная деградация (graceful degradation).

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Lua-блок на шлюзе (см. [Лучшие практики](./best-practices.md#reverse-proxy-with-maintenance-mode-flag-in-redis))
считывает флаг из Redis при каждом запросе с кэшированием на 1 с.
Переключайте флаг с любой операторской поверхности — из CLI,
веб-приложения или напрямую через `redis-cli`.

```bash
# Enable maintenance
redis-cli SET platform:maintenance 1
# Disable
redis-cli DEL platform:maintenance
```

Никакого перезапуска демона, никакой перенастройки балансировщика —
мгновенное переключение.

## 9. Операторская консоль с маршрутизацией через Tor (.onion) {#9-onion-routed-operator-console}

**Когда использовать:** чувствительные операторские интерфейсы
(админ-панель, дашборды инцидентов), у которых не должно быть
публичного DNS или TLS.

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

Команда `omnitron tor` выводит `.onion`-адреса после инициализации
контейнера Tor (обычно это занимает 30–90 с). Ключи хранятся в
постоянном томе (persistent volume), поэтому после перезапуска
сохраняется тот же адрес.

Эшелонированная защита — это не замена RBAC, однако такой подход
полностью убирает операторский интерфейс из зоны публичного
сканирования.

## 10. Межприложенческий service mesh через топологию {#10-cross-app-service-mesh-via-topology}

**Когда использовать:** приложениям нужно напрямую вызывать сервисы в
других приложениях, а не только взаимодействовать через общую
инфраструктуру (базу данных, очередь).

```typescript
// app: ledger
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { access: ['PriceFeed'] },        // ← from a different app
  // ...
}]

// app: market — exposes PriceFeed
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { expose: true },                  // ledger can now resolve it
}]
```

Под капотом Omnitron регистрирует `PriceFeed` на шине Netron демона при
запуске `market`. Процесс `http` приложения ledger получает
прокси-клиент с балансировкой нагрузки, внедрённый через DI под
токеном `createToken('topology:PriceFeed')`.

Никаких URL, никакого кода для service discovery, никакого DNS — всё
полностью декларативно.

## 11. Отдельная база данных для каждого приложения на общей инфраструктуре {#11-per-app-database-with-shared-infrastructure}

**Когда использовать:** приложениям нужна изоляция данных без
разрастания инфраструктуры.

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

Omnitron видит оба объявления `database: true`, поднимает один контейнер
Postgres, создаёт внутри него базу `ledger` и базу `media`, и передаёт
каждому приложению свою переменную `DATABASE_URL` с нужным именем базы
данных.

Каждое приложение читает свой `DATABASE_URL` из окружения и ничего не
знает о существовании другого. Резервное копирование можно выполнять для
одной базы данных, не затрагивая другую.

## 12. Горячая перезагрузка в режиме разработки с общими зависимостями рабочего пространства {#12-dev-hot-reload-with-shared-workspace-deps}

**Когда использовать:** монорепозиторий, в котором приложения и общие библиотеки разрабатываются совместно из исходного кода.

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

Компилятор начальной загрузки и сборщик приложений должны использовать одну и ту же политику разрешения пакетов. Точки входа рабочих пространств TypeScript входят в компилируемый граф импортов, включая их относительные импорты и декораторы. Скомпилированные пакеты и встроенные модули Node остаются внешними. После этого Esbuild отслеживает изменения в импортированных исходниках рабочего пространства и пересобирает затронутое приложение; для пакетов, экспортирующих исходный код, отдельный наблюдатель библиотеки не требуется.

Общая библиотека сохраняет владение своими зависимостями. Если она импортирует скомпилированный пакет, объявленный только в этой библиотеке, сборка для среды выполнения должна сохранять именно это разрешение и версию. Приложениям не следует дублировать эти зависимости только ради загрузки собранной точки входа в режиме разработки. Сгенерированные локальные сборки перемещаются вместе с установкой рабочего пространства; релизные архивы используют собственное независимо проверенное замыкание зависимостей.

Приложения с начальной загрузкой используют этот граф импортов. Параметры `watch.directory`, `watch.include` и `watch.ignore` настраивают наблюдатель файловой системы для приложений на базе команд; добавление каталогов в эти параметры не расширяет граф импортов приложения с начальной загрузкой. Пакет, экспортирующий только `dist`, является скомпилированной зависимостью: редактирование его неимпортированной директории `src` не может автоматически пересобрать потребителя.

Перед принятием конфигурации разработки измените общую библиотеку в изолированном тестовом стенде и проверьте как свежее чтение определений, так и пересборку приложения. Одной лишь успешной релизной сборки недостаточно для проверки этого пути к исходникам. Старый резидентный владелец всё ещё может использовать несовместимый компилятор определений после обновления бэкенда. Проверьте `omnitron backend status` и квалифицируйте путь к исходникам этого владельца; заменяйте его только через проверенный переход, сохраняющий остальные рабочие нагрузки.

## 13. Развёртывание двух баз данных на каждый стек {#13-two-database-deploy-per-stack}

**Когда использовать:** запуск dev и staging на одном хосте без коллизий.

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

Оба стека работают бок о бок. `omnitron stack start <project> dev` запускает dev-стек; аналогично для staging. Они не разделяют состояние.

## 14. Приёмник вебхуков рядом с RPC {#14-webhook-receiver-alongside-rpc}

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

Паттерн: **подтверждайте быстро, обрабатывайте асинхронно.** Сторонние отправители вебхуков устанавливают агрессивные тайм-ауты (часто 5 с); ответ `200 OK` в течение миллисекунд не даёт вам попасть в их список повторных попыток.

## Смотрите также {#see-also}

- [Лучшие практики](./best-practices.md) — паттерны, которые встречаются во всех рецептах
- [Конфигурация](./configuration.md) — все используемые здесь параметры
- [Инфраструктура](./infrastructure.md) — декларативное выделение ресурсов
- [Оркестратор](./orchestrator.md) — как оркестратор всё это запускает
