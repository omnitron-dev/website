---
sidebar_position: 13
id: "de/omnitron/recipes"
slug: "/de/docs/omnitron/recipes"
title: "Rezepte"
description: "Schritt-für-Schritt-Lösungen für gängige Multiprozess-Muster."
locale: "de"
canonicalId: "omnitron/recipes"
canonicalSha256: "859339e7ecc5329c"
---

# Rezepte {#recipes}

Muster zum Kopieren und Anpassen für betriebliche Architekturen, die in der Produktion immer wieder auftreten. Jedes Rezept zeigt die Topologie, die zugrunde liegende `defineSystem`-Struktur sowie wichtige Fallstricke.

Durchgängig generische Beispielnamen: Ersetzen Sie sie durch Begriffe, die zu Ihrer Domäne passen.

## 1. Stream-basiertes Fan-in (Erfassung → Aggregation → Bereitstellung) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Wann sinnvoll:** Echtzeitdaten aus vielen externen Quellen (Börsen-WebSockets, IoT-Sensoren, Partner-APIs), die vor der Speicherung und Auslieferung aggregiert werden müssen.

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

Vier `IProcessEntry`-Einträge mit jeweils klar abgegrenzter Aufgabe:

- **`collector`** – ein einziger Prozess hält sämtliche externen WS-Verbindungen und veröffentlicht Roh-Ticks in einen Redis-Stream. Einzelinstanz (Sie möchten nicht, dass N Pods jeweils denselben Börsen-WebSocket öffnen).
- **`stream-aggregator`** – konsumiert den Stream, berechnet VWAP-/Symbol-Aggregationen und schreibt in Postgres sowie den Cache. Eine Einzelinstanz mit einer Consumer-Group ermöglicht später eine horizontale Skalierung durch Hinzufügen weiterer Instanzen.
- **`ohlcv-aggregator`** – CPU-intensive Kerzenerzeugung (5m / 1h / 1d). Pool aus N Workern mit P2C-Load-Balancing.
- **`http`** – öffentliche Lese-API + `@Cron`-Trigger, die Aufgaben über `topology.access` an den OHLCV-Pool verteilen.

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
  shutdown: { timeout: 15_000, drainConnections: true },
});
```

Apps stoppen in umgekehrter `dependsOn`-Reihenfolge (`defineSystem().shutdown.priority` wird von `stopAll()` derzeit nicht verwendet), während Prozesse innerhalb dieser App ihre aktiven Verbindungen und Pools vor dem Beenden kontrolliert abbauen.

### Warum Redis Streams (statt Pub/Sub)? {#why-redis-streams-not-pubsub}

- **Persistenz** – XADD speichert dauerhaft; Subscriber können die Verbindung trennen und ab der zuletzt bestätigten ID fortfahren.
- **Consumer-Groups** – mehrere Aggregator-Pods können die Arbeit mit At-least-once-Zustellung aufteilen.
- **Replay** – Debuggen Sie, indem Sie einen Aggregator ab einer früheren Stream-ID erneut ausführen.

Pub/Sub arbeitet nach dem Fire-and-forget-Prinzip – gut geeignet für Cache-Invalidierung, aber falsch für Rohdaten, deren Verlust Sie sich nicht leisten können.

### Fallstricke {#gotchas}

- **Einzelner Collector-Prozess.** Wenn Sie den Collector auf `instances: 2` skalieren, verbinden sich beide mit derselben Börse – Sie laufen entweder in Rate-Limits oder erhalten doppelte Ticks.
- **Stream-Rückstau.** Fällt der Aggregator zurück, schlägt XADD irgendwann fehl oder der Stream wächst unbegrenzt. Überwachen Sie die Stream-Länge (`XLEN`) und setzen Sie beim Producer ein `MAXLEN ~`-Trim-Limit.
- **Consumer-Group-ID-Konflikte beim Rolling Restart.** Verwenden Sie stabile Consumer-IDs, damit das Rebalancing sauber abläuft. Omnitron injiziert `OMNITRON_APP_NAME` (sowie `OMNITRON_PROJECT` / `OMNITRON_STACK` im Stack-Modus) in jeden verwalteten Prozess – leiten Sie die Consumer-ID daraus ab, statt pro Start einen zufälligen Wert zu generieren. (Es gibt keine instanzspezifische `OMNITRON_INSTANCE_ID`; Pool-Instanzen sind über Umgebungsvariablen nicht einzeln adressierbar, was ein weiterer Grund ist, Stream-Consumer hier als Einzelinstanz zu betreiben.)

## 2. CPU-intensiver Worker-Pool mit P2C-Balancing {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Wann sinnvoll:** Request-Pfade, die rechenintensive CPU-Arbeit erfordern (Bildtransformationen, Videotranskodierung, ZK-Proof-Generierung, ML-Inferenz, Kerzenaggregation).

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

Der Load-Balancer des Orchestrators verwendet **Power-of-Two-Choices**: zwei zufällige Worker auswählen und den Auftrag an den weniger ausgelasteten weiterleiten. Geringer Rechenaufwand, nahezu optimale Verteilung – schlägt Round-Robin bei ungleichmäßiger Last.

### Aufruf des Pools {#calling-the-pool}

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

### Fallstricke {#gotchas-1}

- **Worker müssen über Aufrufe hinweg zustandslos sein.** Der Pool-Dispatcher wählt einen beliebigen Worker – speichert ein Request Zustand im Speicher eines Workers für den nächsten Request, entsteht inkonsistentes Verhalten.
- **Hoher Speicherbedarf pro Worker-Start.** N Forks bedeuten N Kopien jedes In-Process-Moduls – Sharp / TensorFlow usw. verbrauchen entsprechend proportional RAM. Dimensionieren Sie `instances` passend.
- **`topology.access` ist verpflichtend.** Ohne diese Angabe liefert `queryInterface` für den Worker-Service nichts zurück – der HTTP-Prozess fällt stillschweigend auf In-Process-Ausführung zurück und Sie wundern sich, warum der Pool untätig bleibt.

## 3. Scheduler-gesteuerte Aufgabenverteilung an einen Pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Wann sinnvoll:** periodische CPU-Aufgaben (nächtliche Kerzenerzeugung, Berichtsaggregationen, Cache-Prewarming).

### Topologie {#topology-2}

Der Scheduler läuft im HTTP-Prozess (oder in einem beliebigen Always-on-Prozess) und verteilt Aufgaben über `topology` an einen benachbarten Pool.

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

`@Cron` wird aus `@omnitron-dev/titan-scheduler` importiert (einem separaten Paket unabhängig von den Kern-Dekoratoren in `@omnitron-dev/titan`). Die hier gezeigte 6-Felder-Form enthält ein vorangestelltes Sekundenfeld; das standardmäßige 5-Felder-Format funktioniert ebenfalls.

Muster: **Always-on-Prozesse verwalten den Zeitplan; Pools führen die Arbeit aus.** So bleibt die HTTP-Event-Loop reaktionsfähig (sie verteilt nur) und der Pool vom Request-Traffic isoliert.

### Fallstrick – `instances > 1` auf dem Scheduler-Host {#gotcha--instances--1-on-the-scheduler-host}

Wenn der HTTP-Prozess selbst als Pool läuft (`instances: 4`), löst `@Cron` pro Takt 4× aus. Entweder:

- Betreiben Sie den Scheduler in einem dedizierten Einzelinstanz-Prozess, oder
- Verwenden Sie `titan-scheduler.persistence` mit verteiltem Lock, sodass pro Takt nur eine Instanz auslöst.

## 4. WebSocket-Echtzeit-App neben HTTP-RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Wann sinnvoll:** jede App, die sowohl Request/Response-RPC als auch Live-Push bedient (Chat, Benachrichtigungen, Dashboards).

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

Ein einziger Prozess bedient beide Transporte; Clients können den für ihr Sitzungsmuster passenden verwenden. Das Gateway leitet `/api/realtime/` an `:3005` und `/ws/` an `:3006` weiter.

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

### Fallstricke {#gotchas-2}

- **Authentifizierung über WS** erfolgt ausschließlich beim **Upgrade-Request**. Das Schließen und erneute Öffnen des WebSockets nach einer Token-Rotation ist das sicherste Muster – versuchen Sie nicht, einen laufenden Socket neu zu authentifizieren.
- **Sticky Sessions** bei der Skalierung von Realtime auf mehrere Pods. Verwenden Sie entweder einen Sticky-Load-Balancer oder ein Routing per User-ID-Hash.
- **Teilen Sie `realtime`- und `http`-Ports nicht über Pods hinweg.** WS-Verbindungen müssen auf dem Pod landen, der den Socket des Benutzers hält.

## 5. Mehrstufige Einzahlungs- / Settlement-Pipeline {#5-multi-step-deposit--settlement-pipeline}

**Wann sinnvoll:** Workflows, die mehrere Prozesse oder externe Systeme umspannen (Zahlungsabwicklung, Lieferkettenschritte, mehrstufige ML-Pipelines).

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
shutdown: { timeout: 10_000, drainConnections: true },
```

