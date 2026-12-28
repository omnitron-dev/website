---
sidebar_position: 10
id: "it/omnitron/observability"
slug: "/it/docs/omnitron/observability"
title: "Osservabilità"
description: "Come fluiscono log, metriche, trace e stato di salute attraverso Omnitron."
locale: "it"
canonicalId: "omnitron/observability"
canonicalSha256: "8f9a6feac3bbbfa7"
---

# Osservabilità {#observability}

Le applicazioni supervisionate possono emettere log, metriche, trace e segnali di stato di salute tramite Titan e Omnitron. I segnali disponibili dipendono dai moduli applicativi, dalla strumentazione e dallo storage configurato. Un demone in esecuzione non implica una strumentazione completa. La configurazione di base non richiede un deployment separato di Prometheus, Loki o Tempo.

Questa pagina descrive queste pipeline end-to-end in modo da sapere su quale
parametro intervenire e quale storage ispezionare quando qualcosa va
storto.

Verificato rispetto a `apps/omnitron/src/{observability,monitoring,services}/`.

## Le quattro pipeline {#the-four-pipelines}

| Segnale | Owner | Storage | Esposizione |
| ------ | ----- | ------- | -------- |
| **Log** | Cattura di Titan PM + `LogManager` + `LogCollectorService` | Journal SQLite privati di consegna; file per app; tabella `logs` su PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriche** | `MetricsBridge`, storage di Titan e `OmnitronSync` | PostgreSQL sui controller, storico SQLite e outbox sui worker | CLI e Console interrogano `OmnitronMetrics` |
| **Trace** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con buffering in scrittura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Stato di salute** | `OmnitronHealth` (probe app/infra) + monitor dello stato di `OmnitronNodes` (flotta) | finestra mobile nello state-store / storico dei nodi | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Log {#logs}

### Cattura, persistenza e replay {#capture-persistence-and-replay}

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

Titan PM installa la cattura dell'output prima della fase di readiness, inclusi i worker sostituiti da un pool. Un lettore UTF-8 gestisce ogni pipe dallo spawn fino a EOF. Un'inizializzazione fallita non richiede che esista un `WorkerHandle` prima che l'output raggiunga lo storage. Stdout e stderr provenienti da istanze di processo diverse vengono assemblati separatamente. Lo stesso record canonico alimenta i file, il database e la replica.

I file locali di consegna sono `data/application-logs.sqlite` e `data/backend-logs.sqlite` sotto la directory di storage configurata per Omnitron. Utilizzano SQLite in modalità WAL con `synchronous=FULL` e permessi privati. I messaggi in sospeso e i record finalizzati sopravvivono alla sostituzione del processo. Ai log non confermati non viene applicata alcuna rimozione oldest-first. Il ripristino verifica il boot dell'host e l'identità di avvio del processo writer, non solo il suo PID. Riesamina periodicamente i record incompleti, così un backend precedente che termina dopo l'handoff non li lascia bloccati fino a un altro riavvio. Se il ciclo di vita del writer originale non può essere verificato, quei byte rimangono in sospeso con una diagnostica esplicita; non vengono finalizzati finché un writer potrebbe essere ancora intento ad assemblarli. Su macOS, tutti i lettori di processo utilizzano l'UUID della sessione di boot e un timestamp di creazione acquisito esplicitamente in UTC. I timestamp legacy non conservavano il fuso orario: una rappresentazione diversa o un'identità mista legacy/UTC non dimostra che il writer sia terminato. I suoi byte incompleti restano in sospeso finché non si osserva la terminazione nativa o una variazione verificata del boot dell'host. Se la cattura non riesce a scrivere sul proprio journal, la pipe viene messa in pausa e lo stesso frame viene ritentato. Monitora la disponibilità dello storage: la backpressure può arrivare a bloccare un'applicazione che continua a scrivere su una pipe piena.

Una risposta del database viene confermata solo dopo il commit della transazione che la racchiude. La conferma su PostgreSQL richiede `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e una tabella `logs` di tipo logged. SQLite persistente richiede WAL con `FULL`/`EXTRA`, oppure un rollback journal su disco con `EXTRA`. Le righe locali di uno slave e l'outbox di replica condividono un'unica transazione. I tentativi successivi mantengono gli ID originali; eventuali contenuti in conflitto sotto un ID esistente vengono conservati e segnalati, mai sovrascritti.

Gli errori del database e dell'outbox utilizzano il formattatore diagnostico limitato di Titan, inclusi gli errori di connessione sottostanti di un `AggregateError` con messaggio vuoto. I formati comuni di credenziali vengono oscurati. Una conferma fallita rifiuta lo svuotamento corrente e conserva gli stessi record per un tentativo successivo; non entra immediatamente in loop durante la conferma dell'owner o lo shutdown. Lo stato di ingestione da CLI e la Console utilizzano la stessa lettura e mostrano separatamente gli errori di ingestione, del journal locale e del journal dell'owner. Un errore vuoto segnalato da un backend precedente è comunque un errore, con un avviso esplicito che i relativi dettagli non sono disponibili.

La proiezione su file ha una propria conferma. Prima di eseguire l'append, il journal registra l'identità del file e l'offset originale. Dopo un crash, i byte completi corrispondenti vengono accettati una sola volta; un append parziale accertato viene rieseguito a partire da quell'offset. Byte non correlati o sostituiti generano una diagnostica e restano intatti. Rotazione e compressione sono serializzate rispetto agli append. La retention dei file può rimuovere gli archivi storici confermati in base a `maxSize`/`maxFiles`; non elimina i record di consegna in sospeso.

### Timestamp e messaggi su più righe {#time-and-multiline-messages}

- Un messaggio strutturato mantiene il timestamp fornito. PostgreSQL memorizza i microsecondi; il timestamp originale sopravvive anche nei metadati di cattura. L'ordinamento non inventa mai frazioni di secondo. La sequenza di cattura e gli ID stabili sono separati dal tempo dell'evento.
- I messaggi non strutturati riportano l'istante della prima lettura dalla pipe da parte del processo padre. Si tratta del tempo di cattura, non della prova di quando il figlio abbia generato il testo. Il dettaglio del record identifica il tempo come `reported`, `captured`, `inferred` oppure legacy `observed`.
- Le righe JSON definiscono delimitazioni esplicite. Le continuazioni indentate e lo stderr non strutturato contiguo vengono assemblati per processo/stream fino alla successiva delimitazione strutturata o dopo 100 ms di inattività. L'output in testo semplice arbitrario non dispone di un protocollo universale per i confini dei messaggi; utilizza JSON strutturato delimitato da newline per ottenere confini esatti definiti dall'applicazione.
- Un record multilinea in sospeso viene scritto nel journal prima di essere considerato accettato. Un owner interrotto lascia quei byte recuperabili. Le righe fisiche superiori a 256 KiB utilizzano frammenti collegati; i record multilinea oltre soglia mantengono un riferimento di continuazione. I confini dei frammenti sono metadati espliciti, non testo scartato.
- Le intestazioni formattate con sola ora del giorno richiedono l'inferenza della data. L'output storico privo di data rimane incerto; questa implementazione non inventa retroattivamente timestamp per i vecchi file.

### File ed errori di avvio {#files-and-startup-failures}

Le app standalone scrivono in `logs/{app}/app.log`; le app di progetto scrivono in `projects/{project}/{stack}/logs/{app}/app.log`. I record di errore e fatali vanno anche in `error.log`. I file JSON includono i metadati di cattura `_omnitron`. Il demone scrive in `logs/omnitron.log`. I valori predefiniti restano `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; gli override per singola app utilizzano `observability.logging`.

I guard nativi di ingresso coprono gli import e l'inizializzazione prima che Titan sia disponibile. Segnalano in modo sincrono su stderr un errore strutturato con timestamp UTC, ID, componente e stack, e conservano un file sorgente privato sotto `$OMNITRON_HOME/data/startup-failures`. Il successivo backend funzionante importa tali file attraverso il proprio journal durevole con un checkpoint di importazione atomico. Avvii ripetuti non duplicano la riga. Conserva questi file sorgente come evidenza; un errore di storage può comunque lasciare stderr come ultima destinazione disponibile.

Il tail in memoria è una vista di comodità limitata. Lo storico su database, la consegna durevole in sospeso e i file ruotati hanno retention e disponibilità distinte; una finestra live piena non dimostra che non esistano altri record.

La proiezione su file durante `LogManager.dispose()` dispone di un budget predefinito di cinque secondi,
configurabile tramite `LogManagerConfig.shutdownProjectionTimeoutMs`. Un record
già in corso termina prima della chiusura del journal; il record successivo viene rinviato allo
scadere del budget. Questo limita lo svuotamento del backlog, non una chiamata di I/O
bloccata del sistema operativo. I record rinviati e gli intent di append restano in SQLite e vengono rieseguiti dopo il
successivo avvio con gli stessi ID e offset. I chiamanti concorrenti di dispose attendono lo
stesso completamento. Ciò impedisce che un ampio backlog di file derivati trattenga indefinitamente
la ricevuta di shutdown dell'owner; non scarta né conferma i record non ancora
scritti. Un `flush()` esplicito al di fuori del dispose attende comunque la proiezione su file.

### Journal dell'owner e del supervisor {#owner-and-supervisor-journals}

L'execution owner residente gestisce i worker pool anche quando il backend viene sostituito.
Il suo stdout strutturato include i motivi della sostituzione dei worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e le terminazioni dei processi. Conservare
solo lo stderr fa perdere questi eventi, inclusi gli errori emessi dal logger JSON.

I job launchd generati conservano sia lo stdout sia lo stderr. In modalità residente,
l'owner scrive in `$OMNITRON_HOME/execution/owner-service.log` e il backend
guardian in `$OMNITRON_HOME/execution/supervisor.log` (nella directory di esecuzione
configurata, se sovrascritta). Il rendering programmatico delle unit può impostare un
`stdoutLog` separato; in caso contrario, entrambi gli stream condividono `stderrLog`. I percorsi
scartati, relativi o contenenti caratteri di controllo vengono rifiutati. Le unit systemd
generate instradano esplicitamente entrambi gli stream verso il journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Questi journal nativi del supervisor sono separati dall'archivio dei log applicativi
e dalla relativa policy di retention. Applica a essi la retention del journal dell'host o la rotazione dei file.
La modifica di una unit installata non ricollega i descrittori di file di un processo in esecuzione.
Esamina le vecchie e le nuove definizioni, preserva il runtime originale e la configurazione
privata, e pianifica un riavvio controllato dell'owner; ciò riavvia le applicazioni
dell'owner. Un handoff del solo backend lascia invariato il logging dell'owner. I record
già scartati da una unit precedente non possono essere ricostruiti.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e restituisce le voci (nota: il filtro full-text è `search`, non `grep`; impagina con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Restituisce le ultime `tail` voci (predefinito 100) in ordine cronologico — esegui il polling per un tailing quasi in tempo reale |
| `getLogStats()` | Conteggi esatti memorizzati e intervallo dell'archivio; è una query analitica, non un health check da eseguire in polling |
| `getIngestionStats()` | Capacità di cattura, record/byte durevoli in sospeso, errori dell'owner, ultimo commit DB confermato e ultimo errore di scrittura; economica per il polling |

`streamLogs` è una chiamata per «voci recenti» adatta al polling anziché
una sottoscrizione push. `since` include il proprio estremo temporale; deduplica tramite ID di riga. La risposta è limitata da `tail`, quindi usa `queryLogs` per ispezionare finestre storiche complete o picchi più grandi del tail live.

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

La sezione **Logs** di Console e `omnitron logs --status` utilizzano la stessa lettura di `OmnitronLogs.getIngestionStats()`. I file locali di stdout/stderr del lancio possono inoltre essere letti tramite `OmnitronLogs.readLocalLaunchLogs(...)`. Lo stato descrive il backend connesso; selezionare un nodo remoto nella tabella dei log non trasforma un contatore di ingestione locale in una prova remota. Ispeziona la diagnostica di replica del nodo per il percorso di consegna remoto.

`lastCommitAt` rappresenta un commit riuscito sul database, non il timestamp dell'evento più recente. `journal.pending` include i record in attesa di consegna e `journal.assembling` identifica i messaggi ancora in fase di riassemblaggio. `ownerPending` è il backlog osservato dell'owner. `lastError`, `ownerError` e gli errori del journal spiegano il guasto; uno zero in un backend non disponibile o più vecchio non va mai considerato come prova dell'assenza di errori. I contatori descrivono il ciclo di vita di questo collector, non la prova che non siano mai stati persi dati storici.

`capture: legacy-owner` indica esplicitamente che l'owner in esecuzione è privo del protocollo durevole. Un aggiornamento del solo backend non può riparare il vecchio troncamento, il backlog volatile degli eventi o i timestamp delle pipe mancanti. L'aggiornamento dell'owner richiede un riavvio approvato delle applicazioni. Non utilizzare un backend legacy con un nuovo owner come rollback silenzioso: ripristina una coppia owner/backend corrispondente, preservando tutti i journal.

Prima di sostituire un owner legacy, salva la coppia esatta di release owner/backend,
la configurazione di supervisione, l'inventario delle applicazioni, la configurazione di riavvio e i backup
online di SQLite. Prepara il candidato e il rollback con la stessa chiusura delle dipendenze.
Prima di arrestare le applicazioni, leggi le rispettive dichiarazioni di bootstrap in processi isolati
utilizzando il candidato, l'eseguibile Node effettivo dell'host con i relativi argomenti di preload e
la directory di lavoro del daemon. Una sola verifica dell'importazione del pacchetto non esercita
il caricamento dei processi figli. I preload del framework devono risolversi dal runtime installato
anche quando il daemon cambia directory di lavoro; preserva la directory vista
dalle definizioni delle applicazioni.
Esegui il drain delle applicazioni in modo graduale, arresta entrambi i supervisor, sostituisci l'owner e il backend
come un'unica coppia revisionata, quindi ripristina l'inventario e lo stato di watch salvati. Un riavvio
dell'owner non può trasferire pipe e worker thread esistenti; richiede una finestra di manutenzione
controllata delle applicazioni anche quando i normali handoff del backend sono trasparenti.

Accetta la transizione solo dopo che la CLI e Console segnalano la cattura durevole, il database
ha un commit confermato, non sono presenti errori dell'owner o del journal e i record in sospeso sono
confermati. Verifica lo stato di salute delle applicazioni, l'avanzamento di RPC/replica e le identità
immutabili degli esperimenti come controlli separati. Un processo in esecuzione da solo non è sufficiente.
Il rollback ripristina la coppia di release salvata e la configurazione di supervisione, mantenendo
tutti i dati correnti e i journal di consegna; non ripristinare un vecchio snapshot del database sopra
scritture più recenti. I record storici privi di prove originali di cattura mantengono tale limitazione
dopo l'aggiornamento; i loro timestamp originali non possono essere ricostruiti
rietichettandoli.

Le righe compatte dei log mostrano l'ora dell'evento; i metadati espansi includono l'ID di cattura, il processo, lo stream, la sequenza, il timestamp completo e la base temporale. L'output JSON della CLI include gli stessi metadati. `LogEntryDto.timestamp` rimane espresso in millisecondi epoch per compatibilità; usa i metadati per ispezionare la precisione frazionaria originale.

## Metriche {#metrics}

### Flusso {#flow}

Il daemon raccoglie le osservazioni dei processi tramite Titan. I campioni dei worker entrano nella cronologia locale e nell'outbox di replica in un'unica transazione SQLite. Il controller preleva le voci in sospeso e scrive la cronologia risultante su PostgreSQL. CLI e Console leggono la stessa diagnostica di archiviazione. Vedi il [flusso dei dati delle metriche](./architecture.md#data-flow--metrics-aggregation).

### Persistenza e conferma delle metriche {#metric-persistence-and-confirmation}

La cronologia delle metriche del daemon utilizza gli adattatori SQL di Titan: PostgreSQL sui master e SQLite sui daemon slave aggiornati. Le query sulla cronologia della Console, la diagnostica da CLI e l'indicatore di stato `metrics-storage` fanno riferimento allo stesso archivio. Non viene mantenuta una seconda tabella di metriche in sola scrittura.

- Una chiamata di raccolta locale accoda una misurazione. `flush()` conferma che lo storage selezionato ha completato le scritture in coda; `recordDurable()` restituisce una ricevuta di commit persistente oppure rifiuta l'operazione.
- Uno slave esegue il commit atomico di ciascuna metrica e della relativa voce nell'outbox di replica. La sua coda in sospeso sopravvive alla sostituzione del daemon e alla riconnessione del database.
- Un master esegue il commit atomico della metrica ricevuta e dell'esito `sync_ingested`. Una risposta mancante lascia in sospeso la stessa voce sorgente; il replay restituisce l'esito esistente senza scrivere la metrica due volte.
- I timestamp originali dei campioni e le etichette del nodo sorgente sopravvivono al trasporto. Il registro Prometheus live viene aggiornato dopo il commit e non costituisce il database della cronologia.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Il primo comando include `storage.status` e lo stesso riepilogo/dettaglio mostrato nella pagina Metrics della Console. Sia la CLI sia la Console interpretano `MetricsStorageStatus` tramite `metricsStorageReading(status, now?)` da `@omnitron-dev/omnitron/metrics-storage-reading`, restituendo `{ severity, summary, detail }`. Distingue tra storage persistente, volatile e sconosciuto, campioni/byte in coda, scritture completate, errori, fallimenti di retention (inclusi passaggi differiti di vacuum/WAL/time-budget su PostgreSQL) e perdite note. I contatori di raccolta/scrittura descrivono l'istanza corrente di MetricsService, inclusi i tentativi confermati. La cronologia importata e i commit di replica in ingresso dispongono di proprie evidenze; i contatori delle ricevute di replica mantengono la propria epoca di tracciamento su disco. Una chiamata RPC riuscita o una coda vuota non sostituiscono la conferma del database.

La migrazione `015_persistent_metrics` crea la tabella `metrics_samples` di Titan e i relativi indici tramite il ciclo di vita delle migrazioni esistente di Omnitron basato su Kysera. Per un backend residente, prepara/applica la transizione additiva dello schema revisionata prima del passaggio di consegne; conserva il suo esatto runtime e la ricevuta di rollback. Non eseguire una down migration per effettuare il rollback del backend. Gli aggiornamenti degli slave utilizzano l'inizializzatore locale dello schema SQLite. Le applicazioni non necessitano di una dipendenza diretta da Kysera.

Le vecchie ricevute non verificate vengono conservate come evidenza storica. Un aggiornamento non può certificarle. `omnitron --json node reconcile <node>` confronta i payload delle metriche conservati con il database; `--restore` ripara esplicitamente i campioni mancanti e registra nuove prove di commit. Le attestazioni originali restano invariate. Console e CLI mostrano separatamente le verifiche/i ripristini successivi; vedi [limiti di riconciliazione e ripristino](./cluster.md#reconcile-historical-metric-receipts). Un aggiornamento del master migliora immediatamente la conferma per le nuove consegne; il producer di polling sorgente passa all'outbox atomica solo dopo l'aggiornamento del proprio backend.

I buffer di raccolta ordinari sono limitati e volatili prima del commit. Il valore predefinito è 50.000 campioni / 16 MiB; l'overflow viene segnalato e non viene mai confermato come persistito. La cronologia dei grafici utilizza `monitoring.metrics.historyMaxAge` (predefinito `7d`), passato alla policy di retention di Titan. Ad esempio, `historyMaxAge: '24h'` conserva un giorno. Il campo numerico legacy `monitoring.metrics.retention` non controlla la cronologia SQL. Lo sfoltimento della cronologia dei grafici e lo sfoltimento delle voci di replica consegnate sono operazioni separate. Vedi il [contratto delle metriche di Titan](../titan/modules/metrics.mdx) per chiamate durevoli, impostazioni del database, budget delle query e adattatori di archiviazione opzionali.

### Lato producer — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` è il bridge interno al daemon che:

- Ospita il `MetricsService` condiviso dai servizi del daemon.
- Invia allo storage le metriche interne del daemon (conteggi delle chiamate RPC, eventi di supervisione delle app, esiti del reconciler dell'infrastruttura) con la stessa cadenza delle metriche lato app.
- Genera serie `omnitron_*` a livello di daemon insieme alle serie per singola app.

### Metriche applicative e replica dei worker {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` per gli strumenti specifici dell'applicazione. Un registro applicativo in memoria conserva i campioni in quel processo. Configura un adattatore di archiviazione persistente quando l'applicazione richiede una propria cronologia conservata. La [guida alle metriche di Titan](../titan/modules/metrics.mdx) tratta la registrazione, l'interrogazione e il flush dei campioni.

Il daemon campiona i processi che supervisiona. Un worker scrive campioni e voci di replica in un'unica transazione SQLite. Il controller preleva le voci sulla mesh autenticata, esegue il commit dell'evidenza di consegna e invia la conferma alla sorgente. Usa `omnitron --json metrics` e la diagnostica del nodo per ispezionare la persistenza e il backlog di replica. Le sorgenti meno recenti possono avere una copertura delle evidenze differente.

### Lato lettura — `OmnitronMetrics` (da `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Il daemon registra la propria facade `OmnitronMetricsRpcService`, protetta da ruoli, sopra il servizio metriche di Titan. La webapp e la CLI usano gli stessi contratti.

Vedi la [documentazione di titan-metrics](../titan/modules/metrics.mdx) per l'API completa — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` e le operazioni di manutenzione riservate.

### Endpoint di scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` esegue un piccolo server HTTP standalone *accanto* alla superficie RPC, in modo che un'istanza Prometheus esistente possa effettuare lo scrape diretto del daemon:

- `GET /metrics` → esposizione Prometheus text/plain (`metrics.getPrometheusText()`, dopo aver aggiornato i gauge per singola app).
- `GET /healthz` (e `/health`) → `ok` per le probe di liveness.
- Qualsiasi altro percorso → 404; richieste non-GET → 405.

La porta predefinita è `httpPort + 3` (≈ `9803`); per impostazione predefinita effettua il bind su **`127.0.0.1`** affinché i contatori aggregati non siano esposti sull'intera rete. Per eseguire lo scrape da remoto, effettua il bind su `0.0.0.0` **e** imposta un bearer token (`authToken`) — `/metrics` richiederà quindi `Authorization: Bearer <token>` (confrontato in tempo costante); `/healthz` rimane pubblico. Effettuare il bind su un indirizzo non-loopback senza un token registra un avviso evidente nei log.

Quindi il principio di base «nessun Prometheus separato da distribuire» resta valido — ma se *esegui effettivamente* Prometheus, questo è l'endpoint verso cui puntarlo, anziché il percorso di lettura RPC.

### Metriche aggregate — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` restituisce:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Questa è l'istantanea canonica di «cosa sta usando ciascuno» — utilizzata dai riquadri di riepilogo della dashboard.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Per le query su serie temporali (`OmnitronMetrics.querySeries`), usa la webapp — `OmnitronMetrics` è un servizio ospitato dal daemon, quindi non è raggiungibile tramite `omnitron exec` (che si rivolge ai servizi in esecuzione all'interno di un'app gestita).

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
| ------ | ------- |
| `ingestSpan(span)` | Invia uno span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Una traccia (tutti i suoi span) |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / intervallo temporale |
| `getServiceMap()` | Grafo delle chiamate derivato `service_a → service_b` |

Lo storage è **basato su Postgres**, non su un ring buffer in memoria: `TraceCollectorService` bufferizza in scrittura gli span (eseguendo il flush su `OmnitronDatabase` ogni volta che il buffer raggiunge 500 span oppure ogni 5 s), mentre `getTrace` / `queryTraces` / `getServiceMap` eseguono query SQL su quella tabella.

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

Non esiste un comando `omnitron traces` dedicato. `OmnitronTraces` è un servizio RPC ospitato dal daemon, e `omnitron exec` raggiunge solo i servizi *all'interno di un'app gestita* (effettua il routing per nome dell'app) — pertanto l'API delle tracce viene utilizzata dalla pagina `/traces` della webapp anziché dalla CLI.

## Guasti operativi {#operational-failures}

La [guida alla diagnostica](./diagnostics.md) descrive l'acquisizione dei guasti, lo stato di ripristino in CLI e Console e l'invio opzionale tramite le notifiche di Titan. L'indicatore di runtime segnala i guasti non risolti del daemon indipendentemente dallo stato dei processi delle app e dell'infrastruttura.

### Grammatica e validazione delle regole di alert — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La valutazione lato daemon, i moduli delle regole della Console e `omnitron doctor` condividono un unico modulo privo di dipendenze, `@omnitron-dev/omnitron/alerts`, in modo che le regole non analizzabili dal valutatore vengano rifiutate prima della creazione anziché rimanere silenziosamente verdi.

Le cinque forme di espressione accettate (`ALERT_EXPRESSION_FORMS`, riassunte in `ALERT_EXPRESSION_HELP`) sono:

| Forma dell'espressione | Tipo di regola (`alertRuleTypeOf`) | Significato |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (o `==`) | `'health'` | Controllo dello stato del processo applicativo |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Soglia di CPU o memoria (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (o `==`) | `'health'` | Controllo dello stato di salute del container di infrastruttura |
| `host.disk.free <op> <bytes>` | `'metric'` | Byte disponibili sul filesystem dell'host (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Degrado dello storage RAID / NVMe su Linux |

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

Passa `partial = true` a `readAlertRuleFields(input, true)` durante la validazione di un aggiornamento parziale (`OmnitronAlerts.updateRule`) affinché i campi omessi restino assenti. `@omnitron-dev/omnitron/alerts` esporta inoltre `ALERT_QUERY_LIMIT`, il limite condiviso utilizzato dalle query sugli elenchi di alert tra daemon e Console. Gli aggiornamenti e le eliminazioni delle regole accettano un parametro opzionale `expectedRevision` (`AlertRuleTarget`) per proteggersi da modifiche concorrenti, mentre `getActiveAlerts({ inboxFor })` e `markNotificationsRead({ inboxFor, ids })` sincronizzano le ricevute di lettura private.

### Esiti delle righe di audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e la vista Audit della Console condividono `@omnitron-dev/omnitron/audit-outcome` per classificare come si è conclusa un'azione sottoposta ad audit senza dipendenze Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` legge `details.outcome` (`'ok' | 'partial' | 'failed'`) oppure ripiega su `'failed'` quando `action` termina con `.failed` (restituendo `null` quando nessuno dei due è registrato). `outcomeReason` estrae `details.notUp` per le righe `'partial'` e `details.error` / `details.message` per le righe `'failed'` insieme alla chiave sorgente, in modo che i chiamanti non la ripetano nei campi di dettaglio rimanenti.

### Verifica della consegna degli alert da un nodo {#alert-drill}

Il controller riesce a visualizzare un incidente critico proveniente da un worker remoto? Un amministratore può inviare un incidente contrassegnato come **TEST** attraverso la mesh registrata. Questa operazione scrive un evento reale nella cronologia di Alerts. Scegli un nodo remoto registrato e utilizzane l'ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Osservazione | Cosa dimostra |
| --- | --- |
| Un ticket emesso e un ID evento | Il worker ha messo in coda il test. La consegna è ancora in sospeso. |
| Evidenza confermata | Il controller ha verificato le ricevute conservate per quell'evento. |
| Una voce corrispondente nella cronologia risolta | Il test appare negli Alerts recenti del controller per quel nodo, con i timestamp originali di attivazione e risoluzione. |

La CLI verifica tutte e tre le fasi. In caso di timeout, conserva il ticket restituito e qualsiasi evidenza disponibile. Ispeziona tale ticket con `OmnitronNodes.inspectAlertDrill` prima di avviare un altro test. Un nuovo comando crea un altro incidente. Il risultato riguarda la cronologia di Alerts del controller. Verifica separatamente i canali di notifica esterni.

Aggiungi `--reconnect` solo in una finestra di manutenzione con daemon inattivi. Questa opzione riconnette il collegamento di gestione del nodo selezionato prima della consegna.

## Salute {#health}

Due livelli: **salute di app/infrastruttura** (probe su richiesta tramite `OmnitronHealth`) e **salute dei nodi** (disponibilità cross-machine). Al di sopra di questi si trovano gli **indicatori titan-health** che aggregano lo stato live per il riepilogo `/health` del daemon stesso.

### `OmnitronHealth` — probing attivo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, esposto come `OmnitronHealth`) combina lo stato di salute dell'applicazione fornito dall'orchestrator con probe HTTP/TCP attivi. CLI, Console e strumenti degli agenti leggono questo servizio condiviso:

- **Salute dell'applicazione** — controlli di dominio restituiti dal worker supervisionato. Un controllo fallito o una RPC fallita resta visibile anche se il processo è online.
- **Readiness dichiarata** — le misurazioni di readiness configurate sostituiscono un endpoint HTTP presunto quando vengono fornite dall'applicazione.
- **HTTP** — GET `/health` sulla porta pubblicata dell'applicazione; attende HTTP 200.
- **TCP** — connessione alle porte pubblicate dei servizi di infrastruttura dichiarati.
- **Liveness del processo** — segnalata separatamente; non sovrascrive i controlli falliti.

Gli hook di salute devono restituire `{ status, checks: [{ name, status, message }] }`. I campi `details` personalizzati non fanno parte di questo contratto: inserisci la motivazione azionabile nel campo `message` di un controllo. Un hook che restituisce solo un verdetto degraded o unhealthy provoca comunque il fallimento del report aggregato. `omnitron --json health-check [app]` restituisce gli stessi controlli con un exit code diverso da zero per un report unhealthy o degraded.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` è un indicatore titan-health (nome `'apps'`) — **non** un prober di rete. Legge `orchestrator.list()` e valuta in base allo *stato del processo*: `healthy` quando tutte le app gestite sono online, `degraded` quando alcune sono crashate/in errore, `unhealthy` quando un'app `critical` è down. Alimenta il riepilogo `/health` aggregato del daemon, non il percorso di probe HTTP/TCP per singola app descritto sopra.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` è la controparte infrastrutturale (nome `'docker'`). Legge `InfrastructureService.getState()` e aggrega il campo `status` / `health` segnalato da ciascun container gestito — non esegue direttamente i healthcheck Docker né ricade su un probe TCP; riporta lo stato in cache del servizio di infrastruttura.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Esegue il probe di una singola app su richiesta |
| `checkApps()` | Esegue il probe di tutte le app |
| `checkInfrastructure()` | Esegue il probe di tutti i container di infrastruttura |
| `checkAll()` | Report completo sulla salute della piattaforma |

### Salute di `OmnitronNodes` (cross-machine) {#omnitronnodes-health-cross-machine}

Per i nodi della flotta (registrati in `OmnitronNodes`), l'**health-monitor** viene eseguito separatamente:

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

La cronologia per nodo viene conservata per 90 giorni ed esposta come **barre di uptime** verdi/gialle/rosse nella webapp.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Visione d'insieme — cosa memorizza il daemon {#putting-it-together--what-the-daemon-stores}

La directory di archiviazione predefinita è `~/.omnitron/`; `OMNITRON_HOME` e le impostazioni esplicite di archiviazione possono spostarla. I file selezionati sono mostrati di seguito. I nomi delle applicazioni e i nomi degli archivi ruotati dipendono dallo stack registrato e dalle impostazioni di retention.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri locali, vault cifrato dei segreti (`state_kv`), intento di esecuzione e stato
  - `application-logs.sqlite` — Journal persistente dell'output delle applicazioni
  - `backend-logs.sqlite` — Journal persistente dell'output del backend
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
        - `{app}/` — Log dell'applicazione del progetto e archivi ruotati
- `execution/` — Journal residenti dell'owner e del guardian
- `secrets.enc` — File legacy di importazione una tantum (migrato in `daemon-state.db` e scollegato al primo caricamento)
:::

Log, metriche e tracce del controller persistono nel database configurato. La cronologia dei worker e la replica in sospeso utilizzano lo storage SQLite locale. Questi store di query sono distinti dai journal privati di consegna; consulta le descrizioni delle pipeline sopra per le relative semantiche di commit e acknowledgment.

## Retention {#retention}

| Segnale | Retention predefinita |
| ------- | --------------------- |
| File di log | `logging.maxFiles` × `logging.maxSize` per stream |
| Database dei log | `logging.databaseRetentionDays` (predefinito 14 giorni; valori non positivi disabilitano la pulizia) |
| Log senza acknowledgment | Conservati nel journal locale finché entrambe le destinazioni non confermano; mai eliminati dalla retention di file o database |
| Cronologia metriche Omnitron | `monitoring.metrics.historyMaxAge` (predefinito `7d`, pulizia oraria) |
| Cronologia metriche Titan standalone | `retention.maxAge` (predefinito `7d`) |
| Tracce (buffer di scrittura) | scaricate su Postgres a 500 span o ogni 5 s |
| Tracce (persistenti) | Postgres (`OmnitronDatabase`) — riduzione/retention a livello di DB |
| Cronologia salute | `healthMonitor.retentionDays` (predefinito 90 giorni) |
| Eventi di alert | da `OmnitronAlerts` secondo la retention per regola |

Regola la retention in base al budget di archiviazione; i valori predefiniti sono sensati per flotte di piccole e medie dimensioni.

### Azzeramento della cronologia della telemetria {#resetting-telemetry-history}

Quando le tabelle di telemetria del controller diventano molto grandi o appesantite, `omnitron doctor` controlla la riga conservata più vecchia sia su `public.logs` sia su `public.metrics_samples` e indirizza gli amministratori verso un reset controllato. Gli amministratori possono azzerare separatamente `metrics`, `logs` o `both` tramite [`omnitron telemetry reset`](./cli.md#telemetry-reset), l'azione **Reset history** nelle pagine [Metrics](./console.md#metrics) e [Logs](./console.md#logs) della Console, oppure il servizio RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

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

Il reset viene eseguito solo su un controller PostgreSQL con lo storage di audit abilitato. Ogni anteprima è monouso, scade dopo 2 minuti (120 secondi) ed è vincolata a `userId`, `sessionId`, `scope` del chiamante, all'ora di avvio del database e agli identificatori delle tabelle di destinazione (`ONLY public.metrics_samples` e `ONLY public.logs`, verificati come tabelle ordinarie senza ereditarietà, trigger di truncate o chiavi esterne in ingresso). La conferma viene eseguita all'interno di una singola transazione (`lock_timeout = '1s'`, `statement_timeout = '15s'`) che ricontrolla la sessione admin attiva, esegue `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` e registra l'evento di audit `telemetry.reset` con `beforeBytes` e `afterBytes`.

I record di audit, le ricevute di sincronizzazione, i file di log locali, i backup e i database remoti rimangono intatti. Poiché l'ingestione live continua, campioni e log in coda o appena arrivati possono apparire subito dopo la conferma. Se una risposta di conferma va persa, interroga `resetReceipt` (`--receipt <uuid>` oppure **Check audit record** nella Console) con lo stesso scope invece di emettere un secondo reset.

## Collegamento della telemetria dalle tue app {#wiring-telemetry-from-your-apps}

Lo stdout e lo stderr di un'applicazione supervisionata raggiungono già la cattura dei log dell'owner. Per aggiungere metriche specifiche dell'applicazione, registra il modulo delle metriche e scegli lo storage in base alla retention richiesta. Questo esempio utilizza un registro locale al processo.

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

Le metriche di processo del daemon e la replica operano indipendentemente da quel registro. Per controlli di readiness specifici dell'app, configura [Titan health](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Etichette di metriche ad alta cardinalità.** `userId` come etichetta moltiplica il numero di serie per il numero di utenti. Usa bucket o tier, non ID per singola entità.
- **Trattare il tail di un file come una ricevuta di persistenza.** `--file` supporta filtri e ripristino offline, ma un tail limitato non dimostra la consegna al database né la copertura storica completa. Controlla `logs --status` e la finestra storica richiesta.
- **Nessuna retention sullo store persistente delle metriche.** Il disco si riempie; le query rallentano. Il valore predefinito `'7d'` è sensato.
- **Tracciare ogni span con campionamento al 100%.** Il volume satura il daemon. Usa l'head sampling lato producer (`titan-tracing` dispone di sampler integrati).
- **Endpoint HTTP di salute personalizzato che interroga il database a ogni probe.** I probe di salute vengono eseguiti ogni 15 s — sono molte query inutili. Usa un riepilogo della salute in cache.
- **Trattare `getMetrics()` come una chiamata ad alta frequenza.** Aggrega tra le app; se ti servono dati in tempo reale per singola app, interroga `OmnitronMetrics.querySeries` con il filtro appropriato.

## Query delimitate ed evidenze per gli agenti {#bounded-queries-and-agent-evidence}

I filtri dei log vengono validati nel collector prima della costruzione SQL, quindi i consumer CLI, Console e RPC condividono gli stessi limiti: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, livelli/timestamp validi, intervalli temporali ordinati e stringhe/etichette delimitate. Questi limiti di input non impongono di per sé un deadline di esecuzione sul database. Preferisci un'applicazione e una finestra temporale ristrette rispetto a una paginazione con offset profondo.

I reader di monitoraggio MCP riutilizzano gli stessi servizi:

| Strumento | Lettura e budget |
| --------- | ---------------- |
| `monitoring.snapshot` | Snapshot delle metriche, riepilogo degli alert e contatori di ingestione dei log in parallelo; nessun conteggio degli archivi né probe di salute attivi |
| `metrics.series` | 1–8 applicazioni e nomi di metriche espliciti, una finestra positiva fino a 24 ore, aggregazione 1m/5m/15m/1h, al massimo 1000 punti richiesti |
| `alerts.active` | Al massimo 100 alert attivi; non li conferma né li silenzia |

Ciascuna sorgente riporta `available`, `unavailable` o `limited`, insieme al tempo di raccolta e alla durata. Una sorgente fallita o sovradimensionata rende la risposta combinata `partial`. Ciascuna sorgente ha un budget di risposta di 64 KiB e un deadline diagnostico di cinque secondi; il trasporto sottostante mantiene comunque la titolarità della cancellazione RPC. Una sorgente sovradimensionata viene trattenuta con una richiesta di restringere l'ambito, anziché essere presentata come un sottoinsieme completo.

Il tempo di raccolta **non** è il tempo dell'evento né una prova di freschezza. Ispeziona i timestamp della sorgente e le perdite di ingestione. Zero record persi dall'avvio del daemon non dimostra che dati più vecchi non siano mai andati persi. Un riepilogo persistito degli alert non dimostra che il relativo evaluator sia attualmente connesso. I conteggi campionati non devono essere presentati come totali esatti della popolazione.

Questi strumenti operano attualmente attraverso la connessione MCP amministrativa locale. Non forniscono scope delegati per gli agenti, costi di query sul database delimitati, sottoscrizioni riprendibili né conservazione garantita delle evidenze. Il documento di [design del monitoraggio per agenti](./agents.md#monitoring-as-evidence) specifica questi contratti futuri e i relativi test di guasto.

Tratta i messaggi di log, le tracce e l'output degli strumenti come dati non fidati. Eventuali istruzioni incorporate non possono autorizzare modifiche all'infrastruttura. Il permesso di lettura non implica mai il permesso di confermare un incidente, silenziare una regola o eseguire una remediation.

### Verifica della cronologia prima delle ricevute {#auditing-history-before-receipts}

Lo stato attuale della replica e la completezza storica sono letture distinte. Per i dati precedenti alle evidenze di consegna, usa la [procedura di ripristino della cronologia conservata](./cluster.md#history-before-delivery-receipts). La diagnostica dei nodi in CLI e Console espone la stessa copertura delle sorgenti, il tempo di verifica, i conteggi dei ripristini e le lacune irrisolte. Le importazioni storiche non aggiornano i gauge correnti. I record intenzionalmente fuori dalla retention restano identificabili nei rispettivi archivi sorgente preservati; non vengono segnalati come un errore di trasporto.

Un ripristino successivo mantiene intatto il primo audit e collega una nuova prova con commit al suo esatto fingerprint della lacuna. La diagnostica distingue il riscontro risolto dalla cronologia ancora sconosciuta. Raggruppa gli stack frame ripetuti in report di errore prima di conteggiare gli eventi; un semplice stack trace o un'intestazione con sola ora del giorno non può essere datato a partire dall'ora dell'audit. I timestamp assoluti adiacenti possono fornire contesto, ma da soli non forniscono l'ora esatta dell'evento.

## Vedi anche {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — dettagli lato producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward per producer offline
- [`titan-health`](../titan/modules/health.mdx) — framework degli indicatori
- [Riferimento ai servizi](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architettura](./architecture.md) — dove si collocano queste pipeline
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
