---
sidebar_position: 13
id: "uk/omnitron/recipes"
slug: "/uk/docs/omnitron/recipes"
title: "Рецепти"
description: "Покрокові рішення для типових багатопроцесних патернів."
locale: "uk"
canonicalId: "omnitron/recipes"
canonicalSha256: "39e272ea559e8a45"
---

# Рецепти {#recipes}

Готові до копіювання й адаптації патерни для операційних конфігурацій, що
регулярно трапляються в продакшені. Кожен рецепт показує топологію, структуру
`defineSystem`, яка її матеріалізує, а також підводні камені, про які варто знати.

Усюди використано узагальнені назви для прикладів — замініть їх на ті, що
відповідають вашому домену.

## 1. Потокове зведення (збір → агрегація → видача) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Коли використовувати:** дані в реальному часі надходять із багатьох зовнішніх
джерел (WebSocket-з'єднання бірж, IoT-сенсори, партнерські API); потрібна
агрегація перед збереженням і видачею.

### Топологія {#topology}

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

Чотири записи `IProcessEntry`, кожен зі своїм чітким завданням:

- **`collector`** — один процес утримує всі зовнішні WS-з'єднання та публікує
  сирі тіки в потік Redis. Одиночний екземпляр (вам не потрібно, щоб N подів
  відкривали одне й те саме біржове WS-з'єднання).
- **`stream-aggregator`** — споживає потік, обчислює VWAP / зведення за
  символами, записує в Postgres + кеш. Одиночний екземпляр із групою споживачів
  дає змогу пізніше масштабуватися горизонтально, додаючи нові екземпляри.
- **`ohlcv-aggregator`** — CPU-інтенсивна генерація свічок (5m / 1h / 1d).
  Пул із N воркерів із балансуванням навантаження P2C.
- **`http`** — публічний API читання + тригери `@Cron`, які передають задачі
  в пул ohlcv через `topology.access`.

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

Завершує роботу у зворотному до залежностей порядку: спершу http припиняє
приймати запити, потім ohlcv завершує обробку поточних свічок, далі агрегатори
вичитують залишок потоку, і наостанок collector закриває WS-з'єднання.

### Чому потоки Redis (а не pub/sub)? {#why-redis-streams-not-pubsub}

- **Надійність зберігання** — XADD зберігає дані; підписники можуть
  відключитися й відновити читання з останнього підтвердженого id.
- **Групи споживачів** — кілька подів агрегатора можуть розподіляти роботу
  з гарантією доставки щонайменше один раз (at-least-once).
- **Повторне відтворення** — налагодження шляхом повторного запуску агрегатора
  з ранішого id потоку.

Pub/sub працює за принципом «відправив і забув» — це добре для інвалідації
кешу, але не підходить для сирих даних, які не можна втрачати.

### Підводні камені {#gotchas}

- **Одиночний процес collector.** Якщо масштабувати collector до `instances: 2`,
  обидва процеси підключаться до тієї самої біржі — ви або перевищите ліміти
  запитів, або отримаєте дублікати тіків.
- **Накопичення черги в потоці.** Якщо агрегатор відстає, XADD зрештою
  завершиться помилкою або потік зростатиме необмежено. Відстежуйте довжину
  потоку (`XLEN`) і задавайте обмеження обрізання `MAXLEN ~` на боці продюсера.
- **Конфлікти ID у групі споживачів під час rolling restart.** Використовуйте
  стабільні ID споживачів, щоб ребалансування відбувалося чисто. Omnitron додає
  `OMNITRON_APP_NAME` (а також `OMNITRON_PROJECT` / `OMNITRON_STACK` у режимі
  стека) у кожен керований процес — формуйте ID споживача на їхній основі, а не
  з випадкового значення під час кожного запуску. (Окремої змінної
  `OMNITRON_INSTANCE_ID` для кожного екземпляра немає; до екземплярів пулу не
  можна звернутися індивідуально через змінні середовища, що є ще однією
  причиною тримати споживачів потоку в одиночному екземплярі.)

## 2. Пул CPU-інтенсивних воркерів із балансуванням P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Коли використовувати:** шляхи обробки запитів, які потребують ресурсомістких
обчислень CPU (трансформація зображень, транскодування відео, генерація
ZK-доказів, ML-інференс, агрегація свічок).

### Топологія {#topology-1}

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

Балансувальник навантаження оркестратора використовує алгоритм
**power-of-two-choices**: обирає 2 випадкових воркери та спрямовує запит до
менш навантаженого з них. Це дешево в обчисленні й дає майже оптимальний
баланс — перевершує round-robin за нерівномірного навантаження.

### Виклик пулу {#calling-the-pool}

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

### Підводні камені {#gotchas-1}

- **Воркери не повинні зберігати стан між викликами.** Диспетчеризація пулу
  обирає будь-якого воркера — якщо запит збереже стан у пам'яті воркера для
  наступного запиту, ви отримаєте неузгодженість.
- **Важкий старт кожного воркера.** N форків означає N копій кожного
  внутрішньопроцесного модуля — Sharp / Tensorflow тощо споживають оперативну
  пам'ять пропорційно. Правильно добирайте `instances`.
- **`topology.access` є обов'язковим.** Без нього `queryInterface` для сервісу
  воркера нічого не поверне — процес http непомітно перейде на виконання роботи
  всередині власного процесу, а ви дивуватиметеся, чому пул простоює.

## 3. Робота за планувальником, що передається в пул {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Коли використовувати:** періодичні CPU-задачі (нічна генерація свічок,
зведення звітів, попереднє прогрівання кешу).

### Топологія {#topology-2}

Планувальник працює в процесі http (або будь-якому постійно запущеному
процесі); він передає задачі в сусідній пул через `topology`.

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

`@Cron` імпортується з `@omnitron-dev/titan-scheduler` (окремий пакет від
основних декораторів `@omnitron-dev/titan`). Наведена тут форма із 6 полів
містить початкове поле секунд; стандартна форма з 5 полів також працює.

Патерн: **постійно запущені процеси тримають розклад; пули виконують роботу.**
Це зберігає чуйність event loop процесу http (він лише передає задачі) й
ізолює пул від трафіку запитів.

### Підводний камінь — `instances > 1` на хості планувальника {#gotcha--instances--1-on-the-scheduler-host}

Якщо сам процес http працює як пул (`instances: 4`), `@Cron` спрацьовуватиме
4 рази за кожен тік. Або:

- Запускайте планувальник у виділеному процесі з одним екземпляром, або
- Використовуйте `titan-scheduler.persistence` із розподіленим блокуванням,
  щоб за кожен тік спрацьовував лише один екземпляр.

## 4. Застосунок реального часу WebSocket поруч із HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Коли використовувати:** будь-який застосунок, що обслуговує як RPC формату
запит/відповідь, так і push-оновлення в реальному часі (чат, сповіщення,
дашборди).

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

Один процес обслуговує обидва транспорти; клієнти можуть використовувати той, що
підходить для їхнього патерну сесії. Шлюз маршрутизує `/api/realtime/` на
`:3005`, а `/ws/` на `:3006`.

### Фрагмент конфігурації шлюзу {#gateway-snippet}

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

`proxy_read_timeout 7d` дає змогу довгоживучим з'єднанням переживати простої
шлюзу.

### Підводні камені {#gotchas-2}

- **Автентифікація у WS** виконується лише під час **запиту на оновлення
  з'єднання (upgrade)**. Закриття й повторне відкриття WS після ротації токена —
  найнадійніший патерн; не намагайтеся повторно автентифікувати активний сокет.
- **Закріплення сесій (sticky session)** під час масштабування realtime на
  кілька подів. Використовуйте або балансувальник зі sticky-сесіями, або
  маршрутизацію за хешем user-id.
- **Не діліть порти `realtime` та `http` між подами.** WS-з'єднання має
  потрапляти саме на той под, який утримує сокет користувача.

## 5. Багатоетапний конвеєр депозитів / розрахунків {#5-multi-step-deposit--settlement-pipeline}

**Коли використовувати:** робочі процеси, що охоплюють кілька процесів або
зовнішніх систем (обробка платежів, етапи ланцюга постачання, багатоступеневі
ML-конвеєри).

### Топологія {#topology-3}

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

Воркер має `critical: false` — його відсутність не зупиняє демон. Невдалі
депозити фіксуються в метриках і повторюються під час наступного опитування.

### Навіщо окремий процес воркера? {#why-a-separate-worker-process}

- **Ізоляція збоїв.** Проблемний запис у mempool завершить роботу воркера, а не
  поверхні http.
- **Незалежна спостережуваність.** Логи воркера фільтруються окремо; метрики
  тегуються за воркером.
- **Свобода перезапуску.** `omnitron restart deposit-worker` перезапускає
  воркера без зупинки API.

## 6. Об'єктне сховище з трансформацією зображень {#6-object-storage-with-image-transforms}

**Коли використовувати:** будь-який сервіс, що видає завантажені користувачами
медіафайли та застосовує трансформації на вимогу (зміна розміру, конвертація
форматів, водяні знаки).

### Топологія {#topology-4}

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

### Користувацький маршрут поруч із RPC {#custom-route-alongside-rpc}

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

### Підводні камені {#gotchas-3}

- **Користувацькі маршрути можуть обходити автентифікацію RPC.** Наведений вище
  приклад явно викликає `assertAccess('read')`. Не пропускайте це — історія
  сповнена маршрутів «публічного попереднього перегляду», через які витікали
  приватні дані.
- **`maxRequestSize: '10gb'`** — одне з небагатьох місць, де типові значення
  Node нереалістичні. Задавайте його явно.
- **Стримте відповідь.** Не буферизуйте трансформовані зображення в пам'яті;
  передавайте потік безпосередньо в `Response.body`.

## 7. Ізоляція даних за орендарями через RLS {#7-per-tenant-data-isolation-via-rls}

**Коли використовувати:** мультитенантний SaaS, де один екземпляр Postgres
зберігає дані багатьох орендарів, а застосунок забезпечує ізоляцію.

### Патерн {#pattern}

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

Кожен бекенд у вашій схемі розгалуження використовує **ту саму** обгортку
виклику — тому політика застосовується однаково незалежно від того, чи надходить
виклик через http, websocket або міжсервісну взаємодію.

### Обхід RLS для адміністративних операцій {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` спеціально зроблено помітним — він виділяється в diff-ах під
час code review. Шукайте його під час аудиту.

## 8. Режим обслуговування з гарячим перезавантаженням {#8-hot-reloadable-maintenance-mode}

**Коли використовувати:** плановий простій, реагування на інциденти або плавна
деградація сервісу.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Для вікон обслуговування, керованих стеком, використовуйте вбудовану команду
обслуговування стека (або опублікуйте `[{ "path": "/", "deny": 503 }]` через
[публічний ingress, що належить хосту](./infrastructure.md#host-owned-public-ingress),
щоб зупинити одного орендаря, не зачіпаючи інших):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Без перезапуску демона, без переналаштування LB — миттєве перемикання.

## 9. Консоль оператора з маршрутизацією через Onion {#9-onion-routed-operator-console}

**Коли використовувати:** чутливі операторські поверхні (адміністративний
вебзастосунок, дашборди інцидентів), які не повинні мати публічних DNS / TLS.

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

`omnitron tor` виводить адреси `.onion` після того, як контейнер tor
завантажиться (зазвичай 30–90 с). Ключі зберігаються в постійному томі; та сама
адреса зберігається після перезапуску.

Ешелонований захист — не заміна RBAC, але повністю прибирає операторську
поверхню з публічного сканування.

## 10. Внутрішньозастосункова сітка процесів через топологію {#10-cross-app-service-mesh-via-topology}

**Коли використовувати:** поділ одного застосунку на спеціалізовані процеси
(наприклад, процес HTTP-шлюзу та масштабований пул воркерів), які викликають
Netron-сервіси один одного без ручного налаштування URL або портів.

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

За лаштунками Omnitron створює приватний простір імен Netron і Unix-сокет
(`rpc.sock`) для цього запуску застосунку. Процес `http` отримує проксі з
балансуванням навантаження, впроваджений через DI під
`createToken('topology:PriceFeed')`.

:::note{title="Межа застосунку"}
`topology.expose` і `topology.access` розв'язуються лише **в межах одного
запуску застосунку** (`ApplicationTopology` ізолює шину кожного застосунку —
див. [ізоляцію сервісів застосунку](./topology.md#application-service-isolation)).
Щоб викликати сервіс, розміщений в *іншому* застосунку, підключайтеся явно через
його налаштовану кінцеву точку Netron HTTP/WebSocket (`netron.connect(...)`) або
обмінюйтеся даними через інфраструктуру.
:::

## 11. Окрема база даних для кожного застосунку зі спільною інфраструктурою {#11-per-app-database-with-shared-infrastructure}

**Коли використовувати:** застосунки, яким потрібна ізоляція даних без
розростання інфраструктури.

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

Omnitron бачить обидва оголошення `database: true`, розгортає один контейнер
Postgres, створює всередині нього базу даних `ledger` і базу даних `media` та
передає в кожен застосунок `DATABASE_URL` із потрібною назвою бази даних.

Кожен застосунок зчитує свій `DATABASE_URL` зі змінних середовища й нічого не
знає про існування іншого. Резервне копіювання може стосуватися однієї бази
даних, не зачіпаючи іншу.

## 12. Гаряче перезавантаження для розробки зі спільними залежностями робочого простору {#12-dev-hot-reload-with-shared-workspace-deps}

**Коли використовувати:** монорепозиторій, де застосунки та спільні бібліотеки розробляються разом із вихідного коду.

Використовуйте вихідні точки входу зі шляхами відносно конфігурації проєкту:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

У `omnitron.stacks.json`:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

Компілятор початкового завантаження (bootstrap) і збирач застосунків повинні використовувати однакову політику розв'язання пакетів. Точки входу робочого простору TypeScript належать до скомпільованого графу імпортів, включно з їхніми відносними імпортами та декораторами. Скомпільовані пакети й вбудовані модулі Node залишаються зовнішніми. Після цього Esbuild відстежує зміни в імпортованих вихідних файлах робочого простору та перебудовує відповідний застосунок; другий спостерігач для бібліотек, що експортують вихідний код, не потрібен.

Спільна бібліотека зберігає володіння своїми залежностями. Якщо вона імпортує скомпільований пакет, оголошений лише в цій бібліотеці, збірка часу виконання повинна зберігати саме це розв'язання та версію. Застосунки не повинні дублювати ці залежності лише для того, щоб завантажилася зібрана точка входу для розробки. Згенеровані локальні збірки переміщуються разом зі встановленням робочого простору; релізні архіви використовують своє незалежно перевірене замикання залежностей.

Застосунки з початковим завантаженням (bootstrap) використовують цей граф імпортів. Параметри `watch.directory`, `watch.include` та `watch.ignore` налаштовують спостерігач файлової системи для застосунків на основі команд; додавання каталогів туди не розширює граф імпортів застосунку з початковим завантаженням. Пакет, що експортує лише `dist`, є скомпільованою залежністю: редагування його неімпортованого каталогу `src` не може автоматично перебудувати споживача.

Перш ніж прийняти конфігурацію для розробки, змініть спільну бібліотеку в ізольованому тестовому середовищі та перевірте як свіже зчитування визначення, так і перебудову застосунку. Лише успішна релізна збірка не перевіряє цей шлях вихідного коду. Старіший резидентний власник усе ще може використовувати несумісний компілятор визначень після оновлення бекенду. Перевірте `omnitron backend status` та кваліфікуйте шлях вихідного коду цього власника; замінюйте його лише через перевірений перехід, який зберігає інші робочі навантаження.

## 13. Розгортання з двома базами даних на стек {#13-two-database-deploy-per-stack}

**Коли використовувати:** запуск середовищ dev і staging на одному хості без колізій.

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

Обидва стеки працюють паралельно. `omnitron stack start <project> dev` запускає стек dev; те саме стосується staging. Вони не мають спільного стану.

## 14. Приймач вебхуків поруч з RPC {#14-webhook-receiver-alongside-rpc}

**Коли використовувати:** інтеграція зі сторонніми сервісами, які надсилають події (платіжні провайдери, git-платформи, сповіщення SaaS).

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

Патерн: **швидко підтверджуйте, обробляйте асинхронно.** Сторонні відправники вебхуків мають жорсткі тайм-аути (часто 5 с); відповідь `200 OK` протягом мілісекунд дозволяє уникнути потрапляння до їхнього списку повторних спроб.

## Дивіться також {#see-also}

- [Найкращі практики](./best-practices.md) — патерни, що зустрічаються в усіх рецептах
- [Конфігурація](./configuration.md) — кожен параметр, використаний тут
- [Інфраструктура](./infrastructure.md) — декларативне розгортання ресурсів
- [Оркестратор](./orchestrator.md) — як оркестратор усе це запускає
