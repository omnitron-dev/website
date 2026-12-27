---
sidebar_position: 13
id: "de/omnitron/recipes"
slug: "/de/docs/omnitron/recipes"
title: "Rezepte"
description: "Schritt-für-Schritt-Lösungen für gängige Multi-Prozess-Muster."
locale: "de"
canonicalId: "omnitron/recipes"
canonicalSha256: "fd7e9ee1228310f4"
---

# Rezepte {#recipes}

Muster zum Kopieren und Anpassen für betriebliche Strukturen, die in der Produktion immer wieder vorkommen. Jedes Rezept zeigt die Topologie, die zugehörige `defineSystem`-Struktur, die sie umsetzt, sowie die wichtigen Stolpersteine.

Durchgehend werden generische Beispielnamen verwendet: Ersetzen Sie diese durch Bezeichnungen, die zu Ihrer Domäne passen.

## 1. Stream-basiertes Fan-in (Ingest → Aggregate → Serve) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Wann einsetzen:** Echtzeitdaten, die aus vielen externen Quellen einströmen (Exchange-WebSockets, IoT-Sensoren, Partner-APIs) und vor der Speicherung und Bereitstellung aggregiert werden müssen.

### Topologie {#topology}

```mermaid
flowchart LR
  Ext1[Exchange A WS] -->|tick| C
  Ext2[Exchange B WS] -->|tick| C
  Ext3[Exchange C WS] -->|tick| C

  subgraph App["App: market"]
    C[collector<br/>process]
    SA[stream-aggregator<br/>process]
    O1[ohlcv-aggregator #1]
    O2[ohlcv-aggregator #2]
    H[http<br/>process]
  end

  C -- Redis stream XADD --> RS[(Redis Stream:<br/>raw.ticks)]
  RS -- XREADGROUP --> SA
  SA -- VWAP + write --> DB[(Postgres)]
  SA -- publish --> Cache[(Redis cache)]

  H -- @Cron triggers --> O1
  H -- @Cron triggers --> O2
  O1 -- candle compute --> DB
  O2 -- candle compute --> DB

  Browser -- REST/RPC --> H
  H -- read --> DB
  H -- read --> Cache
```

Vier `IProcessEntry`-Einträge mit jeweils einer klar abgegrenzten Aufgabe:

- **`collector`** — ein einzelner Prozess hält alle externen WS-Verbindungen und veröffentlicht Roh-Ticks in einen Redis-Stream. Einzelne Instanz (Sie möchten nicht, dass N Pods jeweils denselben Exchange-WS öffnen).
- **`stream-aggregator`** — konsumiert den Stream, berechnet VWAP-/Symbol-Roll-ups und schreibt in Postgres + Cache. Eine einzelne Instanz mit einer Consumer Group ermöglicht es Ihnen, später durch Hinzufügen weiterer Instanzen horizontal zu skalieren.
- **`ohlcv-aggregator`** — CPU-gebundene Kerzenerstellung (5m / 1h / 1d). Pool aus N Workern mit P2C-Load-Balancing.
- **`http`** — öffentliche Lese-API + `@Cron`-Trigger, die Aufgaben über `topology.access` an den OHLCV-Pool verteilen.

### `defineSystem` {#definesystem}

```typescript
export default defineSystem({
  name: 'market',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      transports: { http: { port: 3003, host: '0.0.0.0', cors: true } },
      topology: { access: ['OhlcvAggregatorWorker'] },   // ← consume sibling
      hooks: { afterCreate: wireAuth },
    },
    {
      name: 'collector',
      module: './workers/collector.module.js',
      health: { enabled: true, interval: 15_000, timeout: 10_000 },
    },
    {
      name: 'stream-aggregator',
      module: './workers/stream-aggregator.module.js',
      health: { enabled: true, interval: 15_000, timeout: 5_000 },
    },
    {
      name: 'ohlcv-aggregator',
      module: './workers/ohlcv-aggregator.module.js',
      instances: 2,
      health: { enabled: true, interval: 30_000, timeout: 5_000 },
      topology: { expose: true },                        // ← exposed for siblings
    },
  ],
  shutdown: { priority: 20, timeout: 15_000, drainConnections: true },
});
```

