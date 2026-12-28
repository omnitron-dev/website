---
sidebar_position: 13
id: "it/omnitron/recipes"
slug: "/it/docs/omnitron/recipes"
title: "Ricette"
description: "Soluzioni passo-passo per i pattern multi-processo più comuni."
locale: "it"
canonicalId: "omnitron/recipes"
canonicalSha256: "39e272ea559e8a45"
---

# Ricette {#recipes}

Pattern pronti da copiare e adattare per le configurazioni operative che
ricorrono più spesso in produzione. Ogni ricetta mostra la topologia, la struttura
di `defineSystem` che la materializza e le insidie da tenere presenti.

I nomi usati negli esempi sono generici: sostituiscili con quelli adatti al tuo
dominio.

## 1. Fan-in basato su stream (ingest → aggregate → serve) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Quando usarlo:** dati in tempo reale provenienti da molte sorgenti esterne
(WebSocket di exchange, sensori IoT, API di partner) che richiedono aggregazione
prima di essere salvati ed esposti.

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

Quattro `IProcessEntry`, ciascuno con un compito ben distinto:

- **`collector`** — un singolo processo gestisce tutte le connessioni WS esterne
  e pubblica i tick grezzi su uno stream Redis. Istanza singola
  (non vuoi che N pod aprano ciascuno lo stesso WS verso l'exchange).
- **`stream-aggregator`** — consuma lo stream, calcola il VWAP e le
  aggregazioni per simbolo, e scrive su Postgres + cache. Una singola
  istanza con un consumer group ti permette di scalare orizzontalmente
  in seguito aggiungendo altri nodi.
- **`ohlcv-aggregator`** — generazione di candele CPU-bound
  (5m / 1h / 1d). Pool di N worker con bilanciamento del carico P2C.
- **`http`** — API pubblica in lettura + trigger `@Cron` che inviano
  il lavoro al pool ohlcv tramite `topology.access`.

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

Il drenaggio avviene nell'ordine inverso delle dipendenze: http smette per primo
di accettare richieste, poi ohlcv completa le candele in corso, quindi gli aggregatori
svuotano lo stream e infine il collector chiude le connessioni WS.

### Perché gli stream Redis (e non pub/sub)? {#why-redis-streams-not-pubsub}

- **Durabilità** — XADD persiste i dati; i subscriber possono disconnettersi e
  riprendere dall'ultimo id confermato (ack).
- **Consumer group** — più pod aggregatori possono suddividersi il lavoro
  con garanzia di consegna at-least-once.
- **Replay** — puoi fare debug rieseguendo un aggregatore a partire da un
  id precedente nello stream.

Pub/sub è fire-and-forget: va bene per l'invalidazione della cache, ma è sbagliato
per dati grezzi che non puoi permetterti di perdere.

### Insidie {#gotchas}

- **Processo collector singolo.** Se scali il collector a `instances: 2`,
  entrambi si connetteranno allo stesso exchange: finirai per superare i rate limit
  oppure otterrai tick duplicati.
- **Arretrato sullo stream.** Se l'aggregatore resta indietro, prima o poi XADD
  fallisce oppure lo stream cresce senza limiti. Monitora la lunghezza dello stream
  (`XLEN`) e imposta un limite di trim `MAXLEN ~` sul producer.
- **Conflitti di ID nei consumer group al rolling restart.** Usa ID consumer
  stabili così che il ribilanciamento avvenga in modo pulito. Omnitron inietta
  `OMNITRON_APP_NAME` (oltre a `OMNITRON_PROJECT` / `OMNITRON_STACK`
  in modalità stack) in ogni processo gestito: deriva l'ID del consumer
  da quelle variabili anziché da un valore casuale generato a ogni avvio. (Non esiste
  una variabile `OMNITRON_INSTANCE_ID` per singola istanza; le istanze di un pool non sono
  indirizzabili singolarmente via env, un ulteriore motivo per
  mantenere qui a istanza singola i consumer dello stream.)

## 2. Pool di worker CPU-bound con bilanciamento P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Quando usarlo:** percorsi di richiesta che richiedono lavoro CPU oneroso
(trasformazione di immagini, transcoding video, generazione di ZK proof,
inferenza ML, aggregazione di candele).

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

Il load balancer dell'orchestratore usa il criterio **power-of-two-choices**:
sceglie 2 worker casuali e invia la richiesta a quello meno carico. Economico da
calcolare, bilanciamento quasi ottimale: batte il round-robin in presenza di
carichi sbilanciati.

### Chiamare il pool {#calling-the-pool}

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

### Insidie {#gotchas-1}

- **I worker devono essere stateless tra una chiamata e l'altra.** Il dispatch del pool
  sceglie un worker qualsiasi: se una richiesta salva stato nella memoria del worker
  per la richiesta successiva, otterrai comportamenti inconsistenti.
- **Avvio pesante per ogni worker.** N fork significano N copie di qualunque
  modulo in-process: Sharp / Tensorflow / ecc. consumano RAM
  in modo proporzionale. Dimensiona correttamente `instances`.
- **`topology.access` è obbligatorio.** Senza di esso, `queryInterface`
  sul servizio worker non restituisce nulla: il processo http
  ripiega silenziosamente sull'esecuzione in-process e ti chiedi perché
  il pool resti inattivo.

## 3. Lavoro attivato da scheduler inviato a un pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Quando usarlo:** lavoro CPU periodico (generazione notturna di candele,
rollup di report, preriscaldamento della cache).

