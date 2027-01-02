---
sidebar_position: 12
id: "uk/omnitron/best-practices"
slug: "/uk/docs/omnitron/best-practices"
title: "Найкращі практики для продакшену"
description: "Патерни, перевірені в реальних розгортаннях Omnitron з багатьма застосунками."
locale: "uk"
canonicalId: "omnitron/best-practices"
canonicalSha256: "e6aa213145d8a31e"
---

# Найкращі практики для продакшену {#production-best-practices}

Робоча екосистема Omnitron із багатьма застосунками суттєво відрізняється від демонстраційного `defineSystem` рівня «hello-world». На цій сторінці зібрано патерни, які з'являються, щойно ви запускаєте кілька застосунків разом: спільна автентифікація, упорядкований запуск, власна інфраструктура, порядок коректного завершення роботи, інтеграція зі шлюзом та пів десятка практичних рішень, від яких залежить різниця між «воно запускається» і «воно стабільно працює».

У всіх прикладах використовуються узагальнені умовні назви (`auth`, `ledger`, `media`, `realtime`, `analytics`). Замініть їх назвами, які відповідають вашій предметній області.

## Розгалуження на п'ять застосунків {#the-five-app-fan-out}

Поширена продакшен-схема: **один застосунок відповідає за ідентичність**; **N спеціалізованих застосунків делегують йому автентифікацію** через спільний JWT. Кожен спеціалізований застосунок володіє власним рівнем даних (база даних, черга, блокчейн-демон, об'єктне сховище, вебсокети), але довіряє центральному сервісу `auth`.

```mermaid
flowchart LR
  Client[Browser / mobile]
  Gateway[OpenResty<br/>gateway]
  Auth[App: auth<br/>identity, sessions, RBAC]
  Ledger[App: ledger<br/>payments + bookkeeping]
  Media[App: media<br/>object storage + transforms]
  Realtime[App: realtime<br/>websockets + presence]
  Analytics[App: analytics<br/>market data + aggregates]
  Redis[(Redis<br/>session registry)]
  PG[(Postgres<br/>per-app schemas)]

  Client --> Gateway
  Gateway --> Auth
  Gateway --> Ledger
  Gateway --> Media
  Gateway --> Realtime
  Gateway --> Analytics

  Auth -- writes sessions --> Redis
  Ledger -- reads sessions --> Redis
  Media -- reads sessions --> Redis
  Realtime -- reads sessions --> Redis
  Analytics -- reads sessions --> Redis

  Auth --> PG
  Ledger --> PG
  Media --> PG
  Realtime --> PG
  Analytics --> PG
```

Властивості такої схеми:

- **Один ключ підпису**, один формат JWT — `auth` видає токени, усі інші перевіряють.
- **Відкликання сесій миттєве**, оскільки кожен бекенд перевіряє реєстр сесій у Redis під час кожного виклику.
- **Кожен спеціалізований застосунок масштабується незалежно** — більше CPU під час сплесків завантаження медіафайлів потрібно лише для `media`.
- **Застосунок `auth` має `critical: true`**; для інших це зазвичай не потрібно.

Мінімальний `omnitron.config.ts` для такої схеми:

```typescript
export default defineEcosystem({
  project: 'platform',
  infrastructure: {
    services: {
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
    // postgres / redis / minio are auto-provisioned from app requirements
  },
  apps: [
    { name: 'auth',      bootstrap: './apps/auth/dist/bootstrap.js',      critical: true,
      watch: { directory: './apps/auth' } },
    { name: 'media',     bootstrap: './apps/media/dist/bootstrap.js',     dependsOn: ['auth'],
      startupTimeout: 90_000,  watch: { directory: './apps/media' } },
    { name: 'analytics', bootstrap: './apps/analytics/dist/bootstrap.js',
      watch: { directory: './apps/analytics' } },
    { name: 'ledger',    bootstrap: './apps/ledger/dist/bootstrap.js',    dependsOn: ['auth'],
      startupTimeout: 120_000, watch: { directory: './apps/ledger' } },
    { name: 'realtime',  bootstrap: './apps/realtime/dist/bootstrap.js',  dependsOn: ['auth'],
      watch: { directory: './apps/realtime' } },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
  monitoring: { healthCheck: { interval: 15_000, timeout: 5_000 },
                metrics: { interval: 5_000, retention: 3_600 } },
  logging:    { level: 'info', maxSize: '50mb', maxFiles: 10, compress: true },
});
```

## Спільна автентифікація між застосунками {#shared-authentication-across-apps}

Використовуйте [пресет `shared-session`](../titan/modules/shared-session.md), замість того щоб реалізовувати перевірку токенів, сесій і ролей у кожному модулі початкового запуску. Спільний адаптер робочого простору підключає видавця застосунку, ієрархію ролей і канонічний центр керування сесіями. Центр керування володіє схемою облікових записів і зчитує поточні права доступу в єдиному узгодженому знімку бази даних. Інші бекенди звертаються до нього через Netron із сервісними обліковими даними, обмеженими дозволом `sessions.resolve`.

```ts
import { createSharedSessionAuthManager }
  from '@omnitron-dev/titan-auth/preset/shared-session';
import { withAuthRLSContext, type AuthContext }
  from '@omnitron-dev/titan/netron/auth';

app.netron.configureAuth(createSharedSessionAuthManager({
  logger, jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookupCurrentSessionAndGrants,
  roleExpander: applicationRoles.expandRoleSet,
}));

// Pass to the application's invocationWrapper option.
const invocationWrapper = (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
  const auth = metadata.get('authContext') as AuthContext | undefined;
  // Anonymous calls receive an empty frame instead of inheriting outer authority.
  return withAuthRLSContext(auth ?? { userId: '', roles: [], permissions: [] }, fn);
};
```

Налаштуйте дедлайни та очищення життєвого циклу для клієнта центру керування. Розгортайте його кінцеву точку перед споживачами та забезпечте резервних власників для високої доступності. Невдалий запит до центру керування відхиляє захищений трафік зі статусом 503; кешовані права доступу не повинні перетворювати збій на обхід перевірки повноважень. Кеші підписів залишаються незалежними від перевірок активних сесій.

### Прив'язка токена (`cnf.fp`) {#token-binding-cnffp}

За допомогою `cnfHmacSecret` токен доступу можна прив'язати до активного ідентифікатора токена оновлення. Канонічний адаптер повертає цей ідентифікатор із того самого знімка, що й сесію. Коли він зникає або змінюється, попереднє підтвердження відхиляється. Режим сумісності з реєстром не може надати такої гарантії для застарілих записів без ідентифікатора токена оновлення, і сам пресет ніколи не перезаписує записи реєстру.

## Упорядкований запуск за допомогою `dependsOn` {#ordered-startup-with-dependson}

Спеціалізовані застосунки, яким перед запуском потрібен готовий застосунок `auth`:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Оркестратор чекає, доки всі залежності з `dependsOn[]` повідомлять про справний стан, перш ніж запустити застосунок. Під час завершення роботи порядок автоматично змінюється на зворотний.

## Налаштування `startupTimeout` для кожного застосунку {#tuning-startuptimeout-per-app}

Дочірні процеси в режимі початкового запуску за замовчуванням мають тайм-аут запуску 60 с (`60_000` мс) (класичні застосунки `script` за замовчуванням мають 30 с / `30_000` мс). Застосункам, які ініціалізують важкі ресурси, потрібно більше часу:

| Профіль застосунку | Типовий `startupTimeout` |
| ----------- | ----------------------- |
| Звичайний HTTP-сервіс | 60 000 (за замовчуванням у режимі запуску; 30 000 у класичному) |
| Прогрівання обробника зображень + підключення до S3 | 90 000 |
| Перевірка RPC-підключення блокчейн-гаманця + ініціалізація | 120 000 |
| Прогрівання апаратного криптопровайдера | 300 000 |

Задайте значення для кожного застосунку в `IEcosystemAppEntry.startupTimeout`. Якщо застосунок перевищить тайм-аут, не повідомивши про готовність, супервізор зараховує це як невдалий запуск і застосовує політику перезапуску.

## Воркер-процеси всередині застосунку {#worker-processes-within-an-app}

`defineSystem` дає змогу виносити воркери в окремі процеси всередині того самого застосунку:

```typescript
export default defineSystem({
  name: 'media',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      critical: true,
      transports: { http: { port: 3002 } },
      topology: { access: ['ImageTransformWorker'] },   // ← consumes sibling
    },
    {
      name: 'image-transform',
      module: './workers/image-transform.module.js',
      critical: false,            // worker pool — don't kill the app if it dies
      startupTimeout: 30_000,
      health: { enabled: true, interval: 30_000 },
      topology: { expose: true }, // ← exposes ImageTransformWorker @Service
    },
    {
      name: 'thumbnail-generator',
      module: './workers/thumbnail.module.js',
      critical: false,
      health: { enabled: false }, // burst worker — no need for health probe
    },
  ],
});
```

Патерн:
- Процес **http** надає публічний API; ніколи не блокує цикл подій операціями, навантаженими на CPU.
- Процес **image-transform** надає `ImageTransformWorker` через `@Service`; http споживає його через `topology.access`.
- Процес **thumbnail-generator** працює як фоновий воркер без очікування результату (fire-and-forget) — низька критичність, без накладних витрат на перевірки стану.

Результат: операції, навантажені на CPU, виконуються поза циклом подій обробки запитів; перезапуски пулу воркерів не зупиняють HTTP-інтерфейс.

## Пріоритет завершення роботи {#shutdown-priority}

Коли демон зупиняє застосунки (`stopAll()`), порядок завершення роботи визначається виключно зворотним графом `dependsOn` (`resolveShutdownOrder`) — застосунок, який *залежить від* іншого, зупиняється **першим**. (`IAppDefinition.shutdown.priority` приймається та отримує значення за замовчуванням у `defineSystem()`, але не зчитується функцією `stopAll()`.) Оголошуйте `dependsOn` в `omnitron.config.ts`, щоб керувати порядком дренування з'єднань, і залишайте `shutdown.timeout` / `shutdown.drainConnections` у `defineSystem` для коректного завершення роботи кожного окремого застосунку:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Евристика: застосунок, який *залежить від* іншого, вказує його в `dependsOn`, щоб запускатися **після** своєї залежності та зупинятися **до** неї.

## Власна інфраструктура з варіантами `networkMode` {#custom-infrastructure-with-networkmode-variants}

Коли застосунку потрібен сервіс, не охоплений пресетами (пошуковий рушій, блокчейн-демон, власний брокер черг), оголосіть його у файлі `config/default.json` застосунку в розділі `omnitron.infrastructure`:

```jsonc
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "infrastructure": {
      "search": {
        "description": "Search engine for full-text indexing",
        "type": "daemon",
        "version": ">=8.10.0",
        "networkMode": "single-node",
        "ports": { "http": 9200, "transport": 9300 },
        "env": {
          "SEARCH_URL":      "http://${host}:${port:http}",
          "SEARCH_API_KEY":  "${secret:search_api_key}"
        },
        "secrets": {
          "search_api_key": { "secret": "search_api_key" }
        },
        "healthCheck": {
          "type": "command",
          "target": "curl -sf http://localhost:9200/_cluster/health",
          "interval": "30s", "timeout": "10s", "retries": 5, "startPeriod": "60s"
        },
        "startupTimeout": 120000,
        "docker": {
          "image": "elasticsearch:8.11.0",
          "environment": { "discovery.type": "single-node" },
          "resources": { "memory": "1G" },
          "variants": {
            "cluster": {
              "environment": { "cluster.name": "platform-search" },
              "resources":   { "memory": "4G", "memoryReservation": "2G" }
            }
          }
        },
        "bareMetal": {
          "systemdUnit": "elasticsearch",
          "dataDir": "/var/lib/elasticsearch",
          "user": "elasticsearch",
          "validateCommand": "elasticsearch --version"
        }
      }
    }
  }
}
```

Що це дає:
- Стеки розробки та тестування отримують Docker-контейнер автоматично.
- Продакшен-стеки вказують на bare-metal сервіс через блок `bareMetal` + перевизначення на рівні стеку.
- Застосунок під час запуску отримує буквальні змінні `SEARCH_URL=http://localhost:9200` і `SEARCH_API_KEY=<decrypted>`.
- `networkMode: 'cluster'` підміняє конфігурацію Docker, коли стек оголошує цей режим.

## Redis: один клієнт, багато логічних баз даних {#redis-one-client-many-logical-databases}

Уникайте запуску кількох контейнерів Redis. Використовуйте один екземпляр з іменованими клієнтами для кожної зони відповідальності:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Налаштуйте бази даних для кожного клієнта в конфігурації застосунку:

```jsonc
{
  "redis": {
    "clients": {
      "sessions":  { "db": 0 },
      "cache":     { "db": 1 },
      "queue":     { "db": 2 },
      "ratelimit": { "db": 3 },
      "locks":     { "db": 4 }
    }
  }
}
```

Клієнт `sessions` навмисно є спільним для всіх бекендів в архітектурі розгалуження — кожен застосунок читає дані з DB 0 для перевірки сесій.

→ Рекомендований поділ баз даних також задокументовано в [карті модулів `titan-redis`](../titan/modules/module-map.mdx#where-redis-sits).

## Налаштування HTTP-транспорту для кожного застосунку {#per-app-http-transport-tuning}

Налаштування HTTP-транспорту для кожного процесу відповідно до сценарію використання:

```typescript
// Auth — short connections, fast turnaround
transports: { http: {
  port: 3001, host: '0.0.0.0', cors: true,
  requestTimeout: 30_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
}}

// Media — big uploads, long sessions
transports: { http: {
  port: 3002, host: '0.0.0.0', cors: true,
  requestTimeout: 300_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
  maxRequestSize: '10gb',
}}

// Realtime — HTTP for RPC + WebSocket for live
transports: {
  http:      { port: 3005, host: '0.0.0.0', cors: true,
               requestTimeout: 120_000, keepAliveTimeout: 65_000, headersTimeout: 70_000 },
  websocket: { port: 3006, host: '0.0.0.0', path: '/ws',
               keepAlive: { interval: 30_000, timeout: 10_000 } },
}
```

Зазвичай використовується порядок headers-timeout > keep-alive-timeout > request-timeout; явне задання всіх значень надійніше, ніж покладання на значення Node за замовчуванням.

## Власні HTTP-маршрути поруч із RPC {#custom-http-routes-alongside-rpc}

Розміщуйте не-RPC кінцеві точки (роздача об'єктів, потокове передавання файлів, перетворення зображень, вебхуки) поруч із RPC-інтерфейсом:

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: { http: { port: 3002, host: '0.0.0.0' } },
  customRoutes: [
    {
      method: 'GET',
      pattern: '/render/image/*',
      handler: async (req: Request): Promise<Response | null> => {
        const url = new URL(req.url);
        if (!url.pathname.startsWith('/render/image/')) return null;
        // Resolve bucket from path; verify auth; transform; serve.
        // Use the SAME services available via Netron (objectService, transformService)
        // so policy is identical across the RPC + REST surfaces.
        // ...
      },
    },
    {
      method: 'POST',
      pattern: '/webhooks/payment-provider',
      handler: async (req) => verifyAndRoute(req),
    },
  ],
}]
```

**Пастка безпеки**: якщо ваш власний маршрут обходить перевірку, яку примусово застосовує RPC-інтерфейс, ви отримуєте два рівні доступу. Наведений вище маршрут має викликати ту саму перевірку `assertAccess('read')`, яку використовує шлях RPC. Не пропускайте автентифікацію у власних маршрутах лише тому, що RPC-рівень «зазвичай її обробляє».

## Динамічно оновлювані налаштування часу виконання {#hot-reloadable-runtime-settings}

Для налаштувань, які мають змінюватися без перезапуску (ставка комісії, прапорці функцій, бізнес-правила), зберігайте їх у базі даних і завантажуйте під час старту:

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring above ...

    // Apply persisted runtime settings
    const settingsService = await app.container.resolveAsync(RUNTIME_SETTINGS_SERVICE_TOKEN);
    if (settingsService && typeof settingsService.loadAndApply === 'function') {
      await settingsService.loadAndApply();
    }
  },
}
```

Окремий адміністративний RPC-метод викликає `setAndReload(key, value)` для оновлення під час виконання; підписники в межах процесу отримують сповіщення через `titan-events`.

Цей патерн призначений для **налаштувань бізнес-логіки**, а не для рядків підключення — їм усе ще місце у статичній конфігурації.

## Попереднє завантаження важких сервісів {#eager-loading-heavy-services}

Деякі сервіси (блокчейн RPC-клієнти, провайдери шифрування, завантажувачі моделей машинного навчання) ініціалізуються кілька секунд. Ліниве розв'язання означає, що перший запит після запуску зависне в очікуванні на них. Завантажуйте їх заздалегідь у `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring ...

    // Eagerly resolve to fire @PostConstruct initializers
    try {
      logger.info('eagerly resolving wallet providers');
      await app.container.resolveAsync(WALLET_PROVIDER_A_TOKEN);
      await app.container.resolveAsync(WALLET_PROVIDER_B_TOKEN);
      logger.info('wallet providers warm');
    } catch (err) {
      logger.warn({ err }, 'could not eagerly resolve wallet providers');
    }
  },
}
```

Без цього супервізор повідомляє, що застосунок «готовий», але перший запит користувача все одно сплачує вартість холодного старту на критичному шляху.

## Зворотний проксі з прапорцем режиму обслуговування в Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Шлюз перед кожним застосунком, який можна перевести в режим обслуговування без перезапуску:

```nginx
# infra/nginx/nginx.conf
worker_processes auto;

