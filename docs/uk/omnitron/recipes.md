---
sidebar_position: 13
id: "uk/omnitron/recipes"
slug: "/uk/docs/omnitron/recipes"
title: "Рецепти"
description: "Покрокові рішення для типових багатопроцесних патернів."
locale: "uk"
canonicalId: "omnitron/recipes"
canonicalSha256: "859339e7ecc5329c"
---

# Рецепти {#recipes}

Патерни для типових виробничих конфігурацій, які можна скопіювати та адаптувати
під власні потреби. Кожен рецепт показує топологію, конфігурацію
`defineSystem`, що її матеріалізує, а також підводні камені,
про які варто знати.

У всіх прикладах використано узагальнені назви — замініть їх на ті, що відповідають
вашій предметній області.

## 1. Потокове зведення даних (отримання → агрегація → роздача) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Коли використовувати:** коли дані в реальному часі надходять із багатьох зовнішніх
джерел (WebSocket-потоки бірж, IoT-сенсори, партнерські API) і потребують
агрегації перед збереженням та роздачею.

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

Чотири записи `IProcessEntry`, кожен із яких виконує окрему задачу:

- **`collector`** — один процес утримує всі зовнішні WS-з'єднання
  та публікує сирі тики в потік Redis. Єдиний екземпляр
  (вам не потрібно, щоб N подів одночасно відкривали той самий WS-канал біржі).
- **`stream-aggregator`** — споживає потік, обчислює VWAP та
  зведення за символами, записує дані в Postgres і кеш. Один
  екземпляр із групою споживачів дає змогу пізніше масштабуватися
  горизонтально, просто додаючи нові екземпляри.
- **`ohlcv-aggregator`** — ресурсомістка для CPU генерація свічок
  (5m / 1h / 1d). Пул із N воркерів із балансуванням навантаження P2C.
- **`http`** — публічний API для читання та тригери `@Cron`, які відправляють
  задачі до пулу ohlcv через `topology.access`.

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

Застосунки зупиняються у зворотному до `dependsOn` порядку (`defineSystem().shutdown.priority`
наразі не використовується методом `stopAll()`), тоді як процеси всередині цього
застосунку коректно завершують активні з'єднання та пули перед виходом.

### Чому потоки Redis (а не pub/sub)? {#why-redis-streams-not-pubsub}

- **Надійність зберігання** — XADD зберігає повідомлення; підписники можуть
  відключитися й відновити читання з останнього підтвердженого id.
- **Групи споживачів** — кілька подів-агрегаторів можуть розподіляти навантаження
  з гарантією доставки щонайменше один раз (at-least-once).
- **Повторне відтворення** — налагоджуйте роботу, перезапускаючи агрегатор
  із ранішого ідентифікатора потоку.

Pub/sub працює за принципом «відправив і забув» — це підходить для інвалідації кешу,
але не для сирих даних, які не можна втрачати.

### Підводні камені {#gotchas}

- **Єдиний процес збирача.** Якщо масштабувати collector до `instances: 2`,
  обидва екземпляри підключаться до тієї самої біржі — ви або перевищите
  ліміти запитів, або отримаєте дублікати тиків.
- **Накопичення черги в потоці.** Якщо агрегатор не встигає обробляти дані, XADD
  зрештою завершиться помилкою або потік зростатиме нескінченно. Відстежуйте
  довжину потоку (`XLEN`) і встановлюйте обмеження обрізання `MAXLEN ~` на стороні продюсера.
- **Конфлікти ідентифікаторів у групі споживачів під час послідовного перезапуску.**
  Використовуйте стабільні ідентифікатори споживачів, щоб ребалансування проходило чисто.
  Omnitron передає `OMNITRON_APP_NAME` (а також `OMNITRON_PROJECT` / `OMNITRON_STACK`
  у режимі стека) у кожен керований процес — формуйте ідентифікатор споживача
  на їх основі, а не як випадкове значення під час кожного запуску. (Окремої змінної
  `OMNITRON_INSTANCE_ID` для екземпляра не існує; екземпляри пулу не мають
  індивідуальної адресації через змінні середовища, що є ще однією причиною
  залишати споживачів потоку в одному екземплярі.)

## 2. Пул CPU-воркерів із балансуванням P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Коли використовувати:** для шляхів обробки запитів, що потребують інтенсивних обчислень на CPU
(трансформація зображень, перекодування відео, генерація ZK-доказів,
ML-інференс, агрегація свічок).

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

