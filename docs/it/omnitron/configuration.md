---
sidebar_position: 7
id: "it/omnitron/configuration"
slug: "/it/docs/omnitron/configuration"
title: "Configurazione"
description: "Ogni campo di omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "it"
canonicalId: "omnitron/configuration"
canonicalSha256: "6a0f66d625da390d"
---

# Configurazione {#configuration}

Un repository corrisponde a un [progetto con molti stack](./projects.md). Usa la
configurazione root per le definizioni condivise delle applicazioni; configurazioni
aggiuntive possono contribuire con stack denominati senza creare ulteriori progetti.

Omnitron è guidato da due file:

| File | Scopo | Import |
| ---- | ----- | ------ |
| `omnitron.config.ts` (root del repo) | **Ecosistema** — quali app esistono, stack, infrastruttura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per app) | **Sistema** — quali processi esegue l'app | `defineSystem({ ... })` |

L'ecosistema esporta dati o una factory come `default`; il bootstrap esporta la
propria definizione di sistema. Il loader dell'ecosistema cerca nella directory del
progetto selezionato `omnitron.config.ts`, poi `.js`, poi `.mjs`. È possibile
selezionare un file esplicito con `loadEcosystemConfigFile`. Il demone legge il
bootstrap di ciascuna app all'avvio.

Verificato su `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

Il supervisore, il monitoraggio e il logging utilizzano i propri valori predefiniti quando le rispettive sezioni di configurazione vengono omesse.

### Factory e letture aggiornate della configurazione {#factories-and-fresh-configuration-reads}

Una factory asincrona può separare gli input di build dai secret di runtime:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` è la fase predefinita. Il normale builder delle release fornisce `release`;
non ha bisogno di leggere il token dell'esempio. L'applicazione selezionata
dell'esempio deve comunque dichiarare un bootstrap, uno script o un riferimento
esatto a una release. Gli input di build e le registrazioni importate partecipano
all'[ammissione dei sorgenti](./releases.md).

Ogni lettura valuta il file effettivo e il suo intero grafo di importazioni nativo
in un nuovo processo di breve durata. La modifica di un'importazione transitiva ha
effetto al ricaricamento successivo; non viene conservata alcuna cache ESM o CommonJS
da una selezione precedente. TypeScript, `import.meta.url`, `createRequire`, la
directory di lavoro chiamante e l'ambiente corrente mantengono il loro significato
abituale. I percorsi relativi delle app vengono successivamente ancorati alla
directory della configurazione; un `cwd` assoluto esplicito viene mantenuto.

La factory restituisce oggetti dichiarativi semplici, array e valori primitivi
finiti. I valori `undefined` opzionali vengono preservati. Funzioni all'interno del
risultato, accessor, istanze di classe, cicli, symbol e valori bigint vengono
rifiutati anziché essere rimossi o convertiti silenziosamente. Inserisci gli hook
eseguibili del ciclo di vita in `defineSystem`, non nel risultato dell'ecosistema.
Una factory non deve avviare servizi né fare affidamento sulla modifica di
`process.env` del controller: il suo processo termina dopo la lettura. La
configurazione resta codice eseguibile fidato con accesso a filesystem e rete;
questo isolamento controlla la freschezza e la durata, non i permessi.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` ha come valore predefinito 60 secondi e accetta
un valore positivo fino a dieci minuti. Le letture di definizioni ed ecosistemi
usano lo stesso ciclo di vita del processo figlio: il chiamante attende il
risultato e l'uscita del processo, una scadenza termina il lettore e la
disconnessione del padre interrompe una lettura asincrona pendente. L'output è
privato e limitato a 1 MiB; i dati restituiti sono limitati a 16 MiB. I fallimenti
conservano un motivo e una causa delimitati e con le credenziali oscurate. L'output
dell'importazione non contamina il JSON della CLI.

### Campi di primo livello — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Campo          | Tipo                                                       | Obbligatorio | Predefinito                              |
| -------------- | ---------------------------------------------------------- | :----------: | ---------------------------------------- |
| `project`      | `string`                                                   |              | —                                        |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓       | —                                        |
| `stacks`       | `Record<StackName, IStackConfig>`                          |              | —                                        |
| `infrastructure` | `InfrastructureConfig`                                   |              | —                                        |
| `gateway`      | `{ port?, configDir?, image? }`                            |              | porta `8080`, immagine `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |      ✓       | one_for_one / 5 / 60 000 ms / expo       |
| `monitoring`   | `{ healthCheck, metrics }`                                 |      ✓       | 15 s / 5 s                               |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓       | info / 50 MB / 10 / true / 14 giorni     |

