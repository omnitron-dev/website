---
sidebar_position: 7
id: "it/omnitron/configuration"
slug: "/it/docs/omnitron/configuration"
title: "Configurazione"
description: "Ogni campo di omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "it"
canonicalId: "omnitron/configuration"
canonicalSha256: "d5285bb2ba1846db"
---

# Configurazione {#configuration}

Un repository corrisponde a un [progetto con più stack](./projects.md). Usa la
configurazione root per le definizioni condivise delle applicazioni; eventuali
configurazioni aggiuntive possono contribuire con stack denominati senza creare
progetti aggiuntivi.

Omnitron è governato da due file:

| File | Scopo | Importazioni |
| ---- | ----- | ------------ |
| `omnitron.config.ts` (root del repo) | **Ecosystem** — quali app esistono, stack, infrastruttura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per app) | **System** — quali processi esegue l'app | `defineSystem({ ... })` |

L'ecosystem esporta dati o una factory come `default`; il bootstrap esporta la
propria definizione di sistema. Il loader dell'ecosystem cerca nella directory
del progetto selezionato `omnitron.config.ts`, poi `.js`, poi `.mjs`. È possibile
selezionare un file esplicito con `loadEcosystemConfigFile`. Il demone legge il
bootstrap di ciascuna app all'avvio.

Verificato rispetto a `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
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

Il supervisore, il monitoraggio e il logging utilizzano i propri valori predefiniti
quando le rispettive sezioni di configurazione vengono omesse.

### Factory e letture fresche della configurazione {#factories-and-fresh-configuration-reads}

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

`runtime` è la fase predefinita. Il normale builder di release fornisce `release`;
non ha bisogno di leggere il token dell'esempio. L'applicazione selezionata
nell'esempio deve comunque dichiarare un bootstrap, uno script o un riferimento
esatto a una release. Gli input di build e le registrazioni importate partecipano
all'[ammissione dei sorgenti](./releases.md).

Ogni lettura valuta il file effettivo e il suo intero grafo di importazioni nativo
in un nuovo processo di breve durata. La modifica di un'importazione transitiva ha
effetto al ricaricamento successivo; non viene conservata alcuna cache ESM o
CommonJS da una selezione precedente. TypeScript, `import.meta.url`, `createRequire`,
la directory di lavoro chiamante e l'ambiente corrente mantengono il loro significato
abituale. I percorsi relativi delle app vengono successivamente ancorati alla directory
di configurazione; un `cwd` assoluto esplicito viene conservato.

La factory restituisce oggetti dichiarativi semplici, array e valori primitivi
finiti. I valori `undefined` opzionali vengono preservati. Funzioni all'interno
del risultato, accessor, istanze di classi, cicli, symbol e valori bigint vengono
rifiutati anziché essere rimossi o convertiti silenziosamente. Inserisci gli hook
eseguibili del ciclo di vita in `defineSystem`, non nel risultato dell'ecosystem.
Una factory non deve avviare servizi né fare affidamento sulla modifica di
`process.env` del controller: il suo processo termina dopo la lettura. La
configurazione resta codice eseguibile attendibile con accesso al filesystem e alla
rete; questo isolamento controlla la freschezza e la durata, non i permessi.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` ha un valore predefinito di 60 secondi e accetta
un valore positivo fino a dieci minuti. Le letture di definizione ed ecosystem
utilizzano lo stesso ciclo di vita del processo figlio: il chiamante attende il
risultato e l'uscita del processo, una scadenza termina il processo di lettura e
la disconnessione del padre interrompe una lettura asincrona in sospeso. L'output è
privato e limitato a 1 MiB; i dati restituiti sono limitati a 16 MiB. I fallimenti
conservano un motivo e una causa di dimensione limitata e con credenziali oscurate.
L'output delle importazioni non contamina il JSON della CLI.

