---
sidebar_position: 12
id: "ru/omnitron/best-practices"
slug: "/ru/docs/omnitron/best-practices"
title: "Лучшие практики для продакшена"
description: "Паттерны, проверенные в реальных развёртываниях Omnitron с несколькими приложениями."
locale: "ru"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# Лучшие практики для продакшена {#production-best-practices}

Работающая экосистема Omnitron из нескольких приложений заметно отличается от простого примера «hello-world» с `defineSystem`. На этой странице собраны паттерны, которые появляются при совместном запуске нескольких приложений: общая аутентификация, упорядоченный запуск, пользовательская инфраструктура, правильный порядок корректного завершения работы, интеграция со шлюзом и полдюжины практических решений, отделяющих состояние «оно запускается» от «оно стабильно работает».

Во всех примерах используются обобщённые условные имена (`auth`, `ledger`, `media`, `realtime`, `analytics`). Замените их именами, подходящими для вашей предметной области.

## Разветвлённая архитектура из пяти приложений {#the-five-app-fan-out}

Распространённая продакшен-конфигурация: **одно приложение отвечает за идентификацию**; **N специализированных приложений делегируют ему аутентификацию** через общий JWT. Каждое специализированное приложение владеет собственным уровнем данных (базой данных, очередью, блокчейн-демоном, объектным хранилищем, веб-сокетами), но доверяет центральному сервису аутентификации.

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

Свойства такой архитектуры:

- **Один ключ подписи**, единый формат JWT — `auth` выпускает токены, все остальные проверяют их.
- **Отзыв сессии происходит мгновенно**, поскольку каждый бэкенд проверяет реестр сессий Redis при каждом вызове.
- **Каждое специализированное приложение масштабируется независимо** — больше CPU требуется только сервису `media` при всплеске загрузок.
- **Приложение аутентификации имеет `critical: true`**; для остальных это обычно не требуется.

Минимальный файл `omnitron.config.ts` для такой архитектуры:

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

## Общая аутентификация между приложениями {#shared-authentication-across-apps}

Используйте [пресет shared-session](../titan/modules/shared-session.md), вместо того чтобы реализовывать проверку токенов, сессий и ролей в каждом bootstrap-скрипте. Общий адаптер рабочего пространства связывает издателя (issuer) приложения, иерархию ролей и канонический центр управления сессиями (session authority). Этот центр владеет схемой учётных записей и считывает актуальные права доступа в едином согласованном снимке базы данных. Остальные бэкенды обращаются к нему через Netron с сервисной учётной записью, ограниченной правом `sessions.resolve`.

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

Настройте таймауты (deadlines) и очистку ресурсов жизненного цикла для клиента центра сессий. Развёртывайте его эндпоинт раньше потребителей и обеспечьте избыточность владельцев для высокой доступности. При сбое обращения к центру защищённый трафик отклоняется с кодом 503; кэшированные права не должны превращать сбой в обход проверки разрешений. Кэши подписей остаются независимыми от проверок активных сессий.

### Привязка токена (`cnf.fp`) {#token-binding-cnffp}

При использовании `cnfHmacSecret` токен доступа может быть привязан к идентификатору активного refresh-токена. Канонический адаптер возвращает этот идентификатор из того же снимка, что и сессию. Когда он исчезает или изменяется, предыдущее подтверждение отклоняется. Режим совместимости с реестром (registry compatibility mode) не может обеспечить эту гарантию для устаревших записей без идентификатора refresh-токена, и сам пресет никогда не перезаписывает записи в реестре.

## Упорядоченный запуск с помощью `dependsOn` {#ordered-startup-with-dependson}

Специализированные приложения, которым требуется, чтобы сервис аутентификации был прогрет до их старта:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Оркестратор ожидает, пока все зависимости из `dependsOn[]` приложения не сообщат о своей работоспособности, прежде чем запускать его. При завершении работы порядок автоматически инвертируется.

## Настройка `startupTimeout` для каждого приложения {#tuning-startuptimeout-per-app}

Для дочерних процессов в режиме bootstrap таймаут запуска по умолчанию составляет 60 с (`60_000` мс) (для классических приложений типа `script` по умолчанию — 30 с / `30_000` мс). Приложениям, инициализирующим тяжёлые ресурсы, требуется больше времени:

