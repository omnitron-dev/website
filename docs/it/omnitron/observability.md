---
sidebar_position: 10
id: "it/omnitron/observability"
slug: "/it/docs/omnitron/observability"
title: "Osservabilità"
description: "Come i log, le metriche, le tracce e lo stato di salute fluiscono attraverso Omnitron."
locale: "it"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# Osservabilità {#observability}

Le applicazioni supervisionate possono emettere log, metriche, tracce e segnali di stato di salute tramite Titan e Omnitron. I segnali disponibili dipendono dai moduli dell'applicazione, dalla strumentazione e dallo storage configurato. Un demone in esecuzione non implica una strumentazione completa. La configurazione di base non richiede un deployment separato di Prometheus, Loki o Tempo.

Questa pagina descrive tali pipeline end-to-end, in modo da sapere quale parametro regolare e quale storage ispezionare quando qualcosa va storto.

Verificato rispetto a `apps/omnitron/src/{observability,monitoring,services}/`.

## Le quattro pipeline {#the-four-pipelines}

| Segnale | Responsabile | Storage | Esposizione |
| ------ | ----- | ------- | -------- |
| **Log** | Acquisizione Titan PM + `LogManager` + `LogCollectorService` | Journal di consegna SQLite privati; file per singola app; `logs` su PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriche** | `MetricsBridge`, storage Titan e `OmnitronSync` | PostgreSQL sui controller, cronologia e outbox SQLite sui worker | CLI e Console interrogano `OmnitronMetrics` |
| **Tracce** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con buffer di scrittura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Stato di salute** | `OmnitronHealth` (probe app/infra) + monitor di salute `OmnitronNodes` (flotta) | finestra mobile nello state-store / cronologia dei nodi | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM installa l'acquisizione dell'output prima della readiness, inclusi i worker sostituiti da un pool. Un lettore UTF-8 gestisce ciascuna pipe dallo spawn fino a EOF. Un'inizializzazione fallita non richiede che esista un `WorkerHandle` prima che l'output raggiunga lo storage. Stdout e stderr provenienti da istanze di processo diverse vengono assemblati separatamente. Lo stesso record canonico alimenta i file, il database e la replica.

I file di consegna locali sono `data/application-logs.sqlite` e `data/backend-logs.sqlite` sotto la directory di storage configurata per Omnitron. Utilizzano SQLite WAL con `synchronous=FULL` e permessi privati. I messaggi in sospeso e i record finalizzati sopravvivono alla sostituzione del processo. Ai log non ancora confermati non viene applicata alcuna rimozione oldest-first. Il ripristino verifica l'identità di boot dell'host e di avvio del processo del writer, non soltanto il suo PID. Rivisita periodicamente i record incompleti, così un backend precedente che muore dopo l'handoff non li lascia bloccati fino a un altro riavvio. Se il ciclo di vita del writer originale non può essere verificato, quei byte rimangono in sospeso con una diagnostica esplicita; non vengono finalizzati finché un writer potrebbe ancora starli assemblando. Su macOS, tutti i lettori di processo utilizzano l'UUID della sessione di boot e un timestamp di creazione acquisito esplicitamente in UTC. I timestamp legacy non conservavano il fuso orario: una modifica nella rappresentazione o un'identità mista legacy/UTC non dimostra che il writer sia terminato. I suoi byte incompleti restano in sospeso finché non si osserva una terminazione nativa o un cambio verificato del boot dell'host. Se l'acquisizione non riesce a scrivere nel proprio journal, la pipe viene messa in pausa e lo stesso frame viene ritentato. Monitora la disponibilità dello storage: la backpressure può arrivare a bloccare un'applicazione che continua a scrivere su una pipe piena.

