---
sidebar_position: 12
id: "pl/omnitron/best-practices"
slug: "/pl/docs/omnitron/best-practices"
title: "Dobre praktyki produkcyjne"
description: "Wzorce sprawdzone w rzeczywistych wdrożeniach wieloaplikacyjnych Omnitron."
locale: "pl"
canonicalId: "omnitron/best-practices"
canonicalSha256: "e6aa213145d8a31e"
---

# Dobre praktyki produkcyjne {#production-best-practices}

Działający wieloaplikacyjny ekosystem Omnitron wygląda zupełnie inaczej
niż podstawowy przykład `defineSystem` typu „hello-world”. Na tej stronie zebrano
wzorce wyłaniające się przy równoczesnym uruchamianiu kilku aplikacji — współdzielone
uwierzytelnianie, uporządkowane uruchamianie, własna infrastruktura, kolejność
łagodnego zamykania, integracja z bramką oraz kilka praktycznych decyzji
projektowych, które decydują o tym, czy system „po prostu wstaje”, czy „stabilnie działa”.

W każdym przykładzie użyto ogólnych nazw zastępczych (`auth`, `ledger`,
`media`, `realtime`, `analytics`). Zastąp je nazwami dopasowanymi
do Twojej domeny.

## Architektura fan-out z pięcioma aplikacjami {#the-five-app-fan-out}

Typowy układ produkcyjny: **jedna aplikacja odpowiada za tożsamość**; **N
wyspecjalizowanych aplikacji deleguje uwierzytelnianie z powrotem do niej** poprzez
współdzielony JWT. Każda wyspecjalizowana aplikacja posiada własną warstwę danych (bazę danych,
kolejkę, demona blockchain, magazyn obiektów, webSockety), ale ufa
centralnemu modułowi uwierzytelniania.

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

- **Jeden klucz podpisujący**, jeden format JWT — `auth` wystawia tokeny; pozostali
  je weryfikują.
- **Unieważnianie sesji jest natychmiastowe**, ponieważ każdy backend sprawdza
  rejestr sesji w Redisie przy każdym wywołaniu.
- **Każda wyspecjalizowana aplikacja skaluje się niezależnie** — tylko `media` potrzebuje
  więcej CPU podczas szczytów przesyłania plików.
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

Użyj [predefiniowanego modułu shared-session](../titan/modules/shared-session.md) zamiast
implementować walidację tokenów, sesji i ról w każdym bootstrapie z osobna. Współdzielony
adapter przestrzeni roboczej spina wystawcę aplikacji, hierarchię ról oraz kanoniczny
autorytet sesji. Autorytet jest właścicielem schematu kont i odczytuje bieżące uprawnienia
w jednej spójnej migawce bazy danych. Pozostałe backendy wywołują go przez Netron
z użyciem poświadczeń usługi ograniczonych do `sessions.resolve`.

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

Skonfiguruj limity czasu (deadlines) oraz czyszczenie cyklu życia dla klienta autorytetu. Wdróż jego
punkt końcowy przed konsumentami i zapewnij nadmiarowych właścicieli dla wysokiej dostępności.
Nieudane zapytanie do autorytetu odrzuca chroniony ruch kodem 503; buforowane uprawnienia
nie mogą zamieniać awarii w obejście kontroli dostępu. Pamięci podręczne podpisów pozostają
niezależne od bieżących sprawdzeń sesji.

### Powiązanie tokena (`cnf.fp`) {#token-binding-cnffp}

Z parametrem `cnfHmacSecret` token dostępowy może zostać powiązany z identyfikatorem aktywnego tokena odświeżania (refresh token).
Kanoniczny adapter zwraca ten identyfikator z tej samej migawki co sesję.
Gdy zniknie lub ulegnie zmianie, poprzednie potwierdzenie jest odrzucane. Tryb kompatybilności
rejestru nie zapewnia tej gwarancji dla starszych wpisów pozbawionych
identyfikatora tokena odświeżania, a sam moduł nigdy samodzielnie nie przepisuje wpisów rejestru.

## Uporządkowane uruchamianie z `dependsOn` {#ordered-startup-with-dependson}

