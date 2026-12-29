---
sidebar_position: 8
id: "it/omnitron/infrastructure"
slug: "/it/docs/omnitron/infrastructure"
title: "Infrastruttura"
description: "Provisioning dichiarativo di Postgres / Redis / S3 / container personalizzati."
locale: "it"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fa36922b8881d3ad"
---

# Infrastruttura {#infrastructure}

Omnitron gestisce l'infrastruttura come **dipendenze dichiarative delle
tue app**. Un'app dichiara ciò di cui ha bisogno (un database Postgres,
un'istanza Redis, un daemon blockchain personalizzato, qualsiasi cosa). Lo
stack proprietario esegue il provisioning dei servizi mancanti, risolve i parametri di connessione e
li inietta all'avvio dell'app. Un'allocazione su nodo o uno stack gestito esternamente utilizza
impostazioni di connessione esplicite senza eseguire il provisioning di un'altra copia di tali servizi.

Usa l'[area di lavoro della topologia](./topology.md) per ispezionare posizionamenti e binding.
La riparazione cross-node, il posizionamento basato sulle risorse e il recupero dei dati seguono la
[progettazione del control plane](./resilient-control-plane.md); il solo provisioning di un container
non implementa tali garanzie.

Verificato rispetto a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servizio orchestratore
- `service-resolver.ts` — sceglie il provider corretto per ogni stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — ciclo di vita per singolo stack
- `server-registry.ts` — registro delle connessioni bare-metal
- `config-normalizer.ts` — validazione dello schema
- `host-ingress.service.ts` — ciclo di vita dell'ingress condiviso dell'host
- `host-ingress-config.ts` — configurazione del gateway dell'host
- `infrastructure-gate.ts` — barriera di readiness (blocca l'avvio dell'app finché le dipendenze non sono healthy)
- `phantom-endpoint-janitor.ts` — pulizia delle risoluzioni inattive
- `presets/` — preset integrati (postgres, redis, minio, openresty, tor)
- `runtime/` — contratti runtime dei provider
- `types.ts` — tipi pubblici
:::

## Due livelli di dichiarazione {#two-layers-of-declaration}

| Livello | Cosa dichiari | Dove |
| ------- | ------------- | ---- |
| **Ecosistema** | Quali servizi esistono per l'intero progetto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Di cosa ha bisogno questa specifica app | `config/default.json` → `omnitron: { ... }` |

Il livello ecosistema indica "eseguiamo Postgres sulla porta 5432 con questi
database"; il livello app indica "ho bisogno di accedere al database `main`
con queste variabili d'ambiente". Il resolver collega i due
elementi.

## Titolarità dell'infrastruttura {#infrastructure-ownership}

La rilevazione delle dipendenze determina ciò di cui un'applicazione ha bisogno. Non concede a ogni
nodo il permesso di eseguire il provisioning di quella dipendenza o di avviarne le migrazioni. Il campo
`infrastructureOwnership` di uno stack dichiara tale responsabilità:

| Modalità | Responsabilità |
| -------- | -------------- |
| `stack` (predefinita) | Lo stack unisce i requisiti rilevati con le dichiarazioni dell'infrastruttura, esegue il provisioning dei servizi e gestisce le relative migrazioni |
| `controller` | Un'allocazione locale generata su nodo avvia le applicazioni utilizzando le impostazioni di connessione fornite dal controller; il suo `managedOrigin` identifica il progetto/stack di origine |
| `external` | Lo stack avvia le applicazioni rispetto a servizi esistenti configurati esplicitamente; un operatore esterno gestisce il provisioning e le migrazioni |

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
della sua allocazione su nodo non deve reinterpretare i requisiti dell'applicazione come nuovi
container `sample/deployed`, sostituire gli endpoint predefiniti di database/Redis o rieseguire
le migrazioni. L'allocazione generata conserva la configurazione risolta dell'applicazione
e il relativo binding esplicito di origine. Questo regola le fasi di provisioning e migrazione
di Omnitron; gli hook di avvio gestiti dall'applicazione continuano a seguire la configurazione
dell'applicazione stessa e devono rispettare la medesima politica di titolarità.

Le modalità senza titolarità si applicano solo alle allocazioni locali delle applicazioni, non allo stack
remoto/cluster del controller. Rifiutano le dichiarazioni dell'infrastruttura a livello di stack e
`serviceOverrides`, e ignorano i valori predefiniti dell'ecosistema appartenenti ad altri stack;
fornisci esplicitamente le connessioni dell'applicazione. Uno stack titolare
può comunque utilizzare override esterni per singolo servizio quando solo alcune dipendenze
sono esterne. La diagnostica sulla titolarità distingue questi casi da un daemon
Docker non disponibile. La readiness esterna rimane **sconosciuta** finché la raggiungibilità dell'endpoint,
le credenziali e lo schema non vengono verificati da controlli appropriati; saltare il provisioning
non è prova che un database sia pronto.

