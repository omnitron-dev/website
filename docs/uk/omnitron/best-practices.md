---
sidebar_position: 12
id: "uk/omnitron/best-practices"
slug: "/uk/docs/omnitron/best-practices"
title: "Найкращі практики для продакшену"
description: "Патерни, перевірені в реальних розгортаннях Omnitron із кількома застосунками."
locale: "uk"
canonicalId: "omnitron/best-practices"
canonicalSha256: "fbcd22a06476c8e7"
---

# Найкращі практики для продакшену {#production-best-practices}

Робоча екосистема Omnitron із кількома застосунками суттєво відрізняється від «hello-world» на базі `defineSystem`. На цій сторінці зібрано патерни, що виникають, коли ви запускаєте кілька застосунків разом — спільна автентифікація, впорядкований запуск, власна інфраструктура, порядок коректного завершення роботи, інтеграція шлюзу та пів десятка практичних рішень, які визначають різницю між «воно запускається» і «воно стабільно працює».

У всіх прикладах використано узагальнені умовні назви (`auth`, `ledger`, `media`, `realtime`, `analytics`). Підставте ті назви, які відповідають вашій предметній області.

## П'ятикомпонентна схема розгалуження (fan-out) {#the-five-app-fan-out}

Поширена продакшен-конфігурація: **один застосунок відповідає за ідентифікацію**; **N спеціалізованих застосунків делегують йому автентифікацію** через спільний JWT. Кожен спеціалізований застосунок володіє власним рівнем даних (база даних, черга, блокчейн-демон, об'єктне сховище, вебсокети), але довіряє центральному `auth`.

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

Властивості цієї схеми:

- **Один ключ підпису**, один формат JWT — `auth` видає токени, усі інші перевіряють.
- **Миттєве відкликання сесії**, оскільки кожен бекенд під час кожного виклику перевіряє реєстр сесій у Redis.
- **Кожен спеціалізований застосунок масштабується незалежно** — наприклад, лише `media` потребує більше CPU під час сплеску завантажень файлів.
- **Застосунок `auth` має `critical: true`**; інші зазвичай — ні.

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

Використовуйте [пресет shared-session](../titan/modules/shared-session.md) замість реалізації перевірки токенів, сесій і ролей у кожному окремому bootstrap. Спільний адаптер робочої області підключає емітента застосунку, ієрархію ролей і канонічний центр сесій (authority). Центр володіє схемою облікових записів і зчитує поточні права доступу в межах єдиного узгодженого знімка бази даних. Інші бекенди звертаються до нього через Netron із сервісним обліковим записом, обмеженим правом `sessions.resolve`.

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

Налаштуйте дедлайни та очищення життєвого циклу для клієнта центру сесій. Розгортайте його кінцеву точку раніше за споживачів і забезпечте резервних власників (owners) для високої доступності. Невдалий запит до центру сесій відхиляє захищений трафік зі статусом 503; кешовані права доступу не повинні перетворювати збій на обхід перевірки дозволів. Кеші підписів залишаються незалежними від перевірок активних сесій.

### Прив'язка токена (`cnf.fp`) {#token-binding-cnffp}

За допомогою `cnfHmacSecret` токен доступу можна прив'язати до активного ідентифікатора refresh-токена. Канонічний адаптер повертає цей ідентифікатор із того самого знімка, що й сесію. Коли він зникає або змінюється, попереднє підтвердження відхиляється. Режим сумісності з реєстром не може гарантувати цього для застарілих записів без ідентифікатора refresh-токена, а сам пресет ніколи не перезаписує записи реєстру самостійно.

## Впорядкований запуск за допомогою `dependsOn` {#ordered-startup-with-dependson}

Спеціалізовані застосунки, яким потрібен прогрітий застосунок `auth` до початку роботи:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Оркестратор чекає, доки всі елементи в `dependsOn[]` застосунку повідомлять про справний стан, перш ніж запускати його. Під час завершення роботи порядок автоматично змінюється на зворотний.

## Налаштування `startupTimeout` для кожного застосунку {#tuning-startuptimeout-per-app}

Стандартний тайм-аут запуску в 30 с підходить для більшості застосунків. Застосункам, що ініціалізують важкі ресурси, потрібно більше:

| Профіль застосунку | Типове значення `startupTimeout` |
| ----------- | ----------------------- |
| Звичайний HTTP-сервіс | 30 000 (типово) |
| Прогрів обробника зображень + підключення до S3 | 90 000 |
| Перевірка RPC-підключення блокчейн-гаманця + початкове завантаження | 120 000 |
| Прогрів апаратного криптопровайдера | 300 000 |

Задається для кожного застосунку в `IEcosystemAppEntry.startupTimeout`. Якщо застосунок перевищує тайм-аут, не повідомивши про готовність, супервізор вважає запуск невдалим і застосовує політику перезапуску.

## Робочі процеси всередині застосунку {#worker-processes-within-an-app}

`defineSystem` дозволяє розгортати воркери як окремі процеси всередині одного застосунку:

```typescript
export default defineSystem({
  name: 'media',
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
- Процес **http** відкриває публічний API; ніколи не блокує цикл подій CPU-інтенсивною роботою.
- Процес **image-transform** надає `ImageTransformWorker` через `@Service`; `http` споживає його через `topology.access`.
- Процес **thumbnail-generator** працює як воркер формату fire-and-forget — низька критичність, без накладних витрат на перевірки працездатності.

Результат: CPU-інтенсивна робота виконується поза циклом подій запитів; перезапуски пулу воркерів не виводять із ладу HTTP-поверхню.

## Пріоритет завершення роботи {#shutdown-priority}

Коли демон зупиняє застосунки, менші значення `shutdown.priority` зупиняються першими, а більші — пізніше. Використовуйте це, щоб коректно завершувати роботу в порядку залежностей:

```typescript
// apps/auth/src/bootstrap.ts
shutdown: { priority: 0, timeout: 10_000, drainConnections: true },

// apps/ledger/src/bootstrap.ts — should outlive auth on shutdown so
// in-flight transactions can complete before sessions become invalid
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },

