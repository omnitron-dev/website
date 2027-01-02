---
sidebar_position: 2
id: "it/omnitron/architecture"
slug: "/it/docs/omnitron/architecture"
title: "Architettura"
description: "Guida illustrata a un nodo Omnitron, al suo owner e guardian, alla gestione della flotta privata, ai flussi di dati e ai confini di aggiornamento."
locale: "it"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# Dentro un nodo. Su tutta la tua flotta. {#inside-a-node-across-your-fleet}

Un **nodo** è una macchina che esegue un'istanza Omnitron. Uno **stack** è un insieme selezionato di applicazioni e infrastruttura per un progetto. La tua workstation può gestire i propri stack e nodi remoti; un server di gestione dedicato può fare lo stesso senza dipendere da un laptop aperto.

Il control plane appartiene alla tua installazione. Non è richiesto alcun cloud gestito da Omnitron tra te e quelle macchine. Consulta [privacy e proprietà](../foundations/privacy.md) per sapere dove finiscono i dati operativi e la [mappa full-stack](../foundations/architecture.md) per capire come Titan, Netron, Prism e Lumen si integrano intorno al supervisore.

## Un nodo, tre compiti distinti {#component-map}

In **modalità resident**, il backend accetta le richieste di gestione, l'owner supervisiona le applicazioni e il guardian supervisiona il backend. Separare questi compiti consente a un aggiornamento compatibile del backend di preservare i processi applicativi in esecuzione.

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

Il cilindro di stato raggruppa diversi archivi; non si tratta di un'unica transazione condivisa. Ogni componente possiede i propri record durevoli. Docker, PostgreSQL e i dati applicativi hanno cicli di vita propri.

| Componente | Compito in parole semplici | Cosa non significa |
| --- | --- | --- |
| **Backend** | Riceve comandi, verifica le autorizzazioni, gestisce progetti, release e diagnostica | Il processo che deve fare da padre a ogni applicazione |
| **Owner** | Mantiene i processi applicativi, i worker, i pool e i watch di sviluppo | Un account amministratore o un proprietario di progetto |
| **Guardian** | Mantiene supervisionata la generazione di backend selezionata e ne coordina la sostituzione | Una seconda macchina o un cluster ad alta disponibilità |
| **Service manager del SO** | Supervisiona owner e guardian in modo indipendente sull'host | Protezione contro la perdita dell'host o del suo disco |
| **Console** | Mostra le osservazioni del backend e invia richieste autorizzate | Una fonte indipendente dello stato delle applicazioni |

La **modalità coupled** predefinita mantiene l'esecuzione all'interno del processo backend. Non dispone della sostituzione del backend con preservazione delle applicazioni tipica della modalità resident. L'abilitazione iniziale della modalità resident richiede un riavvio delle applicazioni. La supervisione resident gestita è attualmente destinata a macOS e Linux. Leggi il [contratto di handoff](./backend-handoff.md) prima di scegliere un percorso di aggiornamento.

## Esplora i confini di guasto {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="it" />

Questi sono scenari esplicativi, non una connessione attiva alle tue macchine. Una connessione di controllo persa significa stato **sconosciuto**, non arrestato. Sostituire l'owner è un'operazione distinta dalla sostituzione del solo backend e richiede una finestra di manutenzione delle applicazioni.

## Leggere la scheda di esecuzione nella Console {#console-execution-card}

Per una scheda come `Owner PID 12871 · epoch 134 · active`:

| Campo | Significato | Come usarlo |
| --- | --- | --- |
| **Owner PID** | L'ID del processo owner su quella macchina | Diagnostica quel processo; un PID da solo non costituisce un'identità durevole |
| **Epoch** | Una generazione della concessione di autorità locale owner/controller | Distingue la vecchia autorità dalla concessione attualmente accettata; non è una versione di pacchetto né un contatore di riavvii applicativi |
| **Active** | La fase di quella concessione di controllo dell'esecuzione | Non dimostra che ogni applicazione sia integra |
| **Supervisione indipendente del SO** | Owner e guardian hanno una supervisione separata come servizi dell'host | Un riavvio del backend non deve necessariamente abbattere l'albero dei processi applicativi |
| **Guardian PID** | Il processo locale che supervisiona le generazioni del backend | Diagnostica la supervisione del backend separatamente dalla supervisione delle applicazioni |
| **Ultima osservazione dell'owner** | Quando il backend ha ottenuto l'ultima osservazione dall'owner | Valuta la freschezza; un'osservazione obsoleta non è prova che i processi si siano fermati |

I nomi di applicazioni e stack sono scelti dai rispettivi progetti. Non rappresentano ruoli aggiuntivi in questo diagramma. Lo stato di salute delle applicazioni, la conferma della release e la connettività del controller sono osservazioni distinte.

