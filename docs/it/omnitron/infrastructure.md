---
sidebar_position: 8
id: "it/omnitron/infrastructure"
slug: "/it/docs/omnitron/infrastructure"
title: "Infrastruttura"
description: "Provisioning dichiarativo di Postgres / Redis / S3 / container personalizzati."
locale: "it"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "91d608ed3c01e882"
---

# Infrastruttura {#infrastructure}

Omnitron tratta l'infrastruttura come **dipendenze dichiarative delle
tue app**. Un'app dichiara ciò di cui ha bisogno (un database Postgres,
un'istanza Redis, un daemon blockchain personalizzato, qualsiasi cosa). Lo
stack proprietario esegue il provisioning dei servizi mancanti, risolve i parametri di connessione e
li inietta all'avvio dell'app. Un'allocazione su nodo o uno stack gestito esternamente utilizza
impostazioni di connessione esplicite senza eseguire il provisioning di un'altra copia di tali servizi.

Usa lo [spazio di lavoro della topologia](./topology.md) per ispezionare posizionamenti e binding.
La riparazione cross-node, il posizionamento basato sulle risorse e il ripristino dei dati seguono
l'[architettura del control-plane](./resilient-control-plane.md); il solo provisioning di un container
non implementa tali garanzie.

Verificato rispetto a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servizio orchestratore
- `service-resolver.ts` — seleziona il provider corretto per ciascuno stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — ciclo di vita per singolo stack
- `server-registry.ts` — registro delle connessioni bare-metal
- `config-normalizer.ts` — validazione dello schema
- `host-ingress.service.ts` — ciclo di vita dell'ingress condiviso sull'host
- `host-ingress-config.ts` — configurazione del gateway dell'host
- `infrastructure-gate.ts` — barriera di readiness (blocca l'avvio dell'app finché le dipendenze non sono healthy)
- `phantom-endpoint-janitor.ts` — pulizia delle risoluzioni non più attive
- `presets/` — preset integrati (postgres, redis, minio, openresty, tor)
- `runtime/` — contratti di runtime per i provider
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
livelli.

## Titolarità dell'infrastruttura {#infrastructure-ownership}

La rilevazione delle dipendenze indica di cosa ha bisogno un'applicazione. Non concede a ogni
nodo il permesso di eseguire il provisioning di tale dipendenza o di eseguirne le migrazioni. Il campo
`infrastructureOwnership` di uno stack dichiara tale responsabilità:

| Modalità | Responsabilità |
| -------- | -------------- |
| `stack` (predefinita) | Lo stack unisce i requisiti rilevati con le dichiarazioni infrastrutturali, esegue il provisioning dei servizi e gestisce le relative migrazioni |
| `controller` | Un'allocazione locale generata sul nodo avvia le applicazioni utilizzando impostazioni di connessione fornite dal controller; il suo `managedOrigin` identifica il progetto/stack di origine |
| `external` | Lo stack avvia le applicazioni verso servizi esistenti configurati esplicitamente; un operatore esterno gestisce provisioning e migrazioni |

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
della sua allocazione sul nodo non deve reinterpretare i requisiti dell'applicazione come nuovi
container `sample/deployed`, sostituire gli endpoint predefiniti di database/Redis o rieseguire le
migrazioni. L'allocazione generata conserva la configurazione risolta dell'applicazione
e il relativo binding esplicito di origine. Questo regola le fasi di provisioning e migrazione
di Omnitron; gli hook di avvio di proprietà dell'applicazione seguono comunque la configurazione
dell'applicazione stessa e devono rispettare la medesima policy di titolarità.

Le modalità non proprietarie si applicano solo alle allocazioni locali delle applicazioni, non allo stack
remoto/cluster del controller. Esse rifiutano le dichiarazioni infrastrutturali a livello di stack e
`serviceOverrides`, e ignorano i valori predefiniti dell'ecosistema appartenenti ad altri stack;
fornisci le connessioni dell'applicazione in modo esplicito. Uno stack proprietario
può comunque utilizzare override esterni per singolo servizio quando solo alcune dipendenze
sono esterne. La diagnostica sulla titolarità distingue questi casi da un daemon Docker non
disponibile. La readiness esterna rimane **sconosciuta** finché raggiungibilità dell'endpoint,
credenziali e schema non vengono verificati tramite controlli appropriati; saltare il provisioning
non dimostra che un database sia pronto.

Un aggiornamento della titolarità può rilasciare monitor in-process obsoleti quando uno stack diventa
non proprietario. Non arresta né rimuove container, non altera volumi né esegue migrazioni.
Un'allocazione legacy con `managedOrigin` ma senza una modalità di titolarità esplicita fallisce
in modo sicuro (fail-closed) finché non viene migrata. Una vecchia configurazione generata senza binding non può essere identificata
dal suo nome; richiede un binding di origine verificato e un runtime compatibile. Il nuovo
generatore non corregge retroattivamente i nodi in esecuzione.

