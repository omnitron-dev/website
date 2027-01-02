---
sidebar_position: 8
id: "it/omnitron/infrastructure"
slug: "/it/docs/omnitron/infrastructure"
title: "Infrastruttura"
description: "Provisioning dichiarativo di Postgres / Redis / S3 / container personalizzati."
locale: "it"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# Infrastruttura {#infrastructure}

Omnitron tratta l'infrastruttura come **dipendenze dichiarative delle
tue applicazioni**. Un'app dichiara ciò di cui ha bisogno (un database Postgres,
un'istanza Redis, un daemon blockchain personalizzato, qualsiasi cosa). Lo
stack proprietario effettua il provisioning dei servizi mancanti, risolve i parametri di connessione e
li inietta all'avvio dell'app. Un'allocazione di nodo o uno stack gestito esternamente utilizza
impostazioni di connessione esplicite senza effettuare il provisioning di un'altra copia di tali servizi.

Usa lo [spazio di lavoro della topologia](./topology.md) per ispezionare posizionamenti e binding.
La riparazione tra nodi, il posizionamento basato sulle risorse e il ripristino dei dati seguono la
[progettazione del control plane](./resilient-control-plane.md); il solo provisioning di un container
non implementa tali garanzie.

Verificato rispetto a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servizio orchestratore
- `service-resolver.ts` — sceglie il provider corretto per ciascuno stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — ciclo di vita per singolo stack
- `server-registry.ts` — registro delle connessioni bare-metal
- `config-normalizer.ts` — validazione dello schema
- `host-ingress.service.ts` — ciclo di vita condiviso dell'ingress host
- `host-ingress-config.ts` — configurazione del gateway host
- `infrastructure-gate.ts` — barriera di disponibilità (blocca l'avvio dell'app finché le dipendenze non sono healthy)
- `phantom-endpoint-janitor.ts` — pulizia delle risoluzioni non più valide
- `presets/` — preset integrati (postgres, redis, minio, openresty, tor)
- `runtime/` — contratti runtime dei provider
- `types.ts` — tipi pubblici
:::

## Due livelli di dichiarazione {#two-layers-of-declaration}

| Livello | Cosa dichiari | Dove |
| ----- | ---------------- | ----- |
| **Ecosistema** | Quali servizi esistono per l'intero progetto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Di cosa ha bisogno questa specifica app | `config/default.json` → `omnitron: { ... }` |

Il livello ecosistema stabilisce "eseguiamo Postgres sulla porta 5432 con questi
database"; il livello app stabilisce "ho bisogno di accedere al database `main`
con queste variabili d'ambiente". Il resolver collega i due
livelli.

## Proprietà dell'infrastruttura {#infrastructure-ownership}

Il rilevamento delle dipendenze risponde a ciò di cui un'applicazione ha bisogno. Non concede a ogni
nodo il permesso di effettuare il provisioning di quella dipendenza o di eseguirne le migrazioni. Il campo
`infrastructureOwnership` di uno stack dichiara tale responsabilità:

| Modalità | Responsabilità |
| --- | --- |
| `stack` (predefinita) | Lo stack unisce i requisiti rilevati con le dichiarazioni infrastrutturali, effettua il provisioning dei servizi e gestisce le relative migrazioni |
| `controller` | Un'allocazione di nodo locale generata avvia le applicazioni utilizzando le impostazioni di connessione fornite dal controller; il suo campo `managedOrigin` identifica il progetto/stack sorgente |
| `external` | Lo stack avvia le applicazioni rispetto a servizi esistenti configurati esplicitamente; un operatore esterno gestisce provisioning e migrazioni |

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

Il controller rimane responsabile dell'infrastruttura dello stack sorgente. Il riavvio
della sua allocazione di nodo non deve reinterpretare i requisiti dell'applicazione come nuovi
container `sample/deployed`, sostituire gli endpoint predefiniti di database/Redis o rieseguire
le migrazioni. L'allocazione generata conserva la configurazione risolta dell'applicazione
e il suo binding esplicito alla sorgente. Ciò regola le fasi di provisioning e migrazione
di Omnitron; gli hook di avvio gestiti dall'applicazione seguono comunque la configurazione propria
dell'applicazione e devono rispettare la stessa politica di proprietà.

Le modalità non proprietarie si applicano solo alle allocazioni locali dell'applicazione, non allo stack
remoto/cluster del controller. Esse rifiutano le dichiarazioni infrastrutturali a livello di stack e
`serviceOverrides`, e ignorano i valori predefiniti dell'ecosistema appartenenti ad altri stack;
fornisci le connessioni dell'applicazione in modo esplicito. Uno stack proprietario
può comunque utilizzare override esterni per singolo servizio quando solo alcune dipendenze
sono esterne. La diagnostica di proprietà distingue questi casi da un daemon Docker
non disponibile. La disponibilità esterna rimane **sconosciuta** finché la raggiungibilità dell'endpoint,
le credenziali e lo schema non vengono verificati tramite controlli appropriati; saltare il provisioning
non prova che un database sia pronto.

Un aggiornamento della proprietà può rilasciare monitor in-process obsoleti quando uno stack diventa
non proprietario. Non arresta né rimuove container, non altera volumi e non esegue migrazioni.
Un'allocazione legacy con `managedOrigin` ma senza modalità di proprietà esplicita fallisce
in modo sicuro (fail-closed) finché non viene migrata. Una configurazione generata più vecchia e priva di binding non può essere identificata
dal nome; richiede un binding alla sorgente verificato e un runtime compatibile. Il nuovo
generatore non corregge retroattivamente i nodi in esecuzione.