Wyspecjalizowane aplikacje, które przed startem wymagają gotowej aplikacji `auth`:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Orkiestrator czeka, aż wszystkie aplikacje z `dependsOn[]` zgłoszą
gotowość (healthy), zanim uruchomi daną aplikację. Zamykanie automatycznie odwraca tę kolejność.

## Dostrajanie `startupTimeout` dla poszczególnych aplikacji {#tuning-startuptimeout-per-app}

Procesy potomne w trybie bootstrap mają domyślny limit czasu uruchamiania 60 s (`60_000` ms)
(klasyczne aplikacje typu `script` mają domyślnie 30 s / `30_000` ms). Aplikacje
inicjalizujące ciężkie zasoby potrzebują więcej czasu:

| Profil aplikacji | Typowy `startupTimeout` |
| ----------- | ----------------------- |
| Zwykła usługa HTTP | 60 000 (domyślny dla bootstrap; 30 000 klasyczny) |
| Rozgrzewanie procesora obrazów + połączenie z S3 | 90 000 |
| Weryfikacja połączenia RPC portfela blockchain + bootstrapping | 120 000 |
| Rozgrzewanie sprzętowego dostawcy kryptografii | 300 000 |

Ustawiaj osobno dla każdej aplikacji w `IEcosystemAppEntry.startupTimeout`. Jeśli aplikacja
przekroczy limit czasu bez zgłoszenia gotowości, nadzorca (supervisor) zalicza
to jako nieudany start i stosuje politykę restartu.

## Procesy robocze wewnątrz aplikacji {#worker-processes-within-an-app}

`defineSystem` pozwala wydzielić workery jako osobne procesy
wewnątrz tej samej aplikacji:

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
- Proces **http** wystawia publiczne API; nigdy nie blokuje pętli zdarzeń
  zadaniami obciążającymi CPU.
- Proces **image-transform** wystawia `ImageTransformWorker` przez
  `@Service`; `http` korzysta z niego przez `topology.access`.
- **thumbnail-generator** działa jako worker typu fire-and-forget — niska
  krytyczność, brak narzutu związanego z sondami stanu.

Efekt: zadania obciążające CPU wykonują się poza pętlą zdarzeń obsługującą żądania;
restarty puli workerów nie powodują niedostępności warstwy HTTP.

## Priorytet zamykania {#shutdown-priority}

Gdy demon zamyka aplikacje (`stopAll()`), kolejność zamykania jest
wyznaczana wyłącznie na podstawie odwróconego grafu `dependsOn` (`resolveShutdownOrder`) — aplikacja,
która *zależy od* innej, zatrzymuje się jako **pierwsza**. (`IAppDefinition.shutdown.priority`
jest akceptowane i ma wartość domyślną w `defineSystem()`, ale nie jest odczytywane przez `stopAll()`.)
Deklaruj `dependsOn` w `omnitron.config.ts`, aby sterować kolejnością opróżniania ruchu, i zachowaj
`shutdown.timeout` / `shutdown.drainConnections` w `defineSystem` do łagodnego zamykania
poszczególnych aplikacji:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Reguła praktyczna: aplikacja, która *zależy od* innej, deklaruje ją w `dependsOn`, dzięki czemu
uruchamia się **po** swojej zależności i zatrzymuje się **przed** nią.

## Własna infrastruktura z wariantami `networkMode` {#custom-infrastructure-with-networkmode-variants}

Gdy aplikacja potrzebuje usługi nieobjętej gotowymi modułami (wyszukiwarki,
demona blockchain, niestandardowego brokera kolejek), zadeklaruj ją
w pliku `config/default.json` aplikacji w sekcji `omnitron.infrastructure`:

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
- Stosy deweloperskie i testowe automatycznie otrzymują kontener Docker.
- Stosy produkcyjne wskazują na usługę bare-metal poprzez
  blok `bareMetal` + nadpisanie dla konkretnego stosu.
- Aplikacja otrzymuje przy starcie dosłowne zmienne `SEARCH_URL=http://localhost:9200`
  oraz `SEARCH_API_KEY=<decrypted>`.