Der Worker ist als `critical: false` markiert – sein Ausfall legt nicht den gesamten Daemon lahm. Fehlgeschlagene Einzahlungen werden über Metriken sichtbar und beim nächsten Poll erneut versucht.

### Warum ein separater Worker-Prozess? {#why-a-separate-worker-process}

- **Absturz-Isolation.** Ein fehlerhafter Mempool-Eintrag beendet den Worker, nicht die HTTP-Oberfläche; Crash-Neustarts stellen `deposit-worker` einzeln wieder her, ohne `http` neu zu starten.
- **Unabhängige Observability.** Worker-Logs lassen sich separat filtern; Metriken werden pro Worker getaggt.
- **Rolling App-Reload.** `omnitron reload ledger` startet jeden Kindprozess sequenziell über `ProcessSupervisor` neu (beachten Sie, dass `omnitron restart <app>` auf eine registrierte Top-Level-App wie `ledger` abzielt, nicht auf den Namen eines einzelnen Unterprozesses).

## 6. Object Storage mit Bildtransformationen {#6-object-storage-with-image-transforms}

**Wann sinnvoll:** jeder Service, der von Benutzern hochgeladene Medien ausliefert und On-Demand-Transformationen (Größenänderung, Formatkonvertierung, Wasserzeichen) anwendet.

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

