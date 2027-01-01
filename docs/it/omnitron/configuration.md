---
sidebar_position: 7
id: "it/omnitron/configuration"
slug: "/it/docs/omnitron/configuration"
title: "Configurazione"
description: "Ogni campo di omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "it"
canonicalId: "omnitron/configuration"
canonicalSha256: "b3bc8daee1cce9d6"
---

# Configurazione {#configuration}

Un repository corrisponde a un [progetto con più stack](./projects.md). Usa la
configurazione principale per le definizioni condivise delle applicazioni; configurazioni
aggiuntive possono contribuire stack con nome senza creare altri progetti.

Omnitron è guidato da due file:

| File | Scopo | Import |
| ---- | ----- | ------ |
| `omnitron.config.ts` (root del repo) | **Ecosistema** — quali app esistono, stack, infrastruttura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per singola app) | **Sistema** — quali processi esegue l'app | `defineSystem({ ... })` |

L'ecosistema esporta dati o una factory come `default`; il bootstrap esporta la
propria definizione di sistema. Il loader dell'ecosistema cerca nella directory del
progetto selezionato `omnitron.config.ts`, poi `.js`, quindi `.mjs`. È possibile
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

Supervisore, monitoraggio e logging utilizzano i rispettivi valori predefiniti quando le relative sezioni di configurazione vengono omesse.

### Factory e letture fresche della configurazione {#factories-and-fresh-configuration-reads}

Una factory asincrona può separare gli input di build dai segreti di runtime:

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

`runtime` è la fase predefinita. Il builder di release ordinario fornisce `release`;
non ha bisogno di leggere il token dell'esempio. L'applicazione selezionata nell'esempio
deve comunque dichiarare un bootstrap, uno script o un riferimento esatto di release.
Gli input di build e le registrazioni importate partecipano all'[ammissione dei sorgenti](./releases.md).

Ogni lettura valuta il file effettivo e il suo intero grafo di import nativo in un
nuovo processo di breve durata. La modifica di un import transitivo ha effetto al
ricaricamento successivo; non viene conservata alcuna cache ESM o CommonJS da una
selezione precedente. TypeScript, `import.meta.url`, `createRequire`, la directory di
lavoro chiamante e l'ambiente corrente mantengono il loro significato abituale. I
percorsi relativi delle app vengono successivamente ancorati alla directory di
configurazione; un `cwd` assoluto esplicito viene mantenuto.

La factory restituisce oggetti dichiarativi semplici, array e valori primitivi
finiti. I valori `undefined` opzionali vengono preservati. Funzioni all'interno del
risultato, accessor, istanze di classe, cicli, symbol e valori bigint vengono rifiutati
anziché essere rimossi o convertiti silenziosamente. Inserisci gli hook eseguibili del
ciclo di vita in `defineSystem`, non nel risultato dell'ecosistema. Una factory non
deve avviare servizi né fare affidamento sulla modifica di `process.env` del
controller: il suo processo termina dopo la lettura. La configurazione rimane codice
eseguibile fidato con accesso al filesystem e alla rete; questo isolamento controlla
la freschezza e la durata di vita, non i permessi.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` ha un valore predefinito di 60 secondi e accetta
un valore positivo fino a dieci minuti. Le letture della definizione e dell'ecosistema
usano lo stesso ciclo di vita del processo figlio: il chiamante attende il risultato
e la terminazione del processo, una scadenza termina forzatamente il lettore e la
disconnessione del processo padre interrompe una lettura asincrona in sospeso.
L'output è privato e limitato a 1 MiB; i dati restituiti sono limitati a 16 MiB. I
fallimenti conservano una motivazione e una causa delimitate e con credenziali oscurate.
L'output degli import non contamina il JSON della CLI.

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
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| Campo           | Scopo                                                                     |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID univoco dell'app — utilizzato da ogni comando della CLI                 |
| `bootstrap`     | Percorso del bootstrap sorgente o compilato, relativo a `cwd` o assoluto  |
| `script`        | Percorso di un `main.ts` classico (app legacy a processo singolo)         |
| `enabled`       | `false` salta l'app durante `startAll`                                    |
| `critical`      | Un arresto anomalo oltre `maxRestarts` provoca l'arresto del **demone**   |
| `dependsOn`     | Attende che queste app risultino sane prima di avviare questa             |
| `env`           | Variabili d'ambiente a livello di app unite sopra l'ambiente del processo |
| `cwd`           | Base per i percorsi relativi; impostata automaticamente sulla directory della configurazione |
| `restartPolicy` | Override per singola app di `supervision` dell'ecosistema (incluso `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) che importa un artefatto di release verificato del produttore |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Entry point compilato, entry di verifica request-only e root del perimetro installato per le app basate su release |
| `startupTimeout`| Millisecondi massimi per l'handshake di disponibilità prima di considerarlo fallito (valori predefiniti: `60_000` ms per i figli bootstrap, `30_000` ms per le app classiche `script`) |
| `watch`         | Monitoraggio file in modalità sviluppo: string=directory; configurazione completa; oppure `false` |
| `staticCheckoutFiles` | Asset statici del browser tracciati esatti e relativi a cwd (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) sulle app classiche con `watch: false` idonee per `omnitron sdk reattest` limitato al checkout |

