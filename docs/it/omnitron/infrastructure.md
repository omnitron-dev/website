---
sidebar_position: 8
id: "it/omnitron/infrastructure"
slug: "/it/docs/omnitron/infrastructure"
title: "Infrastruttura"
description: "Provisioning dichiarativo di Postgres / Redis / S3 / container personalizzati."
locale: "it"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "34ff68b3955845f2"
---

# Infrastruttura {#infrastructure}

Omnitron tratta l'infrastruttura come **dipendenze dichiarative delle
tue app**. Un'app dichiara ciò di cui ha bisogno (un database Postgres,
un'istanza Redis, un daemon blockchain personalizzato, qualsiasi cosa). Lo
stack proprietario effettua il provisioning dei servizi mancanti, risolve i parametri di connessione e
li inietta all'avvio dell'app. Un'allocazione su nodo o uno stack gestito esternamente utilizza
impostazioni di connessione esplicite senza effettuare il provisioning di un'altra copia di tali servizi.

Usa lo [spazio di lavoro della topologia](./topology.md) per ispezionare posizionamenti e binding.
La riparazione cross-node, il posizionamento basato sulle risorse e il ripristino dei dati seguono il
[design del control plane](./resilient-control-plane.md); il solo provisioning di un container
non implementa tali garanzie.

Verificato rispetto a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servizio orchestratore
- `service-resolver.ts` — sceglie il provider corretto per ciascuno stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — ciclo di vita per singolo stack
- `server-registry.ts` — registro delle connessioni bare-metal
- `config-normalizer.ts` — validazione dello schema
- `host-ingress.service.ts` — ciclo di vita dell'ingress host condiviso
- `host-ingress-config.ts` — configurazione del gateway host
- `infrastructure-gate.ts` — barriera di readiness (blocca l'avvio dell'app finché le dipendenze non sono healthy)
- `phantom-endpoint-janitor.ts` — pulizia delle risoluzioni obsolete
- `presets/` — preset integrati (postgres, redis, minio, openresty, tor)
- `runtime/` — contratti runtime dei provider
- `types.ts` — tipi pubblici
:::

## Due livelli di dichiarazione {#two-layers-of-declaration}

| Livello | Cosa dichiari | Dove |
| ----- | ---------------- | ----- |
| **Ecosistema** | Quali servizi esistono per l'intero progetto | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Di cosa ha bisogno questa specifica app | `config/default.json` → `omnitron: { ... }` |

Il livello ecosistema afferma "eseguiamo Postgres sulla porta 5432 con questi
database"; il livello app afferma "ho bisogno di accedere al database `main`
con queste variabili d'ambiente". Il resolver collega i due
livelli.

## Proprietà dell'infrastruttura {#infrastructure-ownership}

La rilevazione delle dipendenze risponde alla domanda su ciò di cui un'applicazione ha bisogno. Non concede a ogni
nodo il permesso di effettuare il provisioning di quella dipendenza o di eseguirne le migrazioni. Il campo
`infrastructureOwnership` di uno stack dichiara tale responsabilità:

| Modalità | Responsabilità |
| --- | --- |
| `stack` (predefinita) | Lo stack unisce i requisiti rilevati con le dichiarazioni di infrastruttura, effettua il provisioning dei servizi e gestisce le relative migrazioni |
| `controller` | Un'allocazione locale su nodo generata avvia le applicazioni usando le impostazioni di connessione fornite dal controller; il suo campo `managedOrigin` identifica il progetto/stack di origine |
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

Il controller rimane responsabile dell'infrastruttura dello stack di origine. Il riavvio
della relativa allocazione su nodo non deve reinterpretare i requisiti dell'applicazione come nuovi
container `sample/deployed`, sostituire gli endpoint predefiniti di database/Redis o rieseguire
le migrazioni. L'allocazione generata conserva la configurazione risolta dell'applicazione
e il suo binding esplicito alla sorgente. Ciò regola le fasi di provisioning e migrazione
di Omnitron; gli hook di avvio di proprietà dell'applicazione continuano a seguire la configurazione
dell'applicazione stessa e devono rispettare la medesima politica di proprietà.

Le modalità non proprietarie si applicano solo alle allocazioni locali delle applicazioni, non allo stack
remoto/cluster del controller. Rifiutano le dichiarazioni di infrastruttura a livello di stack e
`serviceOverrides`, e ignorano i valori predefiniti dell'ecosistema appartenenti ad altri stack;
fornisci esplicitamente le connessioni dell'applicazione. Uno stack proprietario
può comunque utilizzare override esterni per singolo servizio quando solo alcune dipendenze
sono esterne. La diagnostica sulla proprietà distingue questi casi da un daemon Docker non
disponibile. La readiness esterna rimane **sconosciuta** finché la raggiungibilità dell'endpoint,
le credenziali e lo schema non vengono verificati tramite controlli appropriati; saltare il provisioning
non prova che un database sia pronto.

Un aggiornamento della proprietà può rilasciare monitor in-process obsoleti quando uno stack diventa
non proprietario. Non arresta né rimuove container, non altera volumi e non esegue migrazioni.
Un'allocazione legacy con `managedOrigin` ma senza una modalità di proprietà esplicita fallisce
in modo sicuro (fail closed) fino alla migrazione. Una configurazione generata precedente senza binding non può essere identificata
dal nome; richiede un binding alla sorgente verificato e un runtime compatibile. Il nuovo
generatore non corregge retroattivamente i nodi già in esecuzione.