Das Draining erfolgt in umgekehrter Abhängigkeitsreihenfolge: http nimmt zuerst keine Anfragen mehr an, dann schließt ohlcv laufende Kerzen ab, danach leeren die Aggregatoren den Stream und schließlich schließt collector die WS-Verbindungen.

### Warum Redis Streams (und nicht Pub/Sub)? {#why-redis-streams-not-pubsub}

- **Persistenz** — XADD speichert dauerhaft; Subscriber können die Verbindung trennen und ab der zuletzt bestätigten ID fortsetzen.
- **Consumer Groups** — mehrere Aggregator-Pods können die Arbeit mit At-least-once-Zustellung aufteilen.
- **Replay** — Debuggen Sie, indem Sie einen Aggregator ab einer früheren Stream-ID erneut ausführen.

Pub/Sub ist Fire-and-Forget — gut geeignet für Cache-Invalidierung, aber ungeeignet für Rohdaten, deren Verlust Sie sich nicht leisten können.

### Stolpersteine {#gotchas}

- **Einzelner Collector-Prozess.** Wenn Sie den Collector auf `instances: 2` skalieren, verbinden sich beide mit derselben Exchange — Sie laufen entweder in Rate-Limits oder erhalten doppelte Ticks.
- **Stream-Rückstau.** Wenn der Aggregator zurückfällt, schlägt XADD irgendwann fehl oder der Stream wächst unbegrenzt. Überwachen Sie die Stream-Länge (`XLEN`) und setzen Sie beim Producer ein `MAXLEN ~`-Trim-Limit.
- **Consumer-Group-ID-Konflikte beim Rolling Restart.** Verwenden Sie stabile Consumer-IDs, damit das Rebalancing sauber abläuft. Omnitron injiziert `OMNITRON_APP_NAME` (sowie `OMNITRON_PROJECT` / `OMNITRON_STACK` im Stack-Modus) in jeden verwalteten Prozess — leiten Sie die Consumer-ID daraus ab statt aus einem zufälligen Wert pro Start. (Es gibt keine instanzspezifische `OMNITRON_INSTANCE_ID`; Pool-Instanzen sind über Umgebungsvariablen nicht einzeln adressierbar, was ein weiterer Grund ist, Stream-Consumer hier als Einzelinstanz zu betreiben.)

## 2. CPU-gebundener Worker-Pool mit P2C-Balancing {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Wann einsetzen:** Request-Pfade, die rechenintensive CPU-Arbeit erfordern (Bildtransformationen, Videotranskodierung, ZK-Proof-Generierung, ML-Inferenz, Kerzenaggregation).

### Topologie {#topology-1}

```mermaid
flowchart LR
  HTTP[http process<br/>request thread]
  HTTP -- queryInterface<br/>'topology:Worker' --> Pool
  subgraph Pool["Worker pool"]
    W1[worker #1]
    W2[worker #2]
    W3[worker #3]
  end
  Pool -- power-of-two-choices<br/>pick least-busy of 2 random --> Selected
  Selected --> Compute[CPU work]
  Compute --> HTTP
```

### `defineSystem` {#definesystem-1}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['ImageTransformWorker'] },
  },
  {
    name: 'image-transform',
    module: './workers/image-transform.module.js',
    instances: 4,                          // 4 forks — one CPU core each
    health: { enabled: true, interval: 30_000, timeout: 5_000 },
    topology: { expose: true },            // exposed to siblings
    // Optional autoscaling — pool resizes between 4 and 8:
    scaling: { strategy: 'auto', maxInstances: 8, targetCPU: 70 },
  },
]
```

Der Load Balancer des Orchestrators nutzt **Power-of-Two-Choices**: Er wählt zwei zufällige Worker aus und leitet die Anfrage an den weniger ausgelasteten weiter. Günstig zu berechnen, nahezu optimale Lastverteilung — übertrifft Round-Robin bei ungleichmäßiger Last.

### Den Pool aufrufen {#calling-the-pool}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

const TRANSFORM_POOL_TOKEN = createToken<ImageTransformWorker>('topology:ImageTransformWorker');

@Injectable()
class ImageService {
  constructor(@Inject(TRANSFORM_POOL_TOKEN) private readonly pool: ImageTransformWorker) {}

  async transform(buffer: Buffer, opts: TransformOptions) {
    return this.pool.transform(buffer, opts);   // dispatches to least-busy
  }
}
```

