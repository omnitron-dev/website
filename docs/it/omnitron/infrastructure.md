---
sidebar_position: 8
id: "it/omnitron/infrastructure"
slug: "/it/docs/omnitron/infrastructure"
title: "Infrastruttura"
description: "Provisioning dichiarativo di Postgres / Redis / S3 / container personalizzati."
locale: "it"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# Infrastruttura {#infrastructure}

Omnitron tratta l'infrastruttura come **dipendenze dichiarative delle
tue app**. Un'app dichiara ciò di cui ha bisogno (un database Postgres,
un'istanza Redis, un daemon blockchain personalizzato, qualsiasi cosa). Lo
stack proprietario esegue il provisioning dei servizi mancanti, risolve i parametri di connessione e
li inietta all'avvio dell'app. Un'allocazione di nodo o uno stack gestito esternamente utilizza
impostazioni di connessione esplicite senza eseguire il provisioning di un'altra copia di tali servizi.

Usa il [workspace della topologia](./topology.md) per ispezionare posizionamenti e binding.
La riparazione cross-node, il posizionamento basato sulle risorse e il ripristino dei dati seguono il
[design del control plane](./resilient-control-plane.md); il solo provisioning di un container
non implementa tali garanzie.

Verificato rispetto a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servizio orchestratore
- `service-resolver.ts` — sceglie il provider giusto per ogni stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — ciclo di vita per singolo stack
- `server-registry.ts` — registro delle connessioni bare-metal
- `config-normalizer.ts` — validazione dello schema
- `host-ingress.service.ts` — ciclo di vita dell'ingress condiviso sull'host
- `host-ingress-config.ts` — configurazione del gateway host
- `infrastructure-gate.ts` — barriera di readiness (blocca l'avvio dell'app finché le dipendenze non sono healthy)
- `phantom-endpoint-janitor.ts` — pulizia delle risoluzioni morte
- `presets/` — preset integrati (postgres, redis, minio, openresty, tor)
- `runtime/` — contratti runtime dei provider
- `types.ts` — tipi pubblici
:::

## Due livelli di dichiarazione {#two-layers-of-declaration}

| Livello | Cosa dichiari | Dove |
| ------- | ------------- | ---- |
| **Ecosistema** | Quali servizi esistono per l'intero progetto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Di cosa ha bisogno questa specifica app | `config/default.json` → `omnitron: { ... }` |

Il livello ecosistema afferma "eseguiamo Postgres sulla porta 5432 con questi
database"; il livello app afferma "ho bisogno di accedere al database `main`
con queste variabili d'ambiente". Il resolver collega i due
livelli tra loro.

## Titolarità dell'infrastruttura {#infrastructure-ownership}

Il rilevamento delle dipendenze risponde alla domanda su ciò di cui un'applicazione ha bisogno. Non concede a ogni
nodo il permesso di eseguire il provisioning di quella dipendenza o di eseguirne le migrazioni. Il campo
`infrastructureOwnership` di uno stack dichiara tale responsabilità:

| Modalità | Responsabilità |
| -------- | -------------- |
| `stack` (predefinita) | Lo stack unisce i requisiti rilevati con le dichiarazioni dell'infrastruttura, esegue il provisioning dei servizi e gestisce le relative migrazioni |
| `controller` | Un'allocazione locale di nodo generata avvia le applicazioni utilizzando le impostazioni di connessione fornite dal controller; il suo campo `managedOrigin` identifica il progetto/stack di origine |
| `external` | Lo stack avvia le applicazioni rispetto a servizi esistenti configurati esplicitamente; un operatore esterno detiene il provisioning e le migrazioni |

Le allocazioni generate includono entrambi i campi insieme:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

Il controller rimane responsabile dell'infrastruttura dello stack di origine. Il riavvio
della sua allocazione di nodo non deve reinterpretare i requisiti dell'applicazione come nuovi
container `sample/deployed`, sostituire gli endpoint predefiniti di database/Redis o rieseguire
le migrazioni. L'allocazione generata conserva la configurazione risolta dell'applicazione
e il relativo binding esplicito di origine. Questo regola le fasi di provisioning e migrazione
di Omnitron; gli hook di avvio gestiti dall'applicazione seguono comunque la configurazione propria
dell'applicazione e devono rispettare la stessa politica di titolarità.

Le modalità non proprietarie si applicano solo alle allocazioni locali delle applicazioni, non allo stack
remoto/cluster del controller. Rifiutano le dichiarazioni infrastrutturali a livello di stack e
`serviceOverrides`, e ignorano i valori predefiniti dell'ecosistema appartenenti ad altri stack;
fornisci esplicitamente le connessioni dell'applicazione. Uno stack proprietario
può comunque usare override esterni per singolo servizio quando solo alcune dipendenze
sono esterne. La diagnostica di titolarità distingue questi casi da un daemon
Docker non disponibile. La readiness esterna rimane **sconosciuta** finché la raggiungibilità dell'endpoint,
le credenziali e lo schema non vengono verificati da appositi controlli; saltare il provisioning
non dimostra che un database sia pronto.

Un aggiornamento della titolarità può rilasciare monitor in-process obsoleti quando uno stack diventa
non proprietario. Non arresta né rimuove container, non altera volumi né esegue migrazioni.
Un'allocazione legacy con `managedOrigin` ma senza modalità di titolarità esplicita fallisce
in modo sicuro (fail closed) fino alla migrazione. Una vecchia configurazione generata priva di binding non può essere identificata
dal nome; richiede un binding di origine verificato e un runtime compatibile. Il nuovo
generatore non corregge retroattivamente i nodi già in esecuzione.

