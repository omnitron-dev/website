---
sidebar_position: 13
id: "ru/omnitron/recipes"
slug: "/ru/docs/omnitron/recipes"
title: "Рецепты"
description: "Пошаговые решения для распространённых многопроцессных паттернов."
locale: "ru"
canonicalId: "omnitron/recipes"
canonicalSha256: "39e272ea559e8a45"
---

# Рецепты {#recipes}

Паттерны «скопируй и адаптируй» для операционных схем, которые регулярно встречаются в продакшене. В каждом рецепте показаны топология, структура `defineSystem`, которая её реализует, и подводные камни, о которых стоит знать.

Повсюду используются обобщённые имена примеров — замените их на те, что подходят для вашей предметной области.

## 1. Потоковый fan-in (сбор → агрегация → выдача) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Когда использовать:** данные поступают в реальном времени из множества внешних источников (биржевых WebSocket-потоков, IoT-датчиков, партнёрских API) и требуют агрегации перед сохранением и выдачей.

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

Четыре `IProcessEntry`, каждый со своей чёткой задачей:

- **`collector`** — один процесс держит все внешние WS-соединения и публикует сырые тики в поток Redis. Один экземпляр (вам не нужно, чтобы N подов открывали одно и то же биржевое WS-соединение).
- **`stream-aggregator`** — читает поток, вычисляет VWAP и сводки по символам, записывает в Postgres и кэш. Один экземпляр с группой потребителей позволяет позже масштабироваться горизонтально за счёт добавления новых экземпляров.
- **`ohlcv-aggregator`** — CPU-ёмкая генерация свечей (5m / 1h / 1d). Пул из N воркеров с балансировкой нагрузки P2C.
- **`http`** — публичный API на чтение + `@Cron`-триггеры, отправляющие задачи в пул ohlcv через `topology.access`.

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

Завершение работы происходит в порядке, обратном зависимостям: сначала `http` перестаёт принимать запросы, затем `ohlcv` завершает обработку текущих свечей, после чего агрегаторы дочитывают поток, и в конце `collector` закрывает WS-соединения.

### Почему потоки Redis (а не pub/sub)? {#why-redis-streams-not-pubsub}

- **Надёжность хранения** — XADD сохраняет данные; подписчики могут отключаться и возобновлять чтение с последнего подтверждённого ID.
- **Группы потребителей** — несколько подов-агрегаторов могут распределять работу с гарантией доставки at-least-once.
- **Повторное воспроизведение** — при отладке можно повторно запустить агрегатор с более раннего ID потока.

Pub/sub работает по принципу «отправил и забыл» — это подходит для инвалидации кэша, но не для сырых данных, которые нельзя терять.

### Подводные камни {#gotchas}

- **Один процесс collector.** Если вы масштабируете collector до `instances: 2`, оба процесса подключатся к одной и той же бирже — вы либо упрётесь в лимиты запросов, либо получите дублирующиеся тики.
- **Отставание по потоку.** Если агрегатор не успевает, XADD в конечном итоге завершится ошибкой или поток разрастётся без ограничений. Отслеживайте длину потока (`XLEN`) и задайте на стороне продюсера ограничение `MAXLEN ~`.
- **Конфликты ID в группе потребителей при последовательном перезапуске.** Используйте стабильные ID потребителей, чтобы ребалансировка проходила чисто. Omnitron передаёт `OMNITRON_APP_NAME` (а также `OMNITRON_PROJECT` / `OMNITRON_STACK` в режиме стека) в каждый управляемый процесс — формируйте ID потребителя на их основе, а не из случайного значения при каждом запуске. (Отдельной переменной `OMNITRON_INSTANCE_ID` для экземпляра нет; к экземплярам пула нельзя обратиться по отдельности через переменные окружения, и это ещё одна причина оставлять потребителей потока в одном экземпляре.)

## 2. CPU-ёмкий пул воркеров с балансировкой P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Когда использовать:** пути обработки запросов, требующие тяжёлых вычислений на CPU (преобразование изображений, транскодирование видео, генерация ZK-доказательств, ML-инференс, агрегация свечей).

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

