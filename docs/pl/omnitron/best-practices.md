---
sidebar_position: 12
id: "pl/omnitron/best-practices"
slug: "/pl/docs/omnitron/best-practices"
title: "Dobre praktyki produkcyjne"
description: "Wzorce sprawdzone w rzeczywistych wdrożeniach wieloaplikacyjnych Omnitron."
locale: "pl"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# Dobre praktyki produkcyjne {#production-best-practices}

Działający, wieloaplikacyjny ekosystem Omnitron wygląda zupełnie inaczej niż przykładowe `defineSystem` w stylu „hello world”. Na tej stronie zebrano wzorce, które pojawiają się, gdy uruchamiasz wspólnie kilka aplikacji — współdzielone uwierzytelnianie, uporządkowane uruchamianie, własną infrastrukturę, kolejność bezpiecznego zamykania (graceful shutdown), integrację z bramą sieciową oraz kilka decyzji poprawiających komfort pracy, które decydują o tym, czy system tylko „wstaje”, czy „działa stabilnie”.

Każdy przykład używa ogólnych nazw zastępczych (`auth`, `ledger`, `media`, `realtime`, `analytics`). Podstaw nazwy pasujące do Twojej domeny.

## Architektura fan-out pięciu aplikacji {#the-five-app-fan-out}

Częsty układ produkcyjny: **jedna aplikacja odpowiada za tożsamość**, a **N wyspecjalizowanych aplikacji deleguje do niej uwierzytelnianie** za pomocą współdzielonego tokenu JWT. Każda wyspecjalizowana aplikacja posiada własną warstwę danych (bazę danych, kolejkę, demona blockchain, obiektowy magazyn danych, połączenia WebSocket), ale ufa centralnej usłudze uwierzytelniania.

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

Właściwości tego układu:

- **Jeden klucz podpisujący**, jeden format JWT — `auth` wystawia tokeny, a wszystkie pozostałe aplikacje je weryfikują.
- **Unieważnianie sesji jest natychmiastowe**, ponieważ każdy backend sprawdza rejestr sesji w Redisie przy każdym wywołaniu.
- **Każda wyspecjalizowana aplikacja skaluje się niezależnie** — tylko `media` potrzebuje więcej zasobów CPU, gdy rośnie ruch związany z przesyłaniem plików.
- **Aplikacja `auth` ma `critical: true`**; pozostałe zazwyczaj nie.

Minimalny plik `omnitron.config.ts` dla tego układu:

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

## Współdzielone uwierzytelnianie między aplikacjami {#shared-authentication-across-apps}

Użyj [presetu shared-session](../titan/modules/shared-session.md), zamiast implementować walidację tokenów, sesji i ról osobno w każdym module bootstrap. Współdzielony adapter workspace łączy wystawcę aplikacji, hierarchię ról oraz kanoniczny autorytet sesji (canonical session authority). Autorytet posiada schemat kont i odczytuje bieżące uprawnienia w jednej spójnej migawce bazy danych. Pozostałe backendy wywołują go przez Netron z poświadczeniem serwisowym ograniczonym do `sessions.resolve`.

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

Skonfiguruj limity czasu (deadlines) i czyszczenie cyklu życia dla klienta autorytetu. Wdróż jego punkt końcowy przed konsumentami i zapewnij nadmiarowych właścicieli na potrzeby wysokiej dostępności. Nieudane zapytanie do autorytetu odrzuca chroniony ruch kodem 503; zapisane w pamięci podręcznej uprawnienia nie mogą zamienić awarii w obejście kontroli dostępu. Pamięci podręczne podpisów pozostają niezależne od bieżącego sprawdzania sesji.

### Powiązanie tokenu (`cnf.fp`) {#token-binding-cnffp}

Dzięki `cnfHmacSecret` token dostępowy może zostać powiązany z identyfikatorem aktywnego tokenu odświeżania (refresh token). Kanoniczny adapter zwraca ten identyfikator z tej samej migawki co sesję. Gdy zniknie lub ulegnie zmianie, poprzednie potwierdzenie jest odrzucane. Tryb zgodności rejestru nie jest w stanie zapewnić tej gwarancji dla starszych wpisów bez identyfikatora tokenu odświeżania, a sam preset nigdy nie przepisuje wpisów w rejestrze.

