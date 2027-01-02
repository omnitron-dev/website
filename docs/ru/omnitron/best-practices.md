---
sidebar_position: 12
id: "ru/omnitron/best-practices"
slug: "/ru/docs/omnitron/best-practices"
title: "Лучшие практики для продакшена"
description: "Паттерны, проверенные в реальных развёртываниях Omnitron с несколькими приложениями."
locale: "ru"
canonicalId: "omnitron/best-practices"
canonicalSha256: "e6aa213145d8a31e"
---

# Лучшие практики для продакшена {#production-best-practices}

Работающая экосистема Omnitron из нескольких приложений заметно отличается
от «hello-world» с `defineSystem`. На этой странице собраны паттерны,
которые появляются при совместном запуске нескольких приложений: общая
аутентификация, упорядоченный запуск, пользовательская инфраструктура,
корректный порядок плавного завершения работы, интеграция со шлюзом
и полдюжины практических решений, которые определяют разницу между
«запускается» и «стабильно работает».

В каждом примере используются общие условные имена (`auth`, `ledger`,
`media`, `realtime`, `analytics`). Подставьте названия, подходящие для
вашей предметной области.

## Веерная архитектура из пяти приложений (fan-out) {#the-five-app-fan-out}

Типичная конфигурация для продакшена: **одно приложение отвечает за
идентификацию**; **N специализированных приложений делегируют ему
аутентификацию** через общий JWT. Каждое специализированное приложение
владеет собственным уровнем данных (базой данных, очередью,
блокчейн-демоном, объектным хранилищем, веб-сокетами), но доверяет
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

Свойства этой схемы:

- **Один ключ подписи**, один формат JWT — `auth` выпускает токены,
  все остальные их проверяют.
- **Отзыв сессии происходит мгновенно**, поскольку каждый бэкенд
  проверяет реестр сессий в Redis при каждом вызове.
- **Каждое специализированное приложение масштабируется независимо** —
  при всплеске загрузок больше CPU требуется только сервису `media`.
- **Приложение аутентификации имеет `critical: true`**; остальные —
  обычно нет.

Минимальный файл `omnitron.config.ts` для такой схемы:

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

Используйте [пресет shared-session](../titan/modules/shared-session.md),
вместо того чтобы реализовывать проверку токенов, сессий и ролей в
каждом bootstrap-файле. Общий адаптер рабочего пространства связывает
издателя (issuer) приложения, иерархию ролей и канонический центр
сессий. Этот центр владеет схемой учётных записей и считывает текущие
права в одном согласованном снимке базы данных. Остальные бэкенды
вызывают его через Netron с сервисными учётными данными, ограниченными
правом `sessions.resolve`.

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

Настройте таймауты и очистку жизненного цикла для клиента центра сессий.
Развёртывайте его эндпоинт раньше потребителей и обеспечьте
резервирование владельцев для высокой доступности. При сбое обращения
к центру сессий защищённый трафик отклоняется с кодом 503; кэшированные
права не должны превращать сбой в обход проверки разрешений. Кэши
подписей остаются независимыми от проверок активных сессий.

### Привязка токена (`cnf.fp`) {#token-binding-cnffp}

С помощью `cnfHmacSecret` токен доступа можно привязать к идентификатору
активного refresh-токена. Канонический адаптер возвращает этот
идентификатор из того же снимка, что и сессию. Когда он исчезает или
изменяется, прежнее подтверждение отклоняется. Режим совместимости с
реестром не может гарантировать это для устаревших записей без
идентификатора refresh-токена, и сам пресет никогда не перезаписывает
записи реестра.

## Упорядоченный запуск с помощью `dependsOn` {#ordered-startup-with-dependson}

Специализированные приложения, которым нужно, чтобы приложение
аутентификации было прогрето до их запуска:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Перед запуском приложения оркестратор ожидает, пока все зависимости из
его `dependsOn[]` сообщат о готовности. При завершении работы порядок
автоматически инвертируется.

## Настройка `startupTimeout` для каждого приложения {#tuning-startuptimeout-per-app}

Для дочерних процессов в режиме bootstrap таймаут запуска по умолчанию
составляет 60 с (`60_000` мс) (для классических `script`-приложений —
30 с / `30_000` мс). Приложениям, инициализирующим тяжёлые ресурсы,
требуется больше времени:

