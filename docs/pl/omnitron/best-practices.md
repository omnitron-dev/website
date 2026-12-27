---
sidebar_position: 12
id: "pl/omnitron/best-practices"
slug: "/pl/docs/omnitron/best-practices"
title: "Dobre praktyki produkcyjne"
description: "Wzorce sprawdzone w rzeczywistych wdrożeniach wieloaplikacyjnych Omnitron."
locale: "pl"
canonicalId: "omnitron/best-practices"
canonicalSha256: "fbcd22a06476c8e7"
---

# Dobre praktyki produkcyjne {#production-best-practices}

Działający wieloaplikacyjny ekosystem Omnitron wygląda zupełnie inaczej niż „hello-world” z `defineSystem`. Na tej stronie zebrano wzorce, które wyłaniają się, gdy uruchamiasz kilka aplikacji razem — współdzielone uwierzytelnianie, uporządkowane uruchamianie, niestandardową infrastrukturę, kolejność bezpiecznego zamykania (graceful shutdown), integrację z bramą sieciową oraz kilka decyzji poprawiających wygodę pracy, które decydują o różnicy między „uruchamia się” a „działa stabilnie”.

Każdy przykład używa ogólnych nazw zastępczych (`auth`, `ledger`, `media`, `realtime`, `analytics`). Podstaw nazwy pasujące do Twojej domeny.

## Architektura pięciu aplikacji (fan-out) {#the-five-app-fan-out}

Typowy kształt produkcyjny: **jedna aplikacja odpowiada za tożsamość**; **N wyspecjalizowanych aplikacji deleguje uwierzytelnianie z powrotem do niej** za pomocą współdzielonego tokena JWT. Każda aplikacja specjalistyczna posiada własną warstwę danych (bazę danych, kolejkę, demona blockchain, obiektowy magazyn danych, połączenia WebSocket), ale ufa centralnej aplikacji uwierzytelniania.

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

Właściwości tego modelu:

- **Jeden klucz podpisujący**, jeden format JWT — `auth` wystawia tokeny, a wszyscy pozostali je weryfikują.
- **Unieważnianie sesji jest natychmiastowe**, ponieważ każdy backend sprawdza rejestr sesji w Redisie przy każdym wywołaniu.
- **Każda aplikacja specjalistyczna skaluje się niezależnie** — tylko `media` potrzebuje więcej zasobów CPU przy skokach ruchu związanego z przesyłaniem plików.
- **Aplikacja `auth` ma ustawione `critical: true`**; pozostałe zazwyczaj nie.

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

Użyj [presetu shared-session](../titan/modules/shared-session.md) zamiast implementować walidację tokenów, sesji i ról w każdym bootstrapie z osobna. Współdzielony adapter przestrzeni roboczej łączy wystawcę aplikacji, hierarchię ról oraz kanoniczny autorytet sesji. Autorytet ten jest właścicielem schematu kont i odczytuje bieżące uprawnienia w jednej spójnej migawce bazy danych. Pozostałe backendy wywołują go przez Netron, używając poświadczeń usługi ograniczonych do `sessions.resolve`.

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

Skonfiguruj limity czasu (deadlines) i czyszczenie cyklu życia dla klienta autorytetu. Wdróż jego punkt końcowy przed konsumentami i zapewnij nadmiarowych właścicieli dla wysokiej dostępności. Nieudane zapytanie do autorytetu odrzuca chroniony ruch kodem 503; buforowane uprawnienia nie mogą zamienić awarii w obejście kontroli dostępu. Pamięci podręczne podpisów pozostają niezależne od bieżących sprawdzeń sesji.

### Powiązanie tokena (`cnf.fp`) {#token-binding-cnffp}

Dzięki `cnfHmacSecret` token dostępowy można powiązać z aktywnym identyfikatorem tokena odświeżania (refresh token). Kanoniczny adapter zwraca ten identyfikator z tej samej migawki co sesję. Gdy identyfikator zniknie lub ulegnie zmianie, poprzednie potwierdzenie zostaje odrzucone. Tryb zgodności z rejestrem nie może zapewnić tej gwarancji dla starszych wpisów bez identyfikatora tokena odświeżania, a sam preset nigdy nie przepisuje wpisów rejestru.

## Uporządkowane uruchamianie za pomocą `dependsOn` {#ordered-startup-with-dependson}

Wyspecjalizowane aplikacje, które wymagają rozgrzanej aplikacji `auth` przed własnym startem:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Orkiestrator czeka, aż wszystkie aplikacje wymienione w `dependsOn[]` zgłoszą stan gotowości (healthy), zanim uruchomi daną aplikację. Podczas zamykania kolejność jest automatycznie odwracana.

