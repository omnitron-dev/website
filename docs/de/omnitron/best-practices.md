---
sidebar_position: 12
id: "de/omnitron/best-practices"
slug: "/de/docs/omnitron/best-practices"
title: "Best Practices für den Produktivbetrieb"
description: "Bewährte Muster aus realen Omnitron-Deployments mit mehreren Apps."
locale: "de"
canonicalId: "omnitron/best-practices"
canonicalSha256: "fbcd22a06476c8e7"
---

# Best Practices für den Produktivbetrieb {#production-best-practices}

Ein produktionsreifes Omnitron-Ökosystem mit mehreren Apps sieht deutlich anders aus als ein „Hello-World“-`defineSystem`. Diese Seite sammelt die Muster, die sich herausbilden, sobald Sie mehrere Apps gemeinsam betreiben – gemeinsame Authentifizierung, geordneter Start, benutzerdefinierte Infrastruktur, geordnete Shutdown-Reihenfolge, Gateway-Integration und das halbe Dutzend praktischer Detailentscheidungen, die den Unterschied zwischen „es startet“ und „es bleibt stabil“ ausmachen.

Jedes Beispiel verwendet generische Platzhalternamen (`auth`, `ledger`, `media`, `realtime`, `analytics`). Ersetzen Sie diese durch die Namen, die zu Ihrer Domäne passen.

## Der Fünf-App-Fan-out {#the-five-app-fan-out}

Ein typisches Produktionsmodell: **Eine App verwaltet die Identität**; **N spezialisierte Apps delegieren die Authentifizierung** über ein gemeinsames JWT an sie zurück. Jede spezialisierte App besitzt ihre eigene Data Plane (Datenbank, Queue, Blockchain-Daemon, Object Store, WebSockets), vertraut aber der zentralen Auth-App.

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

Eigenschaften dieses Modells:

- **Ein Signaturschlüssel**, ein JWT-Format – `auth` stellt aus, alle anderen verifizieren.
- **Der Sitzungswiderruf erfolgt sofort**, da jedes Backend bei jedem Aufruf die Redis-Session-Registry prüft.
- **Jede spezialisierte App skaliert unabhängig** – bei Upload-Lastspitzen benötigt nur `media` mehr CPU.
- **Die Auth-App hat `critical: true`**; die übrigen in der Regel nicht.

Eine minimale `omnitron.config.ts` für dieses Modell:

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

## Gemeinsame Authentifizierung über Apps hinweg {#shared-authentication-across-apps}

Verwenden Sie das [Shared-Session-Preset](../titan/modules/shared-session.md), anstatt Token-, Session- und Rollenvalidierung in jedem Bootstrap neu zu implementieren. Ein gemeinsamer Workspace-Adapter verknüpft den Aussteller (Issuer), die Rollenhierarchie und die kanonische Session-Autorität der Anwendung. Die Autorität besitzt das Account-Schema und liest aktuelle Berechtigungen in einem einzigen konsistenten Datenbank-Snapshot. Andere Backends rufen sie über Netron mit einem Service-Credential auf, das auf `sessions.resolve` beschränkt ist.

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

Konfigurieren Sie Deadlines und Lifecycle-Cleanup für den Authority-Client. Stellen Sie dessen Endpunkt vor den Konsumenten bereit und sorgen Sie für redundante Owner zur Hochverfügbarkeit. Eine fehlgeschlagene Abfrage bei der Autorität lehnt geschützten Traffic mit 503 ab; zwischengespeicherte Berechtigungen dürfen einen Ausfall nicht in eine Umgehung der Zugriffskontrolle verwandeln. Signatur-Caches bleiben von Live-Session-Prüfungen unabhängig.

### Token-Binding (`cnf.fp`) {#token-binding-cnffp}