Балансировщик нагрузки оркестратора использует алгоритм **power-of-two-choices**: выбирает 2 случайных воркера и отправляет задачу менее загруженному из них. Это дёшево в вычислении и даёт распределение, близкое к оптимальному — при неравномерной нагрузке оно работает лучше, чем round-robin.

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

- **Воркеры не должны хранить состояние между вызовами.** Диспетчеризация пула выбирает любой воркер — если запрос сохранит состояние в памяти воркера для следующего запроса, вы получите неконсистентность.
- **Тяжёлый старт каждого воркера.** N форков означают N копий любого внутрипроцессного модуля — Sharp, Tensorflow и т. п. расходуют RAM пропорционально их числу. Выбирайте оптимальное значение `instances`.
- **`topology.access` обязателен.** Без него `queryInterface` для сервиса воркера ничего не вернёт — процесс http молча переключится на выполнение работы в своём процессе, а вы будете гадать, почему пул простаивает.

## 3. Задачи по расписанию, отправляемые в пул {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Когда использовать:** периодические CPU-ёмкие задачи (ночная генерация свечей, сводные отчёты, предварительный прогрев кэша).

### Топология {#topology-2}

Планировщик работает в процессе http (или любом другом постоянно запущенном процессе); он отправляет работу в соседний пул через `topology`.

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

`@Cron` импортируется из `@omnitron-dev/titan-scheduler` (отдельный пакет от основных декораторов `@omnitron-dev/titan`). Показанная здесь форма из 6 полей включает начальное поле секунд; стандартная форма из 5 полей также поддерживается.

Паттерн: **постоянно запущенные процессы держат расписание; пулы выполняют работу.** Это сохраняет отзывчивость цикла событий http (он только отправляет задачи) и изолирует пул от трафика запросов.

### Подводный камень — `instances > 1` на хосте планировщика {#gotcha--instances--1-on-the-scheduler-host}

Если сам процесс http работает как пул (`instances: 4`), декоратор `@Cron` сработает 4 раза за тик. Вы можете либо:

- Запускать планировщик в выделенном процессе с одним экземпляром, либо
- Использовать `titan-scheduler.persistence` с распределённой блокировкой, чтобы за один тик срабатывал только один экземпляр.

## 4. Realtime-приложение на WebSocket вместе с HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Когда использовать:** любое приложение, которое обслуживает как запросно-ответный RPC, так и live-push-уведомления (чаты, уведомления, дашборды).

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

Один процесс обслуживает оба транспорта; клиенты могут использовать тот, который лучше подходит для их сценария сессии. Шлюз маршрутизирует `/api/realtime/` на `:3005`, а `/ws/` на `:3006`.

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

`proxy_read_timeout 7d` позволяет долгоживущим соединениям переживать простой шлюза.

### Подводные камни {#gotchas-2}

- **Аутентификация в WS** выполняется только при **запросе на обновление соединения (upgrade)**. Закрытие и повторное открытие WS после ротации токена — самый безопасный паттерн; не пытайтесь повторно аутентифицировать уже открытый сокет.
- **Закреплённые сессии (sticky session)** при масштабировании realtime на несколько подов. Используйте либо sticky LB, либо маршрутизацию по хешу user-id.
- **Не разделяйте порты `realtime` и `http` между подами.** WS-соединение должно попадать именно на тот под, который держит сокет пользователя.

## 5. Многоэтапный конвейер депозитов и расчётов {#5-multi-step-deposit--settlement-pipeline}

**Когда использовать:** рабочие процессы, охватывающие несколько процессов или внешних систем (обработка платежей, этапы цепочки поставок, многоэтапные ML-конвейеры).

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

Для воркера задано `critical: false` — его отсутствие не останавливает демон. Неудавшиеся депозиты отражаются в метриках и повторяются при следующем опросе.

### Зачем нужен отдельный процесс-воркер? {#why-a-separate-worker-process}