## Dostrajanie `startupTimeout` dla poszczególnych aplikacji {#tuning-startuptimeout-per-app}

Domyślny 30-sekundowy limit czasu uruchamiania wystarcza dla większości aplikacji. Aplikacje inicjalizujące ciężkie zasoby potrzebują go więcej:

| Profil aplikacji | Typowy `startupTimeout` |
| ---------------- | ----------------------- |
| Zwykła usługa HTTP | 30 000 (domyślny) |
| Rozgrzewanie procesora obrazów + połączenie z S3 | 90 000 |
| Sprawdzenie połączenia RPC portfela blockchain + inicjalizacja | 120 000 |
| Rozgrzewanie sprzętowego dostawcy kryptografii | 300 000 |

Ustaw wartość dla każdej aplikacji w `IEcosystemAppEntry.startupTimeout`. Jeśli aplikacja przekroczy limit czasu bez zgłoszenia gotowości, nadzorca (supervisor) zalicza to jako nieudany start i stosuje politykę restartów.

## Procesy robocze wewnątrz aplikacji {#worker-processes-within-an-app}

`defineSystem` pozwala wydzielić procesy robocze (workery) jako osobne procesy wewnątrz tej samej aplikacji:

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

Wzorzec działania:
- Proces **http** wystawia publiczne API; nigdy nie blokuje pętli zdarzeń zadaniami obciążającymi CPU.
- Proces **image-transform** udostępnia `ImageTransformWorker` przez `@Service`; `http` korzysta z niego poprzez `topology.access`.
- Proces **thumbnail-generator** działa jako worker typu fire-and-forget — niska krytyczność, bez narzutu sondy zdrowia (health probe).

Rezultat: zadania obciążające CPU wykonują się poza pętlą zdarzeń obsługującą żądania, a restarty puli workerów nie wyłączają warstwy HTTP.

## Priorytet zamykania {#shutdown-priority}

Gdy demon zamyka aplikacje, najpierw zatrzymują się te o niższej wartości `shutdown.priority`, a później te o wyższej. Użyj tego, aby wygaszać aplikacje zgodnie z kolejnością zależności:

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

Heurystyka: aplikacja, która *zależy od* innej, powinna zamykać się **jako pierwsza**.

## Niestandardowa infrastruktura z wariantami `networkMode` {#custom-infrastructure-with-networkmode-variants}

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

Co to zapewnia:
- Stosy dev / test automatycznie otrzymują kontener Docker.
- Stosy produkcyjne wskazują na usługę bare-metal poprzez blok `bareMetal` + nadpisanie na poziomie konkretnego stosu.
- Przy starcie aplikacja otrzymuje dosłowne zmienne `SEARCH_URL=http://localhost:9200` oraz `SEARCH_API_KEY=<decrypted>`.
- `networkMode: 'cluster'` podmienia konfigurację Dockera, gdy stos ją zadeklaruje.

## Redis: jeden klient, wiele logicznych baz danych {#redis-one-client-many-logical-databases}

Unikaj uruchamiania wielu kontenerów Redis. Jedna instancja z nazwanymi klientami dla poszczególnych obszarów:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Skonfiguruj numery baz danych dla poszczególnych klientów w konfiguracji aplikacji:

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

Baza `sessions` jest celowo współdzielona przez wszystkie backendy w architekturze fan-out — każda aplikacja odczytuje dane z DB 0, aby walidować sesje.