Балансувальник навантаження оркестратора використовує алгоритм **power-of-two-choices**:
обирає 2 випадкових воркери та спрямовує задачу до менш навантаженого. Це дешево
з погляду обчислень, забезпечує майже оптимальний баланс і перевершує round-robin
за нерівномірного навантаження.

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

- **Воркери не повинні зберігати стан між викликами.** Диспетчеризація в пулі
  обирає будь-який воркер — якщо запит збереже стан у пам'яті воркера
  для наступного запиту, ви отримаєте неузгодженість даних.
- **Важкий старт кожного воркера.** N форків означають N копій будь-якого
  внутрішньопроцесного модуля — Sharp / Tensorflow тощо споживають оперативну пам'ять
  пропорційно. Обирайте значення `instances` відповідно до ресурсів.
- **`topology.access` є обов'язковим.** Без нього `queryInterface`
  для сервісу воркера нічого не поверне — http-процес мовчки перейде на виконання
  роботи у власному процесі, а ви дивуватиметеся, чому пул простоює.

## 3. Періодичні задачі планувальника, що передаються до пулу {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Коли використовувати:** для періодичних обчислювальних задач (нічна генерація свічок,
формування зведених звітів, попередній прогрів кешу).

### Топологія {#topology-2}

Планувальник працює в http-процесі (або в будь-якому іншому постійно активному
процесі) та відправляє задачі до сусіднього пулу через `topology`.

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

Декоратор `@Cron` імпортується з `@omnitron-dev/titan-scheduler` (окремого
пакета від базових декораторів `@omnitron-dev/titan`).
Наведений тут 6-польний формат містить початкове поле секунд;
стандартний 5-польний формат також працює.

Патерн: **постійно активні процеси тримають розклад, а пули виконують
роботу.** Це зберігає цикл подій http чутливим до запитів (він лише
розподіляє задачі) та ізолює пул від трафіку користувацьких запитів.

### Підводний камінь — `instances > 1` на хості планувальника {#gotcha--instances--1-on-the-scheduler-host}

Якщо http-процес сам працює як пул (`instances: 4`),
`@Cron` спрацьовуватиме 4 рази за один тік. Щоб уникнути цього:

- Запускайте планувальник в окремому одноекземплярному процесі, або
- Використовуйте `titan-scheduler.persistence` із розподіленим блокуванням, щоб
  за один тік спрацьовував лише один екземпляр.

## 4. WebSocket-застосунок реального часу поруч із HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Коли використовувати:** для будь-якого застосунку, що обслуговує як RPC за схемою запит/відповідь,
так і push-оновлення в реальному часі (чати, сповіщення, дашборди).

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

Один процес обслуговує обидва транспорти; клієнти можуть використовувати той, який
краще підходить для сценарію їхньої сесії. Шлюз маршрутизує `/api/realtime/`
на `:3005`, а `/ws/` на `:3006`.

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

`proxy_read_timeout 7d` дає змогу довготривалим з'єднанням не розриватися
під час простою на шлюзі.

### Підводні камені {#gotchas-2}

- **Автентифікація у WS** виконується лише під час **запиту на оновлення з'єднання (upgrade request)**.
  Закриття та повторне відкриття WS після ротації токена — найбезпечніший підхід;
  не намагайтеся повторно автентифікувати вже відкритий сокет.
- **Закріплені сесії (sticky session)** під час масштабування сервісу реального часу на кілька подів.
  Використовуйте або балансувальник із sticky-сесіями, або маршрутизацію за хешем user-id.
- **Не змішуйте порти `realtime` та `http` між подами.** WS-з'єднання
  має потрапляти саме на той под, який утримує сокет користувача.

## 5. Багатоетапний конвеєр депозитів і розрахунків {#5-multi-step-deposit--settlement-pipeline}

