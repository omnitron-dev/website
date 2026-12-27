---
sidebar_position: 7
id: "it/omnitron/configuration"
slug: "/it/docs/omnitron/configuration"
title: "Configurazione"
description: "Tutti i campi di omnitron.config.ts, defineEcosystem() e defineSystem()."
locale: "it"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# Configurazione {#configuration}

Un repository corrisponde a un [progetto con più stack](./projects.md). Usa la
configurazione radice per le definizioni condivise delle applicazioni; configurazioni
aggiuntive possono contribuire con stack dotati di nome senza creare ulteriori progetti.

Omnitron è guidato da due file:

| File | Scopo | Import |
| ---- | ----- | ------ |
| `omnitron.config.ts` (radice del repo) | **Ecosystem** — quali app esistono, stack, infrastruttura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per app) | **System** — quali processi esegue l'app | `defineSystem({ ... })` |

L'ecosistema esporta dati o una factory come `default`; il bootstrap esporta la
propria definizione di sistema. Il loader dell'ecosistema cerca nella directory del
progetto selezionata `omnitron.config.ts`, poi `.js`, quindi `.mjs`. È possibile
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

Il supervisor, il monitoraggio e il logging usano i rispettivi valori predefiniti quando le relative sezioni di configurazione vengono omesse.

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

`runtime` è la fase predefinita. Il builder ordinario delle release fornisce `release`;
non ha bisogno di leggere il token dell'esempio. L'applicazione selezionata
nell'esempio deve comunque dichiarare un bootstrap, uno script o un riferimento esatto
a una release. Gli input di build e le registrazioni importate partecipano
all'[ammissione dei sorgenti](./releases.md).

Ogni lettura valuta il file effettivo e il suo intero grafo di importazioni nativo
in un nuovo processo di breve durata. La modifica di un import transitivo ha effetto
al ricaricamento successivo; non viene mantenuta alcuna cache ESM o CommonJS da una
selezione precedente. TypeScript, `import.meta.url`, `createRequire`, la directory
di lavoro chiamante e l'ambiente corrente mantengono il loro significato normale.
I percorsi relativi delle app vengono successivamente ancorati alla directory di
configurazione; un `cwd` assoluto esplicito viene preservato.

