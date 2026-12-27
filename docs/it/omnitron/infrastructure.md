---
sidebar_position: 8
id: "it/omnitron/infrastructure"
slug: "/it/docs/omnitron/infrastructure"
title: "Infrastruttura"
description: "Provisioning dichiarativo di Postgres / Redis / S3 / container personalizzati."
locale: "it"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# Infrastruttura {#infrastructure}

Omnitron tratta l'infrastruttura come **dipendenze dichiarative delle tue app**. Un'app dichiara ciò di cui ha bisogno (un database Postgres, un'istanza Redis, un daemon blockchain personalizzato, qualsiasi cosa). Lo stack proprietario esegue il provisioning dei servizi mancanti, risolve i parametri di connessione e li inietta all'avvio dell'app. Un'allocazione di nodo o uno stack gestito esternamente utilizza impostazioni di connessione esplicite senza eseguire il provisioning di un'altra copia di tali servizi.

Usa il [workspace della topologia](./topology.md) per ispezionare posizionamenti e binding. La riparazione cross-node, il posizionamento basato sulle risorse e il ripristino dei dati seguono il [design del control plane](./resilient-control-plane.md); il solo provisioning di un container non implementa tali garanzie.

Verificato rispetto a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servizio orchestratore
- `service-resolver.ts` — seleziona il provider corretto per stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — ciclo di vita per stack
- `server-registry.ts` — registro delle connessioni bare-metal
- `config-normalizer.ts` — validazione dello schema
- `host-ingress.service.ts` — ciclo di vita dell'ingress host condiviso
- `host-ingress-config.ts` — configurazione del gateway host
- `infrastructure-gate.ts` — barriera di readiness (blocca l'avvio dell'app finché le dipendenze non sono healthy)
- `phantom-endpoint-janitor.ts` — pulizia delle risoluzioni non più attive
- `presets/` — preset integrati (postgres, redis, minio, openresty, tor)
- `runtime/` — contratti runtime dei provider
- `types.ts` — tipi pubblici
:::

## Due livelli di dichiarazione {#two-layers-of-declaration}

| Livello | Cosa dichiari | Dove |
| ------- | ------------- | ---- |
| **Ecosistema** | Quali servizi esistono per l'intero progetto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Di cosa ha bisogno questa specifica app | `config/default.json` → `omnitron: { ... }` |

Il livello ecosistema indica "eseguiamo Postgres sulla porta 5432 con questi database"; il livello app indica "ho bisogno dell'accesso al database `main` con queste variabili d'ambiente". Il resolver collega i due livelli tra loro.

## Titolarità dell'infrastruttura {#infrastructure-ownership}

Il rilevamento delle dipendenze risponde alla domanda su ciò di cui un'applicazione ha bisogno. Non concede a ogni nodo il permesso di eseguire il provisioning di quella dipendenza o di eseguirne le migrazioni. La proprietà `infrastructureOwnership` di uno stack dichiara tale responsabilità:

| Modalità | Responsabilità |
| --- | --- |
| `stack` (predefinita) | Lo stack unisce i requisiti rilevati con le dichiarazioni dell'infrastruttura, esegue il provisioning dei servizi ed è titolare delle relative migrazioni |
| `controller` | Un'allocazione locale generata su nodo avvia le applicazioni utilizzando impostazioni di connessione fornite dal controller; il suo campo `managedOrigin` identifica il progetto/stack di origine |
| `external` | Lo stack avvia le applicazioni verso servizi esistenti configurati esplicitamente; un operatore esterno è responsabile del provisioning e delle migrazioni |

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

Il controller rimane responsabile dell'infrastruttura dello stack di origine. Il riavvio della sua allocazione di nodo non deve reinterpretare i requisiti applicativi come nuovi container `sample/deployed`, sostituire gli endpoint predefiniti del database/Redis o rieseguire le migrazioni. L'allocazione generata conserva la configurazione risolta dell'applicazione e il suo binding di origine esplicito. Ciò regola le fasi di provisioning e migrazione di Omnitron; gli hook di avvio gestiti dall'applicazione seguono comunque la configurazione propria dell'applicazione e devono rispettare la stessa policy di ownership.

Le modalità non proprietarie si applicano solo alle allocazioni applicative locali, non allo stack remoto/cluster del controller. Rifiutano le dichiarazioni di infrastruttura a livello di stack e `serviceOverrides`, e ignorano i valori predefiniti dell'ecosistema appartenenti ad altri stack; fornisci esplicitamente le connessioni dell'applicazione. Uno stack proprietario può comunque utilizzare override esterni per singolo servizio quando solo alcune dipendenze sono esterne. La diagnostica dell'ownership distingue questi casi da un daemon Docker non disponibile. La readiness esterna rimane **unknown** finché raggiungibilità dell'endpoint, credenziali e schema non vengono verificati tramite controlli appropriati; saltare il provisioning non è una prova che un database sia pronto.

Un aggiornamento dell'ownership può rilasciare monitor in-process obsoleti quando uno stack diventa non proprietario. Non arresta né rimuove container, non altera volumi e non esegue migrazioni. Un'allocazione legacy con `managedOrigin` ma senza una modalità di ownership esplicita fallisce in modo sicuro (fail-closed) finché non viene migrata. Una configurazione generata più vecchia priva di binding non può essere identificata dal nome; richiede un binding di origine verificato e un runtime compatibile. Il nuovo generatore non corregge retroattivamente i nodi già in esecuzione.

Un arresto per manutenzione con `--keep-infrastructure` conserva inoltre una policy di preservazione durevole. L'avvio con preservazione verificato ricontrolla le risorse native esistenti senza eseguire provisioning né rieseguire setup e migrazioni. I normali avvii e l'autostart non possono aggirare tale policy. Segui la [revisione dell'avvio con preservazione](./cli.md#restart-with-preserved-infrastructure) quando riprendi la release mantenuta; scegli una riconciliazione revisionata separatamente solo quando tali modifiche sono intenzionali.

## La readiness include la configurazione richiesta dei servizi {#readiness-includes-required-service-setup}

Un container in esecuzione, una sonda di health nativa riuscita e una configurazione del servizio completata sono fatti distinti. Omnitron li traccia tutti e tre. Un preset con `postProvision` deve terminare con successo prima che l'infrastruttura diventi ready. La creazione dei database PostgreSQL con le relative estensioni richieste e la creazione dei bucket MinIO con accesso anonimo disabilitato sono passaggi di configurazione obbligatori. Un successo parziale non consente allo stack di segnalare lo stato ready; la diagnostica identifica la dichiarazione fallita.

Usa `omnitron infra status --stack <project>/<stack>` o `omnitron stack status <project> <stack>` per visualizzare lo stato di configurazione e il relativo motivo. La Console mostra le stesse informazioni in Containers e nell'infrastruttura dello stack. La colonna health di Docker rimane il risultato della sonda nativa; può indicare `healthy` accanto a una configurazione fallita. `pending` significa che la configurazione non è stata completata, `ready` conferma il completamento per la generazione di container osservata e `failed` ne include il motivo. Un'osservazione di configurazione assente è **non verificata**; un daemon precedente o un elenco solo nativo non può dimostrare che la configurazione sia riuscita. Quando il daemon locale non è disponibile, `infra status` senza scope etichetta i dati come solo nativi.

Senza `--stack`, l'inventario copre questa macchina. Con `--stack example/dev`, il controller risolve il progetto e lo stack pubblici, quindi seleziona i container locali tramite le loro etichette di ownership registrate. Per uno stack remoto o su cluster la risposta proviene dai suoi nodi. Un nodo che segnala zero servizi viene identificato separatamente rispetto a uno che non ha segnalato il proprio inventario. Una copertura per nodo incompleta restituisce un codice di uscita diverso da zero e conserva le righe dei nodi che hanno risposto. Se il controller non riesce a risolvere lo stack richiesto, il comando segnala il fallimento.

Una configurazione fallita viene ritentata con backoff limitato finché l'health nativa lo consente. Ciò non riavvia un container altrimenti healthy. Una nuova identità del container, l'ora di riavvio o dichiarazioni di configurazione modificate invalidano la conferma precedente. Il passaggio di consegne del backend preserva le osservazioni; il polling nativo non può cancellare una configurazione fallita. Un backend precedente non applica questa nuova diagnostica di configurazione dopo un rollback.

Gli hook dei preset personalizzati devono essere idempotenti e lanciare un'eccezione al fallimento di qualsiasi passaggio obbligatorio. Le estensioni PostgreSQL devono essere presenti nell'immagine selezionata. I tentativi di configurazione di MinIO ripristinano `anonymous=none` anche per un bucket creato da una configurazione precedente. Gli errori di configurazione utilizzano la diagnostica Titan e oscurano le credenziali note del servizio prima di troncare il testo. Un risultato di readiness dell'infrastruttura non attesta le migrazioni dello schema applicativo, i servizi esterni o l'health end-to-end dell'applicazione; questi dispongono di controlli separati.

Il controllo di regressione nativo `node test/runtime/preset-readiness.mjs dist` (da `apps/omnitron` dopo la build) richiede immagini preset PostgreSQL e MinIO nella cache. Crea solo container privati senza rete né porte pubblicate, con CPU/memoria limitate e dati in memoria, e rimuove esattamente quei container al termine.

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

Per ogni voce sono supportate due forme:

- **Abbreviazione preset** — `{ preset: 'postgres', config?: {...} }`. Il registro dei preset la espande in un `IServiceRequirement` completo.
- **Requisito completo** — oggetto `IServiceRequirement` diretto per servizi personalizzati.

### Preset integrati {#built-in-presets}

| Preset | Tipo | Porte predefinite | Note |
| ------ | ---- | ----------------- | ---- |
| `postgres` | database | `5432` | Estensioni, database e versione configurabili |
| `redis` | cache | `6379` | Policy maxmemory configurabile |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, quota, pubblico/privato |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua ricaricabile a caldo |
| `tor` | daemon | configurabile | Supporto hidden service |

I preset sono versionati: l'aggiornamento della versione di omnitron può modificare i valori predefiniti dei preset, ma ogni progetto fissa la propria configurazione di ecosistema.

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

Continua a funzionare per retrocompatibilità, ma la mappa unificata `services: { ... }` è la forma canonica per il futuro.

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

Il resolver unisce questa configurazione con la dichiarazione a livello di ecosistema e produce l'iniezione delle variabili d'ambiente per singola app.

### Abbreviazioni booleane {#shorthand-booleans}

| Dichiarazione | Effetto |
| ------------- | ------- |
| `"database": true` | Crea automaticamente un database per questa app nel Postgres condiviso; inietta `DATABASE_URL` |
| `"database": { "dedicated": true }` | Esegue il provisioning di un container Postgres dedicato |
| `"database": { "dialect": "mysql" }` | Suggerimento di dialetto (l'architettura dei preset supporta alternative; oggi è integrato solo `postgres`) |
| `"redis": true` | Assegna automaticamente un indice DB Redis; inietta `REDIS_URL` |
| `"redis": { "dedicated": true }` | Container Redis dedicato |
| `"s3": true` | Bucket predefinito sul MinIO condiviso |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nome specifico e quota |

### Infrastruttura personalizzata {#custom-infrastructure}

Per le app che necessitano di infrastruttura oltre i preset, dichiara un `IServiceRequirement` completo sotto `infrastructure: { <name>: {...} }`.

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

### Template delle variabili d'ambiente {#env-variable-templating}

I valori `env` supportano tre segnaposto di template:

| Template | Viene risolto in |
| -------- | ---------------- |
| `${host}` | Hostname / IP risolto dal provisioner |
| `${port:<name>}` | Porta risolta per la porta con il nome indicato |
| `${secret:<name>}` | Valore decifrato del secret a runtime |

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

All'avvio, l'app riceve i valori letterali `SEARCH_URL=http://localhost:9200` e `SEARCH_API_KEY=<decrypted value>`.

### Modalità di rete {#network-modes}

`networkMode` consente a una singola dichiarazione di eseguire il provisioning in modo diverso per ciascun ambiente:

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

Imposta `networkMode` a livello di stack o tramite variabile d'ambiente; il resolver sceglie la variante corrispondente.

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

L'**infrastructure gate** (`infrastructure-gate.ts`) blocca l'avvio dell'app finché ogni servizio con `critical: true` non risulta healthy. I servizi non critici sono best-effort.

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

Struttura di `IServiceOverride`:

- `external: { host, ports }` — disabilita il provisioning e punta a un server esistente.
- `docker: { ... }` — sovrascrive la configurazione Docker.
- `bareMetal: { ... }` — sovrascrive la configurazione bare-metal.
- `disabled: true` — salta completamente questo servizio per questo stack.

Gli override possono anche avere scope per app utilizzando chiavi `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker è l'opzione predefinita per gli stack `dev` / `test`. Il provider:

1. Esegue il pull dell'immagine (se non è presente localmente).
2. Crea la rete dei container se mancante.
3. Avvia il container con le porte / i volumi / le variabili d'ambiente dichiarati.
4. Esegue il polling dell'healthcheck di Docker fino a quando il container risulta healthy (o fino al raggiungimento di `startupTimeout`).
5. Segnala `ContainerState` al resolver.

Il ciclo di vita dei container è sottoposto a riconciliazione: il provider verifica
periodicamente che i servizi dichiarati corrispondano ai container in esecuzione. I
container che presentano uno scostamento vengono riavviati; quelli orfani vengono rimossi.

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
e le variabili d'ambiente del container sono in `environment` (non `env`). Non esiste
alcun campo `privileged` / `capabilities`.

### Limiti delle risorse dei container {#container-resource-limits}

`docker.resources` si applica ai container di servizio e alle applicazioni Docker attraverso
lo stesso allocatore:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Le dimensioni della memoria utilizzano le unità binarie di Docker. Un limite o una prenotazione di RAM
positiva deve essere almeno di 6 MiB; una prenotazione non può superare un limite rigido diverso da zero. La
prenotazione è un obiettivo flessibile, non un tetto massimo rigido. Un valore pari a zero per memoria o CPU rimuove quel
limite; non configura lo swap. I valori della CPU devono essere finiti, non negativi ed
esattamente rappresentabili in nano CPU. Una dimensione della memoria condivisa pari a zero seleziona il valore
predefinito di Docker. Quando presente, il campo di livello superiore `docker.shmSize` sovrascrive
`docker.resources.shmSize`.

La validazione viene eseguita prima di creare reti, volumi o container. Dopo la creazione,
Omnitron verifica l'effettiva `HostConfig` di Docker, incluse le sovrascritture della quota CPU;
un'etichetta della specifica desiderata da sola non garantisce che i limiti siano effettivamente applicati. La stessa
osservazione partecipa alla riconciliazione dell'infrastruttura e all'adozione durante il passaggio di consegne (handoff).

**Deployment esistenti:** le versioni precedenti potevano conservare le dichiarazioni delle risorse
senza passarle a Docker. La riconciliazione ora segnala tali container come
da ricreare, inclusi i servizi stateful. Ispeziona il piano, i volumi con nome,
i pin delle immagini e i limiti effettivi prima di una finestra di manutenzione. Un handoff del backend
deve rifiutare l'infrastruttura non corrispondente anziché accettarla silenziosamente;
quando è richiesta la ricreazione, ci si aspettano nuovi ID per i container sostitutivi. I
volumi con nome esistenti vengono riutilizzati, ma la sostituzione del container interrompe il servizio.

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

Per gli stack `prod` (o ovunque non si desideri utilizzare Docker), dichiara
i suggerimenti di provisioning bare-metal. Questi indicano a Omnitron come
installare / individuare / validare il servizio sull'host di destinazione:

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

Per un host esterno non gestito direttamente, preferisci un
`serviceOverride` dello stack con `external: { host, ports }` (vedi sotto): ciò
disabilita il provisioning e collega semplicemente la connessione.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

Qui non è presente alcun livello di service discovery (nessun provider `consul` / `k8s`):
la configurazione bare-metal descrive l'installazione e il layout su disco.
Gli endpoint esterni attivi vengono collegati tramite `serviceOverrides.external`.

### Tracciamento dei pacchetti dell'host {#tracking-host-packages}

Dichiara le dipendenze dell'host nella variante bare-metal che le utilizza. Ad esempio, un servizio che utilizza un proxy Tor di sistema può tracciare la release stabile per la distribuzione dell'host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Il repository HTTPS opzionale seleziona il proprio canale binario `<VERSION_CODENAME>/main`. Configuralo sul nodo con una chiave `Signed-By` con ambito ristretto. Senza un repository, la policy APT dell'host seleziona il candidato. Una dipendenza systemd come `Requires=tor@default.service` ordina i servizi e non impone alcun vincolo sulla versione del pacchetto.

`omnitron infra inspect <project>/<stack>` legge gli indici locali e segnala le versioni installate e candidate, i blocchi sui pacchetti (package hold) e le mancate corrispondenze delle sorgenti. Gli amministratori possono consultare le stesse evidenze in Console sotto **Stacks → Diagnose → Inspect hosts**. Il provisioning dello stack aggiorna gli indici prima di risolvere le versioni. L'anteprima elenca eventuali nuove dipendenze transitive. Il provisioning ricontrolla la selezione e rifiuta rimozioni, downgrade, modifiche ad altri pacchetti installati o un insieme di dipendenze modificato. Gli script dei manutentori dei pacchetti possono riavviare i servizi, quindi esamina un aggiornamento live in una finestra di manutenzione. I controlli sui pacchetti vengono eseguiti durante l'ispezione e il provisioning. Configura una manutenzione programmata delle patch sull'host quando hai bisogno di aggiornamenti tra un deployment e l'altro.

Il preset Docker `tor` ha un ciclo di vita dei pacchetti separato. Il suo entrypoint Alpine 3.24 risolve Tor dal ramo stabile all'avvio, anche quando il container dispone già di un pacchetto installato. I processi in esecuzione mantengono i loro binari attuali fino al riavvio. Ispeziona il proxy di sistema e il gateway onion in modo indipendente.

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

Lo stato di integrità (`health`) è una sonda Docker attuale solo finché il container è `running`. Un container arrestato,
in pausa o in riavvio segnala il proprio stato del ciclo di vita e `health: none`;
la sonda salvata da Docker dalla sua esecuzione precedente non viene riutilizzata come verdetto attuale.
I fallimenti di uscita, gli OOM kill e le relative motivazioni restano disponibili in `error`. La stessa
rilevazione alimenta la CLI, Console e la topologia.

## Ciclo di riconciliazione {#reconcile-loop}

Un riconciliatore periodico viene eseguito all'interno del demone:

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

Dopo aver riletto la configurazione di un progetto, l'avvio del relativo stack arrestato o fallito
risolve nuovamente la dichiarazione di infrastruttura corrente. Il gestore locale e il
nodo ricevente applicano questo piano attraverso lo stesso percorso di provisioning. Un osservatore
esistente viene riutilizzato; la sua prima dichiarazione non costituisce una cache permanente. L'avvio di uno
stack già in esecuzione rimane idempotente e non effettua il deploy delle modifiche di configurazione.

Una modifica di immagine, ambiente, mount, comando o controllo di integrità nativo attraversa la
normale riconciliazione delle specifiche. Vengono ricreati solo i container interessati;
i servizi invariati mantengono le proprie identità native. I volumi con nome restano al loro posto.
La modifica della configurazione del database o del bucket invalida il precedente risultato di readiness anche
se la specifica del container è invariata, e la configurazione richiesta deve avere nuovamente successo.
La sostituzione del container può interrompere il servizio interessato: pianifica tale interruzione
e verifica la compatibilità di dati/schema prima di applicare una dichiarazione modificata.

Il candidato completo viene risolto prima di sostituire la definizione precedente.
Le scansioni di integrità precedenti, la riconciliazione nativa e la pulizia degli endpoint si completano per prime.
Operazioni concorrenti di provisioning, arresto, aggiornamento dell'ownership o handoff del backend non possono
confermare silenziosamente un'operazione in conflitto per lo stesso stack. Un nuovo tentativo fallito conserva
l'osservatore e lo stato desiderato accettato per diagnosi e successivi tentativi. Una risoluzione non valida
lascia intatta la definizione precedente.

La rimozione di una dichiarazione rilascia il relativo osservatore; **non** elimina quel
container né i suoi dati. La rimozione esplicita richiede comunque il normale percorso di arresto
sottoposto a revisione per le risorse di proprietà dello stack. Anche l'aggiornamento dell'ownership di solo monitoraggio
rimane separato: non può modificare la specifica di un container mantenuto.

Esegui `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
da `apps/omnitron` dopo la compilazione per verificare la riconfigurazione nativa, il nuovo tentativo idempotente
e l'arresto/avvio sottoposto a revisione con un marker di volume mantenuto. La fixture utilizza
due container isolati dall'immagine `alpine:3.24` in cache, non pubblica alcuna porta e rimuove
solo i propri container e il volume temporaneo dopo la verifica.

### Un container arrestato torna in esecuzione {#a-container-you-stopped-comes-back}

Questo è il comportamento in cui gli operatori si imbattono per primo ed è facile scambiarlo per
qualcos'altro. **Un servizio dichiarato che non è in esecuzione viene avviato nuovamente
entro un tick**: fino a 30 secondi dopo averlo arrestato, `docker stop`
sembra annullato. Il demone registra `Service not running — auto-restarting`.

Vale la pena saperlo prima di tentare di riprodurre un disservizio
sull'infrastruttura: `docker stop sample-dev-redis` dura solo fino al successivo
tick di riconciliazione, anziché mantenere il servizio fermo. Il `RestartCount` del container
rimane `0` — non è stato Docker a farlo — mentre `StartedAt` cambia, ed è così che si
distingue questo comportamento da una policy di riavvio di Docker. Per mantenere fermo un servizio, arrestalo
tramite `omnitron infra down` (che è un'intenzione dichiarata, non uno scostamento che il
riconciliatore corregge), oppure esegui un container temporaneo non gestito dal demone.

### Quando smette di riprovare {#when-it-stops-trying}

Un riavvio fallito entra in backoff esponenziale: 30 secondi, raddoppiando fino a un tetto
di 15 minuti. Il ripristino di un container in esecuzione in stato **unhealthy** utilizza lo stesso ritardo
e conta ogni tentativo di ricreazione, inclusa una creazione riuscita il cui nuovo
container non sia diventato healthy. `starting`, stato di integrità sconosciuto e una chiamata di creazione riuscita
non attestano il ripristino. Un container in esecuzione osservato come `healthy`
(o che non dichiara alcuna sonda nativa), senza configurazioni richieste fallite, azzera il ritardo.
Il backoff rimane visibile nel log diagnostico del demone.

Il ripristino di uno stato unhealthy richiede tutte le seguenti condizioni:

- Diverse sonde Docker completate e fallite per lo stesso ID container completo e
  `StartedAt`; rileggere un unico risultato in cache non conta come un altro fallimento.
- Almeno 60 secondi dalla prima osservazione valida di quella incarnazione
  unhealthy, con un nuovo fallimento alla scadenza o successivamente ad essa.
- Un'ultima sonda non più vecchia di 60 secondi, non datata nel futuro né prima
  dell'avvio corrente del container. Evidenze native mancanti o non valide lasciano il
  container al suo posto e registrano il motivo per cui il ripristino è in attesa.
- Un ritardo di ripetizione scaduto e una nuova ispezione nativa immediatamente prima
  della rimozione. Un container ripristinato, riavviato o sostituito annulla tale decisione.

Lo stato `restarting` proprio di Docker è lasciato alla sua policy di riavvio nativa. Il
ripristino automatico dell'integrità e il provisioning ordinario utilizzano lo stesso lock di mutazione
per container, ed entrambi si svuotano prima che l'ownership del monitoraggio venga ceduta. Solo l'ID
nativo esatto con le etichette di allocazione Omnitron corrispondenti può essere rimosso. L'output del comando
della sonda è escluso da `healthCheck`; i metadati contengono solo il tempo di completamento
e il codice di uscita, in modo che l'output del comando non possa trapelare attraverso questo campo diagnostico.

L'handoff del backend conserva le evidenze native dei fallimenti e i ritardi di ripetizione. L'importazione di uno
snapshot precedente avvia una nuova finestra di conferma: i conteggi storici dei polling non possono
dimostrare fallimenti distinti. Un rollback a un backend precedente ripristina la policy di
ripristino di quella versione; non conserva le garanzie di sicurezza più recenti.

Per verificare i timestamp reali delle sonde Docker e il periodo di tolleranza trascorso, esegui
`node test/runtime/native-health-recovery.mjs dist` da `apps/omnitron` dopo
la compilazione. Utilizza un'immagine `alpine:3.24` in cache in un container usa e getta con
0,25 CPU, 32 MiB di memoria, senza rete, porte o volumi. Osserva il fallimento effettivo
e il ripristino per almeno 60 secondi, poi rimuove solo il proprio container.

## Pulizia degli endpoint fantasma {#phantom-endpoint-janitor}

Le app che vanno in crash o vengono rimosse lasciano nello state store
iniezioni di variabili d'ambiente obsolete. Il processo di pulizia degli endpoint fantasma le rimuove:

- Gli endpoint referenziati solo da app rimosse → contrassegnati come fantasma.
- Gli endpoint fantasma più vecchi della finestra di ritenzione vengono eliminati
  dallo state store.
- I container Docker sottostanti non vengono rimossi a meno che non sia esplicitamente
  richiesto (l'operatore potrebbe voler conservare i dati).

## Segreti nell'infrastruttura {#secrets-in-infrastructure}

Dichiarati tramite `secrets` per ogni servizio:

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
`{ secret: 'X' }` fa riferimento a una chiave nell'archivio segreti cifrato del demone
(`omnitron secret set X ...`). I segreti vengono risolti **al momento dell'iniezione**
— non vengono mai scritti su disco.

## Controlli di integrità per servizio {#health-checks-per-service}

Un controllo di integrità è una singola coppia discriminata `{ type, target }`,
non un insieme di blocchi di sonde annidati:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Quattro tipi di sonde — `http`, `tcp`, `command` e `jsonrpc` (l'ultima
per i demoni blockchain). Il gate dell'infrastruttura le utilizza per
decidere quando rilasciare il gate di avvio per le app dipendenti.

## Integrazione dell'API gateway {#api-gateway-integration}

Quando `gateway` è configurato (preset o personalizzato), Omnitron materializza una configurazione OpenResty a partire dalla tua `configDir` più le mappe di upstream generate automaticamente. A occuparsene è `gateway-generator.ts`.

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

Questo significa che il processo della tua applicazione può cambiare porta senza che la configurazione nginx scritta dall'operatore debba cambiare: la mappa degli upstream generata punta sempre alla posizione corrente.

## Interfaccia CLI {#cli-surface}

| Comando | Effetto |
| ------- | ------- |
| `omnitron infra up` | Esegue il provisioning di tutta l'infrastruttura |
| `omnitron infra down` | Arresta e rimuove i container standalone di proprietà tramite i rispettivi ID Docker rilevati. I relativi volumi vengono mantenuti. Il flag legacy `--volumes` restituisce un errore. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario dell'host locale oppure i container rilevati e la configurazione dello stack selezionato |
| `omnitron infra logs [service] [-f] [-n N]` | Mostra in tempo reale i log del container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale oppure esegue una query SQL singola. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale oppure esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--dry-run]` | Risolve ed esegue gli script di migrazione dei pacchetti del workspace nell'ordine delle dipendenze. Usa `--dry-run` per ispezionare i pacchetti. |
| `omnitron infra reset --yes` | Ricrea i container standalone di proprietà e riutilizza i volumi esistenti. |

Quando più stack hanno lo stesso servizio sullo stesso host, seleziona esplicitamente lo stack proprietario. La CLI confronta le etichette di progetto e di stack e apre il container ispezionato tramite ID. Se manca il database dell'applicazione nell'ambito specificato, il comando termina con un errore. Per uno stack remoto, apri un terminale sul relativo nodo ed esegui lì il comando.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Riferimento completo: [CLI / Infrastruttura](./cli.md#infrastructure).

## Modalità di guasto {#failure-modes}

| Sintomo | Causa | Soluzione |
| ------- | ----- | --------- |
| L'app rimane bloccata su "waiting for infrastructure" | Servizio critico non integro o in timeout | Esegui `omnitron infra status` per verificare; aumenta `startupTimeout` |
| `omnitron infra up` segnala una collisione di porte | Due stack competono per la stessa porta | Usa `portOffsets` nelle impostazioni dello stack |
| Il reconciler continua a ricreare un container | L'immagine è cambiata ma la cache è obsoleta | `docker pull` o `omnitron infra reset` |
| Variabili d'ambiente fantasma nell'app | Vecchia dichiarazione del servizio non ripulita | Il phantom janitor se ne occupa automaticamente; riesegui al termine della finestra di conservazione |
| Il controllo di integrità ha successo ma l'app non riesce a connettersi | Firewall di rete / rete Docker non corrispondente | Verifica che il container sia sulla rete corretta; controlla `omnitron infra logs <service>` |

## Anti-pattern {#anti-patterns}

- **Inserire `DATABASE_URL` in modo statico nel codice dell'app.** L'intero scopo del sottosistema è iniettarla automaticamente. Leggi `process.env.DATABASE_URL`.
- **Omettere `critical: true` sui servizi essenziali.** Senza questa impostazione, l'app si avvia prima che il database sia pronto e va in crash immediato. Il valore predefinito è `true`: lascialo così.
- **Condividere un'istanza `redis` tra dev e staging senza offset dei DB.** Gli spazi delle chiavi entrano in collisione. Usa `portOffsets` e `redisDbOffset`.
- **Usare il reset del container per svuotare un database.** Il reset conserva i volumi con nome. Usa la procedura di manutenzione approvata specifica del database per modificarne i contenuti.
- **Incorporare i segreti nei template delle variabili d'ambiente come valori letterali.** Usa il template `${secret:X}`; il daemon li decifra al momento dell'iniezione.
- **Aggirare il resolver scrivendo file Docker compose a mano.** Le divergenze rispetto a `omnitron.config.ts` causano cicli continui di riconciliazione da parte del reconciler.

## Idoneità prima del provisioning {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` oppure **Stacks → Diagnose** prima di avviare un ambiente. Si tratta di un'osservazione, non di un'esecuzione dry-run degli hook dell'applicazione. Risolve il piano dell'infrastruttura locale utilizzando lo stesso resolver del provisioning, senza riservare porte né registrare un nuovo proprietario.

I requisiti di database e bucket dedotti automaticamente sopravvivono alle sovrascritture esplicite di porte o credenziali. Dichiarazioni in conflitto per lo stesso container fanno rifiutare il piano anziché scegliere silenziosamente la specifica della prima applicazione. Un preset di servizio non valido fa fallire la risoluzione anziché ripiegare su un diverso piano legacy. Vedi [Report di idoneità della Console](./console.md#stacks) per i dettagli sulla copertura e [Codici di uscita della CLI](./cli.md#stack-management) per l'automazione.

## Vedi anche {#see-also}

- [Configurazione](./configuration.md) — dove risiede `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Riferimento ai servizi](./services-reference.md) — metodi di `OmnitronInfra`
- [Architettura](./architecture.md#infrastructure-subsystem) — dove si colloca questo componente
