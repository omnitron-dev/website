---
sidebar_position: 12
id: "it/omnitron/best-practices"
slug: "/it/docs/omnitron/best-practices"
title: "Best practice per la produzione"
description: "Pattern collaudati in deployment Omnitron reali multi-app."
locale: "it"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# Best practice per la produzione {#production-best-practices}

Un ecosistema Omnitron multi-app funzionante appare decisamente diverso
rispetto a un `defineSystem` "hello-world". Questa pagina raccoglie i
pattern che emergono quando si eseguono più app insieme — autenticazione
condivisa, avvio ordinato, infrastruttura personalizzata, ordinamento dello
spegnimento controllato, integrazione del gateway e quella mezza dozzina di
scelte pratiche che fanno la differenza tra "si avvia" e "rimane attivo".

Ogni esempio utilizza nomi segnaposto generici (`auth`, `ledger`,
`media`, `realtime`, `analytics`). Sostituisci i nomi più adatti al
tuo dominio.

## Il fan-out a cinque app {#the-five-app-fan-out}

Una configurazione di produzione comune: **un'app gestisce l'identità**; **N
app specialistiche delegano l'autenticazione a essa** tramite un
JWT condiviso. Ogni app specialistica possiede il proprio data plane (database,
coda, daemon blockchain, object store, WebSocket) ma si fida
dell'autenticazione centrale.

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

Proprietà di questa architettura:

- **Una sola chiave di firma**, un solo formato JWT — `auth` emette; tutti gli
  altri verificano.
- **La revoca delle sessioni è istantanea** perché ogni backend controlla
  il registro delle sessioni su Redis a ogni chiamata.
- **Ogni app specialistica scala in modo indipendente** — solo `media` ha bisogno di
  più CPU quando il traffico dei caricamenti aumenta.
- **L'app `auth` ha `critical: true`**; le altre di solito no.

Un file `omnitron.config.ts` minimale per questa architettura:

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

## Autenticazione condivisa tra le app {#shared-authentication-across-apps}

Usa il [preset shared-session](../titan/modules/shared-session.md) invece di
implementare la validazione di token, sessioni e ruoli in ogni bootstrap. Un adapter
di workspace condiviso collega l'issuer dell'applicazione, la gerarchia dei ruoli e l'autorità
canonica di sessione. L'autorità possiede lo schema degli account e legge le autorizzazioni correnti
in un singolo snapshot coerente del database. Gli altri backend la chiamano tramite Netron
con una credenziale di servizio limitata a `sessions.resolve`.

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

Configura le deadline e la pulizia del ciclo di vita per il client dell'autorità. Distribuisci il suo
endpoint prima dei consumer e predisponi owner ridondanti per l'alta disponibilità.
Una ricerca fallita presso l'autorità rifiuta il traffico protetto con 503; le autorizzazioni in cache
non devono trasformare un'interruzione in un bypass dei permessi. Le cache delle firme rimangono
indipendenti dai controlli sulle sessioni attive.

### Binding del token (`cnf.fp`) {#token-binding-cnffp}

Con `cnfHmacSecret`, un access token può essere vincolato all'ID del refresh token attivo.
L'adapter canonico restituisce quell'ID dallo stesso snapshot della sessione.
Quando scompare o cambia, la conferma precedente viene rifiutata. La modalità di compatibilità
del registro non può fornire questa garanzia per le voci legacy prive di un ID di
refresh token, e il preset non riscrive mai direttamente le voci del registro.

## Avvio ordinato con `dependsOn` {#ordered-startup-with-dependson}

App specialistiche che richiedono che l'app `auth` sia pronta prima di avviarsi:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

L'orchestratore attende che tutte le voci in `dependsOn[]` di un'app segnalino
uno stato sano prima di avviarla. Lo spegnimento inverte l'ordine
automaticamente.

## Ottimizzazione di `startupTimeout` per app {#tuning-startuptimeout-per-app}

I processi figli in modalità bootstrap hanno come valore predefinito un timeout di avvio di 60 s (`60_000` ms)
(le app `script` classiche hanno come valore predefinito 30 s / `30_000` ms). Le app
che inizializzano risorse pesanti necessitano di più tempo:

| Profilo dell'app | `startupTimeout` tipico |
| ----------- | ----------------------- |
| Servizio HTTP semplice | 60 000 (predefinito bootstrap; 30 000 classico) |
| Warm-up del processore immagini + connessione S3 | 90 000 |
| Verifica connessione RPC del wallet blockchain + bootstrapping | 120 000 |
| Warm-up del provider crittografico hardware | 300 000 |