Un aggiornamento della titolarità può rilasciare monitor in-process obsoleti quando uno stack
perde la titolarità. Non arresta né rimuove container, non altera volumi e non esegue migrazioni.
Un'allocazione legacy con `managedOrigin` ma senza una modalità di titolarità esplicita fallisce
in modo chiuso (fail-closed) finché non viene migrata. Una configurazione generata più vecchia e priva di binding non può essere identificata
dal suo nome; necessita di un binding di origine verificato e di un runtime compatibile. Il nuovo
generatore non corregge retroattivamente i nodi in esecuzione.

Anche un arresto di manutenzione con `--keep-infrastructure` conserva una politica di
preservazione durevole. L'avvio con preservazione verificato ricontrolla le risorse native
esistenti senza eseguire provisioning né rieseguire setup e migrazioni. I normali comandi di avvio
e l'autostart non possono aggirare tale politica. Segui la [revisione dell'avvio con conservazione](./cli.md#restart-with-preserved-infrastructure)
quando riprendi la release mantenuta; scegli una riconciliazione revisionata separatamente
solo quando tali modifiche sono intenzionali.

## La readiness include il setup richiesto dei servizi {#readiness-includes-required-service-setup}

Un container in esecuzione, un probe di salute nativo riuscito e il setup completato del servizio
sono fatti distinti. Omnitron li conserva tutti e tre. Un preset con `postProvision` deve
completarsi con successo prima che l'infrastruttura diventi pronta. La creazione del database PostgreSQL
e delle estensioni richieste, nonché la creazione dei bucket MinIO con accesso anonimo
disabilitato, sono passaggi di setup obbligatori. Un successo parziale non consente allo stack di segnalarsi
pronto; la diagnostica identifica la dichiarazione fallita.

Usa `omnitron infra status --stack <project>/<stack>` o `omnitron stack status
<project> <stack>` per vedere lo stato del setup e il motivo. Console mostra le stesse evidenze
in Containers e nell'infrastruttura dello stack. La colonna health di Docker rimane il risultato del probe
nativo; può indicare `healthy` accanto a un setup fallito. `pending` significa che il setup non
è ancora completato, `ready` conferma il completamento per la generazione del container osservata,
e `failed` ne include il motivo. Un'osservazione di setup assente è **non verificata**;
un daemon più vecchio o un elenco solo nativo non può dimostrare che il setup sia riuscito. Quando il
daemon locale non è disponibile, il comando `infra status` senza scope contrassegna i dati solo nativi.

Senza `--stack`, l'inventario copre questa macchina. Con `--stack example/dev`,
il controller risolve il progetto pubblico e lo stack, quindi seleziona i container locali
tramite le relative etichette di titolarità registrate. Per uno stack remoto o su cluster la risposta
proviene dai suoi nodi. Un nodo che segnala zero servizi viene identificato separatamente
da uno che non ha segnalato il proprio inventario. Una copertura incompleta per nodo restituisce
un codice di uscita diverso da zero e conserva le righe dei nodi che hanno risposto. Se il controller
non riesce a risolvere lo stack richiesto, il comando segnala l'errore.

Un setup fallito viene ritentato con backoff limitato finché la salute nativa lo consente. Questo
non riavvia un container altrimenti sano. Una nuova identità del container, l'ora di riavvio
o dichiarazioni di setup modificate invalidano la conferma precedente. Il passaggio di consegne del backend
preserva le osservazioni; il polling nativo non può cancellare un setup fallito. Un
backend più vecchio non applica questa nuova diagnostica di setup dopo un rollback.

Gli hook di preset personalizzati devono essere idempotenti e sollevare un'eccezione al fallimento di qualsiasi passaggio richiesto.
Le estensioni PostgreSQL devono esistere nell'immagine selezionata. I tentativi successivi di setup MinIO ripristinano
`anonymous=none` anche per un bucket creato da una configurazione più vecchia. Gli errori di setup
usano la diagnostica di Titan e oscurano le credenziali note del servizio prima di troncare il testo.
Un risultato di readiness dell'infrastruttura non attesta le migrazioni dello schema dell'applicazione,
i servizi esterni o la salute end-to-end dell'applicazione; questi dispongono di controlli separati.

Il controllo di regressione nativo `node test/runtime/preset-readiness.mjs dist` (da
`apps/omnitron` dopo la build) richiede immagini preset PostgreSQL e MinIO presenti in cache.
Crea solo container privati senza rete né porte pubblicate, con CPU/memoria
limitate e dati in memoria, e rimuove esattamente quei container al termine.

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

- **Abbreviazione preset** — `{ preset: 'postgres', config?: {...} }`. Il
  registro dei preset si espande in un `IServiceRequirement` completo.
- **Requisito completo** — oggetto `IServiceRequirement` diretto per
  servizi personalizzati.

### Preset integrati {#built-in-presets}

| Preset | Tipo | Porte predefinite | Note |
| ------ | ---- | ----------------- | ---- |
| `postgres` | database | `5432` | Estensioni, database e versione configurabili |
| `redis` | cache | `6379` | Politica maxmemory configurabile |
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

Continua a funzionare per retrocompatibilità, ma la mappa unificata
`services: { ... }` è la forma canonica per il futuro.

## Livello app — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Nel file `config/default.json` di ciascuna app:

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

Il resolver unisce questo con la dichiarazione a livello di ecosistema
e produce l'iniezione delle variabili d'ambiente per ogni app.

### Abbreviazioni booleane {#shorthand-booleans}

| Dichiarazione | Effetto |
| ------------- | ------- |
| `"database": true` | Crea automaticamente un database per questa app nel Postgres condiviso; inietta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Suggerimento sul dialetto (l'architettura dei preset supporta alternative; oggi è integrato solo `postgres`) |
| `"redis": true` | Assegna automaticamente un indice DB Redis nel container Redis condiviso; inietta `REDIS_URL` |
| `"s3": true` | Bucket predefinito sul MinIO condiviso (costruito dal Dockerfile MinIO incluso se non fissato tramite `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nome e quota |

`database.dedicated` e `redis.dedicated` esistono sull'interfaccia TypeScript per compatibilità futura, ma **non vengono letti** dal resolver — ogni app in uno stack condivide un container PostgreSQL (database separati) e un container Redis (indici DB separati). Usa uno stack separato o un host `serviceOverrides.external` esplicito quando un'app richiede un server isolato.

### Infrastruttura personalizzata {#custom-infrastructure}

Per le app che necessitano di infrastruttura oltre ai preset, dichiara un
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
| `${port:<name>}` | Porta risolta per la porta nominata |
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

L'app riceve un valore letterale `SEARCH_URL=http://localhost:9200` e
`SEARCH_API_KEY=<decrypted value>` all'avvio.

### Modalità di rete {#network-modes}

`networkMode` consente a una singola dichiarazione di eseguire il provisioning in modo diverso per
ciascun ambiente:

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

L'**infrastructure gate** (`infrastructure-gate.ts`) blocca l'avvio
dell'app finché ogni servizio con `critical: true` non è healthy. I servizi
non critici sono best-effort.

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

Formato di `IServiceOverride`:

- `external: { host, ports }` — disabilita il provisioning, punta a un
  server esistente.
- `docker: { ... }` — sovrascrive la configurazione Docker.
- `bareMetal: { ... }` — sovrascrive la configurazione bare-metal.
- `disabled: true` — salta completamente questo servizio per questo stack.

Gli override possono anche essere limitati alla singola app usando chiavi
`<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker è il provider predefinito per gli stack `dev` / `test`. Il provider:

1. Scarica l'immagine (se non è presente in locale).
2. Crea la rete dei container se mancante.
3. Avvia il container con le porte / i volumi / le variabili d'ambiente dichiarate.
4. Interroga l'healthcheck di Docker finché non risulta sano (o fino al raggiungimento di `startupTimeout`).
5. Segnala `ContainerState` al resolver.

Il ciclo di vita dei container è riconciliato: il provider verifica periodicamente che i servizi dichiarati corrispondano ai container in esecuzione. I container che hanno subito drift vengono riavviati; quelli orfani vengono rimossi.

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

Si noti che `volumes` è una **mappa** (`name → path | spec`), non un array, e le variabili d'ambiente del container sono in `environment` (non `env`). Non esiste alcun campo `privileged` / `capabilities`.

### Limiti di risorse dei container {#container-resource-limits}

`docker.resources` si applica ai container di servizio e alle applicazioni Docker attraverso lo stesso allocatore:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Le dimensioni della memoria utilizzano le unità binarie di Docker. Un limite o una prenotazione di RAM positiva deve essere di almeno 6 MiB; una prenotazione non può superare un limite rigido diverso da zero. La prenotazione è un obiettivo flessibile, non un tetto massimo rigido. Un valore zero per memoria o CPU rimuove tale limite; non configura lo swap. I valori della CPU devono essere finiti, non negativi ed esattamente rappresentabili in nano-CPU. Una dimensione di memoria condivisa pari a zero seleziona il valore predefinito di Docker. Il campo di primo livello `docker.shmSize`, quando presente, sovrascrive `docker.resources.shmSize`.

La validazione viene eseguita prima di creare reti, volumi o container. Dopo la creazione, Omnitron controlla l'effettivo `HostConfig` di Docker, incluse le sovrascritture della quota CPU; una semplice etichetta delle specifiche desiderate non è prova che i limiti siano applicati. La stessa osservazione partecipa alla riconciliazione dell'infrastruttura e all'adozione al passaggio di consegne (handoff).

**Deployment esistenti:** le versioni precedenti potevano conservare le dichiarazioni delle risorse senza passarle a Docker. La riconciliazione ora segnala tali container come bisognosi di ricreazione, inclusi i servizi stateful. Ispezionate il piano, i volumi con nome, i pin delle immagini e i limiti effettivi prima di una finestra di manutenzione. Un handoff del backend deve rifiutare l'infrastruttura non corrispondente invece di accettarla silenziosamente; quando è necessaria la ricreazione, sono previsti ID dei container sostitutivi. I volumi con nome esistenti vengono riutilizzati, ma la sostituzione del container interrompe il servizio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

I volumi con nome vengono creati su richiesta e sopravvivono ai riavvii dei container. I bind mount leggono letteralmente dai percorsi dell'host.

## Provider bare-metal {#bare-metal-provider}

Per gli stack `prod` (o ovunque non si desideri usare Docker), dichiarate gli hint di provisioning bare-metal. Questi indicano a Omnitron come installare / individuare / validare il servizio sull'host di destinazione:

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

Per un host esterno che non gestite, preferite un `serviceOverride` di stack con `external: { host, ports }` (vedere sotto): ciò disabilita il provisioning e si limita a collegare la connessione.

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

### Tracciamento dei pacchetti host {#tracking-host-packages}

Dichiarate le dipendenze host sotto la variante bare-metal che le consuma. Ad esempio, un servizio che utilizza un proxy Tor di sistema può tracciare la release stabile per la distribuzione dell'host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Il repository HTTPS opzionale seleziona il proprio canale binario `<VERSION_CODENAME>/main`. Configuratelo sul nodo con una chiave `Signed-By` con ambito ristretto. Senza un repository, la policy APT dell'host seleziona il candidato. Una dipendenza systemd come `Requires=tor@default.service` ordina i servizi e non comporta alcun vincolo di versione del pacchetto.

`omnitron infra inspect <project>/<stack>` legge gli indici locali e segnala le versioni installate e candidate, i pacchetti bloccati (hold) e le discrepanze di sorgente. Gli amministratori possono consultare le stesse evidenze in Console sotto **Stacks → Diagnose → Inspect hosts**. Il provisioning dello stack aggiorna gli elenchi dei pacchetti in una directory di stato APT privata e non privilegiata `0700` prima di risolvere le versioni. L'anteprima elenca eventuali nuove dipendenze transitive. Il provisioning verifica nuovamente la selezione e rifiuta rimozioni, downgrade, modifiche ad altri pacchetti installati o un set di dipendenze modificato. Gli script del maintainer del pacchetto possono riavviare i servizi, quindi valutate un aggiornamento a caldo in una finestra di manutenzione. I controlli sui pacchetti vengono eseguiti durante l'ispezione e il provisioning. Configurate una manutenzione programmata delle patch sull'host quando necessitate di aggiornamenti tra un deployment e l'altro.

Per i servizi bare-metal distribuiti come archivi verificati anziché pacchetti della distribuzione, dichiarate `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` per architettura con `url`, `sha256` e `directory` opzionale). Il provisioning verifica il digest dell'archivio ed estrae gli eseguibili in `/opt/omnitron/binaries/<name>/<version>` utilizzando il verificatore Python 3.9+ dell'host.

Il preset Docker `tor` ha un ciclo di vita dei pacchetti separato. Il suo entrypoint Alpine 3.24 risolve Tor dal ramo stabile all'avvio, anche quando il container ha già un pacchetto installato. I processi in esecuzione mantengono i rispettivi binari correnti fino al riavvio. Ispezionate il proxy di sistema e il gateway onion in modo indipendente.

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
  healthCheck?: { completedAt: string; exitCode: number };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` stampano queste informazioni.

Lo stato di salute (`health`) è un probe Docker attuale solo mentre il container è `running`. Un container arrestato, in pausa o in fase di riavvio segnala il proprio stato del ciclo di vita e `health: none`; il probe salvato da Docker nella sua esecuzione precedente non viene riutilizzato come verdetto attuale. `startedAt` e `healthCheck` (`{ completedAt, exitCode }`) vengono popolati su `IStackInfraStatus['services'][name]` solo quando il container è `running`, `exitCode` è un intero sicuro e il confronto con precisione al nanosecondo conferma `completedAt >= startedAt`: i probe di una incarnazione precedente del container vengono scartati anche entro lo stesso millisecondo. `healthCheck` è un metadato diagnostico per l'ultimo probe nativo completato (distinto dallo stato aggregato `health`, e può ripetersi tra i poll finché non viene completato un probe più recente).
I fallimenti di uscita, gli OOM kill e le relative motivazioni restano disponibili in `error`. La stessa lettura alimenta CLI, Console e topologia.

## Ciclo di riconciliazione {#reconcile-loop}

Un riconciliatore periodico viene eseguito all'interno del daemon:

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

Il riconciliatore viene eseguito ogni 30 s, oltre che su richiesta (`omnitron infra up` / `infra down`).

### Applicazione delle dichiarazioni modificate {#applying-changed-declarations}

Dopo aver riletto la configurazione di un progetto, l'avvio del relativo stack arrestato o fallito risolve nuovamente la dichiarazione di infrastruttura corrente. Il manager locale e il nodo ricevente applicano questo piano attraverso lo stesso percorso di provisioning. Un observer esistente viene riutilizzato; la sua prima dichiarazione non è una cache permanente. L'avvio di uno stack già in esecuzione rimane idempotente e non effettua il deploy delle modifiche alla configurazione.

Un'immagine, una variabile d'ambiente, un mount, un comando o un health check nativo modificato segue la normale riconciliazione delle specifiche. Vengono ricreati solo i container interessati; i servizi invariati mantengono le proprie identità native. I volumi con nome restano al loro posto. La modifica della configurazione di un database o di un bucket invalida il precedente risultato di readiness anche se la specifica del container è invariata, e la configurazione richiesta deve avere nuovamente successo. La sostituzione del container può interrompere il servizio interessato: pianificate tale interruzione e verificate la compatibilità di dati/schema prima di applicare una dichiarazione modificata.

Il candidato completo viene risolto prima di sostituire la definizione precedente. I precedenti sweep di salute, la riconciliazione nativa e la pulizia degli endpoint vengono drenati per primi. Operazioni concorrenti di provisioning, arresto, aggiornamento della ownership o handoff del backend non possono confermare silenziosamente un'operazione in conflitto per lo stesso stack. Un tentativo fallito conserva l'observer e lo stato desiderato accettato per la diagnosi e il nuovo tentativo. Una risoluzione non valida lascia intatta la definizione precedente.

La rimozione di una dichiarazione rilascia il suo observer; **non** elimina quel container né i suoi dati. La rimozione esplicita richiede comunque il normale percorso di arresto revisionato per le risorse di proprietà dello stack. Anche l'aggiornamento della ownership di solo monitoraggio rimane separato: non può modificare la specifica di un container mantenuto.

Eseguite `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` da `apps/omnitron` dopo la build per testare la riconfigurazione nativa, il retry idempotente e l'arresto/avvio revisionato con un marker sentinella su volume mantenuto. La fixture utilizza due container isolati da `alpine:3.24` in cache, non pubblica porte e rimuove solo i propri container e il volume temporaneo dopo la verifica.

### Un container arrestato riappare {#a-container-you-stopped-comes-back}

Questo è il comportamento che gli operatori incontrano per primo ed è facile scambiarlo per qualcos'altro. **Un servizio dichiarato che non è in esecuzione viene avviato nuovamente entro un tick** — fino a 30 secondi dopo averlo arrestato, `docker stop` sembra annullato. Il daemon registra `Service not running — auto-restarting`.

Vale la pena saperlo prima di provare a riprodurre un disservizio sull'infrastruttura: `docker stop sample-dev-redis` dura solo fino al successivo tick di riconciliazione, anziché mantenere il servizio fermo. Il `RestartCount` del container rimane `0` — non è stato Docker a farlo — mentre `StartedAt` avanza, ed è così che si distingue questo comportamento da una policy di riavvio di Docker. Per mantenere fermo un servizio, arrestatelo tramite `omnitron infra down` (che rappresenta un'intenzione dichiarata, non un drift che il riconciliatore corregge), oppure eseguite un container usa e getta che il daemon non gestisce.

### Quando smette di riprovare {#when-it-stops-trying}

Un riavvio fallito entra in backoff esponenziale: 30 secondi, raddoppiando fino a un massimo di 15 minuti. Il ripristino di un container in esecuzione **unhealthy** utilizza lo stesso ritardo e conta ogni tentativo di ricreazione, inclusa una creazione riuscita il cui nuovo container non è diventato healthy. `starting`, uno stato di salute sconosciuto e una chiamata di creazione riuscita non attestano il ripristino. Un container in esecuzione osservato come `healthy` (o che non dichiara alcun probe nativo), senza configurazioni richieste fallite, azzera il ritardo. Il backoff rimane visibile nel log diagnostico del daemon.

Il ripristino di uno stato unhealthy richiede tutte le condizioni seguenti:

- Probe Docker diversi, completati e falliti per lo stesso ID completo del container e `StartedAt`; la rilettura di un risultato in cache non conta come un altro fallimento.
- Almeno 60 secondi dalla prima osservazione valida di quella incarnazione unhealthy, con un nuovo fallimento alla scadenza o dopo di essa.
- Un ultimo probe non più vecchio di 60 secondi, non datato nel futuro né prima dell'avvio corrente del container. Evidenze native mancanti o non valide lasciano il container al suo posto e registrano il motivo per cui il ripristino è in attesa.
- Un ritardo di retry scaduto e una nuova ispezione nativa immediatamente prima della rimozione. Un container ripristinato, riavviato o sostituito annulla tale decisione.

Lo stato `restarting` proprio di Docker viene lasciato alla sua policy di riavvio nativa. Il ripristino automatico della salute e il provisioning ordinario utilizzano lo stesso lock di mutazione per container ed entrambi vengono drenati prima che la ownership del monitoraggio venga ceduta. Solo l'esatto ID nativo con le etichette di allocazione Omnitron corrispondenti può essere rimosso. L'output del comando del probe è escluso da `healthCheck`; i metadati contengono solo il tempo di completamento e il codice di uscita, in modo che l'output del comando non possa trapelare attraverso questo campo diagnostico.

L'handoff del backend conserva le evidenze dei fallimenti nativi e i ritardi di retry. L'importazione di uno snapshot più vecchio avvia una nuova finestra di conferma: i conteggi storici dei poll non possono dimostrare fallimenti distinti. Un rollback a un backend precedente ripristina la policy di ripristino di quella versione; non conserva le garanzie di sicurezza più recenti.

Per verificare i timestamp reali dei probe di Docker e il periodo di tolleranza trascorso, eseguite `node test/runtime/native-health-recovery.mjs dist` da `apps/omnitron` dopo la build. Utilizza un'immagine `alpine:3.24` in cache in un singolo container usa e getta con 0.25 CPU, 32 MiB di memoria, senza rete, porte o volumi. Osserva il fallimento effettivo e il ripristino per almeno 60 secondi, quindi rimuove solo il proprio container.

## Pulitore degli endpoint fantasma {#phantom-endpoint-janitor}

Le app che vanno in crash o vengono rimosse lasciano iniezioni di variabili d'ambiente obsolete
nello state store. Il pulitore degli endpoint fantasma le rimuove:

- Gli endpoint referenziati solo da app rimosse → contrassegnati come fantasma.
- Gli endpoint fantasma più vecchi della finestra di conservazione vengono eliminati
  dallo state store.
- I container Docker sottostanti non vengono rimossi a meno che non sia esplicitamente
  richiesto (l'operatore potrebbe voler conservare i dati).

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

La stringa prima di `:` è il nome logico usato nei template;
`{ secret: 'X' }` fa riferimento a una chiave nell'archivio segreti
crittografato del demone (`omnitron secret set X ...`). I segreti vengono risolti
**al momento dell'iniezione** — mai scritti su disco.

## Health check per servizio {#health-checks-per-service}

Un health check è una singola coppia discriminata `{ type, target }`,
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
    auth?: { user: string; password: string };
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

Quattro tipi di probe — `http`, `tcp`, `command` e `jsonrpc` (per demoni JSON-RPC 2.0
e nodi RPC). Il gate infrastrutturale li utilizza per decidere quando
sbloccare il gate di avvio per le app dipendenti.

### Probe JSON-RPC con limiti e account probe privati {#bounded-jsonrpc-probes}

Gli health check JSON-RPC mantengono il comando `CMD-SHELL` e il
`containerSpecHash` esistenti a meno che non si attivi `boundedProbe: true` (un
`docker.healthCheck` esplicito ha sempre la precedenza). Attivare o disattivare `boundedProbe`
modifica l'health check immutabile di Docker e richiede la sostituzione verificata del container
in entrambe le direzioni (`--infrastructure preserve` rifiuta le mancate corrispondenze delle specifiche):

- **Timeout con budget e flag `curl` sicuri:** richiede un `timeout` Docker esterno `>= 2ms`
  (predefinito `'10s'`). Omnitron alloca il tempo totale di trasferimento all'80% del timeout
  Docker e il timeout di connessione alla metà di tale valore fino a un massimo di `2s` (min `1ms`; ad es., `10s`
  → `2s` connect, `8s` `--max-time`) ed esegue `curl -q -sf --globoff --noproxy '*'`
  (disabilitando `.curlrc`, proxy e globbing degli URL). Senza `requireResult`,
  sostituisce la shell esterna con `exec curl ... --output /dev/null`.
- **Validazione rigorosa di JSON-RPC 2.0 (`requireResult: true`):** richiede
  `boundedProbe: true`, `curl` 8.4+ e `jq` all'interno del container. Limita la dimensione
  della risposta con `--max-filesize 65536` (64 KiB) e verifica che l'exit code di curl sia `0`, HTTP `200`
  e che sia presente un singolo oggetto JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, nessun
  campo `error`, `has("result")`, `.result != null` — `false` e `0` sono validi —
  e numeri finiti). L'assenza di `jq` fa fallire il probe; il corpo della risposta e gli errori di parsing vengono
  scartati affinché l'output del probe non possa trapelare.
- **Credenziali dei probe fornite dal vault (`probeNetrcFile` / `probeNetrcAuth`):**
  configura o ruota le credenziali con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  che scrive `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in una
  directory `0700`). Monta la **directory padre** in sola lettura (`readonly: true`,
  mai un bind diretto sul file, che blocca il vecchio inode durante le rotazioni atomiche) in
  `docker.volumes`, quindi imposta `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` e ometti l'`auth`
  inline. I demoni autenticati tramite cookie richiedono un `command` o un `docker.healthCheck` personalizzato.

## Integrazione con l'API gateway {#api-gateway-integration}

Quando `gateway` è configurato (preset o personalizzato), Omnitron
materializza una configurazione OpenResty a partire dalla tua `configDir` più
le mappe degli upstream generate automaticamente. Se ne occupa `gateway-generator.ts`.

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

Questo significa che il processo della tua app può cambiare porta e la configurazione
nginx scritta dall'operatore non cambia — la mappa degli upstream generata
punta sempre alla posizione corrente. Imposta `GATEWAY_UPSTREAM_TRANSPORT=unix`
quando instradi verso Unix domain socket locali; Omnitron apre regole condizionali
del firewall TCP dell'host solo quando gli upstream TCP le richiedono.

## Ingress pubblico di proprietà dell'host {#host-owned-public-ingress}

Per gli host Linux di produzione multi-tenant, `OmnitronInfra` gestisce un unico
container OpenResty pubblico indipendentemente dagli stack applicativi e dai riavvii del demone.
Reca etichette dedicate `omnitron.host-ingress.*` e omette intenzionalmente
`omnitron.managed` e le etichette di progetto e stack, così che lo smantellamento degli stack e il normale
`infra down` non lo selezionino mai. Lo stato e gli snapshot privati immutabili dei certificati
risiedono in `~/.omnitron/host-ingress` (esegui il backup con permessi restrittivi);
la pubblicazione usa `--pull never` su un'immagine fissata tramite digest `@sha256:...`,
un lock Linux `flock` e limiti del container vincolati (`1` worker, `1` CPU,
`256 MiB` di RAM, `64` PID, `64 MiB` di tmpfs).

Configura l'host una sola volta (le impostazioni sono immutabili dopo la configurazione; il
listener di controllo è in ascolto solo su `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` specifica `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
oppure `{ "mode": "direct", "trustedCidrs": [] }`). Gli host HTTP sconosciuti e le estensioni
TLS SNI sconosciute vengono rifiutati.

Le applicazioni pubblicano le rotte tramite generazioni compare-and-swap indicizzate dalla
tupla completa del proprietario `(project, stack, app)` (`expectedGeneration: null` solo alla
prima pubblicazione; gli upstream sono limitati ai valori letterali `127.0.0.1` o
`::1`; `maxBodyBytes` ha valore predefinito `16 MiB` con limiti `1–128 MiB`):

| Comando | Effetto |
| ------- | ------- |
| `omnitron --json infra ingress status` | Stato in sola lettura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verifica di ammissione in sola lettura (proprietà, porte riservate, schema, corrispondenza SAN/chiave del certificato; segnala `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging immutabile + `nginx -t` reale senza modificare `current` (`nativeConfigValidated: true`, restituisce `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Pubblicazione atomica tramite symlink + conferma della generazione su loopback (supporta `preparedOwnerRevision` e `takeover` legacy iniziale) |
| `omnitron --json infra ingress remove <manifest>` | Rimuove un proprietario `(project, stack, app)` mantenendo intatti gli altri tenant |
| `omnitron --json infra ingress restore <manifest>` | Ripristina un proprietario a `fromGeneration` protetto da `expectedGeneration` + `expectedOwnerRevision` senza influire sugli altri tenant |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Esegue il rollback del passaggio di consegne iniziale dell'origine legacy con sequenza 1 prima che si unisca un secondo tenant |
| `omnitron --json infra ingress recover` | Completa o esegue il rollback di un journal di pubblicazione o takeover interrotto dopo un crash |

Per mettere un tenant in manutenzione durante un deployment senza disturbare
gli altri tenant, mantieni i suoi domini, il TLS e le `reservedPorts` e sostituisci le sue
location con `[{ "path": "/", "deny": 503 }]` (restituisce `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Per la migrazione iniziale da un'origine su rete host
di proprietà dell'app, fornisci un descrittore `takeover` (`containerId`, `containerName`,
`expectedLabels` e probe `certificateSha256` sul certificato leaf in formato DER fissato) al primo
`validate`/`apply`; `stack start --infrastructure preserve --dry-run` traccia
il predecessore verificato sotto `retainedIngress`. Consulta
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-INGRESS.md).

## Binding infrastrutturali conservati {#retained-infrastructure-bindings}

Quando si migra uno stack da un'infrastruttura legacy di proprietà dell'host (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
viene eseguito sul socket Unix locale come protocollo esplicito del custode utilizzando
il sealing bilaterale Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Effetto |
| ------- | ------- |
| `omnitron retained-bindings identity` | Stampa l'identità della chiave pubblica del custode per il sealing bilaterale |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approva un ticket di binding legacy revisionato rispetto al digest esatto della sua dichiarazione |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sigilla o applica una capsula di binding approvata su un nuovo file di output |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoca un ticket di binding approvato in precedenza |

## Superficie CLI {#cli-surface}

| Comando | Effetto |
| ------- | ------- |
| `omnitron infra up` | Esegue il provisioning di tutta l'infrastruttura |
| `omnitron infra down` | Arresta e rimuove i container standalone di proprietà tramite i relativi ID Docker osservati. I loro volumi vengono conservati. Il flag legacy `--volumes` restituisce un errore. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario locale dell'host oppure container osservati e configurazione dello stack selezionato |
| `omnitron infra logs [service] [-f] [-n N]` | Mostra i log del container in tempo reale |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue SQL una sola volta. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--dry-run]` | Risolve ed esegue gli script di migrazione dei pacchetti del workspace in ordine di dipendenza. Usa `--dry-run` per ispezionare i pacchetti. |
| `omnitron infra reset --yes` | Ricrea i container standalone di proprietà riutilizzando i relativi volumi esistenti. |

Quando più stack hanno lo stesso servizio su un unico host, seleziona esplicitamente lo stack proprietario. La CLI confronta le etichette di progetto e stack e apre il container ispezionato tramite ID. Un database dell'applicazione con ambito mancante termina il comando con un errore. Per uno stack remoto, apri un terminale sul relativo nodo ed esegui lì il comando.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Riferimento completo: [CLI / Infrastruttura](./cli.md#infrastructure).

## Modalità di errore {#failure-modes}

| Sintomo | Causa | Soluzione |
| ------- | ----- | --------- |
| L'app è bloccata su "waiting for infrastructure" | Servizio critico non integro o in timeout | `omnitron infra status` per verificare; aumenta `startupTimeout` |
| `omnitron infra up` segnala una collisione di porte | Due stack competono per la stessa porta | Usa `portOffsets` nelle impostazioni dello stack |
| Il riconciliatore continua a ricreare un container | Immagine modificata ma cache obsoleta | `docker pull` o `omnitron infra reset` |
| Variabili d'ambiente fantasma nell'app | Vecchia dichiarazione del servizio non ripulita | Il pulitore fantasma gestisce automaticamente; riesegui dopo la finestra di conservazione |
| L'health check ha esito positivo ma l'app non riesce a connettersi | Firewall di rete / mancata corrispondenza della rete Docker | Verifica che il container sia sulla rete corretta; controlla `omnitron infra logs <service>` |

## Anti-pattern {#anti-patterns}

- **Inserire `DATABASE_URL` hardcoded nel codice dell'app.** L'intero scopo del
  sottosistema è iniettarla. Leggi `process.env.DATABASE_URL`.
- **Omettere `critical: true` sui servizi essenziali.** Senza di esso,
  l'app si avvia prima che il database sia pronto e va in crash
  immediato. Il valore predefinito è `true`; lascialo così.
- **Condividere un'istanza `redis` tra dev e staging senza offset di
  DB.** I keyspace entrano in collisione. Usa `portOffsets` e
  `redisDbOffset`.
- **Usare il reset del container per svuotare un database.** Il reset conserva i volumi con nome. Usa la procedura di manutenzione verificata propria del database per modificarne i contenuti.
- **Incorporare segreti nei template delle variabili d'ambiente come valori letterali.** Usa il
  template `${secret:X}`; il demone decifra al momento dell'iniezione.
- **Aggirare il resolver per scrivere a mano Docker compose.**
  Le divergenze da `omnitron.config.ts` causano cicli continui del riconciliatore.

## Prontezza prima del provisioning {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` o **Stacks → Diagnose** prima di
avviare un ambiente. Si tratta di un'osservazione, non di un'esecuzione dry-run
degli hook applicativi. Risolve il piano dell'infrastruttura locale utilizzando
lo stesso resolver del provisioning, senza riservare porte né registrare un nuovo
proprietario.

I requisiti di database e bucket dedotti automaticamente persistono anche in caso
di override espliciti di porte o credenziali. Dichiarazioni in conflitto per lo
stesso container rifiutano il piano anziché scegliere silenziosamente la specifica
della prima applicazione. Un preset di servizio non valido fa fallire la
risoluzione anziché ripiegare su un piano legacy diverso. Consulta [Report di
prontezza della Console](./console.md#stacks) per la copertura e [Codici di uscita
della CLI](./cli.md#stack-management) per l'automazione.

## Vedi anche {#see-also}

- [Configurazione](./configuration.md) — dove risiede `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Riferimento ai servizi](./services-reference.md) — metodi di `OmnitronInfra`
- [Architettura](./architecture.md#infrastructure-subsystem) — dove si colloca questo sottosistema