- **Изоляция сбоев.** Некорректная запись в мемпуле уронит воркер, а не HTTP-поверхность.
- **Независимая наблюдаемость.** Логи воркера можно фильтровать отдельно; метрики помечаются тегами для каждого воркера.
- **Свобода перезапуска.** Команда `omnitron restart deposit-worker` перезагружает воркер без остановки API.

## 6. Объектное хранилище с преобразованием изображений {#6-object-storage-with-image-transforms}

**Когда использовать:** любой сервис, отдающий загруженные пользователями медиафайлы и выполняющий преобразования по требованию (изменение размера, конвертация формата, нанесение водяных знаков).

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

- **Пользовательские маршруты могут обходить авторизацию RPC.** В примере выше явно вызывается `assertAccess('read')`. Не опускайте эту проверку — история знает немало маршрутов «публичного предпросмотра», через которые утекали приватные данные.
- **`maxRequestSize: '10gb'`** — одно из немногих мест, где значения по умолчанию в Node нереалистичны. Задавайте его явно.
- **Отдавайте ответ потоком.** Не буферизуйте преобразованные изображения в памяти; передавайте поток напрямую в `Response.body`.

## 7. Изоляция данных по тенантам через RLS {#7-per-tenant-data-isolation-via-rls}

**Когда использовать:** мультитенантный SaaS, где один экземпляр Postgres хранит данные множества тенантов, а приложение обеспечивает изоляцию.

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

Каждый бэкенд в вашей схеме fan-out использует **одну и ту же** обёртку вызова — поэтому политика применяется единообразно, независимо от того, пришёл ли запрос по http, websocket или в рамках межсервисного взаимодействия.

### Обход RLS для административных операций {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` намеренно бросается в глаза — он сразу виден в диффах при код-ревью. Ищите его во время аудита.

## 8. Режим обслуживания с горячей перезагрузкой {#8-hot-reloadable-maintenance-mode}