env REDIS_HOST;
env REDIS_PORT;
env REDIS_PASSWORD;

http {
  lua_package_path "/etc/nginx/lua/?.lua;;";
  lua_shared_dict maintenance_cache 1m;

  upstream auth_backend     { server ${UPSTREAM_AUTH_HOST}:${UPSTREAM_AUTH_PORT}; }
  upstream media_backend    { server ${UPSTREAM_MEDIA_HOST}:${UPSTREAM_MEDIA_PORT}; }
  upstream ledger_backend   { server ${UPSTREAM_LEDGER_HOST}:${UPSTREAM_LEDGER_PORT}; }
  upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
  upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

  server {
    listen 80;
    access_by_lua_file /etc/nginx/lua/maintenance_check.lua;

    location /api/auth/     { proxy_pass http://auth_backend; }
    location /api/media/    { proxy_pass http://media_backend; }
    location /api/ledger/   { proxy_pass http://ledger_backend; }
    location /api/realtime/ { proxy_pass http://realtime_backend; }
    location /ws/           {
      proxy_pass http://realtime_ws;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
    }
  }
}
```

`maintenance_check.lua` зчитує прапорець із Redis і віддає `maintenance.html`, якщо його встановлено. Оператори перемикають прапорець однією командою Redis — без перезапуску демона, без змін DNS, без переналаштування балансувальника навантаження.

```lua
-- infra/nginx/lua/maintenance_check.lua
local cache = ngx.shared.maintenance_cache
local cached = cache:get("flag")
if cached == nil then
  local redis = require("resty.redis")
  local r = redis:new()
  r:set_timeout(50)
  if r:connect(os.getenv("REDIS_HOST"), os.getenv("REDIS_PORT")) == 1 then
    if os.getenv("REDIS_PASSWORD") then r:auth(os.getenv("REDIS_PASSWORD")) end
    local v = r:get("platform:maintenance")
    cached = (v == "1") and "1" or "0"
    cache:set("flag", cached, 1)   -- 1s TTL; minimal Redis chatter
  else
    cached = "0"   -- fail-open
  end
end
if cached == "1" then
  ngx.status = 503
  ngx.header.content_type = "text/html"
  ngx.say(io.open("/etc/nginx/maintenance.html"):read("*all"))
  ngx.exit(503)
end
```

Налаштуйте шлюз OpenResty як пресет у `infrastructure.services`:

```typescript
infrastructure: {
  services: {
    gateway: {
      preset: 'openresty',
      config: { configDir: './infra/nginx' },
      ports:  { http: 8080 },
    },
  },
}
```

## Прихований сервіс Tor для консолі оператора {#tor-hidden-service-for-operator-console}

Для чутливих інтерфейсів оператора (вебзастосунок, панель адміністрування) відкривайте доступ до них через `.onion`-адресу — без DNS, без SNI і без потреби керувати публічною термінацією TLS:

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
}
```

`.onion`-адреси виводяться з ключів у постійному томі. Виведіть їх після початкового налаштування командою `omnitron tor`.

Це зручність площини керування для розподілених команд, а не заміна належного RBAC. Застосовуйте ешелонований захист.

## Поширення контексту RLS {#rls-context-propagation}

Кожен застосунок у схемі розгалуження має одну й ту саму обгортку автентифікації:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Обгортка відображає `authContext` Netron в область RLS kysera перед кожним викликом; політики на рівні рядків у базі даних бачать правильні змінні сесії `app.user_id` / `app.is_system` / `app.tenant_id`.

Навіть застосунок `auth` використовує цю обгортку — його власні запити до `user_sessions` / `refresh_tokens` так само отримують переваги від RLS.

## Конфігурація на рівні застосунку з перевизначенням через змінні середовища {#per-app-config-with-env-override}

Патерн із двома джерелами підходить майже для кожного застосунку:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

У `config/default.json` зберігаються значення за замовчуванням, бізнес-правила та декларативні описи інфраструктури. Змінні середовища виконують перевизначення — вони використовуються для секретів, перемикачів на рівні середовища та будь-яких значень, які не повинні потрапляти у закомічені файли.

Префікс має значення: `MEDIA_` для `media`, `LEDGER_` для `ledger` тощо. Це запобігає колізіям змінних середовища між застосунками.

## Політики перезапуску — обережно використовуйте `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` означає: «якщо цей процес падає понад `maxRestarts` разів, позначте застосунок як `crashed`, ескалюйте його супервізор (завершуючи сусідні дочірні процеси за стратегіями `one_for_all` / `rest_for_one`) і згенеруйте подію `app:escalated`» — це **не** завершує роботу демона Omnitron чи непов'язаних застосунків. Прибережіть цей параметр для основного застосунку або процесу, відсутність якого робить увесь стек недієздатним:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Якщо ви позначите критичним усе підряд, будь-яке вичерпання циклу перезапусків ескалює весь застосунок (і зупинить сусідні дочірні процеси в тому самому супервізорі), навіть коли вийшов з ладу лише другорядний воркер.

## Воркери: `critical: false` + налаштування перевірки стану {#workers-critical-false--health-check-tuning}

Підпроцеси воркерів (`captcha-generator`, `notification-worker`, `deposit-worker`) мають різні потреби щодо перевірок стану:

| Тип воркера | `critical` | `health.enabled` | Причина |
| ----------- | :--------: | :--------------: | ------ |
| Імпульсний / без очікування результату (fire-and-forget) | `false` | `false` | Немає зовнішнього інтерфейсу для зондування; достатньо перезапуску супервізором |
| Постійний споживач (воркер черги) | `false` | `true` (60 с) | Виявляти тихі зависання; перезапускати у разі збою |
| Критичний конвеєр (депозити, розрахунки) | `false` | `true` (30 с) | Щільніші перевірки; швидше відновлення |

Перевірки стану для кожного воркера виконуються всередині процесу воркера — встановіть `health.enabled: false` для воркерів без надійного сигналу стану, щоб заощадити накладні витрати на перевірки.

## Базова конфігурація моніторингу та нагляду {#monitoring--supervision-baseline}

Один і той самий блок нагляду підходить приблизно для 90% розгортань:

```typescript
supervision: {
  strategy:    'one_for_one',
  maxRestarts: 5,
  window:      60_000,
  backoff:     { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
},
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000,  retention: 3_600 },
},
logging: {
  level:    'info',
  maxSize:  '50mb',
  maxFiles: 10,
  compress: true,
},
```

Відштовхуйтеся від цього під час точного налаштування:
- **`maxRestarts: 5 / 60s`** підходить для більшості випадків. Збільште для більш «шумних» навантажень, зменште під час розробки, схильної до частих збоїв.
- **`backoff.max: 30_000`** обмежує затримку перезапуску на рівні 30 с — далі довше очікування вже не допомагає (першопричина не є тимчасовою).
- **`healthCheck.interval: 15_000`** — кожні 15 с. Зменште, якщо потрібне швидше перемикання у разі збою; ціною цього є переважно накладні витрати на RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 МБ зберігання журналів на застосунок. Скоригуйте відповідно до дискового бюджету.

## Режим розробки без несподіванок {#dev-mode-without-surprises}

Для детального логування під час локальної розробки задайте `stacks.dev.settings.logLevel`
у `omnitron.config.ts` (або `observability: { logging: { level: 'debug' } }`
у `defineSystem` застосунку — в `IAppDefinition` та `IEcosystemAppEntry` немає
блока `dev: { logLevel, sourceMaps }`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

на рівні застосунку — це підхоплює команда `omnitron up` (яка типово відстежує зміни файлів
у dev-стеках; передайте `--no-watch`, щоб вимкнути). Додайте також
`watch: { directory: './apps/X' }` для кожного застосунку на рівні екосистеми
для HMR.

Не відстежуйте `node_modules`, `dist` або будь-які каталоги з результатами тестів
— типові виключення спостерігача за файлами охоплюють найпоширеніші з них, але за потреби
розширте `watch.ignore`.

## Як це виглядає на масштабі {#what-this-looks-like-at-scale}

П'ять застосунків + один шлюз + Postgres + Redis + S3-сумісне
сховище + один власний блокчейн-демон = приблизно 12 керованих
процесів на одному вузлі. Споживання пам'яті демоном залишається в межах
~50 МБ; кожен застосунок додає власні ~50–150 МБ залежно від того, що він
завантажує. Пам'ять для оператора:

| Бюджет пам'яті | Що працює |
| ------------- | --------- |
| 1 ГБ | Демон + 3–4 легких застосунки (dev-ВМ) |
| 4 ГБ | Демон + 5 застосунків + Postgres + Redis (одновузлова dev-машина) |
| 8 ГБ | Усе перелічене вище + S3-сумісне сховище + блокчейн-демони |
| 16 ГБ+ | Одновузловий тестовий стенд, наближений до продакшену |

ЦП: у режимі очікування кожен застосунок споживає майже нуль ресурсів; сплески відповідають
навантаженню. Найбільшим споживачем ЦП зазвичай є шлюз (Lua + nginx) під час
значного трафіку.

## Коли така розгалужена схема (fan-out) не підходить {#when-this-fan-out-shape-is-wrong}

- **Один тенант, одна зона відповідальності.** Не розділяйте сервіси заради самого
  розділення; один застосунок із кількома процесами `IProcessEntry`
  часто виявляється охайнішим рішенням.
- **Немає спільного домену ідентичності.** Якщо домен автентифікації справді
  відрізняється між сервісами, розділіть їх повністю (окремі демони /
  бази даних / інстанси Redis).
- **Вимога суворої ізоляції.** Якщо вимога комплаєнсу звучить як «дані тенанта A
  ніколи не можуть знаходитися поруч із даними тенанта B»,
  окремі розгортання для кожного тенанта можуть бути кращими за одне спільне розгортання.
- **Вам потрібне холодне розгортання < 100 мс.** Запуск кількох застосунків триває довше.
  У такому разі краще підійде єдиний бінарний файл.

## Дивіться також {#see-also}

- [Конфігурація](./configuration.md) — кожне поле, використане вище
- [Інфраструктура](./infrastructure.md) — детальний розбір `OmnitronAppConfig` та `IServiceRequirement`
- [Кластер і флот](./cluster.md) — коли одного вузла стає замало
- [Спостережуваність](./observability.md) — базова модель нагляду за процесами
- [Архітектура](./architecture.md) — де розташований кожен компонент