Impostalo per ciascuna app in `IEcosystemAppEntry.startupTimeout`. Se un'app
raggiunge il timeout senza segnalare di essere pronta, il supervisore lo conta
come avvio fallito e applica la policy di riavvio.

## Processi worker all'interno di un'app {#worker-processes-within-an-app}

`defineSystem` ti permette di distribuire i worker come processi separati
all'interno della stessa app:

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

Il pattern:
- Il processo **http** espone l'API pubblica; non blocca mai l'event
  loop con lavoro CPU-bound.
- Il processo **image-transform** espone `ImageTransformWorker` tramite
  `@Service`; `http` lo consuma tramite `topology.access`.
- **thumbnail-generator** viene eseguito come worker fire-and-forget — bassa
  criticità, nessun overhead per i probe di integrità.

Risultato: il lavoro CPU-bound avviene fuori dall'event loop delle richieste;
i riavvii del pool di worker non abbattono la superficie HTTP.

## Priorità di spegnimento {#shutdown-priority}

Quando il daemon arresta le applicazioni (`stopAll()`), l'ordine di spegnimento è
regolato esclusivamente dal grafo `dependsOn` inverso (`resolveShutdownOrder`) — un'app
che *dipende da* un'altra si ferma **per prima**. (`IAppDefinition.shutdown.priority`
viene accettata e inizializzata con valore predefinito da `defineSystem()`, ma non viene letta da `stopAll()`.)
Dichiara `dependsOn` in `omnitron.config.ts` per controllare l'ordine di drenaggio e mantieni
`shutdown.timeout` / `shutdown.drainConnections` su `defineSystem` per il drenaggio
controllato per singola app:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Euristica: un'app che *dipende da* un'altra la dichiara in `dependsOn` in modo da
avviarsi **dopo** e fermarsi **prima** della propria dipendenza.

## Infrastruttura personalizzata con varianti di `networkMode` {#custom-infrastructure-with-networkmode-variants}

Quando un'app necessita di un servizio non coperto dai preset (un motore
di ricerca, un daemon blockchain, un broker di code personalizzato), dichiaralo
nel file `config/default.json` dell'app sotto `omnitron.infrastructure`:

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

Cosa offre questo approccio:
- Gli stack dev / test ottengono automaticamente il container Docker.
- Gli stack di produzione puntano al servizio bare-metal tramite il
  blocco `bareMetal` + override per singolo stack.
- L'app riceve letteralmente `SEARCH_URL=http://localhost:9200`
  e `SEARCH_API_KEY=<decrypted>` all'avvio.
- `networkMode: 'cluster'` sostituisce la configurazione Docker quando uno stack
  lo dichiara.

## Redis: un client, molti database logici {#redis-one-client-many-logical-databases}

Evita di eseguire più container Redis. Una sola istanza con
client con nome dedicati per ogni ambito:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Configura i DB per ciascun client nella configurazione dell'app:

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

`sessions` è intenzionalmente condiviso tra tutti i backend nell'architettura
fan-out — ogni app legge dal DB 0 per validare le
sessioni.