### Topologia {#topology-2}

Lo scheduler gira nel processo http (o in qualsiasi processo sempre attivo);
invia il lavoro a un pool fratello tramite `topology`.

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
pacchetto separato rispetto ai decorator principali di `@omnitron-dev/titan`).
La forma a 6 campi mostrata qui include il campo iniziale dei secondi;
funziona anche la forma standard a 5 campi.

Pattern: **i processi sempre attivi gestiscono la pianificazione; i pool eseguono
il lavoro.** Mantiene reattivo l'event loop di http (si limita a fare
dispatch) e isola il pool dal traffico delle richieste.

### Insidia — `instances > 1` sull'host dello scheduler {#gotcha--instances--1-on-the-scheduler-host}

Se il processo http gira a sua volta come un pool (`instances: 4`), il
`@Cron` scatta 4× per ogni tick. Puoi scegliere una di queste due strade:

- Eseguire lo scheduler in un processo dedicato a istanza singola, oppure
- Usare `titan-scheduler.persistence` con lock distribuito, così che solo
  un'istanza venga eseguita per ogni tick.

## 4. App WebSocket realtime affiancata a HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Quando usarlo:** qualsiasi app che serve sia RPC request/response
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

Un solo processo serve entrambi i trasporti; i client possono usare quello più
adatto al proprio pattern di sessione. Il gateway instrada `/api/realtime/`
verso `:3005` e `/ws/` verso `:3006`.

### Snippet per il gateway {#gateway-snippet}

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

`proxy_read_timeout 7d` permette alle connessioni a lunga durata di sopravvivere
all'inattività del gateway.

### Insidie {#gotchas-2}

- **L'autenticazione su WS** viene eseguita solo sulla **richiesta di upgrade**. Chiudere
  e riaprire il WS dopo la rotazione del token è il pattern più sicuro:
  non provare a riautenticare un socket già aperto.
- **Sticky session** quando scali realtime su più pod.
  Usa uno sticky LB oppure instrada tramite hash dell'user-id.
- **Non condividere le porte `realtime` e `http` tra pod diversi.** Il WS
  deve atterrare sul pod che mantiene il socket dell'utente.

## 5. Pipeline multi-step di deposito / settlement {#5-multi-step-deposit--settlement-pipeline}

**Quando usarlo:** workflow che attraversano più processi o
sistemi esterni (elaborazione pagamenti, fasi di supply-chain,
pipeline ML multi-stadio).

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
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

Il worker ha `critical: false`: la sua assenza non abbatte il
daemon. I depositi falliti emergono tramite le metriche e vengono ritentati al
poll successivo.

### Perché un processo worker separato? {#why-a-separate-worker-process}

