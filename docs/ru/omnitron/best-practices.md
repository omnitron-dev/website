---
sidebar_position: 12
id: "ru/omnitron/best-practices"
slug: "/ru/docs/omnitron/best-practices"
title: "Лучшие практики для продакшена"
description: "Паттерны, проверенные в реальных многоприложенных развёртываниях Omnitron."
locale: "ru"
canonicalId: "omnitron/best-practices"
canonicalSha256: "fbcd22a06476c8e7"
---

# Лучшие практики для продакшена {#production-best-practices}

Работающая экосистема Omnitron из нескольких приложений заметно отличается
от простого «hello-world» с `defineSystem`. На этой странице собраны
паттерны, которые появляются, когда вы запускаете несколько приложений
вместе — общая аутентификация, упорядоченный запуск, пользовательская
инфраструктура, порядок корректного завершения работы, интеграция шлюза и
ещё полдюжины практических решений, определяющих разницу между «оно
загружается» и «оно стабильно работает».

Во всех примерах используются обобщённые условные имена (`auth`, `ledger`,
`media`, `realtime`, `analytics`). Подставьте вместо них имена, которые
подходят для вашей предметной области.

## Схема разветвления с пятью приложениями {#the-five-app-fan-out}

Распространённая продакшен-конфигурация: **одно приложение отвечает за
идентификацию**; **N специализированных приложений делегируют
аутентификацию обратно ему** через общий JWT. Каждый специализированный
сервис владеет собственной плоскостью данных (базой данных, очередью,
блокчейн-демоном, объектным хранилищем, вебсокетами), но доверяет
центральному сервису аутентификации.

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

Свойства такой схемы:

- **Один ключ подписи**, один формат JWT — `auth` выпускает токены;
  остальные проверяют их.
- **Отзыв сессии происходит мгновенно**, поскольку каждый бэкенд при
  каждом вызове проверяет реестр сессий в Redis.
- **Каждое специализированное приложение масштабируется независимо** —
  при всплеске загрузок больше CPU требуется только для `media`.
- **Приложение `auth` имеет `critical: true`**; остальные обычно нет.

Минимальный `omnitron.config.ts` для этой схемы:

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

Используйте [пресет shared-session](../titan/modules/shared-session.md) вместо
реализации проверки токенов, сессий и ролей в каждом загрузчике. Общий
адаптер рабочего пространства связывает издателя приложения, иерархию ролей и
канонический центр авторизации сессий (authority). Центр авторизации владеет
схемой учётных записей и считывает текущие права доступа в едином
согласованном снимке базы данных. Остальные бэкенды обращаются к нему через
Netron с сервисными учётными данными, ограниченными операцией
`sessions.resolve`.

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

Настройте крайние сроки (deadlines) и очистку жизненного цикла для клиента
центра авторизации. Разверните его эндпоинт раньше потребителей и
обеспечьте резервных владельцев для высокой доступности. Неудачный запрос к
центру авторизации отклоняет защищённый трафик с кодом 503; кэшированные
права доступа не должны превращать сбой в обход проверки разрешений. Кэши
подписей остаются независимыми от проверок активных сессий.

### Привязка токена (`cnf.fp`) {#token-binding-cnffp}

С параметром `cnfHmacSecret` токен доступа может быть привязан к
идентификатору активного refresh-токена. Канонический адаптер возвращает
этот идентификатор из того же снимка, что и сессию. Когда он исчезает или
изменяется, предыдущее подтверждение отклоняется. Режим совместимости с
реестром не может обеспечить такую гарантию для устаревших записей без
идентификатора refresh-токена, а сам пресет никогда не перезаписывает
записи реестра.

## Упорядоченный запуск с помощью `dependsOn` {#ordered-startup-with-dependson}

Специализированные приложения, которым нужно, чтобы приложение `auth` уже
было прогрето перед их запуском:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Оркестратор ждёт, пока все элементы из `dependsOn[]` приложения сообщат о
готовности, прежде чем запускать его. При завершении работы порядок
автоматически меняется на обратный.

## Настройка `startupTimeout` для каждого приложения {#tuning-startuptimeout-per-app}