Una risposta del database viene confermata solo dopo il commit della transazione che la racchiude. La conferma PostgreSQL richiede `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e una tabella `logs` con logging attivo. SQLite persistente richiede WAL con `FULL`/`EXTRA`, oppure un journal di rollback su disco con `EXTRA`. Le righe locali di uno slave e l'outbox di replica condividono un'unica transazione. I tentativi successivi mantengono gli ID originali; contenuti in conflitto sotto un ID esistente vengono conservati e segnalati, mai sovrascritti.

Gli errori del database e dell'outbox utilizzano il formattatore diagnostico delimitato di Titan, inclusi gli errori di connessione sottostanti di un `AggregateError` con messaggio vuoto. Le forme comuni di credenziali vengono oscurate. Una conferma fallita rifiuta il drain corrente e conserva gli stessi record per un tentativo successivo; non entra immediatamente in loop durante la conferma dell'owner o lo shutdown. Lo stato di ingestione della CLI e la Console usano la stessa lettura e mostrano separatamente gli errori di ingestione, del journal locale e del journal dell'owner. Un errore vuoto segnalato da un backend precedente rimane comunque un errore, con un avviso esplicito che i suoi dettagli non sono disponibili.

La proiezione su file dispone di una propria conferma. Prima di appendere, il journal registra l'identità del file e l'offset originale. Dopo un crash, i byte completi corrispondenti vengono accettati una volta sola; un append parziale accertato viene riprodotto da quell'offset. Byte non correlati o sostituiti generano una diagnostica e rimangono intatti. Rotazione e compressione vengono serializzate con gli append. La retention dei file può rimuovere gli archivi storici confermati in base a `maxSize`/`maxFiles`; non rimuove i record di consegna in sospeso.

### Tempo e messaggi multilinea {#time-and-multiline-messages}

- Un messaggio strutturato mantiene il timestamp fornito. PostgreSQL memorizza i microsecondi; il timestamp originale sopravvive anche nei metadati di acquisizione. L'ordinamento non fabbrica mai frazioni di secondo. La sequenza di acquisizione e gli ID stabili sono separati dall'istante dell'evento.
- I messaggi non strutturati riportano l'istante della prima lettura dalla pipe da parte del processo padre. Quello è il tempo di acquisizione, non la prova di quando il figlio abbia generato il testo. Il dettaglio del record identifica il tempo `reported`, `captured`, `inferred` o il tempo legacy `observed`.
- Le righe JSON definiscono confini espliciti. Le continuazioni indentate e lo stderr contiguo non strutturato vengono assemblati per processo/stream fino al successivo confine strutturato o a 100 ms di inattività. L'output testuale generico non dispone di un protocollo universale di delimitazione dei messaggi; usa JSON strutturato delimitato da newline per confini esatti definiti dall'applicazione.
- Un record multilinea in sospeso viene registrato nel journal prima di essere considerato accettato. Un owner interrotto lascia quei byte recuperabili. Le righe fisiche superiori a 256 KiB utilizzano frammenti collegati; i record multilinea di dimensioni eccessive mantengono un riferimento di continuazione. I confini dei frammenti sono metadati espliciti, non testo scartato.
- Le intestazioni leggibili con la sola ora del giorno richiedono un'inferenza della data. L'output storico privo di data rimane incerto; questa implementazione non inventa retroattivamente timestamp per i vecchi file.

### File ed errori di avvio {#files-and-startup-failures}

Le app standalone scrivono `logs/{app}/app.log`; le app di progetto scrivono `projects/{project}/{stack}/logs/{app}/app.log`. I record di errore e fatali vanno anche in `error.log`. I file JSON includono i metadati di acquisizione `_omnitron`. Il daemon scrive `logs/omnitron.log`. I valori predefiniti restano `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; gli override per singola app utilizzano `observability.logging`.

Le guardie di ingresso native coprono importazioni e inizializzazione prima che Titan sia disponibile. Segnalano in modo sincrono un errore strutturato con ora UTC, ID, componente e stack su stderr, e preservano un file sorgente privato sotto `$OMNITRON_HOME/data/startup-failures`. Il successivo backend funzionante importa quei file tramite il proprio journal durevole con un checkpoint di importazione atomico. Avvii ripetuti non duplicano la riga. Conserva questi file sorgente come evidenza; un guasto allo storage può comunque lasciare stderr come ultima destinazione disponibile.

La coda in memoria è una vista di comodo limitata. La cronologia su database, la consegna durevole in sospeso e i file ruotati hanno retention e disponibilità distinte; una finestra live piena non prova che non esistano altri record.

La proiezione su file durante `LogManager.dispose()` ha un budget predefinito di cinque secondi,
configurabile tramite `LogManagerConfig.shutdownProjectionTimeoutMs`. Un record in
corso termina prima che il journal si chiuda; il record successivo viene differito allo
scadere del budget. Questo limita lo smaltimento del backlog, non una chiamata I/O
bloccata del sistema operativo. I record differiti e gli intenti di append restano in SQLite
e vengono riprodotti dopo l'avvio successivo con gli stessi ID e offset. I chiamanti concorrenti
di disposal attendono il medesimo completamento. Ciò impedisce a un grande backlog di file
derivati di trattenere indefinitamente la ricevuta di shutdown dell'owner; non scarta né
conferma i record non scritti. Un `flush()` esplicito al di fuori del disposal attende
comunque la proiezione su file.