Uno stop di manutenzione con `--keep-infrastructure` conserva anche una politica
di preservazione durevole. L'avvio con preservazione revisionato ricontrolla le risorse native
esistenti senza effettuare provisioning né rieseguire configurazione e migrazioni. I normali avvii
e l'autostart non possono aggirare tale politica. Segui la [revisione dell'avvio con infrastruttura preservata](./cli.md#restart-with-preserved-infrastructure)
quando riprendi la release mantenuta; scegli una riconciliazione revisionata separatamente
solo quando tali modifiche sono intenzionali.

## La disponibilità include la configurazione richiesta dei servizi {#readiness-includes-required-service-setup}

Un container in esecuzione, una sonda di integrità nativa riuscita e una configurazione del servizio completata
sono fatti distinti. Omnitron conserva tutti e tre. Un preset con `postProvision` deve
terminare correttamente prima che l'infrastruttura risulti pronta. La creazione del database PostgreSQL
e delle estensioni richieste, nonché la creazione dei bucket MinIO con accesso anonimo
disabilitato, costituiscono configurazioni obbligatorie. Un successo parziale non consente allo stack di segnalarsi
come pronto; la diagnostica identifica la dichiarazione fallita.

Usa `omnitron infra status --stack <project>/<stack>` oppure `omnitron stack status
<project> <stack>` per vedere lo stato e il motivo della configurazione. Console mostra le stesse evidenze
in Containers e nell'infrastruttura dello stack. La colonna di integrità Docker rimane il risultato della sonda
nativa; può indicare `healthy` accanto a una configurazione fallita. `pending` significa che la configurazione
non è stata completata, `ready` conferma il completamento per la generazione di container osservata
e `failed` include il relativo motivo. Un'osservazione della configurazione assente è **non verificata**;
un daemon più vecchio o un elenco solo nativo non può dimostrare che la configurazione sia riuscita. Quando il
daemon locale non è disponibile, il comando `infra status` senza ambito etichetta i dati solo nativi.

Senza `--stack`, l'inventario copre questa macchina. Con `--stack example/dev`,
il controller risolve il progetto e lo stack pubblici, quindi seleziona i container locali
tramite le relative etichette di proprietà registrate. Per uno stack remoto o cluster la risposta
proviene dai suoi nodi. Un nodo che segnala zero servizi viene identificato separatamente
da uno che non ha segnalato il proprio inventario. Una copertura per nodo incompleta restituisce
un codice di uscita diverso da zero e preserva le righe dei nodi che hanno risposto. Se il controller
non riesce a risolvere lo stack richiesto, il comando segnala l'errore.

Una configurazione fallita viene ritentata con backoff limitato finché l'integrità nativa lo consente. Ciò
non riavvia un container altrimenti sano. Una nuova identità del container, un nuovo orario di riavvio
o dichiarazioni di configurazione modificate invalidano la conferma precedente. Il passaggio di consegne del backend
preserva le osservazioni; il polling nativo non può cancellare una configurazione fallita. Un
backend più vecchio non applica queste nuove diagnostiche di configurazione dopo il rollback.

Gli hook dei preset personalizzati devono essere idempotenti e sollevare un'eccezione al fallimento di qualsiasi passaggio obbligatorio.
Le estensioni PostgreSQL devono esistere nell'immagine selezionata. I nuovi tentativi di configurazione MinIO ripristinano
`anonymous=none` anche per un bucket creato da una configurazione precedente. Gli errori di configurazione
utilizzano la diagnostica Titan e oscurano le credenziali di servizio note prima di troncare il testo.
Un risultato di disponibilità dell'infrastruttura non attesta le migrazioni dello schema dell'applicazione,
i servizi esterni o l'integrità end-to-end dell'applicazione; questi dispongono di controlli separati.

Il controllo nativo di regressione `node test/runtime/preset-readiness.mjs dist` (da
`apps/omnitron` dopo la compilazione) richiede immagini preset PostgreSQL e MinIO presenti nella cache.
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

Due forme supportate per ciascuna voce:

- **Abbreviazione con preset** — `{ preset: 'postgres', config?: {...} }`. Il
  registro dei preset espande la voce in un `IServiceRequirement` completo.
- **Requisito completo** — oggetto `IServiceRequirement` diretto per
  servizi personalizzati.

### Preset integrati {#built-in-presets}

| Preset | Tipo | Porte predefinite | Note |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | Estensioni, database e versione configurabili |
| `redis` | cache | `6379` | Politica maxmemory configurabile |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, quota, pubblico/privato |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua ricaricabile a caldo |
| `tor` | daemon | configurabile | Supporto per hidden service |

I preset sono versionati: l'aggiornamento della versione di omnitron può modificare
i valori predefiniti dei preset, ma ogni progetto fissa la propria configurazione di ecosistema.

### Forma legacy {#legacy-shape}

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

Funziona ancora per compatibilità con le versioni precedenti, ma la mappa unificata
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

Il resolver unisce questa configurazione con la dichiarazione a livello di ecosistema
e produce l'iniezione delle variabili d'ambiente per ciascuna app.

### Booleani abbreviati {#shorthand-booleans}

| Dichiarazione | Effetto |
| ----------- | ------ |
| `"database": true` | Crea automaticamente un database per questa app nel Postgres condiviso; inietta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Suggerimento di dialetto (l'architettura dei preset supporta alternative; oggi solo `postgres` è incluso di serie) |
| `"redis": true` | Assegna automaticamente un indice DB Redis nel container Redis condiviso; inietta `REDIS_URL` |
| `"s3": true` | Bucket predefinito sul MinIO condiviso (compilato dal Dockerfile MinIO incluso, salvo specifica tramite `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nome e quota |

`database.dedicated` e `redis.dedicated` esistono sull'interfaccia TypeScript per compatibilità futura ma **non vengono letti** dal resolver — ogni app in uno stack condivide un singolo container PostgreSQL (database separati) e un singolo container Redis (indici DB separati). Usa uno stack separato o un host `serviceOverrides.external` esplicito quando un'app richiede un server isolato.

### Infrastruttura personalizzata {#custom-infrastructure}

Per le app che necessitano di infrastruttura oltre ai preset, dichiara un
`IServiceRequirement` completo sotto `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — la forma universale {#iservicerequirement--the-universal-shape}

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

### Template delle variabili d'ambiente {#env-variable-templating}

I valori `env` supportano tre segnaposto di template:

| Template | Si risolve in |
| -------- | ----------- |
| `${host}` | Hostname / IP risolto dal provisioner |
| `${port:<name>}` | Porta risolta per la porta denominata |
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

L'app riceve i valori letterali `SEARCH_URL=http://localhost:9200` e
`SEARCH_API_KEY=<decrypted value>` all'avvio.

### Modalità di rete {#network-modes}

`networkMode` consente a una singola dichiarazione di effettuare il provisioning in modo diverso per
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
resolver sceglie la variante corrispondente.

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
dell'app finché ogni servizio con `critical: true` non è healthy. I servizi non critici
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
- `startupTimeout?: number` — sovrascrive il timeout di disponibilità all'avvio (ms).
- `disabled: true` — salta completamente questo servizio per questo stack.

Gli override possono anche essere limitati alla singola app usando chiavi `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker è l'impostazione predefinita per gli stack `dev` / `test`. Il provider:

1. Scarica l'immagine (se non è già locale).
2. Crea la rete dei container se manca.
3. Avvia il container con porte / volumi / variabili d'ambiente dichiarate.
4. Esegue il polling dell'healthcheck di Docker fino allo stato healthy (o fino a `startupTimeout`).
5. Segnala `ContainerState` al resolver.

Il ciclo di vita dei container viene riconciliato: il provider
verifica periodicamente che i servizi dichiarati corrispondano ai
container in esecuzione. I container che hanno subito drift vengono
riavviati; quelli orfani vengono rimossi.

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

Nota che `volumes` è una **mappa** (`name → path | spec`), non un array,
e le variabili d'ambiente del container sono sotto `environment` (non `env`).
Non sono presenti campi `privileged` / `capabilities`.

### Limiti delle risorse dei container {#container-resource-limits}

`docker.resources` si applica ai container dei servizi e alle applicazioni Docker
tramite lo stesso allocatore:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Le dimensioni della memoria utilizzano le unità binarie di Docker. Un limite o
una prenotazione di RAM positivi devono essere almeno di 6 MiB; una prenotazione
non può superare un limite rigido diverso da zero. La prenotazione è un
obiettivo flessibile (soft target), non un tetto massimo rigido. Un valore zero
per memoria o CPU rimuove tale limite; non configura lo swap. I valori della
CPU devono essere finiti, non negativi ed esattamente rappresentabili in
nano-CPU. Una dimensione zero della memoria condivisa seleziona il valore
predefinito di Docker. Il campo di primo livello `docker.shmSize`, quando
presente, prevale su `docker.resources.shmSize`.

La validazione viene eseguita prima di creare reti, volumi o container. Dopo la
creazione, Omnitron verifica l'effettivo `HostConfig` di Docker, inclusi
eventuali override della quota CPU; la sola etichetta della specifica
desiderata non dimostra che i limiti siano applicati. La stessa osservazione
partecipa alla riconciliazione dell'infrastruttura e all'adozione in fase di
handoff.

**Deployment esistenti:** le versioni precedenti potevano mantenere le
dichiarazioni delle risorse senza passarle a Docker. La riconciliazione ora
segnala tali container come da ricreare, inclusi i servizi stateful. Ispeziona
il piano, i volumi con nome, i pin delle immagini e i limiti effettivi prima di
una finestra di manutenzione. Un handoff del backend deve rifiutare
un'infrastruttura non corrispondente invece di accettarla silenziosamente;
quando è richiesta la ricreazione, ci si aspetta che gli ID dei container
vengano sostituiti. I volumi con nome esistenti vengono riutilizzati, ma la
sostituzione del container interrompe il servizio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

I volumi con nome vengono creati su richiesta e sopravvivono ai riavvii dei
container. I bind mount leggono letteralmente dai percorsi dell'host.

## Provider bare-metal {#bare-metal-provider}

Per gli stack `prod` (o ovunque non si voglia usare Docker), dichiara gli
hint di provisioning bare-metal. Questi indicano a Omnitron come installare /
individuare / validare il servizio sull'host di destinazione:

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

Per un host esterno che non gestisci direttamente, preferisci un
`serviceOverride` dello stack con `external: { host, ports }` (vedi sotto):
ciò disabilita il provisioning e si limita a collegare la connessione.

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

Qui non è presente alcun livello di service-discovery (nessun provider `consul`
/ `k8s`): la configurazione bare-metal descrive l'installazione e il layout su
disco. Gli endpoint esterni attivi vengono collegati tramite
`serviceOverrides.external`.

### Tracciamento dei pacchetti host {#tracking-host-packages}

Dichiara le dipendenze dell'host nella variante bare-metal che le utilizza. Ad esempio, un servizio che usa un proxy Tor di sistema può tracciare la release stabile per la distribuzione dell'host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Il repository HTTPS opzionale seleziona il proprio canale binario `<VERSION_CODENAME>/main`. Configuralo sul nodo con una chiave `Signed-By` con ambito ristretto. Senza un repository, la policy APT dell'host seleziona il candidato. Una dipendenza systemd come `Requires=tor@default.service` ordina i servizi e non comporta alcun vincolo sulla versione del pacchetto.

`omnitron infra inspect <project>/<stack>` legge gli indici locali e segnala le versioni installate e candidate, i pacchetti in hold e le discrepanze di sorgente. Gli amministratori possono consultare le stesse evidenze in Console sotto **Stacks → Diagnose → Inspect hosts**. Il provisioning dello stack aggiorna gli elenchi dei pacchetti in una directory di stato APT privata non privilegiata `0700` prima di risolvere le versioni. L'anteprima elenca eventuali nuove dipendenze transitive. Il provisioning verifica nuovamente la selezione e rifiuta rimozioni, downgrade, modifiche ad altri pacchetti installati o un set di dipendenze modificato. Gli script dei maintainer dei pacchetti possono riavviare i servizi, quindi valuta un aggiornamento a caldo all'interno di una finestra di manutenzione. I controlli sui pacchetti vengono eseguiti durante l'ispezione e il provisioning. Configura una manutenzione programmata delle patch sull'host quando hai bisogno di aggiornamenti tra un deployment e l'altro.

Per i servizi bare-metal distribuiti come archivi verificati anziché pacchetti della distribuzione, dichiara `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` per architettura con `url`, `sha256` e `directory` opzionale). Il provisioning verifica il digest dell'archivio ed estrae gli eseguibili in `/opt/omnitron/binaries/<name>/<version>` utilizzando il verificatore Python 3.9+ dell'host.

Il preset Docker `tor` ha un ciclo di vita dei pacchetti separato. Il suo entrypoint Alpine 3.24 risolve Tor dal ramo stabile all'avvio, anche quando il container ha già un pacchetto installato. I processi in esecuzione mantengono i propri binari correnti fino al riavvio. Ispeziona il proxy di sistema e il gateway onion in modo indipendente.

## Stato dei container {#container-state}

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

`omnitron infra status` / `omnitron infra ps` stampano queste informazioni.

Lo stato di salute (`health`) rappresenta un probe Docker corrente solo finché
il container è in stato `running`. Un container arrestato, in pausa o in fase di
riavvio segnala il proprio stato del ciclo di vita e `health: none`; il probe
salvato da Docker dell'esecuzione precedente non viene riutilizzato come
verdetto attuale. `startedAt` e `healthCheck` (`{ completedAt, exitCode }`)
vengono popolati su `IStackInfraStatus['services'][name]` solo quando il
container è `running`, `exitCode` è un intero sicuro e il confronto con
precisione al nanosecondo conferma `completedAt >= startedAt`: i probe di
un'incarnazione precedente del container vengono scartati anche all'interno
dello stesso millisecondo. `healthCheck` fornisce metadati diagnostici per
l'ultimo probe nativo completato (distinto dallo stato aggregato `health`, e può
ripetersi tra un polling e l'altro finché non viene completato un probe più
recente). L'ammissione della preservazione e `doctor` (`infra.health-probe`)
impongono probe nativi recenti: la stringa aggregata `healthy` di Docker non è
più sufficiente se l'ultimo probe completato per la coppia corrente
`(containerId, startedAt)` è mancante, obsoleto (più vecchio di 60 secondi per
impostazione predefinita o di `interval + timeout`) o fallito
(`exitCode !== 0` o `failingStreak > 0`); il preflight di preservazione segnala
`probe-pending` quando un probe obsoleto o fallito riguarda una generazione di
container invariata e altrimenti sana (consentendo all'accettazione post-avvio
di attendere entro la propria scadenza di osservazione) e blocca con
`probe-unverified` quando non è possibile stabilire l'evidenza del probe.
I fallimenti in uscita, le terminazioni OOM e le relative motivazioni restano
disponibili in `error`. La stessa lettura alimenta la CLI, la Console
(**Not ready**) e la topologia.

Dopo un riavvio locale del demone Docker, i container mantenuti con policy
`always`/`unless-stopped` terminati con codice di uscita `255` vengono
ripristinati automaticamente quando un container fratello si è riavviato entro
due minuti, e un gateway di checkout ricaricato verifica i propri alberi montati
e i byte Lua rispetto ai worker sostitutivi (usa
`omnitron stack revalidate --checkout-restart` o `xec update revalidate` per
gestire i backend più datati).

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

Dopo aver riletto la configurazione di un progetto, l'avvio del relativo stack
arrestato o in errore risolve nuovamente la dichiarazione infrastrutturale corrente.
Il manager locale e il nodo ricevente applicano questo piano attraverso lo stesso
percorso di provisioning. Un observer esistente viene riutilizzato; la sua prima
dichiarazione non è una cache permanente. L'avvio di uno stack già in esecuzione
rimane idempotente e non distribuisce modifiche di configurazione.

Una modifica all'immagine, all'ambiente, ai mount, al comando o al controllo di
integrità nativo segue la normale riconciliazione delle specifiche. Vengono
ricreati solo i container interessati; i servizi invariati mantengono le proprie
identità native. I volumi con nome rimangono al loro posto. La modifica della
configurazione di un database o di un bucket invalida il precedente risultato di
readiness anche se la specifica del container non è cambiata, e la configurazione
richiesta deve avere nuovamente successo. La sostituzione di un container può
interrompere il servizio interessato: pianifica tale interruzione e verifica la
compatibilità dei dati e dello schema prima di applicare una dichiarazione modificata.

Il candidato completo viene risolto prima di sostituire la definizione precedente.
I controlli di integrità precedenti, la riconciliazione nativa e la pulizia degli
endpoint vengono completati prima. Operazioni concorrenti di provisioning, arresto,
aggiornamento della proprietà o passaggio di consegne del backend non possono
confermare silenziosamente un'operazione in conflitto per lo stesso stack. Un
tentativo fallito conserva l'observer e lo stato desiderato accettato per la
diagnosi e i tentativi successivi. Una risoluzione non valida lascia intatta la
definizione precedente.

La rimozione di una dichiarazione rilascia il relativo observer; **non** elimina
quel container né i suoi dati. La rimozione esplicita richiede comunque il normale
percorso di arresto revisionato per le risorse di proprietà dello stack. Anche
l'aggiornamento della proprietà di solo monitoraggio rimane separato: non può
modificare la specifica di un container mantenuto.

Esegui `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
da `apps/omnitron` dopo la compilazione per verificare la riconfigurazione nativa,
i tentativi idempotenti e l'arresto/avvio revisionato con un volume sentinella
conservato. La fixture utilizza due container isolati dall'immagine in cache
`alpine:3.24`, non pubblica porte e rimuove solo i propri container e il volume
temporaneo al termine della verifica.

### Un container arrestato riparte automaticamente {#a-container-you-stopped-comes-back}

Questo è il comportamento in cui gli operatori si imbattono per primo ed è facile
scambiarlo per qualcos'altro. **Un servizio dichiarato che non è in esecuzione
viene riavviato entro un tick** — fino a 30 secondi dopo averlo arrestato,
l'effetto di `docker stop` sembra annullato. Il daemon registra nei log
`Service not running — auto-restarting`.

È utile saperlo prima di provare a riprodurre un disservizio sull'infrastruttura:
`docker stop sample-dev-redis` dura solo fino al tick di riconciliazione successivo,
anziché mantenere il servizio fermo. Il contatore `RestartCount` del container
rimane `0` — non è stato Docker — mentre `StartedAt` avanza, ed è così che puoi
distinguerlo da una restart policy di Docker. Per mantenere fermo un servizio,
arrestalo tramite `omnitron infra down` (che rappresenta un intento dichiarato,
non una deriva che il riconciliatore corregge), oppure avvia un container
temporaneo non gestito dal daemon.

### Quando smette di riprovare {#when-it-stops-trying}

Un riavvio fallito entra in backoff esponenziale: 30 secondi, raddoppiando fino a
un tetto massimo di 15 minuti. Il ripristino di un container in esecuzione in stato
**unhealthy** utilizza lo stesso ritardo e conteggia ogni tentativo di ricreazione,
inclusa una creazione riuscita il cui nuovo container non è ancora diventato healthy.
Lo stato `starting`, uno stato di integrità sconosciuto e una chiamata di creazione
riuscita non costituiscono un ripristino avvenuto. Un container in esecuzione
osservato come `healthy` (o che non dichiara alcuna sonda nativa), senza
configurazioni richieste fallite, azzera il ritardo. Il backoff rimane visibile
nel log diagnostico del daemon.

Il ripristino dello stato unhealthy richiede tutte le seguenti condizioni:

- Diverse sonde Docker completate con esito negativo per lo stesso ID completo del
  container e lo stesso `StartedAt`; la rilettura di un risultato in cache non
  conta come un altro fallimento.
- Almeno 60 secondi dalla prima osservazione valida di quell'istanza unhealthy,
  con un nuovo fallimento alla scadenza o successivamente.
- Un'ultima sonda non più vecchia di 60 secondi, non datata nel futuro né precedente
  all'avvio corrente del container. Evidenze native mancanti o non valide lasciano
  il container al suo posto e registrano nei log il motivo per cui il ripristino
  è in attesa.
- Un ritardo di retry scaduto e un'ispezione nativa aggiornata immediatamente prima
  della rimozione. Un container ripristinato, riavviato o sostituito annulla tale
  decisione.

Lo stato `restarting` proprio di Docker è lasciato alla sua restart policy nativa.
Il ripristino automatico dell'integrità e il provisioning ordinario utilizzano lo
stesso lock di mutazione per container ed entrambi completano le operazioni in
corso prima che la proprietà del monitoraggio venga trasferita. Può essere rimosso
solo l'ID nativo esatto con etichette di allocazione Omnitron corrispondenti.
L'output del comando della sonda è escluso da `healthCheck`; i metadati contengono
solo l'ora di completamento e il codice di uscita, in modo che l'output del
comando non possa trapelare attraverso questo campo diagnostico.

Il passaggio di consegne del backend conserva le evidenze di errore native e i
ritardi di retry. L'importazione di uno snapshot precedente avvia una nuova
finestra di conferma: i conteggi storici dei poll non possono dimostrare fallimenti
distinti. Un rollback a un backend precedente ripristina la policy di ripristino
di quella versione; non mantiene le garanzie di sicurezza più recenti.

Per verificare i timestamp reali delle sonde Docker e il periodo di tolleranza
trascorso, esegui `node test/runtime/native-health-recovery.mjs dist` da
`apps/omnitron` dopo la compilazione. Utilizza un'immagine `alpine:3.24` in cache
in un singolo container usa e getta con 0,25 CPU, 32 MiB di memoria, senza rete,
porte né volumi. Osserva il fallimento effettivo e il ripristino per almeno 60
secondi, poi rimuove solo il proprio container.

## Pulizia degli endpoint fantasma {#phantom-endpoint-janitor}

Le app che vanno in crash o vengono rimosse lasciano iniezioni di variabili
d'ambiente obsolete nello state store. Il processo di pulizia degli endpoint
fantasma si occupa di eliminarle:

- Gli endpoint referenziati solo da app rimosse → contrassegnati come fantasma.
- Gli endpoint fantasma più vecchi della finestra di conservazione vengono
  eliminati dallo state store.
- I container Docker sottostanti non vengono rimossi a meno che non sia
  esplicitamente richiesto (l'operatore potrebbe voler conservare i dati).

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

La stringa prima di `:` è il nome logico utilizzato nei template;
`{ secret: 'X' }` fa riferimento a una chiave nel secret store cifrato del
daemon (`omnitron secret set X ...`). I segreti vengono risolti **al momento
dell'iniezione** — non vengono mai scritti su disco.

## Controlli di integrità per servizio {#health-checks-per-service}

Un controllo di integrità è una singola coppia discriminata `{ type, target }`,
non un insieme di blocchi di sonda annidati:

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
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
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

Quattro tipi di sonda — `http`, `tcp`, `command` e `jsonrpc` (per daemon
JSON-RPC 2.0 e nodi RPC). Il gate infrastrutturale li utilizza per decidere
quando sbloccare il gate di avvio per le app dipendenti.

### Sonde JSON-RPC limitate e account privati per le sonde {#bounded-jsonrpc-probes}

I controlli di integrità JSON-RPC mantengono il comando `CMD-SHELL` esistente e
il relativo `containerSpecHash` a meno che non si attivi `boundedProbe: true` (un
`docker.healthCheck` esplicito ha sempre la precedenza). Attivare o disattivare
`boundedProbe` modifica il controllo di integrità Docker immutabile e richiede la
sostituzione revisionata del container in entrambe le direzioni
(`--infrastructure preserve` rifiuta le mancate corrispondenze delle specifiche):

- **Timeout preventivati e flag `curl` sicuri:** Richiede un `timeout >= 2ms`
  esterno di Docker (predefinito `'10s'`). Omnitron assegna al tempo totale di
  trasferimento l'80% del timeout Docker e al timeout di connessione la metà di
  tale valore fino a un massimo di `2s` (minimo `1ms`; ad esempio, `10s` → `2s`
  per la connessione, `8s` per `--max-time`) ed esegue
  `curl -q -sf --globoff --noproxy '*'` (disabilitando `.curlrc`, i proxy e il
  globbing degli URL). Senza `requireResult`, sostituisce la shell esterna con
  `exec curl ... --output /dev/null`.
- **Validazione rigorosa JSON-RPC 2.0 (`requireResult: true`):** Richiede
  `boundedProbe: true`, `curl` 8.4+ e `jq` all'interno del container. Limita la
  dimensione della risposta con `--max-filesize 65536` (64 KiB) e verifica
  l'uscita `0` di curl, HTTP `200` e un singolo oggetto JSON-RPC 2.0
  (`jsonrpc == "2.0"`, `id == "health"`, nessun campo `error`, `has("result")`,
  `.result != null` — `false` e `0` sono validi — e numeri finiti). L'assenza
  di `jq` fa fallire la sonda; il corpo della risposta e gli errori di parsing
  vengono scartati in modo che l'output della sonda non possa trapelare.
- **Profilo di streaming rigoroso (`resultProfile: 'strict-v1'`):** Rafforzamento
  opzionale che richiede `boundedProbe: true`, `requireResult: true`, un
  `timeout >= 1s` esterno di Docker, `/bin/sh` POSIX, `curl` 8.4+, `jq` 1.7+
  (`--stream`), `timeout` di GNU coreutils (segnalazione al gruppo di processi
  senza `--foreground`) e un processo init nel container che raccolga i processi
  discendenti terminati. `curl` riceve il 70% del timeout Docker
  (`--max-filesize 65536`), un watchdog indipendente `LC_ALL=C timeout
  --signal=KILL` all'80% termina l'intero gruppo di processi (incluso un parser
  `jq` bloccato), e `jq -ne --stream` rifiuta campi duplicati di primo livello
  nell'envelope (incluse grafie con escape e valori oggetto disgiunti),
  profondità di annidamento `> 64` e numeri non finiti/NaN prima che `jq` possa
  collassarli. Omettendo `resultProfile` i comandi generati esistenti vengono
  preservati byte per byte.
- **Credenziali di sonda fornite dal vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Effettua il provisioning o la rotazione delle credenziali con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  che scrive `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in una
  directory `0700`). Monta la **directory padre** in sola lettura
  (`readonly: true`, mai un bind diretto sul file, che blocca il vecchio inode
  durante le rotazioni atomiche) in `docker.volumes`, quindi imposta
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` e ometti `auth`
  inline. I daemon autenticati tramite cookie richiedono un `command`
  personalizzato o `docker.healthCheck`.

## Integrazione con l'API gateway {#api-gateway-integration}

Quando `gateway` è configurato (preset o personalizzato), Omnitron materializza
una configurazione OpenResty a partire dalla tua `configDir` più le mappe
upstream generate automaticamente (renderizzate da `gateway-render.ts` e
`presets/gateway-openresty.ts`).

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

Ciò significa che il processo della tua app può cambiare porta senza che la
configurazione nginx scritta dall'operatore debba cambiare — la mappa upstream
generata punta sempre alla posizione corrente. Imposta
`GATEWAY_UPSTREAM_TRANSPORT=unix` quando instradi verso Unix domain socket locali;
Omnitron apre regole condizionali del firewall TCP dell'host solo quando gli
upstream TCP lo richiedono.

## Ingress pubblico gestito dall'host {#host-owned-public-ingress}

Per gli host Linux di produzione multi-tenant, `OmnitronInfra` gestisce un unico
container OpenResty pubblico indipendentemente dagli stack applicativi e dai riavvii
del daemon. Questo container porta etichette `omnitron.host-ingress.*` dedicate e
omette deliberatamente le etichette `omnitron.managed`, di progetto e di stack, in modo
che lo smantellamento degli stack e il normale `infra down` non lo selezionino mai.
Lo stato e gli snapshot privati e immutabili dei certificati risiedono in
`~/.omnitron/host-ingress` (eseguirne il backup con permessi restrittivi); la
pubblicazione utilizza `--pull never` su un'immagine bloccata tramite digest
`@sha256:...`, un lock `flock` di Linux e limiti di container circoscritti (`1` worker,
`1` CPU, `256 MiB` di RAM, `64` PID, `64 MiB` di tmpfs).

Configura l'host una sola volta (le impostazioni sono immutabili dopo la
configurazione; il listener di controllo si mette in ascolto solo su `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` specifica `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
oppure `{ "mode": "direct", "trustedCidrs": [] }`). Gli host HTTP sconosciuti e le
estensioni TLS SNI sconosciute vengono rifiutati.

Le applicazioni pubblicano le rotte tramite generazioni compare-and-swap identificate
dalla tupla proprietaria completa `(project, stack, app)` (`expectedGeneration: null`
solo alla prima pubblicazione; gli upstream sono limitati ai valori letterali
`127.0.0.1` o `::1`; `maxBodyBytes` ha come valore predefinito `16 MiB` con limiti di
`1–128 MiB`):

| Comando | Effetto |
| ------- | ------ |
| `omnitron --json infra ingress status` | Stato di sola lettura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verifica di ammissione di sola lettura (proprietà, porte riservate, schema, corrispondenza SAN/chiave del certificato; segnala `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging immutabile + reale esecuzione di `nginx -t` senza modificare `current` (`nativeConfigValidated: true`, restituisce `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Pubblicazione atomica tramite collegamento simbolico + conferma della generazione su loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale) |
| `omnitron --json infra ingress remove <manifest>` | Rimuove un singolo proprietario `(project, stack, app)` mantenendo intatti gli altri tenant |
| `omnitron --json infra ingress restore <manifest>` | Esegue il rollback di un proprietario a `fromGeneration`, protetto da `expectedGeneration` + `expectedOwnerRevision`, senza influire sugli altri tenant |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Esegue il rollback del passaggio iniziale di sequenza 1 dall'origin legacy prima che si aggiunga un secondo tenant |
| `omnitron --json infra ingress recover` | Completa o annulla un journal di pubblicazione o takeover interrotto dopo un arresto anomalo |

Per mettere un singolo tenant in manutenzione durante un deployment senza disturbare
gli altri tenant, mantieni i relativi domini, TLS e `reservedPorts` e sostituisci le
relative location con `[{ "path": "/", "deny": 503 }]` (restituisce `503`,
`Retry-After: 60`, `Cache-Control: no-store`). Per la migrazione iniziale da un origin
in host-network gestito dall'app, fornisci un descrittore `takeover` (`containerId`,
`containerName`, `expectedLabels` e probe `certificateSha256` sul certificato leaf DER
bloccato) al primo `validate`/`apply`; `stack start --infrastructure preserve --dry-run`
traccia il predecessore verificato sotto `retainedIngress`. Un `stack stop` completo può
ora terminare la rimozione del progetto originale dopo il ritiro delle sue rotte,
verificando la generazione di servizio successiva, il proxy host attivo e l'identità
del predecessore ritirato, bloccando al contempo la ricreazione automatica durante
un arresto incompleto. Consulta [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md).

## Radici di storage e prenotazioni batch {#storage-roots-and-batch-reservations}

I job a lunga esecuzione che espandono volumi locali o lo storage a oggetti MinIO
possono coordinare la capacità tramite prenotazioni SQLite gestite dal controller
anziché competere per lo spazio libero su disco. Salva le identità del filesystem
locali all'istanza (`device` + `inode`) per le immagini VM, il backing storage e
le directory scratch con
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(i valori iniziali possono essere preimpostati tramite `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`, salvati in modo
persistente sotto `SavedDaemonConfig.storageRoots` e mai esposti nelle
impostazioni RPC del daemon). Su un daemon master gestito con radici di storage
virtuali configurate, queste stesse radici attivano anche la
[protezione della riserva delle metriche del controller](./observability.md#metric-persistence-and-confirmation).

Tre subpath pubblici espongono gli helper condivisi per l'ammissione, il budget
e il collegamento di worker attendibili:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, oltre ai tipi
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`, `StorageObligation`) — prenota la crescita di picco
  tra dispositivi condivisi, limiti per singolo mount e radici
  VM/backing/scratch (tenendo conto di una crescita `2x` su `minio-data`), invia
  ciascun batch rispetto a un'osservazione aggiornata (`OmnitronInfra.observeStorage`,
  `reserveStorage`, `submitStorage`, `settleStorage`) e mantiene i ticket
  pendenti tra i riavvii del controller. Passa `observedSettlement: true` su
  `StorageBatch` per richiedere l'uguaglianza esatta del ticket su
  `submitStorage`/`settleStorage` e un'osservazione aggiornata post-scrittura
  (`settleStorage({ ticket, outcome, snapshot })`) corrispondente all'owner e
  alla topologia correnti prima di rilasciare la capacità (se un controller legacy
  omette `observedSettlement: true` sul lease restituito, `runStorageBatch`
  annulla la prenotazione non inviata e restituisce `{ state: 'reconcile', batch }`
  invece di ripiegare su una scrittura non protetta). I batch versionati inviano
  `jobVersion` e `withdrawalDigest` esadecimali a 64 caratteri su `reserveStorage`
  (richiedendo `snapshot.readyDecline === true` quando `withdrawalDigest` è
  impostato) e verificano `outstandingVersionDigest`, `withdrawalDigest` e
  `outstandingTopology` tramite `storageStatus` sia dopo `reserveStorage` sia dopo
  `submitStorage`, prima del claim/esecuzione o del settlement; quando
  `withdrawalDigest` è impostato, i rifiuti per capacità (`paused_capacity`,
  inclusi `insufficient` / `expired`), l'assenza di `observedSettlement: true`
  sul lease restituito o la scadenza del ticket prima dell'invio mantengono la
  prenotazione e restituiscono `{ state: 'reconcile', batch }` finché
  `declineReady` non verifica il ritiro e fa avanzare la revisione.
  Prima della preparazione al riavvio del runtime, del blocco di rollback o
  dell'handoff del backend, `OmnitronDaemon` chiama
  `StorageAdmission.assertDrained()` e rifiuta l'handoff finché rimane un
  qualsiasi vincolo di storage non chiuso. Dopo una risposta persa, riconcilia
  tramite `OmnitronInfra.storageStatus` prima di chiudere o inviare nuovamente.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — calcola la riserva
  per filesystem (1/64 della capacità limitata tra 1 e 8 GiB) e il margine di
  scrittura MinIO (soglia minima dell'1% più 1 GiB per parti di dimensione
  sconosciuta oppure `2x` per parti di dimensione nota), ed espone
  `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) emesso da
  `omnitron --json backend install` quando i controlli della riserva rifiutano
  l'operazione prima di creare una copia. Nella Console **Containers → Check space** e
  `omnitron doctor --volumes-only` leggono questi stessi margini.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — avvia un
  **nuovo** `BootstrapProcess` installato dedicato a istanza singola all'interno
  del processo owner attendibile e collega un singolo `StorageExecutor` single-claim
  all'istanza Titan installata senza unirsi a un worker esistente né rilevare
  executor da export o configurazione del worker. Valida un oggetto di opzioni
  rigoroso a 9 chiavi (`bootstrapPath` come entry attivo originale, `processName`,
  `definitionName` opzionale quando un alias di rilascio differisce da
  `defineSystem().name`, costruttore `root` esatto, `InstalledRuntimeContext`
  verificato live con `entry.mode === 'bootstrap'`, `executor` single-claim,
  `approval` non nullish, `recoveryId` opzionale e un controllo di liveness/lease
  `current()` invocato a ogni confine di avvio). Rifiuta standby, `requestOnly`,
  `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, pool multi-istanza
  o un hook `afterCreate` mancante. Esegue
  `executor.prepareAttachment(app, root, approval, recoveryId)` prima di
  `afterCreate(app, ModuleClass)`, invoca sempre `cancel()` in `finally` e attende
  `attached` quando `{ staged: true }`, mantiene aperto l'executor solo in caso
  di conferma `attached === true` e garantisce una chiusura idempotente singola
  in caso di rifiuto, errore o `shutdown()`.

### Job di storage attendibili e journal locale limitato {#trusted-storage-jobs}

Per gli scheduler attendibili che devono sopravvivere ai crash dei worker senza
eseguire due volte le operazioni né rilasciare prematuramente la capacità
prenotata, abbina `openStorageJournal` a `bindStorageJob` (vedi
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md)):

- **Pinning della policy (`StorageJobPolicy`) e preflight di copertura (`doctor --storage-job`)**:
  fissa `project`, `stack`, `job`, `expectedOwner`, fino a `32` destinazioni
  `(service, role)` univoche (`role` in `'postgres-data' | 'postgres-wal' |
  'minio-data'`, `containerId` esadecimale a 64 caratteri, `startedAt`, `mount`
  assoluto, `maxBytes` positivo) e `maxScratchBytes` opzionale. Qualsiasi pin
  `'postgres-data'` richiede un pin `'postgres-wal'` corrispondente per lo stesso
  `service` (e viceversa). Esegui
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, di
  proprietà del chiamante, senza link né permessi di scrittura per gruppo/altri;
  mutualmente esclusivo con `--compare-volumes`) per verificare la copertura
  della policy rispetto a una chiamata `OmnitronInfra.observeStorage()` senza
  prenotare spazio né inviare scritture (`data.jobCoverage` con ordinali di
  destinazione in base 1, `'scratch'`, `writeVerified: false` e rilevamento
  `infra.storage-job` in caso di copertura incompleta).
- **Invarianti di runtime e filesystem (`openStorageJournal`)**: carica
  `node:sqlite` in modalità lazy e richiede **POSIX + `node:sqlite` con
  `enableDefensive` e `StatementSync.prototype.iterate`** (baseline testata:
  **Node.js 24.13.0**). Il percorso del journal deve essere un percorso canonico
  privo di symlink all'interno di una directory `0700` di proprietà di
  `process.getuid()`, con un file a singolo link `0600` (`umask 077`
  consigliato) e una `integrityKey` stabile a 32 byte salvata esternamente a
  SQLite (azzerata alla chiamata di `close()`). Passa `create: true` **una sola
  volta** durante il provisioning e omettilo agli avvii ordinari. Tutti i
  metadati e i record per singolo slot hanno padding a larghezza fissa e sono
  sigillati con HMAC-SHA256 in modo che gli aggiornamenti terminali non facciano
  mai crescere il database alla capacità massima e che su disco non compaiano in
  chiaro ID applicativi, owner, mount o hash.
- **Capacità limitata (`StorageJournalFullError`)**: `maxEntries` ha come
  valore predefinito `1024` ID nell'intero ciclo di vita (incluse le voci chiuse
  e sottoposte a rollback). `store.capacity()` restituisce `{ limit, used,
  remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — con
  `maxEntries = 1024`, `maxDatabaseBytes` è `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` è `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) e
  `quotaBytes` è `25.75 MiB`. L'esaurimento del budget di ID o della quota del
  filesystem genera `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Esecuzione, ritiro e ripristino con fencing**: chiama `store.approve(approval)`
  solo per un'operazione autorizzata mai vista prima, salva in modo persistente
  la `StorageJobKey` restituita ed esegui `jobs.run(key.id)`. `run(id)` utilizza
  `observedSettlement: true`, verifica l'owner corrente, la versione del job
  salvata, la prova di ritiro e la topologia dello storage prima dell'esecuzione,
  e restituisce `{ state: 'reconcile', batch }` per qualsiasi esito incerto. Dopo
  un riavvio, riapri il journal senza `create: true`, verifica
  `store.matchesApproval(reconstructed, savedKey)` e chiama
  `jobs.reconcile(savedKey.id)` — `reconcile` non prenota, non invia né esegue
  nuovo lavoro e non chiama mai `approve()`.
  - **`StorageApproval.evidence` e consultazione read-only di obblighi/claim**:
    allega `evidence: { proofSha256, review }` opzionale (entrambi SHA-256
    esadecimali minuscoli a 64 caratteri) per vincolare le approvazioni allo
    schema `'storage-job/2'` (`+192` byte di slot riservati, richiesti
    testualmente in `matchesApproval`; le approvazioni legacy restano
    `'storage-job/1'`). Usa `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`) per ispezionare una `StorageObligation`
    con evidenza ancora irrisolta (incluse le prenotazioni scadute ma pendenti)
    senza emettere, reclamare, inviare o chiudere, e `store.readClaim(key,
    approval)` per ottenere uno snapshot locale `{ deadlineMs, dispatched }` anche
    dopo che l'owner ha chiuso il ticket (la scadenza non cancella mai un claim
    e nessuno dei due valori dimostra il commit applicativo).
  - **`store.declineReady(options: StorageDeclineOptions)`**: fa transire
    atomicamente una voce `'ready'` non reclamata a `'withdrawn'`
    (`StorageJobEntry['state']`), invia
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`
    e restituisce `true` solo dopo aver confermato che il controller ha
    registrato `declined` a `revision + 1` senza ricevuta applicativa
    (`StorageJobJournal.withdrawalDigest?` fornisce il digest della prova). Una
    conferma mancante mantiene aperto l'obbligo.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: chiusura di
    emergenza a singolo tentativo per un job versionato, inviato, scaduto e
    dimostrato come committato dopo una perdita inattesa dell'owner sotto un
    grant di esecuzione `successor` strettamente più recente (epoca superiore e
    identico digest della policy radice). Richiede che `readFence(key)` restituisca
    un `StorageRecovery` (`outcome: 'committed'`, `successor`, `fenceDigest`
    esadecimale a 64 caratteri), due osservazioni aggiornate dopo la scadenza del
    ticket sotto `successor`, topologia dello storage invariata e registra nel
    ledger una soglia minima durevole `minimumEpoch`.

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