### Stolpersteine {#gotchas-1}

- **Worker müssen über Aufrufe hinweg zustandslos sein.** Das Pool-Dispatching wählt einen beliebigen Worker — wenn ein Request Zustand für den nächsten Request im Worker-Speicher ablegt, entstehen Inkonsistenzen.
- **Hoher Startaufwand pro Worker.** N Forks bedeuten N Kopien jedes In-Process-Moduls — Sharp, TensorFlow usw. verbrauchen proportional viel RAM. Dimensionieren Sie `instances` passend.
- **`topology.access` ist zwingend erforderlich.** Ohne diese Angabe liefert `queryInterface` für den Worker-Service nichts zurück — der http-Prozess fällt stillschweigend auf In-Process-Verarbeitung zurück und Sie wundern sich, warum der Pool untätig bleibt.

## 3. Scheduler-gesteuerte Aufgabenverteilung an einen Pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Wann einsetzen:** periodische CPU-Arbeit (nächtliche Kerzenerstellung, Berichts-Roll-ups, Cache-Prewarming).

### Topologie {#topology-2}

Der Scheduler läuft im http-Prozess (oder einem beliebigen Always-on-Prozess) und verteilt Aufgaben über `topology` an einen benachbarten Pool.

```typescript
// In the http process (which holds the scheduler):
@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron('0 */5 * * * *')                            // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron('0 0 * * * *')                              // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` wird aus `@omnitron-dev/titan-scheduler` importiert (einem separaten Paket neben den Kern-Dekoratoren von `@omnitron-dev/titan`). Die hier gezeigte 6-Felder-Form enthält ein führendes Sekundenfeld; die Standardform mit 5 Feldern funktioniert ebenfalls.

Muster: **Always-on-Prozesse verwalten den Zeitplan; Pools führen die Arbeit aus.** So bleibt die Event-Loop des http-Prozesses reaktionsfähig (sie verteilt nur) und der Pool bleibt vom regulären Request-Traffic isoliert.

### Stolperstein — `instances > 1` auf dem Scheduler-Host {#gotcha--instances--1-on-the-scheduler-host}

Wenn der http-Prozess selbst als Pool läuft (`instances: 4`), feuert `@Cron` 4× pro Tick. Sie haben zwei Möglichkeiten:

- Betreiben Sie den Scheduler in einem dedizierten Einzelinstanz-Prozess, oder
- Verwenden Sie `titan-scheduler.persistence` mit einem verteilten Lock, sodass nur eine Instanz pro Tick auslöst.

## 4. WebSocket-Echtzeit-App neben HTTP-RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Wann einsetzen:** jede Anwendung, die sowohl Request/Response-RPC als auch Live-Push bereitstellt (Chat, Benachrichtigungen, Dashboards).

### `defineSystem` {#definesystem-2}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  critical: true,
  transports: {
    http: {
      port: 3005, host: '0.0.0.0', cors: true,
      requestTimeout:    120_000,
      keepAliveTimeout:   65_000,
      headersTimeout:     70_000,
    },
    websocket: {
      port: 3006, host: '0.0.0.0', path: '/ws',
      keepAlive: { interval: 30_000, timeout: 10_000 },
    },
  },
  hooks: { afterCreate: wireAuth },
}],
```

Ein Prozess bedient beide Transporte; Clients können den Transport nutzen, der zu ihrem Sitzungsmuster passt. Das Gateway leitet `/api/realtime/` an `:3005` und `/ws/` an `:3006` weiter.

### Gateway-Snippet {#gateway-snippet}

```nginx
upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

location /api/realtime/ {
  proxy_pass http://realtime_backend;
}