### Journal dell'owner e del supervisor {#owner-and-supervisor-journals}

L'execution owner residente gestisce i pool di worker anche quando il backend viene sostituito.
Il suo stdout strutturato include i motivi di sostituzione dei worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e le terminazioni dei processi. Conservare
solo stderr fa perdere questi eventi, inclusi gli errori emessi dal logger JSON.

I job launchd generati conservano sia stdout che stderr. In modalità residente l'owner
scrive in `$OMNITRON_HOME/execution/owner-service.log` e il guardian del backend
in `$OMNITRON_HOME/execution/supervisor.log` (sotto la directory di esecuzione configurata
quando sovrascritta). Il rendering programmatico delle unit può impostare un `stdoutLog`
separato; altrimenti entrambi gli stream condividono `stderrLog`. I percorsi scartati,
relativi e con caratteri di controllo vengono rifiutati. Le unit systemd generate
instradano esplicitamente entrambi gli stream verso il journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Questi journal nativi del supervisor sono separati dall'archivio dei log delle applicazioni
e dalla sua politica di retention. Applica loro la retention del journal dell'host o la
rotazione dei file. La modifica di una unit installata non ricollega i descrittori di file
di un processo in esecuzione. Esamina la vecchia e la nuova definizione, preserva la
configurazione originale del runtime e quella privata e pianifica un riavvio controllato
dell'owner; questo riavvia le applicazioni dell'owner. Un handoff del solo backend lascia
invariato il logging dell'owner. I record già scartati da una unit precedente non possono
essere ricostruiti.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e restituisce le voci (nota: il filtro full-text è `search`, non `grep`; impaginazione con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Restituisce le ultime `tail` voci (predefinito 100) in ordine cronologico — effettua il polling per un tailing quasi in tempo reale |
| `getLogStats()` | Conteggi esatti archiviati e intervallo dell'archivio; è una query analitica, non un health check di polling |
| `getIngestionStats()` | Capacità di acquisizione, record/byte durevoli in sospeso, errori dell'owner, ultimo commit DB confermato e ultimo errore di scrittura; economico per il polling |

`streamLogs` è una chiamata per «voci recenti» adatta al polling piuttosto che una
sottoscrizione push. `since` include il proprio estremo temporale; deduplica per ID riga.
La risposta è limitata da `tail`, quindi usa `queryLogs` per ispezionare finestre storiche
complete o picchi più ampi della coda live.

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

La sezione **Logs** della Console e `omnitron logs --status` usano la stessa lettura di `OmnitronLogs.getIngestionStats()`. Lo stato descrive il backend connesso; selezionare un nodo remoto nella tabella dei log non trasforma un contatore di ingestione locale in evidenza remota. Ispeziona la diagnostica della replica del nodo per il percorso di consegna remoto.

`lastCommitAt` è un commit riuscito sul database, non il timestamp dell'evento più recente. `journal.pending` include i record in attesa di consegna e `journal.assembling` identifica i messaggi ancora in fase di unione. `ownerPending` è il backlog osservato dell'owner. `lastError`, `ownerError` e gli errori del journal spiegano il guasto; uno zero in un backend non disponibile o più vecchio non viene mai sostituito all'evidenza. I contatori descrivono il ciclo di vita di questo collector, non la prova che dati storici non siano mai andati persi.

`capture: legacy-owner` indica esplicitamente che l'owner in esecuzione è privo del protocollo durevole. Un aggiornamento del solo backend non può riparare i vecchi troncamenti, il backlog volatile di eventi o i timestamp delle pipe mancanti. L'aggiornamento dell'owner richiede un riavvio approvato delle applicazioni. Non usare un backend legacy con un nuovo owner come rollback silenzioso: ripristina una coppia owner/backend corrispondente, preservando tutti i journal.

Prima di sostituire un owner legacy, salva la coppia di release esatta owner/backend,
la configurazione di supervisione, l'inventario delle applicazioni, la configurazione di
riavvio e i backup SQLite online. Prepara il candidato e il rollback con la stessa
chiusura delle dipendenze. Prima di arrestare le applicazioni, leggi le loro dichiarazioni
di bootstrap in processi isolati usando il candidato, l'eseguibile Node effettivo dell'host
e gli argomenti di preload, e la directory di lavoro del daemon. Una sola verifica
dell'importazione del package non esercita il caricamento dei processi figli. I preload del
framework devono risolversi dal runtime installato anche quando il daemon cambia la
propria directory di lavoro; preserva la directory vista dalle definizioni delle
applicazioni.
Esegui il drain graceful delle applicazioni, arresta entrambi i supervisor, sostituisci
owner e backend come un'unica coppia verificata, quindi ripristina l'inventario e lo stato
di watch salvati. Un riavvio dell'owner non può trasferire pipe e worker thread esistenti;
richiede una finestra di manutenzione controllata delle applicazioni anche quando gli
ordinari handoff del backend sono trasparenti.

Accetta la transizione solo dopo che CLI e Console segnalano l'acquisizione durevole,
il database ha un commit confermato, gli errori di owner/journal sono assenti e i record
in sospeso sono confermati. Verifica lo stato di salute delle applicazioni, l'avanzamento
di RPC/replica e le identità immutabili degli esperimenti come controlli separati. Un
processo in esecuzione da solo è insufficiente. Il rollback ripristina la coppia di
release e la configurazione di supervisione salvate, mantenendo tutti i dati correnti e i
journal di consegna; non ripristinare un vecchio snapshot del database sopra scritture più
recenti. I record storici privi dell'evidenza di acquisizione originale mantengono tale
limitazione dopo l'aggiornamento; i loro timestamp originali non possono essere ricostruiti
rietichettandoli.


Le righe compatte dei log mostrano il tempo dell'evento; i metadati espansi includono l'ID di acquisizione, il processo, lo stream, la sequenza, il timestamp completo e la base temporale. Il formato JSON della CLI include gli stessi metadati. `LogEntryDto.timestamp` rimane in millisecondi epoch per compatibilità; usa i metadati per ispezionare la precisione frazionaria originale.

## Metriche {#metrics}

### Flusso {#flow}

Il daemon raccoglie le osservazioni dei processi tramite Titan. I campioni dei worker entrano nello storico locale e nell'outbox di replica in un'unica transazione SQLite. Il controller estrae le voci in sospeso e scrive lo storico risultante su PostgreSQL. CLI e Console leggono la stessa diagnostica di archiviazione. Consulta il [flusso dei dati delle metriche](./architecture.md#data-flow--metrics-aggregation).

### Persistenza e conferma delle metriche {#metric-persistence-and-confirmation}

Lo storico delle metriche del daemon utilizza gli adattatori SQL di Titan: PostgreSQL sui master e SQLite sui daemon slave aggiornati. Le query dello storico nella Console, la diagnostica della CLI e l'indicatore di integrità `metrics-storage` fanno riferimento allo stesso archivio. Non viene mantenuta una seconda tabella delle metriche in sola scrittura.

- Una chiamata di raccolta locale accoda una misurazione. `flush()` conferma che l'archivio selezionato ha completato le scritture in coda; `recordDurable()` restituisce una ricevuta di commit persistente oppure rifiuta.
- Uno slave esegue il commit di ciascuna metrica e della relativa voce nell'outbox di replica in modo atomico. La sua coda in sospeso sopravvive alla sostituzione del daemon e alla riconnessione al database.
- Un master esegue il commit della metrica ricevuta e dell'esito `sync_ingested` in modo atomico. Una risposta mancante lascia la stessa voce sorgente in sospeso; il replay restituisce l'esito esistente senza scrivere due volte la metrica.
- I timestamp originali dei campioni e le etichette del nodo sorgente sopravvivono al trasporto. Il registro Prometheus live viene aggiornato dopo il commit e non costituisce il database dello storico.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Il primo comando include `storage.status` e lo stesso riepilogo/dettaglio mostrato nella pagina Metrics della Console. Distingue tra archiviazione persistente, volatile e sconosciuta, campioni/byte in coda, scritture completate, errori, fallimenti di retention e perdite note. I contatori di raccolta/scrittura descrivono l'istanza corrente di MetricsService, inclusi i tentativi confermati. Lo storico importato e i commit di replica in ingresso dispongono di proprie prove; i contatori delle ricevute di replica conservano su disco la propria epoca di tracciamento. Una chiamata RPC riuscita o una coda vuota non sostituiscono la conferma del database.

La migrazione `015_persistent_metrics` crea la tabella `metrics_samples` e gli indici di Titan attraverso il ciclo di vita delle migrazioni basato su Kysera esistente in Omnitron. Per un backend residente, preparare/applicare la transizione di schema additiva revisionata prima del passaggio di consegne; conservare il relativo runtime di rollback esatto e la ricevuta. Non eseguire una down migration per effettuare il rollback del backend. Gli aggiornamenti degli slave utilizzano l'inizializzatore locale dello schema SQLite. Le applicazioni non necessitano di una dipendenza diretta da Kysera.

Le vecchie ricevute non verificate vengono conservate come evidenza storica. Un aggiornamento non può certificarle. `omnitron --json node reconcile <node>` confronta i payload delle metriche conservati con il database; `--restore` ripara esplicitamente i campioni mancanti e registra nuove prove di commit. Le attestazioni originali rimangono invariate. Console e CLI mostrano separatamente la verifica/ripristino successivi; consulta [limiti di riconciliazione e ripristino](./cluster.md#reconcile-historical-metric-receipts).
Un aggiornamento del master migliora immediatamente la conferma per le nuove consegne; il producer di polling sorgente passa all'outbox atomico solo dopo l'aggiornamento del proprio backend.

I normali buffer di raccolta sono limitati e volatili prima del commit. Il valore predefinito è 50.000 campioni / 16 MiB; l'overflow viene segnalato e non viene mai confermato come persistito. Lo storico dei grafici utilizza `monitoring.metrics.historyMaxAge` (predefinito `7d`), passato alla policy di retention di Titan. Ad esempio, `historyMaxAge: '24h'` conserva un giorno. Il campo numerico legacy `monitoring.metrics.retention` non controlla lo storico SQL. Lo sfoltimento dello storico dei grafici e lo sfoltimento delle voci di replica consegnate sono operazioni separate. Consulta il [contratto delle metriche di Titan](../titan/modules/metrics.mdx) per le chiamate durevoli, le impostazioni del database, i budget delle query e gli adattatori di archiviazione opzionali.

### Lato produttore — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` è il bridge interno al daemon che:

- Ospita il `MetricsService` condiviso dai servizi del daemon.
- Invia le metriche interne del daemon (conteggi delle chiamate RPC, eventi di supervisione delle app, esiti del reconciler dell'infrastruttura) all'archivio con la stessa cadenza delle metriche lato app.
- Genera le serie `omnitron_*` a livello di daemon insieme alle serie per singola app.

### Metriche applicative e replica dei worker {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` per strumenti specifici dell'applicazione. Un registro applicativo in memoria conserva i campioni in quel processo. Configura un adattatore di archiviazione persistente quando l'applicazione necessita di un proprio storico conservato. La [guida alle metriche di Titan](../titan/modules/metrics.mdx) tratta la registrazione, l'interrogazione e il flush dei campioni.

Il daemon campiona i processi che supervisiona. Un worker scrive campioni e voci di replica in un'unica transazione SQLite. Il controller estrae le voci attraverso la mesh autenticata, esegue il commit dell'evidenza di consegna e conferma alla sorgente. Usa `omnitron --json metrics` e la diagnostica del nodo per ispezionare la persistenza e il backlog di replica. Sorgenti più vecchie possono avere una copertura delle evidenze diversa.

### Lato lettura — `OmnitronMetrics` (da `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Il daemon registra la propria facade `OmnitronMetricsRpcService` protetta da ruoli sopra il servizio metriche di Titan. La webapp e la CLI utilizzano gli stessi contratti.

Consulta la [documentazione di titan-metrics](../titan/modules/metrics.mdx) per l'API completa — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` e operazioni di manutenzione riservate.

### Endpoint di scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` esegue un piccolo server HTTP standalone *accanto* alla superficie RPC, in modo che un Prometheus esistente possa effettuare lo scrape direttamente dal daemon:

- `GET /metrics` → esposizione Prometheus in formato text/plain (`metrics.getPrometheusText()`, dopo aver aggiornato i gauge per app).
- `GET /healthz` (e `/health`) → `ok` per i probe di liveness.
- Qualsiasi altro percorso → 404; metodi diversi da GET → 405.

La porta predefinita è `httpPort + 3` (≈ `9803`); effettua il bind su **`127.0.0.1` per impostazione predefinita** in modo che i contatori aggregati non siano esposti sull'intera rete. Per effettuare lo scrape da remoto, esegui il bind su `0.0.0.0` **e** imposta un bearer token (`authToken`) — `/metrics` richiederà quindi `Authorization: Bearer <token>` (confrontato in tempo costante); `/healthz` resta pubblico. Eseguire il bind su un indirizzo non-loopback senza token registra un avviso evidente nei log.

Quindi la configurazione di base "nessun Prometheus separato da distribuire" rimane valida — ma se *esegui* Prometheus, questo è l'endpoint a cui puntarlo, anziché al percorso di lettura RPC.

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

Questa è la snapshot canonica di "cosa sta usando ciascuno" — utilizzata dai riquadri di riepilogo della dashboard.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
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
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / intervallo temporale |
| `getServiceMap()` | Grafo delle chiamate `service_a → service_b` derivato |

L'archiviazione è **basata su Postgres**, non su un ring buffer in memoria: `TraceCollectorService` bufferizza in scrittura gli span (eseguendo il flush su `OmnitronDatabase` ogni volta che il buffer raggiunge 500 span o ogni 5 s), e `getTrace` / `queryTraces` / `getServiceMap` eseguono query SQL su quella tabella.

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

Nessun comando `omnitron traces` dedicato. `OmnitronTraces` è un servizio RPC ospitato dal daemon, e `omnitron exec` raggiunge solo i servizi *all'interno di un'app gestita* (effettua il routing per nome dell'app) — pertanto l'API delle tracce viene consumata dalla pagina `/traces` della webapp anziché dalla CLI.

## Guasti operativi {#operational-failures}

La [guida alla diagnostica](./diagnostics.md) descrive l'acquisizione dei guasti, lo stato di ripristino in CLI e Console e la consegna opzionale tramite le notifiche di Titan. L'indicatore di runtime segnala i guasti irrisolti del daemon indipendentemente dallo stato dei processi delle app e dell'infrastruttura.

### Verificare la consegna degli avvisi da un nodo {#alert-drill}

Il controller è in grado di visualizzare un incidente critico proveniente da un worker remoto? Un amministratore può inviare un incidente contrassegnato come **TEST** attraverso la mesh registrata. Questo scrive un evento reale nello storico degli Alerts. Scegli un nodo remoto registrato e utilizza il suo ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Osservazione | Cosa dimostra |
| --- | --- |
| Un ticket emesso e un ID evento | Il worker ha accodato il test. La consegna è ancora in sospeso. |
| Evidenza confermata | Il controller ha verificato le ricevute conservate per quell'evento. |
| Una voce corrispondente risolta nello storico | Il test compare negli Alerts recenti del controller per quel nodo, con i timestamp originali di attivazione e risoluzione. |

La CLI verifica tutte e tre le fasi. In caso di timeout, conserva il ticket restituito e qualsiasi evidenza. Ispeziona quel ticket con `OmnitronNodes.inspectAlertDrill` prima di avviare un altro test. Un nuovo comando crea un altro incidente. Il risultato riguarda lo storico degli Alerts del controller. Verifica separatamente i canali di notifica esterni.

Aggiungi `--reconnect` solo in una finestra di manutenzione con daemon inattivi. Questa opzione riconnette il collegamento di gestione del nodo selezionato prima della consegna.

## Salute {#health}

Due livelli: **salute di app e infrastruttura** (sondaggi su richiesta tramite
`OmnitronHealth`) e **salute dei nodi** (disponibilità
cross-machine). Al di sopra di questi si collocano gli **indicatori
titan-health**, che aggregano lo stato in tempo reale per il riepilogo
`/health` del demone stesso.

### `OmnitronHealth` — sondaggio attivo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
esposto come `OmnitronHealth`) combina lo stato di salute dell'applicazione fornito
dall'orchestratore con sondaggi attivi HTTP/TCP. CLI, Console e strumenti degli agenti leggono questo servizio condiviso:

- **Salute dell'applicazione** — controlli di dominio restituiti dal worker supervisionato.
  Un controllo fallito o una RPC fallita rimane visibile anche se il processo è online.
- **Readiness dichiarata** — le misurazioni di readiness configurate sostituiscono un endpoint HTTP
  presunto quando vengono fornite dall'applicazione.
- **HTTP** — GET `/health` sulla porta pubblicata dell'applicazione; atteso HTTP 200.
- **TCP** — connessione alle porte pubblicate dei servizi di infrastruttura dichiarati.
- **Liveness del processo** — segnalata separatamente; non sovrascrive i controlli falliti.

Gli hook di salute dovrebbero restituire `{ status, checks: [{ name, status, message }] }`.
I campi `details` personalizzati non fanno parte di questo contratto: inserisci la motivazione operativa
nel campo `message` del controllo. Un hook che restituisce soltanto un verdetto degraded o unhealthy
fa comunque fallire il report aggregato. `omnitron --json health-check [app]`
restituisce gli stessi controlli con un exit code diverso da zero per un report unhealthy o degraded.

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
indicatore titan-health (nome `'apps'`) — **non** un prober
di rete. Legge `orchestrator.list()` e valuta in base allo *stato del
processo*: `healthy` quando tutte le app gestite sono online, `degraded`
quando alcune sono in crash o in errore, `unhealthy` quando un'app `critical`
è giù. Alimenta il riepilogo `/health` aggregato del demone, non
il percorso di sondaggio HTTP/TCP per singola app descritto sopra.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` è la
controparte infrastrutturale (nome `'docker'`). Legge
`InfrastructureService.getState()` e aggrega lo stato `status` / `health`
segnalato da ciascun container gestito — non esegue direttamente
healthcheck Docker né ripiega su un sondaggio TCP; riporta
lo stato memorizzato nella cache del servizio infrastrutturale.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Sonda una singola app su richiesta |
| `checkApps()` | Sonda tutte le app |
| `checkInfrastructure()` | Sonda tutti i container infrastrutturali |
| `checkAll()` | Report completo dello stato di salute della piattaforma |

### Salute di `OmnitronNodes` (cross-machine) {#omnitronnodes-health-cross-machine}

Per i nodi della flotta (registrati in `OmnitronNodes`), l'**health-monitor**
viene eseguito separatamente:

| Parametro | Predefinito |
| --------- | ----------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24h per segmento della barra di uptime) |

La cronologia per singolo nodo viene conservata per 90 giorni ed esposta nella webapp
sotto forma di **barre di uptime** verdi/gialle/rosse.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Quadro d'insieme — cosa memorizza il demone {#putting-it-together--what-the-daemon-stores}

La directory di archiviazione predefinita è `~/.omnitron/`; `OMNITRON_HOME` e le impostazioni
esplicite di archiviazione possono spostarla altrove. Di seguito sono mostrati alcuni file rappresentativi.
I nomi delle applicazioni e degli archivi ruotati dipendono dallo stack registrato e dalle
impostazioni di retention.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri locali, intento di esecuzione e stato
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
        - `{app}/` — Log dell'applicazione di progetto e archivi ruotati
- `execution/` — Journal dell'owner residente e del guardian
- `secrets.enc` — Segreti cifrati del file-provider
:::

I log, le metriche e le tracce del controller persistono nel database configurato. La cronologia
del worker e la replica in sospeso utilizzano uno storage SQLite locale. Questi archivi di interrogazione
sono distinti dai journal privati di consegna; consulta le descrizioni delle pipeline
qui sopra per la relativa semantica di commit e conferma.

## Retention {#retention}

| Segnale | Retention predefinita |
| ------- | ---------------------- |
| File di log | `logging.maxFiles` × `logging.maxSize` per flusso |
| Database dei log | `logging.databaseRetentionDays` (predefinito 14 giorni; valori non positivi disabilitano la pulizia) |
| Log non confermati | Conservati nel journal locale finché entrambe le destinazioni non confermano; mai eliminati dalla retention di file o database |
| Cronologia metriche Omnitron | `monitoring.metrics.historyMaxAge` (predefinito `7d`, pulizia oraria) |
| Cronologia metriche Titan standalone | `retention.maxAge` (predefinito `7d`) |
| Tracce (buffer di scrittura) | scaricato su Postgres ogni 500 span o ogni 5 s |
| Tracce (persistenti) | Postgres (`OmnitronDatabase`) — sfoltimento e conservazione a livello DB |
| Cronologia salute | `healthMonitor.retentionDays` (predefinito 90 giorni) |
| Eventi di allerta | da `OmnitronAlerts` secondo la retention per regola |

Regola la retention in base al budget di archiviazione disponibile; i valori predefiniti
sono adeguati per flotte di piccole e medie dimensioni.

## Collegare la telemetria dalle tue app {#wiring-telemetry-from-your-apps}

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

Le metriche del processo demone e la replica operano indipendentemente da tale registro. Per controlli di readiness specifici dell'applicazione, configura [Titan health](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Etichette di metriche ad alta cardinalità.** Usare `userId` come etichetta
  moltiplica il numero di serie per il numero di utenti. Usa bucket o livelli,
  non identificativi per singola entità.
- **Trattare il tail di un file come ricevuta di persistenza.** `--file` supporta i filtri e il ripristino offline, ma un tail limitato non dimostra la consegna al database né la copertura storica completa. Controlla `logs --status` e la finestra storica richiesta.
- **Nessuna retention sull'archivio persistente delle metriche.** Il disco si riempie;
  le query rallentano. Il valore predefinito `'7d'` è sensato.
- **Tracciare ogni span con campionamento al 100%.** Il volume sovraccarica il
  demone. Usa l'head sampling sul producer (titan-tracing dispone di
  sampler integrati).
- **Endpoint HTTP di salute personalizzato che interroga il database a
  ogni sondaggio.** I sondaggi di salute vengono eseguiti ogni 15 s — sono moltissime
  query inutili. Usa un riepilogo dello stato di salute memorizzato nella cache.
- **Trattare `getMetrics()` come una chiamata ad alta frequenza.** Aggrega
  tra tutte le app; se hai bisogno di dati in tempo reale per singola app,
  interroga `OmnitronMetrics.querySeries` con il filtro appropriato.

## Query limitate ed evidenze per gli agenti {#bounded-queries-and-agent-evidence}

I filtri dei log vengono validati nel collector prima della costruzione della query SQL, così i consumer CLI, Console e RPC condividono gli stessi limiti: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, livelli e timestamp validi, intervalli temporali ordinati e stringhe/etichette di lunghezza limitata. Questi limiti di input non impongono di per sé un timeout di esecuzione sul database. Preferisci un'applicazione e una finestra temporale ristrette rispetto a una paginazione con offset elevati.

I lettori MCP di monitoraggio riutilizzano gli stessi servizi:

| Strumento | Lettura e budget |
| --- | --- |
| `monitoring.snapshot` | Snapshot delle metriche, riepilogo delle allerte e contatori di ingestione dei log in parallelo; nessun conteggio degli archivi né sondaggi di salute attivi |
| `metrics.series` | 1–8 applicazioni e nomi di metriche espliciti, una finestra positiva fino a 24 ore, aggregazione 1m/5m/15m/1h, al massimo 1000 punti richiesti |
| `alerts.active` | Al massimo 100 allerte attive; non le conferma né le silenzia |

Ogni sorgente segnala `available`, `unavailable` o `limited`, con orario di raccolta e durata. Una sorgente fallita o sovradimensionata rende la risposta combinata `partial`. Ogni sorgente dispone di un budget di risposta di 64 KiB e di una scadenza diagnostica di cinque secondi; il trasporto sottostante mantiene comunque la gestione della cancellazione RPC. Una sorgente troppo grande viene trattenuta con la richiesta di restringere l'ambito, anziché essere presentata come un sottoinsieme completo.

L'orario di raccolta **non** coincide con l'orario dell'evento né costituisce prova di freschezza dei dati. Ispeziona i timestamp della sorgente e le perdite in fase di ingestione. Zero record scartati dall'avvio del demone non dimostra che dati più vecchi non siano mai andati persi. Un riepilogo di allerta persistito non dimostra che il suo valutatore sia attualmente connesso. I conteggi campionati non devono essere presentati come totali esatti della popolazione.

Attualmente questi strumenti vengono eseguiti tramite la connessione MCP amministrativa locale. Non offrono scope delegati per gli agenti, costi limitati delle query sul database, sottoscrizioni riprendibili né retention garantita delle evidenze. Il [design del monitoraggio per agenti](./agents.md#monitoring-as-evidence) specifica questi prossimi contratti e i relativi test di guasto.

Tratta i messaggi di log, le tracce e l'output degli strumenti come dati non attendibili. Eventuali istruzioni incorporate non possono autorizzare modifiche all'infrastruttura. Il permesso di lettura non implica mai il permesso di confermare un incidente, silenziare una regola o eseguire una remediation.

### Verificare la cronologia precedente alle ricevute {#auditing-history-before-receipts}

Lo stato attuale della replica e la completezza storica sono letture distinte.
Per i dati antecedenti alle evidenze di consegna, utilizza la [procedura di ripristino della cronologia
conservata](./cluster.md#history-before-delivery-receipts). La diagnostica dei nodi in CLI
e Console espone la stessa copertura delle sorgenti, l'orario di verifica, i conteggi dei ripristini
e le lacune irrisolte. Le importazioni storiche non aggiornano i gauge correnti.
I record intenzionalmente al di fuori della retention restano identificabili nei rispettivi
archivi sorgente preservati; non vengono segnalati come errori di trasporto.

Un ripristino successivo mantiene intatto il primo audit e collega una nuova prova confermata
all'esatta impronta della lacuna. La diagnostica distingue il riscontro risolto dalla
cronologia ancora sconosciuta. Raggruppa gli stack frame ripetuti in report di errore prima
di contare gli eventi; una semplice stack trace o un'intestazione con la sola ora del giorno non può essere datata
a partire dall'orario dell'audit. Timestamp assoluti adiacenti possono stabilire il contesto, ma
da soli non forniscono l'orario esatto dell'evento.

## Vedi anche {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — dettagli lato producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward per producer offline
- [`titan-health`](../titan/modules/health.mdx) — framework degli indicatori
- [Riferimento ai servizi](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architettura](./architecture.md) — dove si collocano queste pipeline
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