La factory restituisce oggetti dichiarativi semplici, array e valori primitivi finiti.
I valori `undefined` opzionali vengono preservati. Funzioni all'interno del risultato,
accessor, istanze di classe, riferimenti circolari, symbol e valori bigint vengono
rifiutati anziché essere rimossi o convertiti silenziosamente. Inserisci gli hook
eseguibili del ciclo di vita in `defineSystem`, non nel risultato dell'ecosistema.
Una factory non deve avviare servizi né fare affidamento sulla modifica di
`process.env` del controller: il suo processo termina dopo la lettura. La configurazione
rimane codice eseguibile attendibile con accesso al filesystem e alla rete; questo
isolamento controlla la freschezza e la durata, non i permessi.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` ha un valore predefinito di 60 secondi e accetta
un valore positivo fino a dieci minuti. Le letture della definizione e dell'ecosistema
utilizzano lo stesso ciclo di vita figlio: il chiamante attende il risultato e
l'uscita del processo, una scadenza termina il lettore e la disconnessione del padre
interrompe una lettura asincrona in sospeso. L'output è privato e limitato a 1 MiB;
i dati restituiti sono limitati a 16 MiB. I fallimenti mantengono una motivazione e
una causa limitate nella dimensione e con credenziali oscurate. L'output degli import
non contamina il JSON della CLI.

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
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Campo           | Scopo                                                                     |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID univoco dell'app — usato da ogni comando CLI                            |
| `bootstrap`     | Percorso del bootstrap sorgente o compilato, relativo a `cwd` o assoluto  |
| `script`        | Percorso a un classico `main.ts` (app legacy a processo singolo)          |
| `enabled`       | `false` la salta durante `startAll`                                       |
| `critical`      | Il crash oltre `maxRestarts` arresta il **demone**                        |
| `dependsOn`     | Attende che queste app risultino healthy prima di avviare questa          |
| `env`           | Variabili d'ambiente a livello di app unite sopra l'env di processo       |
| `cwd`           | Base per i percorsi relativi; impostato automaticamente sulla directory della config |
| `restartPolicy` | Override per singola app di `supervision` dell'ecosistema                 |
| `startupTimeout`| Millisecondi massimi per l'handshake di prontezza prima di considerarlo fallito |
| `watch`         | Osservazione dei file in modalità dev: string=directory; configurazione completa; oppure `false` |

Una voce dell'ecosistema descrive una singola applicazione. Dichiara il numero di
repliche sulle singole voci di processo di `defineSystem` con `processes[].instances`;
una voce `script` classica avvia un solo processo. Non esiste un override `instances`
a livello di intera applicazione. Un moltiplicatore diverso da uno in una
configurazione esistente viene rifiutato prima delle modifiche al ciclo di vita
anziché avviare silenziosamente meno processi di quelli richiesti. Il ridimensionamento
dei pool a runtime usa `omnitron scale <app> <count> --process <pool>` e non riscrive
la topologia dichiarata.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contiene da 1 a 16 controlli con nome univoco. `intervalMs` (1–300 secondi,
predefinito 5 secondi) limita il riutilizzo dei risultati; `timeoutMs` (100 ms–10 secondi,
predefinito 3 secondi) limita ogni controllo HTTP. I probe HTTP dichiarano `url`, un
eventuale `expectedStatus` di successo e un eventuale `expect` con 1–16 campi scalari
JSON esatti. Un probe heartbeat per applicazione classica dichiara `file` relativo a
`cwd` e `maxAgeMs` (1 secondo–24 ore). Combina più controlli di dominio in quel report.
Le applicazioni con bootstrap segnalano il lavoro completato tramite `hooks.onHealthCheck`.
Consulta gli [esempi di readiness e heartbeat](./diagnostics.md#classic-services-and-completed-work).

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
I valori predefiniti includono `node_modules`, `dist`, `.git` e le directory di test.
Le modifiche ai sorgenti di bootstrap utilizzano il grafo di importazioni del compilatore,
incluse le librerie del workspace. Consulta la [guida allo sviluppo](./recipes.md)
per entrambe le modalità del watcher.

Watch è una policy a livello di applicazione all'interno di un owner condiviso. Le
release installate sono escluse sia dai watcher sia dalla compilazione dei sorgenti,
anche quando altre applicazioni usano la modalità di sviluppo. Il loro `releaseRoot`
delimita il confine di esecuzione installato; le ricevute di avvio e i controlli di
integrità ne autenticano comunque i file. Non aggiungere `releaseRoot` a una voce
sorgente per aggirare l'ammissione delle release.

`watch: false` sopprime la ricompilazione e il riavvio automatici per una voce sorgente;
un riavvio esplicito compila comunque i suoi sorgenti TypeScript correnti. Disabilitare
il watch attende la chiusura del watcher e annulla i riavvii automatici in coda.
Abilitarlo riconcilia le modifiche effettuate mentre era disabilitato, senza richiedere
un'ulteriore modifica.

Se un'applicazione viene ridefinita esplicitamente mentre un riavvio la sta già
arrestando, la richiesta di riavvio precedente viene annullata, inclusa una
ridefinizione identica. L'applicazione rimane ferma con la sua definizione corrente;
ispezionala e avviala esplicitamente. La sola disabilitazione del watch globale consente
il completamento di un riavvio già ammesso quando la definizione dell'applicazione è
invariata.

L'arresto e la ripresa di uno stack installato mantengono la relativa release verificata
indipendentemente da questa policy di watch. Queste garanzie richiedono un execution
owner aggiornato; aggiornare solo il controller non può modificare il watcher già
caricato in un owner precedente.

### `IStackConfig` {#istackconfig}

Uno stack delimita un ambiente all'interno di un progetto. L'avvio e il ripristino
automatico ammettono gli stack abilitati in modo indipendente: la disponibilità locale
di Docker non blocca il collegamento remoto o gli stack che utilizzano un'infrastruttura
esterna. I fallimenti di provisioning rimangono associati allo stack interessato, che
ritenta con il proprio backoff esponenziale da uno a quindici minuti. Gli stack in
esecuzione e degradati restano sotto la supervisione dell'applicazione; il ripristino
non li riavvia in blocco.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| Campo             | Effetto                                                                             |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — singolo host; `remote` — singolo host remoto; `cluster` — multi-nodo      |
| `infrastructureOwnership` | `stack` (predefinito) gestisce provisioning/migrazioni; `controller` è un'allocazione di nodo generata non proprietaria; `external` usa servizi esistenti configurati esplicitamente |
| `managedOrigin`   | Associazione progetto/stack sorgente obbligatoria per le allocazioni `controller`; mai dedotta dal basename di un progetto |
| `watch`           | Predefinito `true` per le app sorgente gestite; disabilita esplicitamente quando necessario |
| `nodes`           | Per `remote`/`cluster`: elenco dei partecipanti `IStackNode`                        |
| `infrastructure`  | Override per singolo stack di `infrastructure` dell'ecosistema                      |
| `settings`        | Prefisso dei container, offset delle porte, env, livello di log                     |
| `apps`            | `'all'` oppure elenco esplicito — quali app dell'ecosistema girano in questo stack  |
| `portRange`       | Alloca automaticamente le porte per i servizi dello stack entro questo intervallo   |
| `serviceOverrides`| Override per singolo servizio dell'infrastruttura dichiarata (puntare a un host esterno, ecc.) |

Le modalità non proprietarie si applicano solo alle allocazioni locali delle
applicazioni. Mantengono le impostazioni esplicite di connessione dell'applicazione,
rifiutano le dichiarazioni di infrastruttura a livello di stack e `serviceOverrides`,
e ignorano i valori predefiniti dell'infrastruttura dell'ecosistema che potrebbero
appartenere ad altri stack. Il rilevamento dei requisiti non autorizza un nodo a
creare servizi sostitutivi o a eseguire le relative migrazioni. Consulta
[proprietà dell'infrastruttura](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

Ogni nodo remoto esegue il proprio demone omnitron (tipicamente come
**slave**). Il demone master coordina la replica dello stato tramite
il servizio `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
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
}
```

| Campo                     | Effetto                                                                   |
| ------------------------- | ------------------------------------------------------------------------- |
| `healthCheck.interval`    | Frequenza di esecuzione delle probe (predefinito 15 s)                    |
| `healthCheck.timeout`     | Scadenza per singola probe (predefinito 5 s)                              |
| `metrics.interval`        | Cadenza di campionamento (predefinito 5 s)                                |
| `metrics.historyMaxAge`   | Durata della cronologia persistente (`7d` per impostazione predefinita); Titan convalida la durata |
| `metrics.retention`       | Impostazione numerica legacy; non controlla lo store persistente          |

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
diversa modalità di guasto, e finché non è esistito la tabella non aveva alcun limite:
l'host di sviluppo aveva raggiunto 13 GB di `logs`. Due settimane sono abbastanza
lunghe da permettere di indagare un incidente del fine settimana e abbastanza brevi
perché la tabella smetta di essere l'elemento più grande su disco.

La retention elimina le righe, ma non riduce la dimensione del file. Postgres mantiene
le pagine liberate all'interno della tabella e le riutilizza, quindi una tabella che è
cresciuta molto rimane grande su disco — `doctor` lo segnala separatamente come
`db.bloated` e indica di recuperare lo spazio con `VACUUM FULL` o `pg_repack`. Una
tabella `logs` molto più grande rispetto al numero di righe attive significa che la
retention sta funzionando e che lo spazio semplicemente non viene restituito.

Il demone disattiva (**off**) la retention quando la chiave è assente dalla configurazione
che riceve — un valore predefinito errato scelto all'interno del collector eliminerebbe
uno storico che nessuno ha chiesto di eliminare. Le configurazioni caricate nel modo
standard includono il valore predefinito indicato sopra; una assemblata manualmente no.

Gli override per singola app risiedono in `IAppDefinition.observability.logging`
(vedi `defineSystem` più avanti).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Quando configurato, Omnitron effettua il provisioning di un container gateway
OpenResty/Lua per stack — reverse proxy, modalità manutenzione (guidata da
Redis), rate limiting e futuro captcha PoW.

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
| `processes`      | `IProcessEntry[]` — deve contenere ≥ 1                                                                                              |      ✓       |
| `requires`       | `IAppRequirements` *(deprecato; usa `omnitronConfig.infrastructure` in `config/default.json`)*                                      |              |
| `auth`           | Gestore autenticazione a livello di app / configurazione JWT                                                                        |              |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |              |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |              |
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
- `access: [...]` — elenco dei nomi dei servizi Netron necessari a questo
  processo. Il bootstrap inietta i proxy nel DI sotto
  `createToken('topology:{ServiceName}')`.

I nomi dei servizi vengono risolti all'interno di un singolo avvio dell'applicazione.
Nomi identici in un altro progetto o stack sono indipendenti; provider duplicati
all'interno della stessa applicazione fanno fallire l'avvio. Vedi
[isolamento dei servizi dell'applicazione](./topology.md#application-service-isolation).

`access` dichiara i proxy dei processi fratelli iniettati. I processi di una stessa
applicazione ne condividono il namespace privato dei servizi. Non crea isolamento a
livello di sistema operativo né autorizzazione per singolo metodo tra tali processi.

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
su quei protocolli da questo specifico processo.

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
aggiunge o rimuove worker in base ai target. `fixed` mantiene il numero
di `instances` dichiarato indipendentemente dal carico.

#### Autenticazione per singolo processo {#per-process-auth}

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`     |
| `redis`           | `boolean \| { prefix?, dedicated? }`                          |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, quotes? }`                     |
| `infrastructure`  | `Record<string, IServiceRequirement>` — container personalizzati |

`services` attiva capacità condivise che il demone collega automaticamente
invece dell'infrastruttura di cui effettua il provisioning:

| Flag | Cosa collega |
| ---- | ------------ |
| `discovery` | Registra l'app nel service discovery |
| `notifications` | Collega l'app al database Redis delle notifiche |
| `quotes` | Inietta `quotesRedis` — host, porta, password e l'**indice del database Redis proprio dell'app quotes** — in modo che questa app possa leggere i dati sui prezzi alla sorgente invece di richiederli a quotes tramite RPC |

`quotes` è quello che vale la pena conoscere: è cross-app per progettazione,
l'indice del database viene allocato dal demone anziché essere scritto
manualmente, e nient'altro fornisce a un'app una connessione al Redis di un'altra app.

Omnitron legge queste impostazioni, effettua il provisioning dell'infrastruttura
mancante e inietta le variabili d'ambiente risolte (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) nell'app all'avvio. L'app non codifica mai in modo statico gli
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

Gli hook a livello di processo sovrascrivono quelli a livello di app. Usa `beforeStart`
per i controlli di integrità dello schema, `afterStart` per il caricamento iniziale della cache
e `onHealthCheck` per esporre controlli personalizzati alla probe di stato. Restituisci
`checks` con nome e valori `message` azionabili: campi arbitrari come `details` non
fanno parte del contratto di salute del processo. Il demone preserva i nomi e i
messaggi dei controlli sia per la CLI che per la Console. Vedi
[prontezza di dominio](./diagnostics.md#domain-readiness).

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

## Configurazione del daemon — `IDaemonConfig` (non project-config) {#daemon-config--idaemonconfig-not-project-config}

La configurazione propria del daemon — percorsi, porte, ruolo, cluster, segreti,
monitoraggio dello stato — **non** si trova in `omnitron.config.ts`. I valori predefiniti
sono integrati nel codice (vedi [Daemon / valori predefiniti di configurazione](./daemon.md#daemon-configuration)).
Salva le policy supportate per l'istanza in `~/.omnitron/config.json` (o nella directory
`OMNITRON_HOME` selezionata). I flag CLI e le variabili d'ambiente sovrascrivono soltanto le impostazioni
che espongono esplicitamente. Si tratta di impostazioni di avvio, non di modifiche a caldo.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### Policy di backup del database {#database-backup-policy}

Unisci questo campo al file `config.json` esistente del daemon, preservandone le altre
impostazioni e i permessi privati del file:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Il valore è un numero intero positivo in millisecondi, al massimo `86400000` (24 ore).
Se omesso, viene impostato a 30 minuti. Lo stesso budget copre ciascun dump e ripristino
PostgreSQL locale o Docker, inclusi stream, compressione e pubblicazione durevole dei file.
Valori non validi impediscono l'avvio prima che le RPC e le pianificazioni di backup diventino
disponibili. I trasferimenti di oggetti S3 e gli archivi Tor non utilizzano questa impostazione.

Carica una policy modificata tramite un riavvio pianificato o una
[sostituzione del backend](./backend-handoff.md) verificata. Leggi il valore effettivo di
`databaseTimeoutMs` e l'ultimo passaggio pianificato con
`omnitron backup schedules --json`. Il limite temporale include il tempo impiegato per scrivere
un archivio in crescita. Alla scadenza, la diagnostica riporta la fase e i byte dell'archivio
elaborati. Per un dump gzip questo conteggio rappresenta i byte compressi. PostgreSQL segnala
separatamente l'avanzamento del trasferimento non compresso. Verifica che lo storage disponga di
spazio sufficiente per l'intero archivio quando aumenti il budget. Le istruzioni SQL applicate
prima della scadenza di un ripristino possono rimanere nel database. Vedi [backup e ripristino](./cli.md#backups).

#### Escludere database locali dai dump pianificati {#scheduled-database-exclusions}

Il sorgente della versione 0.4.13 aggiunge `backups.scheduledDatabaseExclusions` al file
`config.json` del daemon. Impostalo su un elenco di target esatti nel formato
`project/stack/database`. Una voce che indica `project/stack` copre ogni
database PostgreSQL in quello stack su questo host. Ad esempio, uno sviluppatore può
escludere una cache riproducibile e un ambiente temporaneo mentre la pianificazione oraria esistente
continua a proteggere gli altri database.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Un elenco omesso o vuoto include ogni database idoneo. Il daemon applica
la policy all'avvio ai passaggi pianificati `all`, `full` e per singolo database.
I backup di control-plane, stato del daemon e altre risorse mantengono il loro ambito normale.
Dopo un riavvio verificato o una sostituzione del backend, `omnitron backup schedules --json`
mostra le esclusioni caricate, i database raggiungibili coperti e le esclusioni
registrate da ciascun passaggio. Il backup e il ripristino manuali continuano a usare l'origine
registrata del database. La rotazione pianificata conserva gli archivi appartenenti a un database escluso
e preserva anche gli archivi più vecchi quando la loro origine registrata potrebbe corrispondere a un'esclusione.
Gli altri database mantengono la propria rotazione normale.

## DTO di runtime (restituiti tramite RPC) {#runtime-dtos-returned-by-rpc}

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

Definiti in `src/config/types.ts` — fai riferimento a quel file per la forma esatta dei
campi. La CLI e la webapp li consumano direttamente tramite il
`DaemonClient` tipizzato.

## Validazione {#validation}

`defineSystem()` esegue la validazione in modo sincrono al caricamento del modulo:

| Controllo                                     | Errore sollevato                                |
| --------------------------------------------- | ----------------------------------------------- |
| `name` mancante o non stringa                 | `DefineSystemError`                             |
| `processes` vuoto                             | `DefineSystemError('At least one process must be defined')` |
| Processo senza `name`                         | `DefineSystemError('Every process must have a name')` |
| Processo senza `module`                       | `DefineSystemError('Process X must have a module path')` |
| Nome processo duplicato                       | `DefineSystemError('Duplicate process name X')` |
| Porta HTTP non intera tra 1 e 65535           | `DefineSystemError('Process X has invalid HTTP port N')` |
| Porta WebSocket non intera tra 1 e 65535      | `DefineSystemError('Process X has invalid WebSocket port N')` |

Le configurazioni non valide falliscono al momento di `import('bootstrap.js')` — il daemon
rileva l'errore e contrassegna l'app come `errored`.

## Comportamento del loader {#loader-behaviour}

`loader.ts` rileva automaticamente `omnitron.config.ts` risalendo dalla directory corrente (CWD)
quando viene eseguita la CLI. Ordine di risoluzione:

1. Flag esplicito `--config <path>` su `omnitron up`.
2. `omnitron.config.ts` nella CWD.
3. `omnitron.config.ts` risalendo le directory padre fino alla radice del filesystem.

`cwd` su `IEcosystemAppEntry` viene impostato automaticamente alla directory della
configurazione che ha dichiarato l'app — i percorsi relativi all'interno della voce dell'app
vengono risolti rispetto alla radice del progetto, non alla directory di lavoro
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
  committato nel repository. Usa `omnitron secret set` e leggi i valori tramite `process.env`
  all'interno dell'app.
- **Mescolare `bootstrap` e `script` sulla stessa app.** Scegline uno:
  `bootstrap` per il nuovo codice, `script` solo per le app classiche
  legacy.
- **Inserire numeri di porta hardcoded tra gli stack.** Usa `portOffsets` affinché
  dev e staging possano coesistere sullo stesso host.
- **`instances > 1` senza `topology.expose`.** I worker del pool
  sono invisibili ai processi fratelli senza `expose`. Aggiungilo oppure
  elimina il pool.
- **`critical: true` ovunque.** In tal caso qualsiasi crash porta il
  daemon all'arresto. Riserva `critical` all'unica app la cui assenza
  invalida davvero il deployment.
- **Modificare manualmente `config/default.json` per aggiungere infrastruttura**
  invece di usare `OmnitronAppConfig`. Lo schema è
  validato — l'approccio dichiarativo è la strada giusta.

## Policy SSH interattiva {#interactive-ssh-policy}

`daemon.terminal` accetta `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` e `disconnectTimeoutMs`. Vedi la [tabella delle policy SSH e l'esempio](./terminal.md#session-lifetime-and-limits). Questa è una policy di avvio applicata dal daemon, indipendente dalle impostazioni del browser.


## Esportazioni del workspace di file {#file-workspace-exports}

`files` in `~/.omnitron/config.json` configura l'accesso ai file da parte dell'amministratore per nodo; non è un'impostazione dell'ecosistema di progetto. L'omissione espone il filesystem `/` nei limiti dei permessi OS del daemon. Imposta `enabled: false` o `roots: []` per disabilitare le esportazioni. Un array `roots` esplicito sostituisce il valore predefinito con voci `{ id, label, path, readOnly? }`. Vedi [Workspace di file](./files.md#configure-access-per-node) per esempi di configurazione e limiti.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — ciò che queste configurazioni guidano
- [Daemon](./daemon.md) — configurazione propria e ciclo di vita
- [Orchestratore](./orchestrator.md) — ciò che `defineSystem` diventa
  all'avvio
- [Infrastruttura](./infrastructure.md) — approfondimento su `OmnitronAppConfig`
- [CLI](./cli.md) — comandi che leggono questa configurazione