Una voce dell'ecosistema descrive una singola applicazione. Dichiara il numero di
repliche nelle singole voci di processo di `defineSystem` con `processes[].instances`;
una voce `script` classica avvia un solo processo. Non esiste alcun override
`instances` a livello di applicazione. Un moltiplicatore diverso da uno in una
configurazione esistente viene rifiutato prima delle modifiche al ciclo di vita anziché
avviare silenziosamente meno processi di quelli richiesti. Il ridimensionamento dei
pool a runtime utilizza `omnitron scale <app> <count> --process <pool>` e non
riscrive la topologia dichiarata.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contiene 1–16 controlli con nome univoco. `intervalMs` (1–300 secondi,
predefinito 5 secondi) limita il riutilizzo dei risultati; `timeoutMs` (100 ms–10
secondi, predefinito 3 secondi) limita ciascun controllo HTTP. Le probe HTTP dichiarano
`url`, `expectedStatus` di successo opzionale e `expect` opzionale con 1–16 campi
scalari JSON esatti. Una probe di heartbeat per applicazione classica dichiara `file`
relativo a `cwd` e `maxAgeMs` (1 secondo–24 ore). Combina più controlli di dominio in
quel report. Le applicazioni bootstrap segnalano il lavoro completato tramite
`hooks.onHealthCheck`. Consulta gli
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

Il watcher del filesystem confronta interi segmenti di percorso: `['test']` esclude una directory `test`; `['test/**']` non è un glob e non corrisponde ad alcun segmento. I valori predefiniti includono `node_modules`, `dist`, `.git` e le directory di test. Le modifiche ai sorgenti di bootstrap utilizzano il grafo di importazione del compilatore, incluse le librerie del workspace. Consulta la [ricetta di sviluppo](./recipes.md) per entrambe le modalità del watcher.

Il watch è una policy applicativa all'interno di un owner condiviso. Le release installate sono escluse sia dai watcher che dalla compilazione dei sorgenti, anche quando altre applicazioni utilizzano la modalità di sviluppo. La loro `releaseRoot` delimita il confine di esecuzione installato; le ricevute di avvio e i controlli di integrità continuano ad autenticarne i file. Non aggiungere `releaseRoot` a una voce sorgente per aggirare l'ammissione della release.

`watch: false` disattiva la ricompilazione e il riavvio automatico per una voce sorgente; un riavvio esplicito compila comunque i suoi sorgenti TypeScript correnti. La disabilitazione del watch attende il rilascio del watcher e annulla i riavvii automatici in coda. La sua riabilitazione riconcilia le modifiche apportate mentre era disabilitato, senza richiedere ulteriori modifiche.

Se un'applicazione viene ridefinita esplicitamente mentre un riavvio la sta già arrestando, la richiesta di riavvio precedente viene annullata, inclusa una ridefinizione identica. L'applicazione rimane arrestata con la sua definizione corrente; ispezionala e avviala esplicitamente. La sola disabilitazione del watch globale consente a un riavvio già ammesso di completarsi quando la definizione dell'applicazione è invariata.

