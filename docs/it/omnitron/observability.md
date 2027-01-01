---
sidebar_position: 10
id: "it/omnitron/observability"
slug: "/it/docs/omnitron/observability"
title: "Osservabilità"
description: "Come fluiscono log, metriche, tracce e segnali di salute attraverso Omnitron."
locale: "it"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# Osservabilità {#observability}

Le applicazioni supervisionate possono emettere log, metriche, tracce e segnali di stato attraverso Titan e Omnitron. I segnali disponibili dipendono dai moduli applicativi, dalla strumentazione e dallo storage configurato. Un demone in esecuzione non implica una strumentazione completa. La configurazione di base non richiede un deployment separato di Prometheus, Loki o Tempo.

Questa pagina descrive queste pipeline end-to-end affinché tu sappia quale
impostazione regolare e quale storage ispezionare quando qualcosa va
storto.

Verificato rispetto a `apps/omnitron/src/{observability,monitoring,services}/`.

## Le quattro pipeline {#the-four-pipelines}

| Segnale | Proprietario | Storage | Esposizione |
| ------ | ----- | ------- | -------- |
| **Log** | Cattura di Titan PM + `LogManager` + `LogCollectorService` | Journal di consegna SQLite privati; file per singola app; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriche** | `MetricsBridge`, storage Titan e `OmnitronSync` | PostgreSQL sui controller, cronologia SQLite e outbox sui worker | CLI e Console interrogano `OmnitronMetrics` |
| **Tracce** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con write-buffering | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Salute** | `OmnitronHealth` (probe app/infra) + monitor di salute `OmnitronNodes` (flotta) | finestra mobile nello state-store / cronologia dei nodi | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM installa la cattura dell'output prima che il processo sia pronto, inclusi i worker sostituiti da un pool. Un singolo lettore UTF-8 gestisce ogni pipe dallo spawn fino a EOF. Un'inizializzazione fallita non richiede l'esistenza di un `WorkerHandle` prima che l'output raggiunga lo storage. Stdout e stderr provenienti da istanze di processo diverse vengono assemblati separatamente. Lo stesso record canonico alimenta i file, il database e la replica.

I file di consegna locali sono `data/application-logs.sqlite` e `data/backend-logs.sqlite` all'interno della directory di storage Omnitron configurata. Utilizzano SQLite WAL con `synchronous=FULL` e permessi privati. I messaggi in sospeso e i record finalizzati sopravvivono alla sostituzione del processo. Non viene applicata alcuna rimozione oldest-first ai log non confermati. Il ripristino verifica il boot dell'host del writer e l'identità di avvio del processo, non solo il suo PID. Esamina periodicamente i record incompleti, in modo che un backend precedente che muore dopo l'handoff non li lasci bloccati fino a un altro riavvio. Se la durata di vita del writer originale non può essere verificata, quei byte rimangono in sospeso con una diagnostica esplicita; non vengono finalizzati finché un writer potrebbe ancora starli assemblando. Su macOS, tutti i lettori di processo utilizzano l'UUID della sessione di boot e un timestamp di creazione catturato esplicitamente in UTC. I timestamp legacy non conservavano il fuso orario: una rappresentazione modificata o un'identità mista legacy/UTC non dimostra che il writer sia terminato. I suoi byte incompleti rimangono in sospeso fino a quando non si osserva la terminazione nativa o un cambio verificato del boot dell'host. Se la cattura non riesce a scrivere sul proprio journal, la pipe viene messa in pausa e lo stesso frame viene ritentato. Monitora la disponibilità dello storage: la contropressione può eventualmente bloccare un'applicazione che continua a scrivere su una pipe piena.