location /ws/ {
  proxy_pass http://realtime_ws;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 7d;
}
```

`proxy_read_timeout 7d` sorgt dafür, dass langlebige Verbindungen Leerlaufzeiten des Gateways überstehen.

### Stolpersteine {#gotchas-2}

- **Authentifizierung bei WS** läuft nur beim **Upgrade-Request**. Das Schließen und erneute Öffnen der WS-Verbindung nach einer Token-Rotation ist das sicherste Muster — versuchen Sie nicht, einen aktiven Socket neu zu authentifizieren.
- **Sticky Sessions** beim Skalieren von Realtime auf mehrere Pods. Verwenden Sie entweder einen Sticky Load Balancer oder routen Sie per Hash der User-ID.
- **Teilen Sie `realtime`- und `http`-Ports nicht über Pods hinweg.** WS-Verbindungen müssen auf dem Pod landen, der den Socket des Benutzers hält.

## 5. Mehrstufige Einzahlungs- / Settlement-Pipeline {#5-multi-step-deposit--settlement-pipeline}

**Wann einsetzen:** Workflows, die sich über mehrere Prozesse bzw. externe Systeme erstrecken (Zahlungsabwicklung, Supply-Chain-Schritte, mehrstufige ML-Pipelines).

### Topologie {#topology-3}

```mermaid
flowchart LR
  External[External daemon] -->|polled| Worker
  subgraph App["App: ledger"]
    HTTP[http process<br/>RPC + scheduler]
    Worker[deposit-worker<br/>process]
  end
  Worker -- ACID transaction --> DB[(Postgres)]
  Worker -- enqueue notification --> Q[(Redis queue)]
  Q --> NotifyWorker[notification consumer]
```

### `defineSystem` {#definesystem-3}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    critical: true,
    transports: { http: { port: 3004 } },
    hooks: {
      afterCreate: async (app) => {
        await wireAuth(app);
        // Eager-load wallet providers so first request doesn't pay cold start:
        await app.container.resolveAsync(WALLET_PROVIDER_A);
        await app.container.resolveAsync(WALLET_PROVIDER_B);
        // Hot-reload runtime settings (commission rate, escrow days):
        const settings = await app.container.resolveAsync(RUNTIME_SETTINGS);
        await settings.loadAndApply();
      },
    },
  },
  {
    name: 'deposit-worker',
    module: './workers/deposit-worker.module.js',
    critical: false,
    startupTimeout: 120_000,         // wallet RPC warm-up takes time
    health: { enabled: true, interval: 30_000 },
  },
],
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

Der Worker ist mit `critical: false` konfiguriert — sein Ausfall legt nicht den gesamten Daemon lahm. Fehlgeschlagene Einzahlungen werden über Metriken sichtbar und beim nächsten Poll erneut versucht.

### Warum ein separater Worker-Prozess? {#why-a-separate-worker-process}

- **Absturzisolierung.** Ein fehlerhafter Mempool-Eintrag beendet nur den Worker, nicht die http-Oberfläche.
- **Unabhängige Observability.** Worker-Logs lassen sich separat filtern; Metriken werden pro Worker getaggt.
- **Unabhängiger Neustart.** `omnitron restart deposit-worker` startet den Worker neu, ohne die API vom Netz zu nehmen.

## 6. Object Storage mit Bildtransformationen {#6-object-storage-with-image-transforms}

**Wann einsetzen:** jeder Service, der von Benutzern hochgeladene Medien ausliefert und Transformationen On-Demand anwendet (Größenänderung, Formatkonvertierung, Wasserzeichen).

### Topologie {#topology-4}

```mermaid
flowchart LR
  Browser -->|GET /render/image/...| HTTP
  subgraph App["App: media"]
    HTTP[http process<br/>3002]
    TW[transform-worker pool<br/>3 instances]
  end
  HTTP -- objectService.get --> S3[(S3-compatible)]
  HTTP -- topology dispatch --> TW
  TW -- Sharp pipeline --> CDN[(transform cache)]
  CDN --> Browser
