---
sidebar_position: 13
id: "it/omnitron/recipes"
slug: "/it/docs/omnitron/recipes"
title: "Ricette"
description: "Soluzioni passo-passo per pattern multi-processo comuni."
locale: "it"
canonicalId: "omnitron/recipes"
canonicalSha256: "859339e7ecc5329c"
---

# Ricette {#recipes}

Pattern pronti da copiare e adattare per le configurazioni operative
più ricorrenti in produzione. Ogni ricetta mostra la topologia,
la struttura di `defineSystem` che la materializza e gli aspetti
critici da tenere a mente.

I nomi usati negli esempi sono generici: sostituiscili con quelli
adatti al tuo dominio.

## 1. Fan-in basato su stream (acquisizione → aggregazione → erogazione) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Quando usarlo:** dati in tempo reale provenienti da molte sorgenti
esterne (WebSocket di exchange, sensori IoT, API di partner) che
richiedono aggregazione prima dell'archiviazione ed erogazione.

### Topologia {#topology}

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

Quattro `IProcessEntry`, ciascuna con un compito distinto:

- **`collector`** — un unico processo mantiene tutte le connessioni
  WS esterne e pubblica i tick grezzi su uno stream Redis. Istanza
  singola (non vuoi N pod che aprono ciascuno la stessa connessione WS
  verso l'exchange).
- **`stream-aggregator`** — consuma lo stream, calcola i roll-up
  VWAP / per simbolo e scrive su Postgres + cache. Un'istanza singola
  con un consumer group ti permette in seguito di scalare
  orizzontalmente aggiungendone altre.
- **`ohlcv-aggregator`** — generazione di candele CPU-bound
  (5m / 1h / 1d). Pool di N worker con bilanciamento del carico P2C.
- **`http`** — API pubblica in lettura + trigger `@Cron` che
  instradano il lavoro al pool ohlcv tramite `topology.access`.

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

Le app si arrestano nell'ordine inverso rispetto a `dependsOn`
(`defineSystem().shutdown.priority` attualmente non viene utilizzato da
`stopAll()`), mentre i processi all'interno di questa app svuotano le
proprie connessioni attive e i pool prima di uscire.

### Perché gli stream Redis (e non pub/sub)? {#why-redis-streams-not-pubsub}

- **Persistenza** — XADD rende i dati persistenti; i subscriber possono
  disconnettersi e riprendere dall'ultimo id confermato (ack).
- **Consumer group** — più pod aggregatori possono suddividersi il
  lavoro con garanzia di consegna at-least-once.
- **Replay** — esegui il debug rilanciando un aggregatore a partire da
  un id precedente dello stream.

Pub/sub è fire-and-forget — ottimo per l'invalidazione della cache,
sbagliato per dati grezzi che non puoi permetterti di perdere.

### Insidie e accorgimenti {#gotchas}

- **Singolo processo collector.** Se scali il collector a
  `instances: 2`, entrambi apriranno la connessione verso lo stesso
  exchange — finirai per superare i rate limit o ricevere tick
  duplicati.
- **Arretrato dello stream.** Se l'aggregatore rimane indietro, XADD
  prima o poi fallisce oppure lo stream cresce senza limiti. Monitora
  la lunghezza dello stream (`XLEN`) e imposta un limite di taglio
  `MAXLEN ~` lato producer.
- **Conflitti di ID nei consumer group durante i rolling restart.** Usa
  ID consumer stabili in modo che il ribilanciamento sia pulito. Omnitron
  inietta `OMNITRON_APP_NAME` (oltre a `OMNITRON_PROJECT` /
  `OMNITRON_STACK` in modalità stack) in ogni processo gestito —
  ricava l'id del consumer da questi valori anziché da un valore
  casuale generato a ogni avvio. (Non esiste un `OMNITRON_INSTANCE_ID`
  per singola istanza; le istanze di un pool non sono indirizzabili
  singolarmente tramite variabili d'ambiente, ed è un altro motivo per
  mantenere qui i consumer dello stream a istanza singola.)

## 2. Pool di worker CPU-bound con bilanciamento P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Quando usarlo:** percorsi di richiesta che richiedono lavoro CPU
oneroso (trasformazioni di immagini, transcodifica video, generazione di
prove ZK, inferenza ML, aggregazione di candele).

### Topologia {#topology-1}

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

Il load balancer dell'orchestratore utilizza **power-of-two-choices**:
sceglie 2 worker casuali e instrada verso quello meno carico.
Economico da calcolare, bilanciamento quasi ottimale — supera il
round-robin in presenza di carico sbilanciato.

### Invocare il pool {#calling-the-pool}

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

### Insidie e accorgimenti {#gotchas-1}

- **I worker devono essere stateless tra una chiamata e l'altra.**
  L'instradamento del pool sceglie un worker qualsiasi — se una
  richiesta salva stato in memoria nel worker per la richiesta
  successiva, otterrai risultati incoerenti.
- **Avvio pesante per singolo worker.** N fork significano N copie di
  ogni modulo in-process — Sharp / Tensorflow / ecc. consumano RAM in
  modo proporzionale. Dimensiona correttamente `instances`.
- **`topology.access` è obbligatorio.** Senza di esso, `queryInterface`
  sul servizio worker non restituisce nulla — il processo http ripiega
  silenziosamente sull'esecuzione in-process e ti ritrovi a chiederti
  perché il pool resti inattivo.

## 3. Lavoro attivato da scheduler e instradato a un pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Quando usarlo:** lavoro periodico sulla CPU (generazione notturna di
candele, roll-up di report, pre-riscaldamento della cache).