Una risposta del database viene confermata solo dopo il commit della transazione che la racchiude. La conferma su PostgreSQL richiede `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e una tabella `logs` con logging attivo. SQLite persistente richiede WAL con `FULL`/`EXTRA`, oppure un rollback journal su disco con `EXTRA`. Le righe locali di uno slave e l'outbox di replica condividono un'unica transazione. I tentativi successivi mantengono gli ID originali; il contenuto in conflitto sotto un ID esistente viene conservato e segnalato, mai sovrascritto.

I fallimenti del database e dell'outbox utilizzano il formattatore diagnostico limitato di Titan, includendo i fallimenti di connessione sottostanti di un `AggregateError` con messaggio vuoto. Le forme comuni di credenziali vengono oscurate. Una conferma fallita rifiuta lo svuotamento corrente e mantiene gli stessi record per un tentativo successivo; non entra immediatamente in ciclo durante la conferma dell'owner o lo shutdown. Lo stato di ingestione della CLI e la Console utilizzano la stessa lettura e mostrano separatamente i fallimenti di ingestione, del journal locale e del journal dell'owner. Un errore vuoto segnalato da un backend più vecchio costituisce comunque un fallimento, con un avviso esplicito che i suoi dettagli non sono disponibili.

La proiezione su file ha una propria conferma. Prima di aggiungere dati in coda, il journal registra l'identità del file e l'offset originale. Dopo un crash, i byte completi corrispondenti vengono accettati una sola volta; un append parziale comprovato viene riprodotto a partire da quell'offset. Byte non correlati o sostituiti generano una diagnostica e rimangono intatti. Rotazione e compressione sono serializzate rispetto agli append. La conservazione dei file può rimuovere archivi storici confermati in base a `maxSize`/`maxFiles`; non rimuove i record di consegna in sospeso.

### Gestione temporale e messaggi multiriga {#time-and-multiline-messages}

- Un messaggio strutturato mantiene il timestamp fornito. PostgreSQL memorizza i microsecondi; il timestamp originale sopravvive anche nei metadati di cattura. L'ordinamento non genera mai frazioni di secondo artificiali. La sequenza di cattura e gli ID stabili sono separati dal tempo dell'evento.
- I messaggi non strutturati riportano il timestamp della prima lettura dalla pipe da parte del processo padre. Questo rappresenta il tempo di cattura, non la prova di quando il processo figlio abbia generato il testo. Il dettaglio del record identifica il tempo come `reported`, `captured`, `inferred` o legacy `observed`.
- Le righe JSON definiscono confini espliciti. Le continuazioni indentate e lo stderr non strutturato contiguo vengono assemblati per processo/stream fino al successivo confine strutturato o a 100 ms di inattività. L'output arbitrario in testo semplice non dispone di un protocollo universale di delimitazione dei messaggi; usa JSON strutturato delimitato da newline per confini esatti definiti dall'applicazione.
- Un record multiriga in sospeso viene registrato nel journal prima di essere considerato accettato. Un owner interrotto lascia quei byte recuperabili. Le righe fisiche superiori a 256 KiB utilizzano frammenti collegati; i record multiriga di dimensioni eccessive mantengono un riferimento di continuazione. I confini dei frammenti sono metadati espliciti, non testo scartato.
- Le intestazioni formattate con la sola ora del giorno richiedono un'inferenza della data. L'output storico privo di data rimane incerto; questa implementazione non inventa retroattivamente timestamp per i vecchi file.

### File ed errori di avvio {#files-and-startup-failures}

Le app standalone scrivono `logs/{app}/app.log`; le app di progetto scrivono `projects/{project}/{stack}/logs/{app}/app.log`. I record di errore e fatali vanno anche in `error.log`. I file JSON includono i metadati di cattura `_omnitron`. Il demone scrive `logs/omnitron.log`. I valori predefiniti restano `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; gli override per singola app usano `observability.logging`.

Le protezioni native di ingresso coprono gli import e l'inizializzazione prima che Titan sia disponibile. Segnalano in modo sincrono su stderr un singolo errore strutturato con ora UTC, ID, componente e stack, e conservano un file sorgente privato sotto `$OMNITRON_HOME/data/startup-failures`. Il successivo backend funzionante importa tali file attraverso il proprio journal durevole con un checkpoint di importazione atomico. Avvii ripetuti non duplicano la riga. Conserva questi file sorgente come prova; un guasto allo storage può comunque lasciare stderr come ultima destinazione disponibile.

Il tail in memoria è una vista di comodità limitata. La cronologia del database, la consegna durevole in sospeso e i file ruotati hanno criteri di conservazione e disponibilità distinti; una finestra live piena non è prova che non esistano altri record.

La proiezione su file durante `LogManager.dispose()` ha un budget predefinito di cinque secondi,
configurabile tramite `LogManagerConfig.shutdownProjectionTimeoutMs`. Un record in volo
viene completato prima della chiusura del journal; il record successivo viene rinviato allo
scadere del budget. Questo limita lo svuotamento del backlog, non una chiamata I/O del
sistema operativo bloccata. I record rinviati e le intenzioni di append rimangono in SQLite e
vengono riprodotti dopo l'avvio successivo con gli stessi ID e offset. I chiamanti concorrenti della
dismissione attendono lo stesso completamento. Ciò impedisce a un grande backlog di file derivati di
trattenere indefinitamente la conferma di chiusura dell'owner; non scarta né conferma record
non scritti. Un `flush()` esplicito al di fuori della dismissione attende comunque la proiezione su file.

### Journal dell'owner e del supervisor {#owner-and-supervisor-journals}

L'execution owner residente gestisce i worker pool anche quando il backend viene sostituito. Il suo stdout strutturato include i motivi di sostituzione dei worker (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) e le uscite dei processi. Conservare solo lo stderr fa perdere questi eventi, inclusi gli errori emessi dal logger JSON.

