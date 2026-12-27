---
sidebar_position: 1
id: "it/omnitron/overview"
slug: "/it/docs/omnitron/overview"
title: "Panoramica operativa"
description: "Usa il supervisore per eseguire progetti, gestire nodi, automatizzare il lavoro e ripristinare applicazioni sull'infrastruttura sotto il tuo controllo."
locale: "it"
canonicalId: "omnitron/overview"
canonicalSha256: "23fc54915ed00f6c"
---

# Operare con Omnitron {#operating-with-omnitron}

Il supervisore di Omnitron gestisce progetti, processi, release e infrastruttura sulle macchine sotto il tuo controllo. La sua CLI, la Console e le integrazioni per gli agenti utilizzano lo stesso control plane. Un'applicazione Titan può anche essere eseguita direttamente sotto Node.js. [Responsabilità di runtime e supervisore](../foundations/titan-vs-omnitron.md)

In modalità residente, backend, owner e guardian hanno compiti separati. L'[architettura illustrata](./architecture.md) segue un comando attraverso questi componenti, spiega i campi di esecuzione della Console e mostra come i nodi formano una flotta privata. La [guida alla proprietà dei dati](../foundations/privacy.md) descrive i confini dei dati.

Il [registry consente letture pubbliche](../getting-started/package-registry.md#access). Per un'installazione globale, passa il registry esplicitamente.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Se hai già un controller in esecuzione, inizia con i [controlli di stato in sola lettura](./cli.md#check-a-running-node). Su una nuova installazione, esamina la sua configurazione prima di eseguire `omnitron up`. L'avvio del daemon può anche lanciare gli stack configurati.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Quando la [console web](./console.md) è in esecuzione, usa `omnitron webapp open` per aprirla. Per osservare le nuove voci di log in tempo reale, aggiungi `--follow` al comando logs.

## Cosa offre {#what-you-get}

| Livello | Responsabilità |
| ------- | -------------- |
| **CLI** | Un unico entry point `omnitron` per applicazioni, stack, deployment, infrastruttura, diagnostica e aggiornamenti del backend. |
| **Daemon** | Control plane Netron tipizzato con stato locale persistente. La modalità accoppiata gestisce direttamente le applicazioni; la modalità residente le mantiene in un owner indipendente. |
| **Orchestrator** | Pipeline di avvio per singola app: compilazione TS / caricamento moduli / fork del processo / collegamento DI / avvio del ciclo di vita / osservazione file in sviluppo |
| **Albero dei processi** | Un processo OS per ogni `IProcessEntry` dichiarato; ≥ 1 istanze per processo; riavvio automatico con backoff esponenziale |
| **Servizi** | RPC del daemon protette da ruoli per autenticazione, deployment, inventario della flotta, segreti, infrastruttura e diagnostica. La disponibilità dipende dal ruolo del daemon. |
| **Agent Studio** | Connette adapter a una project room, assegna attività e conserva note condivise. [Lavorare con un team](./studio.md#team-room) |
| **Flows** | Anteprima degli eventi, revisione di una revisione del grafo e ispezione delle sue consegne. [Creare un monitor per lo spazio su disco](./flows.md#disk-space) |
| **Webapp** | Console single-page in React + Vite — stessa superficie RPC; si trova in `apps/omnitron/webapp/` |
| **Infrastruttura** | Esegue il provisioning di container Postgres / Redis / S3-compatibili / personalizzati tramite Docker (sviluppo) o hook bare-metal (produzione) |
| **MCP** | Superficie Model Context Protocol integrata — consente agli agenti (assistenti IDE, bot CI) di leggere lo stato e avviare operazioni |

## Quando usare Omnitron {#when-you-reach-for-omnitron}

- **Eseguire un progetto.** Registra un repository, scegli le sue applicazioni e dichiara uno stack per ogni ambiente. [Progetti e stack](./projects.md)
- **Gestire un nodo o una flotta.** Segui un comando del ciclo di vita attraverso il backend e l'owner, quindi ispeziona l'host che lo ha effettivamente eseguito. [Architettura dei nodi](./architecture.md)
- **Delegare o automatizzare il lavoro.** Assegna a un team di progetto un'attività circoscritta in [Studio](./studio.md#team-room), oppure collega un evento dell'host a un [flow](./flows.md) revisionato esplicitamente.
- **Indagare su un errore.** [Traccia un avviso di integrità nella Console](./console.md#read-a-warning) e confronta l'applicazione con le sue osservazioni più recenti. [Diagnostica operativa](./diagnostics.md)

## Il modello concettuale {#the-mental-model}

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

Il diagramma mostra la **modalità residente**: l'owner mantiene le applicazioni mentre il guardian sostituisce il backend. Nella modalità accoppiata predefinita, anche il backend gestisce il ciclo di vita delle applicazioni. Il passaggio dalla modalità accoppiata a quella residente richiede un riavvio iniziale delle applicazioni; i successivi passaggi di consegne compatibili del backend possono preservare tali processi. Vedi [sostituzione del backend](./backend-handoff.md).

Le normali invocazioni CLI sono client RPC di breve durata. I comandi follow e watch mantengono la propria connessione o il ciclo di polling per tutto il tempo necessario all'operatore.

## Struttura del filesystem {#filesystem-layout}

Per impostazione predefinita, Omnitron archivia i file del proprio control plane in `~/.omnitron/`. `OMNITRON_HOME` seleziona un'altra directory di istanza. Ecco una panoramica dei percorsi principali:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket di gestione privato
- `daemon.pid` — Identità del processo backend
- `data/`
  - `daemon-state.db` — Registri, intento di esecuzione e stato persistente
  - `application-logs.sqlite` — Journal di consegna dei log delle applicazioni
  - `backend-logs.sqlite` — Journal di consegna dei log del backend
- `runtime/`
  - `releases/` — Runtime backend verificati e installati
- `execution/` — File di controllo dell'owner residente e del guardian
- `secrets.enc` — Segreti del provider su file crittografati
- `logs/`
  - `omnitron.log` — Log del backend
  - `omnitron.error.log` — Errori del backend
- `projects/` — Stato di progetti e stack, inclusi gli archivi dei log delle applicazioni
- `backups/` — Dump dei database e archivi delle risorse acquisite
:::

L'archivio di stato attuale è SQLite; `state.json` è solo una sorgente di importazione per le installazioni precedenti. I backup utilizzano `backups/` sotto la directory `OMNITRON_HOME` selezionata; non esiste un'impostazione separata per la directory dei backup. Le build dei progetti, i volumi dei container e le definizioni dei servizi nativi hanno le proprie posizioni dedicate. La [guida all'osservabilità](./observability.md#putting-it-together--what-the-daemon-stores) distingue lo storage per le query dai journal di consegna e dagli archivi di log.

## Endpoint predefiniti {#default-endpoints}

| Piano | Endpoint | Scopo |
| ----- | -------- | ----- |
| Gestione | `unix://~/.omnitron/daemon.sock` (modalità `0o600`, solo proprietario) | CLI ↔ daemon — servizio `OmnitronDaemon` + il resto dei servizi integrati |
| TCP | `tcp://127.0.0.1:9700` per impostazione predefinita | RPC del daemon autenticate; configura l'indirizzo di bind per l'accesso remoto |
| Console | `http://localhost:9800` per impostazione predefinita | Interfaccia browser; la pubblicazione e gli endpoint del backend seguono il gateway configurato |

Il socket Unix rappresenta il **confine di fiducia** — i permessi file riservati al solo proprietario rendono le chiamate CLI locali implicitamente autenticate. TCP e HTTP richiedono JWT.

## Un `omnitron.config.ts` minimo {#a-minimal-omnitronconfigts}

L'unico file di configurazione nella root del repository:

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

Il file `bootstrap.ts` di ogni app esporta un `defineSystem(...)` che dichiara i **processi** (un processo OS per ogni `IProcessEntry`).

## Come viene avviata un'app {#how-an-app-launches}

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

Ogni `IProcessEntry` dichiarato in `defineSystem(...)` diventa esattamente un fork (oppure un pool quando `instances > 1`). Il processo figlio importa **solo** il file di quel modulo — senza ricaricare l'intero bootstrap — mantenendo così le dipendenze isolate per processo.

## Multi-progetto / multi-stack {#multi-project--multi-stack}

Un **progetto** possiede uno o più **stack**. Ogni stack seleziona configurazione delle applicazioni, infrastruttura e posizionamento per un ambiente:

| Progetto | Stack | Applicazioni |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

I comandi orientati allo stack (`omnitron stack status <project> <stack>`) operano su quello stack. Gli ambienti possono condividere un nodo oppure puntare a nodi diversi; rimangono comunque configurazioni dello stesso progetto. Vedi [progetti e stack](./projects.md) per i comandi di posizionamento e ciclo di vita.

## Osservabilità integrata {#built-in-observability}

Il supervisore acquisisce lo stato e l'output dei processi. Ulteriori segnali dipendono dalla strumentazione delle applicazioni e dai collector configurati:

| Segnale | Dove |
| ------- | ---- |
| Output dell'applicazione e log strutturati | Acquisizione persistente e file ruotati per singola applicazione; vedi [log](./observability.md#logs) |
| Metriche per processo | aggregate dal daemon, esposte tramite RPC + testo Prometheus |
| Probe di integrità | Controlli forniti dall'applicazione e readiness probe dichiarati |
| Tracciamento dei crash | Conteggio dei riavvii, ultimo errore, stato di backoff |
| Tracce distribuite | Tracing configurato dell'applicazione e collector |

Sia la CLI sia la webapp leggono questi dati attraverso il daemon — non c'è alcun agente di metriche separato da distribuire.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

La console è una SPA in React + Vite + MUI che si trova in `apps/omnitron/webapp/` e comunica con il daemon tramite l'integrazione `@omnitron-dev/netron-react` e il client browser. Offre:

- Vista progetto + stack con schede di stato per singola app
- Flussi di log in tempo reale con filtri
- Grafici delle metriche (CPU / RSS / event-loop lag / latenza RPC)
- Probe di integrità e cronologia dei riavvii
- Inventario dell'infrastruttura (container Docker)
- Editor dei segreti (sull'archivio crittografato del daemon)
- Vista della flotta attraverso i daemon remoti

Il pacchetto pubblicato include gli asset della Console. `omnitron webapp start` riconcilia il gateway di servizio; `omnitron webapp open` apre l'indirizzo configurato. `omnitron webapp build` è destinato a un checkout dai sorgenti. Per lo sviluppo, esegui `pnpm dev` in `apps/omnitron/webapp/` per avviare un dev server Vite con HMR.

→ Riferimento completo della webapp: [console](./console.md).

## Compatibilità {#compatibility}

| Componente | Requisito |
| ---------- | --------- |
| Node.js | Usa un runtime supportato dal [riferimento di compatibilità](../reference/compatibility.md); le dipendenze native sono qualificate per il Node e il sistema operativo di destinazione |
| OS | macOS, Linux. Windows funziona per la CLI + i comandi non del supervisore; il daemon presuppone i socket Unix |
| Docker | Richiesto per i comandi `infra` (provisioning di Postgres / Redis / ecc.) |
| Bun / Deno | Le app possono essere eseguite su Bun/Deno individualmente, ma il daemon si aspetta Node |

## Dove andare ora {#where-to-go-next}

- **Approfondimento sull'architettura:** [Architettura](./architecture.md) — ogni componente, ogni piano, ogni flusso di dati.
- **Riferimento CLI:** [CLI](./cli.md) — ogni comando, ogni flag.
- **Interni del daemon:** [Daemon](./daemon.md) — PID, archivio di stato, scheduler, ciclo di vita.
- **Orchestrator:** [Orchestrator](./orchestrator.md) — bootstrap, file watcher, dependency resolver.
- **Servizi RPC:** [Riferimento dei servizi](./services-reference.md) — tutti i servizi integrati e i relativi metodi.
- **Interfaccia Console:** [Console](./console.md).
