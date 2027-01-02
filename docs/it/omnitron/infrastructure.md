---
sidebar_position: 8
id: "it/omnitron/infrastructure"
slug: "/it/docs/omnitron/infrastructure"
title: "Infrastruttura"
description: "Provisioning dichiarativo di Postgres / Redis / S3 / container personalizzati."
locale: "it"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# Infrastruttura {#infrastructure}

Omnitron tratta l'infrastruttura come **dipendenze dichiarative delle
tue app**. Un'app dichiara ciò di cui ha bisogno (un database Postgres,
un'istanza Redis, un demone blockchain personalizzato, qualsiasi cosa). Lo
stack proprietario esegue il provisioning dei servizi mancanti, risolve i parametri di connessione e
li inietta all'avvio dell'app. Un'allocazione su nodo o uno stack gestito esternamente utilizza
impostazioni di connessione esplicite senza eseguire il provisioning di un'altra copia di tali servizi.

Usa l'[area di lavoro della topologia](./topology.md) per ispezionare posizionamenti e binding.
La riparazione cross-nodo, il posizionamento basato sulle risorse e il ripristino dei dati seguono il
[design del control plane](./resilient-control-plane.md); il solo provisioning di un container
non implementa tali garanzie.

Verificato rispetto a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servizio orchestratore
- `service-resolver.ts` — seleziona il provider corretto per stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — ciclo di vita per singolo stack
- `server-registry.ts` — registro delle connessioni bare-metal
- `config-normalizer.ts` — validazione dello schema
- `host-ingress.service.ts` — ciclo di vita condiviso dell'ingress host
- `host-ingress-config.ts` — configurazione del gateway host
- `infrastructure-gate.ts` — barriera di readiness (blocca l'avvio dell'app finché le dipendenze non sono healthy)
- `phantom-endpoint-janitor.ts` — pulizia delle risoluzioni obsolete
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

Il rilevamento delle dipendenze stabilisce di cosa ha bisogno un'applicazione. Non concede a ogni
nodo il permesso di eseguire il provisioning di quella dipendenza o di lanciarne le migrazioni. Il campo
`infrastructureOwnership` di uno stack dichiara tale responsabilità:

| Modalità | Responsabilità |
| --- | --- |
| `stack` (predefinita) | Lo stack unisce i requisiti rilevati con le dichiarazioni dell'infrastruttura, esegue il provisioning dei servizi e gestisce le relative migrazioni |
| `controller` | Un'allocazione locale su nodo generata avvia le applicazioni utilizzando le impostazioni di connessione fornite dal controller; il suo `managedOrigin` identifica il progetto/stack di origine |
| `external` | Lo stack avvia le applicazioni collegandosi a servizi esistenti configurati esplicitamente; un operatore esterno detiene la responsabilità di provisioning e migrazioni |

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
container `sample/deployed`, sostituire gli endpoint predefiniti di database/Redis o rieseguire le
migrazioni. L'allocazione generata conserva la configurazione risolta dell'applicazione
e il suo binding di origine esplicito. Ciò regola le fasi di provisioning e migrazione di
Omnitron; gli hook di avvio gestiti dall'applicazione seguono comunque la configurazione propria
dell'applicazione e devono rispettare la stessa politica di titolarità.

Le modalità non proprietarie si applicano solo alle allocazioni applicative locali, non allo stack
remoto/cluster del controller. Rifiutano le dichiarazioni infrastrutturali a livello di stack e
`serviceOverrides`, e ignorano i valori predefiniti dell'ecosistema appartenenti ad altri stack;
fornisci le connessioni applicative in modo esplicito. Uno stack proprietario
può comunque utilizzare override esterni per singolo servizio quando solo alcune dipendenze
sono esterne. La diagnostica sulla titolarità distingue questi casi da un demone Docker
non disponibile. La readiness esterna rimane **sconosciuta** finché raggiungibilità dell'endpoint,
credenziali e schema non vengono verificati da controlli adeguati; saltare il provisioning
non dimostra che un database sia pronto.

Un aggiornamento della titolarità può rilasciare monitor in-process obsoleti quando uno stack diventa
non proprietario. Non arresta né rimuove container, non altera volumi né esegue migrazioni.
Un'allocazione legacy con `managedOrigin` ma senza una modalità di titolarità esplicita fallisce
in modalità fail-closed finché non viene migrata. Una vecchia configurazione generata priva di binding non può essere identificata
dal suo nome; richiede un binding di origine verificato e un runtime compatibile. Il nuovo
generatore non corregge retroattivamente i nodi in esecuzione.