`StackName` è `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Ogni voce in `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   { project: string; stack?: string; app?: string }; // imported producer release reference
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Campo           | Scopo                                                                     |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID univoco dell'app — usato da ogni comando CLI                           |
| `bootstrap`     | Percorso sorgente o compilato di bootstrap, relativo a `cwd` o assoluto   |
| `script`        | Percorso di un classico `main.ts` (app legacy a processo singolo)         |
| `enabled`       | `false` salta l'app durante `startAll`                                    |
| `critical`      | Un crash oltre `maxRestarts` arresta il **demone**                        |
| `dependsOn`     | Attende che queste app risultino sane prima di avviare questa             |
| `env`           | Variabili d'ambiente a livello di app unite sopra l'env del processo      |
| `cwd`           | Base per i percorsi relativi; impostato automaticamente alla directory della configurazione |
| `restartPolicy` | Override per singola app di `supervision` dell'ecosistema (incluso `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | Importa un artefatto di release verificato da un altro progetto/stack produttore registrato |
| `startupTimeout`| ms massimi per l'handshake di prontezza prima di considerarlo fallito     |
| `watch`         | Monitoraggio file in modalità dev: stringa=directory; configurazione completa; oppure `false` |

Una voce dell'ecosistema descrive un'applicazione. Dichiara il numero di repliche
sulle singole voci di processo di `defineSystem` con `processes[].instances`; una
voce classica `script` avvia un processo. Non esiste alcun override `instances` a
livello di applicazione. Un moltiplicatore diverso da uno in una configurazione
esistente viene rifiutato prima delle modifiche al ciclo di vita, anziché avviare
silenziosamente meno processi di quelli richiesti. Il ridimensionamento dei pool a
runtime usa `omnitron scale <app> <count> --process <pool>` e non riscrive la
topologia dichiarata.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contiene da 1 a 16 controlli con nome univoco. `intervalMs` (1–300
secondi, predefinito 5 secondi) limita il riutilizzo del risultato; `timeoutMs`
(100 ms–10 secondi, predefinito 3 secondi) limita ciascun controllo HTTP. I probe
HTTP dichiarano `url`, `expectedStatus` opzionale di successo ed `expect` opzionale
con 1–16 campi scalari JSON esatti. Un probe heartbeat per ogni applicazione
classica dichiara `file` relativo a `cwd` e `maxAgeMs` (1 secondo–24 ore). Combina
più controlli di dominio in quel report. Le applicazioni bootstrap segnalano il
lavoro completato tramite `hooks.onHealthCheck`. Consulta gli
[esempi di readiness e heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Il watcher del filesystem confronta interi segmenti di percorso: `['test']` esclude
una directory test; `['test/**']` non è un glob e non corrisponde ad alcun segmento.
I valori predefiniti includono `node_modules`, `dist`, `.git` e le directory di
test. Le modifiche ai sorgenti bootstrap utilizzano il grafo delle importazioni del
compilatore, incluse le librerie del workspace. Consulta la
[ricetta di sviluppo](./recipes.md) per entrambe le modalità del watcher.

Il watch è una policy dell'applicazione all'interno di un owner condiviso. Le
release installate sono escluse sia dai watcher sia dalla compilazione dei sorgenti,
anche quando altre applicazioni usano la modalità di sviluppo. Il loro `releaseRoot`
delimita il confine di esecuzione installato; ricevute di avvio e controlli di
integrità continuano ad autenticarne i file. Non aggiungere `releaseRoot` a una
voce sorgente per aggirare l'ammissione delle release.

`watch: false` sopprime la ricompilazione e il riavvio automatici per una voce
sorgente; un riavvio esplicito compila comunque i suoi sorgenti TypeScript correnti.
La disabilitazione del watch attende lo smantellamento del watcher e annulla i
riavvii automatici in coda. La riabilitazione riconcilia le modifiche effettuate
mentre era disabilitato, senza richiedere un'altra modifica.

Se un'applicazione viene ridefinita esplicitamente mentre un riavvio la sta già
arrestando, la richiesta di riavvio precedente viene annullata, inclusa una
ridefinizione identica. L'applicazione rimane arrestata con la sua definizione
corrente; ispezionala e avviala esplicitamente. Disabilitare solo il watch globale
lascia terminare un riavvio già ammesso quando la definizione dell'applicazione
non è cambiata.

L'arresto e la ripresa di uno stack installato mantengono la sua release verificata
indipendentemente da questa policy di watch. Queste garanzie richiedono un execution
owner aggiornato; l'aggiornamento del solo controller non può modificare il watcher
già caricato in un owner più vecchio.

### `IStackConfig` {#istackconfig}

Uno stack delimita un ambiente all'interno di un progetto. L'avvio e il ripristino
automatico ammettono gli stack abilitati in modo indipendente: la disponibilità
locale di Docker non vincola il collegamento remoto né gli stack che utilizzano
un'infrastruttura esterna. I fallimenti di provisioning restano associati allo
stack interessato, che ritenta con il proprio backoff esponenziale da uno a quindici
minuti. Gli stack in esecuzione e degradati rimangono sotto la supervisione delle
applicazioni; il ripristino non li riavvia in blocco.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  release?:           StackReleaseRequirements;
}
```

| Campo             | Effetto                                                                             |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — host singolo; `remote` — host remoto singolo; `cluster` — multi-nodo      |
| `infrastructureOwnership` | `stack` (predefinito) possiede provisioning/migrazioni; `controller` è un'allocazione di nodo generata non proprietaria; `external` usa servizi esistenti configurati esplicitamente |
| `managedOrigin`   | Associazione progetto/stack sorgente richiesta per le allocazioni `controller`; mai dedotta dal basename di un progetto |
| `watch`           | Predefinito `true` per le app sorgente gestite; disabilitare esplicitamente quando richiesto |
| `nodes`           | Per `remote`/`cluster`: elenco dei partecipanti `IStackNode`                        |
| `infrastructure`  | Override per stack di `infrastructure` dell'ecosistema                              |
| `settings`        | Prefisso container, offset delle porte, env, livello di log                         |
| `apps`            | `'all'` o elenco esplicito — quali app dell'ecosistema vengono eseguite in questo stack |
| `portRange`       | Alloca automaticamente le porte per i servizi dello stack entro questo intervallo   |
| `serviceOverrides`| Override per singolo servizio dell'infrastruttura dichiarata (puntare a un host esterno, ecc.) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote` |
| `installedHandoff`| Puntatori all'installazione della release verificata locali al destinatario (mai forniti tramite RPC di handoff) |