### Topologia {#topology-2}

Lo scheduler gira nel processo http (o in qualsiasi processo sempre
attivo) e instrada il lavoro a un pool fratello tramite `topology`.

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

`@Cron` viene importato da `@omnitron-dev/titan-scheduler` (un
pacchetto separato dai decoratori core di `@omnitron-dev/titan`).
La forma a 6 campi mostrata qui include un campo iniziale per i secondi;
anche la forma standard a 5 campi funziona.

Pattern: **i processi sempre attivi detengono la pianificazione; i pool
eseguono il lavoro.** Mantiene reattivo l'event loop http (si limita a
instradare) e isola il pool dal traffico delle richieste.

### Insidia — `instances > 1` sull'host dello scheduler {#gotcha--instances--1-on-the-scheduler-host}

Se il processo http gira esso stesso come un pool (`instances: 4`),
`@Cron` scatta 4× per ogni tick. Puoi scegliere tra:

- Eseguire lo scheduler in un processo dedicato a istanza singola, oppure
- Usare `titan-scheduler.persistence` con lock distribuito in modo che
  solo un'istanza scatti a ogni tick.

## 4. App WebSocket realtime affiancata a RPC HTTP {#4-websocket-realtime-app-alongside-http-rpc}

**Quando usarlo:** qualsiasi app che serve sia RPC richiesta/risposta
sia push in tempo reale (chat, notifiche, dashboard).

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

Un unico processo serve entrambi i trasporti; i client possono usare
quello più adatto al proprio schema di sessione. Il gateway instrada
`/api/realtime/` verso `:3005` e `/ws/` verso `:3006`.

### Snippet del gateway {#gateway-snippet}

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

`proxy_read_timeout 7d` consente alle connessioni a lunga durata di
sopravvivere ai periodi di inattività del gateway.

### Insidie e accorgimenti {#gotchas-2}

- **L'autenticazione su WS** viene eseguita solo sulla **richiesta di
  upgrade**. Chiudere e riaprire il WS dopo la rotazione del token è il
  pattern più sicuro — non provare a riautenticare un socket attivo.
- **Sticky session** quando si scala realtime su più pod. Usa un
  bilanciamento sticky oppure instrada tramite hash dello user-id.
- **Non condividere le porte `realtime` e `http` tra pod diversi.** Il
  traffico WS deve arrivare esattamente sul pod che detiene il socket
  dell'utente.

## 5. Pipeline multi-step di deposito e regolamento {#5-multi-step-deposit--settlement-pipeline}

**Quando usarlo:** flussi di lavoro che attraversano più processi o
sistemi esterni (elaborazione pagamenti, fasi di supply-chain, pipeline
ML multi-stadio).

### Topologia {#topology-3}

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

Il worker è `critical: false` — la sua assenza non abbatte il demone.
I depositi falliti emergono tramite metriche e vengono ritentati al
poll successivo.

### Perché un processo worker separato? {#why-a-separate-worker-process}

- **Isolamento dai crash.** Un elemento corrotto nel mempool abbatte il
  worker, non la superficie http; i riavvii su crash ripristinano
  singolarmente `deposit-worker` senza riavviare `http`.