L'arresto e la ripresa di uno stack installato mantengono la sua release verificata indipendentemente da questa policy di watch. Queste garanzie richiedono un execution owner aggiornato; aggiornare solo il controller non può modificare il watcher già caricato in un owner precedente.

### `IStackConfig` {#istackconfig}

Uno stack delimita un ambiente all'interno di un progetto. L'avvio e il ripristino automatico ammettono gli stack abilitati in modo indipendente: la disponibilità locale di Docker non blocca il collegamento remoto né gli stack che utilizzano infrastruttura esterna. Gli errori di provisioning rimangono associati allo stack interessato, che ritenta con il proprio backoff esponenziale da uno a quindici minuti. Gli stack in esecuzione e degradati rimangono sotto la supervisione delle applicazioni; il ripristino non li riavvia in blocco.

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
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Campo             | Effetto                                                                             |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — singolo host; `remote` — singolo host remoto; `cluster` — multi-nodo      |
| `infrastructureOwnership` | `stack` (predefinito) possiede provisioning/migrazioni; `controller` è un'allocazione di nodo generata non proprietaria; `external` utilizza servizi esistenti configurati esplicitamente |
| `managedOrigin`   | Binding progetto/stack sorgente obbligatorio per le allocazioni `controller`; mai dedotto dal nome base di un progetto |
| `watch`           | Predefinito `true` per le app sorgente gestite; disabilita esplicitamente quando richiesto |
| `nodes`           | Per `remote`/`cluster`: elenco dei partecipanti `IStackNode`                        |
| `infrastructure`  | Override per singolo stack di `infrastructure` dell'ecosistema                      |
| `settings`        | Prefisso dei container, offset delle porte, env, livello di log                     |
| `apps`            | `'all'` o elenco esplicito — quali app dell'ecosistema vengono eseguite in questo stack |
| `portRange`       | Alloca automaticamente le porte per i servizi dello stack entro questo intervallo   |
| `serviceOverrides`| Override per singolo servizio dell'infrastruttura dichiarata (puntamento a host esterno, ecc.) |
| `capacity`        | `StackCapacity` opt-in (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, opzionale `monthlyCostPerHost`) utilizzato da `omnitron topology capacity` e dall'ammissione della pausa nei rolling deployment |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Puntatori all'installazione della release verificata locali al destinatario (mai forniti tramite RPC di handoff) |

Le modalità non proprietarie si applicano solo alle allocazioni applicative locali. Mantengono le impostazioni esplicite di connessione dell'applicazione, rifiutano le dichiarazioni infrastrutturali a livello di stack e `serviceOverrides` e ignorano i valori predefiniti dell'infrastruttura dell'ecosistema che potrebbero appartenere ad altri stack. Il rilevamento dei requisiti non autorizza un nodo a creare servizi sostitutivi né a eseguire le relative migrazioni. Consulta [proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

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

Ogni nodo remoto esegue il proprio daemon omnitron (tipicamente come **slave**). Il daemon master coordina la replica dello stato tramite il servizio `OmnitronSync`.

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