Le modalità non proprietarie si applicano solo alle allocazioni locali delle
applicazioni. Esse mantengono le impostazioni di connessione esplicite delle
applicazioni, rifiutano le dichiarazioni di infrastruttura a livello di stack e
`serviceOverrides`, e ignorano i valori predefiniti dell'infrastruttura
dell'ecosistema che potrebbero appartenere ad altri stack. Il rilevamento dei
requisiti non autorizza un nodo a creare servizi sostitutivi o a eseguirne le
migrazioni. Consulta [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Ogni nodo remoto esegue il proprio daemon omnitron (tipicamente come
**slave**). Il daemon master coordina la replica dello stato tramite
il servizio `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Gli offset delle porte consentono di eseguire stack `dev` e `staging` affiancati
sullo stesso host:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — politica di riavvio {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Strategia       | Comportamento                                                                           |
| --------------- | --------------------------------------------------------------------------------------- |
| `one_for_one`   | Riavvia solo l'app andata in crash; le altre continuano                                 |
| `one_for_all`   | Riavvia tutte le app quando una va in crash (riavvio atomico dello stack)               |
| `rest_for_one`  | Riavvia l'app andata in crash + ogni app avviata dopo di essa (ripristino a cascata)    |

Valori predefiniti: `one_for_one` / `5` riavvii / finestra di `60 000` ms /
backoff esponenziale `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Campo                     | Effetto                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Frequenza di esecuzione dei probe (predefinito 15 s)                                      |
| `healthCheck.timeout`     | Scadenza per singolo probe (predefinito 5 s)                                              |
| `metrics.interval`        | Cadenza di campionamento (predefinito 5 s)                                                |
| `metrics.historyMaxAge`   | Durata della cronologia persistente (`7d` per impostazione predefinita); Titan convalida la durata |
| `metrics.retention`       | Impostazione numerica legacy; non controlla l'archivio persistente                        |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` e `maxFiles` limitano i **file** ruotati su disco.
`databaseRetentionDays` limita la **tabella** — un archivio diverso con una
modalità di guasto diversa, e finché non è esistito la tabella non aveva alcun
limite: l'host di sviluppo ha raggiunto 13 GB di `logs`. Due settimane sono
abbastanza lunghe per indagare su un incidente del fine settimana e abbastanza
brevi perché la tabella smetta di essere l'elemento più grande sul disco.

La retention elimina le righe; non riduce le dimensioni del file. Postgres mantiene
le pagine liberate all'interno della tabella e le riutilizza, quindi una tabella che
è diventata grande rimane grande su disco — `doctor` lo segnala separatamente
come `db.bloated` e indica di recuperare lo spazio con `VACUUM FULL` o `pg_repack`.
Una tabella `logs` molto più grande del numero delle sue righe attive significa che
la retention sta funzionando e che lo spazio semplicemente non viene restituito.

Il daemon disattiva la retention (**off**) quando la chiave è assente dalla
configurazione che riceve — un valore predefinito errato scelto all'interno del
collector eliminerebbe una cronologia che nessuno ha chiesto di eliminare. Le
configurazioni caricate nel modo normale includono il valore predefinito indicato
sopra; una assemblata manualmente no.

Gli override per singola app si trovano in `IAppDefinition.observability.logging`
(vedi `defineSystem` di seguito).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Quando configurato, Omnitron effettua il provisioning di un container gateway
OpenResty/Lua per stack — reverse proxy, modalità di manutenzione (guidata
da Redis), rate limiting, futuro captcha PoW.

## `defineSystem(definition)` — `bootstrap.ts` per singola app {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Campi di primo livello — `IAppDefinition` {#top-level-fields--iappdefinition}

| Campo            | Tipo                                                                                                                                | Obbligatorio |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :----------: |
| `name`           | `string`                                                                                                                            |      ✓       |
| `version`        | `string`                                                                                                                            |      ✓       |
| `processes`      | `IProcessEntry[]` — deve contenerne ≥ 1                                                                                             |      ✓       |
| `requires`       | `IAppRequirements` *(deprecato; usa `omnitronConfig.infrastructure` in `config/default.json`)*                                      |              |
| `auth`           | Configurazione auth manager / JWT a livello di app                                                                                  |              |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |              |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |              |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |              |
| `omnitronConfig` | `OmnitronAppConfig` — infrastruttura dichiarativa (database, redis, s3, servizi personalizzati)                                     |              |
| `env`            | `Record<string, string>`                                                                                                            |              |
| `cwd`            | `string`                                                                                                                            |              |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |              |

### `IProcessEntry` — il cuore di `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Ogni voce diventa esattamente un fork (o un pool di N fork quando
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 30_000
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  hooks?:          /* same shape as IAppDefinition.hooks */;
  observability?:  { metrics?, logging? };
}
```

#### Topologia — service mesh tra processi {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron rileva automaticamente i metadati `@Service`
  da questo processo e registra un proxy nel contesto Netron privato
  dell'applicazione. I pool utilizzano il dispatch con bilanciamento del carico;
  i singleton seguono il proprio processo figlio corrente.
- `access: [...]` — elenco dei nomi di servizi Netron di cui questo processo
  ha bisogno. Il bootstrap inietta i proxy nella DI sotto
  `createToken('topology:{ServiceName}')`.

I nomi dei servizi vengono risolti all'interno di un singolo avvio
dell'applicazione. Nomi identici in un altro progetto o stack sono indipendenti;
provider duplicati all'interno di una stessa applicazione causano il fallimento
dell'avvio. Vedi [isolamento dei servizi applicativi](./topology.md#application-service-isolation).

`access` dichiara i proxy fratelli iniettati. I processi di una stessa applicazione
condividono il suo namespace di servizi privato. Non crea isolamento a livello
di sistema operativo né autorizzazione per singolo metodo tra tali processi fratelli.

#### Trasporti {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Imposta `transports.http.port` o `.websocket.port` per esporre Netron
su tali protocolli da questo specifico processo.

#### Scaling (modalità pool, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

La strategia `auto` utilizza l'autoscaler di `titan-pm` — l'orchestratore
aggiunge / rimuove worker in base ai target. `fixed` mantiene il numero
di `instances` dichiarato indipendentemente dal carico.

#### Autenticazione per processo {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` la disabilita esplicitamente; se omesso, eredita
l'autenticazione dell'app.