// apps/realtime/src/bootstrap.ts — must shut first to send
// disconnect frames to clients
shutdown: { priority: -10, timeout: 5_000, drainConnections: true },
```

Евристика: застосунок, який *залежить від* іншого, має зупинятися **першим**.

## Власна інфраструктура з варіантами `networkMode` {#custom-infrastructure-with-networkmode-variants}

Коли застосунку потрібен сервіс, не охоплений пресетами (пошуковий рушій, блокчейн-демон, власний брокер черг), оголосіть його у файлі `config/default.json` застосунку в секції `omnitron.infrastructure`:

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
- Dev- та test-стеки автоматично отримують Docker-контейнер.
- Продакшен-стеки вказують на bare-metal-сервіс через блок `bareMetal` + перевизначення на рівні стека.
- Застосунок під час запуску отримує буквальні `SEARCH_URL=http://localhost:9200` та `SEARCH_API_KEY=<decrypted>`.
- `networkMode: 'cluster'` підміняє конфігурацію Docker, коли стек оголошує цей режим.

## Redis: один клієнт, багато логічних баз даних {#redis-one-client-many-logical-databases}

Уникайте запуску кількох контейнерів Redis. Один екземпляр з іменованими клієнтами для кожної задачі:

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

`sessions` навмисно є спільним для всіх бекендів в архітектурі розгалуження — кожен застосунок читає з DB 0 для валідації сесій.