**Когда использовать:** плановые технические работы, экстренное реагирование или плавная деградация.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Для окон обслуживания, управляемых стеком, используйте встроенную команду обслуживания стека (или опубликуйте `[{ "path": "/", "deny": 503 }]` через [публичный ingress под управлением хоста](./infrastructure.md#host-owned-public-ingress), чтобы приостановить один тенант, не затрагивая остальные):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Без перезапуска демона, без перенастройки балансировщика — мгновенное переключение.

## 9. Консоль оператора с маршрутизацией через Onion {#9-onion-routed-operator-console}

**Когда использовать:** чувствительные операторские интерфейсы (веб-приложение админки, дашборды инцидентов), у которых не должно быть публичных DNS и TLS.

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

`omnitron tor` выводит `.onion`-адреса после начальной загрузки контейнера tor (обычно 30–90 с). Ключи хранятся в постоянном томе; при перезапуске адрес сохраняется.

Эшелонированная защита — не замена RBAC, но она полностью убирает операторский интерфейс из публичного сканирования.

## 10. Внутриприложенческая сервисная сетка процессов через topology {#10-cross-app-service-mesh-via-topology}

**Когда использовать:** разделение одного приложения на специализированные процессы (например, процесс HTTP-шлюза и масштабируемый пул воркеров), которые вызывают Netron-сервисы друг друга без ручной настройки URL и портов.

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

Под капотом Omnitron создаёт приватное пространство имён Netron и Unix-сокет (`rpc.sock`) для данного запуска приложения. Процесс `http` получает прокси с балансировкой нагрузки, внедряемый через DI по токену `createToken('topology:PriceFeed')`.

:::note{title="Граница приложения"}
`topology.expose` и `topology.access` разрешаются только **в пределах одного запуска приложения** (`ApplicationTopology` изолирует шину каждого приложения — см. [изоляцию сервисов приложения](./topology.md#application-service-isolation)). Чтобы вызвать сервис, размещённый в *другом* приложении, подключайтесь явно по его настроенной конечной точке Netron HTTP/WebSocket (`netron.connect(...)`) или обменивайтесь данными через инфраструктуру.
:::

## 11. Отдельная база данных для каждого приложения на общей инфраструктуре {#11-per-app-database-with-shared-infrastructure}

**Когда использовать:** приложениям нужна изоляция данных без разрастания инфраструктуры.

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

Omnitron видит оба объявления `database: true`, разворачивает один контейнер Postgres, создаёт внутри него базу данных `ledger` и базу данных `media`, а затем передаёт в каждое приложение свой `DATABASE_URL` с нужным именем базы данных.

Каждое приложение читает свой `DATABASE_URL` из переменных окружения и понятия не имеет о существовании другого. Резервное копирование может затрагивать одну базу данных, не касаясь другой.

## 12. Горячая перезагрузка в разработке с общими зависимостями рабочего пространства {#12-dev-hot-reload-with-shared-workspace-deps}

**Когда использовать:** монорепозиторий, в котором приложения и общие библиотеки разрабатываются
вместе из исходного кода.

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

Компилятор начальной загрузки и сборщик приложения должны использовать одну и ту же
политику разрешения пакетов. Точки входа TypeScript в рабочем пространстве включаются в компилируемый
граф импорта, включая их относительные импорты и декораторы. Скомпилированные пакеты
и встроенные модули Node остаются внешними. После этого Esbuild отслеживает изменения в импортированных
исходниках рабочего пространства и пересобирает затронутое приложение; отдельный
наблюдатель для библиотек не требуется для пакетов, экспортирующих исходный код.

Общая библиотека сохраняет владение своими зависимостями. Если она импортирует скомпилированный
пакет, объявленный только в этой библиотеке, сборка для выполнения должна сохранять именно это
разрешение и версию. Приложениям не следует дублировать эти зависимости лишь
для того, чтобы загрузилась собранная точка входа для разработки. Сгенерированные локальные сборки перемещаются вместе с
установкой рабочего пространства; релизные архивы используют собственное независимо проверенное
замыкание зависимостей.

Приложения с начальной загрузкой используют этот граф импорта. Параметры `watch.directory`, `watch.include`
и `watch.ignore` настраивают наблюдатель файловой системы для приложений на базе команд;
добавление каталогов в эти параметры не расширяет граф импорта приложения
с начальной загрузкой. Пакет, экспортирующий только `dist`, является скомпилированной зависимостью: редактирование
его неимпортируемого каталога `src` не может автоматически пересобрать потребителя.

Перед тем как принять конфигурацию разработки, внесите изменение в общую библиотеку в изолированном
тестовом стенде и проверьте как свежее чтение определения, так и пересборку приложения. Успешная
релизная сборка сама по себе не проверяет этот путь по исходникам. После обновления бэкенда более старый
резидентный владелец всё ещё может использовать несовместимый компилятор определений.
Проверьте `omnitron backend status` и квалифицируйте исходный путь этого владельца;
заменяйте его только через проверенный переход, который сохраняет остальные рабочие нагрузки.

## 13. Развёртывание с двумя базами данных на стек {#13-two-database-deploy-per-stack}

**Когда использовать:** запуск dev и staging на одном хосте без
коллизий.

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

Оба стека работают параллельно. Команда `omnitron stack start <project> dev`
запускает dev-стек; аналогично для staging. Они не разделяют общее состояние.

## 14. Приёмник вебхуков наряду с RPC {#14-webhook-receiver-alongside-rpc}

**Когда использовать:** интеграция со сторонними сервисами, которые отправляют
события (платёжные провайдеры, Git-платформы, SaaS-уведомления).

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

Паттерн: **подтверждайте быстро, обрабатывайте асинхронно.** Сторонние отправители
вебхуков агрессивно ограничивают время ожидания (часто 5 с); ответ `200 OK`
за миллисекунды избавит вас от попадания в их список повторных попыток.

## Смотрите также {#see-also}

- [Лучшие практики](./best-practices.md) — паттерны, встречающиеся
  во всех рецептах
- [Конфигурация](./configuration.md) — все параметры, используемые здесь
- [Инфраструктура](./infrastructure.md) — декларативное развёртывание инфраструктуры
- [Оркестратор](./orchestrator.md) — как оркестратор всё это запускает