### `OmnitronAppConfig` — infrastruttura dichiarativa (`config/default.json` per singola app) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Si trova in `config/default.json` sotto la chiave `omnitron` (non in
`bootstrap.ts`):

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| Campo             | Tipo                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` non viene letto; ogni app ottiene il proprio database nel container PostgreSQL condiviso dello stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` non viene letto; ogni app condivide il container Redis dello stack con un indice DB assegnato) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — container personalizzati |

`services` attiva capacità condivise che il daemon collega automaticamente
per te, anziché infrastruttura di cui effettua il provisioning:

| Flag | Cosa collega |
| ---- | ------------ |
| `discovery` | Registra l'app nel service discovery |
| `notifications` | Collega l'app al database Redis delle notifiche |
| `pricing` | Inietta `pricingRedis` — host, porta, password e l'**indice del database Redis proprio dell'app pricing** — in modo che questa app possa leggere i dati sui prezzi direttamente alla fonte invece di richiederli tramite RPC |

`pricing` è quello che vale la pena conoscere: è cross-app per progettazione,
l'indice del database viene allocato dal daemon anziché essere scritto da te, e
nient'altro fornisce a un'app una connessione al Redis di un'altra app.

Omnitron legge queste impostazioni, effettua il provisioning dell'infrastruttura
mancante e inietta le variabili d'ambiente risolte (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) nell'app all'avvio. L'app non inserisce mai in modo statico gli
indirizzi dell'infrastruttura.