Anche un arresto per manutenzione con `--keep-infrastructure` conserva una politica di
preservazione durevole. L'avvio con preservazione verificato ricontrolla le risorse native
esistenti senza effettuare il provisioning né rieseguire setup e migrazioni. Gli avvii semplici
e l'avvio automatico non possono aggirare tale politica. Segui la [revisione dell'avvio con preservazione](./cli.md#restart-with-preserved-infrastructure)
quando ripristini la release mantenuta; scegli una riconciliazione verificata separatamente
solo quando tali modifiche sono intenzionali.

## La readiness include la configurazione obbligatoria dei servizi {#readiness-includes-required-service-setup}

Un container in esecuzione, una sonda di integrità nativa riuscita e una configurazione del servizio completata
sono fatti distinti. Omnitron li traccia tutti e tre. Un preset con `postProvision` deve
terminare correttamente prima che l'infrastruttura diventi pronta. La creazione del database PostgreSQL
con le relative estensioni richieste e la creazione del bucket MinIO con l'accesso anonimo
disabilitato sono configurazioni obbligatorie. Un successo parziale non consente allo stack di segnalarsi
come pronto; la diagnostica identifica la dichiarazione fallita.

Usa `omnitron infra status --stack <project>/<stack>` o `omnitron stack status
<project> <stack>` per vedere lo stato e il motivo della configurazione. Console mostra le stesse informazioni
in Containers e nell'infrastruttura dello stack. La colonna dello stato Docker continua a riportare il risultato della
sonda nativa; può mostrare `healthy` accanto a una configurazione fallita. `pending` indica che la configurazione non
è stata completata, `ready` conferma il completamento per la generazione di container osservata
e `failed` include il relativo motivo. L'assenza di un'osservazione della configurazione è **non verificata**;
un daemon precedente o un elenco solo nativo non possono dimostrare che la configurazione sia riuscita. Quando il
daemon locale non è disponibile, il comando `infra status` senza ambito etichetta i dati come esclusivamente nativi.

Senza `--stack`, l'inventario copre questa macchina. Con `--stack example/dev`,
il controller risolve il progetto pubblico e lo stack, quindi seleziona i container locali
tramite le rispettive etichette di proprietà registrate. Per uno stack remoto o su cluster la risposta
proviene dai relativi nodi. Un nodo che segnala zero servizi viene identificato separatamente
da uno che non ha segnalato il proprio inventario. Una copertura per nodo incompleta restituisce
un codice di uscita diverso da zero e preserva le righe provenienti dai nodi che rispondono. Se il controller
non riesce a risolvere lo stack richiesto, il comando segnala il fallimento.

Una configurazione fallita viene ritentata con backoff limitato finché lo stato di integrità nativo lo consente. Ciò
non riavvia un container altrimenti sano. Una nuova identità del container, un nuovo tempo di riavvio
o dichiarazioni di configurazione modificate invalidano la conferma precedente. Il passaggio di consegne del backend
preserva le osservazioni; il polling nativo non può cancellare una configurazione fallita. Un
backend precedente non applica queste nuove diagnostiche di configurazione dopo un rollback.

Gli hook dei preset personalizzati devono essere idempotenti e lanciare un'eccezione al fallimento di qualsiasi passaggio obbligatorio.
Le estensioni PostgreSQL devono esistere nell'immagine selezionata. I nuovi tentativi di configurazione MinIO ripristinano
`anonymous=none` anche per un bucket creato da una configurazione precedente. Gli errori di configurazione
utilizzano la diagnostica Titan e oscurano le credenziali note del servizio prima di troncare il testo.
Un risultato di readiness dell'infrastruttura non attesta le migrazioni dello schema applicativo,
i servizi esterni né la salute end-to-end dell'applicazione; questi dispongono di controlli separati.

Il controllo di regressione nativo `node test/runtime/preset-readiness.mjs dist` (da
`apps/omnitron` dopo la compilazione) richiede immagini preset di PostgreSQL e MinIO presenti in cache.
Crea solo container privati senza rete né porte pubblicate, con
CPU/memoria limitate e dati in memoria, rimuovendo poi esattamente quei container.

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

- **Forma abbreviata per preset** — `{ preset: 'postgres', config?: {...} }`. Il
  registro dei preset la espande in un `IServiceRequirement` completo.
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
`services: { ... }` è d'ora in avanti la forma canonica.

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

### Forme abbreviate booleane {#shorthand-booleans}

| Dichiarazione | Effetto |
| ----------- | ------ |
| `"database": true` | Crea automaticamente un database per questa app nel Postgres condiviso; inietta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Suggerimento di dialetto (l'architettura dei preset supporta alternative; oggi solo `postgres` è integrato) |
| `"redis": true` | Assegna automaticamente un indice di DB Redis nel container Redis condiviso; inietta `REDIS_URL` |
| `"s3": true` | Bucket predefinito sul MinIO condiviso (compilato dal Dockerfile MinIO fornito, salvo pin tramite `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nome e quota |

`database.dedicated` e `redis.dedicated` esistono nell'interfaccia TypeScript for future compatibility... Wait — translating cleanly:
`database.dedicated` e `redis.dedicated` esistono nell'interfaccia TypeScript per compatibilità futura ma **non vengono letti** dal resolver — ogni app in uno stack condivide un container PostgreSQL (database separati) e un container Redis (indici di DB separati). Usa uno stack separato oppure un host esplicito `serviceOverrides.external` quando un'app richiede un server isolato.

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

### Template delle variabili d'ambiente {#env-variable-templating}

I valori di `env` supportano tre segnaposto di template:

| Template | Risolve in |
| -------- | ----------- |
| `${host}` | Hostname / IP risolto dal provisioner |
| `${port:<name>}` | Porta risolta per la porta con nome specificato |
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

`networkMode` consente a una singola dichiarazione di effettuare il provisioning in modo diverso per ciascun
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

Formato di `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — disabilita il provisioning e punta a un
  server esistente.
- `docker: { ... }` — sovrascrive la configurazione Docker.
- `bareMetal: { ... }` — sovrascrive la configurazione bare-metal.
- `startupTimeout?: number` — sovrascrive il timeout di readiness all'avvio (ms).
- `disabled: true` — salta completamente questo servizio per questo stack.

Gli override possono anche essere delimitati per singola app usando chiavi `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker è l'opzione predefinita per gli stack `dev` / `test`. Il provider:

1. Esegue il pull dell'immagine (se non è disponibile localmente).
2. Crea la rete dei container se mancante.
3. Avvia il container con porte, volumi e variabili d'ambiente dichiarati.
4. Interroga periodicamente l'healthcheck di Docker finché non risulta integro (o fino a `startupTimeout`).
5. Riporta `ContainerState` al resolver.

Il ciclo di vita dei container è riconciliato: il provider verifica
periodicamente che i servizi dichiarati corrispondano ai container in
esecuzione. I container che presentano derive vengono riavviati; quelli orfani
vengono rimossi.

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
e le variabili d'ambiente del container sono definite in `environment` (non `env`).
Non esiste alcun campo `privileged` o `capabilities`.

### Limiti delle risorse del container {#container-resource-limits}

`docker.resources` si applica ai container di servizio e alle applicazioni Docker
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
una reservation di RAM positivo deve essere di almeno 6 MiB; una reservation non
può superare un limite rigido diverso da zero. La reservation è un obiettivo
flessibile (soft target), non un tetto rigido. Impostare memoria o CPU a zero
rimuove tale limite; non configura lo swap. I valori di CPU devono essere finiti,
non negativi ed esattamente rappresentabili in nano CPU. Una dimensione della
memoria condivisa pari a zero seleziona il valore predefinito di Docker. Il campo
di primo livello `docker.shmSize`, se presente, sovrascrive
`docker.resources.shmSize`.

La validazione viene eseguita prima di creare reti, volumi o container. Dopo la
creazione, Omnitron controlla l'effettivo `HostConfig` di Docker, incluse le
sovrascritture della quota CPU; la sola etichetta della specifica desiderata non
dimostra che i limiti siano effettivamente applicati. La stessa osservazione
partecipa alla riconciliazione dell'infrastruttura e all'adozione durante
l'handoff.

**Deployment esistenti:** le versioni precedenti potevano conservare le
dichiarazioni delle risorse senza passarle a Docker. La riconciliazione segnala
ora tali container come bisognosi di ricreazione, inclusi i servizi stateful.
Ispeziona il piano, i volumi con nome, i pin delle immagini e i limiti effettivi
prima di una finestra di manutenzione. Un handoff del backend deve rifiutare
un'infrastruttura non corrispondente anziché accettarla silenziosamente; quando è
richiesta la ricreazione, sono previsti ID di container sostitutivi. I volumi
con nome esistenti vengono riutilizzati, ma la sostituzione del container
interrompe il servizio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

I volumi con nome vengono creati su richiesta e sopravvivono ai riavvii del
container. I bind mount leggono letteralmente dai percorsi dell'host.

## Provider bare-metal {#bare-metal-provider}

Per gli stack `prod` (o ovunque non si desideri usare Docker), dichiara gli hint
di provisioning bare-metal. Questi indicano a Omnitron come installare,
individuare e validare il servizio sull'host di destinazione:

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

Per un host esterno non gestito direttamente, è preferibile usare un
`serviceOverride` di stack con `external: { host, ports }` (vedi sotto): in
questo modo il provisioning viene disabilitato e viene configurato solo il
collegamento.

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

Qui non è presente alcun livello di service discovery (nessun provider `consul`
/ `k8s`): la configurazione bare-metal descrive l'installazione e il layout su
disco. Gli endpoint esterni attivi vengono collegati tramite
`serviceOverrides.external`.

### Tracciamento dei pacchetti dell'host {#tracking-host-packages}

Dichiara le dipendenze dell'host nella variante bare-metal che le utilizza. Ad esempio, un servizio che usa un proxy Tor di sistema può tracciare la release stabile per la distribuzione dell'host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Il repository HTTPS opzionale seleziona il relativo canale binario `<VERSION_CODENAME>/main`. Configuralo sul nodo con una chiave `Signed-By` con ambito delimitato. Senza un repository, la policy APT dell'host seleziona il pacchetto candidato. Una dipendenza systemd come `Requires=tor@default.service` definisce l'ordine dei servizi e non impone alcun vincolo sulla versione del pacchetto.

`omnitron infra inspect <project>/<stack>` legge gli indici locali e riporta le versioni installate e candidate, i pacchetti in hold e le discrepanze di sorgente. Gli amministratori possono consultare le stesse evidenze in Console sotto **Stacks → Diagnose → Inspect hosts**. Il provisioning dello stack aggiorna gli elenchi dei pacchetti in una directory di stato APT privata e non privilegiata `0700` prima di risolvere le versioni. L'anteprima elenca eventuali nuove dipendenze transitive. Il provisioning ricontrolla la selezione e rifiuta rimozioni, downgrade, modifiche ad altri pacchetti installati o variazioni nell'insieme delle dipendenze. Gli script dei manutentori dei pacchetti possono riavviare i servizi, quindi pianifica e verifica un aggiornamento dal vivo in una finestra di manutenzione. I controlli sui pacchetti vengono eseguiti durante l'ispezione e il provisioning. Configura una manutenzione programmata delle patch sull'host quando hai bisogno di aggiornamenti tra un deployment e l'altro.

Per i servizi bare-metal distribuiti come archivi verificati anziché come pacchetti della distribuzione, dichiara `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` per architettura con `url`, `sha256` e l'opzionale `directory`). Il provisioning verifica il digest dell'archivio ed estrae gli eseguibili in `/opt/omnitron/binaries/<name>/<version>` utilizzando il verificatore Python 3.9+ dell'host.

Il preset Docker `tor` ha un ciclo di vita dei pacchetti separato. Il suo entrypoint Alpine 3.24 risolve Tor dal ramo stabile all'avvio, anche quando il container dispone già di un pacchetto installato. I processi in esecuzione mantengono i binari correnti fino al riavvio. Ispeziona separatamente il proxy di sistema e il gateway onion.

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

`omnitron infra status` / `omnitron infra ps` stampano queste informazioni.

Lo stato di salute rappresenta una sonda Docker attiva solo mentre il container è
`running`. Un container arrestato, in pausa o in fase di riavvio riporta il
proprio stato del ciclo di vita e `health: none`; la sonda salvata da Docker
nella sua esecuzione precedente non viene riutilizzata come verdetto corrente.
`startedAt` e `healthCheck` (`{ completedAt, exitCode }`) vengono popolati su
`IStackInfraStatus['services'][name]` solo quando il container è `running`,
`exitCode` è un intero sicuro e il confronto con precisione al nanosecondo
conferma `completedAt >= startedAt`: le sonde provenienti da una incarnazione
precedente del container vengono scartate anche all'interno dello stesso
millisecondo. `healthCheck` costituisce un metadato diagnostico per l'ultima
sonda nativa completata (distinto dallo stato aggregato `health`, e può
ripetersi tra i vari polling finché non viene completata una sonda più
recente). L'ammissione della preservazione e `doctor` (`infra.health-probe`)
impongono sonde native recenti: la stringa aggregata `healthy` di Docker non è
più sufficiente se l'ultima sonda completata per l'attuale coppia
`(containerId, startedAt)` è mancante, obsoleta (più vecchia di 60 secondi per
impostazione predefinita oppure `interval + timeout`) o fallita (`exitCode !== 0`
o `failingStreak > 0`); il controllo preliminare della preservazione blocca
l'operazione con `probe-unverified`. Gli errori di uscita, gli OOM kill e le
relative cause rimangono disponibili in `error`. La stessa rilevazione alimenta
CLI, Console (**Not ready**) e topologia.

Dopo un riavvio locale del demone Docker, i container mantenuti con policy
`always`/`unless-stopped` terminati con codice di uscita `255` vengono
ripristinati automaticamente quando un container fratello si è riavviato entro
due minuti, e un gateway di checkout ricaricato verifica i propri alberi montati
e i byte Lua rispetto ai worker sostitutivi (usa `omnitron stack revalidate
--checkout-restart` o `xec update revalidate` per collegare i backend più
vecchi).

## Ciclo di riconciliazione {#reconcile-loop}

All'interno del daemon viene eseguito un reconciler periodico:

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

Il reconciler viene eseguito ogni 30 s, oltre che su richiesta (`omnitron infra up` /
`infra down`).

### Applicazione delle dichiarazioni modificate {#applying-changed-declarations}

Dopo aver riletto la configurazione di un progetto, l'avvio del relativo stack
arrestato o in stato di errore risolve nuovamente la dichiarazione di infrastruttura
corrente. Il manager locale e il nodo ricevente applicano questo piano attraverso
lo stesso percorso di provisioning. Un observer esistente viene riutilizzato; la
sua prima dichiarazione non è una cache permanente. L'avvio di uno stack già in
esecuzione rimane idempotente e non distribuisce le modifiche di configurazione.

La modifica di un'immagine, dell'ambiente, di un mount, di un comando o di un
health check nativo segue la normale riconciliazione delle specifiche. Vengono
ricreati solo i container interessati; i servizi invariati mantengono le proprie
identità native. I volumi con nome restano invariati. La modifica della configurazione
di un database o di un bucket invalida il precedente risultato di readiness anche
se la specifica del container non è cambiata, e la configurazione richiesta deve
andare nuovamente a buon fine. La sostituzione di un container può interrompere il
servizio interessato: pianifica tale interruzione e verifica la compatibilità di
dati e schema prima di applicare una dichiarazione modificata.

Il candidato completo viene risolto prima di sostituire la definizione precedente.
Le precedenti scansioni di health, la riconciliazione nativa e la pulizia degli
endpoint vengono completate prima. Operazioni concorrenti di provisioning, arresto,
aggiornamento dell'ownership o passaggio di consegne tra backend non possono
confermare silenziosamente un'operazione in conflitto per lo stesso stack. Un
tentativo fallito conserva l'observer e lo stato desiderato accettato ai fini della
diagnosi e di un nuovo tentativo. Una risoluzione non valida lascia intatta la
definizione precedente.

La rimozione di una dichiarazione rilascia il relativo observer; **non** elimina
quel container né i suoi dati. La rimozione esplicita richiede comunque il normale
percorso di arresto sottoposto a revisione per le risorse di proprietà dello stack.
Anche l'aggiornamento dell'ownership di solo monitoraggio rimane separato: non può
modificare la specifica di un container mantenuto.

Esegui `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
da `apps/omnitron` dopo la compilazione per verificare la riconfigurazione nativa,
il retry idempotente e l'arresto/avvio sottoposto a revisione con un sentinella su
volume mantenuto. La fixture utilizza due container isolati basati sull'immagine
`alpine:3.24` in cache, non pubblica porte e al termine della verifica rimuove
esclusivamente i propri container e il volume temporaneo.

### Un container che hai arrestato si riavvia {#a-container-you-stopped-comes-back}

Questo è il comportamento che gli operatori incontrano per primo ed è facile
scambiarlo per qualcos'altro. **Un servizio dichiarato che non è in esecuzione
viene avviato nuovamente entro un tick** — fino a 30 secondi dopo averlo fermato,
`docker stop` sembra annullato. Il daemon registra nei log
`Service not running — auto-restarting`.

È utile saperlo prima di provare a riprodurre un'interruzione sull'infrastruttura:
`docker stop sample-dev-redis` dura solo fino al successivo tick di riconciliazione,
invece di mantenere il servizio fermo. Il `RestartCount` del container rimane `0`
— non è stato Docker a riavviarlo — mentre `StartedAt` avanza, ed è così che si
distingue questo comportamento da una restart policy di Docker. Per mantenere fermo
un servizio, arrestalo tramite `omnitron infra down` (che rappresenta un'intenzione
dichiarata, non una deriva corretta dal reconciler), oppure avvia un container usa
e getta non gestito dal daemon.

### Quando smette di riprovare {#when-it-stops-trying}

Un riavvio fallito entra in backoff esponenziale: 30 secondi, raddoppiando fino a
un massimo di 15 minuti. Il ripristino di un container in esecuzione in stato
**unhealthy** utilizza lo stesso ritardo e conteggia ogni tentativo di ricreazione,
inclusa una creazione riuscita il cui nuovo container non sia ancora diventato
healthy. Lo stato `starting`, uno stato di health sconosciuto e una chiamata di
creazione riuscita non attestano il ripristino. Un container in esecuzione osservato
come `healthy` (o che non dichiara alcuna sonda nativa), senza alcun setup
obbligatorio fallito, azzera il ritardo. Il backoff rimane visibile nel log
diagnostico del daemon.

Il ripristino di un container unhealthy richiede tutte le condizioni seguenti:

- Distinte sonde Docker completate e fallite per lo stesso ID completo del container
  e lo stesso `StartedAt`; la rilettura di un risultato in cache non conta come un
  ulteriore fallimento.
- Almeno 60 secondi dalla prima osservazione valida di quella istanza unhealthy,
  con un nuovo fallimento alla scadenza o successivamente.
- Un'ultima sonda non più vecchia di 60 secondi, non datata nel futuro né antecedente
  all'avvio corrente del container. Evidenze native mancanti o non valide lasciano
  il container al suo posto e registrano nei log il motivo per cui il ripristino è
  in attesa.
- Un ritardo di retry scaduto e una nuova ispezione nativa immediatamente prima della
  rimozione. Un container ripristinato, riavviato o sostituito annulla tale decisione.

Lo stato `restarting` proprio di Docker viene lasciato alla sua restart policy
nativa. Il ripristino automatico dello stato di health e il provisioning ordinario
utilizzano lo stesso lock di mutazione per container, ed entrambi vengono completati
prima del passaggio di consegne dell'ownership di monitoraggio. Può essere rimosso
solo l'esatto ID nativo con le etichette di allocazione Omnitron corrispondenti.
L'output del comando della sonda è escluso da `healthCheck`; i metadati contengono
soltanto l'ora di completamento e l'exit code, in modo che l'output del comando non
possa trapelare attraverso questo campo diagnostico.

Il passaggio di consegne tra backend conserva le evidenze native dei fallimenti e
i ritardi di retry. L'importazione di uno snapshot precedente avvia una nuova
finestra di conferma: i conteggi storici dei poll non possono dimostrare fallimenti
distinti. Un rollback a un backend precedente ripristina la policy di ripristino
di quella versione; non mantiene le garanzie di sicurezza più recenti.

Per verificare i timestamp reali delle sonde Docker e il periodo di tolleranza
trascorso, esegui `node test/runtime/native-health-recovery.mjs dist` da
`apps/omnitron` dopo la compilazione. Il test utilizza un'immagine `alpine:3.24`
in cache in un singolo container usa e getta con 0,25 CPU, 32 MiB di memoria, senza
rete, porte o volumi. Osserva il fallimento effettivo e il ripristino per almeno 60
secondi, quindi rimuove solo il proprio container.

## Pulizia degli endpoint fantasma {#phantom-endpoint-janitor}

Le app che vanno in crash o vengono rimosse lasciano nello state store iniezioni
di variabili d'ambiente obsolete. Il processo di pulizia (phantom janitor) le rimuove:

- Endpoint referenziati solo da app rimosse → contrassegnati come phantom.
- Gli endpoint phantom più vecchi della finestra di conservazione vengono eliminati
  dallo state store.
- I container Docker sottostanti non vengono rimossi a meno che non venga richiesto
  esplicitamente (l'operatore potrebbe voler conservare i dati).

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

La stringa prima di `:` è il nome logico usato nei template; `{ secret: 'X' }` fa
riferimento a una chiave nello store cifrato dei segreti del daemon
(`omnitron secret set X ...`). I segreti vengono risolti **al momento dell'iniezione**
— non vengono mai scritti su disco.

## Health check per servizio {#health-checks-per-service}

Un health check è una singola coppia discriminata `{ type, target }`, non un
insieme di blocchi di sonda annidati:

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

Quattro tipi di sonda — `http`, `tcp`, `command` e `jsonrpc` (per daemon JSON-RPC
2.0 e nodi RPC). Il gate dell'infrastruttura li utilizza per decidere quando
sbloccare l'avvio delle app dipendenti.

### Sonde JSON-RPC limitate e account privati per le sonde {#bounded-jsonrpc-probes}

Gli health check JSON-RPC mantengono il loro comando `CMD-SHELL` e il
`containerSpecHash` esistenti, a meno che non si abiliti `boundedProbe: true` (un
`docker.healthCheck` esplicito ha sempre la precedenza). Attivare o disattivare
`boundedProbe` modifica l'health check Docker immutabile e richiede la sostituzione
del container sottoposta a revisione in entrambe le direzioni
(`--infrastructure preserve` rifiuta le discrepanze di specifica):

- **Timeout allocati e flag `curl` sicuri:** Richiede un `timeout` esterno Docker
  `>= 2ms` (predefinito `'10s'`). Omnitron assegna un budget al tempo totale di
  trasferimento pari all'80% del timeout Docker e al timeout di connessione pari alla
  metà di tale valore fino a un massimo di `2s` (minimo `1ms`; ad esempio, `10s` →
  `2s` per la connessione, `8s` per `--max-time`) ed esegue
  `curl -q -sf --globoff --noproxy '*'` (disabilitando `.curlrc`, proxy e URL
  globbing). Senza `requireResult`, sostituisce la shell esterna con
  `exec curl ... --output /dev/null`.
- **Validazione rigorosa JSON-RPC 2.0 (`requireResult: true`):** Richiede
  `boundedProbe: true`, `curl` 8.4+ e `jq` all'interno del container. Limita la
  dimensione della risposta con `--max-filesize 65536` (64 KiB) e verifica che
  curl termini con `0`, HTTP `200` e un singolo oggetto JSON-RPC 2.0
  (`jsonrpc == "2.0"`, `id == "health"`, nessun campo `error`, `has("result")`,
  `.result != null` — `false` e `0` sono validi — e numeri finiti). L'assenza di
  `jq` fa fallire la sonda; il corpo della risposta e gli errori di parsing vengono
  scartati in modo che l'output della sonda non possa trapelare.
- **Credenziali della sonda gestite tramite vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Effettua il provisioning o la rotazione delle credenziali con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  che scrive `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in una
  directory `0700`). Monta la **directory padre** in sola lettura (`readonly: true`,
  mai un bind diretto sul file, che bloccherebbe il vecchio inode durante le
  rotazioni atomiche) in `docker.volumes`, quindi imposta
  `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`,
  `boundedProbe: true` e ometti `auth` inline. I daemon autenticati tramite cookie
  richiedono un `command` personalizzato o `docker.healthCheck`.

## Integrazione dell'API gateway {#api-gateway-integration}

Quando `gateway` è configurato (preset o personalizzato), Omnitron materializza
una configurazione OpenResty a partire dalla tua `configDir` insieme alle mappe
degli upstream generate automaticamente (prodotte da `gateway-render.ts` e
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
configurazione nginx scritta dall'operatore debba cambiare — la mappa degli
upstream generata punta sempre alla posizione corrente. Imposta
`GATEWAY_UPSTREAM_TRANSPORT=unix` quando instradi verso socket di dominio Unix
locali; Omnitron apre regole condizionali sul firewall TCP dell'host solo quando
gli upstream TCP le richiedono.

## Ingress pubblico gestito dall'host {#host-owned-public-ingress}

Per gli host Linux di produzione multi-tenant, `OmnitronInfra` gestisce un unico
container OpenResty pubblico in modo indipendente dagli stack applicativi e dai
riavvii del demone. Esso utilizza etichette dedicate `omnitron.host-ingress.*`
e omette intenzionalmente `omnitron.managed`, nonché le etichette di progetto e
stack, in modo che le dismissioni degli stack e i normali `infra down` non lo
selezionino mai. Lo stato e gli snapshot immutabili dei certificati privati
risiedono in `~/.omnitron/host-ingress` (eseguire il backup con permessi
restrittivi); la pubblicazione utilizza `--pull never` su un'immagine fissata
tramite digest `@sha256:...`, un lock `flock` Linux e limiti vincolati per il
container (`1` worker, `1` CPU, `256 MiB` di RAM, `64` PID, `64 MiB` di tmpfs).

Configurare l'host una sola volta (le impostazioni sono immutabili dopo la
configurazione; il listener di controllo esegue il bind solo su `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` specifica `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
oppure `{ "mode": "direct", "trustedCidrs": [] }`). Gli host HTTP sconosciuti e
i TLS SNI sconosciuti vengono rifiutati.

Le applicazioni pubblicano le rotte tramite generazioni compare-and-swap
indicizzate in base alla tupla proprietaria completa `(project, stack, app)`
(`expectedGeneration: null` solo alla prima pubblicazione; gli upstream sono
limitati ai valori letterali `127.0.0.1` o `::1`; `maxBodyBytes` ha valore
predefinito `16 MiB` con limiti `1–128 MiB`):

| Comando | Effetto |
| ------- | ------ |
| `omnitron --json infra ingress status` | Stato in sola lettura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Controllo di ammissione in sola lettura (proprietà, porte riservate, schema, corrispondenza SAN/chiave del certificato; segnala `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging immutabile + `nginx -t` reale senza modificare `current` (`nativeConfigValidated: true`, restituisce `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Pubblicazione atomica tramite symlink + conferma della generazione su loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale) |
| `omnitron --json infra ingress remove <manifest>` | Rimuove un proprietario `(project, stack, app)` mantenendo intatti gli altri tenant |
| `omnitron --json infra ingress restore <manifest>` | Esegue il rollback di un proprietario a `fromGeneration` protetto da `expectedGeneration` + `expectedOwnerRevision` senza influire sugli altri tenant |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Esegue il rollback del passaggio di consegne iniziale sequence-1 dall'origin legacy prima che si unisca un secondo tenant |
| `omnitron --json infra ingress recover` | Completa o esegue il rollback di una pubblicazione o di un journal di takeover interrotto dopo un arresto anomalo |

Per mettere un tenant in manutenzione durante un deployment senza disturbare
gli altri tenant, conservarne i domini, il TLS e le `reservedPorts` e
sostituire le relative location con `[{ "path": "/", "deny": 503 }]` (risponde
con `503`, `Retry-After: 60`, `Cache-Control: no-store`). Per la migrazione
iniziale da un origin in rete host di proprietà dell'applicazione, fornire un
descrittore `takeover` (`containerId`, `containerName`, `expectedLabels` e probe
fissato su DER foglia `certificateSha256`) al primo `validate`/`apply`;
`stack start --infrastructure preserve --dry-run` tiene traccia del predecessore
verificato sotto `retainedIngress`. Un `stack stop` completo può ora terminare
la rimozione del progetto originale dopo il ritiro delle sue rotte, verificando
la generazione servita successiva, il proxy host attivo e l'identità del
predecessore ritirato e bloccando al contempo la ricreazione automatica durante
uno stop incompleto. Vedere
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Radici di storage e prenotazioni batch {#storage-roots-and-batch-reservations}

I job a lunga esecuzione che espandono volumi locali o l'object storage MinIO
possono coordinare la capacità tramite prenotazioni SQLite gestite dal
controller anziché contendersi lo spazio libero su disco. Salvare le identità
dei filesystem locali dell'istanza (`device` + `inode`) per immagini VM,
backing storage e directory scratch con
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(i valori iniziali possono essere preimpostati tramite
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`, salvati in `SavedDaemonConfig.storageRoots` e
mai esposti nelle impostazioni RPC del demone). Su un demone master gestito con
radici di storage virtuali configurate, queste stesse radici attivano anche la
[protezione della riserva delle metriche del controller](./observability.md#metric-persistence-and-confirmation).

Due sottopercorsi pubblici espongono gli helper condivisi per l'ammissione e il
budget:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — prenota
  la crescita di picco tra dispositivi condivisi, limiti per mount e radici
  VM/backing/scratch (tenendo conto della crescita `2x` su `minio-data`), invia
  ciascun batch rispetto a un'osservazione aggiornata
  (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`,
  `settleStorage`) e conserva i ticket pendenti tra i riavvii del controller.
  Passare `observedSettlement: true` su `StorageBatch` per richiedere
  l'uguaglianza esatta del ticket su `submitStorage`/`settleStorage` e una nuova
  osservazione post-scrittura (`settleStorage({ ticket, outcome, snapshot })`)
  corrispondente al proprietario e alla topologia correnti prima di rilasciare
  la capacità (se un controller legacy omette `observedSettlement: true` sul
  lease restituito, `runStorageBatch` annulla la prenotazione non inviata e
  restituisce `{ state: 'reconcile', batch }` anziché ripiegare su una scrittura
  non protetta). Dopo una risposta persa, riconciliare tramite
  `OmnitronInfra.storageStatus` prima di procedere nuovamente con il settlement
  o l'invio.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — calcola la riserva per filesystem (1/64
  della capacità limitata tra 1 e 8 GiB) e il margine di scrittura MinIO (minimo
  dell'1% più 1 GiB per parti di dimensione sconosciuta oppure `2x` per parti di
  dimensione nota). Console **Containers → Check space** e
  `omnitron doctor --volumes-only` leggono questi stessi margini.

### Job di storage attendibili e journal locale limitato {#trusted-storage-jobs}

Per gli scheduler attendibili che devono sopravvivere ai crash dei worker senza
eseguire due volte le operazioni o rilasciare prematuramente la capacità
prenotata, abbinare `openStorageJournal` a `bindStorageJob` (vedere
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **Vincolo della policy (`StorageJobPolicy`)**: vincola `project`, `stack`,
  `job`, `expectedOwner`, fino a `32` destinazioni univoche `(service, role)`
  (`role` in `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId`
  esadecimale a 64 caratteri, `startedAt`, `mount` assoluto, `maxBytes`
  positivo) e l'opzionale `maxScratchBytes`. Qualsiasi vincolo
  `'postgres-data'` richiede un vincolo `'postgres-wal'` corrispondente per lo
  stesso `service` (e viceversa).
- **Invarianti del runtime e del filesystem (`openStorageJournal`)**: carica
  `node:sqlite` in modalità lazy e richiede **POSIX + `node:sqlite` con
  `enableDefensive` e `StatementSync.prototype.iterate`** (baseline testata:
  **Node.js 24.13.0**). Il percorso del journal deve essere un percorso canonico
  privo di symlink all'interno di una directory `0700` di proprietà di
  `process.getuid()`, con un file single-link `0600` (`umask 077` consigliata) e
  una `integrityKey` stabile a 32 byte archiviata al di fuori di SQLite
  (azzerata alla chiamata di `close()`). Passare `create: true` **una sola
  volta** durante il provisioning e ometterlo nei normali avvii. Tutti i
  metadati e i record per slot hanno padding a larghezza fissa e sono sigillati
  con HMAC-SHA256 in modo che gli aggiornamenti terminali non facciano mai
  crescere il database a capacità raggiunta e che nessun ID applicativo,
  proprietario, mount o hash in chiaro compaia su disco.
- **Capacità limitata (`StorageJournalFullError`)**: `maxEntries` ha come valore
  predefinito `1024` ID nell'arco dell'intero ciclo di vita (incluse le voci
  regolate e quelle sottoposte a rollback). `store.capacity()` segnala
  `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`
  — con `maxEntries = 1024`, `maxDatabaseBytes` è `8.25 MiB`
  (`(maxEntries + 32) * 8192`), `settlementReserveBytes` è `17.5 MiB`
  (`2 * maxDatabaseBytes + 1 MiB`) e `quotaBytes` è `25.75 MiB`. L'esaurimento
  del budget degli ID o della quota del filesystem solleva
  `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Esecuzione rispetto al ripristino**: chiamare `store.approve(approval)` solo
  per un'operazione autorizzata non ancora vista, salvare in modo persistente la
  `StorageJobKey` restituita ed eseguire `jobs.run(key.id)`. `run(id)` utilizza
  `observedSettlement: true`, verifica il proprietario corrente e la ricevuta
  prima di consumare il singolo claim durevole di settlement (preservando
  l'idoneità al settlement se l'accesso scade durante la lettura finale della
  ricevuta) e restituisce `{ state: 'reconcile', batch }` in caso di esito
  incerto. Dopo un riavvio, riaprire il journal senza `create: true`, verificare
  `store.matchesApproval(reconstructed, savedKey)` e chiamare
  `jobs.reconcile(savedKey.id)` — `reconcile` non prenota, non invia, non
  esegue mai nuovo lavoro e non chiama mai `approve()`.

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

## Binding infrastrutturali mantenuti {#retained-infrastructure-bindings}

Quando si migra uno stack da un'infrastruttura legacy gestita dall'host
(`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings`
(`omnitron retained-bindings`) viene eseguito sul socket Unix locale come un
protocollo custode esplicito che utilizza sigillatura bilaterale Ed25519 +
X25519 ECDH-ES/A256GCM:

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
| `omnitron infra down` | Arresta e rimuove i container standalone gestiti in base ai loro ID Docker osservati. I relativi volumi vengono conservati. Il flag legacy `--volumes` restituisce un errore. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario dell'host locale oppure container osservati e configurazione dello stack selezionato |
| `omnitron infra logs [service] [-f] [-n N]` | Mostra in tempo reale o in coda i log del container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale oppure esegue una query SQL una tantum. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale oppure esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Revisiona, esegue o ispeziona le migrazioni per uno stack registrato (incluse le migrazioni di release locali preparate con `--release --ledger`) oppure esegue gli script di migrazione standalone del workspace in ordine di dipendenza. Vedere [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container standalone gestiti riutilizzando i relativi volumi esistenti. |

Quando più stack hanno lo stesso servizio su un host, selezionare esplicitamente lo stack proprietario. La CLI confronta le etichette di progetto e stack e apre il container ispezionato tramite ID. L'assenza di un database applicativo con ambito specificato termina il comando con un errore. Per uno stack remoto, aprire un terminale sul relativo nodo ed eseguire il comando lì.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Riferimento completo: [CLI / Infrastruttura](./cli.md#infrastructure).

## Modalità di guasto {#failure-modes}

| Sintomo | Causa | Soluzione |
| ------- | ----- | --------- |
| App bloccata su "waiting for infrastructure" | Servizio critico non integro o in timeout | Esegui `omnitron infra status` per verificare; aumenta `startupTimeout` |
| `omnitron infra up` segnala una collisione di porte | Due stack competono per la stessa porta | Usa `portOffsets` nelle impostazioni dello stack |
| Il riconciliatore continua a ricreare un container | Immagine modificata ma cache obsoleta | Esegui `docker pull` o `omnitron infra reset` |
| Variabili d'ambiente fantasma nell'app | Vecchia dichiarazione di servizio non ripulita | Il phantom janitor gestisce la pulizia automaticamente; riesegui dopo la finestra di conservazione |
| Il controllo di integrità ha successo ma l'app non riesce a connettersi | Firewall di rete / mancata corrispondenza della rete Docker | Verifica che il container sia sulla rete corretta; controlla `omnitron infra logs <service>` |

## Anti-pattern {#anti-patterns}

- **Inserire `DATABASE_URL` in modo statico nel codice dell'app.** L'intero scopo
  del sottosistema è iniettarla. Leggi `process.env.DATABASE_URL`.
- **Omettere `critical: true` sui servizi essenziali.** Senza di esso,
  l'app si avvia prima che il database sia pronto e va in crash
  bruscamente. Il valore predefinito è `true`; lascialo impostato.
- **Condividere un'istanza `redis` tra dev e staging senza offset
  di DB.** I keyspace entrano in collisione. Usa `portOffsets` e
  `redisDbOffset`.
- **Usare il reset del container per svuotare un database.** Il reset mantiene i volumi nominati. Usa la procedura di manutenzione verificata propria del database per modificarne i contenuti.
- **Incorporare i segreti nei template delle variabili d'ambiente come valori letterali.** Usa il
  template `${secret:X}`; il daemon li decifra al momento dell'iniezione.
- **Aggirare il resolver per scrivere un file Docker Compose a mano.**
  Le divergenze rispetto a `omnitron.config.ts` causano un continuo thrashing del riconciliatore.

## Verifica di idoneità prima del provisioning {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` o **Stacks → Diagnose** prima di
avviare un ambiente. Si tratta di un'osservazione, non di un'esecuzione dry-run degli
hook dell'applicazione. Risolve il piano dell'infrastruttura locale utilizzando lo stesso
resolver del provisioning, senza riservare porte né registrare un nuovo proprietario.

I requisiti di database e bucket inferiti automaticamente sopravvivono alle sovrascritture esplicite di porte
o credenziali. Dichiarazioni in conflitto per lo stesso container rifiutano
il piano invece di scegliere silenziosamente la specifica della prima applicazione.
Un preset di servizio non valido fa fallire la risoluzione anziché ripiegare su un diverso
piano legacy. Consulta [Report di idoneità della Console](./console.md#stacks) per la copertura e
[Codici di uscita della CLI](./cli.md#stack-management) per l'automazione.

## Vedi anche {#see-also}

- [Configurazione](./configuration.md) — dove risiede `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Riferimento dei servizi](./services-reference.md) — metodi di `OmnitronInfra`
- [Architettura](./architecture.md#infrastructure-subsystem) — dove si colloca questo componente
