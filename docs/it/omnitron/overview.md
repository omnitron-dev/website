---
sidebar_position: 1
id: "it/omnitron/overview"
slug: "/it/docs/omnitron/overview"
title: "Panoramica operativa"
description: "Usa il supervisor per eseguire progetti, gestire nodi, automatizzare attività e ripristinare applicazioni sull'infrastruttura sotto il tuo controllo."
locale: "it"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# Operare con Omnitron {#operating-with-omnitron}

Il supervisor di Omnitron gestisce progetti, processi, release e infrastruttura sulle macchine sotto il tuo controllo. La sua CLI, la Console e le integrazioni con gli agenti utilizzano lo stesso control plane. Un'applicazione Titan può anche essere eseguita direttamente sotto Node.js. [Responsabilità di runtime e supervisor](../foundations/titan-vs-omnitron.md)

In modalità resident, backend, owner e guardian svolgono compiti separati. L'[architettura illustrata](./architecture.md) segue un comando attraverso di essi, spiega i campi di esecuzione della Console e mostra come i nodi formino una flotta privata. La [guida alla proprietà dei dati](../foundations/privacy.md) descrive i confini dei dati.

Il [registry consente letture pubbliche](../getting-started/package-registry.md#access). Per un'installazione globale, passa il registry in modo esplicito.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Se hai già un controller in esecuzione, inizia con i [controlli di stato in sola lettura](./cli.md#check-a-running-node). Su una nuova installazione, verifica la relativa configurazione prima di eseguire `omnitron up`. L'avvio del daemon può anche lanciare gli stack configurati.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Quando la [web console](./console.md) è in esecuzione, usa `omnitron webapp open` per aprirla. Per seguire le nuove voci di log in tempo reale, aggiungi `--follow` al comando dei log.

## Cosa offre {#what-you-get}

| Livello | Responsabilità |
| ------- | -------------- |
| **CLI** | Un unico entry point `omnitron` per applicazioni, stack, deploy, infrastruttura, diagnostica e aggiornamenti del backend. |
| **Daemon** | Control plane Netron tipizzato con stato locale persistente. La modalità coupled gestisce direttamente le applicazioni; la modalità resident le mantiene in un owner indipendente. |
| **Orchestrator** | Pipeline di avvio per singola app: compilazione TS / caricamento moduli / fork del processo / collegamento DI / avvio del ciclo di vita / file watching in sviluppo |
| **Albero dei processi** | Un processo OS per ogni `IProcessEntry` dichiarato; ≥ 1 istanze per processo; riavvio automatico con backoff esponenziale |
| **Servizi** | RPC del daemon protette da ruoli per autenticazione, deploy, inventario della flotta, segreti, infrastruttura e diagnostica. La disponibilità dipende dal ruolo del daemon. |
| **Agent Studio** | Collega gli adapter a una room di progetto, assegna attività e conserva note condivise. [Lavora in team](./studio.md#team-room) |
| **Flows** | Visualizza l'anteprima degli eventi, esamina una revisione del grafo e ispezionane le consegne. [Crea un monitor per lo spazio su disco](./flows.md#disk-space) |
| **Webapp** | Console single-page in React + Vite — stessa superficie RPC; si trova in `apps/omnitron/webapp/` |
| **Infrastruttura** | Esegue il provisioning di Postgres / Redis / S3-compatibili / container personalizzati tramite Docker (dev) o hook bare-metal (prod) |
| **MCP** | Superficie Model Context Protocol integrata — consente agli agenti (assistenti IDE, bot CI) di leggere lo stato e attivare operazioni |

## Quando usare Omnitron {#when-you-reach-for-omnitron}

- **Eseguire un progetto.** Registra un repository, scegli le sue applicazioni e dichiara uno stack per ciascun ambiente. [Progetti e stack](./projects.md)
- **Gestire un nodo o una flotta.** Segui un comando del ciclo di vita attraverso backend e owner, quindi ispeziona l'host che lo ha effettivamente eseguito. [Architettura del nodo](./architecture.md)
- **Delegare o automatizzare attività.** Assegna a un team di progetto un compito delimitato in [Studio](./studio.md#team-room), oppure collega un evento dell'host a un [flusso](./flows.md) revisionato esplicitamente.
- **Analizzare un guasto.** [Traccia un avviso di stato nella Console](./console.md#read-a-warning) e confronta l'applicazione con le sue osservazioni più recenti. [Diagnostica operativa](./diagnostics.md)

## Il modello mentale {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

Il diagramma mostra la **modalità resident**: l'owner mantiene le applicazioni mentre il guardian sostituisce il backend. Nella modalità coupled predefinita, il backend gestisce anche il ciclo di vita delle applicazioni. Il passaggio dalla modalità coupled alla modalità resident richiede un riavvio iniziale delle applicazioni; i successivi handoff compatibili del backend possono preservare tali processi. Vedi [sostituzione del backend](./backend-handoff.md).

Le invocazioni CLI ordinarie sono client RPC di breve durata. I comandi follow e watch mantengono la connessione o il ciclo di polling per tutto il tempo necessario all'operatore.

## Struttura del filesystem {#filesystem-layout}

Per impostazione predefinita, Omnitron archivia i file del control plane in `~/.omnitron/`. `OMNITRON_HOME` seleziona una directory di istanza diversa. Questa è una panoramica della struttura:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket di gestione privato
- `daemon.pid` — Identità del processo backend
- `data/`
  - `daemon-state.db` — Registri, vault dei segreti cifrato (`state_kv`), intenti di esecuzione e stato persistito
  - `application-logs.sqlite` — Journal di consegna dei log applicativi
  - `backend-logs.sqlite` — Journal di consegna dei log del backend
- `runtime/`
  - `releases/` — Runtime del backend verificati e installati
- `execution/` — File di controllo di owner resident e guardian
- `secrets.enc` — File legacy di importazione unica dei segreti (migrato in `daemon-state.db` e rimosso al primo caricamento)
- `logs/`
  - `omnitron.log` — Log del backend
  - `omnitron.error.log` — Errori del backend
- `projects/` — Stato di progetti e stack, inclusi gli archivi dei log applicativi
- `backups/` — Dump dei database e archivi delle risorse acquisite
:::

L'attuale archivio di stato è SQLite; `state.json` è solo una sorgente di importazione per le installazioni precedenti. I backup utilizzano `backups/` sotto la directory `OMNITRON_HOME` selezionata; non esiste un'impostazione separata per la directory dei backup. Le build dei progetti, i volumi dei container e le definizioni dei servizi nativi hanno le proprie posizioni. La [guida all'osservabilità](./observability.md#putting-it-together--what-the-daemon-stores) distingue lo storage di interrogazione dai journal di consegna e dagli archivi dei log.

## Endpoint predefiniti {#default-endpoints}

| Piano | Endpoint | Scopo |
| ----- | -------- | ----- |
| Gestione | `unix://~/.omnitron/daemon.sock` (modalità `0o600`, solo proprietario) | CLI ↔ daemon — servizio `OmnitronDaemon` + il resto dei servizi integrati |
| TCP | `tcp://127.0.0.1:9700` per impostazione predefinita | RPC autenticata del daemon; configura l'indirizzo di bind per l'accesso remoto |
| Console | `http://localhost:9800` per impostazione predefinita | Interfaccia browser; gli endpoint di pubblicazione e backend seguono il gateway configurato |

Il socket Unix rappresenta il **confine di fiducia** — i permessi del file riservati al solo proprietario rendono implicita l'autenticazione delle chiamate CLI locali. TCP e HTTP richiedono JWT.

## Un file `omnitron.config.ts` minimale {#a-minimal-omnitronconfigts}

L'unico file di configurazione alla radice del repository:

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

Il file `bootstrap.ts` di ogni app esporta una `defineSystem(...)` che dichiara i **processi** (un processo OS per ogni `IProcessEntry`).

## Come si avvia un'app {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'running', pid: 1234, ... }
```

Ogni `IProcessEntry` dichiarata in `defineSystem(...)` diventa esattamente un fork (o un pool quando `instances > 1`). Il processo figlio importa **solo** il file di quel modulo — senza ricaricare l'intero bootstrap — mantenendo così le dipendenze isolate per processo.

## Multi-progetto / multi-stack {#multi-project--multi-stack}

Un **progetto** possiede uno o più **stack**. Ogni stack seleziona configurazione delle applicazioni, infrastruttura e posizionamento per un ambiente:

| Progetto | Stack | Applicazioni |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

I comandi consapevoli dello stack (`omnitron stack status <project> <stack>`) operano su quello stack. Gli ambienti possono condividere un nodo o puntare a nodi diversi; restano comunque configurazioni dello stesso progetto. Vedi [progetti e stack](./projects.md) per i comandi di posizionamento e del ciclo di vita.

## Osservabilità integrata {#built-in-observability}

Il supervisor acquisisce lo stato e l'output dei processi. Segnali aggiuntivi dipendono dalla strumentazione dell'applicazione e dai collector configurati:

| Segnale | Dove |
| ------- | ---- |
| Output dell'applicazione e log strutturati | Acquisizione persistente e file rotati per singola applicazione; vedi [log](./observability.md#logs) |
| Metriche per processo | aggregate dal daemon, esposte tramite RPC + formato testo Prometheus |
| Probe di stato | Controlli forniti dall'applicazione e probe di readiness dichiarate |
| Tracciamento dei crash | Conteggio dei riavvii, ultimo errore, stato di backoff |
| Tracce distribuite | Tracciamento dell'applicazione e collector configurati |

Sia la CLI sia la webapp leggono questi dati tramite il daemon — non c'è alcun agente separato per le metriche da distribuire.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

La console è una SPA in React + Vite + MUI che si trova in `apps/omnitron/webapp/` e comunica con il daemon tramite l'integrazione `@omnitron-dev/netron-react` e il client browser. Offre:

- Vista progetto + stack con schede di stato per singola app
- Flussi di log in tempo reale con filtri
- Grafici delle metriche (CPU / RSS / lag dell'event-loop / latenza RPC)
- Probe di stato e cronologia dei riavvii
- Inventario dell'infrastruttura (container Docker)
- Editor dei segreti (collegato all'archivio cifrato del daemon)
- Vista della flotta tra daemon remoti

Il pacchetto pubblicato include gli asset della Console. `omnitron webapp start` riconcilia il gateway di distribuzione; `omnitron webapp open` apre l'indirizzo configurato. `omnitron webapp build` è destinato a un checkout dai sorgenti. Per lo sviluppo, esegui `pnpm dev` in `apps/omnitron/webapp/` per avviare un dev server Vite con HMR.

→ Riferimento completo della webapp: [console](./console.md).

## Compatibilità {#compatibility}

| Componente | Requisito |
| ---------- | --------- |
| Node.js | Usa un runtime supportato dal [riferimento di compatibilità](../reference/compatibility.md); le dipendenze native sono qualificate per la versione di Node e il sistema operativo di destinazione |
| OS | macOS, Linux. Windows funziona per la CLI + i comandi non-supervisor; il daemon presuppone socket Unix |
| Docker | Richiesto per i comandi `infra` (provisioning di Postgres / Redis / ecc.) |
| Bun / Deno | Le app possono essere eseguite singolarmente su Bun/Deno, ma il daemon richiede Node |

## Passi successivi {#where-to-go-next}

- **Approfondimento sull'architettura:** [Architettura](./architecture.md) — ogni componente, ogni piano, ogni flusso di dati.
- **Riferimento CLI:** [CLI](./cli.md) — ogni comando, ogni flag.
- **Funzionamento interno del daemon:** [Daemon](./daemon.md) — PID, archivio di stato, scheduler, ciclo di vita.
- **Orchestrator:** [Orchestrator](./orchestrator.md) — bootstrap, file watcher, resolver delle dipendenze.
- **Servizi RPC:** [Riferimento dei servizi](./services-reference.md) — tutti i servizi integrati e i relativi metodi.
- **Interfaccia Console:** [Console](./console.md).