**Коли використовувати:** для робочих процесів, що охоплюють кілька процесів або
зовнішніх систем (обробка платежів, етапи ланцюга постачання,
багатоетапні ML-конвеєри).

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
shutdown: { timeout: 10_000, drainConnections: true },
```

Воркер має `critical: false` — його відсутність не зупиняє
демон. Невдалі депозити фіксуються в метриках і повторюються під час
наступного опитування.

### Навіщо окремий процес воркера? {#why-a-separate-worker-process}

- **Ізоляція збоїв.** Некоректний запис із мемпулу завершить роботу воркера,
  а не http-інтерфейсу; автоматичний перезапуск після збою відновить `deposit-worker`
  окремо, не перезапускаючи `http`.
- **Незалежна спостережуваність.** Логи воркера можна фільтрувати
  окремо, а метрики позначаються тегами для кожного воркера.
- **Послідовне перезавантаження застосунку.** `omnitron reload ledger` по черзі перезапускає кожен
  дочірній процес через `ProcessSupervisor` (зверніть увагу, що
  `omnitron restart <app>` стосується зареєстрованого застосунку верхнього рівня,
  як-от `ledger`, а не імені окремого підпроцесу).

## 6. Об'єктне сховище з трансформацією зображень {#6-object-storage-with-image-transforms}

**Коли використовувати:** для будь-якого сервісу, що віддає завантажені користувачами медіафайли
та виконує перетворення на вимогу (зміна розміру, конвертація формату,
накладання водяних знаків).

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

- **Користувацькі маршрути можуть обходити RPC-автентифікацію.** У наведеному прикладі
  явно викликається `assertAccess('read')`. Не пропускайте цей виклик —
  в історії чимало маршрутів «публічного перегляду», через які ставалися
  витоки приватних даних.
- **`maxRequestSize: '10gb'`** — це один із небагатьох параметрів, де
  стандартні значення Node не відповідають реальним потребам. Задавайте його явно.
- **Потокова передача відповіді.** Не буферизуйте оброблені зображення в
  пам'яті; передавайте потік безпосередньо в `Response.body`.

## 7. Ізоляція даних орендарів через RLS {#7-per-tenant-data-isolation-via-rls}

**Коли використовувати:** для мультитенантних SaaS-систем, де один екземпляр Postgres
зберігає дані багатьох орендарів, а застосунок забезпечує їх
ізоляцію.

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

Кожен бекенд у вашій розподіленій схемі використовує **ту саму** обгортку
виклику — тому політика застосовується однаково, незалежно від того,
чи надходить виклик через http, websocket або міжсервісну взаємодію.

### Обхід RLS для адміністративних операцій {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` навмисно зроблено помітним — він одразу впадає в око
під час перегляду змін у коді. Шукайте його під час аудиту.

## 8. Режим обслуговування з гарячим перезавантаженням {#8-hot-reloadable-maintenance-mode}

**Коли використовувати:** для планових технічних робіт, аварійного реагування або
контрольованої деградації сервісу.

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
[публічний вхід, керований хостом](./infrastructure.md#host-owned-public-ingress), щоб
обмежити доступ до одного орендаря, не зачіпаючи інших):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Без перезапуску демона, без переналаштування балансувальника навантаження — миттєве перемикання.

## 9. Консоль оператора з onion-маршрутизацією {#9-onion-routed-operator-console}

**Коли використовувати:** для чутливих операторських інтерфейсів (адміністративні вебзастосунки,
дашборди інцидентів), які не повинні мати публічного DNS або TLS.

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

`omnitron tor` виводить `.onion`-адреси після початкового запуску контейнера
tor (зазвичай 30–90 с). Ключі зберігаються у постійному томі,
тож та сама адреса зберігається після перезапуску.

Ешелонований захист — це не заміна RBAC, але він повністю прибирає
операторський інтерфейс із поля зору публічного сканування.

## 10. Внутрішньозастосункова мережа процесів через topology {#10-cross-app-service-mesh-via-topology}

**Коли використовувати:** коли один застосунок розділяється на спеціалізовані процеси (наприклад,
процес HTTP-шлюзу та масштабований пул воркерів), які викликають
Netron-сервіси один одного без ручного налаштування URL-адрес чи портів.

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

Під капотом Omnitron створює приватний простір імен Netron і Unix-сокет
(`rpc.sock`) для цього запуску застосунку. Процес `http` отримує
проксі з балансуванням навантаження, впроваджений через DI за токеном `createToken('topology:PriceFeed')`.