```

### Eigene Route neben RPC {#custom-route-alongside-rpc}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: {
    http: {
      port: 3002,
      requestTimeout: 300_000,             // big uploads
      maxRequestSize: '10gb',
    },
  },
  topology: { access: ['ImageTransformWorker'] },
  customRoutes: [{
    method: 'GET',
    pattern: '/render/image/*',
    handler: async (req: Request): Promise<Response | null> => {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/render/image/')) return null;

      const { bucketId, objectName } = parsePath(url.pathname);
      const opts = transformService.parseTransformOptions(url.searchParams);

      // SAME auth gate as the RPC path — no auth bypass.
      const bucket = await bucketService.get('default', bucketId);
      if (!bucket.public) {
        const token = extractBearer(req);
        if (!token) return new Response('Unauthorized', { status: 401 });
        const authCtx = await jwtService.verify(token);
        await bucketService.assertAccess(bucket, authCtx, 'read');
      }

      const out = await transformService.render(bucketId, objectName, opts);
      return new Response(out.stream, {
        headers: {
          'content-type':   out.mime,
          'cache-control':  'public, max-age=31536000, immutable',
          'etag':           out.etag,
        },
      });
    },
  }],
}]
```

### Stolpersteine {#gotchas-3}

- **Eigene Routen können die RPC-Authentifizierung umgehen.** Das obige Beispiel ruft explizit `assertAccess('read')` auf. Lassen Sie das nicht weg — die Praxis ist voll von „Public-Preview“-Routen, über die private Daten abgeflossen sind.
- **`maxRequestSize: '10gb'`** ist eine der wenigen Stellen, an denen die Node-Standardwerte unrealistisch sind. Setzen Sie diesen Wert explizit.
- **Antworten streamen.** Puffern Sie transformierte Bilder nicht im Arbeitsspeicher; leiten Sie den Stream direkt an `Response.body` weiter.

## 7. Mandantenspezifische Datenisolierung via RLS {#7-per-tenant-data-isolation-via-rls}

**Wann einsetzen:** Multi-Tenant-SaaS, bei dem eine einzelne Postgres-Instanz Daten für viele Mandanten hält und die Anwendung die Isolierung durchsetzt.

### Muster {#pattern}

```typescript
import { defineRLSSchema, filter } from '@kysera/rls';   // re-exported by @omnitron-dev/titan-database

// 1. Define the policy — policies are factory functions (filter / allow / validate),
//    and a filter returns a column-value object, not a raw sql`` fragment:
const schema = defineRLSSchema({
  users: {
    policies: [
      filter('read', ctx => ({ tenant_id: ctx.auth.tenantId })),
    ],
  },
});

// 2. Wire the RLS context wrapper
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),   // sets tenantId in AsyncLocalStorage
},

// 3. Repositories pick it up automatically. Inject the Kysely connection
//    directly with @InjectConnection() (DatabaseManager has no `.connection`
//    getter — it exposes `await db.getConnection()`):
@Injectable()
class UserRepository {
  constructor(@InjectConnection() private db: Kysely<Database>) {}

  async findAll() {
    return this.db.selectFrom('users').selectAll().execute();
    // Kysera RLS plugin auto-adds `WHERE tenant_id = $current_tenant`
  }
}
```

Jedes Backend in Ihrem Fan-out verwendet **denselben** Invocation-Wrapper — so greift die Policy einheitlich, unabhängig davon, ob der Aufruf über HTTP, WebSocket oder Service-to-Service erfolgt.

### RLS für Admin-Operationen umgehen {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` ist bewusst auffällig gestaltet — es sticht in Code-Review-Diffs sofort ins Auge. Suchen Sie bei Audits gezielt danach.

## 8. Im laufenden Betrieb umschaltbarer Wartungsmodus {#8-hot-reloadable-maintenance-mode}