Mit `cnfHmacSecret` kann ein Access-Token an die aktive Refresh-Token-ID gebunden werden. Der kanonische Adapter gibt diese ID aus demselben Snapshot wie die Session zurück. Wenn sie verschwindet oder sich ändert, wird die vorherige Bestätigung abgelehnt. Der Registry-Kompatibilitätsmodus kann diese Garantie für Legacy-Einträge ohne Refresh-Token-ID nicht bieten, und das Preset schreibt Registry-Einträge niemals selbst um.

## Geordneter Start mit `dependsOn` {#ordered-startup-with-dependson}

Spezialisierte Apps, die voraussetzen, dass die Auth-App vor ihrem Start einsatzbereit ist:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Der Orchestrator wartet, bis alle Einträge in `dependsOn[]` einer App den Status „healthy“ melden, bevor er sie startet. Beim Herunterfahren wird die Reihenfolge automatisch umgekehrt.

## Feinabstimmung von `startupTimeout` pro App {#tuning-startuptimeout-per-app}

Das standardmäßige Start-Timeout von 30 s reicht für die meisten Apps aus. Apps, die aufwendige Ressourcen initialisieren, benötigen mehr Zeit:

| App-Profil | Typisches `startupTimeout` |
| ----------- | ----------------------- |
| Einfacher HTTP-Dienst | 30 000 (Standard) |
| Warm-up der Bildverarbeitung + S3-Verbindung | 90 000 |
| Prüfung der Blockchain-Wallet-RPC-Verbindung + Bootstrapping | 120 000 |
| Warm-up des Hardware-Krypto-Providers | 300 000 |

Legen Sie den Wert pro App in `IEcosystemAppEntry.startupTimeout` fest. Erreicht eine App das Timeout, ohne Bereitschaft zu melden, wertet der Supervisor dies als fehlgeschlagenen Start und wendet die Restart-Policy an.

## Worker-Prozesse innerhalb einer App {#worker-processes-within-an-app}

Mit `defineSystem` können Sie Worker als separate Prozesse innerhalb derselben App auslagern:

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

Das Muster:
- Der **http**-Prozess stellt die öffentliche API bereit und blockiert den Event-Loop niemals mit CPU-intensiver Arbeit.
- Der **image-transform**-Prozess stellt `ImageTransformWorker` über `@Service` bereit; `http` konsumiert ihn über `topology.access`.
- **thumbnail-generator** läuft als Fire-and-Forget-Worker – geringe Kritikalität, kein Overhead durch Health-Probes.

Ergebnis: CPU-intensive Aufgaben laufen außerhalb des Request-Event-Loops; Neustarts des Worker-Pools legen die HTTP-Oberfläche nicht lahm.

## Shutdown-Priorität {#shutdown-priority}

Wenn der Daemon Apps herunterfährt, werden niedrigere `shutdown.priority`-Werte zuerst gestoppt; höhere Werte folgen später. Nutzen Sie dies, um Verbindungen in Abhängigkeitsreihenfolge abzubauen:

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

Faustregel: Eine App, die von einer anderen *abhängt*, sollte **zuerst** heruntergefahren werden.

## Benutzerdefinierte Infrastruktur mit `networkMode`-Varianten {#custom-infrastructure-with-networkmode-variants}

Wenn eine App einen Dienst benötigt, den die Presets nicht abdecken (eine Suchmaschine, ein Blockchain-Daemon, ein eigener Queue-Broker), deklarieren Sie ihn in der `config/default.json` der App unter `omnitron.infrastructure`:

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

Was das bewirkt:
- Dev-/Test-Stacks erhalten den Docker-Container automatisch.
- Produktiv-Stacks verweisen über den `bareMetal`-Block + Stack-spezifisches Override auf den Bare-Metal-Dienst.
- Die App erhält beim Start direkt `SEARCH_URL=http://localhost:9200` und `SEARCH_API_KEY=<decrypted>`.
- `networkMode: 'cluster'` tauscht die Docker-Konfiguration aus, sobald ein Stack diesen Modus deklariert.