- **Osservabilità indipendente.** I log del worker sono filtrabili
  separatamente; le metriche sono etichettate per singolo worker.
- **Ricaricamento rolling dell'app.** `omnitron reload ledger` fa
  ciclare ogni processo figlio in sequenza tramite `ProcessSupervisor`
  (nota che `omnitron restart <app>` agisce su un'app registrata di
  primo livello come `ledger`, non sul nome di un singolo sottoprocesso).

## 6. Object storage con trasformazione immagini {#6-object-storage-with-image-transforms}

**Quando usarlo:** qualsiasi servizio che eroga media caricati dagli
utenti e applica trasformazioni on-demand (ridimensionamento,
conversione di formato, watermarking).

### Topologia {#topology-4}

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

### Route personalizzata accanto all'RPC {#custom-route-alongside-rpc}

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

### Insidie e accorgimenti {#gotchas-3}

- **Le route personalizzate possono aggirare l'autenticazione RPC.**
  L'esempio sopra invoca esplicitamente `assertAccess('read')`. Non
  ometterlo — la storia è piena di route di «anteprima pubblica» che
  hanno esposto dati privati.
- **`maxRequestSize: '10gb'`** è uno dei pochi punti in cui i valori
  predefiniti di Node risultano irrealistici. Impostalo esplicitamente.
- **Esegui lo streaming della risposta.** Non bufferizzare in memoria le
  immagini trasformate; collegale direttamente in pipe a
  `Response.body`.

## 7. Isolamento dei dati per tenant tramite RLS {#7-per-tenant-data-isolation-via-rls}

**Quando usarlo:** SaaS multi-tenant in cui una singola istanza Postgres
contiene i dati di molti tenant e l'applicazione garantisce
l'isolamento.

### Pattern {#pattern}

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

Ogni backend nel tuo fan-out utilizza lo **stesso** wrapper di
invocazione — così la policy viene applicata in modo uniforme sia che
la chiamata arrivi via http, websocket o service-to-service.

### Bypass di RLS per operazioni amministrative {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` è esplicito per progettazione — risalta nei diff di
code review. Cercalo durante gli audit.

## 8. Modalità di manutenzione ricaricabile a caldo {#8-hot-reloadable-maintenance-mode}