Un arresto per manutenzione con `--keep-infrastructure` conserva inoltre una policy durevole di
preservazione. L'avvio con preservazione verificato ricontrolla le risorse native esistenti
senza eseguire provisioning né rieseguire configurazione e migrazioni. Gli avvii semplici
e l'autostart non possono aggirare tale policy. Segui la [revisione dell'avvio con preservazione](./cli.md#restart-with-preserved-infrastructure)
quando riprendi la release preservata; scegli la riconciliazione revisionata separatamente
solo quando tali modifiche sono intenzionali.

## La readiness include la configurazione richiesta dei servizi {#readiness-includes-required-service-setup}

Un container in esecuzione, una probe di health nativa riuscita e una configurazione di servizio completata
sono fatti distinti. Omnitron li conserva tutti e tre. Un preset con `postProvision` deve
terminare con successo prima che l'infrastruttura diventi pronta. La creazione del database PostgreSQL
e delle estensioni richieste, nonché la creazione dei bucket MinIO con accesso anonimo
disabilitato, sono passaggi di configurazione obbligatori. Un successo parziale non consente allo stack di dichiararsi
pronto; la diagnostica identifica la dichiarazione fallita.

Usa `omnitron infra status --stack <project>/<stack>` o `omnitron stack status
<project> <stack>` per visualizzare lo stato di configurazione e il relativo motivo. Console mostra le stesse evidenze
in Containers e nell'infrastruttura dello stack. La colonna di health di Docker rimane il risultato della probe
nativa; può indicare `healthy` accanto a una configurazione fallita. `pending` indica che la configurazione
non è stata completata, `ready` conferma il completamento per la generazione di container osservata
e `failed` ne include il motivo. Un'osservazione di configurazione assente è **non verificata**;
un daemon precedente o un elenco solo nativo non possono dimostrare che la configurazione sia riuscita. Quando il
daemon locale non è disponibile, `infra status` senza ambito contrassegna i dati solo nativi.

Senza `--stack`, l'inventario copre questa macchina. Con `--stack example/dev`,
il controller risolve il progetto e lo stack pubblici, quindi seleziona i container locali
tramite le rispettive etichette di titolarità registrate. Per uno stack remoto o su cluster la risposta
proviene dai suoi nodi. Un nodo che segnala zero servizi viene identificato separatamente
da uno che non ha segnalato il proprio inventario. Una copertura incompleta per nodo restituisce
un exit code diverso da zero e preserva le righe provenienti dai nodi che hanno risposto. Se il controller
non riesce a risolvere lo stack richiesto, il comando segnala il fallimento.

Una configurazione fallita viene ritentata con backoff limitato finché la health nativa lo consente. Questo
non riavvia un container altrimenti sano. Una nuova identità del container, un nuovo orario di riavvio
o dichiarazioni di configurazione modificate invalidano la conferma precedente. Il passaggio di consegne del backend
preserva le osservazioni; il polling nativo non può cancellare una configurazione fallita. Un
backend precedente non applica questa nuova diagnostica di configurazione dopo il rollback.

Gli hook dei preset personalizzati devono essere idempotenti e lanciare un'eccezione in caso di fallimento di qualsiasi passaggio richiesto.
Le estensioni PostgreSQL devono esistere nell'immagine selezionata. I nuovi tentativi di configurazione MinIO ripristinano
`anonymous=none` anche per un bucket creato da una configurazione precedente. Gli errori di configurazione
utilizzano la diagnostica Titan e oscurano le credenziali di servizio note prima di troncare il testo.
Un risultato di readiness dell'infrastruttura non attesta le migrazioni dello schema dell'applicazione,
i servizi esterni o la salute end-to-end dell'applicazione; questi dispongono di controlli separati.

Il controllo di regressione nativo `node test/runtime/preset-readiness.mjs dist` (da
`apps/omnitron` dopo la build) richiede immagini preset PostgreSQL e MinIO presenti nella cache.
Crea esclusivamente container privati senza rete né porte pubblicate, con CPU/memoria
limitate e dati in memoria, rimuovendo poi esattamente quei container.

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

Sono supportate due forme per ciascuna voce:

- **Abbreviazione preset** — `{ preset: 'postgres', config?: {...} }`. Il
  registro dei preset si espande in un `IServiceRequirement` completo.
- **Requisito completo** — oggetto `IServiceRequirement` diretto per
  servizi personalizzati.

### Preset integrati {#built-in-presets}

| Preset | Tipo | Porte predefinite | Note |
| ------ | ---- | ----------------- | ---- |
| `postgres` | database | `5432` | Estensioni, database e versione configurabili |
| `redis` | cache | `6379` | Policy `maxmemory` configurabile |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, quota, pubblico/privato |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua con hot-reload |
| `tor` | daemon | configurabili | Supporto per hidden service |

I preset sono versionati: l'aggiornamento della versione di omnitron può modificare
i valori predefiniti dei preset, ma ogni progetto fissa la propria configurazione dell'ecosistema.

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

Il resolver unisce questa configurazione con la dichiarazione a livello di ecosistema
e produce l'iniezione delle variabili d'ambiente per singola app.

### Abbreviazioni booleane {#shorthand-booleans}

| Dichiarazione | Effetto |
| ------------- | ------- |
| `"database": true` | Crea automaticamente un database per questa app nel Postgres condiviso; inietta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Suggerimento sul dialetto (l'architettura dei preset supporta alternative; oggi solo `postgres` è integrato) |
| `"redis": true` | Assegna automaticamente un indice di DB Redis nel container Redis condiviso; inietta `REDIS_URL` |
| `"s3": true` | Bucket predefinito sul MinIO condiviso (costruito dal Dockerfile MinIO fornito, salvo pin tramite `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nome e quota |

`database.dedicated` e `redis.dedicated` esistono nell'interfaccia TypeScript per compatibilità futura ma **non vengono letti** dal resolver — ogni app in uno stack condivide un container PostgreSQL (database separati) e un container Redis (indici di DB separati). Usa uno stack separato o un host `serviceOverrides.external` esplicito quando un'app richiede un server isolato.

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

I valori di `env` supportano tre segnaposto di template:

| Template | Risolto in |
| -------- | ---------- |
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

L'app riceve i valori letterali `SEARCH_URL=http://localhost:9200` e
`SEARCH_API_KEY=<decrypted value>` all'avvio.

### Modalità di rete {#network-modes}

`networkMode` consente a una dichiarazione di eseguire il provisioning in modo diverso per ciascun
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

L'**infrastructure gate** (`infrastructure-gate.ts`) blocca l'avvio dell'app
finché ogni servizio con `critical: true` non risulta healthy. I servizi non critici
sono gestiti in modalità best-effort.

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

Gli override possono essere definiti anche a livello di singola app utilizzando chiavi
`<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker è il valore predefinito per gli stack `dev` / `test`. Il provider:

1. Esegue il pull dell'immagine (se non è presente in locale).
2. Crea la rete dei container se mancante.
3. Avvia il container con le porte / i volumi / le variabili env dichiarate.
4. Interroga periodicamente l'healthcheck di Docker finché non risulta healthy (o fino a `startupTimeout`).
5. Segnala `ContainerState` al resolver.

Il ciclo di vita dei container viene riconciliato: il provider verifica
periodicamente che i servizi dichiarati corrispondano ai container in esecuzione. I container
che hanno subito drift vengono riavviati; quelli orfani vengono rimossi.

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

Si noti che `volumes` è una **mappa** (`name → path | spec`), non un array,
e le variabili d'ambiente del container sono in `environment` (non `env`). Non è presente alcun
campo `privileged` / `capabilities`.

### Limiti di risorse dei container {#container-resource-limits}

`docker.resources` si applica ai container dei servizi e alle applicazioni Docker tramite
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
positiva deve essere di almeno 6 MiB; una prenotazione non può superare un limite hard diverso da zero. La
prenotazione è un obiettivo soft, non un tetto massimo rigido. Un valore zero per memoria o CPU rimuove tale
limite; non configura lo swap. I valori di CPU devono essere finiti, non negativi ed
esattamente rappresentabili in nano CPU. Una dimensione della memoria condivisa pari a zero seleziona il valore
predefinito di Docker. Il campo di primo livello `docker.shmSize`, se presente, sovrascrive
`docker.resources.shmSize`.

La validazione viene eseguita prima di creare reti, volumi o container. Dopo la creazione,
Omnitron verifica l'effettivo `HostConfig` di Docker, incluse le sovrascritture della quota CPU;
un'etichetta dello stato desiderato da sola non costituisce prova che i limiti siano applicati. La stessa
osservazione partecipa alla riconciliazione dell'infrastruttura e all'adozione dell'handoff.

**Distribuzioni esistenti:** le versioni precedenti potevano conservare le dichiarazioni delle risorse
senza passarle a Docker. La riconciliazione ora segnala tali container come
soggetti a ricreazione, inclusi i servizi stateful. Ispeziona il piano, i volumi
con nome, i pin delle immagini e i limiti effettivi prima di una finestra di manutenzione. Un handoff
del backend deve rifiutare un'infrastruttura non corrispondente anziché accettarla silenziosamente;
quando è richiesta la ricreazione, sono attesi nuovi ID dei container sostitutivi. I volumi
con nome esistenti vengono riutilizzati, ma la sostituzione del container interrompe il servizio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

I volumi con nome vengono creati su richiesta e sopravvivono ai riavvii
dei container. I bind mount leggono letteralmente dai percorsi dell'host.

## Provider bare-metal {#bare-metal-provider}

Per gli stack `prod` (o ovunque non si desideri usare Docker), dichiara
gli hint di provisioning bare-metal. Questi indicano a Omnitron come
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
`serviceOverride` dello stack con `external: { host, ports }` (vedi sotto):
questo disabilita il provisioning e si limita a collegare la connessione.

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

Il repository HTTPS opzionale seleziona il proprio canale binario `<VERSION_CODENAME>/main`. Configuralo sul nodo con una chiave `Signed-By` delimitata. Senza un repository, la policy APT dell'host seleziona il candidato. Una dipendenza systemd come `Requires=tor@default.service` definisce l'ordine dei servizi e non impone alcun vincolo sulla versione del pacchetto.

`omnitron infra inspect <project>/<stack>` legge gli indici locali e segnala le versioni installate e candidate, i blocchi (hold) dei pacchetti e le discrepanze delle sorgenti. Gli amministratori possono consultare le stesse evidenze in Console sotto **Stacks → Diagnose → Inspect hosts**. Il provisioning dello stack aggiorna gli elenchi dei pacchetti in una directory di stato APT privata e non privilegiata con permessi `0700` prima di risolvere le versioni. L'anteprima elenca eventuali nuove dipendenze transitive. Il provisioning verifica nuovamente la selezione e rifiuta rimozioni, downgrade, modifiche ad altri pacchetti installati o un insieme di dipendenze modificato. Gli script dei manutentori dei pacchetti possono riavviare i servizi, quindi valuta un aggiornamento a caldo in una finestra di manutenzione. I controlli sui pacchetti vengono eseguiti durante l'ispezione e il provisioning. Configura una manutenzione programmata delle patch sull'host quando hai bisogno di aggiornamenti tra un deployment e l'altro.

Per i servizi bare-metal distribuiti come archivi verificati anziché pacchetti della distribuzione, dichiara `binaryRelease` (`name`, `version`, `executables`, e per ogni architettura `archives[arch]` con `url`, `sha256` e `directory` opzionale). Il provisioning verifica il digest dell'archivio ed estrae gli eseguibili in `/opt/omnitron/binaries/<name>/<version>` utilizzando il verificatore Python 3.9+ dell'host.

Il preset Docker `tor` ha un ciclo di vita dei pacchetti separato. Il suo entrypoint Alpine 3.24 risolve Tor dal ramo stabile all'avvio, anche quando nel container è già installato un pacchetto. I processi in esecuzione mantengono i propri binari correnti fino al riavvio. Ispeziona il proxy di sistema e il gateway onion in modo indipendente.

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

Lo stato di salute (`health`) corrisponde a una sonda Docker attuale solo finché il container è in stato `running`. Un container
fermo, in pausa o in fase di riavvio segnala il proprio stato del ciclo di vita e `health: none`;
la sonda salvata da Docker nella sua esecuzione precedente non viene riutilizzata come verdetto attuale.
`startedAt` e `healthCheck` (`{ completedAt, exitCode }`) vengono popolati in
`IStackInfraStatus['services'][name]` solo quando il container è `running`,
`exitCode` è un intero sicuro e il confronto con precisione al nanosecondo conferma
che `completedAt >= startedAt`: le sonde provenienti da un'incarnazione precedente del container vengono
scartate anche all'interno dello stesso millisecondo. `healthCheck` rappresenta i metadati diagnostici
dell'ultima sonda nativa completata (distinta dallo stato aggregato `health`, e può
ripetersi tra un polling e l'altro finché non viene completata una sonda più recente). L'ammissione
alla preservazione e `doctor` (`infra.health-probe`) impongono sonde native recenti:
la stringa aggregata `healthy` di Docker non è più sufficiente se l'ultima sonda completata
per la coppia `(containerId, startedAt)` corrente risulta mancante, obsoleta (più vecchia di
60 secondi per impostazione predefinita o di `interval + timeout`) oppure fallita (`exitCode !== 0` o
`failingStreak > 0`); il controllo preliminare di preservazione blocca l'operazione con `probe-unverified`.
I fallimenti in uscita, le terminazioni OOM e le relative cause restano disponibili in `error`. La stessa
lettura alimenta la CLI, la Console (**Not ready**) e la topologia.

Dopo un riavvio locale del daemon Docker, i container mantenuti con policy `always`/`unless-stopped`
terminati con codice `255` vengono ripristinati automaticamente quando un container fratello è stato riavviato
entro due minuti, e un gateway di checkout ricaricato verifica i propri alberi montati
e i byte Lua rispetto ai worker sostitutivi (usa `omnitron stack revalidate --checkout-restart`
o `xec update revalidate` per gestire i backend più vecchi).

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

Il riconciliatore viene eseguito ogni 30 s, oltre che su richiesta (`omnitron infra up` /
`infra down`).

### Applicazione delle dichiarazioni modificate {#applying-changed-declarations}

Dopo aver riletto la configurazione di un progetto, l'avvio del relativo stack arrestato o fallito
risolve nuovamente la dichiarazione di infrastruttura corrente. Il gestore locale e
il nodo ricevente applicano questo piano attraverso lo stesso percorso di provisioning. Un
observer esistente viene riutilizzato; la sua prima dichiarazione non è una cache permanente. L'avvio di uno
stack già in esecuzione rimane idempotente e non applica modifiche di configurazione.

Una modifica a immagine, ambiente, mount, comando o health check nativo passa attraverso
la normale riconciliazione delle specifiche. Solo i container interessati vengono ricreati;
i servizi invariati mantengono le loro identità native. I volumi denominati restano al loro posto.
La modifica della configurazione di database o bucket invalida il precedente risultato di readiness anche
se la specifica del container è invariata, e il setup richiesto deve avere nuovamente successo.
La sostituzione del container può interrompere il servizio interessato: pianifica tale interruzione
e verifica la compatibilità di dati e schemi prima di applicare una dichiarazione modificata.

Il candidato completo viene risolto prima di sostituire la definizione precedente.
I precedenti controlli di stato (health sweep), la riconciliazione nativa e la pulizia degli endpoint vengono completati prima.
Un provisioning, un arresto, un aggiornamento della titolarità (ownership) o un passaggio di consegne del backend concorrenti non possono confermare silenziosamente
un'operazione in conflitto per lo stesso stack. Un nuovo tentativo fallito mantiene
l'observer e lo stato desiderato accettato per la diagnosi e il successivo tentativo. Una risoluzione non valida
lascia intatta la definizione precedente.

La rimozione di una dichiarazione rilascia il relativo observer; **non** elimina quel
container né i suoi dati. La rimozione esplicita richiede comunque il normale percorso di arresto sottoposto a revisione
per le risorse di proprietà dello stack. Anche l'aggiornamento della titolarità di solo monitoraggio
rimane separato: non può modificare la specifica di un container mantenuto.

Esegui `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
da `apps/omnitron` dopo la compilazione per testare la riconfigurazione nativa, il retry idempotente
e l'arresto/avvio revisionato con un volume sentinella mantenuto. La fixture utilizza
due container isolati da `alpine:3.24` in cache, non pubblica porte ed elimina
solo i propri container e il volume temporaneo dopo la verifica.

### Un container arrestato torna in esecuzione {#a-container-you-stopped-comes-back}

Questo è il caso in cui gli operatori si imbattono per primi ed è facile confonderlo con
qualcos'altro. **Un servizio dichiarato che non è in esecuzione viene avviato nuovamente
entro un tick** — fino a 30 secondi dopo averlo fermato, `docker stop`
sembra annullato. Il daemon registra `Service not running — auto-restarting`.

È bene saperlo prima di provare a riprodurre un'interruzione sull'infrastruttura:
`docker stop sample-dev-redis` dura solo fino al successivo
tick di riconciliazione, invece di mantenere il servizio fermo. Il `RestartCount` proprio del container
rimane `0` — non è stato Docker — mentre `StartedAt` avanza, ed è così che si
distingue questo comportamento da una policy di riavvio di Docker. Per mantenere fermo un servizio, arrestalo
tramite `omnitron infra down` (che è un'intenzione dichiarata, non una deriva che il
riconciliatore corregge), oppure esegui un container usa e getta che il daemon non gestisce.

### Quando smette di riprovare {#when-it-stops-trying}

Un riavvio fallito entra in backoff esponenziale: 30 secondi, raddoppiando fino a un tetto massimo
di 15 minuti. Il ripristino di un container in esecuzione **unhealthy** utilizza lo stesso ritardo
e conta ogni tentativo di ricreazione, inclusa una creazione riuscita il cui nuovo
container non è diventato sano (`healthy`). Lo stato `starting`, uno stato di salute sconosciuto e una chiamata
di creazione riuscita non costituiscono ripristino. Un container in esecuzione osservato come `healthy`
(o che non dichiara alcuna sonda nativa), senza alcun setup richiesto fallito, azzera il ritardo.
Il backoff rimane visibile nel log diagnostico del daemon.

Il ripristino per stato unhealthy richiede tutte le seguenti condizioni:

- Diverse sonde Docker completate e fallite per lo stesso ID container completo e
  `StartedAt`; rileggere un singolo risultato in cache non conta come un ulteriore fallimento.
- Almeno 60 secondi dalla prima osservazione valida di quella incarnazione
  unhealthy, con un nuovo fallimento alla scadenza o dopo di essa.
- Un'ultima sonda non più vecchia di 60 secondi, non datata nel futuro né precedente
  all'avvio corrente del container. Evidenze native mancanti o non valide lasciano il
  container al suo posto e registrano il motivo per cui il ripristino è in attesa.
- Un ritardo di retry scaduto e una nuova ispezione nativa immediatamente prima
  della rimozione. Un container ripristinato, riavviato o sostituito annulla tale decisione.

Lo stato `restarting` proprio di Docker viene lasciato alla sua policy di riavvio nativa. Il ripristino
automatico della salute e il provisioning ordinario usano lo stesso lock di mutazione
per container, ed entrambi si svuotano prima che la titolarità del monitoraggio venga ceduta. Solo l'esatto
ID nativo con etichette di allocazione Omnitron corrispondenti può essere rimosso. L'output del comando della sonda
è escluso da `healthCheck`; i metadati contengono solo l'orario di completamento
e il codice di uscita, in modo che l'output del comando non possa trapelare attraverso questo campo diagnostico.

Il passaggio di consegne del backend conserva le evidenze native dei fallimenti e i ritardi di retry. L'importazione di uno
snapshot precedente avvia una nuova finestra di conferma: i conteggi storici di polling non possono
dimostrare fallimenti distinti. Un rollback a un backend precedente ripristina la policy di ripristino
di quella versione; non mantiene le garanzie di sicurezza più recenti.

Per verificare i timestamp reali delle sonde di Docker e il periodo di grazia trascorso, esegui
`node test/runtime/native-health-recovery.mjs dist` da `apps/omnitron` dopo
la compilazione. Utilizza un'immagine `alpine:3.24` in cache in un container usa e getta con
0,25 CPU, 32 MiB di memoria, senza rete, porte o volumi. Osserva il fallimento effettivo
e il ripristino per almeno 60 secondi, quindi rimuove solo il proprio container.

## Pulizia degli endpoint fantasma {#phantom-endpoint-janitor}

Le app che vanno in crash o vengono rimosse lasciano iniezioni di variabili d'ambiente obsolete
nello state store. Il janitor degli endpoint fantasma le ripulisce:

- Gli endpoint referenziati solo da app rimosse → vengono marcati come fantasma.
- Gli endpoint fantasma più vecchi della finestra di conservazione vengono eliminati
  dallo state store.
- I container Docker sottostanti non vengono rimossi a meno che non venga esplicitamente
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
`{ secret: 'X' }` fa riferimento a una chiave nell'archivio cifrato dei
segreti del daemon (`omnitron secret set X ...`). I segreti vengono risolti
**al momento dell'iniezione** — mai scritti su disco.

## Health check per servizio {#health-checks-per-service}

Un health check è una singola coppia discriminata `{ type, target }`,
non un insieme di blocchi sonda annidati:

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

Quattro tipi di sonda — `http`, `tcp`, `command` e `jsonrpc` (per daemon JSON-RPC 2.0
e nodi RPC). Il gate dell'infrastruttura li utilizza per decidere quando
rilasciare il gate di avvio per le app dipendenti.

### Sonde JSON-RPC limitate e account privati per le sonde {#bounded-jsonrpc-probes}

Gli health check JSON-RPC mantengono il comando `CMD-SHELL` e il
`containerSpecHash` esistenti, a meno che non si attivi `boundedProbe: true` (un
`docker.healthCheck` esplicito ha sempre la precedenza). Attivare o disattivare `boundedProbe` modifica
l'health check immutabile di Docker e richiede la sostituzione revisionata del container in
entrambe le direzioni (`--infrastructure preserve` rifiuta le mancate corrispondenze delle specifiche):

- **Timeout con budget e flag `curl` sicuri:** Richiede un `timeout >= 2ms` esterno di Docker
  (predefinito `'10s'`). Omnitron calcola un budget per il tempo totale di trasferimento pari all'80% del timeout
  Docker e per il timeout di connessione pari alla metà di tale valore fino a `2s` (min `1ms`; ad es., `10s`
  → `2s` di connessione, `8s` `--max-time`) ed esegue `curl -q -sf --globoff --noproxy '*'`
  (disabilitando `.curlrc`, i proxy e il globbing degli URL). Senza `requireResult`,
  sostituisce la shell esterna con `exec curl ... --output /dev/null`.
- **Validazione JSON-RPC 2.0 rigorosa (`requireResult: true`):** Richiede
  `boundedProbe: true`, `curl` 8.4+ e `jq` all'interno del container. Limita la dimensione
  della risposta a `--max-filesize 65536` (64 KiB) e verifica che `curl` esca con `0`, HTTP `200`,
  e un singolo oggetto JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, nessun campo
  `error`, `has("result")`, `.result != null` — `false` e `0` sono validi —
  e numeri finiti). L'assenza di `jq` fa fallire la sonda; il corpo e gli errori di parsing vengono
  scartati in modo che l'output della sonda non possa trapelare.
- **Credenziali delle sonde fornite dal vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Fornisci o ruota le credenziali con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  che scrive `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in una
  directory `0700`). Monta la **directory padre** in sola lettura (`readonly: true`,
  mai un bind diretto del file, che fissa il vecchio inode tra le rotazioni atomiche) in
  `docker.volumes`, poi imposta `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` e ometti `auth`
  inline. I daemon autenticati tramite cookie richiedono un `command` personalizzato o `docker.healthCheck`.

## Integrazione con l'API gateway {#api-gateway-integration}

Quando `gateway` è configurato (preset o personalizzato), Omnitron
materializza una configurazione OpenResty a partire dalla tua `configDir` più
le mappe upstream generate automaticamente. Se ne occupa `gateway-generator.ts`.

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

Ciò significa che il processo della tua app può cambiare porta e la configurazione nginx
scritta dall'operatore non cambia — la mappa upstream generata
punta sempre alla posizione corrente. Imposta `GATEWAY_UPSTREAM_TRANSPORT=unix`
quando instradi verso socket di dominio Unix locali; Omnitron apre regole firewall
TCP condizionali sull'host solo quando gli upstream TCP le richiedono.

## Ingress pubblico gestito dall'host {#host-owned-public-ingress}

Per gli host Linux di produzione multi-tenant, `OmnitronInfra` gestisce un singolo
container OpenResty pubblico in modo indipendente dagli stack applicativi e dai
riavvii del demone. Il container possiede etichette `omnitron.host-ingress.*`
dedicate e omette deliberatamente `omnitron.managed`, nonché le etichette di
progetto e di stack, così che lo smantellamento degli stack e un normale
`infra down` non lo selezionino mai. Lo stato e gli snapshot privati immutabili
dei certificati risiedono in `~/.omnitron/host-ingress` (da sottoporre a backup
con permessi restrittivi); la pubblicazione usa `--pull never` su un'immagine
fissata tramite digest `@sha256:...`, un lock Linux `flock` e limiti delimitati
per il container (`1` worker, `1` CPU, `256 MiB` di RAM, `64` PID, `64 MiB` di
tmpfs).

Configura l'host una sola volta (le impostazioni sono immutabili dopo la
configurazione; il listener di controllo si associa esclusivamente a
`127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` specifica `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
oppure `{ "mode": "direct", "trustedCidrs": [] }`). Gli host HTTP sconosciuti e
i TLS SNI sconosciuti vengono rifiutati.

Le applicazioni pubblicano le rotte tramite generazioni compare-and-swap
indicizzate dalla tupla completa del proprietario `(project, stack, app)`
(`expectedGeneration: null` solo alla prima pubblicazione; gli upstream sono
limitati ai valori letterali `127.0.0.1` o `::1`; `maxBodyBytes` ha valore
predefinito `16 MiB` con limiti `1–128 MiB`):

| Comando | Effetto |
| ------- | ------- |
| `omnitron --json infra ingress status` | Stato di sola lettura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verifica di ammissione di sola lettura (proprietà, porte riservate, schema, corrispondenza SAN/chiave del certificato; segnala `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging immutabile + `nginx -t` reale senza modificare `current` (`nativeConfigValidated: true`, restituisce `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Pubblicazione atomica del symlink + conferma della generazione su loopback (supporta `preparedOwnerRevision` e il `takeover` iniziale legacy) |
| `omnitron --json infra ingress remove <manifest>` | Rimuove un proprietario `(project, stack, app)` mantenendo intatti gli altri tenant |
| `omnitron --json infra ingress restore <manifest>` | Ripristina un proprietario a `fromGeneration` protetto da `expectedGeneration` + `expectedOwnerRevision` senza influire sugli altri tenant |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Ripristina il passaggio di consegne iniziale della sequenza 1 dall'origin legacy prima che si aggiunga un secondo tenant |
| `omnitron --json infra ingress recover` | Completa o annulla un journal di pubblicazione o takeover interrotto dopo un arresto anomalo |

Per mettere in manutenzione un singolo tenant durante un deployment senza
disturbare gli altri tenant, mantieni i suoi domini, il TLS e `reservedPorts` e
sostituisci le sue location con `[{ "path": "/", "deny": 503 }]` (restituisce
`503`, `Retry-After: 60`, `Cache-Control: no-store`). Per la migrazione iniziale
da un'origine in modalità host-network gestita dall'app, fornisci un descrittore
`takeover` (`containerId`, `containerName`, `expectedLabels` e probe
`certificateSha256` DER foglia fissato) al primo `validate`/`apply`;
`stack start --infrastructure preserve --dry-run` traccia il predecessore
verificato sotto `retainedIngress`. Un `stack stop` completo può ora terminare la
rimozione del progetto originale dopo che le sue rotte sono state ritirate,
verificando la generazione servita successiva, il proxy dell'host attivo e
l'identità del predecessore ritirato e bloccando al contempo la ricreazione
automatica durante un arresto incompleto. Consulta
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Root di storage e prenotazioni in batch {#storage-roots-and-batch-reservations}

I job a lunga esecuzione che espandono volumi locali o lo storage a oggetti
MinIO possono coordinare la capacità tramite prenotazioni SQLite gestite dal
controller invece di competere per lo spazio libero su disco. Salva le identità
locali del filesystem dell'istanza (`device` + `inode`) per immagini VM, backing
storage e directory scratch con
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(i valori iniziali possono essere preimpostati tramite
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`, salvati in modo persistente sotto
`SavedDaemonConfig.storageRoots` e mai esposti nelle impostazioni RPC del
demone). Su un demone master gestito con root di storage virtuali configurate,
queste stesse root attivano anche la
[protezione della riserva delle metriche del controller](./observability.md#metric-persistence-and-confirmation).

Due sottopercorsi pubblici espongono gli helper condivisi per l'ammissione e il
budget:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — prenota
  la crescita di picco tra dispositivi condivisi, limiti per singolo mount e
  root VM/backing/scratch (tenendo conto di una crescita `2x` su `minio-data`),
  invia ogni batch rispetto a un'osservazione aggiornata
  (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`,
  `settleStorage`) e conserva i ticket in sospeso tra i riavvii del controller.
  Passa `observedSettlement: true` su `StorageBatch` per richiedere l'uguaglianza
  esatta del ticket su `submitStorage`/`settleStorage` e una nuova osservazione
  post-scrittura (`settleStorage({ ticket, outcome, snapshot })`) corrispondente
  al proprietario e alla topologia correnti prima di rilasciare la capacità (se
  un controller legacy omette `observedSettlement: true` sul lease restituito,
  `runStorageBatch` annulla la prenotazione non inviata e restituisce
  `{ state: 'reconcile', batch }` invece di ripiegare su una scrittura non
  protetta). Dopo una risposta persa, riconcilia tramite
  `OmnitronInfra.storageStatus` prima di liquidare o inviare nuovamente.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — calcola la riserva per singolo filesystem
  (1/64 della capacità limitata tra 1 e 8 GiB) e il margine di scrittura MinIO
  (soglia minima dell'1% più 1 GiB per parti di dimensione sconosciuta oppure
  `2x` per parti di dimensione nota). **Containers → Check space** in Console e
  `omnitron doctor --volumes-only` leggono questi stessi margini.

### Job di storage attendibili e journal locale delimitato {#trusted-storage-jobs}

Per gli scheduler attendibili che devono sopravvivere agli arresti anomali dei
worker senza eseguire due volte le operazioni o rilasciare prematuramente la
capacità prenotata, abbina `openStorageJournal` a `bindStorageJob` (consulta
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **Fissaggio delle policy (`StorageJobPolicy`)**: fissa `project`, `stack`,
  `job`, `expectedOwner`, fino a `32` destinazioni univoche `(service, role)`
  (`role` in `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId`
  esadecimale a 64 caratteri, `startedAt`, `mount` assoluto, `maxBytes` positivo)
  e `maxScratchBytes` opzionale. Qualsiasi pin `'postgres-data'` richiede un pin
  `'postgres-wal'` corrispondente per lo stesso `service` (e viceversa).
- **Invarianti del runtime e del filesystem (`openStorageJournal`)**: carica
  `node:sqlite` in modo lazy e richiede **POSIX + `node:sqlite` con
  `enableDefensive` e `StatementSync.prototype.iterate`** (baseline testata:
  **Node.js 24.13.0**). Il percorso del journal deve essere un percorso canonico
  privo di symlink all'interno di una directory `0700` di proprietà di
  `process.getuid()`, con un file a singolo collegamento `0600` (`umask 077`
  consigliato) e una `integrityKey` stabile da 32 byte archiviata al di fuori di
  SQLite (azzerata alla chiamata di `close()`). Passa `create: true` **una sola
  volta** durante il provisioning e omettilo nei normali avvii. Tutti i metadati
  e i record per slot hanno padding a lunghezza fissa e sono sigillati con
  HMAC-SHA256, così gli aggiornamenti terminali non fanno mai crescere il
  database a capacità piena e nessun ID aziendale, proprietario, mount o hash in
  chiaro compare su disco.
- **Capacità delimitata (`StorageJournalFullError`)**: `maxEntries` ha come
  valore predefinito `1024` ID nell'arco del ciclo di vita (incluse le voci
  liquidate e quelle annullate tramite rollback). `store.capacity()` restituisce
  `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`
  — con `maxEntries = 1024`, `maxDatabaseBytes` è `8.25 MiB`
  (`(maxEntries + 32) * 8192`), `settlementReserveBytes` è `17.5 MiB`
  (`2 * maxDatabaseBytes + 1 MiB`) e `quotaBytes` è `25.75 MiB`. L'esaurimento
  del budget di ID o della quota del filesystem genera
  `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Esecuzione rispetto al ripristino**: chiama `store.approve(approval)` solo
  per un'operazione autorizzata mai vista in precedenza, salva in modo
  persistente la `StorageJobKey` restituita ed esegui `jobs.run(key.id)`.
  `run(id)` utilizza `observedSettlement: true`, verifica il proprietario
  corrente e la ricevuta prima di consumare l'unico diritto durevole alla
  liquidazione (preservando l'idoneità alla liquidazione se l'accesso scade
  durante la lettura finale della ricevuta) e restituisce
  `{ state: 'reconcile', batch }` in caso di qualsiasi esito incerto. Dopo un
  riavvio, riapri il journal senza `create: true`, verifica
  `store.matchesApproval(reconstructed, savedKey)` e chiama
  `jobs.reconcile(savedKey.id)` — `reconcile` non prenota, non invia, non esegue
  mai nuovo lavoro e non chiama mai `approve()`.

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

Durante la migrazione di uno stack da un'infrastruttura legacy gestita dall'host
(`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings`
(`omnitron retained-bindings`) viene eseguito sul socket Unix locale come
protocollo custode esplicito tramite sigillatura bilaterale Ed25519 + X25519
ECDH-ES/A256GCM:

| Comando | Effetto |
| ------- | ------- |
| `omnitron retained-bindings identity` | Stampa l'identità della chiave pubblica del custode per la sigillatura bilaterale |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approva un ticket di binding legacy revisionato rispetto al suo digest esatto della dichiarazione |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sigilla o applica una capsula di binding approvata a un nuovo file di output |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoca un ticket di binding approvato in precedenza |

## Interfaccia CLI {#cli-surface}

| Comando | Effetto |
| ------- | ------- |
| `omnitron infra up` | Esegue il provisioning di tutta l'infrastruttura |
| `omnitron infra down` | Arresta e rimuove i container standalone di proprietà tramite i rispettivi ID Docker osservati. I loro volumi vengono mantenuti. Il flag legacy `--volumes` restituisce un errore. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario dell'host locale oppure container osservati e configurazione dello stack selezionato |
| `omnitron infra logs [service] [-f] [-n N]` | Mostra in coda i log dei container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale oppure esegue una query SQL una sola volta. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale oppure esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--dry-run]` | Risolve ed esegue gli script di migrazione dei pacchetti del workspace in ordine di dipendenza. Usa `--dry-run` per ispezionare i pacchetti. |
| `omnitron infra reset --yes` | Ricrea i container standalone di proprietà riutilizzando i volumi esistenti. |

Quando più stack hanno lo stesso servizio su un singolo host, seleziona
esplicitamente lo stack proprietario. La CLI confronta le etichette di progetto
e stack e apre per ID il container ispezionato. L'assenza di un database
applicativo con scope definito termina il comando con un errore. Per uno stack
remoto, apri un terminale sul relativo nodo ed esegui lì il comando.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Riferimento completo: [CLI / Infrastruttura](./cli.md#infrastructure).

## Modalità di guasto {#failure-modes}

| Sintomo | Causa | Soluzione |
| ------- | ----- | --------- |
| App bloccata su "waiting for infrastructure" | Servizio critico non integro o in timeout | Esegui `omnitron infra status` per verificare; aumenta `startupTimeout` |
| `omnitron infra up` segnala un conflitto di porte | Due stack competono per la stessa porta | Usa `portOffsets` nelle impostazioni dello stack |
| Il reconciler continua a ricreare un container | Immagine modificata ma cache obsoleta | Esegui `docker pull` o `omnitron infra reset` |
| Variabili d'ambiente fantasma nell'app | Vecchia dichiarazione del servizio non ripulita | Il phantom janitor gestisce la pulizia automaticamente; riesegui dopo la finestra di conservazione |
| L'health check ha successo ma l'app non riesce a connettersi | Firewall di rete / mancata corrispondenza della rete Docker | Verifica che il container sia sulla rete corretta; controlla `omnitron infra logs <service>` |

## Anti-pattern {#anti-patterns}

- **Hardcoding di `DATABASE_URL` nel codice dell'app.** L'intero scopo
  del sottosistema è iniettarla. Leggi `process.env.DATABASE_URL`.
- **Omettere `critical: true` sui servizi essenziali.** Senza di esso,
  l'app si avvia prima che il database sia pronto e va in crash
  bruscamente. Il valore predefinito è `true`; lascialo invariato.
- **Condividere un'istanza `redis` tra dev e staging senza offset
  del DB.** I keyspace entrano in collisione. Usa `portOffsets` e
  `redisDbOffset`.
- **Usare il reset del container per svuotare un database.** Il reset conserva i volumi con nome. Usa la procedura di manutenzione revisionata del database stesso per modificarne il contenuto.
- **Incorporare i segreti come valori letterali nei template delle variabili d'ambiente.** Usa il
  template `${secret:X}`; il daemon decifra al momento dell'iniezione.
- **Aggirare il resolver scrivendo Docker Compose a mano.**
  Le divergenze rispetto a `omnitron.config.ts` causano thrashing del reconciler.

## Verifica di idoneità prima del provisioning {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` o **Stacks → Diagnose** prima di
avviare un ambiente. Si tratta di un'osservazione, non di un'esecuzione dry-run degli
hook dell'applicazione. Risolve il piano dell'infrastruttura locale usando lo stesso
resolver del provisioning, senza riservare porte né registrare un nuovo owner.

I requisiti di database e bucket dedotti automaticamente sopravvivono agli override espliciti
di porte o credenziali. Dichiarazioni in conflitto per lo stesso container rifiutano
il piano invece di scegliere silenziosamente la specifica della prima applicazione.
Un preset di servizio non valido fa fallire la risoluzione invece di ripiegare su un diverso
piano legacy. Consulta i [report di idoneità della Console](./console.md#stacks) per la copertura e
i [codici di uscita della CLI](./cli.md#stack-management) per l'automazione.

## Vedi anche {#see-also}

- [Configurazione](./configuration.md) — dove risiede `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Riferimento dei servizi](./services-reference.md) — metodi di `OmnitronInfra`
- [Architettura](./architecture.md#infrastructure-subsystem) — dove si colloca questo sottosistema