Таймаут запуска по умолчанию (30 с) подходит для большинства приложений.
Приложениям, инициализирующим тяжёлые ресурсы, требуется больше времени:

| Профиль приложения | Типичный `startupTimeout` |
| ------------------ | ------------------------- |
| Обычный HTTP-сервис | 30 000 (по умолчанию) |
| Прогрев обработчика изображений + подключение к S3 | 90 000 |
| Проверка RPC-подключения блокчейн-кошелька + первичная загрузка | 120 000 |
| Прогрев аппаратного криптопровайдера | 300 000 |

Задаётся для каждого приложения в `IEcosystemAppEntry.startupTimeout`. Если
приложение достигает таймаута, не сообщив о готовности, супервизор считает
запуск неудачным и применяет политику перезапуска.

## Рабочие процессы внутри приложения {#worker-processes-within-an-app}

`defineSystem` позволяет распределять воркеры по отдельным процессам внутри
одного и того же приложения:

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

Схема работы:
- процесс **http** предоставляет публичный API; он никогда не блокирует
  цикл событий (event loop) ресурсоёмкими для CPU вычислениями.
- процесс **image-transform** предоставляет `ImageTransformWorker` через
  `@Service`; `http` использует его через `topology.access`.
- **thumbnail-generator** работает как воркер по принципу
  fire-and-forget («запустил и забыл») — низкая критичность, без накладных
  расходов на проверки состояния.

Результат: ресурсоёмкая для CPU работа выполняется вне цикла событий
обработки запросов; перезапуски пула воркеров не выводят из строя HTTP-слой.

## Приоритет завершения работы {#shutdown-priority}

Когда демон завершает работу приложений, процессы с меньшими значениями
`shutdown.priority` останавливаются первыми; с большими значениями — позже.
Используйте это для корректного завершения запросов в порядке зависимостей:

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

Эвристика: приложение, которое *зависит от* другого, должно завершаться
**первым**.

## Пользовательская инфраструктура с вариантами `networkMode` {#custom-infrastructure-with-networkmode-variants}

Когда приложению требуется сервис, который не покрывается пресетами
(поисковый движок, блокчейн-демон, нестандартный брокер очередей), объявите
его в `config/default.json` приложения в разделе `omnitron.infrastructure`:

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
- Продакшен-стеки указывают на bare-metal сервис через блок `bareMetal` и
  переопределение на уровне конкретного стека.
- При запуске приложение получает буквальные переменные
  `SEARCH_URL=http://localhost:9200` и `SEARCH_API_KEY=<decrypted>`.
- `networkMode: 'cluster'` подменяет конфигурацию Docker, когда стек
  объявляет этот режим.

## Redis: один клиент, множество логических баз данных {#redis-one-client-many-logical-databases}

Избегайте запуска нескольких контейнеров Redis. Достаточно одного
экземпляра с именованными клиентами под каждую задачу:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Настройте номера БД для каждого клиента в конфигурации приложения:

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

Клиент `sessions` намеренно разделяется между всеми бэкендами в архитектуре
разветвления — каждое приложение читает из БД 0 для проверки сессий.