→ Рекомендований поділ баз даних також задокументовано в
[карті модулів titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Налаштування HTTP-транспорту для кожного застосунку {#per-app-http-transport-tuning}

Тонке налаштування HTTP-транспорту на рівні процесу відповідно до сценарію використання:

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

Поширений порядок: headers-timeout > keep-alive-timeout > request-timeout; явне встановлення всіх трьох значень надійніше, ніж покладання на типові налаштування Node.

## Власні HTTP-маршрути поруч з RPC {#custom-http-routes-alongside-rpc}

Розміщуйте не-RPC кінцеві точки (роздача об'єктів, потокове передавання файлів, трансформація зображень, вебхуки) поруч з RPC-інтерфейсом:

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

**Пастка безпеки**: якщо ваш власний маршрут обходить перевірку, яку примусово виконує RPC-інтерфейс, ви отримуєте два рівні доступу. Наведений вище маршрут має викликати той самий шлюз `assertAccess('read')`, яким користується RPC-шлях. Не пропускайте автентифікацію у власних маршрутах лише тому, що шар RPC «зазвичай це обробляє».

## Гаряче перезавантаження налаштувань середовища виконання {#hot-reloadable-runtime-settings}

Для параметрів, які мають змінюватися без перезапуску (ставка комісії, прапорці функцій, бізнес-правила), зберігайте їх у базі даних і завантажуйте під час запуску:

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

Окремий адміністративний RPC-метод викликає `setAndReload(key, value)` для оновлення під час роботи; підписники в межах процесу отримують сповіщення через `titan-events`.

Цей патерн призначений для **налаштувань бізнес-логіки**, а не рядків підключення — вони все ще належать до статичної конфігурації.

## Жадібне завантаження важких сервісів {#eager-loading-heavy-services}

Деякі сервіси (RPC-клієнти блокчейнів, провайдери шифрування, завантажувачі моделей машинного навчання) ініціалізуються кілька секунд. Ліниве розв'язання означає, що перший запит після запуску зависає в очікуванні на них. Завантажуйте їх заздалегідь (eager-load) у `afterCreate`:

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

Без цього супервізор повідомляє, що застосунок «готовий», але перший користувацький запит усе одно сплачує вартість холодного старту на критичному шляху.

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
    listen 8080;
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

`maintenance_check.lua` зчитує прапорець із Redis і віддає `maintenance.html`, якщо його встановлено. Оператори перемикають прапорець однією командою Redis — без перезапуску демона, без змін DNS і без переконфігурації балансувальника навантаження.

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

Для чутливих інтерфейсів оператора (вебзастосунку, адміністративного порталу) відкривайте до них доступ через адресу `.onion` — без DNS, без SNI та без потреби керувати публічною термінацією TLS:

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

Адреси `.onion` формуються з ключів у постійному томі (persistent volume). Виведіть їх після початкового налаштування командою `omnitron tor`.

Це зручність площини керування для розподілених команд, а не заміна належного RBAC. Глибоко ешелонований захист.

## Поширення контексту RLS {#rls-context-propagation}

Кожен застосунок у схемі розгалуження має ту саму обгортку автентифікації:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Обгортка відображає `authContext` із Netron в область RLS для kysera перед кожним викликом; політики на рівні рядків у базі даних бачать правильні змінні сесії `app.user_id` / `app.is_system` / `app.tenant_id`.

Навіть застосунок `auth` використовує цю обгортку — його власні запити до `user_sessions` / `refresh_tokens` так само виграють від RLS.

## Конфігурація кожного застосунку з перевизначенням через змінні оточення {#per-app-config-with-env-override}

Дводжерельний патерн працює майже для кожного застосунку:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

У `config/default.json`: типові значення, бізнес-правила, декларативні описи інфраструктури. Змінні оточення виконують перевизначення — вони використовуються для секретів, перемикачів на рівні середовища та будь-яких значень, які не повинні потрапляти до закомічених файлів.

Префікс має значення: `MEDIA_` для `media`, `LEDGER_` для `ledger` тощо. Це запобігає колізіям змінних оточення між застосунками.

## Політики перезапуску — використовуйте `critical` ощадливо {#restart-policies--be-sparing-with-critical}

`critical: true` означає «зупинити весь демон, якщо цей застосунок впаде більше разів, ніж `maxRestarts`». Залиште цей параметр для **одного** застосунку, без якого решта втрачає сенс:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Якщо позначити критичним усе підряд, будь-яка поодинока помилка покладе весь демон — включно із застосунками, які працювали справно.

## Воркери: `critical: false` + налаштування перевірок працездатності {#workers-critical-false--health-check-tuning}

Підпроцеси воркерів (`captcha-generator`, `notification-worker`, `deposit-worker`) мають різні потреби щодо перевірок працездатності:

| Тип воркера | `critical` | `health.enabled` | Причина |
| ----------- | :--------: | :--------------: | ------ |
| Пакетний / fire-and-forget | `false` | `false` | Немає зовнішньої поверхні для зондування; достатньо перезапуску супервізором |
| Постійний споживач (воркер черги) | `false` | `true` (60 с) | Виявлення тихих зависань; перезапуск у разі збою |
| Критичний конвеєр (депозити, розрахунки) | `false` | `true` (30 с) | Щільніші зонди; швидше відновлення |

Перевірки працездатності для воркера виконуються всередині самого процесу воркера — встановлюйте `health.enabled: false` для воркерів без надійного сигналу працездатності, щоб заощадити накладні витрати на зондування.

## Базова лінія моніторингу та супервізії {#monitoring--supervision-baseline}

Один і той самий блок супервізії підходить приблизно для 90% розгортань:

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

Відштовхуйтеся від цього для тонкого налаштування:
- **`maxRestarts: 5 / 60s`** підходить для більшості випадків. Підвищуйте для більш шумних навантажень, знижуйте під час розробки, схильної до падінь.
- **`backoff.max: 30_000`** обмежує затримку перезапуску 30 секундами — після цього довше очікування вже не допомагає (причина проблеми не є тимчасовою).
- **`healthCheck.interval: 15_000`** — кожні 15 с. Зменшуйте, якщо потрібне швидше перемикання у разі відмови; ціною є переважно накладні витрати на RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 МБ зберігання логів на застосунок. Скоригуйте відповідно до дискового бюджету.

## Режим розробки без несподіванок {#dev-mode-without-surprises}

Для зручності розробки:

```typescript
dev: {
  logLevel:   'debug',
  sourceMaps: true,
},
```

на рівні застосунку — підхоплюється командою `omnitron up` (яка типово відстежує файли в dev-стеках; передайте `--no-watch`, щоб вимкнути). Плюс `watch: { directory: './apps/X' }` для кожного застосунку на рівні екосистеми для HMR.

Не відстежуйте `node_modules`, `dist` або будь-які каталоги результатів тестів — типові виключення спостерігача за файлами охоплюють найпоширеніші з них, але за потреби розширте `watch.ignore`.

## Як це виглядає у масштабі {#what-this-looks-like-at-scale}

П'ять застосунків + один шлюз + Postgres + Redis + S3-сумісне
сховище + один власний блокчейн-демон = приблизно 12 керованих
процесів на одному вузлі. Споживання пам'яті демоном не перевищує
~50 МБ; кожен застосунок додає власні ~50–150 МБ залежно від того, що він
завантажує. Пам'ять оператора:

| Бюджет пам'яті | Що запускається |
| -------------- | --------------- |
| 1 ГБ | Демон + 3-4 легкі застосунки (dev VM) |
| 4 ГБ | Демон + 5 застосунків + Postgres + Redis (одновузловий dev-стенд) |
| 8 ГБ | Усе перелічене вище + S3-сумісне сховище + блокчейн-демони |
| 16 ГБ+ | Одновузловий тестовий стенд, наближений до продакшну |

CPU: у режимі простою кожен застосунок споживає майже нуль ресурсів; сплески відповідають навантаженню.
Найбільшим споживачем CPU зазвичай є шлюз (Lua + nginx) під
високим трафіком.

## Коли така архітектура розподілу не підходить {#when-this-fan-out-shape-is-wrong}

- **Один орендар, одна зона відповідальності.** Не розділяйте заради самого
  розділення; один застосунок із кількома процесами `IProcessEntry`
  часто є чистішим рішенням.
- **Немає спільного домену ідентичності.** Якщо домен автентифікації справді
  різниться між сервісами, розділіть їх повністю (окремі демони /
  бази даних / інстанси Redis).
- **Вимога суворої ізоляції.** Якщо вимогою відповідності стандартам є те, що «дані орендаря A
  ніколи не можуть знаходитися поруч із даними орендаря B»,
  розгортання для кожного орендаря окремо може бути кращим за одне спільне розгортання.
- **Вам потрібне холодне розгортання за < 100 мс.** Запуск кількох застосунків триває довше.
  Єдиний бінарний файл може виграти.

## Дивіться також {#see-also}

- [Конфігурація](./configuration.md) — кожне поле, використане вище
- [Інфраструктура](./infrastructure.md) — поглиблений розгляд `OmnitronAppConfig` та `IServiceRequirement`
- [Кластер + Флот](./cluster.md) — коли одного вузла стає замало
- [Спостережуваність](./observability.md) — базові засади супервізії
- [Архітектура](./architecture.md) — де розташований кожен компонент