**Wann einsetzen:** geplante Wartungsfenster, Notfallmaßnahmen oder kontrollierte Funktionseinschränkung (Graceful Degradation).

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Der Lua-Block des Gateways (siehe [Best Practices](./best-practices.md#reverse-proxy-with-maintenance-mode-flag-in-redis)) liest bei jedem Request ein Redis-Flag aus, das für 1 s zwischengespeichert wird. Schalten Sie das Flag über jede beliebige Operator-Oberfläche um — CLI, Web-App oder direkt per `redis-cli`.

```bash
# Enable maintenance
redis-cli SET platform:maintenance 1
# Disable
redis-cli DEL platform:maintenance
```

Kein Daemon-Neustart, keine Neukonfiguration des Load Balancers, sofortige Umschaltung.

## 9. Operator-Console über Onion-Routing {#9-onion-routed-operator-console}

**Wann einsetzen:** sensible Operator-Oberflächen (Admin-Web-App, Incident-Dashboards), die kein öffentliches DNS / TLS haben sollen.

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
},
```

`omnitron tor` gibt die `.onion`-Adressen aus, nachdem der Tor-Container gestartet ist (typischerweise nach 30–90 s). Die Schlüssel liegen auf einem persistenten Volume; dieselbe Adresse bleibt über Neustarts hinweg erhalten.

Defense in Depth — kein Ersatz für RBAC, entfernt die Operator-Oberfläche aber vollständig aus der Reichweite öffentlicher Scans.

## 10. App-übergreifendes Service-Mesh über Topology {#10-cross-app-service-mesh-via-topology}

**Wann einsetzen:** Apps, die Services in anderen Apps direkt aufrufen müssen und nicht nur über gemeinsam genutzte Infrastruktur (Datenbank, Queue) kommunizieren.

```typescript
// app: ledger
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { access: ['PriceFeed'] },        // ← from a different app
  // ...
}]

// app: market — exposes PriceFeed
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { expose: true },                  // ledger can now resolve it
}]
```

Im Hintergrund registriert Omnitron `PriceFeed` auf dem Netron-Bus des Daemons, sobald `market` startet. Der `http`-Prozess von Ledger erhält über DI einen Load-Balanced-Proxy unter `createToken('topology:PriceFeed')` injiziert.

Keine URLs, kein Service-Discovery-Code, kein DNS — rein deklarativ.

## 11. Eigene Datenbank pro App bei gemeinsam genutzter Infrastruktur {#11-per-app-database-with-shared-infrastructure}

**Wann einsetzen:** Apps, die Datenisolierung ohne Ausufern der Infrastruktur benötigen.

```jsonc
// apps/ledger/config/default.json
{
  "omnitron": {
    "database": true,        // ← shared Postgres, dedicated database
    "redis":    true,
    "services": { "notifications": true }
  }
}