| Профиль приложения | Типичное значение `startupTimeout` |
| ----------- | ----------------------- |
| Обычный HTTP-сервис | 60 000 (по умолчанию для bootstrap; 30 000 для классического режима) |
| Прогрев обработчика изображений + подключение к S3 | 90 000 |
| Проверка RPC-соединения с блокчейн-кошельком + начальная загрузка | 120 000 |
| Прогрев аппаратного криптопровайдера | 300 000 |

Задаётся для каждого приложения в `IEcosystemAppEntry.startupTimeout`.
Если приложение достигает таймаута, не сообщив о готовности, супервизор
засчитывает это как неудачный запуск и применяет политику перезапуска.

## Воркер-процессы внутри приложения {#worker-processes-within-an-app}

`defineSystem` позволяет распределять воркеры в виде отдельных
процессов внутри одного приложения:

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

Схема работы:
- Процесс **http** предоставляет публичный API и никогда не блокирует
  цикл событий ресурсоёмкими вычислениями.
- Процесс **image-transform** предоставляет `ImageTransformWorker` через
  `@Service`; `http` обращается к нему через `topology.access`.
- Процесс **thumbnail-generator** работает как фоновый воркер в режиме
  «запустил и забыл» — низкая критичность, без накладных расходов на
  проверки работоспособности.

Результат: ресурсоёмкая работа выполняется за пределами цикла событий
запросов; перезапуски пула воркеров не выводят из строя HTTP-интерфейс.

## Приоритет завершения работы {#shutdown-priority}

Когда демон останавливает приложения (`stopAll()`), порядок завершения
работы определяется исключительно обратным графом `dependsOn`
(`resolveShutdownOrder`) — приложение, которое *зависит от* другого,
останавливается **первым**. (Поле `IAppDefinition.shutdown.priority`
принимается и заполняется значением по умолчанию функцией
`defineSystem()`, но не считывается в `stopAll()`.) Объявляйте
`dependsOn` в `omnitron.config.ts`, чтобы управлять порядком
дренирования, а `shutdown.timeout` / `shutdown.drainConnections` задавайте
в `defineSystem` для плавного завершения соединений в каждом приложении:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Эвристика: приложение, которое *зависит от* другого, указывает его в
`dependsOn`, поэтому оно запускается **после** своей зависимости и
останавливается **до** неё.

## Пользовательская инфраструктура с вариантами `networkMode` {#custom-infrastructure-with-networkmode-variants}

Когда приложению нужен сервис, не охваченный пресетами (поисковый
движок, блокчейн-демон, нестандартный брокер очередей), объявите его в
файле `config/default.json` приложения в разделе
`omnitron.infrastructure`:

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
- Среды разработки и тестирования автоматически получают Docker-контейнер.
- Продакшен-стеки указывают на bare-metal сервис через блок `bareMetal`
  и переопределение на уровне стека.
- При запуске приложение получает буквальные значения
  `SEARCH_URL=http://localhost:9200` и `SEARCH_API_KEY=<decrypted>`.
- Параметр `networkMode: 'cluster'` подменяет конфигурацию Docker, если
  стек его объявляет.

## Redis: один клиент, множество логических баз данных {#redis-one-client-many-logical-databases}

Избегайте запуска нескольких контейнеров Redis. Достаточно одного
экземпляра с именованными клиентами для каждой задачи:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Настройте логические БД для каждого клиента в конфигурации приложения:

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

Клиент `sessions` намеренно используется совместно всеми бэкендами в
веерной архитектуре — каждое приложение читает из БД 0 для проверки
сессий.