→ Рекомендуемое разделение БД также задокументировано в
[карта модулей titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Настройка HTTP-транспорта для каждого приложения {#per-app-http-transport-tuning}

Настройка HTTP-транспорта на уровне процесса под конкретный сценарий
использования:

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

Общепринятый порядок таймаутов: headers-timeout > keep-alive-timeout >
request-timeout; явное задание всех этих значений надёжнее, чем опора на
значения по умолчанию в Node.

## Пользовательские HTTP-маршруты наряду с RPC {#custom-http-routes-alongside-rpc}

Размещайте не-RPC эндпоинты (отдача объектов, потоковая передача файлов,
преобразование изображений, вебхуки) рядом с поверхностью RPC:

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

**Ловушка безопасности**: если ваш пользовательский маршрут обходит
проверку, которую обеспечивает слой RPC, у вас появляются два уровня
доступа. Маршрут выше должен вызывать тот же шлюз `assertAccess('read')`,
который использует путь RPC. Не пропускайте аутентификацию в
пользовательских маршрутах только потому, что слой RPC «обычно сам всё
обрабатывает».

## Настройки среды выполнения с горячей перезагрузкой {#hot-reloadable-runtime-settings}

Для настроек, которые должны меняться без перезапуска (ставка комиссии,
флаги функций, бизнес-правила), храните их в базе данных и загружайте при
старте:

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

Отдельный административный RPC-метод вызывает `setAndReload(key, value)` для
обновления во время работы; подписчики внутри процесса получают уведомление
через `titan-events`.

Этот паттерн предназначен для **настроек бизнес-логики**, а не для строк
подключения — им по-прежнему место в статической конфигурации.

## Нетерпеливая загрузка тяжёлых сервисов {#eager-loading-heavy-services}

Некоторые сервисы (RPC-клиенты блокчейна, криптопровайдеры, загрузчики
моделей машинного обучения) инициализируются несколько секунд. Ленивое
разрешение зависимостей приводит к тому, что первый запрос после запуска
зависает в ожидании их готовности. Загружайте их нетерпеливо (eager-load) в
`afterCreate`:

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

Без этого супервизор рапортует, что приложение «готово», но первый
пользовательский запрос всё равно платит цену холодного старта на
критическом пути.

## Обратный прокси с флагом режима обслуживания в Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Шлюз перед каждым приложением, который можно перевести в режим обслуживания
без перезапуска:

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

`maintenance_check.lua` читает флаг из Redis и отдаёт `maintenance.html`,
если флаг установлен. Операторы переключают флаг одной командой Redis —
без перезапуска демона, без изменения DNS и без перенастройки балансировщика
нагрузки.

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

Для чувствительных операторских интерфейсов (веб-приложения, портала
администрирования) открывайте к ним доступ по адресу `.onion` — без DNS,
без SNI и без необходимости управлять публичной терминацией TLS:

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

Адреса `.onion` формируются из ключей в постоянном томе. После первичной
настройки выведите их командой `omnitron tor`.

Это удобство для плоскости управления в распределённых командах, а не замена
полноценного RBAC. Глубокоэшелонированная защита.

## Распространение контекста RLS {#rls-context-propagation}

У каждого приложения в схеме разветвления есть одна и та же обёртка
аутентификации:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Обёртка преобразует `authContext` из Netron в область видимости RLS kysera
перед каждым вызовом; политики уровня строк в базе данных видят правильные
переменные сессии `app.user_id` / `app.is_system` / `app.tenant_id`.

Эту обёртку использует даже само приложение `auth` — его собственные
запросы к `user_sessions` / `refresh_tokens` получают от RLS такую же
пользу.

## Конфигурация каждого приложения с переопределением через env {#per-app-config-with-env-override}

Паттерн с двумя источниками подходит почти для каждого приложения:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

В `config/default.json` размещаются значения по умолчанию, бизнес-правила и
декларативные описания инфраструктуры. Переменные окружения переопределяют
их — они используются для секретов, переключателей для конкретных сред и
любых значений, которые не должны попадать в закоммиченные файлы.

Префикс имеет значение: `MEDIA_` для `media`, `LEDGER_` для `ledger` и т.д.
Это позволяет избежать конфликтов переменных окружения между приложениями.

## Политики перезапуска — используйте `critical` осмотрительно {#restart-policies--be-sparing-with-critical}

`critical: true` означает «остановить весь демон, если это приложение
упадёт больше `maxRestarts` раз». Оставьте этот флаг для **одного**
приложения, без которого остальные становятся бесполезными:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Если пометить критическим всё подряд, любая единичная ошибка обрушит весь
демон — включая приложения, которые работали исправно.

## Воркеры: `critical: false` + настройка проверок состояния {#workers-critical-false--health-check-tuning}

Дочерние процессы воркеров (`captcha-generator`, `notification-worker`,
`deposit-worker`) предъявляют разные требования к проверкам состояния:

| Тип воркера | `critical` | `health.enabled` | Причина |
| ----------- | :--------: | :--------------: | ------- |
| Всплесковый / fire-and-forget | `false` | `false` | Нет внешнего интерфейса для проверки; достаточно перезапуска супервизором |
| Постоянный потребитель (воркер очереди) | `false` | `true` (60 с) | Отслеживать тихие зависания; перезапускать при сбое |
| Критический конвейер (депозиты, расчёты) | `false` | `true` (30 с) | Более частые проверки; более быстрое восстановление |

Проверки состояния для каждого воркера выполняются внутри процесса самого
воркера — задайте `health.enabled: false` для воркеров без надёжного
сигнала состояния, чтобы не тратить ресурсы на лишние проверки.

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

Отталкивайтесь от этих параметров при тонкой настройке:
- **`maxRestarts: 5 / 60s`** подходит в большинстве случаев. Увеличьте для
  более шумных нагрузок и уменьшите при разработке, склонной к частым
  падениям.
- **`backoff.max: 30_000`** ограничивает задержку перезапуска 30 секундами
  — после этого более длительное ожидание перестаёт помогать (коренная
  проблема не носит временный характер).
- **`healthCheck.interval: 15_000`** — каждые 15 с. Уменьшите, если нужно
  более быстрое переключение при отказе; основная цена — накладные расходы
  на RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 МБ хранения логов на
  одно приложение. Скорректируйте в соответствии с дисковым бюджетом.

## Режим разработки без сюрпризов {#dev-mode-without-surprises}

Для комфортной разработки:

```typescript
dev: {
  logLevel:   'debug',
  sourceMaps: true,
},
```

на уровне приложения — подхватывается командой `omnitron up` (которая по
умолчанию отслеживает файлы в dev-стеках; передайте `--no-watch`, чтобы
отключить). Плюс `watch: { directory: './apps/X' }` для каждого приложения на
уровне экосистемы для HMR.

Не отслеживайте `node_modules`, `dist` или любые каталоги с результатами
тестов — исключения по умолчанию в наблюдателе за файлами покрывают
основные варианты, но при необходимости расширьте `watch.ignore`.

## Как это выглядит в масштабе {#what-this-looks-like-at-scale}

Пять приложений + один шлюз + Postgres + Redis + S3-совместимое
хранилище + один пользовательский блокчейн-демон = примерно 12 управляемых
процессов на одном узле. Потребление памяти самим демоном не превышает
~50 МБ; каждое приложение добавляет ~50–150 МБ в зависимости от
загружаемых модулей. Оперативная память:

| Бюджет памяти | Что запущено |
| ------------- | --------- |
| 1 ГБ | Демон + 3–4 лёгких приложения (ВМ для разработки) |
| 4 ГБ | Демон + 5 приложений + Postgres + Redis (одноузловая машина разработки) |
| 8 ГБ | Всё перечисленное + S3-совместимое хранилище + блокчейн-демоны |
| 16 ГБ+ | Одноузловой тестовый стенд, близкий к продакшену |

ЦП: в режиме простоя нагрузка от каждого приложения близка к нулю;
всплески соответствуют нагрузке. Основным потребителем ЦП при высоком
трафике обычно выступает шлюз (Lua + nginx).

## Когда такая схема разделения не подходит {#when-this-fan-out-shape-is-wrong}

- **Один арендатор, одна задача.** Не разделяйте ради самого
  разделения; одно приложение с несколькими процессами `IProcessEntry`
  зачастую оказывается чище.
- **Нет общего домена идентификации.** Если домен аутентификации
  действительно различается между сервисами, разделите их полностью
  (отдельные демоны / базы данных / экземпляры Redis).
- **Строгие требования к изоляции.** Если требование соответствия
  нормативам гласит, что «данные арендатора А ни в коем случае не могут
  находиться рядом с данными арендатора Б», отдельные развёртывания
  для каждого арендатора могут оказаться лучше одного общего развёртывания.
- **Вам нужно холодное развёртывание быстрее 100 мс.** Запуск нескольких
  приложений занимает больше времени. В таком случае единый бинарный
  файл может выиграть.

## Смотрите также {#see-also}

- [Конфигурация](./configuration.md) — каждое поле, использованное выше
- [Инфраструктура](./infrastructure.md) — подробный разбор `OmnitronAppConfig` и `IServiceRequirement`
- [Кластер и парк узлов](./cluster.md) — когда одного узла становится мало
- [Наблюдаемость](./observability.md) — базовый уровень супервизии
- [Архитектура](./architecture.md) — где расположен каждый компонент