Durante la migrazione di uno stack da un'infrastruttura legacy gestita
dall'host (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings`
(`omnitron retained-bindings`) viene eseguito sul socket Unix locale come
protocollo esplicito del custode utilizzando la sigillatura bilaterale
Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Effetto |
| ------- | ------- |
| `omnitron retained-bindings identity` | Stampa l'identità della chiave pubblica del custode per la sigillatura bilaterale |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approva un ticket di binding legacy revisionato rispetto al suo digest di dichiarazione esatto |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sigilla o applica una capsula di binding approvata a un nuovo file di output |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoca un ticket di binding approvato in precedenza |

## Superficie CLI {#cli-surface}

| Comando | Effetto |
| ------- | ------- |
| `omnitron infra up` | Esegue il provisioning di tutta l'infrastruttura |
| `omnitron infra down` | Arresta e rimuove i container standalone di proprietà in base ai rispettivi ID Docker osservati. I relativi volumi vengono mantenuti. Il flag legacy `--volumes` restituisce un errore. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario dell'host locale oppure i container osservati e la configurazione dello stack selezionato |
| `omnitron infra logs [service] [-f] [-n N]` | Segue in coda i log del container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue una query SQL singola. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Esamina, esegue o ispeziona le migrazioni per uno stack registrato (incluse le migrazioni di release locali preparate con `--release --ledger`) oppure esegue script di migrazione standalone del workspace in ordine di dipendenza. Consulta [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container standalone di proprietà e riutilizza i volumi esistenti. |

Quando più stack eseguono lo stesso servizio su un singolo host, seleziona esplicitamente lo stack proprietario. La CLI confronta le etichette di progetto e stack e apre tramite ID il container ispezionato. Se il database dell'applicazione con ambito specificato è mancante, il comando termina con un errore. Per uno stack remoto, apri un terminale sul relativo nodo ed esegui il comando lì.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Riferimento completo: [CLI / Infrastruttura](./cli.md#infrastructure).

## Modalità di errore {#failure-modes}

| Sintomo | Causa | Soluzione |
| ------- | ----- | --------- |
| App bloccata su "waiting for infrastructure" | Servizio critico non integro o in timeout | `omnitron infra status` per verificare; aumenta `startupTimeout` |
| `omnitron infra up` segnala una collisione di porte | Due stack competono per la stessa porta | Usa `portOffsets` nelle impostazioni dello stack |
| Il reconciler continua a ricreare un container | Immagine modificata ma cache obsoleta | `docker pull` oppure `omnitron infra reset` |
| Variabili d'ambiente fantasma nell'app | Vecchia dichiarazione di servizio non ripulita | Il phantom janitor gestisce automaticamente la pulizia; riesegui dopo la finestra di conservazione |
| L'health check ha successo ma l'app non riesce a connettersi | Firewall di rete / mancata corrispondenza della rete Docker | Verifica che il container sia sulla rete corretta; controlla `omnitron infra logs <service>` |

## Anti-pattern {#anti-patterns}

- **Inserire `DATABASE_URL` in modo statico nel codice dell'app.** L'intero scopo del sottosistema è iniettarla. Leggi `process.env.DATABASE_URL`.
- **Omettere `critical: true` sui servizi essenziali.** Senza questa impostazione, l'app si avvia prima che il database sia pronto e va in crash immediato. Il valore predefinito è `true`; lascialo invariato.
- **Condividere un'istanza `redis` tra dev e staging senza offset dei DB.** I keyspace entrano in collisione. Usa `portOffsets` e `redisDbOffset`.
- **Usare il reset del container per svuotare un database.** Il reset conserva i volumi nominati. Usa la procedura di manutenzione verificata specifica del database per modificarne i contenuti.
- **Incorporare i segreti nei template delle variabili d'ambiente come valori letterali.** Usa il template `${secret:X}`; il daemon li decifra al momento dell'iniezione.
- **Aggirare il resolver scrivendo Docker Compose a mano.** Le divergenze rispetto a `omnitron.config.ts` causano cicli continui di riconciliazione (thrashing).

## Prontezza prima del provisioning {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` oppure **Stacks → Diagnose** prima di avviare un ambiente. Si tratta di un'osservazione, non di un'esecuzione dry-run degli hook dell'applicazione. Risolve il piano dell'infrastruttura locale utilizzando lo stesso resolver del provisioning, senza riservare porte né registrare un nuovo proprietario.

I requisiti di database e bucket inferiti automaticamente sopravvivono agli override espliciti di porte o credenziali. Dichiarazioni in conflitto per lo stesso container rifiutano il piano anziché scegliere silenziosamente la specifica della prima applicazione. Un preset di servizio non valido fa fallire la risoluzione anziché ripiegare su un diverso piano legacy. Consulta [Report di prontezza della Console](./console.md#stacks) per la copertura e [Codici di uscita della CLI](./cli.md#stack-management) per l'automazione.

## Vedi anche {#see-also}

- [Configurazione](./configuration.md) — dove risiede `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Riferimento ai servizi](./services-reference.md) — metodi di `OmnitronInfra`
- [Architettura](./architecture.md#infrastructure-subsystem) — dove si colloca questo componente