→ Riferimento completo: [Infrastruttura](./infrastructure.md).

### Hook del ciclo di vita {#lifecycle-hooks}

Gli `hooks` a livello di app e di processo hanno la stessa struttura:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Gli hook a livello di processo sovrascrivono quelli a livello di app. Usa
`beforeStart` per verifiche preliminari sullo schema, `afterStart` per il
priming della cache, `onHealthCheck` per esporre controlli personalizzati al
probe di integrità. Restituisci `checks` dotati di nome con valori `message`
azionabili: campi arbitrari come `details` non fanno parte del contratto di
integrità del processo. Il daemon preserva i nomi dei controlli e i messaggi
sia per la CLI sia per la Console. Vedi [prontezza del dominio](./diagnostics.md#domain-readiness).

### Route personalizzate {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Le route personalizzate affiancano i servizi esposti tramite Netron sullo
stesso trasporto HTTP.

## Configurazione del daemon — `IDaemonConfig` (non di progetto) {#daemon-config--idaemonconfig-not-project-config}

La configurazione propria del daemon — percorsi, porte, ruolo, cluster, segreti,
health-monitor — **non** si trova in `omnitron.config.ts`. I valori predefiniti
sono integrati nel codice (vedi [Daemon / valori predefiniti di configurazione](./daemon.md#daemon-configuration)).
Le policy di istanza supportate vanno salvate in `~/.omnitron/config.json` (o nella
directory `OMNITRON_HOME` selezionata). I flag CLI e le variabili d'ambiente
sovrascrivono solo le impostazioni che espongono esplicitamente. Si tratta di
impostazioni di avvio, non di modifiche a caldo.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  ownerRecovery?: { authorityFile?: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseStore?:     { root?: string; retention?: { keepPerStack?: number; maxAgeDays?: number } };
  releaseBuildConcurrency?: number;
  executionHost?:    { mode?: 'coupled' | 'resident'; socketPath?: string };
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  webapp?:           { enabled?: boolean; distDir?: string };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

### Policy di backup del database {#database-backup-policy}

Unisci questo campo nel file `config.json` esistente del daemon, preservandone le
altre impostazioni e i permessi privati del file:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Il valore è un intero positivo in millisecondi, al massimo `86400000` (24 ore).
Se omesso, vengono selezionati 30 minuti. Lo stesso budget copre ogni dump e
ripristino PostgreSQL locale o Docker, inclusi stream, compressione e pubblicazione
durevole dei file. Valori non validi impediscono l'avvio prima che le RPC di
backup e le pianificazioni diventino disponibili. I trasferimenti di oggetti S3 e
gli archivi Tor non utilizzano questa impostazione.

Carica una policy modificata tramite un riavvio pianificato o una
[sostituzione del backend](./backend-handoff.md) verificata. Leggi il valore
effettivo di `databaseTimeoutMs` e l'ultimo passaggio pianificato con
`omnitron backup schedules --json`. La scadenza include il tempo impiegato per
scrivere un archivio in crescita. Allo scadere del timeout, la diagnostica
segnala la fase e i byte dell'archivio elaborati. Per un dump gzip questo
conteggio rappresenta i byte compressi. PostgreSQL segnala separatamente
l'avanzamento del trasferimento non compresso. Verifica che lo storage abbia
spazio per l'intero archivio quando aumenti il budget. L'SQL applicato prima
della scadenza di un ripristino può rimanere nel database. Vedi
[backup e ripristino](./cli.md#backups).

#### Escludere database locali dai dump pianificati {#scheduled-database-exclusions}

Il sorgente 0.4.13 aggiunge `backups.scheduledDatabaseExclusions` al file
`config.json` del daemon. Impostalo su un elenco di target esatti nel formato
`project/stack/database`. Una voce che indica `project/stack` copre ogni
database PostgreSQL in quello stack su questo host. Ad esempio, uno sviluppatore
può escludere una cache riproducibile e un ambiente temporaneo mentre la
pianificazione oraria esistente continua a proteggere gli altri database.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Una lista omessa o vuota include tutti i database idonei. Il daemon applica la
policy all'avvio per i passaggi pianificati `all`, `full` e per singolo
database. I backup del control plane, dello stato del daemon e di altre risorse
mantengono il loro ambito normale. Dopo un riavvio o una sostituzione del backend
verificati, `omnitron backup schedules --json` mostra le esclusioni caricate, i
database raggiungibili coperti e le esclusioni registrate da ciascun passaggio.
Il backup e il ripristino manuali continuano a utilizzare l'origine registrata
del database. La rotazione pianificata conserva gli archivi appartenenti a un
database escluso e preserva anche gli archivi più vecchi quando la loro origine
registrata potrebbe corrispondere a un'esclusione. Gli altri database mantengono
la rotazione normale.

## DTO di runtime (restituiti via RPC) {#runtime-dtos-returned-by-rpc}

Queste strutture compaiono nell'output JSON di `omnitron status` e nei dati
della webapp.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Definiti in `src/config/types.ts` — fai riferimento a quel file per la
struttura esatta dei campi. La CLI e la webapp li utilizzano direttamente tramite
il `DaemonClient` tipizzato.

## Validazione {#validation}

`defineSystem()` esegue la validazione in modo sincrono al caricamento del modulo:

| Controllo                                      | Eccezione                                        |
| ---------------------------------------------- | ------------------------------------------------ |
| `name` mancante o non stringa                  | `DefineSystemError`                              |
| `processes` vuoto                              | `DefineSystemError('At least one process must be defined')` |
| Processo senza `name`                          | `DefineSystemError('Every process must have a name')` |
| Processo senza `module`                        | `DefineSystemError('Process X must have a module path')` |
| Nome di processo duplicato                     | `DefineSystemError('Duplicate process name X')`  |
| Porta HTTP non intera nell'intervallo 1–65535  | `DefineSystemError('Process X has invalid HTTP port N')` |
| Porta WebSocket non intera nell'intervallo 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |

Le configurazioni non valide falliscono a `import('bootstrap.js')` — il daemon
espone l'errore e contrassegna l'app come `errored`.

## Comportamento del loader {#loader-behaviour}

`loader.ts` rileva automaticamente `omnitron.config.ts` risalendo dalla
directory corrente (CWD) all'esecuzione della CLI. Ordine di risoluzione:

1. Flag esplicito `--config <path>` su `omnitron up`.
2. `omnitron.config.ts` nella CWD.
3. `omnitron.config.ts` risalendo nelle directory padre fino alla radice del filesystem.

La proprietà `cwd` su `IEcosystemAppEntry` viene impostata automaticamente alla
directory della configurazione che ha dichiarato l'app — i percorsi relativi
all'interno della voce dell'app si risolvono rispetto alla radice del progetto,
non alla directory di lavoro del daemon. L'override manuale è raramente necessario.

## Struttura consigliata {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — artefatto compilato
  - `ingest/`
- `infra/`
  - `nginx/` — configurazioni gateway (riferite da ecosystem.gateway)
- `package.json`
:::

## Anti-pattern {#anti-patterns}

- **Inserire segreti in `omnitron.config.ts`.** Il file viene
  committato nel repository. Usa `omnitron secret set` e leggili tramite
  `process.env` all'interno dell'app.
- **Mescolare `bootstrap` e `script` sulla stessa app.** Scegline uno:
  `bootstrap` per il nuovo codice, `script` solo per le app classiche
  legacy.
- **Inserire numeri di porta hardcoded tra gli stack.** Usa `portOffsets`
  in modo che dev e staging possano coesistere sullo stesso host.
- **`instances > 1` senza `topology.expose`.** I worker del pool
  sono invisibili ai sibling senza `expose`. Aggiungilo oppure
  elimina il pool.
- **`critical: true` ovunque.** In questo modo qualsiasi crash abbatte
  il daemon. Riserva `critical` all'unica app la cui assenza
  invalida realmente il deployment.
- **Modificare a mano `config/default.json` per aggiungere infrastruttura**
  invece di usare `OmnitronAppConfig`. Lo schema è
  validato — l'approccio dichiarativo è la strada giusta.

## Policy SSH interattiva {#interactive-ssh-policy}

`IDaemonConfig.terminal` accetta `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` e `disconnectTimeoutMs` durante la costruzione o l'avvio programmatico di un daemon (`DaemonStartOptions`). Non viene letto da `omnitron.config.ts`. Vedi la [tabella delle policy SSH e i valori predefiniti](./terminal.md#session-lifetime-and-limits).


## Esportazioni del workspace file {#file-workspace-exports}

`files` in `~/.omnitron/config.json` configura l'accesso ai file da parte dell'amministratore per singolo nodo; non è un'impostazione dell'ecosistema di progetto. Se omesso, espone il filesystem `/` nei limiti dei permessi del sistema operativo del daemon. Imposta `enabled: false` o `roots: []` per disabilitare le esportazioni. Un array `roots` esplicito sostituisce il comportamento predefinito con voci `{ id, label, path, readOnly? }`. Vedi [Workspace file](./files.md#configure-access-per-node) per esempi di configurazione e limiti.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — cosa guidano queste configurazioni
- [Daemon](./daemon.md) — configurazione propria e ciclo di vita
- [Orchestratore](./orchestrator.md) — in cosa si trasforma `defineSystem`
  all'avvio
- [Infrastruttura](./infrastructure.md) — approfondimento su `OmnitronAppConfig`
- [CLI](./cli.md) — comandi che leggono questa configurazione