## Uporządkowane uruchamianie za pomocą `dependsOn` {#ordered-startup-with-dependson}

Wyspecjalizowane aplikacje, które wymagają rozgrzanej aplikacji uwierzytelniania przed własnym startem:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Orkiestrator czeka, aż wszystkie aplikacje wskazane w `dependsOn[]` zgłoszą gotowość (healthy), zanim uruchomi daną aplikację. Podczas zamykania kolejność jest automatycznie odwracana.

## Dostosowanie `startupTimeout` dla poszczególnych aplikacji {#tuning-startuptimeout-per-app}

Procesy potomne w trybie bootstrap mają domyślny limit czasu uruchamiania równy 60 s (`60_000` ms), natomiast klasyczne aplikacje typu `script` domyślnie używają 30 s (`30_000` ms). Aplikacje inicjalizujące ciężkie zasoby potrzebują więcej czasu:

| Profil aplikacji | Typowy `startupTimeout` |
| ---------------- | ----------------------- |
| Zwykła usługa HTTP | 60 000 (domyślnie w bootstrap; 30 000 w trybie klasycznym) |
| Rozgrzewanie procesora obrazów + połączenie z S3 | 90 000 |
| Sprawdzenie połączenia RPC portfela blockchain + inicjalizacja | 120 000 |
| Rozgrzewanie sprzętowego dostawcy kryptografii | 300 000 |

Ustaw wartość dla danej aplikacji w `IEcosystemAppEntry.startupTimeout`. Jeśli aplikacja przekroczy limit czasu bez zgłoszenia gotowości, nadzorca (supervisor) uznaje to za nieudany start i stosuje politykę restartów.

## Procesy workerów wewnątrz aplikacji {#worker-processes-within-an-app}

`defineSystem` pozwala rozproszyć workery jako osobne procesy wewnątrz tej samej aplikacji:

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

Wzorzec działania:
- Proces **http** wystawia publiczne API; nigdy nie blokuje pętli zdarzeń zadaniami obciążającymi CPU.
- Proces **image-transform** udostępnia `ImageTransformWorker` przez `@Service`; proces `http` korzysta z niego poprzez `topology.access`.
- **thumbnail-generator** działa jako worker typu fire-and-forget — niska krytyczność, brak narzutu na sondy kondycji (health probes).

Rezultat: obliczenia obciążające CPU odbywają się poza pętlą zdarzeń obsługującą żądania, a restarty puli workerów nie wyłączają warstwy HTTP.

## Priorytet zamykania {#shutdown-priority}

Gdy demon zamyka aplikacje (`stopAll()`), kolejnością zamykania steruje wyłącznie odwrócony graf `dependsOn` (`resolveShutdownOrder`) — aplikacja, która *zależy od* innej, zatrzymuje się jako **pierwsza**. (`IAppDefinition.shutdown.priority` jest akceptowane i ma wartość domyślną ustawianą przez `defineSystem()`, ale nie jest odczytywane przez `stopAll()`.) Zadeklaruj `dependsOn` w `omnitron.config.ts`, aby kontrolować kolejność wygaszania, oraz pozostaw `shutdown.timeout` / `shutdown.drainConnections` w `defineSystem` do łagodnego zamykania połączeń na poziomie pojedynczej aplikacji:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Reguła praktyczna: aplikacja, która *zależy od* innej, deklaruje ją w `dependsOn`, dzięki czemu uruchamia się **po** swojej zależności i zatrzymuje **przed** nią.

## Własna infrastruktura z wariantami `networkMode` {#custom-infrastructure-with-networkmode-variants}

Gdy aplikacja potrzebuje usługi nieobjętej presetami (wyszukiwarki, demona blockchain, niestandardowego brokera kolejek), zadeklaruj ją w pliku `config/default.json` aplikacji w sekcji `omnitron.infrastructure`:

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

