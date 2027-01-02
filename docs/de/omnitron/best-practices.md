---
sidebar_position: 12
id: "de/omnitron/best-practices"
slug: "/de/docs/omnitron/best-practices"
title: "Best Practices für die Produktion"
description: "Bewährte Muster aus realen Omnitron-Deployments mit mehreren Anwendungen."
locale: "de"
canonicalId: "omnitron/best-practices"
canonicalSha256: "e6aa213145d8a31e"
---

# Best Practices für die Produktion {#production-best-practices}

Ein funktionierendes Omnitron-Ökosystem mit mehreren Anwendungen unterscheidet sich erheblich von einem „Hello-World“-`defineSystem`. Diese Seite fasst die Muster zusammen, die sich herausbilden, sobald Sie mehrere Anwendungen gemeinsam betreiben – gemeinsame Authentifizierung, geordneter Start, benutzerdefinierte Infrastruktur, geordnete Shutdown-Reihenfolge, Gateway-Integration und das halbe Dutzend Detailentscheidungen für den Betrieb, die den Unterschied zwischen „es startet“ und „es bleibt stabil“ ausmachen.

Jedes Beispiel verwendet generische Platzhalternamen (`auth`, `ledger`, `media`, `realtime`, `analytics`). Ersetzen Sie diese durch die Namen, die zu Ihrer Domäne passen.

## Das Fan-out mit fünf Anwendungen {#the-five-app-fan-out}

Ein gängiges Produktionsmuster: **Eine Anwendung besitzt die Identität**; **N spezialisierte Anwendungen delegieren die Authentifizierung über ein gemeinsames JWT zurück an sie**. Jeder Spezialist besitzt seine eigene Data Plane (Datenbank, Queue, Blockchain-Daemon, Object Store, WebSockets), vertraut aber der zentralen Auth-Anwendung.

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

Eigenschaften dieses Musters:

- **Ein Signaturschlüssel**, ein JWT-Format – `auth` stellt aus; alle anderen verifizieren.
- **Der Widerruf von Sessions erfolgt sofort**, da jedes Backend bei jedem Aufruf die Redis-Session-Registry prüft.
- **Jeder Spezialist skaliert unabhängig** – nur `media` benötigt mehr CPU, wenn der Upload-Traffic sprunghaft ansteigt.
- **Die Auth-Anwendung hat `critical: true`**; die anderen in der Regel nicht.

Eine minimale `omnitron.config.ts` für dieses Muster:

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

## Gemeinsame Authentifizierung über mehrere Anwendungen hinweg {#shared-authentication-across-apps}

Verwenden Sie das [shared-session-Preset](../titan/modules/shared-session.md), statt die Token-, Session- und Rollenvalidierung in jedem Bootstrap neu zu implementieren. Ein gemeinsamer Workspace-Adapter verdrahtet den Issuer, die Rollenhierarchie und die kanonische Session-Authority der Anwendung. Die Authority besitzt das Account-Schema und liest aktuelle Berechtigungen (Grants) in einem einzigen konsistenten Datenbank-Snapshot. Andere Backends rufen sie über Netron mit einem Service-Credential auf, das auf `sessions.resolve` beschränkt ist.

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

Konfigurieren Sie Fristen (Deadlines) und Lifecycle-Cleanup für den Authority-Client. Stellen Sie dessen Endpunkt vor den Konsumenten bereit und sorgen Sie für redundante Owner für hohe Verfügbarkeit. Eine fehlgeschlagene Authority-Abfrage weist geschützten Traffic mit 503 ab; zwischengespeicherte Berechtigungen dürfen einen Ausfall nicht in eine Umgehung von Berechtigungen verwandeln. Signatur-Caches bleiben unabhängig von Live-Session-Prüfungen.

### Token-Binding (`cnf.fp`) {#token-binding-cnffp}

Mit `cnfHmacSecret` kann ein Access-Token an die aktive Refresh-Token-ID gebunden werden. Der kanonische Adapter gibt diese ID aus demselben Snapshot wie die Session zurück. Wenn sie verschwindet oder sich ändert, wird die vorherige Bestätigung abgelehnt. Der Registry-Kompatibilitätsmodus kann diese Garantie für Legacy-Einträge ohne Refresh-Token-ID nicht bieten, und das Preset schreibt Registry-Einträge niemals selbst um.