## Redis: ein Client, viele logische Datenbanken {#redis-one-client-many-logical-databases}

Vermeiden Sie den Betrieb mehrerer Redis-Container. Eine Instanz mit benannten Clients pro Aufgabenbereich:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Konfigurieren Sie die Datenbanken pro Client in der App-Konfiguration:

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

`sessions` wird in der Fan-out-Architektur bewusst von allen Backends gemeinsam genutzt – jede App liest aus DB 0, um Sessions zu validieren.

→ Die empfohlene Aufteilung der Datenbanken ist ebenfalls in der [titan-redis-Modulkarte](../titan/modules/module-map.mdx#where-redis-sits) dokumentiert.

## HTTP-Transport-Tuning pro App {#per-app-http-transport-tuning}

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

Headers-Timeout > Keep-Alive-Timeout > Request-Timeout ist die gängige Reihenfolge; alle Werte explizit zu setzen ist zuverlässiger, als sich auf die Node-Standardwerte zu verlassen.

## Benutzerdefinierte HTTP-Routen neben RPC {#custom-http-routes-alongside-rpc}

Platzieren Sie Nicht-RPC-Endpunkte (Objektauslieferung, Datei-Streaming, Bildtransformationen, Webhooks) gemeinsam mit der RPC-Oberfläche:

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

**Sicherheitsfalle**: Wenn Ihre benutzerdefinierte Route eine Prüfung umgeht, die die RPC-Oberfläche erzwingt, entstehen zwei unterschiedliche Zugriffsebenen. Die obige Route muss dasselbe `assertAccess('read')`-Gate aufrufen, das auch der RPC-Pfad verwendet. Überspringen Sie die Authentifizierung in benutzerdefinierten Routen nicht nur deshalb, weil die RPC-Schicht „das normalerweise übernimmt“.

## Im laufenden Betrieb neu ladbare Runtime-Einstellungen {#hot-reloadable-runtime-settings}

Für Einstellungen, die sich ohne Neustart ändern lassen sollen (Provisionssätze, Feature-Flags, Geschäftsregeln), speichern Sie diese in der Datenbank und laden sie beim Start:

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

Eine separate Admin-RPC-Methode ruft `setAndReload(key, value)` auf, um Werte zur Laufzeit zu aktualisieren; Subscriber im selben Prozess werden über `titan-events` benachrichtigt.

Dieses Muster eignet sich für **Geschäftslogik-Einstellungen**, nicht für Connection-Strings – diese gehören weiterhin in die statische Konfiguration.

## Eager-Loading ressourcenintensiver Dienste {#eager-loading-heavy-services}

Manche Dienste (Blockchain-RPC-Clients, Verschlüsselungs-Provider, Loader für Machine-Learning-Modelle) benötigen mehrere Sekunden für die Initialisierung. Bei Lazy-Resolution bleibt der erste Request nach dem Start hängen, bis sie bereit sind. Laden Sie sie daher vorab (Eager-Loading) in `afterCreate`:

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

Ohne diese Maßnahme meldet der Supervisor die App als „ready“, aber der erste Benutzer-Request trägt weiterhin die Kaltstartkosten auf einem kritischen Pfad.

## Reverse-Proxy mit Wartungsmodus-Flag in Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Ein Gateway vor jeder App, das sich ohne Neustart in den Wartungsmodus schalten lässt:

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

`maintenance_check.lua` liest ein Flag aus Redis und liefert `maintenance.html` aus, falls es gesetzt ist. Operatoren schalten das Flag mit einem einzigen Redis-Befehl um – ohne Daemon-Neustart, ohne DNS-Änderung und ohne Neukonfiguration des Load-Balancers.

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

## Tor Hidden Service für die Operator-Konsole {#tor-hidden-service-for-operator-console}

Stellen Sie sensible Operator-Oberflächen (die Webapp, ein Admin-Portal) über eine `.onion`-Adresse bereit – ohne DNS, ohne SNI und ohne öffentliche TLS-Terminierung verwalten zu müssen:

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

Die `.onion`-Adressen werden aus Schlüsseln in einem persistenten Volume abgeleitet. Lassen Sie sie nach dem Bootstrap mit `omnitron tor` ausgeben.

Dies ist eine praktische Control-Plane-Erleichterung für verteilte Teams – kein Ersatz für ein sauberes RBAC. Defense in Depth.

## Weitergabe des RLS-Kontexts {#rls-context-propagation}

Jede App im Fan-out verwendet denselben Auth-Wrapper:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Der Wrapper überträgt den Netron-`authContext` vor jedem Aufruf in einen Kysera-RLS-Scope; Row-Level-Policies in der Datenbank erhalten dadurch die passenden Session-Variablen `app.user_id` / `app.is_system` / `app.tenant_id`.

Selbst die Auth-App nutzt diesen Wrapper – ihre eigenen Abfragen auf `user_sessions` / `refresh_tokens` profitieren genauso von RLS.

## App-spezifische Konfiguration mit Env-Override {#per-app-config-with-env-override}

Ein Zwei-Quellen-Muster funktioniert für fast jede App:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

In `config/default.json`: Standardwerte, Geschäftsregeln und deklarative Infrastrukturangaben. Umgebungsvariablen überschreiben diese – genutzt für Secrets, umgebungsspezifische Schalter und alle Werte, die nicht in eingecheckten Dateien erscheinen dürfen.

Das Präfix ist entscheidend: `MEDIA_` für `media`, `LEDGER_` für `ledger` usw. So vermeiden Sie Kollisionen zwischen Umgebungsvariablen verschiedener Apps.

## Restart-Policies – sparsam mit `critical` umgehen {#restart-policies--be-sparing-with-critical}

`critical: true` bedeutet: „Beende den gesamten Daemon, wenn diese App über `maxRestarts` hinaus abstürzt.“ Reservieren Sie diese Einstellung für die **eine** App, deren Ausfall alle anderen unbrauchbar macht:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Wenn Sie alles als kritisch markieren, reißt jeder einzelne Fehler den gesamten Daemon mit sich – einschließlich der Apps, die einwandfrei liefen.

## Worker: `critical: false` + Health-Check-Feinabstimmung {#workers-critical-false--health-check-tuning}

Worker-Subprozesse (`captcha-generator`, `notification-worker`, `deposit-worker`) haben unterschiedliche Anforderungen an Health-Checks:

| Worker-Typ | `critical` | `health.enabled` | Begründung |
| ----------- | :--------: | :--------------: | ------ |
| Burst / Fire-and-Forget | `false` | `false` | Keine externe Oberfläche für Probes; Neustart durch den Supervisor genügt |
| Kontinuierlicher Consumer (Queue-Worker) | `false` | `true` (60 s) | Stille Hänger erkennen; bei Fehler neu starten |
| Kritische Pipeline (Deposits, Settlements) | `false` | `true` (30 s) | Engmaschigere Probes; schnellere Wiederherstellung |

Health-Probes pro Worker laufen innerhalb des Worker-Prozesses – setzen Sie `health.enabled: false` für Worker ohne aussagekräftiges Health-Signal, um den Probe-Overhead zu sparen.

## Basis-Konfiguration für Monitoring und Supervision {#monitoring--supervision-baseline}

Derselbe Supervision-Block passt für etwa 90 % aller Deployments:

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

Feinabstimmung ausgehend davon:
- **`maxRestarts: 5 / 60s`** passt in den meisten Fällen. Erhöhen Sie den Wert bei instabileren Workloads und senken Sie ihn bei absturzanfälliger Entwicklung.
- **`backoff.max: 30_000`** begrenzt die Neustart-Verzögerung auf 30 s – längere Wartezeiten helfen darüber hinaus nicht mehr (das zugrunde liegende Problem ist nicht vorübergehend).
- **`healthCheck.interval: 15_000`** – alle 15 s. Verringern Sie den Wert für ein schnelleres Failover; der Aufwand besteht hauptsächlich aus RPC-Overhead.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB Log-Aufbewahrung pro App. Passen Sie dies an Ihr Speicherbudget an.

## Dev-Modus ohne Überraschungen {#dev-mode-without-surprises}

Für die Entwicklungsumgebung:

```typescript
dev: {
  logLevel:   'debug',
  sourceMaps: true,
},
```

auf App-Ebene – wird von `omnitron up` automatisch erkannt (Dev-Stacks werden standardmäßig per File-Watch überwacht; übergeben Sie `--no-watch` zum Deaktivieren). Dazu `watch: { directory: './apps/X' }` pro App auf Ökosystem-Ebene für HMR.

Überwachen Sie weder `node_modules`, `dist` noch Verzeichnisse mit Testausgaben – die Standard-Ausschlüsse des File-Watchers decken die gängigen Verzeichnisse ab, erweitern Sie jedoch bei Bedarf `watch.ignore`.

## Wie das im größeren Maßstab aussieht {#what-this-looks-like-at-scale}

Fünf Apps + ein Gateway + Postgres + Redis + S3-kompatibler
Speicher + ein eigener Blockchain-Daemon = rund 12 überwachte
Prozesse auf einem einzigen Node. Der Speicherbedarf des Daemons bleibt unter
~50 MB; jede App benötigt je nach geladenen Modulen etwa ~50–150 MB.
Speicherbedarf im Betrieb:

| Arbeitsspeicher-Budget | Was läuft |
| ------------- | --------- |
| 1 GB | Daemon + 3-4 leichtgewichtige Apps (Dev-VM) |
| 4 GB | Daemon + 5 Apps + Postgres + Redis (Single-Node-Entwicklungsumgebung) |
| 8 GB | Alles oben Genannte + S3-kompatibler Speicher + Blockchain-Daemons |
| 16 GB+ | Produktionsnahe Single-Node-Testumgebung |

CPU: Jede App liegt im Leerlauf nahe null; Lastspitzen folgen der Last. Der
größte CPU-Verbraucher ist bei hohem Datenverkehr in der Regel das Gateway (Lua + nginx).

## Wann diese Fan-out-Struktur ungeeignet ist {#when-this-fan-out-shape-is-wrong}

- **Einzelner Mandant, ein einzelner Aufgabenbereich.** Teilen Sie nicht nur um des
  Teilens willen auf; eine einzelne App mit mehreren `IProcessEntry`-Prozessen ist
  oft sauberer.
- **Keine gemeinsame Identitätsdomäne.** Wenn sich die Auth-Domäne zwischen
  Services tatsächlich unterscheidet, trennen Sie vollständig (separate Daemons /
  Datenbanken / Redis-Instanzen).
- **Strenge Isolationsanforderungen.** Wenn „Daten von Mandant A dürfen niemals
  neben Daten von Mandant B liegen“ eine Compliance-Vorgabe ist, sind
  mandantenspezifische Deployments einem gemeinsamen Deployment möglicherweise vorzuziehen.
- **Sie benötigen ein Cold-Deployment in < 100ms.** Das Starten mehrerer Apps dauert länger.
  Eine einzelne Binary kann hier im Vorteil sein.

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — jedes oben verwendete Feld
- [Infrastruktur](./infrastructure.md) — detaillierter Einblick in `OmnitronAppConfig` und `IServiceRequirement`
- [Cluster + Fleet](./cluster.md) — wenn ein einzelner Node nicht mehr ausreicht
- [Observability](./observability.md) — die Überwachungs-Baseline
- [Architektur](./architecture.md) — wo sich die einzelnen Komponenten befinden