Co to daje:
- Stosy deweloperskie i testowe automatycznie otrzymują kontener Docker.
- Stosy produkcyjne wskazują na usługę bare-metal za pomocą bloku `bareMetal` oraz nadpisania dla konkretnego stosu.
- Aplikacja przy starcie otrzymuje dosłowne zmienne `SEARCH_URL=http://localhost:9200` i `SEARCH_API_KEY=<decrypted>`.
- `networkMode: 'cluster'` podmienia konfigurację Dockera, gdy stos ją zadeklaruje.

## Redis: jeden klient, wiele logicznych baz danych {#redis-one-client-many-logical-databases}

Unikaj uruchamiania wielu kontenerów Redisa. Użyj jednej instancji z nazwanymi klientami dla poszczególnych obszarów:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Skonfiguruj bazy danych dla każdego klienta w konfiguracji aplikacji:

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

Klient `sessions` jest celowo współdzielony między wszystkimi backendami w architekturze fan-out — każda aplikacja czyta z bazy DB 0 w celu walidacji sesji.

→ Zalecany podział baz DB jest również opisany w dokumencie [mapa modułów titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Dostrajanie transportu HTTP dla poszczególnych aplikacji {#per-app-http-transport-tuning}

Dostosowanie transportu HTTP na poziomie procesu w zależności od przypadku użycia:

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

Powszechna kolejność to headers-timeout > keep-alive-timeout > request-timeout; jawne ustawienie wszystkich tych wartości jest bardziej niezawodne niż poleganie na wartościach domyślnych Node.

## Własne trasy HTTP obok RPC {#custom-http-routes-alongside-rpc}

Umieszczaj punkty końcowe inne niż RPC (serwowanie obiektów, strumieniowanie plików, transformacje obrazów, webhooki) obok warstwy RPC:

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

**Pułapka bezpieczeństwa**: jeśli Twoja własna trasa omija sprawdzenie egzekwowane przez warstwę RPC, tworzysz dwa poziomy dostępu. Powyższa trasa musi wywoływać tę samą bramkę `assertAccess('read')`, z której korzysta ścieżka RPC. Nie pomijaj uwierzytelniania we własnych trasach tylko dlatego, że warstwa RPC „zazwyczaj się tym zajmuje”.

## Ustawienia uruchomieniowe przeładowywane na gorąco {#hot-reloadable-runtime-settings}

W przypadku ustawień, które powinny zmieniać się bez restartu (stawka prowizji, flagi funkcji, reguły biznesowe), przechowuj je w bazie danych i ładuj przy starcie:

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

Osobna metoda RPC administratora wywołuje `setAndReload(key, value)`, aby zaktualizować wartość w trakcie działania; subskrybenci w obrębie procesu otrzymują powiadomienie przez `titan-events`.

Ten wzorzec służy do **ustawień logiki biznesowej**, a nie do ciągów połączeniowych (connection strings) — te nadal należą do statycznej konfiguracji.

## Zachłanne ładowanie ciężkich usług {#eager-loading-heavy-services}

Niektóre usługi (klienci RPC blockchaina, dostawcy szyfrowania, mechanizmy ładowania modeli uczenia maszynowego) inicjalizują się przez kilka sekund. Leniwe rozwiązywanie zależności sprawia, że pierwsze żądanie po starcie zawisa w oczekiwaniu na ich gotowość. Ładuj je zachłannie (eager-load) w `afterCreate`:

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

Bez tego nadzorca zgłasza aplikację jako „gotową”, ale pierwsze żądanie użytkownika nadal ponosi koszt zimnego startu na ścieżce krytycznej.

## Reverse-proxy z flagą trybu konserwacji w Redisie {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Brama przed każdą aplikacją, którą można przełączyć w tryb konserwacji bez restartu:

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

Skrypt `maintenance_check.lua` odczytuje flagę z Redisa i serwuje `maintenance.html`, jeśli jest ustawiona. Operatorzy przełączają flagę jednym poleceniem Redisa — bez restartu demona, bez zmian DNS, bez rekonfiguracji load balancera.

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

Skonfiguruj bramę OpenResty jako preset w sekcji `infrastructure.services`:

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

## Ukryta usługa Tor dla konsoli operatorskiej {#tor-hidden-service-for-operator-console}

W przypadku wrażliwych interfejsów operatorskich (aplikacji webowej, portalu administratora) wystawiaj je pod adresem `.onion` — bez DNS, bez SNI i bez zarządzania publiczną terminacją TLS:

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

Adresy `.onion` są wyprowadzane z kluczy przechowywanych na trwałym wolumenie. Wyświetl je po zakończeniu bootstrapu poleceniem `omnitron tor`.

Jest to udogodnienie w warstwie sterowania dla rozproszonych zespołów — nie zastępuje ono właściwego RBAC. Obrona wielowarstwowa (defense in depth).

## Propagacja kontekstu RLS {#rls-context-propagation}

Każda aplikacja w architekturze fan-out ma ten sam wrapper uwierzytelniania:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Wrapper mapuje `authContext` z Netron na zakres RLS w kysera przed każdym wywołaniem; polityki na poziomie wierszy (row-level policies) w bazie danych widzą właściwe zmienne sesyjne `app.user_id` / `app.is_system` / `app.tenant_id`.

Nawet aplikacja `auth` używa tego wrappera — jej własne zapytania do tabel `user_sessions` / `refresh_tokens` w takim samym stopniu korzystają z RLS.

## Konfiguracja dla poszczególnych aplikacji z nadpisywaniem przez zmienne środowiskowe {#per-app-config-with-env-override}

Wzorzec dwóch źródeł sprawdza się w przypadku niemal każdej aplikacji:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

W `config/default.json`: wartości domyślne, reguły biznesowe, deklaratywne definicje infrastruktury. Zmienne środowiskowe nadpisują te wartości — służą do przekazywania sekretów, przełączników dla konkretnych środowisk oraz wszelkich wartości, które nie mogą znaleźć się w plikach zatwierdzonych w repozytorium.

Prefiks ma znaczenie: `MEDIA_` dla `media`, `LEDGER_` dla `ledger` itd. Pozwala to uniknąć kolizji zmiennych środowiskowych między aplikacjami.

## Polityki restartów — oszczędnie używaj `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` oznacza „zabij całego demona, jeśli ta aplikacja ulegnie awarii częściej niż `maxRestarts`”. Zarezerwuj tę opcję dla **jednej** aplikacji, bez której pozostałe stają się bezużyteczne:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Jeśli oznaczysz wszystko jako krytyczne, pojedynczy błąd położy całego demona — włącznie z aplikacjami, które działały bez zarzutu.

## Workery: `critical: false` + dostrajanie kontroli kondycji {#workers-critical-false--health-check-tuning}

Podprocesy workerów (`captcha-generator`, `notification-worker`, `deposit-worker`) mają różne potrzeby w zakresie kontroli kondycji (health check):

| Typ workera | `critical` | `health.enabled` | Powód |
| ----------- | :--------: | :--------------: | ----- |
| Impulsowy / fire-and-forget | `false` | `false` | Brak zewnętrznej warstwy do sondowania; wystarczy restart przez nadzorcę |
| Stały konsument (worker kolejki) | `false` | `true` (60 s) | Wykrywanie cichych zawieszeń; restart w razie awarii |
| Krytyczny potok (depozyty, rozliczenia) | `false` | `true` (30 s) | Częstsze sondy; szybsze odzyskiwanie sprawności |

Sondy kondycji dla poszczególnych workerów działają wewnątrz procesu workera — ustaw `health.enabled: false` dla workerów bez wiarygodnego sygnału kondycji, aby zaoszczędzić na narzucie sondowania.

## Punkt wyjścia dla monitorowania i nadzoru {#monitoring--supervision-baseline}

Ten sam blok nadzoru pasuje do ~90% wdrożeń:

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

Dostrajaj na podstawie tego punktu wyjścia:
- **`maxRestarts: 5 / 60s`** sprawdza się w większości przypadków. Zwiększ przy bardziej niestabilnych obciążeniach, zmniejsz w środowisku deweloperskim podatnym na awarie.
- **`backoff.max: 30_000`** ogranicza opóźnienie restartu do 30 s — powyżej tej wartości dłuższe oczekiwanie przestaje pomagać (przyczyna źródłowa nie jest przejściowa).
- **`healthCheck.interval: 15_000`** — co 15 s. Zmniejsz, jeśli potrzebujesz szybszego przełączenia awaryjnego (failover); kosztem jest głównie narzut RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB retencji logów na aplikację. Dostosuj do budżetu przestrzeni dyskowej.

## Tryb deweloperski bez niespodzianek {#dev-mode-without-surprises}

Aby włączyć szczegółowe logowanie podczas lokalnego rozwoju, ustaw `stacks.dev.settings.logLevel`
w pliku `omnitron.config.ts` (lub `observability: { logging: { level: 'debug' } }`
wewnątrz `defineSystem` aplikacji — w `IAppDefinition` ani `IEcosystemAppEntry` nie ma bloku `dev: { logLevel, sourceMaps }`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

na poziomie aplikacji — jest to odczytywane przez `omnitron up` (który domyślnie
obserwuje pliki w stosach deweloperskich; przekaż `--no-watch`, aby wyłączyć). Dodatkowo
`watch: { directory: './apps/X' }` dla każdej aplikacji na poziomie ekosystemu
w celu obsługi HMR.

Nie obserwuj katalogów `node_modules`, `dist` ani żadnych katalogów z wynikami testów
— domyślne reguły ignorowania obserwatora plików obejmują najpopularniejsze z nich, ale
w razie potrzeby rozszerz `watch.ignore`.

## Jak to wygląda w skali {#what-this-looks-like-at-scale}

Pięć aplikacji + jedna brama + Postgres + Redis + pamięć masowa zgodna z S3
+ jeden niestandardowy demon blockchainowy = około 12 nadzorowanych
procesów na pojedynczym węźle. Zużycie pamięci przez demona nie przekracza
~50 MB; każda aplikacja dokłada własne ~50–150 MB w zależności od tego, co
ładuje. Zapotrzebowanie na pamięć:

| Budżet pamięci | Co działa |
| -------------- | --------- |
| 1 GB | Demon + 3–4 lekkie aplikacje (maszyna wirtualna dev) |
| 4 GB | Demon + 5 aplikacji + Postgres + Redis (jednowęzłowe środowisko dev) |
| 8 GB | Wszystko powyższe + pamięć zgodna z S3 + demony blockchainowe |
| 16 GB+ | Jednowęzłowe środowisko testowe zbliżone do produkcyjnego |

CPU: w stanie spoczynku każda aplikacja zużywa niemal zero zasobów; skoki odpowiadają obciążeniu.
Najwięcej czasu procesora przy dużym ruchu zwykle pochłania brama (Lua + nginx).

## Kiedy taki podział (fan-out) jest błędem {#when-this-fan-out-shape-is-wrong}

- **Jeden najemca (tenant), jeden obszar odpowiedzialności.** Nie dziel tylko dla samej zasady
  dzielenia; jedna aplikacja z wieloma procesami `IProcessEntry` bywa
  często czystszym rozwiązaniem.
- **Brak wspólnej domeny tożsamości.** Jeśli domena uwierzytelniania faktycznie
  różni się między usługami, rozdziel je całkowicie (osobne demony /
  bazy danych / instancje Redis).
- **Wymóg ścisłej izolacji.** Jeśli wymogiem zgodności jest to, że „dane najemcy A nigdy nie mogą
  znajdować się obok danych najemcy B”, wdrożenia per najemca
  mogą sprawdzić się lepiej niż jedno współdzielone wdrożenie.
- **Potrzebujesz zimnego wdrożenia poniżej 100 ms.** Uruchamianie wielu aplikacji trwa dłużej.
  Pojedyncza binarka może okazać się lepsza.

## Zobacz też {#see-also}

- [Konfiguracja](./configuration.md) — każde pole użyte powyżej
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig` i `IServiceRequirement`
- [Klaster + Flota](./cluster.md) — gdy wyrośniesz z jednego węzła
- [Obserwowalność](./observability.md) — podstawa nadzoru
- [Architektura](./architecture.md) — gdzie znajduje się każdy element