→ La suddivisione consigliata dei DB è documentata anche nella
[mappa dei moduli di titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Ottimizzazione del trasporto HTTP per app {#per-app-http-transport-tuning}

Ottimizzazione del trasporto HTTP per processo in base al caso d'uso:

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

`headersTimeout` > `keepAliveTimeout` > `requestTimeout` è
l'ordinamento comune; impostarli tutti esplicitamente è più affidabile
che affidarsi ai valori predefiniti di Node.

## Route HTTP personalizzate accanto a RPC {#custom-http-routes-alongside-rpc}

Posiziona gli endpoint non-RPC (distribuzione di oggetti, streaming di file,
trasformazione di immagini, webhook) insieme alla superficie RPC:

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

**Trappola di sicurezza**: se la tua route personalizzata aggira un controllo che
la superficie RPC impone, ti ritrovi con due livelli di accesso. La route
sopra deve chiamare lo stesso gate `assertAccess('read')` usato dal percorso
RPC. Non saltare l'autenticazione nelle route personalizzate solo perché il
livello RPC "di solito se ne occupa".

## Impostazioni di runtime ricaricabili a caldo {#hot-reloadable-runtime-settings}

Per le impostazioni che devono cambiare senza riavvio (aliquote di commissione,
feature flag, regole di business), archiviale nel
database e caricale all'avvio:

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

Un metodo RPC amministrativo separato chiama `setAndReload(key, value)` per
aggiornare a runtime; i subscriber in-process ricevono la notifica tramite
`titan-events`.

Questo pattern è pensato per le **impostazioni di logica di business**, non per le stringhe
di connessione — quelle appartengono ancora alla configurazione statica.

## Caricamento eager dei servizi pesanti {#eager-loading-heavy-services}

Alcuni servizi (client RPC blockchain, provider di crittografia,
loader di modelli di machine learning) impiegano secondi per inizializzarsi.
La risoluzione lazy fa sì che la prima richiesta dopo l'avvio resti bloccata
in attesa di tali servizi. Caricali in modalità eager in `afterCreate`:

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

Senza questo accorgimento, il supervisore segnala l'app come "pronta" ma la
prima richiesta dell'utente paga comunque il costo del cold start su un
percorso critico.

## Reverse proxy con flag della modalità di manutenzione in Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Un gateway davanti a ogni app che può essere impostato in
modalità di manutenzione senza riavvio:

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

`maintenance_check.lua` legge un flag da Redis e serve
`maintenance.html` se impostato. Gli operatori attivano il flag con un solo
comando Redis — nessun riavvio del daemon, nessuna modifica DNS, nessuna riconfigurazione
del LB.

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

Configura il gateway OpenResty come preset sotto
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

## Servizio nascosto Tor per la console operatore {#tor-hidden-service-for-operator-console}

Per le superfici operative sensibili (la webapp, un portale di amministrazione),
esponile su un indirizzo `.onion` — nessun DNS, nessun SNI, nessuna terminazione
TLS pubblica da gestire:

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

Gli indirizzi `.onion` derivano da chiavi presenti in un volume
persistente. Stampali dopo il bootstrap con `omnitron tor`.

Questa è una comodità per il control plane rivolta a team distribuiti — non un
sostituto di un RBAC adeguato. Difesa in profondità.

## Propagazione del contesto RLS {#rls-context-propagation}

Ogni app nel fan-out ha lo stesso wrapper di autenticazione:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Il wrapper mappa `authContext` di Netron in uno scope RLS di
kysera prima di ogni invocazione; le policy a livello di riga nel database
vedono le variabili di sessione `app.user_id` / `app.is_system` / `app.tenant_id`
corrette.

Anche l'app `auth` usa questo wrapper — le sue stesse query su
`user_sessions` / `refresh_tokens` beneficiano allo stesso modo dell'RLS.

## Configurazione per app con override tramite variabili d'ambiente {#per-app-config-with-env-override}

Un pattern a due sorgenti funziona per quasi tutte le app:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

In `config/default.json`: valori predefiniti, regole di business, dichiarazioni
infrastrutturali dichiarative. Le variabili d'ambiente sovrascrivono — usate per
segreti, toggle per ambiente e qualsiasi valore che non debba
comparire nei file committati.

Il prefisso conta: `MEDIA_` per media, `LEDGER_` per ledger, ecc.
Evita collisioni tra variabili d'ambiente di app diverse.

## Policy di riavvio — usare `critical` con parsimonia {#restart-policies--be-sparing-with-critical}

`critical: true` significa "termina l'intero daemon se questo va in crash
oltre `maxRestarts`". Riservato all'**unica** app la cui
assenza rende inutili tutte le altre:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Se contrassegni tutto come critico, un qualsiasi singolo bug abbatte l'intero
daemon — incluse le app che stavano funzionando correttamente.

## Worker: `critical: false` + ottimizzazione degli health check {#workers-critical-false--health-check-tuning}

I sottoprocessi worker (`captcha-generator`, `notification-worker`,
`deposit-worker`) hanno esigenze diverse per gli health check:

| Tipo di worker | `critical` | `health.enabled` | Motivo |
| ----------- | :--------: | :--------------: | ------ |
| Burst / fire-and-forget | `false` | `false` | Nessuna superficie esterna da sondare; il riavvio del supervisore è sufficiente |
| Consumer costante (queue worker) | `false` | `true` (60 s) | Rileva blocchi silenziosi; riavvia in caso di errore |
| Pipeline critica (depositi, regolamenti) | `false` | `true` (30 s) | Probe più frequenti; ripristino più rapido |

Gli health probe per worker vengono eseguiti all'interno del processo worker — imposta
`health.enabled: false` per i worker privi di un segnale di integrità
affidabile per risparmiare l'overhead dei probe.

## Baseline di monitoraggio e supervisione {#monitoring--supervision-baseline}

Lo stesso blocco di supervisione si adatta a ~90% dei deployment:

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

Regola i parametri partendo da qui:
- **`maxRestarts: 5 / 60s`** va bene per la maggior parte dei casi. Alzalo per carichi di lavoro
  più rumorosi, abbassalo in ambienti di sviluppo soggetti a crash.
- **`backoff.max: 30_000`** limita il ritardo di riavvio a 30 s —
  oltre quel limite, attese più lunghe smettono di aiutare (il problema sottostante
  non è transitorio).
- **`healthCheck.interval: 15_000`** — ogni 15 s. Abbassalo se ti
  serve un failover più rapido; il costo è principalmente overhead RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB per app
  di conservazione dei log. Regolalo in base al budget su disco.

## Modalità dev senza sorprese {#dev-mode-without-surprises}

Per abilitare un logging dettagliato durante lo sviluppo locale, imposta `stacks.dev.settings.logLevel`
in `omnitron.config.ts` (oppure `observability: { logging: { level: 'debug' } }`
all'interno della chiamata `defineSystem` di un'app — non esiste un blocco `dev: { logLevel, sourceMaps }`
su `IAppDefinition` o `IEcosystemAppEntry`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

a livello di app — rilevato da `omnitron up` (che esegue il file-watching
degli stack dev per impostazione predefinita; passa `--no-watch` per disabilitarlo). Inoltre,
usa `watch: { directory: './apps/X' }` per ogni app a livello di
ecosistema per l'HMR.

Non monitorare `node_modules`, `dist` o qualsiasi directory di output dei test
— le esclusioni predefinite del file watcher coprono quelle comuni, ma
estendi `watch.ignore` se necessario.

## Come appare su larga scala {#what-this-looks-like-at-scale}

Cinque app + un gateway + Postgres + Redis + storage compatibile con
S3 + un daemon blockchain personalizzato = circa 12 processi supervisionati
su un singolo nodo. L'impronta di memoria del daemon rimane sotto
~50 MB; ogni app porta con sé i propri ~50–150 MB a seconda di ciò che
carica. Memoria per l'operatore:

| Budget di memoria | Cosa viene eseguito |
| ------------- | --------- |
| 1 GB | Daemon + 3-4 app leggere (VM di sviluppo) |
| 4 GB | Daemon + 5 app + Postgres + Redis (macchina dev a nodo singolo) |
| 8 GB | Tutto quanto sopra + storage compatibile con S3 + daemon blockchain |
| 16 GB+ | Ambiente di test a nodo singolo simile alla produzione |

CPU: ogni app a riposo consuma quasi zero; i picchi seguono il carico. Il
maggior consumatore di CPU è solitamente il gateway (Lua + nginx) sotto
traffico intenso.

## Quando questa configurazione fan-out è sbagliata {#when-this-fan-out-shape-is-wrong}

- **Tenant singolo, singola responsabilità.** Non suddividere tanto per
  suddividere; un'unica app con più processi `IProcessEntry` è
  spesso più pulita.
- **Nessun dominio di identità condiviso.** Se il dominio di autenticazione differisce
  realmente tra i servizi, separa completamente (daemon /
  database / istanze Redis separati).
- **Requisito di isolamento rigoroso.** Se "i dati del tenant A non possono
  mai risiedere accanto ai dati del tenant B" è un requisito di conformità,
  deployment per singolo tenant possono essere preferibili a un unico deployment condiviso.
- **Hai bisogno di cold deploy < 100ms.** L'avvio multi-app richiede più tempo.
  Un singolo binario può risultare vincente.

## Vedi anche {#see-also}

- [Configurazione](./configuration.md) — ogni campo utilizzato sopra
- [Infrastruttura](./infrastructure.md) — approfondimento su `OmnitronAppConfig` e `IServiceRequirement`
- [Cluster + Fleet](./cluster.md) — quando un solo nodo non basta più
- [Osservabilità](./observability.md) — la base della supervisione
- [Architettura](./architecture.md) — dove si colloca ogni componente