**Quando usarlo:** fermo programmato, risposta alle emergenze o
degradazione controllata.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Per le finestre di manutenzione gestite dallo stack, utilizza il comando
integrato di manutenzione dello stack (oppure pubblica
`[{ "path": "/", "deny": 503 }]` tramite
[ingress pubblico gestito dall'host](./infrastructure.md#host-owned-public-ingress)
per bloccare un tenant senza toccare gli altri):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Nessun riavvio del demone, nessuna riconfigurazione del LB, attivazione
istantanea.

## 9. Console operatore instradata via Onion {#9-onion-routed-operator-console}

**Quando usarlo:** superfici operative sensibili (webapp admin,
dashboard degli incidenti) che non dovrebbero avere DNS / TLS pubblici.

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

`omnitron tor` stampa gli indirizzi `.onion` dopo il bootstrap del
container tor (tipicamente 30–90 s). Le chiavi risiedono in un volume
persistente; lo stesso indirizzo sopravvive al riavvio.

Difesa in profondità — non sostituisce l'RBAC, ma rimuove completamente
la superficie operatore dalle scansioni pubbliche.

## 10. Mesh di processi intra-app tramite topology {#10-cross-app-service-mesh-via-topology}

**Quando usarlo:** suddivisione di una singola applicazione in processi
specializzati (ad esempio, un processo gateway HTTP e un pool di worker
scalato) che invocano reciprocamente i rispettivi servizi Netron senza
URL o porte manuali.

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

Dietro le quinte Omnitron crea un namespace Netron privato e un socket
Unix (`rpc.sock`) per questo avvio dell'applicazione. Il processo
`http` riceve un proxy bilanciato iniettato tramite DI sotto
`createToken('topology:PriceFeed')`.

:::note{title="Confine dell'applicazione"}
`topology.expose` e `topology.access` vengono risolti solo **all'interno
di un singolo avvio di applicazione** (`ApplicationTopology` isola il
bus di ciascuna applicazione — vedi
[isolamento dei servizi dell'applicazione](./topology.md#application-service-isolation)).
Per chiamare un servizio ospitato da un'applicazione *diversa*,
connettiti esplicitamente tramite il suo endpoint Netron HTTP/WebSocket
configurato (`netron.connect(...)`) oppure condividi i dati tramite
l'infrastruttura.
:::

## 11. Database per app con infrastruttura condivisa {#11-per-app-database-with-shared-infrastructure}

**Quando usarlo:** app che richiedono isolamento dei dati senza
proliferazione dell'infrastruttura.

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

Omnitron rileva entrambe le dichiarazioni `database: true`, esegue il
provisioning di un unico container Postgres, crea al suo interno un
database `ledger` e un database `media` e inietta una `DATABASE_URL`
specifica per ciascuna app con il nome corretto del database.

Ogni app legge la propria `DATABASE_URL` dalle variabili d'ambiente e
non ha alcuna visibilità dell'esistenza dell'altra. I backup possono
riguardare un singolo database senza toccare l'altro.

## 12. Hot-reload in sviluppo con dipendenze workspace condivise {#12-dev-hot-reload-with-shared-workspace-deps}

**Quando usarlo:** un monorepo le cui applicazioni e librerie condivise vengono sviluppate
insieme a partire dai sorgenti.

Usa entry point dei sorgenti, con percorsi relativi alla configurazione del progetto:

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

Il compilatore di bootstrap e il bundler dell'applicazione devono utilizzare la stessa
policy di risoluzione dei pacchetti. Gli entry point TypeScript del workspace appartengono al grafo
di importazione compilato, inclusi i relativi import e decoratori. I pacchetti compilati
e i built-in di Node restano esterni. Esbuild osserva quindi le modifiche ai sorgenti
del workspace importati e ricompila l'applicazione interessata; non è necessario un secondo
watcher per le librerie per i pacchetti che esportano i sorgenti.

Una libreria condivisa mantiene la proprietà delle proprie dipendenze. Se importa un pacchetto
compilato dichiarato solo in quella libreria, la build di runtime deve conservare esattamente quella
risoluzione e quella versione. Le applicazioni non dovrebbero ripetere tali dipendenze semplicemente
per far caricare un entry di sviluppo in bundle. Le build locali generate si spostano con
l'installazione del workspace; gli archivi di rilascio utilizzano la propria chiusura delle
dipendenze verificata in modo indipendente.

Le applicazioni bootstrap utilizzano questo grafo di importazione. `watch.directory`, `watch.include`
e `watch.ignore` configurano il watcher del filesystem per le applicazioni basate su
comandi; aggiungere directory in quelle opzioni non estende il grafo di importazione di
un'applicazione bootstrap. Un pacchetto che esporta solo `dist` è una dipendenza compilata: modificare
il suo `src` non importato non può ricompilare automaticamente un consumer.

Prima di accettare una configurazione di sviluppo, modifica una libreria condivisa in una fixture
isolata e verifica sia una nuova lettura della definizione sia una ricompilazione dell'applicazione. Una
build di rilascio riuscita da sola non verifica questo percorso dei sorgenti. Un owner residente
più vecchio può ancora utilizzare un compilatore di definizioni incompatibile dopo un aggiornamento del
backend. Ispeziona `omnitron backend status` e qualifica il percorso dei sorgenti di quell'owner;
sostituiscilo solo tramite una transizione revisionata che preservi gli altri workload.

## 13. Deploy a due database per stack {#13-two-database-deploy-per-stack}

**Quando usarlo:** eseguire dev + staging sullo stesso host senza
collisioni.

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

Entrambi gli stack vengono eseguiti fianco a fianco. `omnitron stack start <project> dev`
avvia lo stack dev; lo stesso vale per staging. Non condividono alcuno stato.

## 14. Ricevitore webhook affiancato a RPC {#14-webhook-receiver-alongside-rpc}

**Quando usarlo:** integrazione con servizi di terze parti che inviano eventi in
push (provider di pagamento, piattaforme git, notifiche SaaS).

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

Pattern: **conferma velocemente, elabora in modo asincrono.** I mittenti di webhook di terze
parti vanno in timeout in modo aggressivo (spesso 5 s); rispondere `200 OK`
entro pochi millisecondi evita di finire nella loro lista di retry.

## Vedi anche {#see-also}

- [Best practice](./best-practices.md) — pattern che ricorrono
  in tutte le ricette
- [Configurazione](./configuration.md) — ogni opzione utilizzata qui
- [Infrastruttura](./infrastructure.md) — provisioning dichiarativo
- [Orchestratore](./orchestrator.md) — come l'orchestratore esegue tutto questo
