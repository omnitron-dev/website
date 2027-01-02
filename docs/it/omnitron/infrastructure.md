---
sidebar_position: 8
id: "it/omnitron/infrastructure"
slug: "/it/docs/omnitron/infrastructure"
title: "Infrastruttura"
description: "Provisioning dichiarativo di Postgres / Redis / S3 / container personalizzati."
locale: "it"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# Infrastruttura {#infrastructure}

Omnitron tratta l'infrastruttura come **dipendenze dichiarative delle
tue app**. Un'app dichiara ciò di cui ha bisogno (un database Postgres,
un'istanza Redis, un demone blockchain personalizzato, qualsiasi cosa). Lo
stack proprietario esegue il provisioning dei servizi mancanti, risolve i parametri di connessione e
li inietta all'avvio dell'app. Una node allocation o uno stack gestito esternamente utilizza
impostazioni di connessione esplicite senza eseguire il provisioning di un'altra copia di tali servizi.

Usa il [workspace della topologia](./topology.md) per ispezionare posizionamenti e binding.
Riparazione cross-node, posizionamento consapevole delle risorse e ripristino dei dati seguono il
[design del control plane](./resilient-control-plane.md); il solo provisioning di un container
non implementa tali garanzie.

Verificato rispetto a `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — servizio orchestratore
- `service-resolver.ts` — seleziona il provider corretto per ciascuno stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — ciclo di vita per singolo stack
- `server-registry.ts` — registro delle connessioni bare-metal
- `config-normalizer.ts` — validazione dello schema
- `host-ingress.service.ts` — ciclo di vita dell'ingress host condiviso
- `host-ingress-config.ts` — configurazione dell'host gateway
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
con queste variabili d'ambiente". Il resolver collega i due livelli
tra loro.

## Titolarità dell'infrastruttura {#infrastructure-ownership}

Il rilevamento delle dipendenze stabilisce di cosa ha bisogno un'applicazione. Non concede a ogni
nodo il permesso di eseguire il provisioning di quella dipendenza o di lanciarne le migrazioni. Il campo
`infrastructureOwnership` di uno stack dichiara tale responsabilità:

| Modalità | Responsabilità |
| --- | --- |
| `stack` (predefinita) | Lo stack unisce i requisiti rilevati con le dichiarazioni dell'infrastruttura, esegue il provisioning dei servizi e gestisce le relative migrazioni |
| `controller` | Una node allocation locale generata avvia le applicazioni utilizzando le impostazioni di connessione fornite dal controller; il suo `managedOrigin` identifica il progetto/stack sorgente |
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
della sua node allocation non deve reinterpretare i requisiti dell'applicazione come nuovi
container `sample/deployed`, sostituire gli endpoint predefiniti di database/Redis o rieseguire
le migrazioni. L'allocazione generata conserva la configurazione risolta dell'applicazione
e il suo binding esplicito alla sorgente. Ciò regola le fasi di provisioning e migrazione di
Omnitron; gli hook di avvio gestiti dall'applicazione continuano a seguire la configurazione
dell'applicazione stessa e devono rispettare la medesima policy di titolarità.

Le modalità non proprietarie si applicano solo alle allocazioni locali delle applicazioni, non allo
stack remoto/cluster del controller. Rifiutano le dichiarazioni infrastrutturali a livello di stack e
`serviceOverrides`, e ignorano i valori predefiniti dell'ecosistema appartenenti ad altri stack;
fornisci le connessioni dell'applicazione esplicitamente. Uno stack proprietario
può comunque utilizzare override esterni per singolo servizio quando solo alcune dipendenze
sono esterne. La diagnostica di titolarità distingue questi casi da un demone Docker
non disponibile. La readiness esterna rimane **unknown** finché la raggiungibilità dell'endpoint,
le credenziali e lo schema non vengono verificati da controlli appropriati; saltare il provisioning
non dimostra che un database sia pronto.

Un aggiornamento della titolarità può rilasciare monitor in-process obsoleti quando uno stack diventa
non proprietario. Non arresta né rimuove container, non altera volumi e non esegue migrazioni.
Un'allocazione legacy con `managedOrigin` ma senza una modalità di titolarità esplicita fallisce
in modo sicuro (fail-closed) finché non viene migrata. Una configurazione generata più vecchia senza binding non può essere identificata
dal suo nome; necessita di un binding sorgente verificato e di un runtime compatibile. Il nuovo
generatore non corregge retroattivamente i nodi già in esecuzione.

Un arresto di manutenzione con `--keep-infrastructure` conserva inoltre una policy durevole di
preservazione. L'avvio con preservazione revisionato ricontrolla le risorse native esistenti
senza eseguire il provisioning né rieseguire setup e migrazioni. Avvii semplici
e avvio automatico non possono aggirare tale policy. Segui la [revisione dell'avvio con preservazione](./cli.md#restart-with-preserved-infrastructure)
quando riprendi la release mantenuta; scegli una riconciliazione revisionata separatamente
solo quando tali modifiche sono intenzionali.

## La readiness include il setup obbligatorio dei servizi {#readiness-includes-required-service-setup}

Un container in esecuzione, una sonda di integrità nativa riuscita e il setup completato del servizio
sono fatti distinti. Omnitron li traccia tutti e tre. Un preset con `postProvision` deve
terminare correttamente prima che l'infrastruttura diventi pronta. La creazione del database PostgreSQL
e delle estensioni richieste, nonché la creazione dei bucket MinIO con accesso anonimo
disabilitato, sono passaggi di setup obbligatori. Un successo parziale non consente allo stack di segnalare
lo stato ready; la diagnostica identifica la dichiarazione fallita.

Usa `omnitron infra status --stack <project>/<stack>` o `omnitron stack status
<project> <stack>` per vedere lo stato del setup e il motivo. La Console mostra le stesse evidenze
in Containers e nell'infrastruttura dello stack. La colonna health di Docker resta il risultato
della sonda nativa; può indicare `healthy` accanto a un setup fallito. `pending` indica che il setup non è
ancora completato, `ready` ne conferma il completamento per la generazione del container osservata
e `failed` include la relativa motivazione. Un'osservazione del setup assente **non è verificata**;
un demone più vecchio o un elenco solo nativo non può dimostrare che il setup sia riuscito. Quando il
demone locale non è disponibile, `infra status` senza ambito etichetta i dati solo nativi.

Senza `--stack`, l'inventario copre questa macchina. Con `--stack example/dev`,
il controller risolve il progetto e lo stack pubblici, quindi seleziona i container locali
tramite le loro etichette di titolarità registrate. Per uno stack remoto o cluster la risposta
proviene dai suoi nodi. Un nodo che segnala zero servizi viene identificato separatamente
da uno che non ha segnalato il proprio inventario. Una copertura per-nodo incompleta restituisce
un codice di uscita diverso da zero e preserva le righe dei nodi che hanno risposto. Se il controller
non riesce a risolvere lo stack richiesto, il comando segnala l'errore.

Un setup fallito viene ritentato con backoff limitato finché la salute nativa lo consente. Ciò
non riavvia un container altrimenti healthy. Una nuova identità del container, l'orario di riavvio
o dichiarazioni di setup modificate invalidano la conferma precedente. Il passaggio di consegne del backend
preserva le osservazioni; il polling nativo non può cancellare un setup fallito. Un
backend più vecchio non applica queste nuove diagnostiche di setup dopo un rollback.

Gli hook di preset personalizzati devono essere idempotenti e sollevare un'eccezione al fallimento di qualsiasi passaggio obbligatorio.
Le estensioni PostgreSQL devono esistere nell'immagine selezionata. I tentativi di setup di MinIO ripristinano
`anonymous=none` anche per un bucket creato da una configurazione più vecchia. Gli errori di setup
utilizzano la diagnostica Titan e oscurano le credenziali note dei servizi prima di troncare il testo.
Un risultato di readiness dell'infrastruttura non attesta le migrazioni dello schema applicativo,
i servizi esterni o la salute end-to-end dell'applicazione; questi dispongono di controlli separati.

Il controllo di regressione nativo `node test/runtime/preset-readiness.mjs dist` (da
`apps/omnitron` dopo la build) richiede immagini preset di PostgreSQL e MinIO nella cache.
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

- **Preset abbreviato** — `{ preset: 'postgres', config?: {...} }`. Il
  registro dei preset espande la configurazione in un `IServiceRequirement` completo.
- **Requisito completo** — oggetto `IServiceRequirement` diretto per
  servizi personalizzati.

### Preset integrati {#built-in-presets}

| Preset | Tipo | Porte predefinite | Note |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | Estensioni, database e versione configurabili |
| `redis` | cache | `6379` | Policy `maxmemory` configurabile |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, quota, pubblico/privato |
| `openresty` | gateway | `8080` | Monta `configDir`, Lua con hot-reload |
| `tor` | daemon | configurabile | Supporto hidden service |

I preset sono versionati: aggiornare la versione di omnitron può modificare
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
e produce l'injection delle variabili d'ambiente per singola app.

### Booleani abbreviati {#shorthand-booleans}

| Dichiarazione | Effetto |
| ----------- | ------ |
| `"database": true` | Crea automaticamente un database per questa app nel Postgres condiviso; inietta `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Suggerimento di dialetto (l'architettura dei preset supporta alternative; oggi solo `postgres` è integrato) |
| `"redis": true` | Assegna automaticamente un indice DB Redis nel container Redis condiviso; inietta `REDIS_URL` |
| `"s3": true` | Bucket predefinito sul MinIO condiviso (compilato dal Dockerfile MinIO fornito, salvo pin tramite `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket con nome specifico e quota |

`database.dedicated` e `redis.dedicated` esistono sull'interfaccia TypeScript per compatibilità futura ma **non vengono letti** dal resolver — ogni app in uno stack condivide un solo container PostgreSQL (database separati) e un solo container Redis (indici DB separati). Usa uno stack separato o un host `serviceOverrides.external` esplicito quando un'app richiede un server isolato.

### Infrastruttura personalizzata {#custom-infrastructure}

Per le app che necessitano di un'infrastruttura oltre i preset, dichiara un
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

| Template | Viene risolto in |
| -------- | ----------- |
| `${host}` | Hostname / IP risolto dal provisioner |
| `${port:<name>}` | Porta risolta per la porta con il nome indicato |
| `${secret:<name>}` | Valore decrittato del secret a runtime |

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

All'avvio l'app riceve letteralmente `SEARCH_URL=http://localhost:9200` e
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
`networkMode` su un servizio che dichiara già un `networkMode` predefinito, è necessaria
una variante dichiarata per il provisioner attivo (`docker` o `bareMetal`),
e ogni campo di comando o template presente nel blocco base
(`command`/`entrypoint` per Docker; `unitTemplate`/`configTemplate`/`installCommand`
per bare-metal) deve essere fornito esplicitamente dalla variante o dall'override invece
di ereditare silenziosamente il comando della rete originale.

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
non critici sono gestiti in modalità best-effort.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — disabilita il provisioning e punta a un server esistente.
- `docker: { ... }` — sovrascrive la configurazione Docker.
- `bareMetal: { ... }` — sovrascrive la configurazione bare-metal.
- `startupTimeout?: number` — sovrascrive la scadenza per la readiness all'avvio (ms).
- `critical?: true` — promuove un servizio opzionale a obbligatorio per questo stack; un override con ambito applicazione (`app/service`) non può attenuare un `critical: true` condiviso.
- `internalProbeAuth?: 'basic' | 'digest'` — forza [health probe JSON-RPC delimitati](#bounded-jsonrpc-probes) con un volume `probe-netrc` dedicato in sola lettura montato in `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, senza `jsonrpc.auth` inline). Gli override con ambito applicazione non possono modificare un `internalProbeAuth` condiviso.
- `disabled: true` — salta completamente questo servizio per questo stack.

Gli override possono anche avere ambito applicazione utilizzando chiavi `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker è il provider predefinito per gli stack `dev` / `test`. Il provider:

1. Scarica l'immagine (se non è presente in locale).
2. Crea la rete del container se mancante.
3. Avvia il container con porte, volumi e variabili d'ambiente dichiarati.
4. Esegue il polling dell'healthcheck di Docker finché non risulta healthy (o fino a `startupTimeout`).
5. Segnala `ContainerState` al resolver.

Il ciclo di vita dei container è riconciliato: il provider verifica periodicamente che i servizi dichiarati corrispondano ai container in esecuzione. I container che presentano drift vengono riavviati; quelli orfani vengono rimossi.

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

Si noti che `volumes` è una **mappa** (`name → path | spec`), non un array, e le variabili d'ambiente del container sono `environment` (non `env`). Non esiste alcun campo `privileged` / `capabilities`.

#### Gruppi di servizi interni isolati {#isolated-internal-service-groups}

L'impostazione `docker.network: { name: '<group>', internal: true }` inserisce un servizio in un bridge Docker isolato locale allo stack denominato `omni-internal-<sha256([project, stack, group])>` con etichette di proprietà (`omnitron.network-group`, `omnitron.network-id`). Le reti ordinarie e gli ID di rete Docker abbreviati non possono unirsi a un gruppo interno. I servizi interni applicano un hardening rigoroso:

- **Nessun riavvio automatico né escalation dei privilegi:** `restart` ha come valore predefinito e obbligatorio `'no'` (e il riavvio automatico preservato per exit-255 è disabilitato), `critical` non può essere `false`, sono vietati `extraHosts`, mount di `docker.sock`, namespace dell'host ed escalation dei privilegi, e i listener pubblicati sono solo su loopback (`127.0.0.1`).
- **Pubblicazione esplicita delle porte (`publishPorts`):** limita i listener su loopback a un elenco non vuoto di porte nominate distinte. I template `${port:<name>}` nelle variabili d'ambiente dell'applicazione possono fare riferimento solo alle porte pubblicate, i controlli di health dei container continuano a usare le porte interne del container e gli override con ambito applicazione non possono rimuovere o estendere una lista `publishPorts` condivisa.
- **Pinning di volumi privati rootless:** i nuovi volumi con nome vengono allocati solo su un motore Docker locale rootless (`name=rootless`) a partire da directory `_data` vuote, registrano `omnitron.volume-owner`, un nuovo UUIDv4 `omnitron.volume-creation` e una ricevuta SHA-256 `omnitron.internal-volumes` propagata solo attraverso ricreazioni di predecessori verificate.
- **Osservazione dei worker:** il controller propaga `managedServiceGroups` alle allocazioni dei nodi, fissa le identità di container, processi ed endpoint prima dell'avvio, forza i processi supervisionati in quell'app a `critical: true` ed espone `RUNTIME_CONTEXT.observeInternalGroup(group)` (restituendo `workersReady: true` solo quando tutti i worker e la relativa release di avvio sono confermati online). Vedi [Orchestrator — osservazione dei servizi interni](./orchestrator.md#internal-service-group-observation).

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

Le dimensioni della memoria utilizzano le unità binarie di Docker. Un limite o una prenotazione di RAM positiva deve essere almeno di 6 MiB; una prenotazione non può superare un limite rigido diverso da zero. La prenotazione è un obiettivo soft, non un tetto rigido. Un valore zero per memoria o CPU rimuove tale limite; non configura lo swap. I valori della CPU devono essere finiti, non negativi ed esattamente rappresentabili in nano CPU. Una dimensione di memoria condivisa pari a zero seleziona il valore predefinito di Docker. Il campo di primo livello `docker.shmSize`, se presente, sovrascrive `docker.resources.shmSize`.

La validazione viene eseguita prima di creare reti, volumi o container. Dopo la creazione, Omnitron controlla l'effettiva `HostConfig` di Docker, inclusi gli override della quota CPU; un'etichetta della specifica desiderata da sola non garantisce che i limiti siano applicati. La stessa osservazione partecipa alla riconciliazione dell'infrastruttura e all'adozione durante l'handoff.

**Deployment esistenti:** le versioni precedenti potevano mantenere le dichiarazioni delle risorse senza passarle a Docker. La riconciliazione ora segnala tali container come da ricreare, inclusi i servizi stateful. Ispeziona il piano, i volumi con nome, i pin delle immagini e i limiti effettivi prima di una finestra di manutenzione. Un handoff del backend deve rifiutare un'infrastruttura non corrispondente anziché accettarla silenziosamente; quando è richiesta la ricreazione, sono previsti nuovi ID per i container sostitutivi. I volumi con nome esistenti vengono riutilizzati, ma la sostituzione del container interrompe il servizio.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

I volumi con nome vengono creati su richiesta e sopravvivono ai riavvii dei container. I bind mount leggono dai percorsi dell'host così come sono.

## Provider bare-metal {#bare-metal-provider}

Per gli stack `prod` (o ovunque non si voglia usare Docker), dichiara gli hint di provisioning bare-metal. Questi indicano a Omnitron come installare, individuare e validare il servizio sull'host di destinazione:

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

Per un host esterno non gestito direttamente, preferisci uno `serviceOverride` di stack con `external: { host, ports }` (vedi sotto): in questo modo il provisioning viene disabilitato e viene configurata solo la connessione.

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

Qui non è presente alcun livello di service discovery (nessun provider `consul` / `k8s`): la configurazione bare-metal descrive l'installazione e il layout su disco. Gli endpoint esterni attivi vengono collegati tramite `serviceOverrides.external`.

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

`omnitron infra inspect <project>/<stack>` legge gli indici locali e segnala le versioni installate e candidate, i pacchetti bloccati (hold) e le mancate corrispondenze delle sorgenti. Gli amministratori possono consultare le stesse evidenze in Console sotto **Stacks → Diagnose → Inspect hosts**. Il provisioning dello stack aggiorna gli elenchi dei pacchetti in una directory di stato APT privata non privilegiata con permessi `0700` prima di risolvere le versioni. L'anteprima elenca eventuali nuove dipendenze transitive. Il provisioning verifica nuovamente la selezione e rifiuta rimozioni, downgrade, modifiche ad altri pacchetti installati o un insieme di dipendenze modificato. Gli script dei maintainer dei pacchetti possono riavviare i servizi, quindi valuta un aggiornamento live in una finestra di manutenzione. I controlli sui pacchetti vengono eseguiti durante l'ispezione e il provisioning. Configura una manutenzione programmata delle patch sull'host quando hai bisogno di aggiornamenti tra un deployment e l'altro.

Per i servizi bare-metal distribuiti come archivi verificati anziché pacchetti della distribuzione, dichiara `binaryRelease` (`name`, `version`, `executables` e `archives[arch]` per architettura con `url`, `sha256` e l'opzionale `directory`). Il provisioning verifica il digest dell'archivio ed estrae gli eseguibili in `/opt/omnitron/binaries/<name>/<version>` utilizzando il verificatore Python 3.9+ dell'host.

Il preset Docker `tor` ha un ciclo di vita dei pacchetti separato. Il suo entrypoint Alpine 3.24 risolve Tor dal ramo stabile all'avvio, anche quando il container ha già un pacchetto installato. I processi in esecuzione mantengono i propri binari correnti fino al riavvio. Ispeziona separatamente il proxy di sistema e il gateway onion.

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

Lo stato di health è un probe Docker corrente solo finché il container è in stato `running`. Un container arrestato, in pausa o in riavvio segnala il proprio stato del ciclo di vita e `health: none`; il probe salvato da Docker dell'esecuzione precedente non viene riutilizzato come verdetto corrente. `startedAt` e `healthCheck` (`{ completedAt, exitCode }`) vengono popolati su `IStackInfraStatus['services'][name]` solo quando il container è `running`, `exitCode` è un intero sicuro e il confronto con precisione al nanosecondo conferma `completedAt >= startedAt` — i probe provenienti da un'incarnazione precedente del container vengono scartati anche all'interno dello stesso millisecondo. `healthCheck` rappresenta i metadati diagnostici dell'ultimo probe nativo completato (distinti dallo stato aggregato `health`, e possono ripetersi tra un polling e l'altro finché non viene completato un nuovo probe). L'ammissione di preservazione e `doctor` (`infra.health-probe`) impongono probe nativi recenti: la stringa aggregata `healthy` di Docker non è più sufficiente se l'ultimo probe completato per la coppia corrente `(containerId, startedAt)` è mancante, obsoleto (più vecchio di 60 secondi per impostazione predefinita o di `interval + timeout`) oppure fallito (`exitCode !== 0` o `failingStreak > 0`); il preflight di preservazione segnala `probe-pending` quando un probe obsoleto o fallito si trova su una generazione di container invariata e altrimenti sana (consentendo all'accettazione post-avvio di attendere entro la propria scadenza di osservazione) e blocca con `probe-unverified` quando non è possibile stabilire l'evidenza del probe. I fallimenti di uscita, gli OOM kill e le relative motivazioni rimangono disponibili in `error`. La stessa lettura alimenta CLI, Console (**Not ready**) e la topologia.

Dopo un riavvio locale del daemon Docker, i container mantenuti con `always`/`unless-stopped` usciti con codice `255` vengono ripristinati automaticamente quando un container gemello si è riavviato entro due minuti, e un checkout gateway ricaricato verifica i propri alberi montati e i byte Lua rispetto ai worker sostitutivi (usa `omnitron stack revalidate --checkout-restart` o `xec update revalidate` per gestire i backend più vecchi).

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

Dopo aver riletto la configurazione di un progetto, l'avvio del relativo stack arrestato
o in errore risolve nuovamente la dichiarazione corrente dell'infrastruttura. Il gestore
locale e il nodo ricevente applicano questo piano attraverso lo stesso percorso di
provisioning. Un observer esistente viene riutilizzato; la sua prima dichiarazione non è
una cache permanente. L'avvio di uno stack già in esecuzione rimane idempotente e non
distribuisce modifiche di configurazione.

La modifica di un'immagine, di una variabile d'ambiente, di un mount, di un comando o di
un health check nativo passa attraverso la normale riconciliazione delle specifiche.
Vengono ricreati solo i container interessati; i servizi invariati mantengono le loro
identità native. I volumi con nome rimangono al loro posto. La modifica della
configurazione di un database o di un bucket invalida il precedente risultato di
readiness anche se la specifica del container è invariata, e la configurazione richiesta
deve avere nuovamente successo. La sostituzione del container può interrompere il
servizio interessato: pianifica tale interruzione e verifica la compatibilità di
dati/schema prima di applicare una dichiarazione modificata.

Il candidato completo viene risolto prima di sostituire la definizione precedente. Gli
sweep di health precedenti, la riconciliazione nativa e la pulizia degli endpoint vengono
completati per primi. Provisioning, arresto, aggiornamento della ownership o passaggio di
consegne del backend concorrenti non possono confermare silenziosamente un'operazione in
conflitto per lo stesso stack. Un tentativo fallito conserva l'observer e lo stato
desiderato accettato per la diagnosi e un nuovo tentativo. Una risoluzione non valida
lascia intatta la definizione precedente.

La rimozione di una dichiarazione rilascia il relativo observer; **non** elimina quel
container né i suoi dati. La rimozione esplicita richiede comunque il normale percorso di
arresto sottoposto a revisione per le risorse di proprietà dello stack. Anche
l'aggiornamento della ownership di solo monitoraggio rimane separato: non può modificare
la specifica di un container mantenuto.

Esegui `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
da `apps/omnitron` dopo la build per testare la riconfigurazione nativa, il retry
idempotente e l'arresto/avvio sottoposto a revisione con una sentinella di volume
mantenuta. La fixture utilizza due container isolati da `alpine:3.24` in cache, non
pubblica alcuna porta e rimuove solo i propri container e il volume temporaneo dopo la
verifica.

### Un container arrestato ritorna in esecuzione {#a-container-you-stopped-comes-back}

Questo è il comportamento che gli operatori incontrano per primo ed è facile scambiarlo
per qualcos'altro. **Un servizio dichiarato che non è in esecuzione viene avviato di
nuovo entro un tick** — fino a 30 secondi dopo averlo arrestato, `docker stop` sembra
annullato. Il daemon registra `Service not running — auto-restarting`.

Vale la pena saperlo prima di provare a riprodurre un disservizio sull'infrastruttura:
`docker stop sample-dev-redis` dura solo fino al successivo tick di riconciliazione,
anziché mantenere il servizio fermo. Il `RestartCount` proprio del container rimane `0` —
non è stato Docker a farlo — mentre `StartedAt` cambia, ed è così che si distingue
questo comportamento da una restart policy di Docker. Per mantenere fermo un servizio,
arrestalo tramite `omnitron infra down` (che rappresenta un intento dichiarato, non una
deriva che il reconciler corregge), oppure avvia un container temporaneo non gestito dal
daemon.

### Quando smette di riprovare {#when-it-stops-trying}

Un riavvio fallito entra in backoff esponenziale: 30 secondi, raddoppiando fino a un
tetto massimo di 15 minuti. Il ripristino di un container in esecuzione **unhealthy**
utilizza lo stesso ritardo e conta ogni tentativo di ricreazione, inclusa una creazione
riuscita il cui nuovo container non è diventato healthy. `starting`, uno stato di health
sconosciuto e una chiamata di creazione riuscita non determinano il ripristino. Un
container in esecuzione osservato come `healthy` (o che non dichiara alcuna probe
nativa), senza alcun setup richiesto fallito, azzera il ritardo. Il backoff rimane
visibile nel log diagnostico del daemon.

Il ripristino dello stato unhealthy richiede tutte le seguenti condizioni:

- Probe Docker diverse, completate e fallite per lo stesso ID completo del container e lo
  stesso `StartedAt`; la rilettura di un singolo risultato memorizzato nella cache non
  conta come un altro fallimento.
- Almeno 60 secondi dalla prima osservazione valida di quella incarnazione unhealthy, con
  un nuovo fallimento alla scadenza o successivamente.
- Un'ultima probe non più vecchia di 60 secondi, non datata nel futuro né precedente
  all'avvio corrente del container. Evidenze native mancanti o non valide lasciano il
  container al suo posto e registrano nei log il motivo per cui il ripristino è in
  attesa.
- Un ritardo di retry scaduto e un'ispezione nativa aggiornata immediatamente prima della
  rimozione. Un container ripristinato, riavviato o sostituito annulla tale decisione.

Lo stato `restarting` proprio di Docker è lasciato alla sua restart policy nativa. Il
ripristino automatico dello stato di health e il normale provisioning utilizzano lo stesso
lock di mutazione per container, ed entrambi si svuotano prima che la ownership del
monitoraggio venga ceduta. Può essere rimosso solo l'esatto ID nativo con le etichette di
allocazione Omnitron corrispondenti. L'output del comando della probe è escluso da
`healthCheck`; i metadati contengono solo il tempo di completamento e il codice di uscita,
in modo che l'output del comando non possa trapelare attraverso questo campo diagnostico.

Il passaggio di consegne del backend conserva le evidenze native dei fallimenti e i
ritardi di retry. L'importazione di uno snapshot più vecchio avvia una nuova finestra di
conferma: i conteggi storici dei poll non possono dimostrare fallimenti distinti. Un
rollback a un backend precedente ripristina la policy di ripristino di quella versione;
non conserva le garanzie di sicurezza più recenti.

Per verificare i timestamp reali delle probe Docker e il tempo di grazia trascorso,
esegui `node test/runtime/native-health-recovery.mjs dist` da `apps/omnitron` dopo la
build. Utilizza un'immagine `alpine:3.24` in cache in un singolo container usa e getta
con 0,25 CPU, 32 MiB di memoria, senza rete, porte o volumi. Osserva il fallimento e il
ripristino effettivi per almeno 60 secondi, quindi rimuove solo il proprio container.

## Janitor degli endpoint fantasma {#phantom-endpoint-janitor}

Le app che vanno in crash o vengono rimosse lasciano iniezioni di
variabili d'ambiente obsolete nello state store. Il phantom janitor ripulisce questi residui:

- Endpoint referenziati solo da app rimosse → contrassegnati come fantasma.
- Gli endpoint fantasma più vecchi della finestra di conservazione vengono eliminati
  dallo state store.
- I container Docker sottostanti non vengono rimossi a meno che non venga richiesto
  esplicitamente (l'operatore potrebbe voler conservare i dati).

## Secret nell'infrastruttura {#secrets-in-infrastructure}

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
`{ secret: 'X' }` fa riferimento a una chiave nello store crittografato
dei secret del daemon (`omnitron secret set X ...`). I secret vengono risolti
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

Quattro tipi di probe — `http`, `tcp`, `command` e `jsonrpc` (per daemon JSON-RPC 2.0
e nodi RPC). L'infrastructure gate li utilizza per decidere quando
sbloccare il gate di avvio per le app dipendenti.

### Probe JSON-RPC limitate e account probe privati {#bounded-jsonrpc-probes}

Gli health check JSON-RPC mantengono il comando `CMD-SHELL` esistente e il relativo
`containerSpecHash` a meno che non si abiliti esplicitamente `boundedProbe: true` (un
`docker.healthCheck` esplicito ha sempre la precedenza). Attivare o disattivare `boundedProbe`
modifica l'health check Docker immutabile e richiede la sostituzione del container
sottoposta a revisione in entrambe le direzioni (`--infrastructure preserve` rifiuta le mancate corrispondenze delle specifiche):

- **Timeout con budget e flag `curl` sicuri:** Richiede un `timeout` Docker esterno `>= 2ms`
  (predefinito `'10s'`). Omnitron assegna un budget al tempo totale di trasferimento pari all'80% del timeout
  Docker e al timeout di connessione pari alla metà di tale valore fino a `2s` (minimo `1ms`; es. `10s`
  → `2s` di connessione, `8s` `--max-time`) ed esegue `curl -q -sf --globoff --noproxy '*'`
  (disabilitando `.curlrc`, proxy e globbing degli URL). Senza `requireResult`,
  sostituisce la shell esterna con `exec curl ... --output /dev/null`.
- **Validazione rigorosa JSON-RPC 2.0 (`requireResult: true`):** Richiede
  `boundedProbe: true`, `curl` 8.4+ e `jq` all'interno del container. Limita la dimensione
  della risposta con `--max-filesize 65536` (64 KiB) e verifica che `curl` esca con `0`, HTTP `200`
  e un singolo oggetto JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, nessun campo
  `error`, `has("result")`, `.result != null` — `false` e `0` sono validi —
  e numeri finiti). L'assenza di `jq` fa fallire la probe; il corpo della risposta e gli errori di parsing vengono
  scartati affinché l'output della probe non possa trapelare.
- **Profilo di streaming rigoroso (`resultProfile: 'strict-v1'`):** Hardening opzionale
  che richiede `boundedProbe: true`, `requireResult: true`, `timeout` Docker esterno
  `>= 1s`, `/bin/sh` POSIX, `curl` 8.4+, `jq` 1.7+ (`--stream`), `timeout` di GNU
  coreutils (segnalazione al gruppo di processi senza `--foreground`) e un init
  del container che esegua il reaping dei discendenti terminati. `curl` riceve il 70% del
  timeout Docker (`--max-filesize 65536`), un watchdog indipendente `LC_ALL=C timeout
  --signal=KILL` all'80% termina l'intero gruppo di processi (incluso
  un parser `jq` bloccato) e `jq -ne --stream` rifiuta campi duplicati di primo livello
  nell'envelope (incluse varianti con escape e valori oggetto disgiunti),
  profondità di annidamento `> 64` e numeri non finiti/NaN prima che `jq` possa comprimerli.
  L'omissione di `resultProfile` preserva byte per byte i comandi generati
  esistenti.
- **Credenziali probe fornite dal vault (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Fornisci o ruota le credenziali con
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  che scrive `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in una
  directory `0700`). Monta la **directory padre** in sola lettura (`readonly: true`,
  mai un bind diretto sul file, che blocca il vecchio inode durante le rotazioni atomiche) in
  `docker.volumes`, quindi imposta `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` e ometti `auth`
  inline. Sui gruppi di servizi isolati, l'impostazione dell'override di stack
  `internalProbeAuth: 'basic' | 'digest'` applica automaticamente
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'` e
  un volume dedicato `probe-netrc` in sola lettura montato su `/run/probe/health.netrc`
  (popolato dall'inode locale fissato di `health.netrc` dopo la creazione del container
  senza scrivere credenziali nei digest o nelle receipt; `jsonrpc.auth` inline è
  vietato). I daemon autenticati tramite cookie richiedono un `command` o un `docker.healthCheck` personalizzato.

## Integrazione con l'API gateway {#api-gateway-integration}

Quando `gateway` è configurato (preset o personalizzato), Omnitron
materializza una configurazione OpenResty a partire dalla tua `configDir` più
le mappe upstream generate automaticamente (renderizzate da `gateway-render.ts` e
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

Ciò significa che il processo della tua app può cambiare porta e la configurazione
nginx scritta dall'operatore non cambia: la mappa upstream generata
punta sempre alla posizione corrente. Imposta `GATEWAY_UPSTREAM_TRANSPORT=unix`
quando instradi verso Unix domain socket locali; Omnitron apre solo regole
firewall TCP condizionali sull'host quando gli upstream TCP le richiedono.

## Ingress pubblico gestito dall'host {#host-owned-public-ingress}

Per gli host Linux di produzione multi-tenant, `OmnitronInfra` gestisce un unico
container OpenResty pubblico in modo indipendente dagli stack applicativi e dai
riavvii del demone. Questo container porta etichette dedicate
`omnitron.host-ingress.*` e omette intenzionalmente `omnitron.managed` e le
etichette di progetto e di stack, in modo che le dismissioni degli stack e un
normale `infra down` non lo selezionino mai. Lo stato e gli snapshot privati e
immutabili dei certificati risiedono in `~/.omnitron/host-ingress` (da
sottoporre a backup con permessi restrittivi); la pubblicazione usa `--pull never`
rispetto a un'immagine fissata tramite digest `@sha256:...`, un lock Linux
`flock` e limiti delimitati per il container (`1` worker, `1` CPU, `256 MiB` di
RAM, `64` PID, `64 MiB` di tmpfs).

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
identificate dalla tupla proprietaria completa `(project, stack, app)`
(`expectedGeneration: null` solo alla prima pubblicazione; gli upstream sono
limitati ai valori letterali `127.0.0.1` o `::1`; `maxBodyBytes` ha come valore
predefinito `16 MiB` con limiti compresi tra `1–128 MiB`):

| Comando | Effetto |
| ------- | ------- |
| `omnitron --json infra ingress status` | Stato in sola lettura: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Controllo di ammissione in sola lettura (proprietà, porte riservate, schema, corrispondenza SAN/chiave del certificato; segnala `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging immutabile + reale `nginx -t` senza mutare `current` (`nativeConfigValidated: true`, restituisce `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Pubblicazione atomica tramite symlink + conferma della generazione su loopback (supporta `preparedOwnerRevision` e il `takeover` legacy iniziale) |
| `omnitron --json infra ingress remove <manifest>` | Rimuove un singolo proprietario `(project, stack, app)` mantenendo intatti gli altri tenant |
| `omnitron --json infra ingress restore <manifest>` | Ripristina un proprietario a `fromGeneration` protetto da `expectedGeneration` + `expectedOwnerRevision` senza influire sugli altri tenant |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Ripristina il passaggio di consegne iniziale di sequence-1 dall'origine legacy prima che si unisca un secondo tenant |
| `omnitron --json infra ingress recover` | Completa o annulla un journal di pubblicazione o takeover interrotto dopo un crash |

Per mettere un tenant in manutenzione durante un deployment senza disturbare gli
altri tenant, mantieni invariati i suoi domini, TLS e `reservedPorts` e
sostituisci le sue location con `[{ "path": "/", "deny": 503 }]` (risponde con
`503`, `Retry-After: 60`, `Cache-Control: no-store`). Per la migrazione iniziale
da un'origine host-network gestita dall'app, fornisci un descrittore `takeover`
(`containerId`, `containerName`, `expectedLabels` e probe `certificateSha256`
fissato sul certificato leaf in formato DER) al primo `validate`/`apply`;
`stack start --infrastructure preserve --dry-run` traccia il predecessore
verificato sotto `retainedIngress`. Un `stack stop` completo può ora terminare la
rimozione del progetto originale dopo che le sue rotte sono state ritirate,
verificando la generazione di servizio successiva, il proxy dell'host attivo e
l'identità del predecessore ritirato, bloccando al contempo la ricreazione
automatica durante un arresto incompleto. Consulta
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md).

## Root di storage e prenotazioni batch {#storage-roots-and-batch-reservations}

I job di lunga durata che espandono i volumi locali o lo storage a oggetti MinIO
possono coordinare la capacità tramite prenotazioni SQLite gestite dal
controller invece di competere per lo spazio libero su disco. Salva le identità
dei filesystem locali all'istanza (`device` + `inode`) per le immagini VM, il
backing storage e le directory di scratch con
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(i valori iniziali possono essere preimpostati tramite
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`, salvati in `SavedDaemonConfig.storageRoots` e
mai esposti nelle impostazioni RPC del demone). Su un demone master gestito con
root di storage virtuali configurate, queste stesse root attivano anche la
[protezione della riserva delle metriche del controller](./observability.md#metric-persistence-and-confirmation).

Tre sottopercorsi pubblici espongono gli helper condivisi per ammissione, budget
e collegamento dei worker fidati:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `storageRecoveryDigest`,
  `StorageJournalFullError`, oltre ai tipi
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageRecoveryPermit`, `StorageRecoveryReceipt`, `StorageRecoveryGuardRequest`,
  `StorageCommitReceipt`, `StorageCommitReadOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — prenota la crescita
  di picco tra dispositivi condivisi, limiti per mount e root VM/backing/scratch
  (tenendo conto di una crescita `2x` su `minio-data`), invia ogni batch rispetto
  a un'osservazione aggiornata (`OmnitronInfra.observeStorage`, `storageStatus`,
  `guardStorageDecline`, `guardStorageRecovery`, `readStorageRecovery`,
  `reserveStorage`, `submitStorage`, `settleStorage`,
  `acknowledgeStorageCommit`) e mantiene i ticket pendenti attraverso i riavvii
  del controller. Passa `observedSettlement: true` su `StorageBatch` per
  richiedere l'uguaglianza profonda esatta del ticket (`isDeepStrictEqual`) su
  `submitStorage`/`settleStorage`, il ricontrollo completo di **ogni** blocco
  attivo prima dell'invio (fallendo se qualsiasi blocco è mutato durante
  l'esecuzione dell'osservazione aggiornata) e un'osservazione aggiornata
  post-scrittura (`settleStorage({ ticket, outcome, snapshot })`) corrispondente
  al proprietario e alla topologia correnti prima di rilasciare la capacità (se
  un controller legacy omette `observedSettlement: true` sul lease restituito,
  `runStorageBatch` annulla la prenotazione non inviata e restituisce
  `{ state: 'reconcile', batch }` invece di ripiegare su una scrittura non
  protetta). Chiama `readStorageHeadroom(authority, policy, observation)`
  (passando facoltativamente un quarto argomento `peak: StoragePeak`) per
  calcolare il margine di base passivo verificato dal proprietario
  (`StorageHeadroom`) oppure il margine combinato per il picco pianificato
  (`StoragePeakHeadroom`, inclusi `requiredBytes`, `deficitBytes` e `fitsPeak`)
  utilizzando esattamente lo stesso modello di budget del pool usato per
  l'ammissione, senza aggiornare l'inventario né prenotare spazio
  (`storageStatus({ ...scope, headroom: snapshotId })` associa
  `StorageStatus.headroom` allo snapshot trattenuto dal proprietario e alla
  baseline live dei blocchi). Usa `storageTopology(snapshot)` e
  `storageSuccessor(previous, successor)` per ispezionare le chiavi di topologia
  e validare le epoche di esecuzione più recenti tra cambi di istanza. I batch
  con versione inviano `jobVersion` esadecimale a 64 caratteri e
  `withdrawalDigest` su `reserveStorage` (richiedendo
  `snapshot.readyDecline === true` quando `withdrawalDigest` è impostato) e
  verificano `outstandingVersionDigest`, `withdrawalDigest` e
  `outstandingTopology` tramite `storageStatus` sia dopo `reserveStorage` sia
  dopo `submitStorage`, prima di acquisire/eseguire o regolare; quando
  `withdrawalDigest` è impostato, i rifiuti per capacità (`paused_capacity`
  inclusi `insufficient` / `expired`), l'assenza di `observedSettlement: true`
  sul lease restituito o la scadenza del ticket prima dell'invio mantengono la
  prenotazione e restituiscono `{ state: 'reconcile', batch }` finché
  `declineReady` non verifica il ritiro e fa avanzare la revisione. Prima della
  preparazione al riavvio del runtime, dell'attesa di rollback o del passaggio di
  consegne del backend, `OmnitronDaemon` chiama `StorageAdmission.assertDrained()`
  e rifiuta il passaggio finché qualsiasi blocco di storage, guardia di declino
  o ripristino attiva, o regolamento `retainCommit` non confermato
  (`commits.pending`) rimane in sospeso. Dopo una risposta persa, riconcilia
  tramite `OmnitronInfra.storageStatus` prima di regolare o inviare nuovamente.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — calcola la riserva
  per filesystem (1/64 della capacità limitata tra 1 e 8 GiB) e il margine di
  scrittura MinIO (soglia minima dell'1% più 1 GiB per parti di dimensione
  sconosciuta oppure `2x` per parti di dimensione nota), ed espone
  `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) emesso da
  `omnitron --json backend install` quando i controlli sulla riserva rifiutano
  l'operazione prima di creare una copia. Nella Console,
  **Containers → Check space** e `omnitron doctor --volumes-only` leggono
  questi stessi margini.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — avvia un
  **nuovo** `BootstrapProcess` installato dedicato a istanza singola all'interno
  del processo proprietario fidato e collega un `StorageExecutor` a singola
  acquisizione all'istanza Titan installata, senza unirsi a un worker esistente
  né individuare esecutori dagli export del worker o dalla configurazione. Valida
  un oggetto di opzioni rigoroso a 9 chiavi (`bootstrapPath` come entry attiva
  originale, `processName`, `definitionName` opzionale quando un alias di
  release differisce da `defineSystem().name`, costruttore `root` esatto,
  `InstalledRuntimeContext` verificato dal vivo con
  `entry.mode === 'bootstrap'`, `executor` a singola acquisizione, `approval`
  non nullish, `recoveryId` opzionale e un controllo di liveness/lease
  `current()` invocato a ogni confine di avvio). Rifiuta standby,
  `requestOnly`, `activation: 'after-ready'`, `portOffset`, `bundledModulePath`,
  pool multi-istanza o un hook `afterCreate` mancante. Esegue
  `executor.prepareAttachment(app, root, approval, recoveryId)` prima di
  `afterCreate(app, ModuleClass)`, invoca sempre `cancel()` nel blocco `finally`
  e attende `attached` quando `{ staged: true }`, mantiene aperto l'esecutore
  solo in caso di `attached === true` confermato e garantisce una dismissione
  idempotente a chiusura singola in caso di rifiuto, errore o `shutdown()`.

### Job di archiviazione attendibili e journal locale limitato {#trusted-storage-jobs}

Per gli scheduler attendibili che devono sopravvivere ai crash dei worker senza doppie esecuzioni né rilasci prematuri della capacità riservata, abbina `openStorageJournal` a `bindStorageJob` (vedi [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)):

- **Fissaggio della policy (`StorageJobPolicy`) e verifica preliminare della copertura (`doctor --storage-job`)**:
  fissa `project`, `stack`, `job`, `expectedOwner`, fino a `32` destinazioni
  univoche `(service, role)` (`role` in `'postgres-data' | 'postgres-wal' |
  'minio-data'`, `containerId` esadecimale a 64 caratteri, `startedAt`, `mount` assoluto, `maxBytes`
  positivo) e il parametro opzionale `maxScratchBytes`. Qualsiasi pin `'postgres-data'` richiede
  un pin `'postgres-wal'` corrispondente per lo stesso `service` (e viceversa). Esegui
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, di proprietà del
  chiamante, senza link né permessi di scrittura per gruppo/altri; mutuamente esclusivo con
  `--compare-volumes`) per verificare la copertura della policy rispetto a una chiamata
  `OmnitronInfra.observeStorage()` senza riservare spazio né inviare scritture
  (`data.jobCoverage` con ordinali di destinazione in base 1, `'scratch'`,
  `writeVerified: false` e rilevamento `infra.storage-job` in caso di copertura incompleta).
- **Invarianti di runtime e filesystem (`openStorageJournal`)**: carica
  `node:sqlite` in modo lazy e richiede **POSIX + `node:sqlite` con
  `enableDefensive` e `StatementSync.prototype.iterate`** (baseline testata:
  **Node.js 24.13.0**). Il percorso del journal deve essere un percorso canonico privo di symlink
  all'interno di una directory `0700` di proprietà di `process.getuid()`, con un file `0600`
  a singolo link (`umask 077` consigliata) e una `integrityKey` stabile da 32 byte
  archiviata al di fuori di SQLite (azzerata alla chiamata di `close()`). Passa
  `create: true` **una sola volta** durante il provisioning e omettilo negli avvii ordinari.
  Tutti i metadati e i record per singolo slot hanno padding a lunghezza fissa e sono sigillati
  con HMAC-SHA256, in modo che gli aggiornamenti terminali non facciano mai crescere il database a capacità raggiunta e nessun
  ID applicativo, proprietario, mount o hash in chiaro compaia su disco.
- **Capacità limitata (`StorageJournalFullError`)**: `maxEntries` ha come valore predefinito
  `1024` ID nell'intero ciclo di vita (incluse le voci consolidate e sottoposte a rollback).
  `store.capacity()` restituisce `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — con `maxEntries = 1024`,
  `maxDatabaseBytes` è `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` è `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) e
  `quotaBytes` è `25.75 MiB`. L'esaurimento del budget di ID o della quota del filesystem
  solleva `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Esecuzione, ritiro e ripristino con fencing**: chiama `store.approve(approval)`
  solo per un'operazione autorizzata mai vista in precedenza, rendi persistente la
  `StorageJobKey` restituita ed esegui `jobs.run(key.id)`. `run(id)` usa
  `observedSettlement: true`, verifica il proprietario corrente, la versione del job persistita,
  la prova di ritiro e la topologia di archiviazione prima dell'esecuzione, e restituisce
  `{ state: 'reconcile', batch }` per qualsiasi esito incerto. Dopo un riavvio,
  riapri il journal senza `create: true`, verifica
  `store.matchesApproval(reconstructed, savedKey)` e chiama
  `jobs.reconcile(savedKey.id)` — `reconcile` non riserva, non invia né
  esegue mai nuovo lavoro e non chiama mai `approve()`.
  - **`StorageApproval.evidence` e consultazione in sola lettura di obbligazioni/reclami**: allega
    il campo opzionale `evidence: { proofSha256, review }` (entrambi SHA-256 esadecimali a 64 caratteri minuscoli)
    per vincolare le approvazioni allo schema `'storage-job/2'` (`+192` byte riservati per slot,
    richiesti letteralmente in `matchesApproval`; le approvazioni legacy rimangono
    `'storage-job/1'`). Usa `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`) per ispezionare una `StorageObligation`
    con evidenza non ancora risolta (incluse le prenotazioni scadute ma ancora pendenti) senza
    emettere, reclamare, inviare o consolidare, e `store.readClaim(key,
    approval)` per uno snapshot locale `{ deadlineMs, dispatched }` anche dopo che il
    proprietario ha chiuso il ticket (la scadenza non cancella mai un reclamo e nessuno dei due valori
    dimostra il commit applicativo).
  - **Guardie di rifiuto pre-approvazione (`OmnitronInfra.guardStorageDecline` e `TrustedJournal.declineUnapproved`):**
    quando rifiuti un candidato prima che `approve()` venga confermato, acquisisci un'esclusione
    durevole dello spazio dei nomi tramite `guardStorageDecline` (`StorageDeclineGuard`,
    vincolato a `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`,
    `topology` e `guardBinding` SHA-256), bloccando `reserve`, `submit`,
    `declineReady` e il passaggio di proprietà finché non viene rilasciato con
    `result: 'declined-unapproved' | 'approval-won'` e `receiptDigest` (o
    recuperato tramite `recovery: { successor, fenceDigest }`). Nel journal locale,
    `store.unapprovedKey(input)`, `store.declineUnapproved(input)`
    (che scrive lo stato terminale `'storage-job/declined-unapproved/1'` nello stesso slot del journal
    per competere atomicamente con `approve()`) e
    `store.readUnapprovedDecline(input)` registrano e confermano i rifiuti pre-approvazione
    anche in caso di risposte perse.
  - **`store.declineReady(options: StorageDeclineOptions)`**: porta atomicamente
    una voce `'ready'` non reclamata a `'withdrawn'` (`StorageJobEntry['state']`),
    controlla `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`),
    richiede che il `measuredAt` dell'osservazione di ritiro sia strettamente maggiore
    di `sampledAfterMs` (orologio del proprietario), vincola eventuali guardie `approval-won` precedenti
    tramite `release?: Readonly<StorageDeclineRelease>`, invia
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`
    e restituisce `true` solo dopo aver confermato che il controller ha registrato `declined`
    a `revision + 1` senza ricevuta applicativa (`StorageJobJournal.withdrawalDigest?`
    fornisce il digest della prova). Una conferma mancante mantiene l'obbligazione aperta.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` e assegnazione esclusiva della sessione di ripristino (`guardStorageRecovery` / `readStorageRecovery`)**: consolidamento
    di emergenza a singolo tentativo per un job versionato, inviato, scaduto e comprovatamente confermato
    dopo una perdita imprevista del proprietario sotto una concessione di esecuzione
    `successor` strettamente più recente (epoca superiore e digest della policy radice identico).
    Richiede che `readFence(key)` restituisca un `StorageRecovery`
    (`outcome: 'committed'`, `successor`, `fenceDigest` esadecimale a 64 caratteri, più
    `permitDigest` quando è stata assegnata una sessione di ripristino), due osservazioni
    recenti dopo la scadenza del ticket sotto `successor`, topologia di archiviazione
    invariata, e registra un limite inferiore durevole `minimumEpoch` nel registro. Quando la
    sessione ricevente viene creata durante il ripristino, rendi persistenti un nuovo UUIDv4 e il
    `StorageRecoveryPermit` completo (inclusi `effectDigest` SHA-256 minuscolo e
    `sessionDigest` a precisione piena) prima di chiamare
    `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })`, conferma
    `state: 'assigned'` e `storageRecoveryDigest(permit)` tramite
    `readStorageRecovery(permit)`, vincola `permitDigest` in `readFence(key)` e
    passa `permit` a `store.recoverCommitted` (richiedendo un'osservazione strettamente
    successiva a `recoveryAcquiredMs`), conferma `state: 'settled'`, rendilo persistente sul
    ricevitore e poi rilascia con `{ action: 'release', permit, recovery,
    snapshot }` usando un'osservazione recente post-consolidamento finché
    `readStorageRecovery(permit)` non segnala `state: 'released'`. Mentre una guardia di ripristino
    è attiva, l'ammissione, le guardie di rifiuto, `declineReady` (`declineCheck`
    viene trattenuto) e il passaggio di proprietà restano bloccati, mentre i lettori di ripristino concorrenti
    restano passivi.
  - **Ricevute di commit conservate (`retainCommit: true`, `store.readCommitted`, `acknowledgeStorageCommit`)**:
    attiva l'opzione su un **nuovo** journal impostando `retainCommit: true` sia su
    `StorageJobPolicy` sia su `openStorageJournal` (modifica il sigillo della policy e la versione del job;
    richiede `snapshot.commitReceipts === true` e
    `StorageApproval.evidence` con `proofSha256` + `review`). Il controller
    riserva 1 dei **256** slot di commit condivisi tra i blocchi conservati in corso
    e i consolidamenti non ancora confermati (`paused_capacity` con `reason: 'busy'`,
    `resource: 'commit limit'` quando è pieno, senza rimozione forzata; il rollback o
    l'annullamento libera lo slot, mentre un commit ordinario lo sostituisce atomicamente
    con il digest di consolidamento e blocca `assertDrained()` fino alla conferma).
    Anche dopo l'avvio di un batch successivo o dopo un crash del proprietario (con una concessione esplicita
    `successor`), `store.readCommitted({ key, approval, authority,
    successor? })` esegue due controlli passivi `storageStatus` a chiave esatta (senza
    alterare l'ultimo campione di capacità) più due controlli indipendenti `readReceipt`
    e restituisce `{ key, outcome: 'committed', settledRevision,
    successor?, proofSha256, review }`. Esegui prima il commit della transazione applicativa locale,
    poi chiama `authority.acknowledgeStorageCommit(receipt)` in modo seriale
    (ripetendo solo l'ultimo ACK esatto per ambito dopo una risposta persa).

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

## Binding di infrastruttura conservati {#retained-infrastructure-bindings}

Quando si migra uno stack da un'infrastruttura legacy gestita dall'host (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
viene eseguito sul socket Unix locale come protocollo esplicito di custodia che utilizza
sigillatura bilaterale Ed25519 + X25519 ECDH-ES/A256GCM:

| Comando | Effetto |
| ------- | ------ |
| `omnitron retained-bindings identity` | Stampa l'identità della chiave pubblica del custode per la sigillatura bilaterale |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approva un ticket di binding legacy revisionato rispetto al digest esatto della sua dichiarazione |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sigilla o applica una capsula di binding approvata in un nuovo file di output |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Revoca un ticket di binding precedentemente approvato |

## Superficie CLI {#cli-surface}

| Comando | Effetto |
| ------- | ------ |
| `omnitron infra up` | Esegue il provisioning di tutta l'infrastruttura |
| `omnitron infra down` | Arresta e rimuove i container standalone di proprietà tramite i rispettivi ID Docker osservati. I loro volumi vengono conservati. Il flag legacy `--volumes` restituisce un errore. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventario locale dell'host oppure container osservati e configurazione dello stack selezionato |
| `omnitron infra logs [service] [-f] [-n N]` | Mostra in coda i log dei container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Apre la shell PostgreSQL dello stack locale o esegue una query SQL singola. Il comando restituisce il codice di uscita del client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Apre la shell Redis dello stack locale o esegue un comando Redis nel database selezionato. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Revisiona, esegue o ispeziona le migrazioni per uno stack registrato (incluse le migrazioni di release locale preparate con `--release --ledger`) oppure esegue gli script di migrazione standalone del workspace in ordine di dipendenza. Vedi [Migrazioni del database](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ricrea i container standalone di proprietà e riutilizza i relativi volumi esistenti. |

Quando più stack hanno lo stesso servizio su un unico host, seleziona esplicitamente lo stack proprietario. La CLI confronta le etichette del progetto e dello stack e apre il container ispezionato tramite ID. Un database applicativo mancante nell'ambito specificato termina il comando con un errore. Per uno stack remoto, apri un terminale sul relativo nodo ed esegui lì il comando.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Riferimento completo: [CLI / Infrastruttura](./cli.md#infrastructure).

## Modalità di guasto {#failure-modes}

| Sintomo | Causa | Soluzione |
| ------- | ----- | --------- |
| L'app rimane bloccata su "waiting for infrastructure" | Servizio critico non integro (unhealthy) o in timeout | Esegui `omnitron infra status` per verificare; aumenta `startupTimeout` |
| `omnitron infra up` segnala una collisione di porta | Due stack in competizione per la stessa porta | Usa `portOffsets` nelle impostazioni dello stack |
| Il riconciliatore continua a ricreare un container | L'immagine è cambiata ma la cache è obsoleta | `docker pull` o `omnitron infra reset` |
| Variabili d'ambiente fantasma nell'app | Vecchia dichiarazione di servizio non ripulita | Il processo phantom janitor la gestisce automaticamente; riesegui dopo la finestra di conservazione |
| Il controllo di integrità ha successo ma l'app non riesce a connettersi | Firewall di rete / rete Docker non corrispondente | Verifica che il container sia sulla rete corretta; controlla `omnitron infra logs <service>` |

## Anti-pattern {#anti-patterns}

- **Inserire `DATABASE_URL` hardcoded nel codice dell'app.** L'intero scopo del sottosistema è iniettarlo automaticamente. Leggi `process.env.DATABASE_URL`.
- **Omettere `critical: true` sui servizi essenziali.** Senza questa impostazione, l'app si avvia prima che il database sia pronto e va in crash immediato. Il valore predefinito è `true`; lascialo invariato.
- **Condividere un'istanza `redis` tra dev e staging senza offset di DB.** I keyspace entrano in collisione. Usa `portOffsets` e `redisDbOffset`.
- **Usare il reset del container per svuotare un database.** Il reset conserva i volumi con nome. Usa la procedura di manutenzione verificata specifica del database per modificarne i contenuti.
- **Incorporare segreti nei template delle variabili d'ambiente come valori letterali.** Usa il template `${secret:X}`; il demone li decifra al momento dell'iniezione.
- **Aggirare il resolver scrivendo Docker Compose a mano.** Le divergenze rispetto a `omnitron.config.ts` causano cicli continui di riconciliazione (thrashing).

## Verifica di readiness prima del provisioning {#readiness-before-provisioning}

Usa `omnitron stack diagnose <project> <stack>` o **Stacks → Diagnose** prima di avviare un ambiente. Si tratta di un'osservazione, non di un'esecuzione dry-run degli hook applicativi. Risolve il piano dell'infrastruttura locale utilizzando lo stesso resolver del provisioning, senza riservare porte né registrare un nuovo proprietario.

I requisiti di database e bucket dedotti automaticamente vengono preservati anche in caso di override espliciti di porte o credenziali. Dichiarazioni in conflitto per lo stesso container fanno rifiutare il piano anziché scegliere silenziosamente la specifica della prima applicazione. Un preset di servizio non valido fa fallire la risoluzione anziché ripiegare su un diverso piano legacy. Consulta i [report di readiness nella Console](./console.md#stacks) per la copertura e i [codici di uscita della CLI](./cli.md#stack-management) per l'automazione.

## Vedi anche {#see-also}

- [Configurazione](./configuration.md) — dove risiede `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Riferimento ai servizi](./services-reference.md) — metodi di `OmnitronInfra`
- [Architettura](./architecture.md#infrastructure-subsystem) — come si integra nel sistema