## Da una workstation a una flotta privata {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

Queste sono opzioni di posizionamento, non un'istruzione a creare due controller in competizione. Scegli una topologia di controller e una policy di autorità. Un controller in una DMZ necessita di rotte firewall esplicite verso i propri nodi registrati; collocare un host in una DMZ non crea di per sé un confine di sicurezza.

**Fleet** fornisce inventario e operazioni remote. Il **coordinamento del cluster** fornisce facoltativamente un lease di autorità supportato da PostgreSQL. Nessuno dei due sposta automaticamente un database, migra processi in esecuzione su un altro host o rende tutte le operazioni sicure in caso di partizione di rete. Ogni operazione richiede controlli di autorità lato destinatario e un esito osservato. La [guida al cluster](./cluster.md) descrive i contratti implementati.

Chiudere un browser o perdere la connessione della workstation non arresta di per sé le applicazioni resident su un nodo remoto. La gestione dal vivo e le osservazioni richiedono che la connessione venga ristabilita. Le applicazioni restano comunque soggette alle proprie dipendenze di dati e di rete.

## Seguire una richiesta di avvio {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

L'orchestratore risolve il grafo applicativo selezionato e ne avvia i processi. La modalità di sviluppo può compilare i sorgenti e osservare le modifiche; una release selezionata esegue il proprio artefatto conservato. Un fork riuscito, un probe di salute superato e una release confermata sono affermazioni diverse. Affidati alle osservazioni risultanti anziché considerare un comando inviato come un successo.

## Connessioni al nodo {#the-three-planes}

Netron fornisce i contratti RPC. I trasporti e l'identità del chiamante determinano il modo in cui un client li raggiunge; un servizio RPC applicativo e l'API di gestione hanno confini di autorità separati.

### Socket di gestione locale {#1-management-plane--unixomnitrondaemonsock}

Il percorso di gestione locale è normalmente `~/.omnitron/daemon.sock`. I suoi permessi sul filesystem limitano l'accesso all'account dell'istanza. L'accesso al socket locale è privilegiato; non condividerlo con un processo non fidato solo perché tale processo è locale.

### RPC remoto {#2-public-tcp-plane--tcp00009700}

Il listener TCP configurato serve i client remoti autenticati. Quando `host` viene omesso, `effectiveBindHost()` utilizza per impostazione predefinita `127.0.0.1` per `master` (il ruolo predefinito) e `0.0.0.0` per `slave`; un deployment remoto utilizzabile richiede un listener e una policy di rete configurati intenzionalmente. L'autenticazione RPC non equivale alla cifratura del trasporto: configura la rete sicura o il trasporto appropriato per il deployment.

### RPC da browser {#3-http--ws-plane--http00009800}

Nella configurazione standard della Console ospitata, nginx serve il bundle web e funge da proxy per le richieste HTTP e WebSocket di Netron verso il backend. Con `httpPort: 9800`, la Console pubblica è sulla porta `9800` e le porte bridge del backend sono `9801` e `9802`. Consulta la [guida alla configurazione](./configuration.md) per l'host e le porte selezionati; questi numeri non prescrivono l'esposizione su Internet pubblico.

### Autenticazione e ruoli {#auth-model--three-roles}

I ruoli `viewer`, `operator` e `admin` del demone controllano i metodi di gestione. Gli endpoint di autenticazione hanno una propria policy. Gli stessi controlli lato backend si applicano sia che la richiesta provenga dalla CLI, dalla Console o da un adattatore agente. Consulta [autenticazione e RBAC](./auth-rbac.md).

## Avvio, sostituzione e ripristino {#daemon-lifecycle}

Un avvio resident stabilisce l'owner, il guardian e il backend selezionato, riconcilia l'intento durevole del progetto e osserva le applicazioni. Un handoff compatibile del backend verifica il candidato, registra un checkpoint, trasferisce il controllo e verifica il ripristino mentre l'owner rimane attivo.

Un **aggiornamento dell'owner** arresta e ricrea l'host di esecuzione delle applicazioni. Il suo piano deve indicare gli stack da riavviare, quelli da lasciare arrestati, l'infrastruttura da conservare e gli artefatti precedenti necessari per il ripristino. Un rollback del backend non può annullare una migrazione del database di un'applicazione. Un guasto completo dell'host richiede il ripristino dell'host e dei suoi dati durevoli, non solo la riconnessione della Console.

### Identità dei processi {#pid-manager}

I file PID e i record privati di runtime identificano i processi locali. Le operazioni si associano inoltre all'identità dell'owner, alla generazione di autorità e alle evidenze di runtime. Un PID riutilizzato non deve essere considerato prova che il processo precedente sia sopravvissuto.

### Stato durevole {#state-store--statejson}