| Профиль приложения | Типичный `startupTimeout` |
| ------------------ | ------------------------- |
| Обычный HTTP-сервис | 60 000 (по умолчанию для bootstrap; 30 000 для классического режима) |
| Прогрев обработчика изображений + подключение к S3 | 90 000 |
| Проверка RPC-подключения блокчейн-кошелька + первичная загрузка | 120 000 |
| Прогрев аппаратного криптопровайдера | 300 000 |

Задаётся для каждого приложения в `IEcosystemAppEntry.startupTimeout`. Если приложение достигает таймаута, не сообщив о готовности, супервизор считает запуск неудачным и применяет политику перезапуска.

## Рабочие процессы внутри приложения {#worker-processes-within-an-app}

`defineSystem` позволяет запускать воркеры как отдельные процессы внутри одного и того же приложения:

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

Паттерн устроен так:
- процесс **http** предоставляет публичный API; никогда не блокирует цикл событий (event loop) задачами, нагружающими CPU.
- процесс **image-transform** предоставляет `ImageTransformWorker` через `@Service`; http использует его через `topology.access`.
- **thumbnail-generator** работает как фоновый воркер в режиме «запустил и забыл» — низкая критичность, без накладных расходов на проверки состояния.

Результат: ресурсоёмкие вычисления вынесены за пределы цикла событий запросов; перезапуски пула воркеров не затрагивают HTTP-интерфейс.

## Приоритет завершения работы {#shutdown-priority}

Когда демон завершает работу приложений (`stopAll()`), порядок остановки определяется исключительно обратным графом `dependsOn` (`resolveShutdownOrder`) — приложение, которое *зависит от* другого, останавливается **первым**. (Поле `IAppDefinition.shutdown.priority` принимается и получает значение по умолчанию в `defineSystem()`, но не считывается в `stopAll()`.) Объявляйте `dependsOn` в `omnitron.config.ts` для управления порядком завершения, а `shutdown.timeout` / `shutdown.drainConnections` задавайте в `defineSystem` для корректного завершения соединений каждого приложения:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Эвристика: приложение, которое *зависит от* другого, указывает его в `dependsOn`, чтобы запускаться **после** своей зависимости и останавливаться **до** неё.

## Пользовательская инфраструктура с вариантами `networkMode` {#custom-infrastructure-with-networkmode-variants}

Когда приложению нужен сервис, не охваченный пресетами (поисковый движок, блокчейн-демон, нестандартный брокер очередей), объявите его в файле приложения `config/default.json` в разделе `omnitron.infrastructure`:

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

Что это даёт:
- Стеки разработки и тестирования автоматически получают Docker-контейнер.
- Продакшен-стеки указывают на сервис на физическом сервере (bare-metal) через блок `bareMetal` и переопределение на уровне стека.
- При запуске приложение получает буквальные значения `SEARCH_URL=http://localhost:9200` и `SEARCH_API_KEY=<decrypted>`.
- `networkMode: 'cluster'` подменяет конфигурацию Docker, когда стек объявляет этот режим.

## Redis: один клиент, множество логических баз данных {#redis-one-client-many-logical-databases}

Избегайте запуска нескольких контейнеров Redis. Достаточно одного экземпляра с именованными клиентами для каждой задачи:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Настройте базы данных для каждого клиента в конфигурации приложения:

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

Клиент `sessions` намеренно используется совместно всеми бэкендами в разветвлённой архитектуре — каждое приложение читает данные из DB 0 для проверки сессий.