I job launchd generati conservano sia stdout sia stderr. In modalità residente l'owner scrive in `$OMNITRON_HOME/execution/owner-service.log` e il backend guardian in `$OMNITRON_HOME/execution/supervisor.log` (sotto la directory di esecuzione configurata quando viene sovrascritta). Il rendering programmatico delle unit può impostare un `stdoutLog` separato; altrimenti entrambi gli stream condividono `stderrLog`. I percorsi scartati, relativi o contenenti caratteri di controllo vengono rifiutati. Le unit systemd generate instradano esplicitamente entrambi gli stream verso il journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Questi journal nativi del supervisor sono separati dall'archivio dei log applicativi e dalla relativa policy di retention. Applica a essi la retention del journal dell'host o la rotazione dei file. La modifica di una unit installata non ricollega i descrittori di file di un processo già in esecuzione. Esamina le vecchie e le nuove definizioni, preserva la configurazione privata e di runtime originale e pianifica un riavvio controllato dell'owner; questo riavvia le applicazioni dell'owner. Un passaggio di consegne del solo backend lascia invariato il logging dell'owner. I record già scartati da una unit precedente non possono essere ricostruiti.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e restituisce le voci (nota: il filtro full-text è `search`, non `grep`; impagina con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Restituisce le ultime `tail` voci (predefinito 100) in ordine cronologico — esegui polling per un tailing quasi in tempo reale |
| `getLogStats()` | Conteggi archiviati esatti e intervallo dell'archivio; è una query analitica, non un controllo di integrità tramite polling |
| `getIngestionStats()` | Capacità di cattura, record/byte durevoli in sospeso, errori dell'owner, ultimo commit DB confermato e ultimo errore di scrittura; economico per il polling |

`streamLogs` è una chiamata di "voci recenti" adatta al polling piuttosto che una sottoscrizione push. `since` include il proprio limite temporale; esegui la deduplicazione tramite l'ID riga. La risposta è limitata da `tail`, quindi usa `queryLogs` per ispezionare finestre storiche complete o picchi più grandi del tail live.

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

La vista **Logs** della Console e `omnitron logs --status` utilizzano la stessa lettura di `OmnitronLogs.getIngestionStats()`. I file locali stdout/stderr di avvio possono essere letti anche tramite `OmnitronLogs.readLocalLaunchLogs(...)`. Lo stato descrive il backend connesso; selezionare un nodo remoto nella tabella dei log non trasforma un contatore di ingestione locale in una prova remota. Ispeziona la diagnostica di replica del nodo per il percorso di consegna remoto.

`lastCommitAt` indica un commit riuscito nel database, non il timestamp dell'evento più recente. `journal.pending` include i record in attesa di consegna, mentre `journal.assembling` identifica i messaggi ancora in fase di ricomposizione. `ownerPending` è il backlog osservato dell'owner. `lastError`, `ownerError` e gli errori del journal spiegano l'eventuale guasto; uno zero in un backend non disponibile o più vecchio non viene mai sostituito a una prova effettiva. I contatori descrivono il ciclo di vita di questo collector, non la garanzia che nessun dato storico sia mai andato perso.

`capture: legacy-owner` indica esplicitamente che l'owner in esecuzione è privo del protocollo durevole. Un aggiornamento del solo backend non può riparare il vecchio troncamento, il backlog volatile degli eventi o i timestamp mancanti sulle pipe. L'aggiornamento dell'owner richiede un riavvio approvato delle applicazioni. Non utilizzare un backend legacy con un nuovo owner come rollback silenzioso: ripristina una coppia owner/backend corrispondente, preservando tutti i journal.

Prima di sostituire un owner legacy, salva l'esatta coppia di release owner/backend, la configurazione di supervisione, l'inventario delle applicazioni, la configurazione di riavvio e i backup online di SQLite. Prepara la versione candidata e quella di rollback con la stessa chiusura delle dipendenze. Prima di arrestare le applicazioni, leggi le loro dichiarazioni di bootstrap in processi isolati utilizzando la versione candidata, l'eseguibile Node effettivo dell'host, gli argomenti di preload e la directory di lavoro del demone. Un controllo sul solo import del pacchetto non esercita il caricamento dei processi figli. I preload del framework devono risolversi dal runtime installato anche quando il demone cambia directory di lavoro; preserva la directory vista dalle definizioni delle applicazioni. Drena le applicazioni in modo controllato, arresta entrambi i supervisor, sostituisci owner e backend come un'unica coppia verificata, quindi ripristina l'inventario salvato e lo stato di watch. Il riavvio di un owner non può trasferire le pipe e i worker thread esistenti; richiede una finestra di manutenzione controllata delle applicazioni anche quando i normali passaggi di consegne del backend avvengono senza interruzioni.

Accetta la transizione solo dopo che CLI e Console segnalano la cattura durevole, il database ha un commit confermato, non sono presenti errori di owner/journal e i record in sospeso risultano confermati. Verifica lo stato di salute delle applicazioni, l'avanzamento di RPC/replica e le identità immutabili degli esperimenti come controlli separati. Un processo in esecuzione da solo non è sufficiente. Il rollback ripristina la coppia di release salvata e la configurazione di supervisione, mantenendo tutti i dati attuali e i journal di consegna; non ripristinare uno snapshot vecchio del database sopra scritture più recenti. I record storici privi di prove originali di cattura mantengono tale limitazione dopo l'aggiornamento; i loro timestamp originali non possono essere ricostruiti rietichettandoli.

Le righe compatte dei log mostrano l'ora dell'evento; i metadati espansi includono l'ID di cattura, il processo, lo stream, la sequenza, il timestamp completo e la base temporale. L'output JSON della CLI include gli stessi metadati. `LogEntryDto.timestamp` rimane espresso in millisecondi epoch per compatibilità; usa i metadati per ispezionare la precisione frazionaria originale.

## Metriche {#metrics}

### Flusso {#flow}

Il daemon raccoglie le osservazioni sui processi tramite Titan. I campioni dei worker entrano nella cronologia locale e nell'outbox di replica in un'unica transazione SQLite. Il controller recupera le voci in sospeso e scrive la cronologia risultante in PostgreSQL. CLI e Console leggono la stessa diagnostica di archiviazione. Consulta il [flusso dei dati delle metriche](./architecture.md#data-flow--metrics-aggregation).

### Persistenza e conferma delle metriche {#metric-persistence-and-confirmation}

La cronologia delle metriche del daemon utilizza gli adattatori SQL di Titan: PostgreSQL sui master e SQLite sui daemon slave aggiornati. Le query sulla cronologia della Console, la diagnostica CLI e l'indicatore di stato `metrics-storage` fanno riferimento allo stesso archivio. Non viene mantenuta una seconda tabella delle metriche in sola scrittura.

- Una chiamata di raccolta locale accoda una misurazione. `flush()` conferma che
  l'archiviazione selezionata ha completato le scritture accodate; `recordDurable()`
  restituisce una ricevuta di commit persistente oppure rifiuta.
- Uno slave esegue il commit di ogni metrica e della relativa voce nell'outbox di replica
  in modo atomico. La sua coda in sospeso sopravvive alla sostituzione del daemon e alla
  riconnessione del database.
- Un master esegue il commit della metrica ricevuta e dell'esito `sync_ingested` in modo
  atomico. Una risposta mancante lascia in sospeso la stessa voce sorgente; la
  riesecuzione restituisce l'esito esistente senza scrivere due volte la metrica.
- I timestamp originali dei campioni e le etichette del nodo sorgente sopravvivono al
  trasporto. Ogni ciclo di polling esegue un solo campionatore di processo (impedendo
  campionatori concorrenti duplicati) e il registro Prometheus live espone esattamente i
  campioni confermati tramite commit dalla replica anziché valori di staging non
  confermati; non è il database della cronologia. Quando la retention di PostgreSQL viene
  posticipata da scritture lente, la pulizia scaduta sonda gli intervalli di quiete del
  writer locale e del backlog tra un commit di replica e l'altro prima di riprovare.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Il primo comando include `storage.status` e lo stesso riepilogo/dettaglio mostrato nella
pagina Metrics della Console. Sia la CLI sia la Console interpretano
`MetricsStorageStatus` tramite `metricsStorageReading(status, now?)` da
`@omnitron-dev/omnitron/metrics-storage-reading`, restituendo `{ severity, summary, detail }`.
Questo distingue tra archiviazione persistente, volatile e sconosciuta, campioni/byte in
coda, scritture completate, errori, errori di retention (inclusi i passaggi posticipati di
vacuum/WAL/budget temporale di PostgreSQL) e perdite note. I contatori di
raccolta/scrittura descrivono l'istanza corrente di MetricsService, inclusi i tentativi
confermati. La cronologia importata e i commit di replica in ingresso dispongono di una
propria evidenza; i contatori delle ricevute di replica conservano su disco la propria
epoca di tracciamento. Una chiamata RPC riuscita o una coda vuota non sostituiscono la
conferma del database.

La migrazione `015_persistent_metrics` crea la tabella `metrics_samples` di Titan e i
relativi indici tramite il ciclo di vita delle migrazioni esistente di Omnitron basato su
Kysera. Per un backend residente, prepara/applica la transizione additiva dello schema
revisionata prima del passaggio di consegne; conserva l'esatto runtime di rollback e la
relativa ricevuta. Non eseguire una down migration per effettuare il rollback del backend.
Gli aggiornamenti degli slave utilizzano l'inizializzatore dello schema SQLite locale. Le
applicazioni non necessitano di una dipendenza diretta da Kysera.

Le vecchie ricevute non verificate vengono conservate come evidenza storica. Un
aggiornamento non può certificarle. `omnitron --json node reconcile <node>` confronta i
payload delle metriche conservati con il database; `--restore` ripara esplicitamente i
campioni mancanti e registra nuove prove di commit. Le attestazioni originali restano
invariate. Console e CLI mostrano separatamente le verifiche/i ripristini successivi;
consulta [limiti di riconciliazione e ripristino](./cluster.md#reconcile-historical-metric-receipts).
Un aggiornamento del master migliora immediatamente la conferma per le nuove consegne; il
producer di polling sorgente passa all'outbox atomico solo dopo l'aggiornamento del
proprio backend.

I normali buffer di raccolta sono limitati e volatili prima del commit. Il valore
predefinito è 50.000 campioni / 16 MiB; l'overflow viene segnalato, mai confermato come
reso persistente. La cronologia dei grafici utilizza `monitoring.metrics.historyMaxAge`
(predefinito `7d`), passato alla policy di retention di Titan. Ad esempio,
`historyMaxAge: '24h'` conserva un giorno. Il campo numerico legacy
`monitoring.metrics.retention` non controlla la cronologia SQL. Lo sfoltimento della
cronologia dei grafici e lo sfoltimento delle voci di replica consegnate sono operazioni
separate. Consulta il [contratto delle metriche di Titan](../titan/modules/metrics.mdx)
per chiamate durevoli, impostazioni del database, budget delle query e adattatori di
archiviazione opzionali.

### Lato producer — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` è il bridge interno al daemon che:

- Ospita il `MetricsService` condiviso dai servizi del daemon.
- Invia all'archiviazione le metriche interne del daemon (conteggi delle chiamate RPC,
  eventi di supervisione delle app, esiti del reconciler infrastrutturale) con la stessa
  cadenza delle metriche lato app.
- Genera serie a livello di daemon `omnitron_*` accanto alle serie per singola app.

### Metriche applicative e replica dei worker {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` per gli strumenti specifici dell'applicazione. Un registro applicativo in memoria conserva i campioni in quel processo. Configura un adattatore di archiviazione persistente quando l'applicazione necessita di una propria cronologia conservata. La [guida alle metriche di Titan](../titan/modules/metrics.mdx) illustra registrazione, interrogazione e flush dei campioni.

Il daemon campiona i processi che supervisiona. Un worker scrive campioni e voci di replica in un'unica transazione SQLite. Il controller recupera le voci attraverso la mesh autenticata, esegue il commit dell'evidenza di consegna e invia conferma alla sorgente. Usa `omnitron --json metrics` e la diagnostica dei nodi per ispezionare la persistenza e il backlog di replica. Le sorgenti più datate potrebbero avere una copertura delle evidenze diversa.

### Lato lettura — `OmnitronMetrics` (da `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Il daemon registra la propria facade `OmnitronMetricsRpcService` protetta da ruoli sopra
il servizio metriche di Titan. La webapp e la CLI utilizzano gli stessi contratti.

Consulta la [documentazione di titan-metrics](../titan/modules/metrics.mdx) per l'API
completa — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` e le
operazioni di manutenzione riservate.

### Endpoint di scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` esegue un piccolo server HTTP
standalone *accanto* alla superficie RPC, in modo che un'istanza Prometheus esistente
possa effettuare lo scrape diretto del daemon:

- `GET /metrics` → esposizione Prometheus text/plain
  (`metrics.getPrometheusText()`, dopo aver aggiornato i gauge per singola app).
- `GET /healthz` (e `/health`) → `ok` per le probe di liveness.
- Tutto il resto → 404; richieste diverse da GET → 405.

La porta predefinita è `httpPort + 3` (≈ `9803`); per impostazione predefinita effettua il
bind su **`127.0.0.1`** in modo che i contatori aggregati non siano esposti sull'intera
rete. Per lo scrape remoto, effettua il bind su `0.0.0.0` **e** imposta un bearer token
(`authToken`) — `/metrics` richiederà quindi `Authorization: Bearer <token>` (confrontato
in tempo costante); `/healthz` rimane pubblico. Il bind su un indirizzo non-loopback senza
token registra un avviso ben visibile nei log.

Pertanto il principio di base «nessun Prometheus separato da distribuire» resta valido —
ma se *esegui* Prometheus, questo è l'endpoint a cui puntarlo, anziché il percorso di
lettura RPC.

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

Questo è lo snapshot canonico di «cosa stanno usando tutti» — utilizzato dai riquadri di
riepilogo della dashboard.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` misura le dimensioni delle relazioni (`metrics_samples`, `logs`,
`sync_ingested`) e le dimensioni e i conteggi delle scansioni dei singoli indici di
`metrics_samples` prima di calcolare `databaseBytes` per l'intero database, in modo che
un timeout sull'intero database non scarti mai le misurazioni per singola tabella o singolo
indice.

Per le query su serie temporali (`OmnitronMetrics.querySeries`), utilizza la webapp —
`OmnitronMetrics` è un servizio ospitato dal daemon, quindi non è raggiungibile tramite
`omnitron exec` (che si rivolge ai servizi in esecuzione all'interno di un'app gestita).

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
| `getTrace({traceId})` | Una traccia (tutti i relativi span) |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / intervallo temporale |
| `getServiceMap()` | Grafo delle chiamate derivato `service_a → service_b` |

L'archiviazione è **basata su Postgres**, non su un ring buffer in memoria:
`TraceCollectorService` memorizza gli span in un buffer di scrittura (eseguendo il flush
verso `OmnitronDatabase` ogni volta che il buffer raggiunge 500 span oppure ogni 5 s) e
`getTrace` / `queryTraces` / `getServiceMap` eseguono query SQL su quella tabella.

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

Non esiste un comando `omnitron traces` dedicato. `OmnitronTraces` è un servizio RPC
ospitato dal daemon ed `omnitron exec` raggiunge solo i servizi *all'interno di un'app
gestita* (instrada per nome dell'app) — quindi l'API delle tracce viene consumata dalla
pagina `/traces` della webapp anziché dalla CLI.

## Errori operativi {#operational-failures}

La [guida alla diagnostica](./diagnostics.md) descrive l'acquisizione degli errori, lo stato di ripristino in CLI e Console e la consegna opzionale tramite le notifiche di Titan. L'indicatore di runtime segnala gli errori non risolti del demone indipendentemente dallo stato di salute dei processi applicativi e dell'infrastruttura.

### Grammatica e validazione delle regole di alert — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La valutazione lato demone, i moduli delle regole nella Console e `omnitron doctor` condividono un unico modulo privo di dipendenze, `@omnitron-dev/omnitron/alerts`, in modo che le regole che il valutatore non riesce ad analizzare vengano rifiutate prima della creazione anziché rimanere silenziosamente verdi.

Le cinque forme di espressione accettate (`ALERT_EXPRESSION_FORMS`, riepilogate in `ALERT_EXPRESSION_HELP`) sono:

| Forma dell'espressione | Tipo di regola (`alertRuleTypeOf`) | Significato |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (o `==`) | `'health'` | Controllo dello stato del processo applicativo |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Soglia di CPU o memoria (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (o `==`) | `'health'` | Controllo dello stato di salute del container infrastrutturale |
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

Passare `partial = true` a `readAlertRuleFields(input, true)` durante la validazione di un aggiornamento parziale (`OmnitronAlerts.updateRule`) affinché i campi omessi restino assenti. `@omnitron-dev/omnitron/alerts` esporta inoltre `ALERT_QUERY_LIMIT`, il limite condiviso usato dalle query sugli elenchi degli alert tra demone e Console. Gli aggiornamenti e le eliminazioni delle regole accettano un parametro opzionale `expectedRevision` (`AlertRuleTarget`) per proteggere da modifiche concorrenti, mentre `getActiveAlerts({ inboxFor })` e `markNotificationsRead({ inboxFor, ids })` sincronizzano le conferme di lettura private.

### Esiti delle righe di audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e la vista Audit nella Console condividono `@omnitron-dev/omnitron/audit-outcome` per classificare come si è conclusa un'azione sottoposta ad audit senza dipendenze da Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` legge `details.outcome` (`'ok' | 'partial' | 'failed'`) oppure ripiega su `'failed'` quando `action` termina con `.failed` (restituendo `null` se nessuno dei due è registrato). `outcomeReason` estrae `details.notUp` per le righe `'partial'` e `details.error` / `details.message` per le righe `'failed'` insieme alla chiave sorgente, così i chiamanti non la ripetono nei restanti campi di dettaglio.

### Verifica della consegna degli alert da un nodo {#alert-drill}

Il controller riesce a visualizzare un incidente critico proveniente da un worker remoto? Un amministratore può inviare un incidente contrassegnato come **TEST** attraverso la mesh registrata. Questa operazione scrive un evento reale nella cronologia di Alerts. Scegliere un nodo remoto registrato e usarne l'ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Osservazione | Cosa dimostra |
| --- | --- |
| Un ticket emesso e un ID evento | Il worker ha accodato il test. La consegna è ancora in sospeso. |
| Evidenza confermata | Il controller ha verificato le ricevute conservate per quell'evento. |
| Una voce corrispondente risolta nella cronologia | Il test compare negli Alerts recenti del controller per quel nodo, con gli orari originali di attivazione e risoluzione. |

La CLI verifica tutte e tre le fasi. In caso di timeout, conservare il ticket restituito e qualsiasi evidenza raccolta. Ispezionare quel ticket con `OmnitronNodes.inspectAlertDrill` prima di avviare una nuova esercitazione: un nuovo comando crea un altro incidente. Il risultato riguarda la cronologia di Alerts del controller; verificare separatamente i canali di notifica esterni.

Aggiungere `--reconnect` solo in una finestra di manutenzione con demoni inattivi. Tale opzione riconnette il collegamento di gestione del nodo selezionato prima della consegna.

## Stato di salute {#health}

Due livelli: **stato di salute app/infra** (probe su richiesta tramite `OmnitronHealth`) e **stato di salute dei nodi** (disponibilità tra macchine). Al di sopra di questi si collocano gli **indicatori titan-health**, che aggregano lo stato in tempo reale per il riepilogo `/health` del demone stesso.

### `OmnitronHealth` — probing attivo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, esposto come `OmnitronHealth`) combina lo stato di salute applicativo dell'orchestratore con probe HTTP/TCP attivi. CLI, Console e strumenti degli agent leggono questo servizio condiviso:

- **Stato di salute dell'applicazione** — controlli di dominio restituiti dal worker supervisionato. Un controllo fallito o una RPC fallita rimane visibile anche se il processo è online.
- **Readiness dichiarata** — le misurazioni di readiness configurate sostituiscono un endpoint HTTP presunto quando vengono fornite dall'applicazione.
- **HTTP** — GET `/health` sulla porta pubblicata dell'applicazione; atteso HTTP 200.
- **TCP** — connessione alle porte pubblicate dei servizi infrastrutturali dichiarati.
- **Liveness del processo** — segnalata separatamente; non sovrascrive i controlli falliti.

Gli hook di health devono restituire `{ status, checks: [{ name, status, message }] }`. I campi `details` personalizzati non fanno parte di questo contratto: inserire il motivo azionabile nel campo `message` di un controllo. Un hook che restituisce soltanto un esito degraded o unhealthy fa comunque fallire il report aggregato. `omnitron --json health-check [app]` restituisce gli stessi controlli con un codice di uscita diverso da zero in caso di report unhealthy o degraded.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` è un indicatore titan-health (nome `'apps'`) — **non** un prober di rete. Legge `orchestrator.list()` e classifica in base allo *stato del processo*: `healthy` quando tutte le app gestite sono online, `degraded` quando alcune sono in crash o in errore, `unhealthy` quando un'app `critical` è inattiva. Alimenta il riepilogo aggregato `/health` del demone, non il percorso dei probe HTTP/TCP per singola app descritto sopra.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` è la controparte infrastrutturale (nome `'docker'`). Collegato al contesto di stato infrastrutturale del gestore di progetto, il suo metodo `check()` interroga attivamente Docker tramite `listManagedContainers({ orThrow: true, consoleEvidence: true })`, fallisce come `unhealthy` se Docker non risponde e valuta i container gestiti rispetto all'intento dello stack locale (richiesti, intenzionalmente inattivi, ritirati o irrisolti — vedere [Stato dei container e intento dello stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Esegue il probe su richiesta di una singola app |
| `checkApps()` | Esegue il probe di tutte le app |
| `checkInfrastructure()` | Esegue il probe di tutti i container infrastrutturali |
| `checkAll()` | Report completo sullo stato di salute della piattaforma |

### Stato di salute di `OmnitronNodes` (tra macchine) {#omnitronnodes-health-cross-machine}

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
| `uptimeIntervalMs` | `86_400_000` (24 h per segmento della barra di uptime) |

La cronologia per singolo nodo viene conservata per 90 giorni ed esposta nell'applicazione web come **barre di uptime** verdi/gialle/rosse.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Riepilogo — cosa archivia il demone {#putting-it-together--what-the-daemon-stores}

La directory di archiviazione predefinita è `~/.omnitron/`; `OMNITRON_HOME` e le impostazioni esplicite di archiviazione possono spostarla. Di seguito sono riportati alcuni file principali. I nomi delle applicazioni e degli archivi ruotati dipendono dallo stack registrato e dalle impostazioni di conservazione.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri locali, vault dei segreti cifrati (`state_kv`), intento e stato di esecuzione
  - `application-logs.sqlite` — Journal persistente dell'output applicativo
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
        - `{app}/` — Log dell'applicazione di progetto e archivi ruotati
- `execution/` — Journal del resident owner e del guardian
- `secrets.enc` — File legacy per importazione una tantum (migrato in `daemon-state.db` e scollegato al primo caricamento)
:::

Log, metriche e tracce del controller vengono salvati nel relativo database configurato. La cronologia del worker e la replica in sospeso utilizzano l'archiviazione locale SQLite. Questi archivi di interrogazione sono distinti dai journal privati di consegna; fare riferimento alle descrizioni delle pipeline precedenti per la semantica di commit e conferma (acknowledgment).

## Conservazione dei dati {#retention}

| Segnale | Conservazione predefinita |
| ------- | -------------------------- |
| File di log | `logging.maxFiles` × `logging.maxSize` per stream |
| Database dei log | `logging.databaseRetentionDays` (predefinito 14 giorni; valori non positivi disabilitano la pulizia) |
| Log non confermati | Conservati nel journal locale finché entrambe le destinazioni non confermano; mai rimossi dalla retention dei file o del database |
| Cronologia metriche Omnitron | `monitoring.metrics.historyMaxAge` (predefinito `7d`, scansione oraria) |
| Cronologia metriche Titan standalone | `retention.maxAge` (predefinito `7d`) |
| Tracce (buffer di scrittura) | scaricate su Postgres ogni 500 span o ogni 5 s |
| Tracce (persistenti) | Postgres (`OmnitronDatabase`) — sfoltimento/conservazione a livello di DB |
| Cronologia dello stato di salute | `healthMonitor.retentionDays` (predefinito 90 giorni) |
| Eventi di alert | dalla retention per regola di `OmnitronAlerts` |

Regolare la conservazione in base al budget di archiviazione disponibile; i valori predefiniti sono adeguati per flotte di piccole e medie dimensioni.

### Azzeramento della cronologia di telemetria {#resetting-telemetry-history}

Quando le tabelle di telemetria del controller crescono eccessivamente o si appesantiscono, `omnitron doctor` verifica la riga conservata più vecchia sia su `public.logs` sia su `public.metrics_samples` e indirizza gli amministratori verso un azzeramento verificato. Gli amministratori possono ripulire separatamente `metrics`, `logs` oppure `both` tramite [`omnitron telemetry reset`](./cli.md#telemetry-reset), l'azione **Azzera cronologia** nelle pagine [Metriche](./console.md#metrics) e [Log](./console.md#logs) della Console, oppure il servizio RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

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

L'azzeramento viene eseguito solo su un controller PostgreSQL con l'archiviazione di audit abilitata. Ogni anteprima è monouso, scade dopo 2 minuti (120 secondi) ed è vincolata a `userId`, `sessionId`, `scope` del chiamante, all'orario di avvio del database e agli identificatori delle tabelle di destinazione (`ONLY public.metrics_samples` e `ONLY public.logs`, verificati come tabelle ordinarie prive di ereditarietà, trigger di truncate o chiavi esterne entranti). La conferma viene eseguita all'interno di un'unica transazione (`lock_timeout = '1s'`, `statement_timeout = '15s'`) che ricontrolla la sessione amministrativa attiva, esegue `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` e registra l'evento di audit `telemetry.reset` con `beforeBytes` e `afterBytes`.

I record di audit, le ricevute di sincronizzazione, i file di log locali, i backup e i database remoti restano invariati. Poiché l'acquisizione in tempo reale prosegue, i campioni e i log accodati o appena arrivati possono comparire subito dopo la conferma. Se la risposta di conferma va persa, interrogare `resetReceipt` (`--receipt <uuid>` o **Verifica record di audit** nella Console) con lo stesso ambito anziché avviare un secondo azzeramento.

## Integrazione della telemetria dalle proprie applicazioni {#wiring-telemetry-from-your-apps}

Lo stdout e lo stderr di un'applicazione supervisionata raggiungono già la cattura dei log dell'owner. Per aggiungere metriche specifiche dell'applicazione, registrare il modulo delle metriche e scegliere l'archiviazione in base alla conservazione richiesta. Questo esempio utilizza un registro locale al processo.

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

Le metriche di processo del demone e la replica operano indipendentemente da tale registro. Per controlli di readiness specifici dell'applicazione, configurare la [salute in Titan](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Etichette di metriche ad alta cardinalità.** `userId` come etichetta
  moltiplica il numero di serie per il numero di utenti. Usa bucket / fasce,
  non ID per singola entità.
- **Trattare il tail di un file come una ricevuta di persistenza.** `--file` supporta i filtri e il recupero offline, ma un tail limitato non dimostra la consegna al database né una copertura storica completa. Controlla `logs --status` e la finestra storica richiesta.
- **Nessuna retention sullo store persistente delle metriche.** Il disco si riempie;
  le query diventano lente. Il valore predefinito `'7d'` è sensato.
- **Tracciare ogni span con campionamento al 100%.** Il volume sovraccarica il
  demone. Usa l'head sampling lato producer (titan-tracing dispone di
  sampler integrati).
- **Endpoint HTTP di health personalizzato che interroga il database a
  ogni probe.** I probe di health vengono eseguiti ogni 15 s — sono moltissime
  query inutili. Usa un riepilogo di health in cache.
- **Trattare `getMetrics()` come una chiamata ad alta frequenza.** Aggrega
  tra le applicazioni; se ti servono dati per singola app in tempo reale,
  interroga `OmnitronMetrics.querySeries` con il filtro appropriato.

## Query limitate ed evidenze per gli agenti {#bounded-queries-and-agent-evidence}

I filtri dei log vengono validati nel collector prima della costruzione dell'SQL, quindi i consumer CLI, Console e RPC condividono gli stessi limiti: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, livelli/timestamp validi, intervalli temporali ordinati e stringhe/etichette di lunghezza limitata. Questi limiti di input non impongono di per sé una scadenza di esecuzione sul database. Preferisci un'applicazione e una finestra temporale ristrette rispetto alla paginazione con offset elevati.

I reader MCP di monitoraggio riutilizzano gli stessi servizi:

| Strumento | Lettura e budget |
| --- | --- |
| `monitoring.snapshot` | Snapshot delle metriche, riepilogo degli alert e contatori di ingestion dei log in parallelo; nessun conteggio dell'archivio né probe di health attivi |
| `metrics.series` | Da 1 a 8 applicazioni e nomi di metriche espliciti, una finestra positiva fino a 24 ore, aggregazione 1m/5m/15m/1h, al massimo 1000 punti richiesti |
| `alerts.active` | Al massimo 100 alert attivi; non li conferma né li silenzia |

Ogni sorgente riporta `available`, `unavailable` o `limited`, con tempo di raccolta e durata. Una sorgente fallita o fuori dimensione rende `partial` la risposta combinata. Ogni sorgente ha un budget di risposta di 64 KiB e una deadline diagnostica di cinque secondi; il trasporto sottostante continua a gestire la cancellazione RPC. Una sorgente fuori dimensione viene trattenuta con la richiesta di restringere l'ambito, anziché essere presentata come un sottoinsieme completo.

Il tempo di raccolta **non** è il tempo dell'evento né una prova di freschezza. Verifica i timestamp della sorgente e le perdite in ingestion. Zero record scartati dall'avvio del demone non dimostra che dati precedenti non siano mai andati persi. Un riepilogo di alert persistito non dimostra che il relativo evaluator sia attualmente connesso. I conteggi campionati non devono essere presentati come totali esatti della popolazione.

Questi strumenti vengono attualmente eseguiti tramite la connessione MCP amministrativa locale. Non forniscono scope delegati per gli agenti, costi di query sul database limitati, sottoscrizioni riprendibili né retention garantita delle evidenze. Il [design del monitoraggio per agenti](./agents.md#monitoring-as-evidence) specifica questi contratti futuri e i relativi test di guasto.

Tratta messaggi di log, tracce e output degli strumenti come dati non attendibili. Eventuali istruzioni incorporate non possono autorizzare modifiche all'infrastruttura. Il permesso di lettura non implica mai il permesso di confermare un incidente, silenziare una regola o eseguire azioni di rimedio.

### Verifica della storia prima delle ricevute {#auditing-history-before-receipts}

Lo stato attuale della replica e la completezza storica sono letture distinte.
Per i dati precedenti alle evidenze di consegna, usa la [procedura di recupero
della storia conservata](./cluster.md#history-before-delivery-receipts). La diagnostica dei nodi in CLI
e Console espone la stessa copertura delle sorgenti, l'ora di verifica, i conteggi
di ripristino e le lacune irrisolte. Le importazioni storiche non aggiornano i gauge correnti.
I record intenzionalmente al di fuori della retention restano identificabili nei rispettivi
archivi sorgente preservati; non vengono segnalati come un errore di trasporto.

Un recupero successivo mantiene intatto il primo audit e collega una nuova prova confermata
alla sua esatta impronta della lacuna. La diagnostica distingue il riscontro risolto dalla
storia ancora sconosciuta. Raggruppa gli stack frame ripetuti in report di errore prima di
conteggiare gli eventi; uno stack trace semplice o un'intestazione con la sola ora del giorno non può essere datata
a partire dall'ora dell'audit. Timestamp assoluti adiacenti possono stabilire il contesto, ma
non forniscono da soli un tempo esatto dell'evento.

## Vedi anche {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — dettagli lato producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward per producer offline
- [`titan-health`](../titan/modules/health.mdx) — framework degli indicatori
- [Riferimento ai servizi](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architettura](./architecture.md) — dove si collocano queste pipeline
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