Gli offset delle porte consentono di eseguire gli stack `dev` e `staging` affiancati sullo stesso host:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — policy di riavvio {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Strategia       | Comportamento                                                      |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Riavvia solo l'app andata in crash; le altre continuano            |
| `one_for_all`   | Riavvia tutte le app quando una va in crash (riavvio atomico dello stack) |
| `rest_for_one`  | Riavvia l'app andata in crash + ogni app avviata dopo di essa (ripristino a cascata) |

Valori predefiniti: `one_for_one` / `5` riavvii / finestra di `60 000` ms / backoff esponenziale `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Campo                     | Effetto                                         |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Frequenza di esecuzione delle probe (predefinito 15 s) |
| `healthCheck.timeout`     | Scadenza per singola probe (predefinito 5 s)    |
| `metrics.interval`        | Cadenza di campionamento (predefinito 5 s)      |
| `metrics.historyMaxAge`   | Durata della cronologia persistente (`7d` per impostazione predefinita); Titan convalida la durata. Sui master gestiti con `storageRoots` virtuali, `ControllerMetricsStorage` protegge le riserve dell'host e adatta la cadenza di archiviazione ([osservabilità](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Impostazione numerica legacy; non controlla lo store persistente |
| `alertSink`               | Target di recapito Netron opzionale `{ app, service, method, host? }` per gli avvisi del daemon |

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

`maxSize` e `maxFiles` limitano i **file** ruotati su disco. `databaseRetentionDays` limita la **tabella** — uno store diverso con una modalità di guasto diversa, e finché non esisteva la tabella non aveva alcun limite: l'host di sviluppo aveva raggiunto 13 GB di `logs`. Due settimane sono sufficienti per indagare su un incidente del fine settimana e abbastanza brevi da evitare che la tabella resti l'elemento più grande sul disco.

La retention elimina le righe, ma non riduce la dimensione del file. Postgres mantiene le pagine liberate all'interno della tabella e le riutilizza, quindi una tabella che è stata grande rimane grande su disco — `doctor` lo segnala separatamente come `db.bloated` e indica di recuperare lo spazio con `VACUUM FULL` o `pg_repack`. Una tabella `logs` molto più grande del numero delle sue righe attive significa che la retention funziona e lo spazio semplicemente non viene restituito.

Il daemon disattiva la retention (**off**) quando la chiave è assente dalla configurazione che riceve — un valore predefinito errato scelto all'interno del collector eliminerebbe una cronologia che nessuno ha chiesto di eliminare. Le configurazioni caricate normalmente includono il valore predefinito indicato sopra; una assemblata manualmente no.

Gli override per singola app si trovano in `IAppDefinition.observability.logging` (vedi `defineSystem` più avanti).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Quando configurato, Omnitron effettua il provisioning di un container gateway OpenResty/Lua per ogni stack — reverse proxy, modalità di manutenzione (guidata da Redis), rate limiting e futuro captcha PoW.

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
| `processes`      | `IProcessEntry[]` — deve contenerne ≥ 1                                                                                            |      ✓       |
| `requires`       | `IAppRequirements` *(deprecato; usa `omnitronConfig.infrastructure` in `config/default.json`)*                                      |              |
| `auth`           | Configurazione auth manager / JWT a livello di app                                                                                  |              |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |              |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |              |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |              |
| `omnitronConfig` | `OmnitronAppConfig` — infrastruttura dichiarativa (database, redis, s3, servizi personalizzati)                                     |              |
| `env`            | `Record<string, string>`                                                                                                            |              |
| `cwd`            | `string`                                                                                                                            |              |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |              |

### `IProcessEntry` — il cuore di `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Ogni voce diventa esattamente un fork (oppure un pool di N fork quando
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
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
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
  dell'applicazione. I pool utilizzano il dispatch bilanciato sul carico; i singleton seguono il
  proprio processo figlio corrente.
- `access: [...]` — elenco dei nomi dei servizi Netron di cui questo processo
  ha bisogno. Il bootstrap inietta i proxy nella DI sotto
  `createToken('topology:{ServiceName}')`.

I nomi dei servizi vengono risolti all'interno di un singolo avvio dell'applicazione. Nomi identici in un altro
progetto o stack sono indipendenti; provider duplicati all'interno di una stessa applicazione fanno fallire
l'avvio. Vedi [isolamento dei servizi dell'applicazione](./topology.md#application-service-isolation).

`access` dichiara i proxy fratelli iniettati. I processi di una stessa applicazione condividono
il suo namespace di servizi privato. Non crea isolamento a livello di sistema operativo né autorizzazione per singolo metodo
tra questi processi fratelli.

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
aggiunge o rimuove worker in base ai target. `fixed` mantiene il
numero dichiarato di `instances` indipendentemente dal carico.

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
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` non viene letto; ogni app condivide il container Redis dello stack con un indice di DB assegnato) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — container personalizzati |

`services` attiva funzionalità condivise che il demone collega automaticamente, anziché
infrastruttura che provisiona:

| Flag | Cosa collega |
| ---- | ------------ |
| `discovery` | Registra l'app nel service discovery |
| `notifications` | Collega l'app al database Redis delle notifiche |
| `pricing` | Inietta `pricingRedis` — host, porta, password e **l'indice del database Redis proprio dell'app pricing** — in modo che questa app possa leggere i dati sui prezzi alla fonte anziché richiederli tramite RPC |

`pricing` è quello che vale la pena conoscere: è cross-app per progettazione,
l'indice del database viene allocato dal demone anziché scritto manualmente e
nient'altro fornisce a un'app una connessione al Redis di un'altra app.

Omnitron legge queste impostazioni, provisiona l'infrastruttura mancante e
inietta le variabili d'ambiente risolte (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) nell'app all'avvio. L'app non inserisce mai indirizzi
infrastrutturali hardcoded.

→ Riferimento completo: [Infrastruttura](./infrastructure.md).

### Hook del ciclo di vita {#lifecycle-hooks}

Gli `hooks` a livello di app e di processo hanno la stessa struttura:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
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
verifiche di coerenza dello schema, `prepare` (con `activation: 'after-ready'` sui processi a istanza
singola, al posto di `afterStart`) per subordinare l'attivazione alla prontezza verificata di worker e probe
(quando un qualsiasi processo dichiara `activation`, il valore predefinito di `shutdown.timeout`
diventa `15_000` ms / `PREPARED_SHUTDOWN_MS`), `afterStart` per il priming della cache,
`onHealthCheck` per esporre controlli personalizzati alla probe di salute. Restituisci `checks`
nominati con valori `message` azionabili: campi arbitrari come `details`
non fanno parte del contratto di health del processo. Il demone preserva i nomi
e i messaggi dei controlli sia per la CLI sia per la Console. Vedi [prontezza del dominio](./diagnostics.md#domain-readiness).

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

Le route personalizzate affiancano i servizi esposti da Netron sullo
stesso trasporto HTTP.

## Configurazione del demone — `IDaemonConfig` (non project-config) {#daemon-config--idaemonconfig-not-project-config}

La configurazione propria del demone — percorsi, porte, ruolo, cluster, segreti,
health-monitor — **non** si trova in `omnitron.config.ts`. I valori predefiniti
sono integrati nel codice (vedi [Demone / impostazioni predefinite di configurazione](./daemon.md#daemon-configuration)).
Rendi persistenti le policy supportate dell'istanza in `~/.omnitron/config.json` (o nell'`OMNITRON_HOME`
selezionata). I flag CLI e le variabili d'ambiente sovrascrivono solo le impostazioni
che espongono esplicitamente. Si tratta di impostazioni di avvio, non di mutazioni a caldo.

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

Tre ulteriori impostazioni a livello di istanza sono memorizzate in `SavedDaemonConfig`
(`~/.omnitron/config.json`) anziché direttamente su `IDaemonConfig`: `webapp?: boolean`
(se avviare automaticamente il server Console), `releaseStore?: ReleaseStoreConfig`
(archivio artefatti compatibile con S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`),
e `storageRoots?: StorageRootPolicy` (identità dei filesystem locali all'istanza salvate da
`omnitron storage roots`, inizialmente inizializzabili tramite `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`, mai unite
alle impostazioni del demone visibili tramite RPC, e che attivano anche
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) sui
master gestiti quando configurati in modalità virtuale).