→ Рекомендуемое разделение БД также описано в разделе [карта модулей titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Настройка HTTP-транспорта для каждого приложения {#per-app-http-transport-tuning}

Настройка HTTP-транспорта для каждого процесса в зависимости от сценария использования:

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

Стандартное соотношение: headers-timeout > keep-alive-timeout > request-timeout; явное задание всех этих значений надёжнее, чем опора на значения по умолчанию в Node.

## Пользовательские HTTP-маршруты наряду с RPC {#custom-http-routes-alongside-rpc}

Размещайте не-RPC эндпоинты (раздача объектов, потоковая передача файлов, преобразование изображений, вебхуки) рядом с RPC-интерфейсом:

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

**Ловушка безопасности**: если ваш пользовательский маршрут обходит проверку, которую обеспечивает RPC-интерфейс, у вас возникают два уровня доступа. Маршрут выше должен вызывать ту же проверку `assertAccess('read')`, что и RPC-путь. Не пропускайте аутентификацию в пользовательских маршрутах только потому, что слой RPC «обычно сам всё обрабатывает».

## Горячая перезагрузка настроек времени выполнения {#hot-reloadable-runtime-settings}

Для настроек, которые должны изменяться без перезапуска (размер комиссии, фича-флаги, бизнес-правила), храните их в базе данных и загружайте при старте:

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

Отдельный административный RPC-метод вызывает `setAndReload(key, value)` для обновления во время работы; подписчики внутри процесса получают уведомления через `titan-events`.

Этот паттерн предназначен для **настроек бизнес-логики**, а не для строк подключения — им по-прежнему место в статической конфигурации.

## Заблаговременная загрузка тяжёлых сервисов {#eager-loading-heavy-services}

Инициализация некоторых сервисов (RPC-клиентов блокчейна, провайдеров шифрования, загрузчиков моделей машинного обучения) занимает несколько секунд. При ленивом разрешении первый запрос после запуска зависает в ожидании их готовности. Загружайте их заблаговременно в `afterCreate`:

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

Без этого супервизор сообщает, что приложение «готово», но первый запрос пользователя всё равно несёт издержки холодного старта на критическом пути.

## Обратный прокси с флагом режима обслуживания в Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Шлюз перед каждым приложением, который можно переключить в режим обслуживания без перезапуска:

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

`maintenance_check.lua` считывает флаг из Redis и отдаёт `maintenance.html`, если флаг установлен. Операторы переключают флаг одной командой Redis — без перезапуска демона, без изменения DNS и без перенастройки балансировщика нагрузки.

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

Настройте шлюз OpenResty как пресет в разделе `infrastructure.services`:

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

## Скрытый сервис Tor для консоли оператора {#tor-hidden-service-for-operator-console}

Для чувствительных интерфейсов оператора (веб-приложение, административный портал) публикуйте их через адрес `.onion` — без необходимости управлять DNS, SNI или публичной терминацией TLS:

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

Адреса `.onion` формируются на основе ключей в постоянном томе (persistent volume). Выведите их после инициализации командой `omnitron tor`.

Это удобство уровня управления для распределённых команд, но не замена полноценного RBAC. Используйте эшелонированную защиту.

## Распространение контекста RLS {#rls-context-propagation}

Каждое приложение в разветвлённой архитектуре использует одну и ту же обёртку аутентификации:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Обёртка преобразует `authContext` из Netron в область видимости RLS для kysera перед каждым вызовом; политики уровня строк (row-level policies) в базе данных получают корректные сессионные переменные `app.user_id` / `app.is_system` / `app.tenant_id`.

Эту обёртку использует даже само приложение аутентификации — его собственные запросы к `user_sessions` / `refresh_tokens` в равной степени используют преимущества RLS.

## Конфигурация приложения с переопределением через переменные окружения {#per-app-config-with-env-override}

Двухисточниковый паттерн подходит практически для любого приложения:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

В `config/default.json` хранятся значения по умолчанию, бизнес-правила и декларативные описания инфраструктуры. Переменные окружения переопределяют их и используются для секретов, переключателей для конкретных сред и любых значений, которые не должны попадать в файлы репозитория.

Префикс имеет значение: `MEDIA_` для `media`, `LEDGER_` для `ledger` и т. д. Это предотвращает коллизии переменных окружения между приложениями.

## Политики перезапуска — используйте `critical` осмотрительно {#restart-policies--be-sparing-with-critical}

`critical: true` означает «остановить весь демон, если это приложение упадёт больше чем `maxRestarts` раз». Оставьте этот флаг только для **одного** приложения, без которого остальные теряют смысл:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Если пометить критичным всё подряд, любая единичная ошибка выведет из строя весь демон — включая приложения, которые работали исправно.

## Воркеры: `critical: false` + настройка проверок состояния {#workers-critical-false--health-check-tuning}

Дочерние процессы-воркеры (`captcha-generator`, `notification-worker`, `deposit-worker`) предъявляют разные требования к проверкам состояния:

| Тип воркера | `critical` | `health.enabled` | Причина |
| ----------- | :--------: | :--------------: | ------- |
| Пакетный / «запустил и забыл» | `false` | `false` | Нет внешнего интерфейса для проверки; достаточно перезапуска супервизором |
| Постоянный потребитель (воркер очереди) | `false` | `true` (60 с) | Отслеживание тихих зависаний; перезапуск при сбое |
| Критичный конвейер (депозиты, расчёты) | `false` | `true` (30 с) | Более частые проверки; более быстрое восстановление |

Проверки состояния для каждого воркера выполняются внутри его собственного процесса — устанавливайте `health.enabled: false` для воркеров без надёжного сигнала работоспособности, чтобы снизить накладные расходы на проверки.

## Базовая конфигурация мониторинга и супервизии {#monitoring--supervision-baseline}

Один и тот же блок супервизии подходит примерно для 90% развёртываний:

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

Настраивайте параметры от этого ориентира:
- **`maxRestarts: 5 / 60s`** подходит для большинства случаев. Увеличьте значение для более нестабильных нагрузок и уменьшите при отладке часто падающего кода в разработке.
- **`backoff.max: 30_000`** ограничивает задержку перед перезапуском на уровне 30 с — дольше ждать обычно бессмысленно (первопричина не является кратковременной).
- **`healthCheck.interval: 15_000`** — каждые 15 с. Уменьшите интервал, если требуется более быстрое переключение при отказе; основная цена — накладные расходы на RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 МБ хранения логов на приложение. Скорректируйте с учётом бюджета дискового пространства.

## Режим разработки без сюрпризов {#dev-mode-without-surprises}

Для подробного логирования при локальной разработке задайте `stacks.dev.settings.logLevel`
в `omnitron.config.ts` (или `observability: { logging: { level: 'debug' } }`
внутри `defineSystem` приложения — блока `dev: { logLevel, sourceMaps }`
в `IAppDefinition` или `IEcosystemAppEntry` нет):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

на уровне приложения — эти настройки подхватываются командой `omnitron up` (по умолчанию она отслеживает изменения файлов
в dev-стеках; передайте `--no-watch`, чтобы отключить отслеживание). Кроме того, на уровне экосистемы для каждого приложения
можно указать `watch: { directory: './apps/X' }` для поддержки HMR.

Не отслеживайте `node_modules`, `dist` и любые каталоги с результатами тестов
— стандартные исключения наблюдателя файлов уже охватывают основные из них, однако
при необходимости расширьте `watch.ignore`.

## Как это выглядит в масштабе {#what-this-looks-like-at-scale}

Пять приложений + один шлюз + Postgres + Redis + S3-совместимое
хранилище + один собственный блокчейн-демон = примерно 12 управляемых
процессов на одном узле. Потребление памяти демона остаётся в пределах
~50 МБ; каждое приложение добавляет ~50–150 МБ в зависимости от того, что оно
загружает. Память оператора:

| Бюджет памяти | Что работает |
| ------------- | --------- |
| 1 ГБ | Демон + 3–4 лёгких приложения (dev-ВМ) |
| 4 ГБ | Демон + 5 приложений + Postgres + Redis (одноузловая dev-машина) |
| 8 ГБ | Всё перечисленное выше + S3-совместимое хранилище + блокчейн-демоны |
| 16 ГБ+ | Одноузловой тестовый стенд, близкий к продакшену |

CPU: в простое каждое приложение потребляет около нуля; пики соответствуют нагрузке. Основным
потребителем CPU при высоком трафике обычно становится шлюз (Lua + nginx).

## Когда такая схема разделения не подходит {#when-this-fan-out-shape-is-wrong}

- **Один арендатор, одна зона ответственности.** Не разделяйте систему ради самого
  разделения; одно приложение с несколькими процессами `IProcessEntry`
  зачастую оказывается чище.
- **Отсутствие общего домена идентификации.** Если домен аутентификации действительно
  различается между сервисами, разделите их полностью (отдельные демоны /
  базы данных / экземпляры Redis).
- **Требование строгой изоляции.** Если по требованиям комплаенса «данные арендатора A никогда
  не должны находиться рядом с данными арендатора B»,
  отдельные развёртывания для каждого арендатора могут оказаться предпочтительнее одного общего.
- **Требуется холодное развёртывание быстрее 100 мс.** Запуск нескольких приложений занимает больше времени.
  Здесь может выиграть единый бинарный файл.

## Смотрите также {#see-also}

- [Конфигурация](./configuration.md) — каждое из использованных выше полей
- [Инфраструктура](./infrastructure.md) — подробный разбор `OmnitronAppConfig` и `IServiceRequirement`
- [Кластер и флот](./cluster.md) — когда одного узла становится недостаточно
- [Наблюдаемость](./observability.md) — базовые принципы контроля процессов
- [Архитектура](./architecture.md) — как расположены все компоненты