Anche un arresto di manutenzione con `--keep-infrastructure` conserva una politica durevole
di preservazione. L'avvio con preservazione revisionato ricontrolla le risorse native esistenti
senza eseguire provisioning né rieseguire setup e migrazioni. Gli avvii ordinari
e l'avvio automatico non possono aggirare tale politica. Segui la [revisione dell'avvio con preservazione](./cli.md#restart-with-preserved-infrastructure)
quando riprendi la release mantenuta; scegli una riconciliazione revisionata separatamente
solo quando tali modifiche sono intenzionali.

## La readiness include il setup obbligatorio dei servizi {#readiness-includes-required-service-setup}

Un container in esecuzione, una sonda di salute nativa riuscita e il setup completato del servizio
sono fatti distinti. Omnitron conserva tutti e tre. Un preset con `postProvision` deve
terminare con successo prima che l'infrastruttura diventi ready. La creazione del database PostgreSQL
e delle estensioni richieste, così come la creazione dei bucket MinIO con accesso anonimo
disabilitato, fanno parte del setup obbligatorio. Un successo parziale non consente allo stack di dichiararsi
ready; la diagnostica identifica la dichiarazione fallita.

Usa `omnitron infra status --stack <project>/<stack>` oppure `omnitron stack status
<project> <stack>` per vedere lo stato del setup e il relativo motivo. Console mostra le stesse evidenze
in Containers e nell'infrastruttura dello stack. La colonna health di Docker resta il risultato della sonda
nativa; può indicare `healthy` accanto a un setup fallito. `pending` significa che il setup non è
ancora terminato, `ready` conferma il completamento per la generazione osservata del container
e `failed` include il relativo motivo. Un'osservazione di setup assente **non è verificata**;
un demone precedente o un elenco solo nativo non può dimostrare che il setup sia riuscito. Quando il
demone locale non è disponibile, `infra status` senza ambito contrassegna i dati come solo nativi.

Senza `--stack`, l'inventario copre questa macchina. Con `--stack example/dev`,
il controller risolve il progetto e lo stack pubblici, quindi seleziona i container locali
tramite le etichette di titolarità registrate. Per uno stack remoto o su cluster la risposta
proviene dai relativi nodi. Un nodo che segnala zero servizi viene identificato separatamente
da uno che non ha segnalato il proprio inventario. Una copertura per-nodo incompleta restituisce
un codice di uscita diverso da zero e conserva le righe provenienti dai nodi che hanno risposto. Se il controller
non riesce a risolvere lo stack richiesto, il comando segnala l'errore.

Il setup fallito viene ritentato con backoff limitato finché lo stato di salute nativo lo consente. Ciò
non riavvia un container altrimenti sano. Una nuova identità del container, un nuovo orario di riavvio
o dichiarazioni di setup modificate invalidano la conferma precedente. Il passaggio di consegne del backend
preserva le osservazioni; il polling nativo non può cancellare un setup fallito. Un
backend precedente non applica queste nuove diagnostiche di setup dopo un rollback.

Gli hook dei preset personalizzati devono essere idempotenti e sollevare un'eccezione al fallimento di qualsiasi passaggio obbligatorio.
Le estensioni PostgreSQL devono esistere nell'immagine selezionata. I tentativi di ripristino del setup MinIO reimpostano
`anonymous=none` anche per un bucket creato da una configurazione precedente. Gli errori di setup
utilizzano la diagnostica di Titan e oscurano le credenziali di servizio note prima di troncare il testo.
Un risultato di readiness dell'infrastruttura non attesta le migrazioni dello schema applicativo,
i servizi esterni o lo stato di salute end-to-end dell'applicazione; questi dispongono di controlli separati.

Il controllo di regressione nativo `node test/runtime/preset-readiness.mjs dist` (da
`apps/omnitron` dopo la compilazione) richiede le immagini preset di PostgreSQL e MinIO in cache.
Crea soltanto container privati senza rete né porte pubblicate, con CPU/memoria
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

Sono supportate due forme per ciascuna voce:

- **Abbreviazione con preset** — `{ preset: 'postgres', config?: {...} }`. Il
  registro dei preset la espande in un `IServiceRequirement` completo.
- **Requisito completo** — oggetto `IServiceRequirement` diretto per
  servizi personalizzati.

### Preset integrati {#built-in-presets}

| Preset | Tipo | Porte predefinite | Note |
| ------ | ---- | ----------------- | ---- |
| `postgres` | database | `5432` | Estensioni, database e versione configurabili |
| `redis` | cache | `6379` | Policy maxmemory configurabile |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, quota, pubblico/privato |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua ricaricabile a caldo |
| `tor` | daemon | configurabile | Supporto per hidden service |

I preset sono versionati: l'aggiornamento della versione di omnitron può modificare
i valori predefiniti dei preset, ma ciascun progetto fissa la propria configurazione di ecosistema.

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
`services: { ... }` è la forma canonica da adottare d'ora in avanti.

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
| `"database": { "dialect": "mysql" }` | Suggerimento sul dialetto (l'architettura dei preset supporta alternative; oggi solo `postgres` è integrato) |
| `"redis": true` | Assegna automaticamente un indice di DB Redis nel container Redis condiviso; inietta `REDIS_URL` |
| `"s3": true` | Bucket predefinito sul MinIO condiviso (compilato dal Dockerfile MinIO distribuito, salvo pin tramite `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nome e quota |

`database.dedicated` e `redis.dedicated` esistono sull'interfaccia TypeScript per compatibilità futura ma **non vengono letti** dal resolver — ogni app in uno stack condivide un unico container PostgreSQL (database separati) e un unico container Redis (indici di DB separati). Usa uno stack separato o un host `serviceOverrides.external` esplicito quando un'app richiede un server isolato.

### Infrastruttura personalizzata {#custom-infrastructure}

Per le app che necessitano di un'infrastruttura oltre i preset, dichiara un
`IServiceRequirement` completo sotto `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — la struttura universale {#iservicerequirement--the-universal-shape}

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

I valori di `env` supportano tre segnaposto per i template:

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

All'avvio l'app riceve un valore letterale `SEARCH_URL=http://localhost:9200` e
`SEARCH_API_KEY=<decrypted value>`.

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
resolver seleziona la variante corrispondente. Quando un override di stack cambia
`networkMode` su un servizio che dichiara già un `networkMode` predefinito, è richiesta una
variante dichiarata per il provisioner attivo (`docker` o `bareMetal`),
e ogni campo di comando o template presente sul blocco base
(`command`/`entrypoint` per Docker; `unitTemplate`/`configTemplate`/`installCommand`
per bare-metal) deve essere fornito esplicitamente dalla variante o dall'override anziché
ereditare silenziosamente il comando della rete originale.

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

Struttura di `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — disabilita il provisioning, punta a un server esistente.
- `docker: { ... }` — sovrascrive la configurazione Docker.
- `bareMetal: { ... }` — sovrascrive la configurazione bare-metal.
- `startupTimeout?: number` — sovrascrive la scadenza di disponibilità all'avvio (ms).
- `critical?: true` — promuove un servizio opzionale a obbligatorio per questo stack; un override con ambito app (`app/service`) non può attenuare un `critical: true` condiviso.
- `internalProbeAuth?: 'basic' | 'digest'` — forza [probe di integrità JSON-RPC limitate](#bounded-jsonrpc-probes) con un volume dedicato di sola lettura `probe-netrc` montato in `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, senza `jsonrpc.auth` inline). Gli override con ambito app non possono modificare un `internalProbeAuth` condiviso.
- `disabled: true` — salta completamente questo servizio per questo stack.

Gli override possono anche avere ambito app utilizzando chiavi `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker è l'opzione predefinita per gli stack `dev` / `test`. Il provider:

1. Scarica l'immagine (se non è locale).
2. Crea la rete dei container se mancante.
3. Avvia il container con porte / volumi / variabili d'ambiente dichiarati.
4. Esegue il polling dell'healthcheck di Docker fino a quando risulta sano (o fino a `startupTimeout`).
5. Segnala `ContainerState` al resolver.

Il ciclo di vita dei container è riconciliato: il provider verifica periodicamente che i servizi dichiarati corrispondano ai container in esecuzione. I container che presentano deviazioni vengono riavviati; quelli orfani vengono rimossi.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Nota che `volumes` è una **mappa** (`name → path | spec`), non un array, e l'ambiente del container è `environment` (non `env`). Non esiste alcun campo `privileged` / `capabilities`.

#### Gruppi di servizi interni isolati {#isolated-internal-service-groups}

L'impostazione di `docker.network: { name: '<group>', internal: true }` inserisce un servizio in un bridge Docker isolato locale allo stack chiamato `omni-internal-<sha256([project, stack, group])>` con etichette di proprietà (`omnitron.network-group`, `omnitron.network-id`). Le reti ordinarie e gli ID di rete Docker abbreviati non sono ammessi in un gruppo interno. I servizi interni applicano misure di hardening rigorose:

- **Nessun riavvio automatico né escalation di privilegi:** `restart` ha come valore predefinito e richiede `'no'` (e il riavvio automatico preservato su exit-255 è disabilitato), `critical` non può essere `false`, `extraHosts`, mount di `docker.sock`, namespace dell'host ed escalation di privilegi sono vietati, e i listener pubblicati sono solo su loopback (`127.0.0.1`).
- **Pubblicazione esplicita delle porte (`publishPorts`):** limita i listener loopback a un elenco non vuoto di porte nominate distinte. I template delle variabili d'ambiente dell'applicazione `${port:<name>}` possono fare riferimento solo alle porte pubblicate, gli health check dei container continuano a utilizzare le porte interne del container e gli override con ambito app non possono rimuovere né estendere un elenco `publishPorts` condiviso.
- **Pinning dei volumi privati rootless:** i nuovi volumi nominati vengono allocati solo su un engine Docker rootless locale (`name=rootless`) a partire da directory `_data` vuote, registrano `omnitron.volume-owner`, un nuovo UUIDv4 `omnitron.volume-creation` e una ricevuta SHA-256 `omnitron.internal-volumes` trasferita solo attraverso ricreazioni di predecessori verificate.
- **Osservazione dei worker:** il controller propaga `managedServiceGroups` alle allocazioni dei nodi, fissa le identità di container, processi ed endpoint prima del lancio, forza i processi supervisionati in quell'app a `critical: true` ed espone `RUNTIME_CONTEXT.observeInternalGroup(group)` (che restituisce `workersReady: true` solo quando tutti i worker e la rispettiva release di avvio sono confermati online). Vedi [Orchestrator — osservazione dei servizi interni](./orchestrator.md#internal-service-group-observation).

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

Le dimensioni della memoria utilizzano le unità binarie di Docker. Un limite o una prenotazione positiva della RAM deve essere almeno di 6 MiB; una prenotazione non può superare un limite rigido diverso da zero. La prenotazione è un obiettivo flessibile, non un tetto rigido. Uno zero per memoria o CPU rimuove quel limite; non configura lo swap. I valori di CPU devono essere finiti, non negativi ed esattamente rappresentabili in nano CPU. Una dimensione di memoria condivisa pari a zero seleziona il valore predefinito di Docker. Il campo di livello superiore `docker.shmSize`, quando presente, sovrascrive `docker.resources.shmSize`.

La validazione viene eseguita prima di creare reti, volumi o container. Dopo la creazione, Omnitron controlla l'effettivo `HostConfig` di Docker, inclusi gli override di quota CPU; un'etichetta delle specifiche desiderate da sola non è prova che i limiti siano applicati. La stessa osservazione partecipa alla riconciliazione dell'infrastruttura e all'adozione tramite handoff.

**Distribuzioni esistenti:** le versioni precedenti potevano conservare le dichiarazioni delle risorse senza passarle a Docker. La riconciliazione ora segnala tali container come soggetti a ricreazione, inclusi i servizi stateful. Ispeziona il piano, i volumi nominati, i pin delle immagini e i limiti effettivi prima di una finestra di manutenzione. Un handoff del backend deve rifiutare un'infrastruttura non corrispondente anziché accettarla silenziosamente; quando è necessaria la ricreazione, sono attesi ID di container sostitutivi. I volumi nominati esistenti vengono riutilizzati, ma la sostituzione del container interrompe il servizio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

I volumi nominati vengono creati su richiesta e sopravvivono ai riavvii dei container. I bind mount leggono esattamente dai percorsi dell'host.

## Provider bare-metal {#bare-metal-provider}

Per gli stack `prod` (o ovunque non desideri utilizzare Docker), dichiara i suggerimenti di provisioning bare-metal. Questi indicano a Omnitron come installare / individuare / validare il servizio sull'host di destinazione:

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

Per un host esterno che non gestisci, preferisci un `serviceOverride` di stack con `external: { host, ports }` (vedi sotto): ciò disabilita il provisioning e si limita a collegare la connessione.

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

Qui non c'è alcun livello di service discovery (nessun provider `consul` / `k8s`): la configurazione bare-metal descrive l'installazione e il layout su disco. Gli endpoint esterni attivi vengono collegati tramite `serviceOverrides.external`.

### Tracciamento dei pacchetti dell'host {#tracking-host-packages}

Dichiara le dipendenze dell'host sotto la variante bare-metal che le utilizza. Ad esempio, un servizio che usa un proxy Tor di sistema può tracciare la release stabile per la distribuzione dell'host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Il repository HTTPS opzionale seleziona il relativo canale binario `<VERSION_CODENAME>/main`. Configuralo sul nodo con una chiave `Signed-By` con ambito dedicato. Senza un repository, la policy APT dell'host seleziona il candidato. Una dipendenza systemd come `Requires=tor@default.service` ordina i servizi e non impone alcun vincolo sulla versione del pacchetto.

`omnitron infra inspect <project>/<stack>` legge gli indici locali e segnala le versioni installate e candidate, i blocchi dei pacchetti e le discrepanze delle sorgenti. Gli amministratori possono consultare le stesse evidenze in Console sotto **Stacks → Diagnose → Inspect hosts**. Il provisioning dello stack aggiorna gli elenchi dei pacchetti in una directory di stato APT privata e non privilegiata `0700` prima di risolvere le versioni. L'anteprima elenca eventuali nuove dipendenze transitive. Il provisioning ricontrolla la selezione e rifiuta rimozioni, downgrade, modifiche ad altri pacchetti installati o una modifica al set di dipendenze. Gli script del maintainer del pacchetto possono riavviare i servizi, quindi verifica un aggiornamento live in una finestra di manutenzione. I controlli dei pacchetti vengono eseguiti durante l'ispezione e il provisioning. Configura una manutenzione programmata delle patch sull'host quando hai bisogno di aggiornamenti tra una distribuzione e l'altra.

Per i servizi bare-metal distribuiti come archivi verificati invece che come pacchetti di distribuzione, dichiara `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` per architettura con `url`, `sha256` e `directory` opzionale). Il provisioning verifica il digest dell'archivio ed estrae gli eseguibili in `/opt/omnitron/binaries/<name>/<version>` utilizzando il verificatore Python 3.9+ dell'host.

Il preset Docker `tor` ha un ciclo di vita dei pacchetti separato. Il suo entrypoint Alpine 3.24 risolve Tor dal ramo stabile all'avvio, anche quando il container ha già un pacchetto installato. I processi in esecuzione mantengono i propri binari correnti fino al riavvio. Ispeziona il proxy di sistema e il gateway onion in modo indipendente.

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
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` stampano queste informazioni.

Lo stato di integrità è una probe Docker corrente solo mentre il container è `running`. Un container arrestato, in pausa o in fase di riavvio segnala il proprio stato del ciclo di vita e `health: none`; la probe salvata da Docker nella sua esecuzione precedente non viene riutilizzata come verdetto corrente. `startedAt` e `healthCheck` (`{ completedAt, exitCode }`) vengono popolati in `IStackInfraStatus['services'][name]` solo quando il container è `running`, `exitCode` è un intero sicuro e il confronto con precisione al nanosecondo conferma `completedAt >= startedAt` — le probe provenienti da un'incarnazione precedente del container vengono scartate anche all'interno dello stesso millisecondo. `healthCheck` rappresenta i metadati diagnostici dell'ultima probe nativa completata (distinta dallo stato aggregato `health`, e può ripetersi tra i poll finché non viene completata una nuova probe). L'ammissione con preservazione e `doctor` (`infra.health-probe`) richiedono probe native recenti: la stringa aggregata `healthy` di Docker non è più sufficiente se l'ultima probe completata per la coppia corrente `(containerId, startedAt)` è mancante, obsoleta (più vecchia di 60 secondi per impostazione predefinita o di `interval + timeout`) o fallita (`exitCode !== 0` oppure `failingStreak > 0`); il preflight di preservazione segnala `probe-pending` quando una probe obsoleta o fallita si trova su una generazione di container invariata e altrimenti sana (consentendo all'accettazione post-avvio di attendere entro la propria scadenza di osservazione) e blocca con `probe-unverified` quando non è possibile stabilire l'evidenza della probe. Errori di uscita, OOM kill e le relative motivazioni restano disponibili in `error`. La stessa lettura alimenta la CLI, la Console (**Not ready**) e la topologia.

Dopo un riavvio locale del daemon Docker, i container `always`/`unless-stopped` conservati che sono usciti con codice `255` vengono ripristinati automaticamente quando un container gemello è stato riavviato entro due minuti, e un gateway di checkout ricaricato verifica i propri alberi montati e i byte Lua rispetto ai worker sostitutivi (usa `omnitron stack revalidate --checkout-restart` o `xec update revalidate` per gestire i backend più datati).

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
arrestato o in errore risolve nuovamente la dichiarazione corrente dell'infrastruttura.
Il manager locale e il nodo ricevente applicano questo piano attraverso lo stesso
percorso di provisioning. Un observer esistente viene riutilizzato; la sua prima
dichiarazione non è una cache permanente. L'avvio di uno stack già in esecuzione
rimane idempotente e non distribuisce modifiche di configurazione.

Un'immagine, un ambiente, un mount, un comando o un health check nativo modificato
attraversa la normale riconciliazione della specifica. Vengono ricreati solo i
container interessati; i servizi invariati mantengono le proprie identità native.
I volumi con nome rimangono al loro posto. La modifica del setup di un database o
di un bucket invalida il precedente risultato di readiness anche se la specifica
del container è invariata, e il setup richiesto deve avere nuovamente successo.
La sostituzione del container può interrompere il servizio interessato: pianifica
tale interruzione e verifica la compatibilità dei dati e dello schema prima di
applicare una dichiarazione modificata.

Il candidato completo viene risolto prima di sostituire la definizione precedente.
Le scansioni di salute precedenti, la riconciliazione nativa e la pulizia degli
endpoint vengono prima svuotate. Operazioni concorrenti di provisioning, arresto,
aggiornamento dell'ownership o passaggio di consegne del backend non possono
confermare silenziosamente un'operazione in conflitto per lo stesso stack. Un
tentativo fallito mantiene l'observer e lo stato desiderato accettato per la
diagnosi e il nuovo tentativo. Una risoluzione non valida lascia intatta la
definizione precedente.

La rimozione di una dichiarazione rilascia il relativo observer; **non** elimina
quel container né i suoi dati. La rimozione esplicita richiede comunque il normale
percorso di arresto revisionato per le risorse di proprietà dello stack. Anche
l'aggiornamento dell'ownership di solo monitoraggio rimane separato: non può
modificare la specifica di un container mantenuto.

Esegui `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
da `apps/omnitron` dopo la build per testare la riconfigurazione nativa, il nuovo
tentativo idempotente e l'arresto/avvio revisionato con un volume sentinella
mantenuto. La fixture utilizza due container isolati da `alpine:3.24` in cache,
non pubblica alcuna porta e rimuove solo i propri container e il volume temporaneo
dopo la verifica.

### Un container arrestato manualmente ritorna {#a-container-you-stopped-comes-back}

Questo è il comportamento che gli operatori incontrano per primo ed è facile
scambiarlo per qualcos'altro. **Un servizio dichiarato che non è in esecuzione
viene avviato nuovamente entro un tick** — fino a 30 secondi dopo averlo arrestato,
`docker stop` sembra annullato. Il daemon registra nei log `Service not running — auto-restarting`.

Vale la pena saperlo prima di provare a riprodurre un'interruzione sull'infrastruttura:
`docker stop sample-dev-redis` dura solo fino al successivo tick di riconciliazione,
invece di mantenere il servizio fermo. Il `RestartCount` del container resta `0` —
non è stato Docker — mentre `StartedAt` avanza, ed è così che lo si distingue
da una restart policy di Docker. Per mantenere fermo un servizio, arrestalo tramite
`omnitron infra down` (che costituisce un'intenzione dichiarata, non una deriva
che il riconciliatore corregge), oppure esegui un container usa e getta che il
daemon non gestisce.

### Quando smette di riprovare {#when-it-stops-trying}

Un riavvio fallito entra in backoff esponenziale: 30 secondi, raddoppiando fino a
un limite massimo di 15 minuti. Il ripristino di un container in esecuzione in stato
**unhealthy** utilizza lo stesso ritardo e conta ogni tentativo di ricreazione,
inclusa una creazione riuscita il cui nuovo container non è diventato sano.
`starting`, uno stato di salute sconosciuto e una chiamata di creazione riuscita
non determinano il ripristino. Un container in esecuzione osservato come `healthy`
(o che non dichiara alcuna probe nativa), senza alcun setup richiesto fallito,
azzera il ritardo. Il backoff rimane visibile nel log diagnostico del daemon.

Il ripristino dallo stato unhealthy richiede tutte le seguenti condizioni:

- Diverse probe Docker completate e fallite per lo stesso ID completo del
  container e `StartedAt`; la rilettura di un risultato in cache non conta
  come un ulteriore fallimento.
- Almeno 60 secondi dalla prima osservazione valida di quell'incarnazione
  unhealthy, con un nuovo fallimento alla scadenza o dopo di essa.
- Un'ultima probe non più vecchia di 60 secondi, non datata nel futuro o prima
  dell'avvio corrente del container. Evidenze native mancanti o non valide
  lasciano il container al suo posto e registrano nei log il motivo per cui il
  ripristino è in attesa.
- Un ritardo di retry scaduto e un'ispezione nativa aggiornata immediatamente
  prima della rimozione. Un container ripristinato, riavviato o sostituito
  annulla tale decisione.

Lo stato `restarting` proprio di Docker è lasciato alla sua restart policy nativa.
Il ripristino automatico della salute e il provisioning ordinario usano lo stesso
lock di mutazione per singolo container, ed entrambi si svuotano prima che
l'ownership del monitoraggio venga trasferita. Può essere rimosso solo l'ID nativo
esatto con le etichette di allocazione Omnitron corrispondenti. L'output del comando
della probe è escluso da `healthCheck`; i metadati contengono solo il tempo di
completamento e il codice di uscita, quindi l'output del comando non può
trapelare attraverso questo campo diagnostico.

Il passaggio di consegne del backend conserva le evidenze di errore native e i
ritardi di retry. L'importazione di uno snapshot più vecchio avvia una nuova
finestra di conferma: i conteggi storici dei poll non possono dimostrare errori
distinti. Un rollback a un backend precedente ripristina la policy di ripristino
di quella versione; non mantiene le garanzie di sicurezza più recenti.

Per verificare i timestamp reali delle probe di Docker e il periodo di grazia
trascorso, esegui `node test/runtime/native-health-recovery.mjs dist` da
`apps/omnitron` dopo la build. Utilizza un'immagine `alpine:3.24` in cache
in un singolo container temporaneo con 0,25 CPU, 32 MiB di memoria, senza rete,
porte o volumi. Osserva il fallimento effettivo e il ripristino per almeno
60 secondi, quindi rimuove solo il proprio container.

## Janitor degli endpoint fantasma {#phantom-endpoint-janitor}

Le app che vanno in crash o vengono rimosse lasciano dietro di sé iniezioni
di variabili d'ambiente obsolete nello state store. Il phantom janitor le ripulisce:

- Gli endpoint referenziati solo da app rimosse → vengono marcati come phantom.
- Gli endpoint phantom più vecchi della finestra di retention vengono eliminati
  dallo state store.
- I container Docker sottostanti non vengono rimossi a meno che non venga
  esplicitamente richiesto (l'operatore potrebbe voler conservare i dati).

## Segreti nell'infrastruttura {#secrets-in-infrastructure}

Dichiarati tramite `secrets` per servizio:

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
`{ secret: 'X' }` si riferisce a una chiave nello store crittografato dei
segreti del daemon (`omnitron secret set X ...`). I segreti vengono risolti
**al momento dell'iniezione** — mai scritti su disco.

## Health check per servizio {#health-checks-per-service}

Un health check è una singola coppia discriminata `{ type, target }`,
non un insieme di blocchi di probe annidati:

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

Quattro tipi di probe — `http`, `tcp`, `command` e `jsonrpc` (per daemon
JSON-RPC 2.0 e nodi RPC). Il gate dell'infrastruttura li utilizza per decidere
quando sbloccare l'avvio delle app dipendenti.

### Probe JSON-RPC delimitate e account privati per le probe {#bounded-jsonrpc-probes}

Gli health check JSON-RPC mantengono il comando `CMD-SHELL` esistente e il
`containerSpecHash` a meno che non si abiliti `boundedProbe: true` (un
`docker.healthCheck` esplicito ha sempre la precedenza). Attivare o disattivare
`boundedProbe` modifica l'health check Docker immutabile e richiede la
sostituzione revisionata del container in entrambe le direzioni
(`--infrastructure preserve` rifiuta le mancate corrispondenze della specifica):

- **Timeout allocati e flag `curl` sicuri:** Richiede un `timeout >= 2ms` Docker
  esterno (predefinito `'10s'`). Omnitron alloca il tempo totale di trasferimento
  all'80% del timeout Docker e il timeout di connessione alla metà di tale valore
  fino a `2s` (minimo `1ms`; es. `10s` → `2s` connessione, `8s` `--max-time`)
  ed esegue `curl -q -sf --globoff --noproxy '*'` (disabilitando `.curlrc`, proxy
  e globbing degli URL). Senza `requireResult`, sostituisce la shell esterna con
  `exec curl ... --output /dev/null`.
- **Validazione JSON-RPC 2.0 rigorosa (`requireResult: true`):** Richiede
  `boundedProbe: true`, `curl` 8.4+ e `jq` all'interno del container. Limita
  la dimensione della risposta a `--max-filesize 65536` (64 KiB) e verifica codice
  di uscita `0` di curl, HTTP `200` e un singolo oggetto JSON-RPC 2.0
  (`jsonrpc == "2.0"`, `id == "health"`, nessun campo `error`, `has("result")`,
  `.result != null` — `false` e `0` sono validi — e numeri finiti). L'assenza
  di `jq` fa fallire la probe; il corpo della risposta e gli errori di parsing
  vengono scartati in modo che l'output della probe non possa trapelare.
- **Profilo streaming rigoroso (`resultProfile: 'strict-v1'`):** Hardening opzionale
  che richiede `boundedProbe: true`, `requireResult: true`, `timeout >= 1s` Docker
  esterno, `/bin/sh` POSIX, `curl` 8.4+, `jq` 1.7+ (`--stream`), `timeout` di GNU
  coreutils (segnalazione del gruppo di processi senza `--foreground`) e un init
  del container che raccolga i processi discendenti terminati. `curl` riceve il 70%
  del timeout Docker (`--max-filesize 65536`), un watchdog indipendente
  `LC_ALL=C timeout --signal=KILL` all'80% termina l'intero gruppo di processi
  (incluso un parser `jq` bloccato) e `jq -ne --stream` rifiuta i campi
  duplicati dell'envelope di livello superiore (incluse le scritture con escape e
  i valori di oggetto disgiunti), una profondità di annidamento `> 64` e numeri
  non finiti/NaN prima che `jq` possa collassarli. Omettendo `resultProfile`, i
  comandi generati esistenti vengono preservati byte per byte.
- **Credenziali delle probe fornite dal vault (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Effettua il provisioning o la rotazione delle credenziali con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  che scrive `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in una
  directory `0700`). Monta la **directory padre** in sola lettura (`readonly: true`,
  mai un bind diretto del file, che bloccherebbe il vecchio inode durante le rotazioni
  atomiche) in `docker.volumes`, quindi imposta `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` e ometti `auth` inline.
  Sui gruppi di servizi isolati, impostare l'override dello stack
  `internalProbeAuth: 'basic' | 'digest'` impone automaticamente
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'` e
  un volume dedicato `probe-netrc` in sola lettura montato su `/run/probe/health.netrc`
  (popolato dall'inode locale fissato di `health.netrc` dopo la creazione del container
  senza scrivere credenziali nei digest o nelle ricevute; `jsonrpc.auth` inline è
  vietato). I daemon autenticati tramite cookie richiedono un `command` personalizzato
  o `docker.healthCheck`.

## Integrazione con API gateway {#api-gateway-integration}

Quando `gateway` è configurato (preset o personalizzato), Omnitron
materializza una configurazione OpenResty a partire dalla tua `configDir` più
le mappe upstream generate automaticamente (renderizzate da `gateway-render.ts`
e `presets/gateway-openresty.ts`).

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
configurazione nginx scritta dall'operatore cambi — la mappa upstream generata
punta sempre alla posizione corrente. Imposta `GATEWAY_UPSTREAM_TRANSPORT=unix`
quando instradi verso socket di dominio Unix locali; Omnitron apre regole
firewall TCP condizionali sull'host solo quando gli upstream TCP le richiedono.

## Ingress pubblico gestito dall'host {#host-owned-public-ingress}

Per gli host Linux di produzione multi-tenant, `OmnitronInfra` gestisce un unico
container OpenResty pubblico in modo indipendente dagli stack applicativi e dai
riavvii del daemon. È contrassegnato da etichette dedicate
`omnitron.host-ingress.*` e omette intenzionalmente `omnitron.managed` e le
etichette di progetto e stack, così che la rimozione degli stack e il normale
comando `infra down` non lo selezionino mai. Lo stato e gli snapshot privati e
immutabili dei certificati risiedono in `~/.omnitron/host-ingress` (da sottoporre
a backup con permessi restrittivi); la pubblicazione utilizza `--pull never` su
un'immagine fissata tramite digest `@sha256:...`, un lock Linux `flock` e limiti
vincolati per il container (`1` worker, `1` CPU, `256 MiB` di RAM, `64` PID,
`64 MiB` di tmpfs).

Configura l'host una sola volta (le impostazioni sono immutabili dopo la
configurazione; il listener di controllo si mette in ascolto solo su `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` specifica `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` e `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
oppure `{ "mode": "direct", "trustedCidrs": [] }`). Gli host HTTP sconosciuti e
i TLS SNI sconosciuti vengono rifiutati.

Le applicazioni pubblicano le route tramite generazioni compare-and-swap
indicizzate dall'intera tupla proprietaria `(project, stack, app)`
(`expectedGeneration: null` solo alla prima pubblicazione; gli upstream sono
limitati ai valori letterali `127.0.0.1` o `::1`; `maxBodyBytes` è impostato per
impostazione predefinita a `16 MiB` con limiti compresi tra `1–128 MiB`):

| Comando | Effetto |
| ------- | ------ |
| `omnitron --json infra ingress status` | Stato in sola lettura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Verifica di ammissione in sola lettura (proprietà, porte riservate, schema, corrispondenza SAN/chiave del certificato; segnala `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging immutabile + reale esecuzione di `nginx -t` senza modificare `current` (`nativeConfigValidated: true`, restituisce `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Pubblicazione atomica tramite symlink + conferma della generazione in loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale) |
| `omnitron --json infra ingress remove <manifest>` | Rimuove un proprietario `(project, stack, app)` lasciando intatti gli altri tenant |
| `omnitron --json infra ingress restore <manifest>` | Ripristina un proprietario a `fromGeneration` protetto da `expectedGeneration` + `expectedOwnerRevision` senza influire sugli altri tenant |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Annulla il passaggio di consegne iniziale di sequenza 1 dall'origin legacy prima che si unisca un secondo tenant |
| `omnitron --json infra ingress recover` | Completa o annulla un journal di pubblicazione o takeover interrotto dopo un crash |

Per mettere un tenant in manutenzione durante un deployment senza disturbare gli
altri tenant, mantieni i suoi domini, il TLS e `reservedPorts` e sostituisci le
relative location con `[{ "path": "/", "deny": 503 }]` (restituisce `503`,
`Retry-After: 60`, `Cache-Control: no-store`). Per la migrazione iniziale da un
origin su rete host gestito dall'app, fornisci un descrittore `takeover`
(`containerId`, `containerName`, `expectedLabels` e probe `certificateSha256`
DER foglia fissato) alla prima esecuzione di `validate`/`apply`;
`stack start --infrastructure preserve --dry-run` traccia il predecessore
verificato sotto `retainedIngress`. Un `stack stop` completo può ora terminare
la rimozione del progetto originale dopo che le sue route sono state ritirate,
verificando la generazione di servizio successiva, il proxy host attivo e
l'identità del predecessore ritirato, bloccando al contempo la ricreazione
automatica durante un arresto incompleto. Consulta
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md).

## Root di storage e prenotazioni batch {#storage-roots-and-batch-reservations}

I job di lunga durata che fanno crescere volumi locali o object storage MinIO
possono coordinare la capacità tramite prenotazioni SQLite gestite dal
controller anziché competere per lo spazio libero su disco. Salva le identità
dei filesystem locali all'istanza (`device` + `inode`) per immagini VM,
backing storage e directory scratch con
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(i valori iniziali possono essere preimpostati tramite `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`, resi
persistenti sotto `SavedDaemonConfig.storageRoots` e mai esposti nelle
impostazioni RPC del daemon). Su un master daemon gestito con root di storage
virtuali configurate, queste stesse root attivano anche la
[protezione della riserva delle metriche del controller](./observability.md#metric-persistence-and-confirmation).

Tre subpath pubblici espongono gli helper condivisi per ammissione, budget e
collegamento dei worker attendibili:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `StorageJournalFullError`, più i tipi
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — prenota la
  crescita di picco tra dispositivi condivisi, limiti per singolo mount e root
  VM/backing/scratch (tenendo conto della crescita `2x` su `minio-data`), invia
  ciascun batch rispetto a un'osservazione aggiornata
  (`OmnitronInfra.observeStorage`, `storageStatus`, `guardStorageDecline`,
  `reserveStorage`, `submitStorage`, `settleStorage`) e mantiene i ticket
  pendenti tra i riavvii del controller. Passa `observedSettlement: true` su
  `StorageBatch` per richiedere l'uguaglianza profonda esatta del ticket
  (`isDeepStrictEqual`) su `submitStorage`/`settleStorage`, la riverifica
  completa di **ogni** blocco attivo prima dell'invio (fallendo se un blocco è
  cambiato durante l'esecuzione dell'osservazione aggiornata) e una nuova
  osservazione post-scrittura (`settleStorage({ ticket, outcome, snapshot })`)
  corrispondente al proprietario e alla topologia correnti prima di rilasciare
  la capacità (se un controller legacy omette `observedSettlement: true` sul
  lease restituito, `runStorageBatch` annulla la prenotazione non ancora inviata
  e restituisce `{ state: 'reconcile', batch }` invece di ripiegare su una
  scrittura non protetta). Chiama
  `readStorageHeadroom(authority, policy, observation)` (passando
  opzionalmente un quarto argomento `peak: StoragePeak`) per calcolare il margine
  disponibile di base verificato dal proprietario (`StorageHeadroom`) o il
  margine combinato al picco pianificato (`StoragePeakHeadroom`, inclusi
  `requiredBytes`, `deficitBytes` e `fitsPeak`) usando esattamente lo stesso
  modello di budget del pool utilizzato per l'ammissione, senza aggiornare
  l'inventario né prenotare spazio (`storageStatus({ ...scope, headroom: snapshotId })`
  associa `StorageStatus.headroom` allo snapshot conservato dal proprietario e
  alla baseline dei blocchi attivi). Usa `storageTopology(snapshot)` e
  `storageSuccessor(previous, successor)` per ispezionare le chiavi di topologia
  e convalidare epoche di esecuzione più recenti tra i cambi di istanza. I
  batch versionati inviano `jobVersion` a 64 cifre esadecimali e
  `withdrawalDigest` su `reserveStorage` (richiedendo
  `snapshot.readyDecline === true` quando `withdrawalDigest` è impostato) e
  verificano `outstandingVersionDigest`, `withdrawalDigest` e
  `outstandingTopology` tramite `storageStatus` sia dopo `reserveStorage` sia
  dopo `submitStorage` prima di rivendicare/eseguire o completare il
  regolamento; quando `withdrawalDigest` è impostato, i rifiuti per capacità
  (`paused_capacity` inclusi `insufficient` / `expired`), l'assenza di
  `observedSettlement: true` sul lease restituito o la scadenza del ticket prima
  dell'invio mantengono la prenotazione e restituiscono
  `{ state: 'reconcile', batch }` finché `declineReady` non verifica il ritiro
  e avanza la revisione. Prima della preparazione al riavvio del runtime, del
  blocco di rollback o del passaggio di consegne del backend, `OmnitronDaemon`
  chiama `StorageAdmission.assertDrained()` e rifiuta il passaggio di consegne
  finché rimane in sospeso qualsiasi blocco di storage o decline guard attivo.
  Dopo una risposta persa, riconcilia tramite `OmnitronInfra.storageStatus`
  prima di effettuare un nuovo regolamento o un nuovo invio.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — calcola la riserva
  per filesystem (1/64 della capacità limitato tra 1 e 8 GiB) e il margine di
  scrittura MinIO (soglia minima dell'1% più 1 GiB per parti di dimensione
  sconosciuta oppure `2x` per parti di dimensione nota), ed espone
  `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) emesso da
  `omnitron --json backend install` quando i controlli sulla riserva oppongono
  un rifiuto prima di creare una copia. Console **Container → Verifica spazio** e
  `omnitron doctor --volumes-only` leggono questi stessi margini.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — avvia un
  **nuovo** `BootstrapProcess` installato dedicato a istanza singola
  all'interno del processo proprietario attendibile e collega un singolo
  `StorageExecutor` a rivendicazione unica all'istanza Titan installata, senza
  unirsi a un worker esistente né rilevare executor dagli export del worker o
  dalla configurazione. Convalida un rigoroso oggetto di opzioni a 9 chiavi
  (`bootstrapPath` come entry attiva originale, `processName`, `definitionName`
  opzionale quando un alias di release differisce da `defineSystem().name`,
  costruttore `root` esatto, `InstalledRuntimeContext` verificato dal vivo con
  `entry.mode === 'bootstrap'`, `executor` a rivendicazione unica, `approval`
  non nullish, `recoveryId` opzionale e un controllo di liveness/lease
  `current()` invocato a ogni confine di avvio). Rifiuta standby, `requestOnly`,
  `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, pool
  multi-istanza o un hook `afterCreate` mancante. Esegue
  `executor.prepareAttachment(app, root, approval, recoveryId)` prima di
  `afterCreate(app, ModuleClass)`, invoca sempre `cancel()` nel blocco
  `finally` e attende `attached` quando `{ staged: true }`, mantiene aperto
  l'executor solo alla conferma di `attached === true` e garantisce uno
  smontaggio idempotente a chiusura singola in caso di rifiuto, errore o
  `shutdown()`.

### Job di storage attendibili e journal locale limitato {#trusted-storage-jobs}

Per gli scheduler attendibili che devono sopravvivere ai crash dei worker senza eseguire due volte le operazioni o rilasciare prematuramente la capacità riservata, abbina `openStorageJournal` a `bindStorageJob` (vedi [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md)):

- **Pinning della policy (`StorageJobPolicy`) e verifica preliminare di copertura (`doctor --storage-job`)**:
  fissa `project`, `stack`, `job`, `expectedOwner`, fino a `32` destinazioni
  `(service, role)` univoche (`role` tra `'postgres-data' | 'postgres-wal' |
  'minio-data'`, `containerId` esadecimale a 64 caratteri, `startedAt`, `mount` assoluto,
  `maxBytes` positivo) e un `maxScratchBytes` opzionale. Ogni pin `'postgres-data'` richiede
  un pin `'postgres-wal'` corrispondente per lo stesso `service` (e viceversa). Esegui
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, di proprietà del
  chiamante, senza link né permessi di scrittura per gruppo o altri utenti; mutualmente esclusivo con
  `--compare-volumes`) per verificare la copertura della policy tramite una singola chiamata
  `OmnitronInfra.observeStorage()` senza riservare spazio né inviare scritture
  (`data.jobCoverage` con ordinali di destinazione in base 1, `'scratch'`,
  `writeVerified: false` e rilevamento `infra.storage-job` in caso di copertura incompleta).
- **Invarianti di runtime e filesystem (`openStorageJournal`)**: carica
  `node:sqlite` in modo lazy e richiede **POSIX + `node:sqlite` con
  `enableDefensive` e `StatementSync.prototype.iterate`** (baseline testata:
  **Node.js 24.13.0**). Il percorso del journal deve essere un percorso canonico privo di symlink
  all'interno di una directory `0700` di proprietà di `process.getuid()`, con un file `0600`
  a singolo link (`umask 077` consigliata) e una `integrityKey` stabile a 32 byte
  archiviata al di fuori di SQLite (azzerata alla chiamata di `close()`). Passa
  `create: true` **una sola volta** durante il provisioning e omettilo negli avvii ordinari.
  Tutti i metadati e i record per singolo slot hanno padding a lunghezza fissa e sono sigillati
  con HMAC-SHA256, in modo che gli aggiornamenti terminali non facciano mai crescere il database
  a capacità massima e nessun ID applicativo, owner, mount o hash in chiaro compaia su disco.
- **Capacità limitata (`StorageJournalFullError`)**: `maxEntries` ha come valore predefinito
  `1024` ID nell'intero ciclo di vita (incluse le voci regolate e sottoposte a rollback).
  `store.capacity()` restituisce `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — con `maxEntries = 1024`,
  `maxDatabaseBytes` è `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` è `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) e
  `quotaBytes` è `25.75 MiB`. L'esaurimento del budget di ID o della quota del filesystem
  genera `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Esecuzione, ritiro e ripristino con fencing**: chiama `store.approve(approval)`
  solo per un'operazione autorizzata mai vista prima, rendi persistente la
  `StorageJobKey` restituita ed esegui `jobs.run(key.id)`. `run(id)` utilizza
  `observedSettlement: true`, verifica l'owner corrente, la versione persistita del job,
  la prova di ritiro e la topologia di storage prima dell'esecuzione, e restituisce
  `{ state: 'reconcile', batch }` in presenza di qualsiasi esito incerto. Dopo un riavvio,
  riapri il journal senza `create: true`, verifica
  `store.matchesApproval(reconstructed, savedKey)` e chiama
  `jobs.reconcile(savedKey.id)` — `reconcile` non riserva, non invia e non
  esegue mai nuovo lavoro e non chiama mai `approve()`.
  - **`StorageApproval.evidence` e consultazione in sola lettura di obbligazioni/claim**: allega
    il campo opzionale `evidence: { proofSha256, review }` (entrambi SHA-256 esadecimali a 64 caratteri minuscoli)
    per vincolare le approvazioni allo schema `'storage-job/2'` (`+192` byte riservati per slot,
    richiesti verbatim in `matchesApproval`; le approvazioni legacy restano su
    `'storage-job/1'`). Usa `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`) per ispezionare una `StorageObligation` irrisolta con evidenza
    (comprese le prenotazioni scadute ma ancora pendenti) senza
    emettere, acquisire, inviare o regolare, e `store.readClaim(key,
    approval)` per uno snapshot locale `{ deadlineMs, dispatched }` anche dopo che
    l'owner ha chiuso il ticket (la scadenza non cancella mai un claim e nessuno dei due valori
    dimostra il commit applicativo).
  - **Guardie di rifiuto pre-approvazione (`OmnitronInfra.guardStorageDecline` e `TrustedJournal.declineUnapproved`):**
    quando rifiuti un candidato prima che `approve()` venga confermato, acquisisci
    un'esclusione durevole sul namespace tramite `guardStorageDecline` (`StorageDeclineGuard`,
    vincolata a `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`,
    `topology` e SHA-256 `guardBinding`), bloccando `reserve`, `submit`,
    `declineReady` e il passaggio di consegne dell'owner fino al rilascio con
    `result: 'declined-unapproved' | 'approval-won'` e `receiptDigest` (oppure
    al recupero con `recovery: { successor, fenceDigest }`). Nel journal
    locale, `store.unapprovedKey(input)`, `store.declineUnapproved(input)`
    (che scrive lo stato terminale `'storage-job/declined-unapproved/1'` nello stesso slot
    del journal per competere atomicamente con `approve()`) e
    `store.readUnapprovedDecline(input)` registrano e confermano i rifiuti
    pre-approvazione anche in caso di risposte perse.
  - **`store.declineReady(options: StorageDeclineOptions)`**: porta atomicamente
    una voce `'ready'` non acquisita a `'withdrawn'` (`StorageJobEntry['state']`),
    verifica `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`),
    richiede che il valore `measuredAt` dell'osservazione di ritiro sia strettamente maggiore
    di `sampledAfterMs` (orologio dell'owner), vincola qualsiasi eventuale guardia `approval-won` precedente
    tramite `release?: Readonly<StorageDeclineRelease>`, invia
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`
    e restituisce `true` solo dopo aver confermato che il controller ha registrato `declined`
    a `revision + 1` senza alcuna ricevuta applicativa (`StorageJobJournal.withdrawalDigest?`
    fornisce il digest della prova). Una conferma mancante mantiene l'obbligazione aperta.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: regolamento di emergenza
    a singolo tentativo per un job versionato, inviato, scaduto e comprovatamente confermato,
    in seguito alla perdita imprevista dell'owner, sotto un grant di esecuzione `successor`
    strettamente più recente (epoca maggiore e digest della policy radice identico).
    Richiede che `readFence(key)` restituisca una `StorageRecovery`
    (`outcome: 'committed'`, `successor`, `fenceDigest` esadecimale a 64 caratteri), due osservazioni
    recenti dopo la scadenza del ticket sotto `successor`, una topologia di storage invariata
    e registra nel ledger un limite inferiore durevole `minimumEpoch`.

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

Quando si migra uno stack da un'infrastruttura legacy di proprietà dell'host (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
viene eseguito sul socket Unix locale come protocollo di custodia esplicito
basato su sigillatura bilaterale Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Effetto |
| ------- | ------ |
| `omnitron retained-bindings identity` | Stampa l'identità della chiave pubblica del custode per la sigillatura bilaterale |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approva un ticket di binding legacy revisionato rispetto al suo digest esatto della dichiarazione |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sigilla o applica una capsula di binding approvata a un nuovo file di output |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoca un ticket di binding approvato in precedenza |

## Interfaccia CLI {#cli-surface}

| Comando | Effetto |
| ------- | ------ |
| `omnitron infra up` | Esegue il provisioning di tutta l'infrastruttura |
| `omnitron infra down` | Arresta e rimuove i container standalone di proprietà identificati tramite i loro ID Docker osservati. I rispettivi volumi vengono conservati. Il flag legacy `--volumes` restituisce un errore. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario dell'host locale oppure container osservati e configurazione dello stack selezionato |
| `omnitron infra logs [service] [-f] [-n N]` | Mostra in coda i log dei container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale oppure esegue una query SQL singola. Il comando restituisce lo stato di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale oppure esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Esamina, esegue o ispeziona le migrazioni per uno stack registrato (incluse le migrazioni di release locale preparate con `--release --ledger`) oppure esegue gli script di migrazione standalone del workspace in ordine di dipendenza. Vedi [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container standalone di proprietà riutilizzando i volumi esistenti. |

Quando più stack hanno lo stesso servizio su un unico host, seleziona esplicitamente lo stack proprietario. La CLI confronta le etichette di progetto e stack e apre il container ispezionato tramite ID. L'assenza di un database applicativo nell'ambito selezionato termina il comando con un errore. Per uno stack remoto, apri un terminale sul relativo nodo ed esegui lì il comando.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Riferimento completo: [CLI / Infrastruttura](./cli.md#infrastructure).

## Modalità di errore {#failure-modes}

| Sintomo | Causa | Soluzione |
| ------- | ----- | --- |
| L'app è bloccata su "waiting for infrastructure" | Servizio critico non integro o in timeout | Controlla con `omnitron infra status`; aumenta `startupTimeout` |
| `omnitron infra up` segnala una collisione di porte | Due stack competono per la stessa porta | Usa `portOffsets` nelle impostazioni dello stack |
| Il reconciler continua a ricreare un container | Immagine modificata ma cache obsoleta | `docker pull` o `omnitron infra reset` |
| Variabili d'ambiente fantasma nell'app | Vecchia dichiarazione del servizio non ripulita | Il phantom janitor gestisce la pulizia automaticamente; riesegui dopo la finestra di conservazione |
| L'health check ha esito positivo ma l'app non riesce a connettersi | Firewall di rete / mancata corrispondenza della rete Docker | Verifica che il container sia sulla rete corretta; controlla `omnitron infra logs <service>` |

## Anti-pattern {#anti-patterns}

- **Hardcoding `DATABASE_URL` nel codice dell'app.** L'intero scopo del sottosistema è iniettarla automaticamente. Leggi `process.env.DATABASE_URL`.
- **Omettere `critical: true` sui servizi essenziali.** Senza di esso, l'app si avvia prima che il database sia pronto e va in crash immediato. Il valore predefinito è `true`; lascialo impostato.
- **Condividere un'istanza `redis` tra dev e staging senza offset di DB.** Gli spazi delle chiavi entrano in collisione. Usa `portOffsets` e `redisDbOffset`.
- **Usare il reset del container per svuotare un database.** Il reset conserva i volumi con nome. Usa la procedura di manutenzione revisionata specifica del database per modificarne il contenuto.
- **Incorporare segreti come valori letterali nei template delle variabili d'ambiente.** Usa il template `${secret:X}`; il daemon decifra il valore al momento dell'iniezione.
- **Aggirare il resolver per scrivere a mano file Docker Compose.** Le divergenze rispetto a `omnitron.config.ts` causano cicli continui del reconciler.

## Prontezza prima del provisioning {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` oppure **Stacks → Diagnose** prima di avviare un ambiente. Si tratta di un'osservazione, non di un'esecuzione dry-run degli hook applicativi: risolve il piano infrastrutturale locale utilizzando lo stesso resolver del provisioning, senza riservare porte né registrare un nuovo owner.

I requisiti di database e bucket dedotti automaticamente vengono preservati anche in presenza di override espliciti di porte o credenziali. Dichiarazioni in conflitto per lo stesso container rifiutano il piano anziché scegliere silenziosamente la specifica della prima applicazione. Un preset di servizio non valido fa fallire la risoluzione invece di ripiegare su un piano legacy diverso. Vedi [Report di prontezza della Console](./console.md#stacks) per la copertura e [Codici di uscita CLI](./cli.md#stack-management) per l'automazione.

## Vedi anche {#see-also}

- [Configurazione](./configuration.md) — dove risiede `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Riferimento servizi](./services-reference.md) — metodi di `OmnitronInfra`
- [Architettura](./architecture.md#infrastructure-subsystem) — dove si colloca questo componente