- **Isolamento dai crash.** Un elemento malformato nella mempool abbatte il worker,
  non la superficie http.
- **Osservabilità indipendente.** I log del worker sono filtrabili
  separatamente; le metriche sono etichettate per worker.
- **Libertà di riavvio.** `omnitron restart deposit-worker` riavvia
  il worker senza fermare l'API.

## 6. Object storage con trasformazioni di immagini {#6-object-storage-with-image-transforms}

**Quando usarlo:** qualsiasi servizio che serve file multimediali caricati dagli utenti
e applica trasformazioni on-demand (ridimensionamento, conversione di formato,
watermarking).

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

### Route personalizzata affiancata a RPC {#custom-route-alongside-rpc}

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

### Insidie {#gotchas-3}

- **Le route personalizzate possono aggirare l'autenticazione RPC.** L'esempio qui sopra
  chiama esplicitamente `assertAccess('read')`. Non ometterlo:
  la storia è piena di route di «anteprima pubblica» che hanno esposto
  dati privati.
- **`maxRequestSize: '10gb'`** è uno dei pochi punti in cui
  i valori predefiniti di Node sono irrealistici. Impostalo esplicitamente.
- **Invia la risposta in streaming.** Non bufferizzare le immagini trasformate in
  memoria; inviale in pipe direttamente su `Response.body`.

## 7. Isolamento dei dati per tenant tramite RLS {#7-per-tenant-data-isolation-via-rls}

**Quando usarlo:** SaaS multi-tenant in cui una sola istanza Postgres
contiene i dati di molti tenant e l'applicazione impone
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

Ogni backend nel tuo fan-out usa lo **stesso** wrapper
di invocazione: così la policy viene applicata in modo uniforme che la chiamata
arrivi via http, websocket o service-to-service.

### Aggirare l'RLS per operazioni di amministrazione {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` è volutamente vistoso: risalta nei diff di code
review. Cercalo durante gli audit.

## 8. Modalità di manutenzione ricaricabile a caldo {#8-hot-reloadable-maintenance-mode}

**Quando usarlo:** fermi programmati, gestione di emergenze o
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

Per finestre di manutenzione gestite dallo stack, usa il comando integrato di manutenzione dello stack
(oppure pubblica `[{ "path": "/", "deny": 503 }]` tramite
l'[ingress pubblico gestito dall'host](./infrastructure.md#host-owned-public-ingress) per
mettere in pausa un tenant senza toccare gli altri):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Nessun riavvio del daemon, nessuna riconfigurazione del LB, attivazione istantanea.

## 9. Console operatore instradata tramite Onion {#9-onion-routed-operator-console}

**Quando usarlo:** superfici operative sensibili (webapp di amministrazione,
dashboard per incidenti) che non devono avere DNS / TLS pubblici.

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
container tor (in genere 30–90 s). Le chiavi risiedono in un
volume persistente; lo stesso indirizzo sopravvive ai riavvii.

Difesa in profondità: non sostituisce l'RBAC, ma rimuove completamente
la superficie operatore dalle scansioni pubbliche.

## 10. Mesh di processi intra-app tramite topology {#10-cross-app-service-mesh-via-topology}

**Quando usarlo:** suddividere una singola applicazione in processi specializzati (per
esempio, un processo gateway HTTP e un pool di worker scalato) che chiamano i
reciproci servizi Netron senza URL o porte manuali.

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

Dietro le quinte Omnitron crea un namespace Netron privato e un socket Unix
(`rpc.sock`) per questo avvio dell'applicazione. Il processo `http` riceve un
proxy con bilanciamento del carico iniettato tramite DI sotto `createToken('topology:PriceFeed')`.