→ Zalecany podział baz danych jest również opisany w [mapie modułów titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Dostrajanie transportu HTTP dla poszczególnych aplikacji {#per-app-http-transport-tuning}

Dostrajanie transportu HTTP na poziomie procesu w zależności od przypadku użycia:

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

Powszechna kolejność to `headersTimeout` > `keepAliveTimeout` > `requestTimeout`; jawne ustawienie wszystkich tych wartości jest bardziej niezawodne niż poleganie na ustawieniach domyślnych Node.

## Niestandardowe trasy HTTP obok RPC {#custom-http-routes-alongside-rpc}

Umieszczaj punkty końcowe inne niż RPC (serwowanie obiektów, strumieniowanie plików, transformacje obrazów, webhooki) razem z warstwą RPC:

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

**Pułapka bezpieczeństwa**: jeśli Twoja niestandardowa trasa omija sprawdzenie wymuszane przez warstwę RPC, tworzysz dwa poziomy dostępu. Powyższa trasa musi wywoływać tę samą bramkę `assertAccess('read')`, której używa ścieżka RPC. Nie pomijaj uwierzytelniania w niestandardowych trasach tylko dlatego, że warstwa RPC „zazwyczaj się tym zajmuje”.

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

Osobna metoda RPC dla administratora wywołuje `setAndReload(key, value)`, aby zaktualizować ustawienia w czasie działania; subskrybenci w tym samym procesie otrzymują powiadomienie za pośrednictwem `titan-events`.

Ten wzorzec służy do **ustawień logiki biznesowej**, a nie ciągów połączeniowych (connection strings) — te nadal należą do statycznej konfiguracji.

## Wczesne ładowanie (eager-loading) ciężkich usług {#eager-loading-heavy-services}

Niektóre usługi (klienci RPC sieci blockchain, dostawcy szyfrowania, moduły ładujące modele uczenia maszynowego) potrzebują kilku sekund na inicjalizację. Leniwe rozwiązywanie zależności sprawia, że pierwsze żądanie po starcie zawiesza się, czekając na ich gotowość. Załaduj je wcześniej w `afterCreate`:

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

Bez tego nadzorca zgłasza aplikację jako „gotową”, ale pierwsze żądanie użytkownika i tak ponosi koszt zimnego startu na ścieżce krytycznej.

## Odwrotne proxy z flagą trybu konserwacji w Redisie {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Brama sieciowa przed każdą aplikacją, którą można przełączyć w tryb konserwacji bez restartu:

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

`maintenance_check.lua` odczytuje flagę z Redisa i serwuje `maintenance.html`, jeśli jest ustawiona. Operatorzy przełączają flagę jednym poleceniem Redisa — bez restartu demona, bez zmian w DNS i bez rekonfiguracji load balancera.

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

W przypadku wrażliwych powierzchni operatorskich (aplikacja webowa, panel administracyjny) wystawiaj je pod adresem `.onion` — bez DNS, bez SNI i bez konieczności zarządzania publiczną terminacją TLS:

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

Adresy `.onion` są wyliczane z kluczy znajdujących się w trwałym wolumenie. Wyświetl je po inicjalizacji poleceniem `omnitron tor`.

Jest to udogodnienie warstwy kontrolnej dla rozproszonych zespołów — nie zastępuje ono właściwego RBAC. Obrona wielowarstwowa (defense in depth).

## Propagacja kontekstu RLS {#rls-context-propagation}

Każda aplikacja w architekturze fan-out ma ten sam wrapper uwierzytelniania:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Wrapper mapuje `authContext` z Netrona na zakres RLS w kysera przed każdym wywołaniem; polityki poziomu wiersza (row-level policies) w bazie danych widzą właściwe zmienne sesyjne `app.user_id` / `app.is_system` / `app.tenant_id`.

Nawet aplikacja `auth` korzysta z tego wrappera — jej własne zapytania do tabel `user_sessions` / `refresh_tokens` w równym stopniu zyskują na RLS.

## Konfiguracja aplikacji z nadpisywaniem przez zmienne środowiskowe {#per-app-config-with-env-override}

Wzorzec z dwoma źródłami sprawdza się niemal w każdej aplikacji:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

W `config/default.json`: wartości domyślne, reguły biznesowe, deklaratywne definicje infrastruktury. Zmienne środowiskowe nadpisują te ustawienia — służą do przekazywania sekretów, przełączników dla poszczególnych środowisk oraz wszelkich wartości, które nie mogą trafić do plików w repozytorium.

Prefiks ma znaczenie: `MEDIA_` dla `media`, `LEDGER_` dla `ledger` itd. Pozwala to uniknąć kolizji zmiennych środowiskowych między aplikacjami.

## Polityki restartów — oszczędnie używaj `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` oznacza „zabij całego demona, jeśli ta aplikacja ulegnie awarii więcej niż `maxRestarts` razy”. Zarezerwuj tę opcję dla **jednej** aplikacji, bez której cała reszta traci sens:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Jeśli oznaczysz wszystko jako krytyczne, pojedynczy błąd położy całego demona — łącznie z aplikacjami, które działały bez zarzutu.

## Workery: `critical: false` + dostrajanie health-checków {#workers-critical-false--health-check-tuning}

Podprocesy robocze (`captcha-generator`, `notification-worker`, `deposit-worker`) mają różne wymagania dotyczące kontroli stanu zdrowia:

| Typ workera | `critical` | `health.enabled` | Powód |
| ----------- | :--------: | :--------------: | ----- |
| Impulsowy / fire-and-forget | `false` | `false` | Brak zewnętrznej powierzchni do sondowania; wystarczy restart przez nadzorcę |
| Stały konsument (worker kolejki) | `false` | `true` (60 s) | Wykrywanie cichych zawieszeń; restart po awarii |
| Krytyczny potok (wpłaty, rozliczenia) | `false` | `true` (30 s) | Częstsze sondowanie; szybsze odzyskiwanie sprawności |

Sondy zdrowia dla poszczególnych workerów działają wewnątrz procesu workera — ustaw `health.enabled: false` dla workerów bez wiarygodnego sygnału zdrowia, aby zaoszczędzić narzut sondowania.

## Punkt odniesienia dla monitoringu i nadzoru {#monitoring--supervision-baseline}

Ten sam blok nadzoru pasuje do ok. 90% wdrożeń:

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

Dostrajaj od tego poziomu:
- **`maxRestarts: 5 / 60s`** sprawdza się w większości przypadków. Zwiększ dla bardziej niestabilnych obciążeń, zmniejsz w środowisku deweloperskim podatnym na błędy.
- **`backoff.max: 30_000`** ogranicza opóźnienie restartu do 30 s — powyżej tej granicy dłuższe czekanie przestaje pomagać (problem u podstaw nie jest przejściowy).
- **`healthCheck.interval: 15_000`** — co 15 s. Zmniejsz, jeśli potrzebujesz szybszego przełączania awaryjnego (failover); kosztem jest głównie narzut RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB retencji logów na aplikację. Dostosuj do dostępnego budżetu dyskowego.

## Tryb deweloperski bez niespodzianek {#dev-mode-without-surprises}

Dla wygody pracy w trybie dev:

```typescript
dev: {
  logLevel:   'debug',
  sourceMaps: true,
},
```

na poziomie aplikacji — odczytywane przez `omnitron up` (który domyślnie obserwuje pliki na stosach dev; przekaż `--no-watch`, aby to wyłączyć). Dodatkowo `watch: { directory: './apps/X' }` dla każdej aplikacji na poziomie ekosystemu na potrzeby HMR.

Nie obserwuj `node_modules`, `dist` ani żadnych katalogów z wynikami testów — domyślne wykluczenia obserwatora plików obejmują najpopularniejsze z nich, ale w razie potrzeby rozszerz `watch.ignore`.

## Jak to wygląda w większej skali {#what-this-looks-like-at-scale}

Pięć aplikacji + jeden gateway + Postgres + Redis + pamięć zgodna z S3 + jeden dedykowany demon blockchaina = około 12 nadzorowanych procesów na pojedynczym węźle. Zużycie pamięci przez demona utrzymuje się poniżej ~50 MB; każda aplikacja dokłada własne ~50–150 MB w zależności od tego, co ładuje. Pamięć operatora:

| Budżet pamięci | Co działa |
| -------------- | --------- |
| 1 GB | Demon + 3-4 lekkie aplikacje (maszyna wirtualna dev) |
| 4 GB | Demon + 5 aplikacji + Postgres + Redis (jednowęzłowe środowisko dev) |
| 8 GB | Wszystko powyższe + pamięć zgodna z S3 + demony blockchaina |
| 16 GB+ | Jednowęzłowe środowisko testowe zbliżone do produkcyjnego |

CPU: w stanie bezczynności każda aplikacja zużywa niemal zero zasobów; skoki zużycia podążają za obciążeniem. Najwięcej CPU pod dużym ruchem zużywa zazwyczaj gateway (Lua + nginx).

## Kiedy taki model podziału (fan-out) się nie sprawdza {#when-this-fan-out-shape-is-wrong}

- **Jeden najemca (tenant), jedna domena odpowiedzialności.** Nie dziel aplikacji dla samej zasady podziału; jedna aplikacja z wieloma procesami `IProcessEntry` bywa znacznie bardziej przejrzysta.
- **Brak wspólnej domeny tożsamości.** Jeśli domena uwierzytelniania rzeczywiście różni się między usługami, rozdziel je całkowicie (osobne demony / bazy danych / instancje Redis).
- **Wymóg ścisłej izolacji.** Jeśli wymagania zgodności (compliance) stanowią, że „dane najemcy A nigdy nie mogą znajdować się obok danych najemcy B”, wdrożenia per najemca mogą sprawdzić się lepiej niż jedno wdrożenie współdzielone.
- **Wymagany czas zimnego wdrożenia < 100 ms.** Uruchamianie wielu aplikacji trwa dłużej. W takim przypadku pojedyncza binarka może być lepszym wyborem.

## Zobacz także {#see-also}

- [Konfiguracja](./configuration.md) — opis każdego z powyższych pól
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig` oraz `IServiceRequirement`
- [Klaster i flota](./cluster.md) — gdy pojedynczy węzeł przestaje wystarczać
- [Obserwowalność](./observability.md) — podstawy nadzoru nad procesami
- [Architektura](./architecture.md) — gdzie znajduje się każdy z elementów