## Geordneter Start mit `dependsOn` {#ordered-startup-with-dependson}

Spezialisierte Anwendungen, die voraussetzen, dass die Auth-Anwendung vor ihrem eigenen Start aufgewärmt ist:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Der Orchestrator wartet, bis alle Einträge in `dependsOn[]` einer Anwendung den Status `healthy` melden, bevor er sie startet. Beim Shutdown wird die Reihenfolge automatisch umgekehrt.

## `startupTimeout` pro Anwendung abstimmen {#tuning-startuptimeout-per-app}

Kindprozesse im Bootstrap-Modus verwenden standardmäßig ein Start-Timeout von 60 s (`60_000` ms) (klassische `script`-Anwendungen verwenden standardmäßig 30 s / `30_000` ms). Anwendungen, die schwere Ressourcen initialisieren, benötigen mehr Zeit:

| Anwendungsprofil | Typisches `startupTimeout` |
| ----------- | ----------------------- |
| Einfacher HTTP-Service | 60 000 (Bootstrap-Standard; 30 000 klassisch) |
| Bildverarbeitungs-Warm-up + S3-Verbindung | 90 000 |
| Blockchain-Wallet-RPC-Verbindungsprüfung + Bootstrapping | 120 000 |
| Hardware-Crypto-Provider-Warm-up | 300 000 |

Legen Sie dies pro Anwendung in `IEcosystemAppEntry.startupTimeout` fest. Erreicht eine Anwendung das Timeout, ohne Bereitschaft zu melden, zählt der Supervisor dies als fehlgeschlagenen Start und wendet die Restart-Policy an.

## Worker-Prozesse innerhalb einer Anwendung {#worker-processes-within-an-app}

`defineSystem` ermöglicht es Ihnen, Worker als separate Prozesse innerhalb derselben Anwendung aufzufächern:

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

Das Muster:
- Der **http**-Prozess stellt die öffentliche API bereit; er blockiert niemals die Event-Loop mit CPU-intensiver Arbeit.
- Der **image-transform**-Prozess stellt `ImageTransformWorker` über `@Service` bereit; `http` konsumiert ihn über `topology.access`.
- Der **thumbnail-generator** läuft als Fire-and-Forget-Worker – niedrige Kritikalität, kein Overhead durch Health-Probes.

Ergebnis: CPU-intensive Arbeit findet außerhalb der Request-Event-Loop statt; Neustarts des Worker-Pools legen die HTTP-Oberfläche nicht lahm.

## Shutdown-Priorität {#shutdown-priority}

Wenn der Daemon Anwendungen herunterfährt (`stopAll()`), wird die Shutdown-Reihenfolge ausschließlich durch den umgekehrten `dependsOn`-Graphen (`resolveShutdownOrder`) gesteuert – eine Anwendung, die *von* einer anderen *abhängt*, stoppt **zuerst**. (`IAppDefinition.shutdown.priority` wird von `defineSystem()` zwar akzeptiert und mit einem Standardwert versehen, aber von `stopAll()` nicht ausgewertet.) Deklarieren Sie `dependsOn` in `omnitron.config.ts`, um die Drain-Reihenfolge zu steuern, und belassen Sie `shutdown.timeout` / `shutdown.drainConnections` in `defineSystem` für das geordnete Draining pro Anwendung:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Heuristik: Eine Anwendung, die *von* einer anderen *abhängt*, deklariert diese in `dependsOn`, sodass sie **nach** ihrer Abhängigkeit startet und **vor** ihr stoppt.

## Benutzerdefinierte Infrastruktur mit `networkMode`-Varianten {#custom-infrastructure-with-networkmode-variants}

Wenn eine Anwendung einen Dienst benötigt, den die Presets nicht abdecken (eine Suchmaschine, einen Blockchain-Daemon, einen benutzerdefinierten Queue-Broker), deklarieren Sie ihn in der `config/default.json` der Anwendung unter `omnitron.infrastructure`:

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