:::note{title="Confine dell'applicazione"}
`topology.expose` e `topology.access` risolvono solo **all'interno di un singolo
avvio applicativo** (`ApplicationTopology` isola il bus di ciascuna applicazione —
vedi [isolamento dei servizi applicativi](./topology.md#application-service-isolation)).
Per chiamare un servizio ospitato da un'altra applicazione, connettiti esplicitamente tramite
il suo endpoint HTTP/WebSocket Netron configurato (`netron.connect(...)`) oppure condividi
i dati attraverso l'infrastruttura.
:::

## 11. Database per app con infrastruttura condivisa {#11-per-app-database-with-shared-infrastructure}

**Quando usarlo:** app che richiedono isolamento dei dati senza proliferazione
dell'infrastruttura.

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

Omnitron rileva entrambe le dichiarazioni `database: true`, effettua il provisioning di
un solo container Postgres, crea un database `ledger` e un database `media`
al suo interno e inietta per ogni app la `DATABASE_URL` con il
nome di database corretto.

Ciascuna app legge la propria `DATABASE_URL` da env e non sa nemmeno che
l'altra esista. I backup possono riguardare un singolo database senza toccare
l'altro.

## 12. Hot-reload in sviluppo con dipendenze workspace condivise {#12-dev-hot-reload-with-shared-workspace-deps}

**Quando usarlo:** un monorepo in cui applicazioni e librerie condivise vengono sviluppate
insieme dai sorgenti.

Usa entry point dai sorgenti, con percorsi relativi alla configurazione del progetto:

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

Il compilatore di bootstrap e il bundler dell'applicazione devono utilizzare la stessa politica
di risoluzione dei pacchetti. Gli entry point TypeScript del workspace appartengono al grafo
di importazione compilato, inclusi i relativi import relativi e decoratori. I pacchetti compilati
e i moduli built-in di Node rimangono esterni. Esbuild osserva quindi le modifiche ai sorgenti
del workspace importati e ricompila l'applicazione interessata; non è necessario un secondo
watcher per le librerie per i pacchetti che esportano sorgenti.

Una libreria condivisa mantiene la proprietà delle proprie dipendenze. Se importa un pacchetto
compilato dichiarato solo in quella libreria, la build di runtime deve conservare esattamente
quella risoluzione e versione. Le applicazioni non devono ripetere tali dipendenze semplicemente
per far caricare un entry point di sviluppo in bundle. Le build locali generate si spostano con
l'installazione del workspace; gli archivi di release utilizzano la propria chiusura delle
dipendenze verificata in modo indipendente.

Le applicazioni bootstrap utilizzano questo grafo di importazione. `watch.directory`, `watch.include`
e `watch.ignore` configurano il watcher del filesystem per le applicazioni basate su
comandi; aggiungere directory lì non estende il grafo di importazione di un'applicazione
bootstrap. Un pacchetto che esporta solo `dist` è una dipendenza compilata: modificare il suo
`src` non importato non può ricompilare automaticamente un consumer.

Prima di accettare una configurazione di sviluppo, modifica una libreria condivisa in una
fixture isolata e verifica sia una nuova lettura della definizione sia una ricompilazione
dell'applicazione. Una build di release riuscita da sola non verifica questo percorso dei
sorgenti. Un owner residente precedente può continuare a usare un compilatore di definizioni
incompatibile dopo un aggiornamento del backend. Ispeziona `omnitron backend status` e qualifica
il percorso dei sorgenti di quell'owner; sostituiscilo solo attraverso una transizione revisionata
che preservi gli altri carichi di lavoro.

## 13. Deploy con due database per stack {#13-two-database-deploy-per-stack}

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

## 14. Ricevitore webhook insieme a RPC {#14-webhook-receiver-alongside-rpc}

**Quando usarlo:** integrazione con servizi di terze parti che inviano
eventi tramite push (provider di pagamento, piattaforme git, notifiche SaaS).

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

Pattern: **conferma rapidamente, elabora in modo asincrono.** I mittenti webhook
di terze parti applicano timeout aggressivi (spesso 5 s); rispondere `200 OK`
entro pochi millisecondi ti tiene fuori dalla loro lista di retry.

## Vedi anche {#see-also}

- [Best practice](./best-practices.md) — pattern che ricorrono
  in tutte le ricette
- [Configurazione](./configuration.md) — ogni opzione usata qui
- [Infrastruttura](./infrastructure.md) — provisioning dichiarativo
- [Orchestratore](./orchestrator.md) — come l'orchestratore esegue tutto questo