Un arresto di manutenzione con `--keep-infrastructure` conserva inoltre una politica
di preservazione durevole. L'avvio con preservazione revisionato ricontrolla le risorse native
esistenti senza eseguire il provisioning né rieseguire setup e migrazioni. Gli avvii semplici
e l'autostart non possono aggirare tale politica. Segui la [revisione dell'avvio con preservazione](./cli.md#restart-with-preserved-infrastructure)
quando riprendi la release mantenuta; scegli una riconciliazione revisionata separatamente
solo quando tali modifiche sono intenzionali.

## La readiness include il setup obbligatorio del servizio {#readiness-includes-required-service-setup}

Un container in esecuzione, una sonda di health nativa riuscita e il completamento del setup del servizio
sono fatti distinti. Omnitron li traccia tutti e tre. Un preset con `postProvision` deve
terminare con successo prima che l'infrastruttura diventi pronta. La creazione del database PostgreSQL
e delle estensioni richieste, e la creazione dei bucket MinIO con accesso anonimo
disabilitato, sono passaggi di setup obbligatori. Un successo parziale non consente allo stack di segnalarsi
come pronto; la diagnostica identifica la dichiarazione fallita.

Usa `omnitron infra status --stack <project>/<stack>` oppure `omnitron stack status
<project> <stack>` per vedere lo stato del setup e il motivo. La Console mostra le stesse evidenze
in Containers e nell'infrastruttura dello stack. La colonna health di Docker resta il risultato
della sonda nativa; può indicare `healthy` accanto a un setup fallito. `pending` indica che il setup
non è ancora completato, `ready` conferma il completamento per la generazione del container osservata
e `failed` ne include il motivo. Un'osservazione di setup assente è **non verificata**;
un daemon precedente o un elenco solo nativo non può dimostrare che il setup sia riuscito. Quando il
daemon locale non è disponibile, il comando `infra status` senza scope contrassegna i dati solo nativi.

Senza `--stack`, l'inventario copre questa macchina. Con `--stack example/dev`,
il controller risolve il progetto e lo stack pubblici, quindi seleziona i container locali
tramite le etichette di titolarità registrate. Per uno stack remoto o cluster la risposta
arriva dai suoi nodi. Un nodo che segnala zero servizi è identificato separatamente
rispetto a uno che non ha segnalato il proprio inventario. Una copertura incompleta per nodo restituisce
un codice di uscita diverso da zero e preserva le righe provenienti dai nodi che hanno risposto. Se il controller
non riesce a risolvere lo stack richiesto, il comando segnala il fallimento.

Un setup fallito viene ritentato con backoff limitato finché la health nativa lo consente. Questo
non riavvia un container altrimenti healthy. Una nuova identità del container, l'orario di riavvio
o dichiarazioni di setup modificate invalidano la conferma precedente. Il passaggio di consegne del backend
preserva le osservazioni; il polling nativo non può cancellare un setup fallito. Un
backend precedente non applica questa nuova diagnostica di setup dopo un rollback.

Gli hook di preset personalizzati devono essere idempotenti e lanciare un'eccezione al fallimento di qualsiasi passaggio obbligatorio.
Le estensioni PostgreSQL devono esistere nell'immagine selezionata. I tentativi di setup di MinIO ripristinano
`anonymous=none` anche per un bucket creato da una configurazione precedente. Gli errori di setup
usano la diagnostica di Titan e oscurano le credenziali note del servizio prima di troncare il testo.
Un risultato di readiness dell'infrastruttura non attesta le migrazioni dello schema dell'applicazione,
i servizi esterni o la health end-to-end dell'applicazione; questi dispongono di controlli separati.

Il controllo di regressione nativo `node test/runtime/preset-readiness.mjs dist` (da
`apps/omnitron` dopo la build) richiede immagini preset PostgreSQL e MinIO presenti in cache.
Crea solo container privati senza rete né porte pubblicate, con CPU/memoria limitate
e dati in memoria, e rimuove esattamente quei container al termine.

## Livello ecosistema — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Sono supportate due forme per ogni voce:

- **Forma abbreviata con preset** — `{ preset: 'postgres', config?: {...} }`. Il
  registro dei preset la espande in un `IServiceRequirement` completo.
- **Requisito completo** — oggetto `IServiceRequirement` diretto per
  servizi personalizzati.

### Preset integrati {#built-in-presets}

| Preset | Tipo | Porte predefinite | Note |
| ------ | ---- | ----------------- | ---- |
| `postgres` | database | `5432` | Estensioni, database e versione configurabili |
| `redis` | cache | `6379` | Politica `maxmemory` configurabile |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, quota, pubblico/privato |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua ricaricabile a caldo |
| `tor` | daemon | configurabile | Supporto per hidden service |

I preset sono versionati: aggiornare la versione di omnitron può modificare
i valori predefiniti dei preset, ma ogni progetto fissa la propria configurazione di ecosistema.

### Formato legacy {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Funziona ancora per retrocompatibilità, ma la mappa unificata
`services: { ... }` è la forma canonica per il futuro.

## Livello app — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Nel file `config/default.json` di ogni app:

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

Il resolver unisce questa configurazione con la dichiarazione a livello di ecosistema
e produce l'iniezione delle variabili d'ambiente per ciascuna app.

### Booleani abbreviati {#shorthand-booleans}

| Dichiarazione | Effetto |
| ------------- | ------- |
| `"database": true` | Crea automaticamente un database per questa app nel Postgres condiviso; inietta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Suggerimento di dialetto (l'architettura dei preset supporta alternative; oggi è integrato solo `postgres`) |
| `"redis": true` | Assegna automaticamente un indice DB Redis nel container Redis condiviso; inietta `REDIS_URL` |
| `"s3": true` | Bucket predefinito sul MinIO condiviso (costruito dal Dockerfile MinIO distribuito, salvo fissaggio tramite `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nome e quota |

`database.dedicated` e `redis.dedicated` esistono sull'interfaccia TypeScript per compatibilità futura ma **non vengono letti** dal resolver — ogni app in uno stack condivide un unico container PostgreSQL (database separati) e un unico container Redis (indici DB separati). Usa uno stack separato o un host esplicito `serviceOverrides.external` quando un'app richiede un server isolato.

### Infrastruttura personalizzata {#custom-infrastructure}

Per le app che necessitano di infrastruttura oltre i preset, dichiara un
`IServiceRequirement` completo sotto `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — il formato universale {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Templating delle variabili d'ambiente {#env-variable-templating}

I valori `env` supportano tre segnaposto di template:

| Template | Si risolve in |
| -------- | ------------- |
| `${host}` | Hostname / IP risolto dal provisioner |
| `${port:<name>}` | Porta risolta per la porta con il nome indicato |
| `${secret:<name>}` | Valore del segreto decifrato a runtime |

Esempio:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

All'avvio l'app riceve i valori letterali `SEARCH_URL=http://localhost:9200` e
`SEARCH_API_KEY=<decrypted value>`.

### Modalità di rete {#network-modes}

`networkMode` consente a una singola dichiarazione di eseguire il provisioning in modo diverso per ogni
ambiente:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

Imposta `networkMode` a livello di stack o tramite variabile d'ambiente; il
resolver seleziona la variante corrispondente.

## Flusso di provisioning {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

Il **gate infrastrutturale** (`infrastructure-gate.ts`) blocca l'avvio dell'app
finché ogni servizio con `critical: true` non è healthy. I servizi non critici
sono best-effort.

## Override a livello di stack {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

Forma di `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — disabilita il provisioning e punta a un
  server esistente.
- `docker: { ... }` — sovrascrive la configurazione Docker.
- `bareMetal: { ... }` — sovrascrive la configurazione bare-metal.
- `startupTimeout?: number` — sovrascrive il limite massimo di tempo per la readiness all'avvio (ms).
- `disabled: true` — salta completamente questo servizio per questo stack.

Gli override possono anche avere scope per app usando chiavi `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker è il valore predefinito per gli stack `dev` / `test`. Il provider:

1. Scarica l'immagine (se non è presente in locale).
2. Crea la rete dei container se mancante.
3. Avvia il container con porte, volumi e variabili d'ambiente dichiarati.
4. Esegue il polling dell'healthcheck di Docker finché non risulta healthy (o fino a `startupTimeout`).
5. Segnala `ContainerState` al resolver.

Il ciclo di vita dei container viene riconciliato: il provider verifica periodicamente che i servizi dichiarati corrispondano ai container in esecuzione. I container che hanno subito drift vengono riavviati; quelli orfani vengono rimossi.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Si noti che `volumes` è una **mappa** (`name → path | spec`), non un array, e le variabili d'ambiente del container sono `environment` (non `env`). Non è presente alcun campo `privileged` / `capabilities`.

### Limiti delle risorse dei container {#container-resource-limits}

`docker.resources` si applica ai container dei servizi e alle applicazioni Docker tramite lo stesso allocatore:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Le dimensioni della memoria utilizzano le unità binarie di Docker. Un limite o una prenotazione di RAM positivi devono essere di almeno 6 MiB; una prenotazione non può superare un limite rigido diverso da zero. La prenotazione rappresenta un obiettivo soft, non un tetto massimo rigido. Un valore zero per memoria o CPU rimuove tale limite; non configura lo swap. I valori della CPU devono essere finiti, non negativi ed esattamente rappresentabili in nano CPU. Una dimensione della memoria condivisa pari a zero seleziona il valore predefinito di Docker. Il campo di primo livello `docker.shmSize`, quando presente, sovrascrive `docker.resources.shmSize`.

La validazione viene eseguita prima di creare reti, volumi o container. Dopo la creazione, Omnitron verifica l'effettiva `HostConfig` di Docker, incluse le sovrascritture della quota CPU; un'etichetta della specifica desiderata da sola non costituisce prova che i limiti siano applicati. La stessa osservazione partecipa alla riconciliazione dell'infrastruttura e all'adozione durante l'handoff.

**Distribuzioni esistenti:** le versioni precedenti potevano conservare le dichiarazioni delle risorse senza passarle a Docker. La riconciliazione ora segnala tali container come soggetti a ricreazione, inclusi i servizi stateful. Ispezionate il piano, i volumi con nome, i pin delle immagini e i limiti effettivi prima di una finestra di manutenzione. Un handoff del backend deve rifiutare un'infrastruttura non corrispondente anziché accettarla silenziosamente; quando è necessaria la ricreazione, sono previsti nuovi ID per i container sostitutivi. I volumi con nome esistenti vengono riutilizzati, ma la sostituzione del container interrompe il servizio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

I volumi con nome vengono creati su richiesta e sopravvivono ai riavvii del container. I bind mount leggono letteralmente dai percorsi dell'host.

## Provider bare-metal {#bare-metal-provider}

Per gli stack `prod` (o ovunque non si desideri Docker), dichiarate gli hint di provisioning bare-metal. Questi indicano a Omnitron come installare, individuare e validare il servizio sull'host di destinazione:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

Per un host esterno non gestito direttamente, preferite una `serviceOverride` dello stack con `external: { host, ports }` (vedere di seguito): ciò disabilita il provisioning e si limita a collegare la connessione.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

Qui non esiste un livello di service discovery (nessun provider `consul` / `k8s`): la configurazione bare-metal descrive l'installazione e il layout su disco. Gli endpoint esterni attivi vengono collegati tramite `serviceOverrides.external`.

### Tracciamento dei pacchetti dell'host {#tracking-host-packages}

Dichiarate le dipendenze dell'host sotto la variante bare-metal che le utilizza. Ad esempio, un servizio che utilizza un proxy Tor di sistema può tracciare la release stabile per la distribuzione dell'host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Il repository HTTPS opzionale seleziona il proprio canale binario `<VERSION_CODENAME>/main`. Configuratelo sul nodo con una chiave `Signed-By` con ambito delimitato. Senza un repository, è la policy APT dell'host a selezionare il candidato. Una dipendenza systemd come `Requires=tor@default.service` definisce l'ordine dei servizi e non impone alcun vincolo sulla versione del pacchetto.

`omnitron infra inspect <project>/<stack>` legge gli indici locali e segnala le versioni installate e candidate, i blocchi (hold) dei pacchetti e le mancate corrispondenze delle sorgenti. Gli amministratori possono consultare le stesse evidenze in Console sotto **Stacks → Diagnose → Inspect hosts**. Il provisioning dello stack aggiorna gli elenchi dei pacchetti in una directory di stato APT privata e non privilegiata `0700` prima di risolvere le versioni. L'anteprima elenca eventuali nuove dipendenze transitive. Il provisioning verifica nuovamente la selezione e rifiuta rimozioni, downgrade, modifiche ad altri pacchetti installati o un set di dipendenze modificato. Gli script dei manutentori dei pacchetti possono riavviare i servizi, quindi esaminate un aggiornamento a caldo in una finestra di manutenzione. I controlli dei pacchetti vengono eseguiti durante l'ispezione e il provisioning. Configurate una manutenzione programmata delle patch sull'host quando sono necessari aggiornamenti tra una distribuzione e l'altra.

Per i servizi bare-metal distribuiti come archivi verificati anziché pacchetti della distribuzione, dichiarate `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` per singola architettura con `url`, `sha256` e l'opzionale `directory`). Il provisioning verifica il digest dell'archivio ed estrae gli eseguibili in `/opt/omnitron/binaries/<name>/<version>` utilizzando il verificatore Python 3.9+ dell'host.

Il preset Docker `tor` ha un ciclo di vita dei pacchetti separato. Il suo entrypoint Alpine 3.24 risolve Tor dal ramo stabile all'avvio, anche quando il container dispone già di un pacchetto installato. I processi in esecuzione mantengono i propri eseguibili correnti fino al riavvio. Ispezionate il proxy di sistema e il gateway onion in modo indipendente.

## Stato del container {#container-state}

Il servizio RPC `OmnitronInfra` espone:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` stampano questo output.

Lo stato di salute è un probe Docker corrente solo finché il container è `running`. Un container arrestato, in pausa o in fase di riavvio segnala il proprio stato del ciclo di vita e `health: none`; il probe salvato da Docker dell'esecuzione precedente non viene riutilizzato come verdetto corrente. `startedAt` e `healthCheck` (`{ completedAt, exitCode }`) vengono popolati su `IStackInfraStatus['services'][name]` solo quando il container è `running`, `exitCode` è un intero sicuro e il confronto con precisione al nanosecondo conferma che `completedAt >= startedAt` — i probe provenienti da una precedente incarnazione del container vengono scartati anche all'interno dello stesso millisecondo. `healthCheck` è un metadato diagnostico relativo all'ultimo probe nativo completato (distinto dallo stato aggregato `health`, e può ripetersi tra un polling e l'altro finché non viene completato un probe più recente). L'ammissione di preservazione e `doctor` (`infra.health-probe`) impongono probe nativi recenti: la stringa aggregata `healthy` di Docker non è più sufficiente se l'ultimo probe completato per la coppia corrente `(containerId, startedAt)` è mancante, obsoleto (più vecchio di 60 secondi per impostazione predefinita o di `interval + timeout`) o fallito (`exitCode !== 0` oppure `failingStreak > 0`); il preflight di preservazione blocca l'operazione con `probe-unverified`. I fallimenti di uscita, gli OOM kill e le relative motivazioni restano disponibili in `error`. La stessa lettura alimenta CLI, Console (**Not ready**) e topologia.

Dopo un riavvio del daemon Docker locale, i container mantenuti con policy `always`/`unless-stopped` terminati con codice di uscita `255` vengono ripristinati automaticamente quando un container fratello si è riavviato entro due minuti, e un gateway di checkout ricaricato verifica i propri alberi montati e i byte Lua rispetto ai worker sostitutivi (utilizzate `omnitron stack revalidate --checkout-restart` o `xec update revalidate` per fare da ponte con i backend più datati).

## Ciclo di riconciliazione {#reconcile-loop}

All'interno del daemon viene eseguito un riconciliatore periodico:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

Il riconciliatore viene eseguito ogni 30 s, oltre che su richiesta (`omnitron infra up` /
`infra down`).

### Applicazione delle dichiarazioni modificate {#applying-changed-declarations}

Dopo aver riletto la configurazione di un progetto, l'avvio del relativo stack arrestato
o in stato di errore risolve nuovamente la dichiarazione dell'infrastruttura corrente.
Il gestore locale e il nodo ricevente applicano questo piano attraverso lo stesso percorso
di provisioning. Un observer esistente viene riutilizzato; la sua prima dichiarazione non
costituisce una cache permanente. L'avvio di uno stack già in esecuzione rimane idempotente
e non distribuisce modifiche alla configurazione.

La modifica di un'immagine, dell'ambiente, di un mount, di un comando o di un controllo di
integrità nativo segue la normale riconciliazione delle specifiche. Vengono ricreati solo
i container interessati; i servizi invariati mantengono le rispettive identità native. I
volumi con nome rimangono invariati. La modifica della configurazione di un database o di un
bucket invalida il precedente risultato di readiness anche se la specifica del container non
è cambiata, e la configurazione richiesta deve essere nuovamente completata con successo.
La sostituzione di un container può interrompere il servizio interessato: pianifica tale
interruzione e verifica la compatibilità dei dati e degli schemi prima di applicare una
dichiarazione modificata.

Il candidato completo viene risolto prima di sostituire la definizione precedente. Le
verifiche di integrità precedenti, la riconciliazione nativa e la pulizia degli endpoint
vengono completate per prime. Operazioni concorrenti di provisioning, arresto, aggiornamento
della proprietà o passaggio di consegne del backend non possono confermare silenziosamente
un'operazione in conflitto per lo stesso stack. Un nuovo tentativo fallito conserva l'observer
e lo stato desiderato accettato per consentire la diagnosi e il successivo tentativo. Una
risoluzione non valida lascia intatta la definizione precedente.

La rimozione di una dichiarazione rilascia il relativo observer, ma **non** elimina quel
container né i suoi dati. La rimozione esplicita richiede comunque il normale percorso di
arresto revisionato per le risorse di proprietà dello stack. Anche l'aggiornamento della
proprietà di solo monitoraggio rimane separato: non può modificare la specifica di un
container mantenuto.

Esegui `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
da `apps/omnitron` dopo la compilazione per testare la riconfigurazione nativa, il nuovo
tentativo idempotente e l'arresto/avvio revisionato con un volume sentinella conservato. La
fixture utilizza due container isolati dall'immagine `alpine:3.24` in cache, non pubblica
porte e rimuove solo i propri container e il volume temporaneo al termine della verifica.

### Un container arrestato manualmente si riavvia {#a-container-you-stopped-comes-back}

Questo è il comportamento che gli operatori incontrano per primo ed è facile scambiarlo
per qualcos'altro. **Un servizio dichiarato che non è in esecuzione viene riavviato
entro un tick**: fino a 30 secondi dopo l'arresto, `docker stop` sembra essere stato
annullato. Il daemon registra nei log `Service not running — auto-restarting`.

È utile saperlo prima di provare a riprodurre un disservizio sull'infrastruttura:
`docker stop sample-dev-redis` dura solo fino al tick di riconciliazione successivo, invece
di mantenere il servizio fermo. Il valore `RestartCount` del container rimane `0` — non è
stato Docker a riavviarlo — mentre `StartedAt` avanza, che è il modo in cui lo distingui
da una policy di riavvio di Docker. Per mantenere fermo un servizio, arrestalo tramite
`omnitron infra down` (che rappresenta un intento dichiarato, non una deriva corretta dal
riconciliatore), oppure esegui un container temporaneo non gestito dal daemon.

### Quando smette di riprovare {#when-it-stops-trying}

Un riavvio fallito entra in backoff esponenziale: 30 secondi, raddoppiando fino a un massimo
di 15 minuti. Il ripristino di un container in esecuzione in stato **unhealthy** utilizza lo
stesso ritardo e conta ogni tentativo di ricreazione, inclusa una creazione riuscita il cui
nuovo container non è ancora diventato integro. Lo stato `starting`, uno stato di integrità
sconosciuto e una chiamata di creazione riuscita non attestano il ripristino. Un container
in esecuzione rilevato come `healthy` (o che non dichiara alcuna probe nativa), senza
configurazioni richieste fallite, azzera il ritardo. Il backoff rimane visibile nel log
diagnostico del daemon.

Il ripristino dello stato unhealthy richiede tutte le seguenti condizioni:

- Probe Docker completate e fallite distinte per lo stesso ID completo del container e
  lo stesso `StartedAt`; la rilettura di un risultato in cache non conta come un altro
  fallimento.
- Almeno 60 secondi dalla prima osservazione valida di quella istanza non integra, con
  un nuovo fallimento al raggiungimento o dopo la scadenza.
- Un'ultima probe non più vecchia di 60 secondi, non datata nel futuro né precedente
  all'avvio corrente del container. Evidenze native mancanti o non valide lasciano il
  container al suo posto e registrano nei log il motivo per cui il ripristino è in attesa.
- Un ritardo di ripetizione scaduto e una nuova ispezione nativa immediatamente prima
  della rimozione. Un container ripristinato, riavviato o sostituito annulla tale decisione.

Lo stato `restarting` proprio di Docker viene lasciato alla sua policy di riavvio nativa. Il
ripristino automatico dell'integrità e il provisioning ordinario utilizzano lo stesso lock
di mutazione per container ed entrambi si svuotano prima che la proprietà del monitoraggio
venga trasferita. Può essere rimosso solo l'ID nativo esatto con le etichette di allocazione
Omnitron corrispondenti. L'output del comando della probe è escluso da `healthCheck`; i
metadati contengono solo l'ora di completamento e il codice di uscita, in modo che l'output
del comando non possa trapelare attraverso questo campo diagnostico.

Il passaggio di consegne del backend conserva le evidenze di errore native e i ritardi dei
nuovi tentativi. L'importazione di uno snapshot precedente avvia una nuova finestra di
conferma: i conteggi storici dei polling non possono dimostrare fallimenti distinti. Un
rollback a un backend precedente ripristina la policy di ripristino di quella versione;
non mantiene le garanzie di sicurezza più recenti.

Per verificare i timestamp reali delle probe di Docker e il tempo di grazia trascorso, esegui
`node test/runtime/native-health-recovery.mjs dist` da `apps/omnitron` dopo la compilazione.
Utilizza un'immagine `alpine:3.24` in cache in un container usa e getta con 0,25 CPU,
32 MiB di memoria, senza rete, porte o volumi. Osserva il fallimento e il ripristino effettivi
per almeno 60 secondi, quindi rimuove solo il proprio container.

## Pulizia degli endpoint fantasma {#phantom-endpoint-janitor}

Le app che vanno in crash o vengono rimosse lasciano nello state store iniezioni
di variabili d'ambiente obsolete. Il janitor degli endpoint fantasma ripulisce questi residui:

- Endpoint referenziati solo da app rimosse → contrassegnati come fantasma.
- Gli endpoint fantasma più vecchi della finestra di conservazione vengono rimossi
  dallo state store.
- I container Docker sottostanti non vengono rimossi a meno che non venga richiesto
  esplicitamente (l'operatore potrebbe voler conservare i dati).

## Segreti nell'infrastruttura {#secrets-in-infrastructure}

Dichiarati tramite `secrets` per ciascun servizio:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

La stringa prima di `:` è il nome logico utilizzato nei template; `{ secret: 'X' }`
fa riferimento a una chiave nell'archivio segreti crittografato del daemon
(`omnitron secret set X ...`). I segreti vengono risolti **al momento dell'iniezione**
e non vengono mai scritti su disco.

## Controlli di integrità per servizio {#health-checks-per-service}

Un controllo di integrità è una singola coppia discriminata `{ type, target }`,
non un insieme di blocchi probe annidati:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Esistono quattro tipi di probe — `http`, `tcp`, `command` e `jsonrpc` (per daemon
JSON-RPC 2.0 e nodi RPC). Il gate dell'infrastruttura li utilizza per decidere quando
sbloccare l'avvio delle app dipendenti.

### Probe JSON-RPC delimitate e account privati per le probe {#bounded-jsonrpc-probes}

I controlli di integrità JSON-RPC mantengono il comando `CMD-SHELL` esistente e il
`containerSpecHash`, a meno che non si attivi `boundedProbe: true` (un `docker.healthCheck`
esplicito ha sempre la precedenza). L'attivazione o disattivazione di `boundedProbe` modifica
il controllo di integrità Docker immutabile e richiede la sostituzione revisionata del
container in entrambe le direzioni (`--infrastructure preserve` rifiuta le mancate
corrispondenze delle specifiche):

- **Timeout con budget e flag `curl` sicuri:** Richiede un `timeout >= 2ms` Docker esterno
  (predefinito `'10s'`). Omnitron calcola il tempo totale di trasferimento all'80% del
  timeout Docker e il timeout di connessione alla metà di tale valore fino a `2s` (minimo
  `1ms`; ad es. `10s` → `2s` per la connessione, `8s` per `--max-time`) ed esegue
  `curl -q -sf --globoff --noproxy '*'` (disabilitando `.curlrc`, proxy e URL globbing).
  Senza `requireResult`, sostituisce la shell esterna con `exec curl ... --output /dev/null`.
- **Validazione rigorosa JSON-RPC 2.0 (`requireResult: true`):** Richiede
  `boundedProbe: true`, `curl` 8.4+ e `jq` all'interno del container. Limita la dimensione
  della risposta a `--max-filesize 65536` (64 KiB) e verifica il codice di uscita `0` di
  curl, lo stato HTTP `200` e un singolo oggetto JSON-RPC 2.0 (`jsonrpc == "2.0"`,
  `id == "health"`, nessun campo `error`, `has("result")`, `.result != null` — `false` e `0`
  sono validi — e numeri finiti). L'assenza di `jq` fa fallire la probe; il corpo della
  risposta e gli errori di parsing vengono scartati in modo che l'output della probe non possa
  trapelare.
- **Credenziali delle probe fornite dal vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Esegui il provisioning o la rotazione delle credenziali con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  che scrive `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in una directory
  `0700`). Monta la **directory padre** in sola lettura (`readonly: true`, mai un bind
  diretto sul file, che blocca il vecchio inode durante le rotazioni atomiche) in
  `docker.volumes`, quindi imposta `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, e ometti `auth` inline.
  I daemon autenticati tramite cookie richiedono un `command` personalizzato oppure
  `docker.healthCheck`.

## Integrazione dell'API gateway {#api-gateway-integration}

Quando `gateway` è configurato (preset o personalizzato), Omnitron materializza una
configurazione OpenResty a partire dalla tua `configDir` più le mappe upstream generate
automaticamente (renderizzate da `gateway-render.ts` e `presets/gateway-openresty.ts`).

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

Ciò significa che il processo della tua app può cambiare porta senza che la configurazione
nginx scritta dall'operatore debba cambiare: la mappa upstream generata punta sempre alla
posizione corrente. Imposta `GATEWAY_UPSTREAM_TRANSPORT=unix` quando instradi verso socket
di dominio Unix locali; Omnitron apre regole firewall TCP condizionali sull'host solo
quando gli upstream TCP le richiedono.

## Ingress pubblico di proprietà dell'host {#host-owned-public-ingress}

Per gli host Linux di produzione multi-tenant, `OmnitronInfra` gestisce un container OpenResty pubblico in modo indipendente dagli stack applicativi e dai riavvii del demone. Questo utilizza etichette dedicate `omnitron.host-ingress.*` e omette deliberatamente `omnitron.managed` e le etichette di progetto e stack, in modo che lo smantellamento degli stack e il normale comando `infra down` non lo selezionino mai. Lo stato e gli snapshot privati e immutabili dei certificati risiedono in `~/.omnitron/host-ingress` (eseguire il backup con permessi restrittivi); la pubblicazione utilizza `--pull never` su un'immagine fissata tramite digest `@sha256:...`, un lock `flock` di Linux e limiti vincolati del container (`1` worker, `1` CPU, `256 MiB` di RAM, `64` PID, `64 MiB` di tmpfs).

Configurare l'host una sola volta (le impostazioni sono immutabili dopo la configurazione; il listener di controllo si associa esclusivamente a `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` specifica `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` oppure `{ "mode": "direct", "trustedCidrs": [] }`). Gli host HTTP sconosciuti e i TLS SNI sconosciuti vengono rifiutati.

Le applicazioni pubblicano le rotte tramite generazioni compare-and-swap indicizzate dalla tupla completa di proprietà `(project, stack, app)` (`expectedGeneration: null` solo alla prima pubblicazione; gli upstream sono limitati ai valori letterali `127.0.0.1` o `::1`; il valore predefinito di `maxBodyBytes` è `16 MiB` con limiti `1–128 MiB`):

| Comando | Effetto |
| ------- | ------ |
| `omnitron --json infra ingress status` | Stato in sola lettura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Controllo di ammissione in sola lettura (proprietà, porte riservate, schema, corrispondenza SAN/chiave del certificato; segnala `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging immutabile + `nginx -t` reale senza modificare `current` (`nativeConfigValidated: true`, restituisce `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Pubblicazione atomica del symlink + conferma della generazione su loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale) |
| `omnitron --json infra ingress remove <manifest>` | Rimuove un proprietario `(project, stack, app)` lasciando intatti gli altri tenant |
| `omnitron --json infra ingress restore <manifest>` | Ripristina un proprietario a `fromGeneration` protetto da `expectedGeneration` + `expectedOwnerRevision` senza influire sugli altri tenant |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Esegue il rollback del passaggio di consegne iniziale sequence-1 dall'origine legacy prima che si aggiunga un secondo tenant |
| `omnitron --json infra ingress recover` | Completa o esegue il rollback di una pubblicazione o di un journal di takeover interrotti in seguito a un crash |

Per mettere un tenant in manutenzione durante un deployment senza disturbare gli altri tenant, preservare i relativi domini, TLS e `reservedPorts` e sostituire le sue location con `[{ "path": "/", "deny": 503 }]` (restituisce `503`, `Retry-After: 60`, `Cache-Control: no-store`). Per la migrazione iniziale da un'origine su rete host di proprietà dell'app, fornire un descrittore `takeover` (`containerId`, `containerName`, `expectedLabels` e probe `certificateSha256` DER foglia fissato) alla prima esecuzione di `validate`/`apply`; `stack start --infrastructure preserve --dry-run` traccia il predecessore verificato sotto `retainedIngress`. Un `stack stop` completo può ora completare la rimozione del progetto originale dopo il ritiro delle sue rotte, verificando la generazione di servizio successiva, il proxy host attivo e l'identità del predecessore ritirato, bloccando al contempo la ricreazione automatica durante un arresto incompleto. Consultare [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md).

## Root di storage e prenotazioni batch {#storage-roots-and-batch-reservations}

I job di lunga durata che espandono volumi locali o l'object storage MinIO possono coordinare la capacità tramite prenotazioni SQLite gestite dal controller anziché competere per lo spazio libero su disco. Salvare le identità del filesystem locali dell'istanza (`device` + `inode`) per le immagini VM, lo storage di backing e le directory scratch con `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (i valori iniziali possono essere impostati tramite `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`, resi persistenti sotto `SavedDaemonConfig.storageRoots` e mai esposti nelle impostazioni RPC del demone). Su un demone master gestito con root di storage virtuali configurate, queste stesse root attivano anche la [protezione della riserva per le metriche del controller](./observability.md#metric-persistence-and-confirmation).

Due sottopercorsi pubblici espongono gli helper condivisi di ammissione e budget:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`, `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, oltre ai tipi `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`, `StorageRecovery`) — prenota la crescita di picco tra dispositivi condivisi, limiti per mount e root VM/backing/scratch (tenendo conto di una crescita `2x` su `minio-data`), invia ciascun batch rispetto a un'osservazione recente (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) e mantiene i ticket in sospeso tra i riavvii del controller. Passare `observedSettlement: true` su `StorageBatch` per richiedere l'uguaglianza esatta del ticket su `submitStorage`/`settleStorage` e un'osservazione recente post-scrittura (`settleStorage({ ticket, outcome, snapshot })`) corrispondente al proprietario e alla topologia correnti prima di rilasciare la capacità (se un controller legacy omette `observedSettlement: true` sul lease restituito, `runStorageBatch` annulla la prenotazione non inviata e restituisce `{ state: 'reconcile', batch }` invece di ripiegare su una scrittura non protetta). I batch con versione inviano `jobVersion` a 64 caratteri esadecimali e `withdrawalDigest` su `reserveStorage` (richiedendo `snapshot.readyDecline === true` quando `withdrawalDigest` è impostato) e verificano `outstandingVersionDigest`, `withdrawalDigest` e `outstandingTopology` tramite `storageStatus` dopo sia `reserveStorage` sia `submitStorage` prima di rivendicare/eseguire o regolare. Prima della preparazione al riavvio del runtime, del blocco di rollback o del passaggio di consegne del backend, `OmnitronDaemon` chiama `StorageAdmission.assertDrained()` e rifiuta il passaggio finché qualsiasi blocco di storage rimane non regolato. Dopo una risposta persa, riconciliare tramite `OmnitronInfra.storageStatus` prima di regolare o inviare nuovamente.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — calcola la riserva per filesystem (1/64 della capacità limitata a 1–8 GiB) e il margine di scrittura MinIO (minimo dell'1% più 1 GiB per parti di dimensione sconosciuta o `2x` per parti di dimensione nota). Console **Containers → Check space** e `omnitron doctor --volumes-only` leggono questi stessi margini.

### Job di storage attendibili e journal locale vincolato {#trusted-storage-jobs}

Per gli scheduler attendibili che devono sopravvivere ai crash dei worker senza doppie esecuzioni né rilasci prematuri della capacità prenotata, abbinare `openStorageJournal` a `bindStorageJob` (vedere [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)):

- **Vincolo delle policy (`StorageJobPolicy`)**: vincola `project`, `stack`, `job`, `expectedOwner`, fino a `32` destinazioni univoche `(service, role)` (`role` in `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` a 64 caratteri esadecimali, `startedAt`, `mount` assoluto, `maxBytes` positivo) e il parametro opzionale `maxScratchBytes`. Qualsiasi vincolo `'postgres-data'` richiede un vincolo `'postgres-wal'` corrispondente per lo stesso `service` (e viceversa).
- **Invarianti di runtime e filesystem (`openStorageJournal`)**: carica `node:sqlite` in modalità lazy e richiede **POSIX + `node:sqlite` con `enableDefensive` e `StatementSync.prototype.iterate`** (baseline testata: **Node.js 24.13.0**). Il percorso del journal deve essere un percorso canonico privo di symlink all'interno di una directory `0700` di proprietà di `process.getuid()`, con un file `0600` a collegamento singolo (`umask 077` consigliato) e una `integrityKey` stabile a 32 byte archiviata al di fuori di SQLite (azzerata su `close()`). Passare `create: true` **una sola volta** durante il provisioning e ometterlo negli avvii ordinari. Tutti i metadati e i record per slot sono sottoposti a padding a larghezza fissa e sigillati con HMAC-SHA256, in modo che gli aggiornamenti terminali non facciano mai crescere il database a capacità raggiunta e nessun ID applicativo, proprietario, mount o hash compaia in chiaro su disco.
- **Capacità vincolata (`StorageJournalFullError`)**: `maxEntries` ha come valore predefinito `1024` ID nell'intero ciclo di vita (incluse le voci regolate e quelle ripristinate tramite rollback). `store.capacity()` segnala `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — con `maxEntries = 1024`, `maxDatabaseBytes` è `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` è `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) e `quotaBytes` è `25.75 MiB`. L'esaurimento del budget di ID o della quota del filesystem solleva `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Esecuzione, ritiro e ripristino protetto da fence**: chiamare `store.approve(approval)` solo per un'operazione autorizzata mai vista in precedenza, rendere persistente la `StorageJobKey` restituita ed eseguire `jobs.run(key.id)`. `run(id)` utilizza `observedSettlement: true`, verifica il proprietario corrente, la versione persistita del job, la prova di ritiro e la topologia di storage prima dell'esecuzione e restituisce `{ state: 'reconcile', batch }` su qualsiasi esito incerto. Dopo un riavvio, riaprire il journal senza `create: true`, verificare `store.matchesApproval(reconstructed, savedKey)` e chiamare `jobs.reconcile(savedKey.id)` — `reconcile` non prenota, non invia né esegue mai nuovo lavoro e non chiama mai `approve()`.
  - **`store.declineReady(options: StorageDeclineOptions)`**: fa transitare atomicamente una voce `'ready'` non rivendicata a `'withdrawn'` (`StorageJobEntry['state']`), invia `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` e restituisce `true` solo dopo aver confermato che il controller ha registrato `declined` a `revision + 1` senza ricevuta applicativa (`StorageJobJournal.withdrawalDigest?` fornisce il digest della prova). Una mancata conferma mantiene aperto l'obbligo.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: regolamento di emergenza a singolo tentativo per un job con versione di cui è dimostrato il commit, scaduto e inviato, in seguito a una perdita imprevista del proprietario sotto un'autorizzazione di esecuzione `successor` strettamente più recente (epoca superiore e identico digest della policy radice). Richiede che `readFence(key)` restituisca un `StorageRecovery` (`outcome: 'committed'`, `successor`, `fenceDigest` a 64 caratteri esadecimali), due osservazioni recenti dopo la scadenza del ticket sotto `successor`, una topologia di storage invariata e registra una soglia minima durevole `minimumEpoch` nel registro.

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Binding di infrastruttura mantenuti {#retained-infrastructure-bindings}

Quando si migra uno stack da un'infrastruttura legacy di proprietà dell'host (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) viene eseguito sul socket Unix locale come protocollo esplicito del custode utilizzando la sigillatura bilaterale Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Effetto |
| ------- | ------ |
| `omnitron retained-bindings identity` | Stampa l'identità della chiave pubblica del custode per la sigillatura bilaterale |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approva un ticket di binding legacy revisionato rispetto al digest esatto della sua dichiarazione |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sigilla o applica una capsula di binding approvata a un nuovo file di output |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoca un ticket di binding precedentemente approvato |

## Superficie CLI {#cli-surface}

| Comando | Effetto |
| ------- | ------ |
| `omnitron infra up` | Esegue il provisioning di tutta l'infrastruttura |
| `omnitron infra down` | Arresta e rimuove i container standalone gestiti tramite i rispettivi ID Docker rilevati. I relativi volumi vengono mantenuti. Il flag legacy `--volumes` restituisce un errore. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario dell'host locale oppure container rilevati e configurazione dello stack selezionato |
| `omnitron infra logs [service] [-f] [-n N]` | Mostra in coda i log dei container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue una query SQL una tantum. Il comando restituisce l'exit status del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Esamina, esegue o ispeziona le migrazioni per uno stack registrato (incluse le migrazioni di release locali preparate con `--release --ledger`) oppure esegue script di migrazione standalone del workspace in ordine di dipendenza. Consulta [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container standalone gestiti e riutilizza i volumi esistenti. |

Quando più stack eseguono lo stesso servizio su un singolo host, seleziona esplicitamente lo stack proprietario. La CLI abbina le label del progetto e dello stack e apre il container ispezionato tramite ID. Un database applicativo con scoping mancante termina il comando con un errore. Per uno stack remoto, apri un terminale sul relativo nodo ed esegui il comando lì.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Riferimento completo: [CLI / Infrastruttura](./cli.md#infrastructure).

## Modalità di guasto {#failure-modes}

| Sintomo | Causa | Soluzione |
| ------- | ----- | --- |
| L'app rimane bloccata su "waiting for infrastructure" | Servizio critico non integro o in timeout | Controlla con `omnitron infra status`; aumenta `startupTimeout` |
| `omnitron infra up` segnala una collisione di porte | Due stack competono per la stessa porta | Usa `portOffsets` nelle impostazioni dello stack |
| Il reconciler continua a ricreare un container | Immagine modificata ma cache obsoleta | `docker pull` oppure `omnitron infra reset` |
| Variabili d'ambiente fantasma nell'app | Vecchia dichiarazione del servizio non ripulita | Il phantom janitor gestisce automaticamente la pulizia; riesegui dopo la finestra di conservazione |
| L'health check ha successo ma l'app non riesce a connettersi | Firewall di rete / mancata corrispondenza della rete Docker | Verifica che il container sia sulla rete corretta; controlla `omnitron infra logs <service>` |

## Anti-pattern {#anti-patterns}

- **Codificare in modo statico `DATABASE_URL` nel codice dell'app.** L'intero scopo del sottosistema è iniettarla. Leggi `process.env.DATABASE_URL`.
- **Omettere `critical: true` sui servizi essenziali.** Senza di esso, l'app si avvia prima che il database sia pronto e va in crash immediato. Il valore predefinito è `true`; lascialo invariato.
- **Condividere un'istanza `redis` tra dev e staging senza offset dei DB.** I keyspace entrano in collisione. Usa `portOffsets` e `redisDbOffset`.
- **Usare il reset del container per svuotare un database.** Il reset mantiene i volumi con nome. Usa la procedura di manutenzione revisionata del database stesso per modificarne il contenuto.
- **Incorporare segreti nei template delle variabili d'ambiente come valori letterali.** Usa il template `${secret:X}`; il daemon decifra al momento dell'iniezione.
- **Aggirare il resolver scrivendo manualmente un file Docker compose.** Le divergenze rispetto a `omnitron.config.ts` causano continui cicli di riconciliazione (thrashing).

## Prontezza prima del provisioning {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` oppure **Stacks → Diagnose** prima di avviare un ambiente. Si tratta di un'osservazione, non di un'esecuzione dry-run degli hook applicativi. Risolve il piano dell'infrastruttura locale utilizzando lo stesso resolver del provisioning, senza riservare porte né registrare un nuovo proprietario.

I requisiti per database e bucket inferiti automaticamente sopravvivono agli override espliciti di porte o credenziali. Dichiarazioni in conflitto per lo stesso container rifiutano il piano anziché scegliere silenziosamente la specifica della prima applicazione. Un preset di servizio non valido fa fallire la risoluzione anziché ripiegare su un diverso piano legacy. Consulta i [report di prontezza della Console](./console.md#stacks) per la copertura e i [codici di uscita della CLI](./cli.md#stack-management) per l'automazione.

## Vedi anche {#see-also}

- [Configurazione](./configuration.md) — dove risiede `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Riferimento servizi](./services-reference.md) — metodi `OmnitronInfra`
- [Architettura](./architecture.md#infrastructure-subsystem) — dove si colloca questo sottosistema