Lo stato di controllo è basato su SQLite. Il file `data/daemon-state.db` del backend memorizza i registri e l'intento; l'esecuzione resident ha il proprio `execution/state.db`. Il selettore di runtime dispone di un `runtime/state.db` separato. La consegna dei log utilizza journal separati. La vecchia impostazione `state.json` è un percorso di importazione per lo stato legacy, non il modello di archiviazione autorevole attuale.

L'intento persistito indica ciò che dovrebbe essere in esecuzione. Le osservazioni dei processi indicano ciò che è stato effettivamente visto. Un'osservazione salvata non può dimostrare che un processo sia vivo in questo momento. Non cancellare lo stato di controllo per risolvere un esito sconosciuto.

### Lavoro pianificato {#daemon-scheduler}

La diagnostica pianificata, i backup e la riconciliazione hanno costi propri di esecuzione e risorse. L'ammissione dell'aggiornamento verifica le operazioni in sospeso prima di ritirare il relativo controller. Il lavoro a lunga esecuzione necessita di un'esecuzione limitata e di un esito registrato; un semplice timer periodico non costituisce una pianificazione durevole.

## L'infrastruttura mantiene un ciclo di vita separato {#infrastructure-subsystem}

Il backend risolve le risorse dichiarate e invoca il relativo provider di infrastruttura. Docker gestisce container e volumi; un database gestisce i propri record durevoli. L'owner delle applicazioni gestisce l'esecuzione delle applicazioni.

Un riavvio applicativo verificato può conservare i container e i dati esistenti. Una modifica alla dichiarazione dell'infrastruttura può richiedere un aggiornamento separato dei container. Verifica nel piano l'identità delle risorse native, la conservazione dei volumi e il ripristino da backup, anziché dare per scontato che tutti i riavvii abbiano lo stesso effetto. Consulta [infrastruttura](./infrastructure.md) e [prontezza al rilascio](./release-readiness.md).

## Servizi per operatori e Console {#built-in-rpc-services}

I servizi di progetto, release, backup, file, terminale e monitoraggio espongono operazioni backend con ambito definito. Il [riferimento dei servizi](./services-reference.md) elenca i contratti dei rispettivi metodi; la disponibilità dipende dal ruolo e dalla configurazione del demone.

### Hosting della Console {#webapp-host}

Console è un client Prism/React. Il suo frontend può essere sostituito indipendentemente da una release applicativa, ma il contratto frontend/backend deve rimanere compatibile. Le sue tabelle e schede di stato mostrano le osservazioni del backend, incluso se tali osservazioni siano aggiornate.

## Seguire i dati operativi {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

I consumer di consegna confermano il proprio avanzamento. I record devono rimanere fino a quando i consumer richiesti non ne confermano la consegna. Un collector disconnesso può quindi lasciare un arretrato e consumare spazio su disco. Si tratta di dati operativi soggetti alla tua policy di archiviazione, non di un feed analitico obbligatorio verso il fornitore.

### Metriche {#data-flow--metrics-aggregation}

Le osservazioni dei processi entrano nella cronologia locale e in un outbox di replica. Il controller preleva i record in sospeso e rende persistente la cronologia risultante. Un grafico dovrebbe distinguere i campioni mancanti da uno zero sano. La [guida all'osservabilità](./observability.md) tratta raccolta, conservazione e diagnostica dell'archiviazione.

### Autorità del cluster {#data-flow--leader-election-cluster-mode}

Quando abilitato, PostgreSQL serializza l'acquisizione e il rinnovo del lease del controller. La sua epoca appartiene all'autorità del cluster ed è distinta dall'epoca locale dell'owner mostrata nella Console. I destinatari supportati convalidano l'autorità prima di eseguire effetti protetti. Non si tratta di un quorum di consenso indipendente né di una garanzia generale di failover automatico. Consulta [autorità e fencing degli effetti](./cluster.md#authority-and-effect-fencing).

### Archiviazione di controllo e archiviazione applicativa {#database-and-diagnostics-boundaries}

Un database del control plane memorizza operazioni e osservazioni. Un database applicativo memorizza i record di quella applicazione. Seleziona il progetto e lo stack quando diagnostichi un database; un database del controller verde non garantisce che il database di un progetto sia raggiungibile, integro o sottoposto a backup.

## Mettere insieme i pezzi {#putting-it-together}

Inizia dalla [configurazione](./configuration.md) e dal [modello progetto/stack](./projects.md), quindi scegli un [flusso di rilascio](./releases.md). Usa la [sostituzione del backend](./backend-handoff.md) per gli aggiornamenti del controller e la sua procedura separata di transizione dell'owner quando l'host di esecuzione deve cambiare. Il [design del control plane resiliente](./resilient-control-plane.md) segnala esplicitamente proposte e lacune di capacità; non è un elenco di garanzie già fornite da ogni installazione.