### Benutzerdefinierte Route neben RPC {#custom-route-alongside-rpc}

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

### Fallstricke {#gotchas-3}

- **Benutzerdefinierte Routen können die RPC-Authentifizierung umgehen.** Das obige Beispiel ruft explizit `assertAccess('read')` auf. Lassen Sie das nicht weg – die Geschichte ist voll von „öffentlichen Vorschau“-Routen, über die private Daten abgeflossen sind.
- **`maxRequestSize: '10gb'`** ist eine der wenigen Stellen, an denen die Node-Standardwerte unrealistisch sind. Setzen Sie den Wert explizit.
- **Antwort streamen.** Puffern Sie transformierte Bilder nicht im Arbeitsspeicher; leiten Sie sie direkt an `Response.body` weiter.

## 7. Mandantenspezifische Datenisolation über RLS {#7-per-tenant-data-isolation-via-rls}

**Wann sinnvoll:** mandantenfähiges SaaS, bei dem eine einzige Postgres-Instanz Daten für viele Mandanten (Tenants) speichert und die Anwendung die Isolation durchsetzt.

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

Jedes Backend in Ihrem Fan-out verwendet **denselben** Aufruf-Wrapper – die Richtlinie greift also einheitlich, unabhängig davon, ob der Aufruf über HTTP, WebSocket oder Service-to-Service erfolgt.

### RLS für Admin-Operationen umgehen {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` ist bewusst auffällig gestaltet – es sticht in Code-Review-Diffs sofort ins Auge. Suchen Sie bei Audits gezielt danach.