// apps/media/config/default.json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       true
  }
}
```

Omnitron erkennt beide `database: true`-Deklarationen, stellt einen Postgres-Container bereit, legt darin eine Datenbank `ledger` und eine Datenbank `media` an und injiziert pro App die `DATABASE_URL` mit dem jeweils passenden Datenbanknamen.

Jede App liest ihre `DATABASE_URL` aus den Umgebungsvariablen und weiß nichts von der Existenz der anderen. Backups können gezielt für eine Datenbank erstellt werden, ohne die andere anzutasten.

## 12. Dev-Hot-Reload mit gemeinsamen Workspace-Abhängigkeiten {#12-dev-hot-reload-with-shared-workspace-deps}

**Wann einsetzen:** Ein Monorepo, dessen Anwendungen und gemeinsame Bibliotheken gemeinsam direkt aus dem Quellcode entwickelt werden.

Verwenden Sie Quellcode-Einstiegspunkte mit Pfaden relativ zur Projektkonfiguration:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

In `omnitron.stacks.json`:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

Der Bootstrap-Compiler und der Anwendungs-Bundler müssen dieselbe Richtlinie zur Paketauflösung verwenden. TypeScript-Workspace-Einstiegspunkte gehören in den kompilierten Import-Graphen, einschließlich ihrer relativen Importe und Decorators. Kompilierte Pakete und Node-Built-ins bleiben extern. Esbuild beobachtet anschließend Änderungen an den importierten Workspace-Quellen und erstellt die betroffene Anwendung neu; für Pakete, die Quellcode exportieren, ist kein zweiter Bibliotheks-Watcher erforderlich.

Eine gemeinsame Bibliothek behält die Hoheit über ihre Abhängigkeiten. Wenn sie ein kompiliertes Paket importiert, das nur in dieser Bibliothek deklariert ist, muss der Runtime-Build genau diese Auflösung und Version beibehalten. Anwendungen sollten diese Abhängigkeiten nicht bloß deshalb wiederholen, damit ein gebündelter Entwicklungseinstiegspunkt geladen werden kann. Generierte lokale Builds bewegen sich mit der Workspace-Installation mit; Release-Archive verwenden ihren unabhängig verifizierten Abhängigkeitsabschluss (Dependency Closure).

Bootstrap-Anwendungen verwenden diesen Import-Graphen. `watch.directory`, `watch.include` und `watch.ignore` konfigurieren den Dateisystem-Watcher für befehlsbasierte Anwendungen; das Hinzufügen von Verzeichnissen dort erweitert nicht den Import-Graphen einer Bootstrap-Anwendung. Ein Paket, das nur `dist` exportiert, ist eine kompilierte Abhängigkeit: Das Bearbeiten seines nicht importierten `src`-Verzeichnisses kann einen Consumer nicht automatisch neu erstellen.

Bevor Sie ein Entwicklungssetup übernehmen, ändern Sie eine gemeinsame Bibliothek in einer isolierten Fixture und überprüfen Sie sowohl ein erneutes Einlesen der Definition als auch einen Neuaufbau der Anwendung. Ein erfolgreicher Release-Build allein verifiziert diesen Quellpfad noch nicht. Ein älterer residenter Owner kann nach einem Backend-Upgrade noch einen inkompatiblen Definitions-Compiler verwenden. Prüfen Sie `omnitron backend status` und qualifizieren Sie den Quellpfad dieses Owners; ersetzen Sie ihn nur über einen geprüften Übergang, bei dem die anderen Workloads erhalten bleiben.

## 13. Deployment mit zwei Datenbanken pro Stack {#13-two-database-deploy-per-stack}

**Wann einsetzen:** Wenn Dev und Staging kollisionsfrei auf demselben Host ausgeführt werden sollen.

```typescript
stacks: {
  dev: {
    type: 'local',
    settings: {
      redisDbOffset:  0,
      portOffsets:    { postgres: 0,  redis: 0,  minio: 0  },
      containerPrefix: 'platform-dev',
    },
  },
  staging: {
    type: 'local',
    settings: {
      redisDbOffset:  5,
      portOffsets:    { postgres: 10, redis: 10, minio: 10 },
      containerPrefix: 'platform-staging',
    },
  },
}
```

Beide Stacks laufen nebeneinander. `omnitron stack start <project> dev` startet den Dev-Stack; dasselbe gilt für Staging. Sie teilen keinen Zustand miteinander.

## 14. Webhook-Empfänger parallel zu RPC {#14-webhook-receiver-alongside-rpc}

**Wann einsetzen:** Bei der Integration von Drittanbieter-Diensten, die Events pushen (Zahlungsanbieter, Git-Plattformen, SaaS-Benachrichtigungen).

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  customRoutes: [{
    method: 'POST',
    pattern: '/webhooks/payments',
    handler: async (req: Request): Promise<Response> => {
      // 1. Verify signature
      const body = await req.text();
      const sig  = req.headers.get('x-signature');
      if (!verifySignature(body, sig)) return new Response('unauthorized', { status: 401 });

      // 2. Idempotency
      const id = JSON.parse(body).id;
      if (await redis.exists(`webhook:processed:${id}`)) {
        return new Response('already processed', { status: 200 });
      }
      await redis.setex(`webhook:processed:${id}`, 86_400, '1');

      // 3. Hand off to a worker (no inline DB writes here)
      await queueClient.publish('payment.event', body);
      return new Response('ok', { status: 200 });
    },
  }],
}]
```

Muster: **Schnell bestätigen, asynchron verarbeiten.** Drittanbieter-Webhook-Sender setzen aggressive Timeouts (oft 5 s); eine Antwort mit `200 OK` innerhalb von Millisekunden sorgt dafür, dass Sie nicht auf deren Retry-Liste landen.

## Siehe auch {#see-also}

- [Best Practices](./best-practices.md) — Muster, die in allen Rezepten wiederkehren
- [Konfiguration](./configuration.md) — alle hier verwendeten Optionen
- [Infrastruktur](./infrastructure.md) — deklarative Bereitstellung
- [Orchestrator](./orchestrator.md) — wie der Orchestrator all das ausführt