- `networkMode: 'cluster'` podmienia konfigurację Dockera, gdy stos
  ją zadeklaruje.

## Redis: jeden klient, wiele logicznych baz danych {#redis-one-client-many-logical-databases}

Unikaj uruchamiania wielu kontenerów Redisa. Jedna instancja z
nazwanymi klientami dla poszczególnych obszarów:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Skonfiguruj bazy danych dla poszczególnych klientów w konfiguracji aplikacji:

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

Klient `sessions` jest celowo współdzielony między wszystkimi backendami w
architekturze fan-out — każda aplikacja odczytuje z DB 0, aby weryfikować
sesje.

→ Zalecany podział baz danych jest również opisany w
[mapie modułów titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Dostrajanie transportu HTTP dla poszczególnych aplikacji {#per-app-http-transport-tuning}

Dostosowanie transportu HTTP dla każdego procesu według przypadku użycia:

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

Kolejność headers-timeout > keep-alive-timeout > request-timeout to
powszechnie stosowany układ; jawne ustawienie wszystkich wartości jest bardziej niezawodne
niż poleganie na ustawieniach domyślnych Node.

## Własne trasy HTTP obok RPC {#custom-http-routes-alongside-rpc}

Umieszczaj punkty końcowe niebędące RPC (udostępnianie obiektów, strumieniowanie plików,
przekształcanie obrazów, webhooki) obok powierzchni RPC:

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

**Pułapka bezpieczeństwa**: jeśli Twoja własna trasa omija sprawdzenie, które
wymusza warstwa RPC, tworzysz dwa poziomy dostępu. Powyższa trasa
musi wywoływać tę samą bramkę `assertAccess('read')`, której używa ścieżka
RPC. Nie pomijaj uwierzytelniania we własnych trasach tylko dlatego, że
warstwa RPC „zazwyczaj się tym zajmuje”.

## Ustawienia czasu wykonania przeładowywane na gorąco {#hot-reloadable-runtime-settings}

W przypadku ustawień, które powinny zmieniać się bez restartu (stawka prowizji,
flagi funkcji, reguły biznesowe), przechowuj je w
bazie danych i ładuj podczas rozruchu:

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

Osobna metoda RPC administratora wywołuje `setAndReload(key, value)`, aby
zaktualizować ustawienia w czasie działania; subskrybenci w procesie otrzymują powiadomienie przez
`titan-events`.

Ten wzorzec służy do **ustawień logiki biznesowej**, a nie ciągów połączeń (connection strings)
— te nadal należą do statycznej konfiguracji.

## Zachłanne ładowanie ciężkich usług {#eager-loading-heavy-services}

Inicjalizacja niektórych usług (klientów RPC blockchain, dostawców szyfrowania,
modułów ładujących modele uczenia maszynowego) zajmuje kilka sekund.
Leniwe rozwiązywanie (lazy resolution) oznacza, że pierwsze żądanie po starcie zawiesza się,
czekając na nie. Ładuj je zachłannie (eager-load) w `afterCreate`:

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

Bez tego nadzorca zgłasza aplikację jako „ready”, ale
pierwsze żądanie użytkownika i tak ponosi koszt zimnego startu na
ścieżce krytycznej.

## Odwrotne proxy z flagą trybu serwisowego w Redisie {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Bramka przed każdą aplikacją, którą można przełączyć w
tryb serwisowy bez restartu:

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

`maintenance_check.lua` odczytuje flagę z Redisa i serwuje
`maintenance.html`, jeśli jest ustawiona. Operatorzy przełączają flagę jednym
poleceniem Redisa — bez restartu demona, zmian DNS ani rekonfiguracji
load balancera.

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

Skonfiguruj bramkę OpenResty jako gotowy moduł w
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

## Ukryta usługa Tor dla konsoli operatorskiej {#tor-hidden-service-for-operator-console}

W przypadku wrażliwych powierzchni operatorskich (aplikacji webowej, portalu administracyjnego)
wystaw je pod adresem `.onion` — bez DNS, bez SNI i bez konieczności zarządzania
publiczną terminacją TLS:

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

Adresy `.onion` są wyprowadzane z kluczy na trwałym
wolumenie. Wyświetl je po bootstrapie za pomocą `omnitron tor`.

Jest to udogodnienie warstwy kontrolnej dla rozproszonych zespołów — a nie
zamiennik właściwego RBAC. Obrona w głąb (defense in depth).

## Propagacja kontekstu RLS {#rls-context-propagation}

Każda aplikacja w architekturze fan-out ma ten sam wrapper uwierzytelniania:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Wrapper mapuje `authContext` z Netrona na zakres RLS w kysera
przed każdym wywołaniem; polityki poziomu wiersza (row-level policies) w bazie danych
widzą właściwe zmienne sesyjne `app.user_id` / `app.is_system` / `app.tenant_id`.

Nawet aplikacja `auth` używa tego wrappera — jej własne zapytania do
`user_sessions` / `refresh_tokens` korzystają z RLS w równym stopniu.

## Konfiguracja aplikacji z nadpisywaniem zmiennymi środowiskowymi {#per-app-config-with-env-override}

Wzorzec oparty na dwóch źródłach sprawdza się w niemal każdej aplikacji:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

W `config/default.json`: wartości domyślne, reguły biznesowe, deklaratywne
definicje infrastruktury. Zmienne środowiskowe nadpisują te wartości — służą do
sekretów, przełączników specyficznych dla środowiska i wszelkich danych, które nie mogą
znaleźć się w plikach zatwierdzonych w repozytorium.

Prefiks ma znaczenie: `MEDIA_` dla `media`, `LEDGER_` dla `ledger` itd.
Zapobiega to kolizjom zmiennych środowiskowych między aplikacjami.

## Polityki restartu — oszczędne używanie `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` oznacza: „jeśli proces ulegnie awarii częściej niż `maxRestarts`, oznacz
aplikację jako `crashed`, eskaluj jej nadzorcę (wycofując siostrzane procesy potomne przy
`one_for_all` / `rest_for_one`) i wyemituj `app:escalated`” — **nie**
zatrzymuje to demona Omnitron ani niepowiązanych aplikacji. Zarezerwuj tę opcję dla
głównej aplikacji lub procesu, którego brak unieważnia cały jego stos:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Jeśli oznaczysz wszystko jako krytyczne, każda wyczerpana pętla restartów eskaluje
całą aplikację (i zamyka siostrzane procesy potomne w tym samym nadzorcy),
nawet gdy zawiódł jedynie nieistotny worker.

## Workery: `critical: false` + dostrajanie kontroli stanu {#workers-critical-false--health-check-tuning}

Podprocesy robocze (`captcha-generator`, `notification-worker`,
`deposit-worker`) mają różne wymagania dotyczące kontroli stanu (health-check):

| Typ workera | `critical` | `health.enabled` | Powód |
| ----------- | :--------: | :--------------: | ------ |
| Zadania krótkotrwałe / fire-and-forget | `false` | `false` | Brak zewnętrznej powierzchni do sondowania; restart przez nadzorcę wystarcza |
| Stały konsument (worker kolejki) | `false` | `true` (60 s) | Wykrywanie cichych zacięć; restart w razie awarii |
| Krytyczny potok (wpłaty, rozliczenia) | `false` | `true` (30 s) | Częstsze sondy; szybsze odzyskiwanie |

Sondy stanu dla każdego workera działają wewnątrz procesu workera — ustaw
`health.enabled: false` dla workerów bez wiarygodnego sygnału
stanu, aby zaoszczędzić narzut sondowania.

## Punkt wyjścia dla monitoringu i nadzoru {#monitoring--supervision-baseline}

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

Dostrajaj na podstawie tych wartości:
- **`maxRestarts: 5 / 60s`** wystarcza w większości przypadków. Zwiększ przy bardziej niestabilnych
  obciążeniach, zmniejsz podczas prac rozwojowych podatnych na awarie.
- **`backoff.max: 30_000`** ogranicza opóźnienie restartu do 30 s —
  powyżej tej wartości dłuższe czekanie przestaje pomagać (przyczyna problemu
  nie jest przejściowa).
- **`healthCheck.interval: 15_000`** — co 15 s. Zmniejsz, jeśli
  potrzebujesz szybszego przełączania awaryjnego (failover); kosztem jest głównie narzut RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB retencji logów
  na aplikację. Dostosuj do budżetu dyskowego.

## Tryb deweloperski bez niespodzianek {#dev-mode-without-surprises}

Aby włączyć szczegółowe logowanie podczas lokalnego rozwoju, ustaw `stacks.dev.settings.logLevel`
w pliku `omnitron.config.ts` (lub `observability: { logging: { level: 'debug' } }`
wewnątrz `defineSystem` aplikacji — w `IAppDefinition` ani `IEcosystemAppEntry` nie ma bloku
`dev: { logLevel, sourceMaps }`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

na poziomie aplikacji — zostanie to wykryte przez `omnitron up` (który domyślnie obserwuje pliki
w stosach deweloperskich; podaj `--no-watch`, aby wyłączyć). Dodatkowo ustaw
`watch: { directory: './apps/X' }` dla każdej aplikacji na poziomie ekosystemu,
aby korzystać z HMR.

Nie obserwuj katalogów `node_modules`, `dist` ani żadnych katalogów z wynikami testów
— domyślne reguły ignorowania obserwatora plików obejmują typowe lokalizacje, ale w razie potrzeby
rozszerz `watch.ignore`.

## Jak to wygląda w skali {#what-this-looks-like-at-scale}

Pięć aplikacji + jedna bramka + Postgres + Redis + magazyn danych kompatybilny z S3
+ jeden niestandardowy demon blockchainowy = około 12 nadzorowanych procesów
na jednym węźle. Zużycie pamięci przez demona utrzymuje się poniżej ~50 MB;
każda aplikacja dokłada własne ~50–150 MB w zależności od tego, co ładuje. Pamięć operatora:

| Budżet pamięci | Co działa |
| -------------- | --------- |
| 1 GB | Demon + 3-4 lekkie aplikacje (maszyna wirtualna dev) |
| 4 GB | Demon + 5 aplikacji + Postgres + Redis (jednowęzłowe środowisko dev) |
| 8 GB | Wszystko powyższe + magazyn kompatybilny z S3 + demony blockchainowe |
| 16 GB+ | Jednowęzłowe środowisko testowe zbliżone do produkcyjnego |

CPU: w spoczynku każda aplikacja zużywa niemal zero zasobów; skoki podążają za obciążeniem.
Największym konsumentem CPU przy dużym ruchu jest zazwyczaj bramka (Lua + nginx).

## Kiedy taki podział (fan-out) się nie sprawdza {#when-this-fan-out-shape-is-wrong}

- **Jeden najemca (single tenant), jedna odpowiedzialność.** Nie dziel kodu
  wyłącznie dla samego dzielenia; jedna aplikacja z wieloma procesami `IProcessEntry`
  jest często czystszym rozwiązaniem.
- **Brak wspólnej domeny tożsamości.** Jeśli domena uwierzytelniania faktycznie
  różni się między usługami, rozdziel je całkowicie (osobne demony /
  bazy danych / instancje Redis).
- **Wymóg ścisłej izolacji.** Jeśli wymóg zgodności stanowi, że „dane najemcy A
  nigdy nie mogą znajdować się obok danych najemcy B”, osobne wdrożenia per najemca
  mogą okazać się lepsze niż jedno współdzielone.
- **Potrzebujesz wdrożenia typu cold deploy poniżej 100 ms.** Uruchamianie wielu aplikacji
  trwa dłużej. Pojedyncza binarka może tu wygrać.

## Zobacz także {#see-also}

- [Konfiguracja](./configuration.md) — opis każdego pola użytego powyżej
- [Infrastruktura](./infrastructure.md) — szczegółowe omówienie `OmnitronAppConfig` i `IServiceRequirement`
- [Klaster + Flota](./cluster.md) — gdy jeden węzeł przestaje wystarczać
- [Obserwowalność](./observability.md) — podstawy nadzoru nad procesami
- [Architektura](./architecture.md) — gdzie znajduje się każdy element