## 8. Wartungsmodus mit Hot-Reload {#8-hot-reloadable-maintenance-mode}

**Wann sinnvoll:** geplante Wartungsfenster, Notfallmaßnahmen oder kontrollierte Leistungseinschränkung (Graceful Degradation).

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Für Stack-verwaltete Wartungsfenster nutzen Sie den integrierten Stack-Wartungsbefehl (oder veröffentlichen Sie `[{ "path": "/", "deny": 503 }]` über [vom Host verwalteten öffentlichen Ingress](./infrastructure.md#host-owned-public-ingress), um einen einzelnen Mandanten anzuhalten, ohne andere Mandanten zu beeinträchtigen):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Kein Daemon-Neustart, keine Load-Balancer-Rekonfiguration – sofortige Umschaltung.

## 9. Onion-geroutete Operator-Konsole {#9-onion-routed-operator-console}

**Wann sinnvoll:** sensible Operator-Oberflächen (Admin-Webapp, Incident-Dashboards), die kein öffentliches DNS / TLS haben sollen.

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

`omnitron tor` gibt die `.onion`-Adressen aus, nachdem der Tor-Container hochgefahren ist (typischerweise 30–90 s). Die Schlüssel liegen auf einem persistenten Volume; dieselbe Adresse bleibt nach einem Neustart erhalten.

Defense in Depth – kein Ersatz für RBAC, entfernt aber die Operator-Oberfläche vollständig aus öffentlichen Scans.

## 10. App-internes Prozess-Mesh über Topologie {#10-cross-app-service-mesh-via-topology}

**Wann sinnvoll:** Aufteilung einer Anwendung in spezialisierte Prozesse (z. B. einen HTTP-Gateway-Prozess und einen skalierten Worker-Pool), die gegenseitig ihre Netron-Services ohne manuelle URLs oder Ports aufrufen.

```typescript
// apps/trading/src/bootstrap.ts — one defineSystem({ ... })
processes: [
  // Worker pool exposes PriceFeed inside this application's private Netron bus:
  {
    name: 'market-worker',
    module: './market.module.js',
    instances: 2,
    topology: { expose: true },
  },
  // Sibling HTTP process receives a load-balanced proxy via DI:
  {
    name: 'http',
    module: './http.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['PriceFeed'] },
  },
]
```

Im Hintergrund erstellt Omnitron für diesen Anwendungsstart einen privaten Netron-Namespace sowie einen Unix-Socket (`rpc.sock`). Der `http`-Prozess erhält einen per DI unter `createToken('topology:PriceFeed')` injizierten Load-Balancing-Proxy.

:::note{title="Anwendungsgrenze"}
`topology.expose` und `topology.access` werden ausschließlich **innerhalb eines einzelnen Anwendungsstarts** aufgelöst (`ApplicationTopology` isoliert den Bus jeder Anwendung – siehe [Isolation von Anwendungsservices](./topology.md#application-service-isolation)). Um einen Service aufzurufen, der von einer *anderen* Anwendung gehostet wird, verbinden Sie sich explizit über deren konfigurierten Netron-HTTP-/WebSocket-Endpunkt (`netron.connect(...)`) oder tauschen Sie Daten über die Infrastruktur aus.
:::

## 11. Datenbank pro App bei gemeinsam genutzter Infrastruktur {#11-per-app-database-with-shared-infrastructure}

**Wann sinnvoll:** Apps, die Datenisolation ohne Infrastruktur-Wildwuchs benötigen.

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

Omnitron erkennt beide `database: true`-Deklarationen, stellt einen einzigen Postgres-Container bereit, legt darin eine `ledger`-Datenbank sowie eine `media`-Datenbank an und injiziert pro App eine `DATABASE_URL` mit dem jeweils passenden Datenbanknamen.

Jede App liest ihre `DATABASE_URL` aus den Umgebungsvariablen und weiß nichts von der Existenz der anderen. Backups können gezielt für eine Datenbank erstellt werden, ohne die andere zu berühren.

## 12. Dev-Hot-Reload mit gemeinsamen Workspace-Abhängigkeiten {#12-dev-hot-reload-with-shared-workspace-deps}

**Wann zu verwenden:** ein Monorepo, dessen Anwendungen und gemeinsame Bibliotheken zusammen aus dem Quellcode entwickelt werden.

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

Der Bootstrap-Compiler und der Anwendungs-Bundler müssen dieselbe Paketauflösungsrichtlinie verwenden. TypeScript-Workspace-Einstiegspunkte gehören einschließlich ihrer relativen Importe und Decorators in den kompilierten Import-Graphen. Kompilierte Pakete und Node-Built-ins bleiben extern. Esbuild beobachtet dann Änderungen an den importierten Workspace-Quellen und erstellt die betroffene Anwendung neu; für Pakete, die Quellcode exportieren, ist kein zweiter Bibliotheks-Watcher erforderlich.

Eine gemeinsame Bibliothek behält die Eigentümerschaft über ihre Abhängigkeiten. Wenn sie ein kompiliertes Paket importiert, das nur in dieser Bibliothek deklariert ist, muss der Runtime-Build genau diese Auflösung und Version beibehalten. Anwendungen sollten diese Abhängigkeiten nicht bloß wiederholen, um einen gebündelten Entwicklungseinstiegspunkt ladbar zu machen. Generierte lokale Builds wandern mit der Workspace-Installation mit; Release-Archive verwenden ihren unabhängig verifizierten Abhängigkeitsabschluss.

Bootstrap-Anwendungen verwenden diesen Import-Graphen. `watch.directory`, `watch.include` und `watch.ignore` konfigurieren den Dateisystem-Watcher für befehlsbasierte Anwendungen; das Hinzufügen von Verzeichnissen dort erweitert nicht den Import-Graphen einer Bootstrap-Anwendung. Ein Paket, das nur `dist` exportiert, ist eine kompilierte Abhängigkeit: Das Bearbeiten seines nicht importierten `src`-Verzeichnisses kann keinen Konsumenten automatisch neu erstellen.

Bevor Sie ein Entwicklungssetup abnehmen, ändern Sie eine gemeinsame Bibliothek in einer isolierten Testumgebung (Fixture) und verifizieren Sie sowohl ein erneutes Einlesen der Definition als auch einen Rebuild der Anwendung. Ein erfolgreicher Release-Build allein verifiziert diesen Quellpfad nicht. Ein älterer residenter Owner kann nach einem Backend-Upgrade noch einen inkompatiblen Definitions-Compiler verwenden. Prüfen Sie `omnitron backend status` und qualifizieren Sie den Quellpfad dieses Owners; ersetzen Sie ihn nur über einen geprüften Übergang, der die anderen Workloads erhält.

## 13. Zwei-Datenbank-Deployment pro Stack {#13-two-database-deploy-per-stack}

**Wann zu verwenden:** Betrieb von Dev + Staging auf demselben Host ohne Kollisionen.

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

Beide Stacks laufen nebeneinander. `omnitron stack start <project> dev` startet den Dev-Stack; dasselbe gilt für Staging. Sie teilen keinen Zustand.

## 14. Webhook-Empfänger neben RPC {#14-webhook-receiver-alongside-rpc}

**Wann zu verwenden:** Integration mit Drittanbieterdiensten, die Ereignisse pushen (Zahlungsanbieter, Git-Plattformen, SaaS-Benachrichtigungen).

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

Muster: **schnell bestätigen, asynchron verarbeiten.** Drittanbieter-Webhook-Sender haben aggressive Timeouts (oft 5 s); eine Antwort mit `200 OK` innerhalb von Millisekunden hält Sie von deren Retry-Liste fern.

## Siehe auch {#see-also}

- [Best Practices](./best-practices.md) — Muster, die in allen Rezepten vorkommen
- [Konfiguration](./configuration.md) — jede hier verwendete Option
- [Infrastruktur](./infrastructure.md) — deklarative Bereitstellung
- [Orchestrator](./orchestrator.md) — wie der Orchestrator all dies ausführt