### Campi di primo livello — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Campo          | Tipo                                                       | Obbligatorio | Predefinito                          |
| -------------- | ---------------------------------------------------------- | :----------: | ------------------------------------ |
| `project`      | `string`                                                   |              | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓       | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |              | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |              | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |              | porta `8080`, immagine `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |      ✓       | one_for_one / 5 / 60 000 ms / expo   |
| `monitoring`   | `{ healthCheck, metrics }`                                 |      ✓       | 15 s / 5 s                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓       | info / 50 MB / 10 / true / 14 giorni |

`StackName` è `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Ogni voce in `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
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
| `bootstrap`     | Percorso sorgente o compilato del bootstrap, relativo a `cwd` o assoluto  |
| `script`        | Percorso a un `main.ts` classico (app legacy a processo singolo)          |
| `enabled`       | `false` salta l'app durante `startAll`                                    |
| `critical`      | Un crash oltre `maxRestarts` arresta il **demone**                        |
| `dependsOn`     | Attende che queste app risultino sane prima di avviare questa             |
| `env`           | Variabili d'ambiente a livello di app unite sopra l'ambiente di processo  |
| `cwd`           | Base per i percorsi relativi; impostata automaticamente alla directory della configurazione |
| `restartPolicy` | Override per singola app della `supervision` dell'ecosystem (incluso `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) che importa un artefatto di release verificato dal produttore |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Entry point compilato, entry di verifica solo per richieste e root del confine installato per app supportate da release |
| `startupTimeout`| Ms massimi per l'handshake di prontezza prima che sia considerato fallito (predefiniti: `60_000` ms per i figli bootstrap, `30_000` ms per le app `script` classiche) |
| `watch`         | File watching in modalità dev: stringa=directory; configurazione completa; oppure `false` |

