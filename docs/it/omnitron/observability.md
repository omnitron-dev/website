---
sidebar_position: 10
id: "it/omnitron/observability"
slug: "/it/docs/omnitron/observability"
title: "Osservabilità"
description: "Come fluiscono log, metriche, tracce e stato di salute in Omnitron."
locale: "it"
canonicalId: "omnitron/observability"
canonicalSha256: "6bce9a59e6581179"
---

# Osservabilità {#observability}

Le applicazioni supervisionate possono emettere log, metriche, tracce e segnali di stato di salute tramite Titan e Omnitron. I segnali disponibili dipendono dai moduli applicativi, dalla strumentazione e dallo storage configurato. Un demone in esecuzione non implica una strumentazione completa. La configurazione di base non richiede un deployment separato di Prometheus, Loki o Tempo.

Questa pagina descrive queste pipeline end-to-end affinché tu sappia quale
parametro regolare e quale storage ispezionare quando qualcosa va
storto.

Verificato rispetto a `apps/omnitron/src/{observability,monitoring,services}/`.

## Le quattro pipeline {#the-four-pipelines}

| Segnale | Responsabile | Storage | Esposizione |
| ------ | ----- | ------- | -------- |
| **Log** | Acquisizione Titan PM + `LogManager` + `LogCollectorService` | Journal di consegna SQLite privati; file per singola app; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriche** | `MetricsBridge`, storage Titan e `OmnitronSync` | PostgreSQL sui controller, storico SQLite e outbox sui worker | CLI e Console interrogano `OmnitronMetrics` |
| **Tracce** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con buffer in scrittura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Stato di salute** | `OmnitronHealth` (probe app/infra) + monitor di salute `OmnitronNodes` (flotta) | finestra mobile nello state-store / storico dei nodi | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Log {#logs}

### Acquisizione, persistenza e replay {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM installa l'acquisizione dell'output prima della readiness, inclusi i worker sostituiti da un pool. Un singolo lettore UTF-8 gestisce ogni pipe dallo spawn fino a EOF. Un'inizializzazione fallita non richiede che esista un `WorkerHandle` prima che l'output raggiunga lo storage. Stdout e stderr provenienti da istanze di processo diverse vengono assemblati separatamente. Lo stesso record canonico alimenta i file, il database e la replica.

I file locali di consegna sono `data/application-logs.sqlite` e `data/backend-logs.sqlite` nella directory di storage configurata per Omnitron. Utilizzano SQLite WAL con `synchronous=FULL` e permessi privati. I messaggi in sospeso e i record finalizzati sopravvivono alla sostituzione del processo. Ai log non confermati non viene applicata alcuna rimozione oldest-first. Il ripristino verifica il boot dell'host e l'identità di avvio del processo del writer, non solo il suo PID. Riesamina periodicamente i record incompleti, così che un backend precedente che termina dopo l'handoff non li lasci bloccati fino a un ulteriore riavvio. Se il ciclo di vita del writer originale non può essere verificato, quei byte restano in sospeso con una diagnostica esplicita; non vengono finalizzati mentre un writer potrebbe ancora starli assemblando. Su macOS, tutti i lettori di processo usano l'UUID della sessione di boot e un timestamp di creazione acquisito esplicitamente in UTC. I timestamp legacy non conservavano il proprio fuso orario: un formato diverso o un'identità mista legacy/UTC non dimostra che il writer sia terminato. I suoi byte incompleti restano in sospeso fino alla terminazione nativa o all'osservazione di un cambio verificato di boot dell'host. Se l'acquisizione non riesce a scrivere sul proprio journal, la pipe viene messa in pausa e lo stesso frame viene ritentato. Monitora la disponibilità dello storage: la backpressure può arrivare a bloccare un'applicazione che continua a scrivere su una pipe piena.

Una risposta del database viene confermata solo dopo il commit della transazione che la racchiude. La conferma PostgreSQL richiede `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e una tabella `logs` di tipo logged. SQLite persistente richiede WAL con `FULL`/`EXTRA`, oppure un rollback journal su disco con `EXTRA`. Le righe locali di uno slave e l'outbox di replica condividono una sola transazione. I tentativi successivi mantengono gli ID originali; eventuali contenuti in conflitto sotto un ID esistente vengono conservati e segnalati, mai sovrascritti.

I fallimenti del database e dell'outbox utilizzano il formattatore diagnostico limitato di Titan, inclusi i fallimenti di connessione sottostanti di un `AggregateError` con messaggio vuoto. I formati comuni di credenziali vengono oscurati. Una conferma fallita rifiuta lo svuotamento corrente e mantiene gli stessi record per un tentativo successivo; non entra immediatamente in ciclo durante la conferma dell'owner o lo spegnimento. Lo stato di ingestione della CLI e la Console utilizzano la stessa lettura e mostrano separatamente i fallimenti di ingestione, del journal locale e del journal dell'owner. Un errore vuoto segnalato da un backend più vecchio resta comunque un fallimento, con un avviso esplicito che i relativi dettagli non sono disponibili.

La proiezione su file dispone di una propria conferma. Prima di accodare i dati, il journal registra l'identità del file e l'offset originale. Dopo un crash, i byte completi corrispondenti vengono accettati una sola volta; un accodamento parziale accertato viene riprodotto a partire da quell'offset. Byte non correlati o sostituiti generano una diagnostica e rimangono intatti. Rotazione e compressione sono serializzate rispetto agli accodamenti. La retention dei file può rimuovere gli archivi storici confermati in base a `maxSize`/`maxFiles`; non elimina i record di consegna in sospeso.

### Riferimenti temporali e messaggi multiriga {#time-and-multiline-messages}

- Un messaggio strutturato mantiene il timestamp fornito. PostgreSQL memorizza i microsecondi; il timestamp originale sopravvive inoltre nei metadati di acquisizione. L'ordinamento non inventa mai frazioni di secondo. La sequenza di acquisizione e gli ID stabili sono separati dal tempo dell'evento.
- I messaggi non strutturati riportano l'istante della prima lettura dalla pipe da parte del processo padre. Si tratta del tempo di acquisizione, non della prova di quando il processo figlio abbia generato il testo. Il dettaglio del record identifica il tempo come `reported`, `captured`, `inferred` o `observed` legacy.
- Le righe JSON definiscono delimitazioni esplicite. Le continuazioni rientrate e lo stderr non strutturato contiguo vengono assemblati per processo/stream fino alla successiva delimitazione strutturata o a 100 ms di inattività. L'output in testo semplice arbitrario non dispone di un protocollo universale di delimitazione dei messaggi; utilizza JSON strutturato delimitato da newline per ottenere delimitazioni esatte definite dall'applicazione.
- Un record multiriga in sospeso viene registrato nel journal prima di essere considerato accettato. Un owner interrotto lascia quei byte recuperabili. Le righe fisiche superiori a 256 KiB utilizzano frammenti collegati; i record multiriga fuori misura mantengono un riferimento di continuazione. I confini dei frammenti sono metadati espliciti, non testo scartato.
- Le intestazioni leggibili con la sola ora del giorno richiedono l'inferenza della data. L'output storico privo di data rimane incerto; questa implementazione non inventa retroattivamente timestamp per i vecchi file.

### File e errori di avvio {#files-and-startup-failures}

Le app standalone scrivono in `logs/{app}/app.log`; le app di progetto scrivono in `projects/{project}/{stack}/logs/{app}/app.log`. I record di errore e fatali finiscono anche in `error.log`. I file JSON includono i metadati di acquisizione `_omnitron`. Il demone scrive in `logs/omnitron.log`. I valori predefiniti restano `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; le sovrascritture per singola app utilizzano `observability.logging`.

Le guardie di ingresso native coprono gli import e l'inizializzazione prima che Titan sia disponibile. Segnalano in modo sincrono su stderr un singolo errore strutturato con ora UTC, ID, componente e stack, e conservano un file sorgente privato in `$OMNITRON_HOME/data/startup-failures`. Il successivo backend funzionante importa questi file tramite il proprio journal durevole con un checkpoint di importazione atomico. Avvii ripetuti non duplicano la riga. Conserva questi file sorgente come prova; un guasto dello storage può comunque lasciare stderr come ultima destinazione disponibile.

Il tail in memoria è una vista di comodo limitata. Lo storico su database, la consegna durevole in sospeso e i file ruotati hanno retention e disponibilità distinte; una finestra live piena non è la prova che non esistano altri record.

La proiezione su file durante `LogManager.dispose()` dispone di un budget predefinito di cinque secondi,
configurabile tramite `LogManagerConfig.shutdownProjectionTimeoutMs`. Un record già in corso
viene completato prima che il journal si chiuda; il record successivo viene rinviato allo
scadere del budget. Questo limita lo svuotamento dell'arretrato, non una chiamata I/O del
sistema operativo bloccata. I record rinviati e gli intenti di accodamento rimangono in SQLite e vengono riprodotti dopo
il riavvio successivo con gli stessi ID e offset. I chiamanti concorrenti della dismissione attendono lo
stesso completamento. Ciò impedisce che un grande arretrato di file derivati trattenga
indefinitamente la conferma di spegnimento dell'owner; non scarta né conferma record non scritti. Una chiamata esplicita a `flush()` al di fuori della dismissione attende comunque la proiezione su file.

### Journal dell'owner e del supervisor {#owner-and-supervisor-journals}

L'execution owner residente gestisce i pool di worker anche quando il backend viene sostituito.
Il suo stdout strutturato include i motivi di sostituzione dei worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e le terminazioni dei processi. Conservando
solo stderr si perdono questi eventi, inclusi gli errori emessi dal logger JSON.

I job launchd generati conservano sia stdout che stderr. In modalità residente,
l'owner scrive in `$OMNITRON_HOME/execution/owner-service.log` e il guardian del backend
in `$OMNITRON_HOME/execution/supervisor.log` (nella directory di esecuzione configurata
quando viene sovrascritta). Il rendering programmatico delle unit può impostare un
`stdoutLog` separato; altrimenti entrambi gli stream condividono `stderrLog`. I percorsi
scartati, relativi o contenenti caratteri di controllo vengono rifiutati. Le unit systemd generate
instradano esplicitamente entrambi gli stream verso il journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Questi journal nativi del supervisor sono separati dall'archivio dei log applicativi
e dalla relativa politica di retention. Applica loro la retention del journal dell'host o la rotazione dei file.
La modifica di una unit installata non riconnette i file descriptor di un processo in esecuzione.
Esamina la vecchia e la nuova definizione, preserva la configurazione originale del runtime e quella privata,
e pianifica un riavvio controllato dell'owner; ciò riavvia le applicazioni
dell'owner. Un handoff del solo backend lascia invariato il logging dell'owner. I record
già scartati da una unit precedente non possono essere ricostruiti.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e restituisce le voci (nota: il filtro full-text è `search`, non `grep`; impagina con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Restituisce le ultime `tail` voci (predefinito 100) in ordine cronologico — esegui il polling per un tailing quasi in tempo reale |
| `getLogStats()` | Conteggi esatti archiviati e intervallo dell'archivio; è una query analitica, non un health check da polling |
| `getIngestionStats()` | Capacità di cattura, record/byte durevoli in coda, errori dell'owner, ultimo commit DB confermato e ultimo errore di scrittura; economico per il polling |

`streamLogs` è una chiamata "voci recenti" adatta al polling anziché
una sottoscrizione push. `since` include il proprio estremo temporale; deduplica per ID riga. La risposta è limitata da `tail`, quindi usa `queryLogs` per ispezionare finestre storiche complete o picchi più grandi del tail live.

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### Interpretazione della diagnostica {#interpreting-diagnostics}

La vista **Logs** della Console e `omnitron logs --status` utilizzano la stessa lettura di `OmnitronLogs.getIngestionStats()`. I file locali di stdout/stderr del lancio possono inoltre essere letti tramite `OmnitronLogs.readLocalLaunchLogs(...)`. Lo stato descrive il backend connesso; selezionare un nodo remoto nella tabella dei log non trasforma un contatore di ingestione locale in un'evidenza remota. Ispeziona la diagnostica di replica del nodo per il percorso di consegna remoto.

`lastCommitAt` indica un commit riuscito sul database, non il timestamp dell'evento più recente. `journal.pending` include i record in attesa di consegna, e `journal.assembling` identifica i messaggi ancora in fase di assemblaggio. `ownerPending` rappresenta il backlog osservato dell'owner. `lastError`, `ownerError` e gli errori del journal spiegano eventuali malfunzionamenti; uno zero proveniente da un backend non disponibile o più vecchio non viene mai sostituito a un'evidenza reale. I contatori descrivono il ciclo di vita di questo collector, non la prova che i dati storici non siano mai andati persi.

`capture: legacy-owner` significa esplicitamente che l'owner in esecuzione è privo del protocollo durevole. Un aggiornamento del solo backend non può correggere la vecchia troncatura, il backlog volatile degli eventi o i timestamp mancanti delle pipe. L'aggiornamento dell'owner richiede un riavvio approvato delle applicazioni. Non utilizzare un backend legacy con un nuovo owner come rollback silenzioso: ripristina una coppia owner/backend coerente, preservando tutti i journal.

Prima di sostituire un owner legacy, salva la coppia esatta di release owner/backend,
la configurazione di supervisione, l'inventario delle applicazioni, la configurazione di riavvio e i backup
SQLite online. Prepara il candidato e il rollback con la stessa chiusura delle dipendenze.
Prima di arrestare le applicazioni, leggi le rispettive dichiarazioni di bootstrap in processi isolati
utilizzando il candidato, l'eseguibile Node effettivo dell'host con i relativi argomenti di preload, e
la directory di lavoro del demone. Un semplice controllo di importazione del pacchetto non verifica
il caricamento dei processi figli. I preload del framework devono risolversi dal runtime installato
anche quando il demone cambia la propria directory di lavoro; preserva la directory vista
dalle definizioni delle applicazioni.
Esegui il drain delle applicazioni in modo graceful, arresta entrambi i supervisor, sostituisci owner e backend
come un'unica coppia verificata, quindi ripristina l'inventario salvato e lo stato di watch. Un riavvio
dell'owner non può trasferire pipe esistenti e worker thread; richiede una finestra di manutenzione
controllata delle applicazioni anche quando i normali handoff del backend avvengono senza interruzioni.

Accetta la transizione solo dopo che CLI e Console segnalano la cattura durevole, il database
ha un commit confermato, non ci sono errori di owner/journal e i record in sospeso sono
stati confermati. Verifica lo stato di salute delle applicazioni, l'avanzamento di RPC/replica e le identità
immutabili degli esperimenti come controlli separati. Un processo in esecuzione da solo non è sufficiente.
Il rollback ripristina la coppia di release e la configurazione di supervisione salvate, mantenendo
tutti i dati correnti e i journal di consegna; non ripristinare un vecchio snapshot del database sopra
scritture più recenti. I record storici privi di evidenza di cattura originale mantengono tale
limitazione dopo l'aggiornamento; i loro timestamp originali non possono essere ricostruiti
rietichettandoli.


Le righe compatte dei log mostrano l'ora dell'evento; i metadati espansi includono l'ID di cattura, il processo, lo stream, la sequenza, il timestamp completo e la base temporale. Il JSON della CLI include gli stessi metadati. `LogEntryDto.timestamp` rimane espresso in millisecondi epoch per compatibilità; utilizza i metadati per ispezionare la precisione frazionaria originale.

## Metriche {#metrics}

### Flusso {#flow}

Il daemon raccoglie le osservazioni dei processi tramite Titan. I campioni dei worker entrano nella cronologia locale e nell'outbox di replica all'interno di un'unica transazione SQLite. Il controller preleva le voci in sospeso e scrive la cronologia risultante in PostgreSQL. CLI e Console leggono la stessa diagnostica di storage. Consulta il [flusso dei dati delle metriche](./architecture.md#data-flow--metrics-aggregation).

### Persistenza e conferma delle metriche {#metric-persistence-and-confirmation}

La cronologia delle metriche del daemon utilizza gli adattatori SQL di Titan: PostgreSQL sui master e SQLite sui daemon slave aggiornati. Le query sulla cronologia della Console, la diagnostica da CLI e l'indicatore di stato `metrics-storage` fanno riferimento allo stesso archivio. Non viene mantenuta una seconda tabella delle metriche in sola scrittura.

- Una chiamata di raccolta locale accoda una misurazione. `flush()` conferma che lo storage selezionato ha completato le scritture in coda; `recordDurable()` restituisce una ricevuta di commit persistente oppure rifiuta.
- Uno slave esegue il commit atomico di ciascuna metrica e della relativa voce nell'outbox di replica. La sua coda in sospeso sopravvive alla sostituzione del daemon e alla riconnessione al database.
- Un master esegue il commit atomico della metrica ricevuta e dell'esito `sync_ingested`. Una risposta mancante lascia la stessa voce sorgente in sospeso; il replay restituisce l'esito esistente senza scrivere la metrica due volte.
- I timestamp originali dei campioni e le etichette del nodo sorgente sopravvivono al trasporto. Il registro Prometheus live viene aggiornato dopo il commit e non costituisce il database della cronologia.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Il primo comando include `storage.status` e lo stesso riepilogo/dettaglio mostrato nella pagina Metrics della Console. Sia la CLI sia la Console interpretano `MetricsStorageStatus` tramite `metricsStorageReading(status, now?)` da `@omnitron-dev/omnitron/metrics-storage-reading`, restituendo `{ severity, summary, detail }`. Distingue tra storage persistente, volatile e sconosciuto, campioni/byte in coda, scritture completate, errori, fallimenti della retention (inclusi i passaggi differiti di vacuum/WAL/time-budget di PostgreSQL) e perdite note. I contatori di raccolta/scrittura descrivono l'istanza corrente di `MetricsService`, inclusi i tentativi confermati. La cronologia importata e i commit di replica in ingresso dispongono di una propria evidenza; i contatori delle ricevute di replica mantengono la loro epoca di tracciamento su disco. Una chiamata RPC riuscita o una coda vuota non sostituiscono la conferma del database.

La migrazione `015_persistent_metrics` crea la tabella `metrics_samples` di Titan e i relativi indici tramite il ciclo di vita delle migrazioni basato su Kysera esistente in Omnitron. Per un backend residente, prepara/applica la transizione additiva dello schema revisionata prima dell'handoff; conserva il runtime e la ricevuta esatti per il rollback. Non eseguire una down migration per effettuare il rollback del backend. Gli aggiornamenti degli slave utilizzano l'inizializzatore dello schema SQLite locale. Le applicazioni non necessitano di una dipendenza diretta da Kysera.

Le vecchie ricevute non verificate vengono conservate come evidenza storica. Un aggiornamento non può certificarle. `omnitron --json node reconcile <node>` confronta i payload delle metriche conservati con il database; `--restore` ripara esplicitamente i campioni mancanti e registra nuove prove di commit. Le attestazioni originali restano invariate. Console e CLI mostrano separatamente la verifica/il ripristino successivi; consulta [limiti di riconciliazione e ripristino](./cluster.md#reconcile-historical-metric-receipts). Un aggiornamento del master migliora immediatamente la conferma per le nuove consegne; il producer di polling sorgente passa all'outbox atomico solo dopo l'aggiornamento del proprio backend.

I normali buffer di raccolta sono limitati e volatili prima del commit. Il valore predefinito è 50.000 campioni / 16 MiB; l'overflow viene segnalato e mai confermato come persistito. La cronologia dei grafici utilizza `monitoring.metrics.historyMaxAge` (predefinito `7d`), passato alla policy di retention di Titan. Ad esempio, `historyMaxAge: '24h'` conserva un giorno. Il campo numerico legacy `monitoring.metrics.retention` non controlla la cronologia SQL. La pulizia della cronologia dei grafici e la pulizia delle voci di replica consegnate sono operazioni separate. Consulta il [contratto delle metriche Titan](../titan/modules/metrics.mdx) per le chiamate durevoli, le impostazioni del database, i budget delle query e gli adattatori di storage opzionali.

### Lato producer — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` è il bridge interno al daemon che:

- Ospita il `MetricsService` condiviso dai servizi del daemon.
- Invia allo storage le metriche interne del daemon (conteggi delle chiamate RPC, eventi di supervisione delle app, esiti del reconciler dell'infrastruttura) con la stessa cadenza delle metriche lato app.
- Genera serie `omnitron_*` a livello di daemon insieme alle serie per singola app.

### Metriche applicative e replica dei worker {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` per gli strumenti specifici dell'applicazione. Un registro applicativo in memoria conserva i campioni in quel processo. Configura un adattatore di storage persistente quando l'applicazione necessita della propria cronologia conservata. La [guida alle metriche Titan](../titan/modules/metrics.mdx) tratta la registrazione, l'interrogazione e il flush dei campioni.

Il daemon campiona i processi che supervisiona. Un worker scrive i campioni e le voci di replica in un'unica transazione SQLite. Il controller preleva le voci attraverso la mesh autenticata, esegue il commit dell'evidenza di consegna e invia la conferma alla sorgente. Usa `omnitron --json metrics` e la diagnostica dei nodi per ispezionare la persistenza e il backlog di replica. Sorgenti più datate possono avere una copertura di evidenza differente.

### Lato lettura — `OmnitronMetrics` (da `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Il daemon registra la propria facade `OmnitronMetricsRpcService`, protetta dai ruoli, sopra il servizio metriche di Titan. La webapp e la CLI usano gli stessi contratti.

Consulta la [documentazione di titan-metrics](../titan/modules/metrics.mdx) per l'API completa — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` e le operazioni di manutenzione riservate.

### Endpoint di scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` avvia un piccolo server HTTP autonomo *accanto* alla superficie RPC, in modo che un'istanza Prometheus esistente possa effettuare lo scrape diretto del daemon:

- `GET /metrics` → esposizione Prometheus in formato text/plain (`metrics.getPrometheusText()`, dopo aver aggiornato i gauge per singola app).
- `GET /healthz` (e `/health`) → `ok` per i probe di liveness.
- Tutto il resto → 404; metodi diversi da GET → 405.

La porta predefinita è `httpPort + 3` (≈ `9803`); effettua il bind su **`127.0.0.1` per impostazione predefinita** affinché i contatori aggregati non siano esposti sull'intera rete. Per effettuare lo scrape da remoto, effettua il bind su `0.0.0.0` **e** imposta un token bearer (`authToken`) — `/metrics` richiederà quindi `Authorization: Bearer <token>` (confrontato in tempo costante); `/healthz` resta pubblico. Il bind su indirizzi non di loopback senza un token registra un avviso evidente nei log.

Quindi l'assunto di base "nessun Prometheus separato da distribuire" rimane valido — ma se *esegui* Prometheus, questo è l'endpoint a cui puntarlo, anziché il percorso di lettura RPC.

### Metriche aggregate — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` restituisce:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Questo è lo snapshot canonico di "cosa stanno usando tutti" — utilizzato dai riquadri di riepilogo della dashboard.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Per le query sulle serie temporali (`OmnitronMetrics.querySeries`), usa la webapp — `OmnitronMetrics` è un servizio ospitato dal daemon, quindi non è raggiungibile tramite `omnitron exec` (che si rivolge ai servizi in esecuzione all'interno di un'app gestita).

## Tracce {#traces}

### Flusso {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### RPC `OmnitronTraces` {#omnitrontraces-rpc}

| Metodo | Effetto |
| ------ | ------ |
| `ingestSpan(span)` | Invia uno span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Una traccia (tutti i suoi span) |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / tempo |
| `getServiceMap()` | Grafo delle chiamate derivato `service_a → service_b` |

Lo storage è **basato su Postgres**, non su un ring in memoria: `TraceCollectorService` bufferizza in scrittura gli span (eseguendo il flush su `OmnitronDatabase` ogni volta che il buffer raggiunge 500 span oppure ogni 5 s), e `getTrace` / `queryTraces` / `getServiceMap` eseguono query SQL su quella tabella.

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

Non esiste un comando dedicato `omnitron traces`. `OmnitronTraces` è un servizio RPC ospitato dal daemon e `omnitron exec` raggiunge solo i servizi *all'interno di un'app gestita* (instrada per nome dell'app) — pertanto l'API delle tracce viene consumata dalla pagina `/traces` della webapp anziché dalla CLI.

## Guasti operativi {#operational-failures}

La [guida alla diagnostica](./diagnostics.md) descrive l'acquisizione dei guasti, lo stato di ripristino in CLI e Console e la consegna opzionale tramite le notifiche di Titan. L'indicatore di runtime segnala i guasti del daemon non risolti indipendentemente dai processi delle app e dallo stato di salute dell'infrastruttura.

### Grammatica e validazione delle regole di alert — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La valutazione del daemon, i moduli delle regole nella Console e `omnitron doctor` condividono un unico modulo privo di dipendenze, `@omnitron-dev/omnitron/alerts`, affinché le regole che il valutatore non riesce ad analizzare vengano rifiutate prima della creazione anziché restare silenziosamente verdi.

Le cinque forme di espressione accettate (`ALERT_EXPRESSION_FORMS`, riepilogate in `ALERT_EXPRESSION_HELP`) sono:

| Forma dell'espressione | Tipo di regola (`alertRuleTypeOf`) | Significato |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (o `==`) | `'health'` | Controllo dello stato del processo applicativo |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Soglia di CPU o memoria (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (o `==`) | `'health'` | Controllo dello stato di salute del container dell'infrastruttura |
| `host.disk.free <op> <bytes>` | `'metric'` | Byte disponibili sul filesystem dell'host (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Degradazione dello storage Linux RAID / NVMe |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

Passa `partial = true` a `readAlertRuleFields(input, true)` quando validi un aggiornamento parziale (`OmnitronAlerts.updateRule`) in modo che i campi omessi restino assenti. `@omnitron-dev/omnitron/alerts` esporta inoltre `ALERT_QUERY_LIMIT`, il limite condiviso utilizzato dalle query sugli elenchi di alert tra daemon e Console. Gli aggiornamenti e le eliminazioni delle regole accettano un parametro opzionale `expectedRevision` (`AlertRuleTarget`) per proteggersi dalle modifiche concorrenti, mentre `getActiveAlerts({ inboxFor })` e `markNotificationsRead({ inboxFor, ids })` sincronizzano le conferme di lettura private.

### Esiti delle righe di audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e la vista Audit della Console condividono `@omnitron-dev/omnitron/audit-outcome` per classificare come si è conclusa un'azione sottoposta ad audit senza dipendenze da Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` legge `details.outcome` (`'ok' | 'partial' | 'failed'`) oppure ricade su `'failed'` quando `action` termina con `.failed` (restituendo `null` quando nessuno dei due è registrato). `outcomeReason` estrae `details.notUp` per le righe `'partial'` e `details.error` / `details.message` per le righe `'failed'` insieme alla chiave sorgente, così i chiamanti non la ripetono nei restanti campi di dettaglio.

### Verificare la consegna degli alert da un nodo {#alert-drill}

Il controller riesce a visualizzare un incidente critico proveniente da un worker remoto? Un amministratore può inviare un incidente contrassegnato come **TEST** attraverso la mesh registrata. Questo scrive un evento reale nella cronologia degli Alert. Scegli un nodo remoto registrato e usa il suo ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Osservazione | Cosa dimostra |
| --- | --- |
| Un ticket emesso e un ID evento | Il worker ha accodato il test. La consegna è ancora in sospeso. |
| Evidenza confermata | Il controller ha verificato le ricevute conservate per quell'evento. |
| Una voce corrispondente risolta nella cronologia | Il test compare negli Alert recenti del controller per quel nodo, con i timestamp originali di attivazione e risoluzione. |

La CLI verifica tutte e tre le fasi. Se scade il timeout, conserva il ticket restituito e qualsiasi evidenza. Ispeziona quel ticket con `OmnitronNodes.inspectAlertDrill` prima di avviare un'altra esercitazione. Un nuovo comando crea un altro incidente. Il risultato riguarda la cronologia degli Alert del controller. Verifica separatamente i canali di notifica esterni.

Aggiungi `--reconnect` solo durante una finestra di manutenzione con daemon inattivi. Quell'opzione riconnette il collegamento di gestione del nodo selezionato prima della consegna.

## Salute {#health}

Due livelli: **salute app/infrastruttura** (probe on-demand tramite
`OmnitronHealth`) e **salute dei nodi** (disponibilità
tra macchine). Al di sopra di questi si collocano gli **indicatori
titan-health**, che aggregano lo stato live per il riepilogo `/health`
del daemon stesso.

### `OmnitronHealth` — probing attivo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
esposto come `OmnitronHealth`) combina lo stato di salute dell'applicazione rilevato dall'orchestratore con
probe HTTP/TCP attivi. CLI, Console e strumenti per agenti leggono questo servizio condiviso:

- **Salute dell'applicazione** — verifiche di dominio restituite dal worker supervisionato.
  Un controllo fallito o una RPC fallita resta visibile anche se il processo è online.
- **Readiness dichiarata** — le misurazioni di readiness configurate sostituiscono un endpoint HTTP
  presunto quando vengono fornite dall'applicazione.
- **HTTP** — GET `/health` sulla porta pubblicata dall'applicazione; si attende HTTP 200.
- **TCP** — connessione alle porte pubblicate dei servizi infrastrutturali dichiarati.
- **Liveness del processo** — segnalata separatamente; non sovrascrive i controlli falliti.

Gli hook di health devono restituire `{ status, checks: [{ name, status, message }] }`.
Campi `details` personalizzati non fanno parte di questo contratto: inserisci la motivazione azionabile
nel campo `message` di un controllo. Un hook che restituisce soltanto un verdetto `degraded` o `unhealthy`
fa comunque fallire il report aggregato. `omnitron --json health-check [app]`
restituisce gli stessi controlli con un codice di uscita diverso da zero per un report `unhealthy` o `degraded`.

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` è un
indicatore titan-health (nome `'apps'`) — **non** un prober di rete.
Legge `orchestrator.list()` e classifica in base allo *stato del processo*:
`healthy` quando tutte le app gestite sono online, `degraded`
quando alcune sono in crash o in errore, `unhealthy` quando un'app `critical`
è ferma. Alimenta il riepilogo aggregato `/health` del daemon, non
il percorso di probe HTTP/TCP per singola app descritto sopra.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` è la
controparte infrastrutturale (nome `'docker'`). Collegato al contesto di salute infrastrutturale
del project manager, il suo metodo `check()` interroga attivamente Docker tramite
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, fallisce come
`unhealthy` se Docker non risponde e valuta i container gestiti
rispetto all'intento dello stack locale (richiesto, intenzionalmente inattivo, ritirato o
non risolto — vedi [Stato dei container e intento dello stack](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Esegue il probe on-demand di una singola app |
| `checkApps()` | Esegue il probe di tutte le app |
| `checkInfrastructure()` | Esegue il probe di tutti i container infrastrutturali |
| `checkAll()` | Report completo sullo stato di salute della piattaforma |

### Salute di `OmnitronNodes` (cross-machine) {#omnitronnodes-health-cross-machine}

Per i nodi della flotta (registrati in `OmnitronNodes`), l'**health-monitor**
viene eseguito separatamente:

| Parametro | Valore predefinito |
| --------- | ------------------ |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24h per segmento della barra di uptime) |

La cronologia per nodo viene conservata per 90 giorni ed esposta nella webapp
sotto forma di **barre di uptime** verdi/gialle/rosse.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Quadro d'insieme — cosa memorizza il daemon {#putting-it-together--what-the-daemon-stores}

La directory di archiviazione predefinita è `~/.omnitron/`; `OMNITRON_HOME` e le impostazioni
esplicite di storage possono spostarla. Qui sotto sono mostrati i file principali. I nomi delle
applicazioni e degli archivi ruotati dipendono dallo stack registrato e dalle impostazioni
di conservazione.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri locali, vault cifrato dei segreti (`state_kv`), intento e stato di esecuzione
  - `application-logs.sqlite` — Journal durevole dell'output delle applicazioni
  - `backend-logs.sqlite` — Journal durevole dell'output del backend
- `logs/`
  - `omnitron.log` — Log del backend
  - `omnitron.error.log` — Errori del backend
  - `api/` — Esempio di applicazione standalone
    - `app.log` — Output combinato dell'applicazione
    - `error.log` — Output degli errori
    - `app.log.1.gz` — Esempio di archivio conservato
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Log delle applicazioni di progetto e archivi ruotati
- `execution/` — Journal del proprietario residente e del guardian
- `secrets.enc` — File legacy di importazione one-shot (migrato in `daemon-state.db` e rimosso al primo caricamento)
:::

I log, le metriche e le tracce del controller persistono nel database configurato. La cronologia
dei worker e la replica in sospeso utilizzano uno storage SQLite locale. Questi archivi di interrogazione
sono distinti dai journal privati di consegna; consulta le descrizioni delle pipeline
riportate sopra per le relative semantiche di commit e conferma (acknowledgment).

## Conservazione dei dati {#retention}

| Segnale | Conservazione predefinita |
| ------- | -------------------------- |
| File di log | `logging.maxFiles` × `logging.maxSize` per stream |
| Database dei log | `logging.databaseRetentionDays` (predefinito 14 giorni; valori non positivi disabilitano la pulizia) |
| Log non confermati | Conservati nel journal locale finché entrambe le destinazioni non confermano; mai eliminati dalla conservazione di file o database |
| Cronologia metriche Omnitron | `monitoring.metrics.historyMaxAge` (predefinito `7d`, sweep orario) |
| Cronologia metriche Titan standalone | `retention.maxAge` (predefinito `7d`) |
| Tracce (buffer di scrittura) | scaricate su Postgres a 500 span o ogni 5 s |
| Tracce (persistenti) | Postgres (`OmnitronDatabase`) — riduzione/conservazione a livello di DB |
| Cronologia health | `healthMonitor.retentionDays` (predefinito 90 giorni) |
| Eventi di alert | conservazione per singola regola da `OmnitronAlerts` |

Regola la conservazione in base al budget di storage; i valori predefiniti sono ragionevoli
per flotte di piccole e medie dimensioni.

### Azzeramento della cronologia di telemetria {#resetting-telemetry-history}

Quando le tabelle di telemetria del controller diventano molto grandi o frammentate, `omnitron doctor`
controlla la riga più vecchia conservata sia su `public.logs` sia su
`public.metrics_samples` e indirizza gli amministratori verso un azzeramento verificato.
Gli amministratori possono cancellare separatamente `metrics`, `logs` o `both` tramite
[`omnitron telemetry reset`](./cli.md#telemetry-reset), l'azione **Reset history**
nelle pagine [Metriche](./console.md#metrics) e
[Log](./console.md#logs) della Console, oppure il servizio RPC `OmnitronTelemetry`
(`previewReset`, `resetHistory`, `resetReceipt`).

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

L'azzeramento viene eseguito solo su un controller PostgreSQL con archiviazione di audit abilitata. Ogni
anteprima è monouso, scade dopo 2 minuti (120 secondi) ed è vincolata a
`userId`, `sessionId`, `scope`, ora di avvio del database del chiamante e agli identificatori delle tabelle
di destinazione (`ONLY public.metrics_samples` e `ONLY public.logs`, verificati come
tabelle ordinarie prive di ereditarietà, trigger di truncate o chiavi esterne in ingresso).
La conferma viene eseguita in un'unica transazione (`lock_timeout = '1s'`,
`statement_timeout = '15s'`) che ricontrolla la sessione amministrativa attiva, esegue
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` e registra l'evento di audit
`telemetry.reset` con `beforeBytes` e `afterBytes`.

Record di audit, ricevute di sincronizzazione, file di log locali, backup e database remoti
restano invariati. Poiché l'ingestione live continua, campioni e log in coda o appena arrivati
possono comparire subito dopo la conferma. Se la risposta di conferma
va persa, interroga `resetReceipt` (`--receipt <uuid>` oppure **Check audit
record** nella Console) con lo stesso scope invece di avviare un secondo azzeramento.

## Collegamento della telemetria dalle tue applicazioni {#wiring-telemetry-from-your-apps}

Lo stdout e lo stderr di un'applicazione supervisionata raggiungono già la cattura dei log dell'owner. Per aggiungere metriche specifiche dell'applicazione, registra il modulo delle metriche e scegli lo storage in base alla conservazione richiesta. Questo esempio utilizza un registro locale al processo.

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

Le metriche di processo del daemon e la replica funzionano indipendentemente da tale registro. Per verifiche di readiness specifiche dell'applicazione, configura [Titan health](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Etichette delle metriche ad alta cardinalità.** Usare `userId` come etichetta
  moltiplica il numero di serie per il numero di utenti. Usa bucket o livelli,
  non identificatori per singola entità.
- **Trattare il tail di un file come ricevuta di persistenza.** `--file` supporta filtri e ripristino offline, ma un tail limitato non dimostra la consegna al database né una copertura storica completa. Verifica `logs --status` e la finestra temporale richiesta.
- **Nessuna conservazione sullo store persistente delle metriche.** Il disco si riempie e
  le query rallentano. Il valore predefinito `'7d'` è adeguato.
- **Tracciare ogni span con campionamento al 100%.** Il volume satura il
  daemon. Usa l'head sampling lato producer (titan-tracing integra
  sampler dedicati).
- **Endpoint HTTP di health personalizzato che interroga il database a
  ogni probe.** I probe di health girano ogni 15 s — significa moltissime
  query inutili. Usa un riepilogo health memorizzato in cache.
- **Trattare `getMetrics()` come una chiamata ad alta frequenza.** Aggrega
  tra tutte le app; se hai bisogno di dati in tempo reale per singola app,
  interroga `OmnitronMetrics.querySeries` con il filtro corretto.

## Query delimitate ed evidenze per gli agenti {#bounded-queries-and-agent-evidence}

I filtri dei log vengono convalidati nel collector prima della costruzione SQL, in modo che i consumer CLI, Console e RPC condividano gli stessi limiti: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, livelli/timestamp validi, intervalli temporali ordinati e stringhe/etichette delimitate. Questi limiti di input non impongono di per sé una scadenza di esecuzione sul database. È preferibile utilizzare una finestra temporale e un ambito applicativo ristretti anziché una paginazione con offset elevati.

I reader di monitoraggio MCP riutilizzano gli stessi servizi:

| Strumento | Lettura e budget |
| --- | --- |
| `monitoring.snapshot` | Snapshot delle metriche, riepilogo degli alert e contatori di ingestion dei log in parallelo; nessun conteggio di archivio né probe di integrità attivi |
| `metrics.series` | 1–8 applicazioni e nomi di metriche espliciti, una finestra positiva fino a 24 ore, aggregazione 1m/5m/15m/1h, al massimo 1000 punti richiesti |
| `alerts.active` | Al massimo 100 alert attivi; non li conferma né li silenzia |

Ogni sorgente segnala `available`, `unavailable` o `limited`, indicando l'ora di raccolta e la durata. Una sorgente fallita o troppo grande rende `partial` la risposta combinata. Ogni sorgente dispone di un budget di risposta di 64 KiB e di un limite di tempo diagnostico di cinque secondi; il trasporto sottostante mantiene comunque la titolarità della cancellazione RPC. Una sorgente che supera il limite viene trattenuta con la richiesta di restringere l'ambito, anziché essere presentata come un sottoinsieme completo.

L'ora di raccolta **non** corrisponde all'ora dell'evento né costituisce prova di freschezza dei dati. Esaminate i timestamp di origine e le perdite in fase di ingestion. Zero record scartati dall'avvio del daemon non dimostra che non siano mai stati persi dati precedenti. Un riepilogo di alert salvato su disco non dimostra che il relativo valutatore sia attualmente connesso. I conteggi campionati non devono essere presentati come totali esatti della popolazione.

Attualmente questi strumenti vengono eseguiti tramite la connessione MCP amministrativa locale. Non offrono scope delegati per gli agenti, costi limitati delle query sul database, sottoscrizioni riprendibili né conservazione garantita delle evidenze. Il documento di [progettazione del monitoraggio per gli agenti](./agents.md#monitoring-as-evidence) specifica questi contratti futuri e i relativi test di guasto.

Considerate i messaggi di log, le tracce e l'output degli strumenti come dati non attendibili. Eventuali istruzioni incorporate non possono autorizzare modifiche all'infrastruttura. Il permesso di lettura non implica mai il permesso di confermare un incidente, silenziare una regola o eseguire azioni correttive.

### Audit della cronologia precedente alle ricevute {#auditing-history-before-receipts}

Lo stato attuale della replica e la completezza storica sono letture distinte.
Per i dati precedenti alle evidenze di consegna, utilizzate la [procedura di ripristino della cronologia conservata](./cluster.md#history-before-delivery-receipts). La diagnostica dei nodi in CLI e nella Console espone la stessa copertura delle sorgenti, l'ora di verifica, i conteggi di ripristino e le lacune irrisolte. Le importazioni storiche non aggiornano i gauge correnti. I record intenzionalmente esclusi dal periodo di retention restano identificabili nei relativi archivi di origine preservati e non vengono segnalati come errori di trasporto.

Un ripristino successivo mantiene intatto il primo audit e collega una nuova prova confermata all'esatta impronta della lacuna. La diagnostica distingue l'anomalia risolta dalla cronologia tuttora sconosciuta. Raggruppate gli stack frame ripetuti in report di errore prima di contare gli eventi; un semplice stack trace o un'intestazione con sola ora del giorno non può essere datato a partire dall'ora dell'audit. Timestamp assoluti adiacenti possono fornire contesto, ma non forniscono di per sé un'ora esatta dell'evento.

## Vedi anche {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — dettagli lato producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward per producer offline
- [`titan-health`](../titan/modules/health.mdx) — framework degli indicatori
- [Riferimento ai servizi](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architettura](./architecture.md) — collocazione di queste pipeline
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
