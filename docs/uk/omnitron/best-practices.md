---
sidebar_position: 12
id: "uk/omnitron/best-practices"
slug: "/uk/docs/omnitron/best-practices"
title: "Найкращі практики для продакшену"
description: "Патерни, перевірені в реальних багатозастосункових розгортаннях Omnitron."
locale: "uk"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# Найкращі практики для продакшену {#production-best-practices}

Робоча багатозастосункова екосистема Omnitron суттєво відрізняється від «hello-world» конфігурації `defineSystem`. На цій сторінці зібрано патерни, які виникають, коли ви запускаєте кілька застосунків разом: спільна автентифікація, упорядкований запуск, користувацька інфраструктура, порядок коректного завершення роботи, інтеграція зі шлюзом та низка практичних рішень, які визначають різницю між «воно запускається» і «воно стабільно працює».

Усі приклади використовують узагальнені умовні назви (`auth`, `ledger`, `media`, `realtime`, `analytics`). Підставте назви, що відповідають вашій предметній області.

## Розгалужена архітектура з п'яти застосунків {#the-five-app-fan-out}

Поширена форма продакшн-архітектури: **один застосунок володіє ідентичністю**; **N спеціалізованих застосунків делегують йому автентифікацію** через спільний JWT. Кожен спеціалізований застосунок володіє власним рівнем даних (база даних, черга, блокчейн-демон, об'єктне сховище, WebSocket), але довіряє центральному сервісу `auth`.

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

Властивості такої архітектури:

- **Один ключ підпису**, один формат JWT — `auth` видає токени, а всі інші їх перевіряють.
- **Миттєве відкликання сесії**, оскільки кожен бекенд перевіряє реєстр сесій у Redis під час кожного виклику.
- **Кожен спеціалізований застосунок масштабується незалежно** — більше CPU потрібно лише для `media`, коли зростає трафік завантажень.
- **Застосунок `auth` має `critical: true`**; інші зазвичай — ні.

Мінімальний `omnitron.config.ts` для такої архітектури:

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

Використовуйте [пресет shared-session](../titan/modules/shared-session.md) замість реалізації перевірки токенів, сесій і ролей у кожному окремому завантажувачі. Спільний адаптер робочої області підключає емітента застосунку, ієрархію ролей і канонічний центр сесій (authority). Цей центр володіє схемою облікових записів і зчитує поточні права доступу в одному узгодженому знімку бази даних. Інші бекенди звертаються до нього через Netron за допомогою сервісного облікового запису, обмеженого дозволом `sessions.resolve`.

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

Налаштуйте дедлайни та очищення ресурсів життєвого циклу для клієнта центру сесій. Розгортайте його кінцеву точку раніше за споживачів і забезпечте резервні екземпляри для високої доступності. Невдалий запит до центру сесій відхиляє захищений трафік зі статусом 503; кешовані права доступу не повинні перетворювати збій на обхід перевірки дозволів. Кеші підписів залишаються незалежними від перевірок активних сесій.

### Прив'язка токенів (`cnf.fp`) {#token-binding-cnffp}

За наявності `cnfHmacSecret` токен доступу може прив'язуватися до ідентифікатора активного токена оновлення (refresh token). Канонічний адаптер повертає цей ідентифікатор із того самого знімка, що й сесію. Коли він зникає або змінюється, попереднє підтвердження відхиляється. Режим сумісності з реєстром не може надати такої гарантії для застарілих записів без ідентифікатора токена оновлення, і пресет ніколи не перезаписує записи реєстру самостійно.

## Упорядкований запуск за допомогою `dependsOn` {#ordered-startup-with-dependson}

Спеціалізовані застосунки, яким потрібен прогрітий застосунок `auth` перед запуском:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Оркестратор чекає, доки всі елементи `dependsOn[]` застосунку не повідомлять про свою справність (healthy), перш ніж запускати його. Завершення роботи автоматично відбувається у зворотному порядку.

## Налаштування `startupTimeout` для кожного застосунку {#tuning-startuptimeout-per-app}

Дочірні процеси в режимі `bootstrap` за замовчуванням мають тайм-аут запуску 60 с (`60_000` мс) (класичні застосунки `script` за замовчуванням мають 30 с / `30_000` мс). Застосункам, які ініціалізують важкі ресурси, потрібно більше часу:

| Профіль застосунку | Типовий `startupTimeout` |
| ----------- | ----------------------- |
| Простий HTTP-сервіс | 60 000 (за замовчуванням для `bootstrap`; 30 000 для класичного режиму) |
| Прогрів обробника зображень + підключення до S3 | 90 000 |
| Перевірка RPC-підключення до блокчейн-гаманця + ініціалізація | 120 000 |
| Прогрів апаратного криптопровайдера | 300 000 |

Налаштовується для кожного застосунку в `IEcosystemAppEntry.startupTimeout`. Якщо застосунок перевищує тайм-аут, не повідомивши про готовність, супервізор вважає це невдалим запуском і застосовує політику перезапуску.

## Воркер-процеси всередині застосунку {#worker-processes-within-an-app}

`defineSystem` дозволяє розгортати воркери як окремі процеси всередині того самого застосунку:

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
- процес **http** надає публічний API; ніколи не блокує цикл подій обчисленнями, прив'язаними до CPU.
- процес **image-transform** надає `ImageTransformWorker` через `@Service`; процес `http` споживає його через `topology.access`.
- **thumbnail-generator** працює як воркер за принципом fire-and-forget — низька критичність, без накладних витрат на перевірку стану.

Результат: робота, прив'язана до CPU, виконується поза циклом подій обробки запитів; перезапуски пулу воркерів не виводять з ладу HTTP-рівень.

## Пріоритет завершення роботи {#shutdown-priority}

Коли демон зупиняє застосунки (`stopAll()`), порядок завершення роботи визначається виключно зворотним графом `dependsOn` (`resolveShutdownOrder`) — застосунок, що *залежить від* іншого, зупиняється **першим**. (`IAppDefinition.shutdown.priority` приймається та встановлюється за замовчуванням у `defineSystem()`, але не зчитується функцією `stopAll()`.) Оголошуйте `dependsOn` в `omnitron.config.ts`, щоб керувати порядком дренування, і залишайте `shutdown.timeout` / `shutdown.drainConnections` у `defineSystem` для коректного дренування кожного застосунку:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Евристика: застосунок, який *залежить від* іншого, оголошує його в `dependsOn`, щоб запускатися **після** та зупинятися **до** своєї залежності.

## Користувацька інфраструктура з варіантами `networkMode` {#custom-infrastructure-with-networkmode-variants}

Коли застосунку потрібен сервіс, який не покривається пресетами (пошуковий рушій, блокчейн-демон, власний брокер черг), оголосіть його в `config/default.json` застосунку в розділі `omnitron.infrastructure`:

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
- Стеки розробки та тестування автоматично отримують Docker-контейнер.
- Продакшн-стеки вказують на bare-metal сервіс через блок `bareMetal` + перевизначення на рівні стеку.
- Застосунок під час запуску отримує буквальні змінні `SEARCH_URL=http://localhost:9200` та `SEARCH_API_KEY=<decrypted>`.
- `networkMode: 'cluster'` підміняє конфігурацію Docker, коли стек її оголошує.

## Redis: один клієнт, багато логічних баз даних {#redis-one-client-many-logical-databases}

Уникайте запуску кількох контейнерів Redis. Використовуйте один екземпляр з іменованими клієнтами для кожного завдання:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Налаштуйте окремі бази даних для кожного клієнта в конфігурації застосунку:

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

Клієнт `sessions` навмисно є спільним для всіх бекендів у розгалуженій архітектурі — кожен застосунок читає дані з DB 0 для перевірки сесій.

→ Рекомендований поділ на бази даних також задокументовано в [мапі модулів titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Налаштування HTTP-транспорту для окремих застосунків {#per-app-http-transport-tuning}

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

Поширений порядок: `headersTimeout` > `keepAliveTimeout` > `requestTimeout`; явне задання всіх трьох значень надійніше, ніж покладання на значення за замовчуванням у Node.

## Користувацькі HTTP-маршрути поруч з RPC {#custom-http-routes-alongside-rpc}

Розміщуйте не-RPC кінцеві точки (віддача об'єктів, потокова передача файлів, трансформація зображень, вебхуки) поруч з RPC-інтерфейсом:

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

**Пастка безпеки**: якщо ваш користувацький маршрут обходить перевірку, яку примусово застосовує RPC-рівень, ви отримуєте два рівні доступу. Наведений вище маршрут має викликати той самий бар'єр `assertAccess('read')`, який використовує RPC-шлях. Не пропускайте автентифікацію в користувацьких маршрутах лише тому, що RPC-рівень «зазвичай сам про це дбає».

## Налаштування середовища виконання з гарячим перезавантаженням {#hot-reloadable-runtime-settings}

Для параметрів, які мають змінюватися без перезапуску (ставка комісії, прапорці функцій, бізнес-правила), зберігайте їх у базі даних і завантажуйте під час старту:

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

Цей патерн призначений для **налаштувань бізнес-логіки**, а не для рядків підключення — останні й надалі належать до статичної конфігурації.

## Попереднє завантаження важких сервісів {#eager-loading-heavy-services}

Деякі сервіси (RPC-клієнти блокчейнів, провайдери шифрування, завантажувачі моделей машинного навчання) ініціалізуються кілька секунд. Ліниве розв'язання означає, що перший запит після запуску зависне в очікуванні на них. Завантажуйте їх заздалегідь у `afterCreate`:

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

Без цього супервізор звітує, що застосунок «готовий», але перший запит користувача все одно оплатить вартість холодного старту на критичному шляху.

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

`maintenance_check.lua` зчитує прапорець із Redis і віддає `maintenance.html`, якщо прапорець увімкнено. Оператори перемикають прапорець однією командою Redis — без перезапуску демона, без змін DNS і без переналаштування балансувальника навантаження.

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

Для чутливих операторських інтерфейсів (вебзастосунок, адмін-портал) відкривайте їх через `.onion`-адресу — без DNS, без SNI і без потреби керувати публічною термінацією TLS:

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

`.onion`-адреси формуються на основі ключів у постійному томі. Виведіть їх після ініціалізації командою `omnitron tor`.

Це зручність рівня керування для розподілених команд, а не заміна належного RBAC. Ешелонований захист.

## Поширення контексту RLS {#rls-context-propagation}

Кожен застосунок у розгалуженій архітектурі має однакову обгортку автентифікації:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Обгортка відображає `authContext` із Netron у область видимості kysera RLS перед кожним викликом; політики рівня рядків у базі даних бачать правильні змінні сесії `app.user_id` / `app.is_system` / `app.tenant_id`.

Навіть застосунок `auth` використовує цю обгортку — його власні запити до `user_sessions` / `refresh_tokens` так само виграють від RLS.

## Конфігурація окремого застосунку з перевизначенням через змінні середовища {#per-app-config-with-env-override}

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

У `config/default.json`: значення за замовчуванням, бізнес-правила, декларативні описи інфраструктури. Змінні середовища перевизначають їх — вони використовуються для секретів, перемикачів окремих середовищ і будь-яких значень, які не повинні потрапляти до зафіксованих у репозиторії файлів.

Префікс має значення: `MEDIA_` для `media`, `LEDGER_` для `ledger` тощо. Це запобігає колізіям змінних середовища між застосунками.

## Політики перезапуску — використовуйте `critical` ощадливо {#restart-policies--be-sparing-with-critical}

`critical: true` означає «зупинити весь демон, якщо цей процес падає понад `maxRestarts` разів». Залиште цей прапорець для **одного** застосунку, без якого решта втрачають сенс:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Якщо позначити критичним усе, будь-яка окрема помилка зупинить весь демон — включно із застосунками, які працювали справно.

## Воркери: `critical: false` + налаштування перевірок стану {#workers-critical-false--health-check-tuning}

Підпроцеси воркерів (`captcha-generator`, `notification-worker`, `deposit-worker`) мають різні вимоги до перевірок стану:

| Тип воркера | `critical` | `health.enabled` | Причина |
| ----------- | :--------: | :--------------: | ------ |
| Пакетний / fire-and-forget | `false` | `false` | Немає зовнішнього інтерфейсу для опитування; перезапуску супервізором достатньо |
| Постійний споживач (воркер черги) | `false` | `true` (60 с) | Виявлення тихих зависань; перезапуск у разі збою |
| Критичний конвеєр (депозити, розрахунки) | `false` | `true` (30 с) | Частіші перевірки; швидше відновлення |

Перевірки стану кожного воркера виконуються всередині процесу воркера — встановлюйте `health.enabled: false` для воркерів без надійного сигналу стану, щоб заощадити накладні витрати на перевірки.

## Базова конфігурація моніторингу та супервізії {#monitoring--supervision-baseline}

Той самий блок супервізії підходить приблизно для 90% розгортань:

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

Налаштовуйте від цієї бази:
- **`maxRestarts: 5 / 60s`** підходить для більшості випадків. Підвищуйте для більш шумних навантажень, знижуйте для схильної до збоїв розробки.
- **`backoff.max: 30_000`** обмежує затримку перезапуску на рівні 30 с — далі довше очікування перестає допомагати (першопричина не є тимчасовою).
- **`healthCheck.interval: 15_000`** — кожні 15 с. Зменшуйте, якщо потрібне швидше перемикання в разі збою; ціною є переважно накладні витрати на RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 МБ зберігання журналів на застосунок. Коригуйте відповідно до бюджету диска.

## Режим розробки без несподіванок {#dev-mode-without-surprises}

Щоб увімкнути докладне логування під час локальної розробки, задайте `stacks.dev.settings.logLevel`
у `omnitron.config.ts` (або `observability: { logging: { level: 'debug' } }`
усередині `defineSystem` застосунку — в `IAppDefinition` та `IEcosystemAppEntry` немає
блоку `dev: { logLevel, sourceMaps }`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

на рівні застосунку — ці параметри підхоплює `omnitron up` (який типово стежить за файлами
dev-стеків; передайте `--no-watch`, щоб вимкнути). А також
`watch: { directory: './apps/X' }` для кожного застосунку на рівні
екосистеми для HMR.

Не відстежуйте `node_modules`, `dist` або будь-яку директорію з результатами тестів
— типові виключення спостерігача за файлами покривають найпоширеніші з них, але
за потреби розширте `watch.ignore`.

## Як це виглядає в масштабі {#what-this-looks-like-at-scale}

П'ять застосунків + один шлюз + Postgres + Redis + S3-сумісне
сховище + один власний блокчейн-демон = приблизно 12 керованих
процесів на одному вузлі. Споживання пам'яті демоном залишається в межах
~50 МБ; кожен застосунок додає власні ~50–150 МБ залежно від того, що він
завантажує. Орієнтири щодо пам'яті:

| Бюджет пам'яті | Що працює |
| -------------- | --------- |
| 1 ГБ | Демон + 3–4 легкі застосунки (dev VM) |
| 4 ГБ | Демон + 5 застосунків + Postgres + Redis (одновузлова dev-машина) |
| 8 ГБ | Усе зазначене вище + S3-сумісне сховище + блокчейн-демони |
| 16 ГБ+ | Одновузловий тестовий стенд, наближений до продакшену |

CPU: у стані простою кожен застосунок споживає майже нуль ресурсів; піки відповідають навантаженню.
Найбільшим споживачем CPU за високого трафіку зазвичай є шлюз (Lua + nginx).

## Коли така схема розгалуження не підходить {#when-this-fan-out-shape-is-wrong}

- **Один тенант, одна зона відповідальності.** Не розділяйте проєкт лише заради самого
  розділення; один застосунок із кількома процесами `IProcessEntry` часто
  виявляється охайнішим рішенням.
- **Відсутній спільний домен ідентичності.** Якщо домен автентифікації між
  сервісами справді різний, розділіть усе повністю (окремі демони /
  бази даних / екземпляри Redis).
- **Вимога суворої ізоляції.** Якщо вимога відповідності стандартам звучить як
  «дані тенанта A ніколи не можуть зберігатися поруч із даними тенанта B»,
  окремі розгортання для кожного тенанта можуть бути кращими за одне спільне.
- **Вам потрібне холодне розгортання за < 100 мс.** Запуск кількох застосунків триває довше.
  У такому разі може виграти єдиний бінарний файл.

## Дивіться також {#see-also}

- [Конфігурація](./configuration.md) — кожне з полів, використаних вище
- [Інфраструктура](./infrastructure.md) — докладний огляд `OmnitronAppConfig` та `IServiceRequirement`
- [Кластер і флот](./cluster.md) — коли одного вузла стає замало
- [Спостережуваність](./observability.md) — базовий рівень нагляду за процесами
- [Архітектура](./architecture.md) — де розміщується кожен компонент