→ Рекомендуемое разделение БД также описано в
[карте модулей titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Настройка HTTP-транспорта для каждого приложения {#per-app-http-transport-tuning}

Настройка HTTP-транспорта для каждого процесса в зависимости от сценария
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

Обычный порядок соотношения таймаутов: headers-timeout >
keep-alive-timeout > request-timeout; явное задание всех этих параметров
надёжнее, чем опора на значения по умолчанию в Node.

## Пользовательские HTTP-маршруты наряду с RPC {#custom-http-routes-alongside-rpc}

Размещайте не-RPC эндпоинты (отдачу объектов, потоковую передачу файлов,
преобразование изображений, вебхуки) рядом с RPC-интерфейсом:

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
проверку, которую выполняет RPC-интерфейс, у вас появляются два уровня
доступа. Приведённый выше маршрут должен вызывать тот же шлюз
`assertAccess('read')`, что и RPC-путь. Не пропускайте аутентификацию в
пользовательских маршрутах только потому, что RPC-слой «обычно её
обрабатывает».

## Настройки среды выполнения с горячей перезагрузкой {#hot-reloadable-runtime-settings}

Для настроек, которые должны изменяться без перезапуска (ставка комиссии,
фича-флаги, бизнес-правила), храните их в базе данных и загружайте при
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

Отдельный административный RPC-метод вызывает `setAndReload(key, value)`
для обновления во время работы; подписчики внутри процесса получают
уведомления через `titan-events`.

Этот паттерн предназначен для **настроек бизнес-логики**, а не для
строк подключения — им по-прежнему место в статической конфигурации.

## Предварительная загрузка тяжёлых сервисов {#eager-loading-heavy-services}

Некоторые сервисы (блокчейн-клиенты RPC, провайдеры шифрования,
загрузчики моделей машинного обучения) инициализируются несколько секунд.
Ленивое разрешение зависимостей приводит к тому, что первый запрос
после запуска зависает в ожидании их готовности. Загружайте их заранее в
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

Без этого супервизор отмечает приложение как «готовое», но первый
пользовательский запрос всё равно платит цену холодного старта на
критическом пути.

## Обратный прокси с флагом режима обслуживания в Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Шлюз перед каждым приложением, который можно перевести в режим
обслуживания без перезапуска:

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

`maintenance_check.lua` считывает флаг из Redis и отдаёт
`maintenance.html`, если он установлен. Операторы переключают этот флаг
одной командой Redis — без перезапуска демона, изменения DNS или
перенастройки балансировщика нагрузки.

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

Настройте шлюз OpenResty как пресет в разделе
`infrastructure.services`:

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

Для чувствительных интерфейсов оператора (веб-приложения, панели
администратора) публикуйте их по адресу `.onion` — без DNS, без SNI и
без необходимости управлять публичной терминацией TLS:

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

Адреса `.onion` формируются на основе ключей в постоянном томе. Выведите
их после начальной настройки с помощью команды `omnitron tor`.

Это удобство плоскости управления для распределённых команд, а не замена
полноценному RBAC. Эшелонированная защита.

## Передача контекста RLS {#rls-context-propagation}

Каждое приложение в схеме fan-out использует одну и ту же обёртку
аутентификации:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Эта обёртка отображает `authContext` из Netron в область видимости RLS
в kysera перед каждым вызовом; политики уровня строк в базе данных видят
правильные переменные сессии `app.user_id` / `app.is_system` /
`app.tenant_id`.

Даже приложение аутентификации использует эту обёртку — его собственные
запросы к `user_sessions` / `refresh_tokens` в равной степени выигрывают
от RLS.

## Конфигурация каждого приложения с переопределением через переменные окружения {#per-app-config-with-env-override}

Подход с двумя источниками конфигурации подходит почти для каждого
приложения:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

В `config/default.json` хранятся значения по умолчанию, бизнес-правила и
декларативные описания инфраструктуры. Переменные окружения их
переопределяют — они применяются для секретов, переключателей для
конкретных сред и любых значений, которые не должны попадать в коммиты.

Префикс имеет значение: `MEDIA_` для media, `LEDGER_` для ledger и т. д.
Это предотвращает коллизии переменных окружения между приложениями.

## Политики перезапуска — используйте `critical` осмотрительно {#restart-policies--be-sparing-with-critical}

Флаг `critical: true` означает: «если этот элемент аварийно завершится
больше раз, чем указано в `maxRestarts`, пометить приложение как
`crashed`, эскалировать сбой его супервизору (завершив соседние дочерние
процессы при политике `one_for_all` / `rest_for_one`) и сгенерировать
событие `app:escalated`» — он **не** останавливает демон Omnitron или
несвязанные приложения. Приберегите этот флаг для основного приложения или
процесса, отсутствие которого делает весь стек неработоспособным:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Если пометить критическим всё подряд, любое исчерпание лимита
перезапусков приведёт к эскалации всего приложения (и остановит соседние
дочерние процессы в том же супервизоре), даже если отказал лишь
второстепенный воркер.

## Воркеры: `critical: false` и настройка проверок работоспособности {#workers-critical-false--health-check-tuning}

Дочерние процессы-воркеры (`captcha-generator`, `notification-worker`,
`deposit-worker`) предъявляют разные требования к проверкам
работоспособности:

| Тип воркера | `critical` | `health.enabled` | Причина |
| ----------- | :--------: | :--------------: | ------ |
| Пакетный / «запустил и забыл» | `false` | `false` | Нет внешнего интерфейса для проверки; достаточно перезапуска супервизором |
| Постоянный потребитель (воркер очереди) | `false` | `true` (60 с) | Выявление тихих зависаний; перезапуск при сбое |
| Критический конвейер (депозиты, расчёты) | `false` | `true` (30 с) | Более частые проверки; более быстрое восстановление |

Проверки работоспособности каждого воркера выполняются внутри процесса
самого воркера — задавайте `health.enabled: false` для воркеров без
достоверного сигнала состояния, чтобы сэкономить накладные расходы на
проверки.

## Базовая конфигурация мониторинга и супервизора {#monitoring--supervision-baseline}

Один и тот же блок настройки супервизора подходит примерно для 90%
развёртываний:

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
- **`maxRestarts: 5 / 60s`** подходит в большинстве случаев. Увеличьте
  для более нестабильных нагрузок или уменьшите при разработке, если
  падения происходят часто.
- **`backoff.max: 30_000`** ограничивает задержку перезапуска 30
  секундами — после этого более долгое ожидание уже не помогает (причина
  проблемы не носит временный характер).
- **`healthCheck.interval: 15_000`** — каждые 15 с. Уменьшите, если
  требуется более быстрое переключение при сбое; цена этого — в основном
  накладные расходы на RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 МБ хранимых журналов
  на приложение. Корректируйте с учётом доступного места на диске.

## Режим разработки без сюрпризов {#dev-mode-without-surprises}

Для подробного логирования во время локальной разработки задайте `stacks.dev.settings.logLevel` в `omnitron.config.ts` (или `observability: { logging: { level: 'debug' } }` внутри `defineSystem` приложения — в `IAppDefinition` или `IEcosystemAppEntry` нет блока `dev: { logLevel, sourceMaps }`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

на уровне приложения — эти настройки подхватываются командой `omnitron up` (по умолчанию она отслеживает изменения файлов в dev-стеках; передайте `--no-watch`, чтобы отключить отслеживание). Кроме того, на уровне экосистемы для каждого приложения можно указать `watch: { directory: './apps/X' }` для HMR.

Не отслеживайте `node_modules`, `dist` и любые каталоги с результатами тестов — стандартные исключения наблюдателя за файлами покрывают распространённые случаи, но при необходимости расширьте `watch.ignore`.

## Как это выглядит в масштабе {#what-this-looks-like-at-scale}

Пять приложений + один шлюз + Postgres + Redis + S3-совместимое хранилище + один пользовательский блокчейн-демон = примерно 12 управляемых процессов на одном узле. Потребление памяти самим демоном остаётся ниже ~50 МБ; каждое приложение добавляет около ~50–150 МБ в зависимости от того, что оно загружает. Память на узле оператора:

| Бюджет памяти | Что запущено |
| ------------- | ------------ |
| 1 ГБ | Демон + 3–4 лёгких приложения (dev-ВМ) |
| 4 ГБ | Демон + 5 приложений + Postgres + Redis (одноузловая dev-машина) |
| 8 ГБ | Всё перечисленное выше + S3-совместимое хранилище + блокчейн-демоны |
| 16 ГБ+ | Одноузловой тестовый стенд, приближённый к продакшену |

ЦП: в простое каждое приложение потребляет около нуля; всплески соответствуют нагрузке. Основным потребителем ЦП при высоком трафике обычно становится шлюз (Lua + nginx).

## Когда такая схема разделения не подходит {#when-this-fan-out-shape-is-wrong}

- **Один арендатор, одна задача.** Не разделяйте систему ради самого разделения; одно приложение с несколькими процессами `IProcessEntry` часто оказывается аккуратнее.
- **Нет общего домена идентификации.** Если домен аутентификации у сервисов действительно разный, разделяйте их полностью (отдельные демоны / базы данных / экземпляры Redis).
- **Требование строгой изоляции.** Если правило «данные арендатора A ни при каких условиях не могут находиться рядом с данными арендатора B» является обязательным требованием комплаенса, отдельные развёртывания для каждого арендатора могут подойти лучше, чем одно общее.
- **Вам нужно холодное развёртывание за < 100 мс.** Запуск нескольких приложений занимает больше времени. В таком случае единый бинарный файл может оказаться выигрышнее.

## Смотрите также {#see-also}

- [Конфигурация](./configuration.md) — все поля, использованные выше
- [Инфраструктура](./infrastructure.md) — подробный разбор `OmnitronAppConfig` и `IServiceRequirement`
- [Кластер и флот](./cluster.md) — когда вы перерастёте один узел
- [Наблюдаемость](./observability.md) — базовые принципы супервизии
- [Архитектура](./architecture.md) — где расположен каждый компонент