### Policy di backup dei database {#database-backup-policy}

Unisci questo campo nel `config.json` esistente del demone, preservando le altre
impostazioni e i permessi privati del file:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Il valore è un intero positivo in millisecondi, al massimo `86400000` (24 ore).
Se omesso, viene selezionato un valore di 30 minuti. Lo stesso budget copre ogni dump e ripristino
PostgreSQL locale o Docker, inclusi gli stream, la compressione e la pubblicazione durevole del file.
Valori non validi impediscono l'avvio prima che le RPC e le pianificazioni di backup diventino
disponibili. I trasferimenti di oggetti S3 e gli archivi Tor non utilizzano questa impostazione.

Carica una policy modificata tramite un riavvio pianificato o una
[sostituzione del backend](./backend-handoff.md) sottoposta a revisione. Leggi il valore effettivo di
`databaseTimeoutMs` e l'ultimo passaggio pianificato con
`omnitron backup schedules --json`. La scadenza include il tempo trascorso nella scrittura di un
archivio in crescita. Allo scadere del timeout, la diagnostica segnala la fase e i byte dell'archivio
elaborati. Per un dump gzip questo conteggio rappresenta i byte compressi. PostgreSQL segnala
separatamente l'avanzamento del trasferimento non compresso. Verifica che lo storage abbia spazio per
l'intero archivio quando aumenti il budget. L'SQL applicato prima della scadenza di un ripristino
può rimanere nel database. Vedi [backup e ripristino](./cli.md#backups).

#### Escludere database locali dai dump pianificati {#scheduled-database-exclusions}

La sorgente 0.4.13 aggiunge `backups.scheduledDatabaseExclusions` al `config.json`
del demone. Impostalo su un elenco di target esatti nel formato
`project/stack/database`. Una voce che indica `project/stack` copre ogni
database PostgreSQL in quello stack su questo host. Ad esempio, uno sviluppatore può
escludere una cache riproducibile e un ambiente scratch mentre la pianificazione oraria
esistente continua a proteggere gli altri database.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Un elenco omesso o vuoto include ogni database idoneo. Il demone applica
la policy all'avvio ai passaggi pianificati `all`, `full` e per singolo database.
I backup del control plane, dello stato del demone e delle altre risorse mantengono il loro ambito normale.
Dopo un riavvio o una sostituzione del backend sottoposti a revisione, `omnitron backup schedules --json`
mostra le esclusioni caricate, i database raggiungibili che coprono e le esclusioni
registrate da ciascun passaggio. Il backup e il ripristino manuali continuano a utilizzare l'origine del database
registrata. La rotazione pianificata conserva gli archivi appartenenti a un database escluso. Preserva
inoltre gli archivi più vecchi quando la loro origine registrata potrebbe corrispondere a un'esclusione.
Gli altri database mantengono la loro rotazione normale.

## DTO di runtime (restituiti via RPC) {#runtime-dtos-returned-by-rpc}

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
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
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

Definiti in `src/config/types.ts` — fai riferimento a quel file per le strutture esatte dei campi
(`AggregatedHealthDto.apps[name]` include anche `observedAt` opzionale). La CLI e la webapp li consumano direttamente tramite il
`DaemonClient` tipizzato.

## Validazione {#validation}

`defineSystem()` valida in modo sincrono al caricamento del modulo usando `validateProcessTopology`
(esportata anche da `@omnitron-dev/omnitron` e `@omnitron-dev/omnitron/config`):

| Verifica                                      | Solleva                                         |
| --------------------------------------------- | ----------------------------------------------- |
| `name` mancante o non stringa                 | `DefineSystemError`                             |
| `processes` vuoto                             | `DefineSystemError('At least one process must be defined')` |
| Descrittori di processo non plain object o non enumerabili | `DefineSystemError` (`validateProcessTopology`) |
| Processo senza `name`                         | `DefineSystemError('Every process must have a name')` |
| Processo senza `module`                       | `DefineSystemError('Process X must have a module path')` |
| Nome processo duplicato                       | `DefineSystemError('Duplicate process name X')` |
| Porta HTTP non intera compresa tra 1 e 65535  | `DefineSystemError('Process X has invalid HTTP port N')` |
| Porta WebSocket non intera compresa tra 1 e 65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Porta HTTP/WS fissa con `instances > 1` o indirizzi di bind sovrapposti (`0.0.0.0`, `[::]`, IPv6 canonicalizzato) | `DefineSystemError` (`validateProcessTopology`) |
| Limiti di auto-scaling non validi (devono soddisfare `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` con `instances > 1`, `hooks.prepare` mancante o combinato con `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` su un processo senza porta HTTP/WS o con policy non serializzabile | `DefineSystemError` (`validateRateLimits`) |

Le configurazioni non valide falliscono a `import('bootstrap.js')` — il daemon
espone l'errore e contrassegna l'app come `errored`.

## Comportamento del loader {#loader-behaviour}

`loadEcosystemConfig(cwd)` in `loader.ts` verifica la presenza di `omnitron.config.ts`,
`omnitron.config.js` e `omnitron.config.mjs` **direttamente all'interno di `cwd`** — non
risale le directory padre. Quando si esegue `omnitron up`, la risoluzione controlla:

1. `--config <path>` esplicito.
2. `--project <name>` esplicito nel registro dei progetti.
3. Progetto registrato corrispondente a `cwd` (`omnitron.config.ts` direttamente in `cwd`).
4. Primo progetto registrato, poi `loadEcosystemConfig(cwd)`.

Gli stack definiti dall'utente salvati in `omnitron.stacks.json` nella directory del progetto vengono
uniti al di sotto delle dichiarazioni provenienti da `omnitron.config.ts` (`config.stacks` ha la
precedenza in caso di collisioni di nomi). `@omnitron-dev/omnitron/config` esporta inoltre
`createOmnitronConfigSchema(z)` (validatore Zod per il blocco `omnitron` in
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` e `DAEMON_SERVICE_ID`.

`cwd` su `IEcosystemAppEntry` viene impostato automaticamente sulla directory della
configurazione che ha dichiarato l'app — i percorsi relativi all'interno della voce
dell'app vengono risolti rispetto alla root del progetto, non alla directory di lavoro
del daemon. La sovrascrittura manuale è raramente necessaria.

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
  committato. Usa `omnitron secret set` e leggi tramite `process.env`
  all'interno dell'app.
- **Mescolare `bootstrap` e `script` sulla stessa app.** Scegline uno:
  `bootstrap` per il nuovo codice, `script` solo per le app
  classic legacy.
- **Codificare staticamente i numeri di porta tra gli stack.** Usa `portOffsets` in modo che
  dev / staging possano coesistere sullo stesso host.
- **`instances > 1` senza `topology.expose`.** I worker del pool
  sono invisibili ai processi fratelli senza `expose`. Aggiungilo oppure
  rimuovi il pool.
- **`critical: true` ovunque.** In tal caso qualsiasi crash fa cadere
  il daemon. Riserva `critical` all'unica app la cui assenza
  invalida davvero il deployment.
- **Modificare manualmente `config/default.json` per aggiungere infrastruttura**
  invece di usare `OmnitronAppConfig`. Lo schema viene
  validato — l'approccio dichiarativo è la strada giusta.

## Policy SSH interattiva {#interactive-ssh-policy}

`IDaemonConfig.terminal` accetta `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` e `disconnectTimeoutMs` durante la costruzione o l'avvio programmatico di un daemon (`DaemonStartOptions`). Non viene letto da `omnitron.config.ts`. Consulta la [tabella delle policy SSH e i valori predefiniti](./terminal.md#session-lifetime-and-limits).


## Esportazioni del workspace file {#file-workspace-exports}

`files` in `~/.omnitron/config.json` configura l'accesso ai file da parte dell'amministratore per singolo nodo; non è un'impostazione dell'ecosistema di progetto. L'omissione espone il filesystem `/` nei limiti dei permessi OS del daemon. Imposta `enabled: false` o `roots: []` per disabilitare le esportazioni. Un array `roots` esplicito sostituisce il comportamento predefinito con voci `{ id, label, path, readOnly? }`. Consulta [Workspace file](./files.md#configure-access-per-node) per esempi di configurazione e limiti.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — ciò che queste configurazioni guidano
- [Daemon](./daemon.md) — configurazione e ciclo di vita propri
- [Orchestrator](./orchestrator.md) — ciò che `defineSystem` diventa
  all'avvio
- [Infrastruttura](./infrastructure.md) — approfondimento su `OmnitronAppConfig`
- [CLI](./cli.md) — comandi che leggono questa configurazione