Una voce dell'ecosystem descrive una singola applicazione. Dichiara il numero di
repliche sulle singole voci di processo in `defineSystem` tramite `processes[].instances`;
una voce `script` classica avvia un processo. Non esiste alcun override `instances`
a livello di applicazione. Un moltiplicatore diverso dall'unità in una configurazione
esistente viene rifiutato prima delle modifiche al ciclo di vita, anziché avviare
silenziosamente meno processi di quelli richiesti. Il ridimensionamento del pool a
runtime usa `omnitron scale <app> <count> --process <pool>` e non riscrive la
topologia dichiarata.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contiene da 1 a 16 controlli con nome univoco. `intervalMs` (1–300 secondi,
predefinito 5 secondi) limita il riutilizzo dei risultati; `timeoutMs` (100 ms–10 secondi,
predefinito 3 secondi) limita ciascun controllo HTTP. Le probe HTTP dichiarano `url`,
`expectedStatus` opzionale di successo ed `expect` opzionale con 1–16 campi scalari
JSON esatti. Una probe heartbeat per applicazione classica dichiara `file` relativo
a `cwd` e `maxAgeMs` (1 secondo–24 ore). Combina più controlli di dominio in quel
report. Le applicazioni bootstrap segnalano il lavoro completato tramite `hooks.onHealthCheck`.
Vedi [esempi di readiness e heartbeat](./diagnostics.md#classic-services-and-completed-work).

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
una directory `test`; `['test/**']` non è un glob e non corrisponde ad alcun segmento.
I valori predefiniti includono `node_modules`, `dist`, `.git` e le directory di test.
Le modifiche ai sorgenti bootstrap utilizzano il grafo di importazioni del compilatore,
comprese le librerie del workspace. Vedi la [ricetta di sviluppo](./recipes.md) per
entrambe le modalità del watcher.

Watch è una policy a livello di applicazione all'interno di un owner condiviso. Le
release installate sono escluse sia dai watcher sia dalla compilazione dei sorgenti,
anche quando altre applicazioni usano la modalità di sviluppo. Il loro `releaseRoot`
delimita il confine di esecuzione installato; le ricevute di avvio e i controlli
di integrità continuano ad autenticarne i file. Non aggiungere `releaseRoot` a una
voce sorgente per aggirare l'ammissione delle release.

`watch: false` sopprime la ricompilazione e il riavvio automatici per una voce
sorgente; un riavvio esplicito compila comunque i suoi sorgenti TypeScript correnti.
La disabilitazione del watch attende lo smantellamento del watcher e annulla i riavvii
automatici in coda. La riabilitazione riconcilia le modifiche effettuate mentre era
disabilitato, senza richiedere un'altra modifica.

Se un'applicazione viene ridefinita esplicitamente mentre un riavvio la sta già
arrestando, la richiesta di riavvio precedente viene annullata, inclusa una
ridefinizione identica. L'applicazione rimane arrestata con la sua definizione
corrente; ispezionala e avviala esplicitamente. La sola disabilitazione del watch
globale lascia completare un riavvio già ammesso quando la definizione
dell'applicazione non è cambiata.

L'arresto e la ripresa di uno stack installato mantengono la sua release verificata
indipendentemente da questa policy di watch. Queste garanzie richiedono un execution
owner aggiornato; l'aggiornamento del solo controller non può modificare il watcher
già caricato in un owner più vecchio.

### `IStackConfig` {#istackconfig}

Uno stack delimita un ambiente all'interno di un progetto. L'avvio e il ripristino
automatico ammettono gli stack abilitati in modo indipendente: la disponibilità
locale di Docker non blocca il collegamento remoto né gli stack che usano
infrastruttura esterna. I fallimenti di provisioning restano associati allo stack
interessato, che ritenta con il proprio backoff esponenziale da uno a quindici minuti.
Gli stack in esecuzione e degradati restano sotto la supervisione delle applicazioni;
il ripristino non li riavvia in blocco.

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
| `type`            | `local` — host singolo; `remote` — singolo host remoto; `cluster` — multi-nodo      |
| `infrastructureOwnership` | `stack` (predefinito) possiede provisioning/migrazioni; `controller` è un'allocazione di nodo generata non proprietaria; `external` usa servizi esistenti configurati esplicitamente |
| `managedOrigin`   | Associazione obbligatoria progetto/stack sorgente per le allocazioni `controller`; mai dedotta dal basename di un progetto |
| `watch`           | Predefinito `true` per le app sorgente gestite; disabilita esplicitamente quando necessario |
| `nodes`           | Per `remote`/`cluster`: elenco dei partecipanti `IStackNode`                        |
| `infrastructure`  | Override per singolo stack dell'`infrastructure` dell'ecosystem                    |
| `settings`        | Prefisso dei container, offset delle porte, env, livello di log                      |
| `apps`            | `'all'` o elenco esplicito — quali app dell'ecosystem vengono eseguite in questo stack |
| `portRange`       | Alloca automaticamente le porte per i servizi dello stack entro questo intervallo    |
| `serviceOverrides`| Override per singolo servizio dell'infrastruttura dichiarata (puntare a un host esterno, ecc.) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Puntatori locali al destinatario dell'installazione di release verificata (mai forniti tramite RPC di handoff) |

Le modalità non proprietarie si applicano solo alle allocazioni locali delle
applicazioni. Mantengono le impostazioni esplicite di connessione dell'applicazione,
rifiutano le dichiarazioni infrastrutturali a livello di stack e i `serviceOverrides`
e ignorano i valori predefiniti dell'infrastruttura dell'ecosystem che potrebbero
appartenere ad altri stack. La rilevazione dei requisiti non autorizza un nodo a
creare servizi sostitutivi né a eseguire le loro migrazioni. Vedi [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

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

Ogni nodo remoto esegue il proprio demone omnitron (tipicamente come
**slave**). Il demone master coordina la replica dello stato tramite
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

Gli offset delle porte consentono di eseguire gli stack `dev` e `staging` affiancati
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

| Strategia       | Comportamento                                                                          |
| --------------- | -------------------------------------------------------------------------------------- |
| `one_for_one`   | Riavvia solo l'app andata in crash; le altre continuano                                |
| `one_for_all`   | Riavvia tutte le app quando una va in crash (riavvio atomico dello stack)              |
| `rest_for_one`  | Riavvia l'app andata in crash + ogni app avviata dopo di essa (ripristino a cascata)   |

Valori predefiniti: `one_for_one` / `5` riavvii / finestra di `60 000` ms /
backoff esponenziale `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Campo                     | Effetto                                          |
| ------------------------- | ------------------------------------------------ |
| `healthCheck.interval`    | Frequenza di esecuzione delle probe (predefinito 15 s) |
| `healthCheck.timeout`     | Timeout per singola probe (predefinito 5 s)      |
| `metrics.interval`        | Cadenza di campionamento (predefinito 5 s)       |
| `metrics.historyMaxAge`   | Durata della cronologia persistente (`7d` per impostazione predefinita); Titan valida la durata |
| `metrics.retention`       | Impostazione numerica legacy; non controlla lo store persistente |
| `alertSink`               | Destinazione di consegna Netron opzionale `{ app, service, method, host? }` per gli avvisi del demone |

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
`databaseRetentionDays` limita la **tabella** — uno store diverso con una
modalità di guasto diversa, e finché non esisteva la tabella non aveva alcun limite:
l'host di sviluppo ha raggiunto 13 GB di `logs`. Due settimane sono sufficienti per
indagare su un incidente del fine settimana e abbastanza brevi perché la tabella smetta
di essere l'elemento più grande sul disco.

La retention elimina le righe, ma non riduce le dimensioni del file. Postgres mantiene
le pagine liberate all'interno della tabella e le riutilizza, quindi una tabella che è stata
molto grande rimane grande su disco — `doctor` lo segnala separatamente come `db.bloated`
e suggerisce di recuperare lo spazio con `VACUUM FULL` o `pg_repack`. Una tabella `logs`
molto più grande rispetto al conteggio delle righe attive indica che la retention sta funzionando
e che lo spazio semplicemente non viene restituito al sistema operativo.

Il demone disattiva la retention (**off**) quando la chiave è assente dalla configurazione
che riceve — un valore predefinito errato impostato nel collector eliminerebbe una cronologia
che nessuno ha chiesto di cancellare. Le configurazioni caricate nel modo normale includono
il valore predefinito indicato sopra; quelle assemblate a mano no.

Gli override per singola app si trovano in `IAppDefinition.observability.logging`
(vedi `defineSystem` più avanti).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Quando configurato, Omnitron esegue il provisioning di un container gateway
OpenResty/Lua per stack — reverse proxy, modalità di manutenzione (guidata
da Redis), rate limiting, futuro PoW captcha.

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
| `auth`           | Auth manager a livello di app / configurazione JWT                                                                                  |              |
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
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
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
  dell'applicazione. I pool utilizzano il dispatch bilanciato; i singleton seguono il
  rispettivo processo figlio corrente.
- `access: [...]` — elenco dei nomi dei servizi Netron necessari a questo
  processo. Il bootstrap inietta i proxy nella DI sotto
  `createToken('topology:{ServiceName}')`.

I nomi dei servizi vengono risolti all'interno di un singolo avvio dell'applicazione. Nomi identici in un altro
progetto o stack sono indipendenti; provider duplicati all'interno della stessa applicazione fanno fallire
l'avvio. Vedi [isolamento dei servizi dell'applicazione](./topology.md#application-service-isolation).

`access` dichiara i proxy fratelli da iniettare. I processi di una stessa applicazione condividono
il suo namespace privato dei servizi. Non crea isolamento a livello di sistema operativo né
autorizzazione per singolo metodo tra tali processi fratelli.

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
su tali protocolli da questo processo specifico.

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

La strategia `auto` utilizza l'autoscaler di `titan-pm`: l'orchestratore
aggiunge / rimuove i worker in base ai target. `fixed` mantiene il numero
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

`auth: false` la disabilita esplicitamente; se omesso, eredita l'autenticazione
dell'app.

### `OmnitronAppConfig` — infrastruttura dichiarativa (`config/default.json` per singola app) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Risiede in `config/default.json` sotto la chiave `omnitron` (non in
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

`services` attiva capacità condivise che il demone collega automaticamente per te,
anziché infrastruttura di cui esegue il provisioning:

| Flag | Cosa collega |
| ---- | ------------ |
| `discovery` | Registra l'app nel service discovery |
| `notifications` | Collega l'app al database Redis delle notifiche |
| `pricing` | Inietta `pricingRedis` — host, porta, password e **l'indice del database Redis dell'app pricing stessa** — in modo che questa app possa leggere i dati dei prezzi alla fonte invece di richiederli via RPC |

Vale la pena sapere che `pricing` esiste: è cross-app per progettazione,
l'indice del database viene allocato dal demone anziché scritto manualmente, e
nient'altro fornisce a un'app una connessione al Redis di un'altra app.

Omnitron legge queste configurazioni, esegue il provisioning dell'infrastruttura mancante e
inietta nell'app all'avvio le variabili d'ambiente risolte (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`). L'app non inserisce mai in modo hardcoded gli indirizzi dell'infrastruttura.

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

Gli hook a livello di processo sovrascrivono quelli a livello di app. Usa `beforeStart` per
verifiche di integrità dello schema, `afterStart` per il priming della cache e
`onHealthCheck` per esporre controlli personalizzati alla probe di stato. Restituisci `checks`
con nome e valori `message` azionabili: campi arbitrari come `details`
non fanno parte del contratto di salute del processo. Il demone preserva i nomi dei controlli
e i messaggi sia per la CLI che per la Console. Vedi [prontezza del dominio](./diagnostics.md#domain-readiness).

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

Le route personalizzate coesistono con i servizi esposti tramite Netron sullo
stesso trasporto HTTP.

## Configurazione del daemon — `IDaemonConfig` (non configurazione di progetto) {#daemon-config--idaemonconfig-not-project-config}

La configurazione propria del daemon — percorsi, porte, ruolo, cluster, segreti,
monitoraggio dello stato — **non** si trova in `omnitron.config.ts`. I valori predefiniti
sono integrati (vedi [Daemon / valori predefiniti di configurazione](./daemon.md#daemon-configuration)).
Rendi persistenti le policy di istanza supportate in `~/.omnitron/config.json` (o nella directory
`OMNITRON_HOME` selezionata). I flag della CLI e le variabili d'ambiente sovrascrivono solo le
impostazioni che espongono esplicitamente. Si tratta di impostazioni di avvio, non di mutazioni a runtime.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Due impostazioni aggiuntive a livello di istanza vengono archiviate in `SavedDaemonConfig`
(`~/.omnitron/config.json`) anziché direttamente su `IDaemonConfig`: `webapp?: boolean`
(se avviare automaticamente il server della Console) e `releaseStore?: ReleaseStoreConfig`
(archivio di artefatti compatibile con S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`).

### Policy di backup del database {#database-backup-policy}

Unisci questo campo nel file `config.json` esistente del daemon, preservando le altre
impostazioni e i permessi privati del file:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Il valore è un intero positivo in millisecondi, al massimo `86400000` (24 ore).
L'omissione seleziona 30 minuti. Lo stesso budget copre ciascun dump e ripristino
PostgreSQL locale o Docker, inclusi stream, compressione e pubblicazione durevole
dei file. Valori non validi impediscono l'avvio prima che le RPC di backup e le pianificazioni
diventino disponibili. I trasferimenti di oggetti S3 e gli archivi Tor non utilizzano questa impostazione.

Carica una policy modificata tramite un riavvio pianificato o una
[sostituzione del backend](./backend-handoff.md) verificata. Leggi il valore effettivo di
`databaseTimeoutMs` e l'ultimo passaggio pianificato con
`omnitron backup schedules --json`. La scadenza include il tempo impiegato per scrivere un
archivio in crescita. Allo scadere, la diagnostica segnala la fase e i byte di archivio
elaborati. Per un dump gzip questo conteggio rappresenta i byte compressi. PostgreSQL segnala
separatamente l'avanzamento del trasferimento non compresso. Verifica che lo storage abbia spazio per
l'intero archivio quando aumenti il budget. L'SQL applicato prima della scadenza di un ripristino
può rimanere nel database. Vedi [backup e ripristino](./cli.md#backups).

#### Escludere database locali dai dump pianificati {#scheduled-database-exclusions}

La versione 0.4.13 aggiunge `backups.scheduledDatabaseExclusions` al file
`config.json` del daemon. Impostalo su un elenco di target esatti
`project/stack/database`. Una voce che indica `project/stack` copre ogni
database PostgreSQL in quello stack su questo host. Ad esempio, uno sviluppatore può
escludere una cache riproducibile e un ambiente temporaneo mentre la pianificazione oraria
esistente continua a proteggere gli altri database.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Un elenco omesso o vuoto include ogni database idoneo. Il daemon applica
la policy all'avvio ai passaggi pianificati `all`, `full` e su singolo database.
I backup di control-plane, daemon-state e di altre risorse mantengono il loro ambito normale.
Dopo un riavvio verificato o una sostituzione del backend, `omnitron backup schedules --json`
mostra le esclusioni caricate, i database raggiungibili che coprono e le esclusioni
registrate da ciascun passaggio. Il backup e il ripristino manuali continuano a utilizzare l'origine del database
registrata. La rotazione pianificata conserva gli archivi appartenenti a un database escluso.
Preserva inoltre gli archivi più vecchi quando la loro origine registrata potrebbe corrispondere a un'esclusione.
Gli altri database mantengono la loro rotazione normale.

## DTO di runtime (restituiti da RPC) {#runtime-dtos-returned-by-rpc}

Queste strutture compaiono nell'output JSON di `omnitron status` e nei
dati della webapp.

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
  workspace?: string;
  release?:   unknown;
  generation?: string;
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
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Definiti in `src/config/types.ts` — fai riferimento a quel file per la forma esatta dei
campi. La CLI e la webapp li consumano direttamente tramite il
`DaemonClient` tipizzato.

## Validazione {#validation}

`defineSystem()` valida in modo sincrono al caricamento del modulo:

| Verifica                                      | Solleva                                         |
| --------------------------------------------- | ----------------------------------------------- |
| `name` mancante o non stringa                 | `DefineSystemError`                             |
| `processes` vuoto                             | `DefineSystemError('At least one process must be defined')` |
| Processo senza `name`                         | `DefineSystemError('Every process must have a name')` |
| Processo senza `module`                       | `DefineSystemError('Process X must have a module path')` |
| Nome di processo duplicato                    | `DefineSystemError('Duplicate process name X')` |
| Porta HTTP non intera 1–65535                 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Porta WebSocket non intera 1–65535            | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `rateLimit` su un processo senza porta HTTP/WS o policy non serializzabile | `DefineSystemError` (`validateRateLimits`) |

Le configurazioni non valide falliscono in `import('bootstrap.js')` — il daemon
segnala l'errore e contrassegna l'app come `errored`.

## Comportamento del loader {#loader-behaviour}

`loadEcosystemConfig(cwd)` in `loader.ts` cerca `omnitron.config.ts`,
`omnitron.config.js` e `omnitron.config.mjs` **direttamente dentro `cwd`** —
non risale le directory superiori. Quando si esegue `omnitron up`, la risoluzione verifica:

1. `--config <path>` esplicito.
2. `--project <name>` esplicito nel registro dei progetti.
3. Progetto registrato corrispondente a `cwd` (`omnitron.config.ts` direttamente in `cwd`).
4. Primo progetto registrato, poi `loadEcosystemConfig(cwd)`.

Gli stack definiti dall'utente salvati in `omnitron.stacks.json` nella directory del progetto vengono
uniti sotto le dichiarazioni di `omnitron.config.ts` (`config.stacks` ha la
precedenza in caso di collisioni di nomi). `@omnitron-dev/omnitron/config` esporta inoltre
`createOmnitronConfigSchema(z)` (validatore Zod per il blocco `omnitron` in
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` e `DAEMON_SERVICE_ID`.

`cwd` su `IEcosystemAppEntry` viene impostato automaticamente alla directory
della configurazione che ha dichiarato l'app — i percorsi relativi all'interno della voce dell'app
si risolvono rispetto alla root del progetto, non alla directory di lavoro
del daemon. Una sovrascrittura manuale è raramente necessaria.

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
  - `nginx/` — configurazioni gateway (referenziate da ecosystem.gateway)
- `package.json`
:::

## Anti-pattern {#anti-patterns}

- **Inserire segreti in `omnitron.config.ts`.** Il file viene
  sottoposto a commit. Usa `omnitron secret set` e leggi tramite `process.env`
  all'interno dell'app.
- **Mescolare `bootstrap` e `script` sulla stessa app.** Scegline uno:
  `bootstrap` per il nuovo codice, `script` solo per le app classiche
  legacy.
- **Impostare porte hardcoded tra gli stack.** Usa `portOffsets` affinché
  dev / staging possano coesistere sullo stesso host.
- **`instances > 1` senza `topology.expose`.** I worker del pool
  risultano invisibili ai processi fratelli senza `expose`. Aggiungilo oppure
  rimuovi il pool.
- **`critical: true` ovunque.** In tal caso qualsiasi crash abbatte il
  daemon. Riserva `critical` all'unica app la cui assenza
  invalida davvero il deployment.
- **Modificare manualmente `config/default.json` per aggiungere infrastruttura**
  invece di usare `OmnitronAppConfig`. Lo schema è
  validato — l'approccio dichiarativo è la strada giusta.

## Policy SSH interattiva {#interactive-ssh-policy}

`IDaemonConfig.terminal` accetta `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` e `disconnectTimeoutMs` quando si costruisce o si avvia un daemon programmaticamente (`DaemonStartOptions`). Non viene letto da `omnitron.config.ts`. Vedi la [tabella delle policy SSH e i valori predefiniti](./terminal.md#session-lifetime-and-limits).


## Esportazioni del workspace di file {#file-workspace-exports}

`files` in `~/.omnitron/config.json` configura l'accesso ai file dell'amministratore per nodo; non è un'impostazione dell'ecosistema di progetto. L'omissione espone il filesystem `/` nei limiti dei permessi del sistema operativo del daemon. Imposta `enabled: false` o `roots: []` per disabilitare le esportazioni. Un array `roots` esplicito sostituisce il valore predefinito con voci `{ id, label, path, readOnly? }`. Vedi [Workspace di file](./files.md#configure-access-per-node) per esempi di configurazione e limiti.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — ciò che queste configurazioni pilotano
- [Daemon](./daemon.md) — configurazione propria e ciclo di vita
- [Orchestratore](./orchestrator.md) — ciò che `defineSystem` diventa
  all'avvio
- [Infrastruttura](./infrastructure.md) — approfondimento su `OmnitronAppConfig`
- [CLI](./cli.md) — comandi che leggono questa configurazione