Was das liefert:
- Dev- und Test-Stacks erhalten den Docker-Container automatisch.
- Produktions-Stacks verweisen über den `bareMetal`-Block + Stack-spezifisches Override auf den Bare-Metal-Dienst.
- Die Anwendung erhält beim Start wörtlich `SEARCH_URL=http://localhost:9200` und `SEARCH_API_KEY=<decrypted>`.
- `networkMode: 'cluster'` tauscht die Docker-Konfiguration aus, wenn ein Stack dies deklariert.

## Redis: ein Client, viele logische Datenbanken {#redis-one-client-many-logical-databases}

Vermeiden Sie den Betrieb mehrerer Redis-Container. Eine Instanz mit benannten Clients pro Zuständigkeitsbereich:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Konfigurieren Sie die DBs pro Client in der Anwendungskonfiguration:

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

`sessions` wird in der Fan-out-Architektur bewusst von allen Backends gemeinsam genutzt – jede Anwendung liest aus DB 0, um Sessions zu validieren.

→ Die empfohlene DB-Aufteilung ist außerdem in [titan-redis-Modulübersicht](../titan/modules/module-map.mdx#where-redis-sits) dokumentiert.

## HTTP-Transport-Tuning pro Anwendung {#per-app-http-transport-tuning}

Abstimmung des HTTP-Transports pro Prozess je nach Anwendungsfall:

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

Headers-Timeout > Keep-Alive-Timeout > Request-Timeout ist die übliche Reihenfolge; alle Werte explizit zu setzen, ist zuverlässiger, als sich auf Node-Standardwerte zu verlassen.

## Benutzerdefinierte HTTP-Routen neben RPC {#custom-http-routes-alongside-rpc}

Platzieren Sie Nicht-RPC-Endpunkte (Object-Serving, Datei-Streaming, Bildtransformationen, Webhooks) direkt neben der RPC-Oberfläche:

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

**Sicherheitsfalle**: Wenn Ihre benutzerdefinierte Route eine Prüfung umgeht, die die RPC-Oberfläche erzwingt, entstehen zwei Zugriffsebenen. Die obige Route muss dasselbe `assertAccess('read')`-Gate aufrufen, das auch der RPC-Pfad verwendet. Überspringen Sie die Authentifizierung in benutzerdefinierten Routen nicht nur deshalb, weil die RPC-Schicht sie „normalerweise übernimmt“.

## Im Betrieb nachladbare Runtime-Einstellungen {#hot-reloadable-runtime-settings}

Für Einstellungen, die sich ohne Neustart ändern lassen sollen (Provisionssatz, Feature-Flags, Geschäftsregeln), speichern Sie diese in der Datenbank und laden sie beim Start:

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

Eine separate Admin-RPC-Methode ruft `setAndReload(key, value)` auf, um zur Laufzeit zu aktualisieren; Subscriber im selben Prozess werden über `titan-events` benachrichtigt.

Dieses Muster ist für **Einstellungen der Geschäftslogik** gedacht, nicht für Verbindungszeichenfolgen – diese gehören weiterhin in die statische Konfiguration.

## Schwergewichtige Services per Eager-Loading laden {#eager-loading-heavy-services}

Manche Services (Blockchain-RPC-Clients, Verschlüsselungs-Provider, Loader für Machine-Learning-Modelle) benötigen mehrere Sekunden für die Initialisierung. Lazy Resolution bedeutet, dass der erste Request nach dem Start hängt und auf sie wartet. Laden Sie sie in `afterCreate` per Eager-Loading vor:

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

Ohne dies meldet der Supervisor die Anwendung als „ready“, aber der erste Benutzer-Request zahlt dennoch die Kaltstartkosten auf einem kritischen Pfad.

## Reverse-Proxy mit Wartungsmodus-Flag in Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Ein Gateway vor jeder Anwendung, das ohne Neustart in den Wartungsmodus geschaltet werden kann:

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

`maintenance_check.lua` liest ein Flag aus Redis und liefert `maintenance.html` aus, falls es gesetzt ist. Betreiber schalten das Flag mit einem einzigen Redis-Befehl um – kein Daemon-Neustart, keine DNS-Änderung, keine Load-Balancer-Rekonfiguration.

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

Konfigurieren Sie das OpenResty-Gateway als Preset unter `infrastructure.services`:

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

## Tor Hidden Service für die Betreiber-Konsole {#tor-hidden-service-for-operator-console}

Für sensible Betreiber-Oberflächen (die Webapp, ein Admin-Portal) stellen Sie diese über eine `.onion`-Adresse bereit – kein DNS, kein SNI, keine öffentliche TLS-Terminierung zu verwalten:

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

Die `.onion`-Adressen werden aus Schlüsseln in einem persistenten Volume abgeleitet. Geben Sie sie nach dem Bootstrap mit `omnitron tor` aus.

Dies ist eine Erleichterung auf der Control Plane für verteilte Teams – kein Ersatz für ein sauberes RBAC. Defense in Depth.

## Weitergabe des RLS-Kontexts {#rls-context-propagation}

Jede Anwendung im Fan-out besitzt denselben Auth-Wrapper:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Der Wrapper bildet den Netron-`authContext` vor jedem Aufruf auf einen kysera-RLS-Scope ab; Row-Level-Policies in der Datenbank sehen die korrekten Session-Variablen `app.user_id` / `app.is_system` / `app.tenant_id`.

Selbst die Auth-Anwendung nutzt diesen Wrapper – ihre eigenen Abfragen gegen `user_sessions` / `refresh_tokens` profitieren genauso von RLS.

## Anwendungsspezifische Konfiguration mit Env-Override {#per-app-config-with-env-override}

Ein Zwei-Quellen-Muster funktioniert für fast jede Anwendung:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

In `config/default.json`: Standardwerte, Geschäftsregeln, deklarative Infrastruktur-Deklarationen. Umgebungsvariablen überschreiben diese – verwendet für Secrets, umgebungsspezifische Schalter und alle Werte, die nicht in eingecheckten Dateien erscheinen dürfen.

Das Präfix ist entscheidend: `MEDIA_` für `media`, `LEDGER_` für `ledger` usw. Vermeidet Env-Kollisionen zwischen Anwendungen.

## Restart-Policies – gehen Sie sparsam mit `critical` um {#restart-policies--be-sparing-with-critical}

`critical: true` bedeutet: „Wenn dies über `maxRestarts` hinaus abstürzt, markiere die Anwendung als `crashed`, eskaliere ihren Supervisor (beende Geschwister-Kindprozesse unter `one_for_all` / `rest_for_one`) und sende `app:escalated`“ – es beendet **nicht** den Omnitron-Daemon oder nicht verwandte Anwendungen. Reservieren Sie es für die Kernanwendung oder den Kernprozess, deren bzw. dessen Ausfall den gesamten Stack unbrauchbar macht:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Wenn Sie alles als kritisch markieren, eskaliert jede erschöpfte Neustartschleife die gesamte Anwendung (und reißt Geschwister-Kindprozesse im selben Supervisor herunter), selbst wenn nur ein unwesentlicher Worker ausgefallen ist.

## Worker: `critical: false` + Health-Check-Tuning {#workers-critical-false--health-check-tuning}

Worker-Subprozesse (`captcha-generator`, `notification-worker`, `deposit-worker`) haben unterschiedliche Anforderungen an Health-Checks:

| Worker-Typ | `critical` | `health.enabled` | Grund |
| ----------- | :--------: | :--------------: | ------ |
| Burst / Fire-and-Forget | `false` | `false` | Keine externe Oberfläche zum Prüfen; Supervisor-Neustart genügt |
| Stetiger Consumer (Queue-Worker) | `false` | `true` (60 s) | Stille Hänger erkennen; bei Fehler neu starten |
| Kritische Pipeline (Deposits, Settlements) | `false` | `true` (30 s) | Engmaschigere Probes; schnellere Wiederherstellung |

Health-Probes pro Worker laufen innerhalb des Worker-Prozesses – setzen Sie `health.enabled: false` für Worker ohne aussagekräftiges Health-Signal, um den Probe-Overhead einzusparen.

## Baseline für Monitoring und Supervision {#monitoring--supervision-baseline}

Derselbe Supervision-Block passt für ca. 90 % aller Deployments:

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

Von hier aus feinjustieren:
- **`maxRestarts: 5 / 60s`** ist für die meisten Fälle passend. Erhöhen Sie den Wert für unruhigere Workloads, senken Sie ihn für absturzanfällige Entwicklungsumgebungen.
- **`backoff.max: 30_000`** begrenzt die Neustartverzögerung auf 30 s – darüber hinaus hilft längeres Warten nicht mehr (das zugrunde liegende Problem ist nicht vorübergehend).
- **`healthCheck.interval: 15_000`** – alle 15 s. Senken Sie diesen Wert, wenn Sie schnelleres Failover benötigen; der Preis dafür ist hauptsächlich RPC-Overhead.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB Log-Aufbewahrung pro Anwendung. Passen Sie dies an Ihr Festplattenbudget an.

## Dev-Modus ohne Überraschungen {#dev-mode-without-surprises}

Für ausführliches Logging während der lokalen Entwicklung setzen Sie `stacks.dev.settings.logLevel`
in `omnitron.config.ts` (oder `observability: { logging: { level: 'debug' } }`
innerhalb von `defineSystem` einer App — es gibt keinen `dev: { logLevel, sourceMaps }`-Block
auf `IAppDefinition` oder `IEcosystemAppEntry`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

auf App-Ebene — dies wird von `omnitron up` übernommen (das Dev-Stacks
standardmäßig per File-Watching überwacht; übergeben Sie `--no-watch`, um dies zu deaktivieren). Zudem
`watch: { directory: './apps/X' }` pro App auf Ecosystem-Ebene
für HMR.

Überwachen Sie nicht `node_modules`, `dist` oder Test-Ausgabeverzeichnisse
— die Standard-Ignores des File-Watchers decken die gängigen Verzeichnisse ab,
aber erweitern Sie `watch.ignore` bei Bedarf.

## Wie dies in größerem Maßstab aussieht {#what-this-looks-like-at-scale}

Fünf Apps + ein Gateway + Postgres + Redis + S3-kompatibler
Storage + ein benutzerdefinierter Blockchain-Daemon = ungefähr 12 überwachte
Prozesse auf einem einzelnen Node. Der Speicherbedarf des Daemons bleibt unter
~50 MB; jede App benötigt je nach geladenem Umfang eigene ~50–150 MB.
Arbeitsspeicher auf Betreiberseite:

| Speicherbudget | Was läuft |
| ------------- | --------- |
| 1 GB | Daemon + 3-4 schlanke Apps (Dev-VM) |
| 4 GB | Daemon + 5 Apps + Postgres + Redis (Single-Node-Dev-Rechner) |
| 8 GB | Alles oben Genannte + S3-kompatibel + Blockchain-Daemons |
| 16 GB+ | Produktionsnahe Single-Node-Testumgebung |

CPU: Jede App liegt im Leerlauf nahe null; Lastspitzen folgen der Auslastung. Der
größte CPU-Verbraucher ist bei hohem Traffic meist das Gateway (Lua + nginx).

## Wann diese Fan-out-Architektur nicht passt {#when-this-fan-out-shape-is-wrong}

- **Einzelner Tenant, einzelner Aufgabenbereich.** Teilen Sie nicht nur um des
  Teilens willen auf; eine einzelne App mit mehreren `IProcessEntry`-Prozessen ist
  oft sauberer.
- **Keine gemeinsame Identity-Domain.** Wenn sich die Auth-Domain über
  Services hinweg grundlegend unterscheidet, trennen Sie vollständig (separate Daemons /
  Datenbanken / Redis-Instanzen).
- **Strikte Isolationsanforderungen.** Wenn „Daten von Tenant A dürfen
  niemals neben Daten von Tenant B liegen“ eine Compliance-Anforderung ist,
  sind Deployments pro Tenant einem gemeinsamen Deployment möglicherweise überlegen.
- **Sie benötigen ein Cold-Deployment in < 100 ms.** Multi-App-Starts dauern länger.
  Ein einzelnes Binary kann hier im Vorteil sein.

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — jedes oben verwendete Feld
- [Infrastruktur](./infrastructure.md) — Vertiefung zu `OmnitronAppConfig` und `IServiceRequirement`
- [Cluster + Fleet](./cluster.md) — wenn ein einzelner Node nicht mehr ausreicht
- [Observability](./observability.md) — die Grundlagen der Prozessüberwachung
- [Architektur](./architecture.md) — wo sich welcher Bestandteil befindet