:::note{title="Межі застосунку"}
`topology.expose` та `topology.access` працюють лише **в межах одного
запуску застосунку** (`ApplicationTopology` ізолює шину кожного застосунку —
див. [ізоляцію сервісів застосунку](./topology.md#application-service-isolation)).
Щоб викликати сервіс, розміщений в *іншому* застосунку, підключайтеся явно через
його налаштовану кінцеву точку Netron HTTP/WebSocket (`netron.connect(...)`) або
обмінюйтеся даними через інфраструктуру.
:::

## 11. Окрема база даних для кожного застосунку зі спільною інфраструктурою {#11-per-app-database-with-shared-infrastructure}

**Коли використовувати:** для застосунків, яким потрібна ізоляція даних без розростання
інфраструктури.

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

Omnitron бачить обидва оголошення `database: true`, розгортає
один контейнер Postgres, створює всередині нього бази даних `ledger` і `media`
та передає кожному застосунку його власний `DATABASE_URL` із
потрібною назвою бази даних.

Кожен застосунок зчитує свій `DATABASE_URL` зі змінних середовища і нічого не знає про
існування іншого. Резервне копіювання можна виконувати для однієї бази даних, не зачіпаючи іншу.

## 12. Гаряче перезавантаження для розробки зі спільними залежностями робочого простору {#12-dev-hot-reload-with-shared-workspace-deps}

**Коли використовувати:** монорепозиторій, у якому застосунки та спільні бібліотеки розробляються разом із вихідного коду.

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

Компілятор початкового завантаження (bootstrap) і бандлер застосунку мають використовувати однакову політику розв'язання пакетів. Точки входу робочого простору TypeScript входять до скомпільованого графа імпортів, включно з їхніми відносними імпортами та декораторами. Скомпільовані пакети й вбудовані модулі Node залишаються зовнішніми. Після цього Esbuild відстежує зміни в імпортованому вихідному коді робочого простору та перебудовує відповідний застосунок; для пакетів, що експортують вихідний код, другий спостерігач бібліотеки не потрібен.

Спільна бібліотека зберігає володіння своїми залежностями. Якщо вона імпортує скомпільований пакет, оголошений лише в цій бібліотеці, збірка часу виконання повинна зберігати саме це розв'язання й версію. Застосунки не мають дублювати ці залежності лише для того, щоб завантажувалася зібрана точка входу для розробки. Згенеровані локальні збірки переміщуються разом зі встановленням робочого простору; релізні архіви використовують своє незалежно перевірене замикання залежностей.

Застосунки з початковим завантаженням (bootstrap) використовують цей граф імпортів. `watch.directory`, `watch.include` та `watch.ignore` налаштовують спостерігач файлової системи для застосунків на основі команд; додавання каталогів туди не розширює граф імпортів bootstrap-застосунку. Пакет, який експортує лише `dist`, є скомпільованою залежністю: редагування його неімпортованого `src` не може автоматично перебудувати споживача.

Перш ніж прийняти конфігурацію для розробки, змініть спільну бібліотеку в ізольованій фікстурі та перевірте як свіже зчитування визначення, так і перебудову застосунку. Лише успішна релізна збірка не перевіряє цей вихідний шлях. Старіший резидентний власник може й надалі використовувати несумісний компілятор визначень після оновлення бекенду. Перевірте `omnitron backend status` та кваліфікуйте вихідний шлях цього власника; замінюйте його лише через перевірений перехід, який зберігає інші робочі навантаження.

## 13. Розгортання з двома базами даних на стек {#13-two-database-deploy-per-stack}

**Коли використовувати:** запуск dev і staging на одному хості без колізій.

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

## 14. Отримувач вебхуків поруч з RPC {#14-webhook-receiver-alongside-rpc}

**Коли використовувати:** інтеграція зі сторонніми сервісами, які надсилають події (платіжні провайдери, git-платформи, SaaS-сповіщення).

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

Патерн: **підтверджуйте швидко, обробляйте асинхронно.** Сторонні відправники вебхуків мають жорсткі таймаути (часто 5 с); відповідь `200 OK` за мілісекунди вбереже вас від потрапляння до їхнього списку повторних спроб.

## Дивіться також {#see-also}

- [Найкращі практики](./best-practices.md) — патерни, які трапляються в усіх рецептах
- [Конфігурація](./configuration.md) — кожен параметр, використаний тут
- [Інфраструктура](./infrastructure.md) — декларативне розгортання інфраструктури
- [Оркестратор](./orchestrator.md) — як оркестратор усе це запускає
