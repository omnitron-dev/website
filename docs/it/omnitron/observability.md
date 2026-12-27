---
sidebar_position: 10
id: "it/omnitron/observability"
slug: "/it/docs/omnitron/observability"
title: "Osservabilità"
description: "Come fluiscono log, metriche, tracce e segnali di salute attraverso Omnitron."
locale: "it"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# Osservabilità {#observability}

Le applicazioni supervisionate possono emettere log, metriche, tracce e segnali di salute attraverso Titan e Omnitron. I segnali disponibili dipendono dai moduli dell'applicazione, dalla strumentazione e dallo storage configurato. Un demone in esecuzione non implica una strumentazione completa. La configurazione di base non richiede un deployment separato di Prometheus, Loki o Tempo.

Questa pagina descrive queste pipeline end-to-end in modo da sapere quale
parametro regolare e quale storage ispezionare quando qualcosa va
storto.

Verificato rispetto a `apps/omnitron/src/{observability,monitoring,services}/`.

## Le quattro pipeline {#the-four-pipelines}

| Segnale | Responsabile | Storage | Esposizione |
| ------- | ------------ | ------- | ----------- |
| **Log** | Acquisizione Titan PM + `LogManager` + `LogCollectorService` | Journal di consegna SQLite privati; file per singola app; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriche** | `MetricsBridge`, storage Titan e `OmnitronSync` | PostgreSQL sui controller, cronologia SQLite e outbox sui worker | CLI e Console interrogano `OmnitronMetrics` |
| **Tracce** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con bufferizzazione in scrittura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Salute** | `OmnitronHealth` (probe app/infra) + monitor di salute `OmnitronNodes` (flotta) | finestra mobile nello state-store / cronologia dei nodi | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM installa l'acquisizione dell'output prima che lo stato di readiness venga raggiunto, inclusi i worker sostituiti da un pool. Un lettore UTF-8 gestisce ciascuna pipe dallo spawn fino a EOF. Un'inizializzazione fallita non richiede l'esistenza di un `WorkerHandle` prima che l'output raggiunga lo storage. Stdout e stderr provenienti da istanze di processo differenti vengono assemblati separatamente. Lo stesso record canonico alimenta i file, il database e la replica.

I file locali di consegna sono `data/application-logs.sqlite` e `data/backend-logs.sqlite` nella directory di storage configurata per Omnitron. Utilizzano SQLite WAL con `synchronous=FULL` e permessi privati. I messaggi in sospeso e i record finalizzati sopravvivono alla sostituzione del processo. Ai log non confermati non viene applicata alcuna rimozione dal più vecchio al più recente. Il ripristino verifica l'avvio dell'host e l'identità di avvio del processo writer, non soltanto il suo PID. Riesamina periodicamente i record incompleti, in modo che un backend precedente che termina dopo l'handoff non li lasci bloccati fino a un ulteriore riavvio. Se il ciclo di vita del writer originale non può essere verificato, tali byte rimangono in sospeso con una diagnostica esplicita; non vengono finalizzati finché un writer potrebbe ancora starli assemblando. Su macOS, tutti i lettori di processo utilizzano l'UUID della sessione di avvio e un timestamp di creazione acquisito esplicitamente in UTC. I timestamp legacy non conservavano il fuso orario: una rappresentazione modificata o un'identità mista legacy/UTC non dimostra che il writer sia terminato. I relativi byte incompleti restano in sospeso finché non si osserva la terminazione nativa o un cambio verificato dell'avvio dell'host. Se l'acquisizione non riesce a scrivere sul proprio journal, la pipe viene messa in pausa e lo stesso frame viene ritentato. Monitora la disponibilità dello storage: la backpressure può arrivare a bloccare un'applicazione che continua a scrivere su una pipe piena.

Una risposta del database viene confermata solo dopo il commit della transazione che la racchiude. La conferma su PostgreSQL richiede `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e una tabella `logs` con logging attivo. SQLite persistente richiede WAL con `FULL`/`EXTRA`, oppure un rollback journal su disco con `EXTRA`. Le righe locali di uno slave e la outbox di replica condividono un'unica transazione. I tentativi successivi mantengono gli ID originali; eventuali contenuti in conflitto sotto un ID esistente vengono conservati e segnalati, mai sovrascritti.

Gli errori del database e dell'outbox utilizzano il formattatore diagnostico delimitato di Titan, includendo gli errori di connessione sottostanti di un `AggregateError` con messaggio vuoto. I formati comuni di credenziali vengono oscurati. Una conferma fallita rifiuta lo svuotamento corrente e mantiene gli stessi record per un tentativo successivo; non entra immediatamente in loop durante la conferma dell'owner o lo shutdown. Lo stato di ingestione da CLI e la Console utilizzano la stessa lettura e mostrano separatamente gli errori di ingestione, del journal locale e del journal dell'owner. Un errore vuoto segnalato da un backend più vecchio resta comunque un errore, accompagnato da un avviso esplicito che i relativi dettagli non sono disponibili.

La proiezione su file ha una propria conferma. Prima di accodare i dati, il journal registra l'identità del file e l'offset originale. Dopo un crash, i byte completi corrispondenti vengono accettati una sola volta; un accodamento parziale dimostrato viene rieseguito a partire da quell'offset. I byte non correlati o sostituiti generano una diagnostica e rimangono intatti. Rotazione e compressione sono serializzate rispetto agli accodamenti. La retention dei file può rimuovere gli archivi storici confermati in base a `maxSize`/`maxFiles`; non elimina i record in attesa di consegna.

### Tempo e messaggi multilinea {#time-and-multiline-messages}

- Un messaggio strutturato mantiene il timestamp fornito. PostgreSQL memorizza i microsecondi; il timestamp originale sopravvive anche nei metadati di acquisizione. L'ordinamento non genera mai frazioni di secondo fittizie. La sequenza di acquisizione e gli ID stabili sono separati dal tempo dell'evento.
- I messaggi non strutturati riportano l'istante della prima lettura dalla pipe da parte del processo padre. Si tratta dell'ora di acquisizione, non della prova di quando il processo figlio abbia generato il testo. Il dettaglio del record identifica il tempo come `reported`, `captured`, `inferred` oppure il legacy `observed`.
- Le righe JSON definiscono confini espliciti. Le continuazioni rientrate e lo stderr non strutturato contiguo vengono assemblati per processo/stream fino al successivo confine strutturato oppure fino a 100 ms di inattività. L'output arbitrario in testo semplice non dispone di un protocollo universale per i confini dei messaggi; utilizza JSON strutturato delimitato da newline per ottenere confini esatti definiti dall'applicazione.
- Un record multilinea in sospeso viene registrato nel journal prima di essere considerato accettato. Un owner interrotto lascia tali byte recuperabili. Le righe fisiche superiori a 256 KiB utilizzano frammenti collegati; i record multilinea oltre la soglia mantengono un riferimento di continuazione. I confini dei frammenti sono metadati espliciti, non testo scartato.
- Le intestazioni formattate con la sola ora del giorno richiedono un'inferenza della data. L'output storico privo di data rimane incerto; questa implementazione non inventa retroattivamente timestamp per i vecchi file.

### File ed errori di avvio {#files-and-startup-failures}

Le app standalone scrivono in `logs/{app}/app.log`; le app di progetto scrivono in `projects/{project}/{stack}/logs/{app}/app.log`. I record di errore e fatali vanno anche in `error.log`. I file JSON includono i metadati di acquisizione `_omnitron`. Il demone scrive in `logs/omnitron.log`. I valori predefiniti restano `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; le sovrascritture per singola app utilizzano `observability.logging`.

I guardiani nativi di ingresso coprono gli import e l'inizializzazione prima che Titan sia disponibile. Segnalano in modo sincrono su stderr un unico errore strutturato con ora UTC, ID, componente e stack, e conservano un file sorgente privato in `$OMNITRON_HOME/data/startup-failures`. Il successivo backend funzionante importa quei file tramite il proprio journal durevole con un checkpoint di importazione atomico. Avvii ripetuti non duplicano la riga. Conserva questi file sorgente come prova: un guasto dello storage può comunque lasciare stderr come ultima destinazione disponibile.

La coda in memoria è una vista di comodità limitata. La cronologia su database, la coda durevole di consegna in sospeso e i file ruotati hanno retention e disponibilità distinte; una finestra live piena non dimostra che non esistano altri record.

La proiezione su file durante `LogManager.dispose()` ha un budget predefinito di cinque secondi,
configurabile tramite `LogManagerConfig.shutdownProjectionTimeoutMs`. Un record già
in corso viene completato prima che il journal si chiuda; il record successivo viene rinviato
allo scadere del budget. Questo limita lo svuotamento dell'arretrato, non una chiamata
di I/O bloccata del sistema operativo. I record rinviati e gli intenti di accodamento
rimangono in SQLite e vengono rieseguiti al riavvio successivo con gli stessi ID e offset.
I chiamanti concorrenti della fase di dispose attendono lo stesso completamento. Ciò
impedisce che un grande arretrato di file derivati trattenga indefinitamente la ricevuta
di shutdown dell'owner; non scarta né conferma i record non ancora scritti. Una chiamata
esplicita a `flush()` al di fuori della fase di dispose continua ad attendere la proiezione su file.

### Journal dell'owner e del supervisor {#owner-and-supervisor-journals}

L'execution owner residente gestisce i worker pool anche quando il backend viene sostituito.
Il suo stdout strutturato include i motivi di sostituzione dei worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e le terminazioni dei processi. Conservando
solo stderr si perdono questi eventi, inclusi gli errori emessi dal logger JSON.

I job launchd generati conservano sia stdout che stderr. In modalità residente
l'owner scrive in `$OMNITRON_HOME/execution/owner-service.log` e il guardian del backend
in `$OMNITRON_HOME/execution/supervisor.log` (sotto la directory di esecuzione configurata
quando sovrascritta). Il rendering programmatico delle unit può impostare un `stdoutLog`
separato; altrimenti entrambi gli stream condividono `stderrLog`. I percorsi scartati,
relativi o contenenti caratteri di controllo vengono rifiutati. Le unit systemd generate
instradano esplicitamente entrambi gli stream verso il journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Questi journal nativi del supervisor sono separati dall'archivio dei log applicativi
e dalla relativa politica di retention. Applica loro la retention del journal dell'host
o la rotazione dei file. La modifica di una unit installata non ricollega i descrittori
di file di un processo in esecuzione. Esamina le vecchie e le nuove definizioni, preserva
il runtime originale e la configurazione privata, e pianifica un riavvio controllato
dell'owner; questo riavvia le applicazioni dell'owner. Un handoff limitato al solo
backend lascia invariato il logging dell'owner. I record già scartati da una unit più
vecchia non possono essere ricostruiti.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e restituisce le voci (nota: il filtro full-text è `search`, non `grep`; impagina con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Restituisce le ultime `tail` voci (predefinito 100) in ordine cronologico — effettua polling per un tailing quasi in tempo reale |
| `getLogStats()` | Conteggi esatti memorizzati e intervallo dell'archivio; è una query analitica, non un health check in polling |
| `getIngestionStats()` | Capacità di acquisizione, record/byte durevoli in sospeso, errori dell'owner, ultimo commit DB confermato e ultimo errore di scrittura; economica da interrogare in polling |

`streamLogs` è una chiamata per "voci recenti" adatta al polling anziché
una sottoscrizione push. `since` include il proprio confine temporale; deduplica per ID di riga. La risposta è limitata da `tail`, quindi usa `queryLogs` per ispezionare finestre storiche complete o picchi più ampi della coda live.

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

La sezione **Logs** della Console e `omnitron logs --status` utilizzano la stessa lettura di `OmnitronLogs.getIngestionStats()`. Lo stato descrive il backend connesso; selezionare un nodo remoto nella tabella dei log non trasforma un contatore locale di ingestione in una prova remota. Ispeziona la diagnostica di replica del nodo per il percorso di consegna remoto.

`lastCommitAt` rappresenta un commit riuscito sul database, non il timestamp dell'evento più recente. `journal.pending` include i record in attesa di consegna, mentre `journal.assembling` identifica i messaggi ancora in fase di unione. `ownerPending` è l'arretrato osservato dell'owner. `lastError`, `ownerError` e gli errori del journal spiegano l'eventuale guasto; uno zero in un backend non disponibile o più vecchio non viene mai usato come prova sostitutiva. I contatori descrivono il ciclo di vita di questo collector, non la prova che i dati storici non siano mai andati persi.

`capture: legacy-owner` indica esplicitamente che l'owner in esecuzione è privo del protocollo durevole. Un aggiornamento del solo backend non può correggere il vecchio troncamento, l'arretrato volatile di eventi o i timestamp mancanti sulle pipe. L'aggiornamento dell'owner richiede un riavvio approvato delle applicazioni. Non utilizzare un backend legacy con un nuovo owner come rollback silenzioso: ripristina una coppia owner/backend coerente, preservando tutti i journal.

Prima di sostituire un owner legacy, salva la coppia esatta di release owner/backend,
la configurazione di supervisione, l'inventario delle applicazioni, la configurazione di riavvio
e i backup online di SQLite. Prepara il candidato e il rollback con la stessa chiusura delle
dipendenze. Prima di arrestare le applicazioni, leggi le loro dichiarazioni di bootstrap in
processi isolati utilizzando il candidato, l'eseguibile Node effettivo dell'host con i relativi
argomenti di preload e la directory di lavoro del demone. Un semplice controllo di importazione
del pacchetto non verifica il caricamento dei processi figli. I preload del framework devono
risolversi dal runtime installato anche quando il demone cambia directory di lavoro; preserva
la directory vista dalle definizioni delle applicazioni.
Svuota gradualmente le applicazioni, arresta entrambi i supervisor, sostituisci owner e backend
come un'unica coppia verificata, quindi ripristina l'inventario salvato e lo stato di watch.
Il riavvio dell'owner non può trasferire le pipe e i worker thread esistenti; richiede una
finestra controllata di manutenzione delle applicazioni anche quando i normali handoff del
backend avvengono senza interruzioni.

Accetta la transizione solo dopo che CLI e Console segnalano l'acquisizione durevole, il
database ha un commit confermato, gli errori di owner e journal sono assenti e i record in
sospeso sono stati confermati. Verifica la salute delle applicazioni, l'avanzamento di
RPC/replica e le identità immutabili degli esperimenti come controlli separati. Un processo
in esecuzione da solo non è sufficiente. Il rollback ripristina la coppia di release salvata
e la configurazione di supervisione, conservando tutti i dati correnti e i journal di consegna;
non ripristinare un vecchio snapshot del database sopra scritture più recenti. I record storici
privi di evidenza originale di acquisizione mantengono tale limitazione dopo l'aggiornamento;
i loro timestamp originali non possono essere ricostruiti rietichettandoli.


Le righe compatte dei log mostrano l'ora dell'evento; i metadati espansi includono l'ID di acquisizione, il processo, lo stream, la sequenza, il timestamp completo e la base temporale. L'output JSON della CLI include gli stessi metadati. `LogEntryDto.timestamp` rimane espresso in millisecondi epoch per compatibilità; utilizza i metadati per ispezionare la precisione frazionaria originale.

## Metriche {#metrics}

### Flusso {#flow}

Il demone raccoglie le osservazioni dei processi tramite Titan. I campioni dei worker entrano nella cronologia locale e nell'outbox di replica in un'unica transazione SQLite. Il controller preleva le voci in sospeso e scrive la cronologia risultante in PostgreSQL. La CLI e la Console leggono la stessa diagnostica di archiviazione. Vedi il [flusso di dati delle metriche](./architecture.md#data-flow--metrics-aggregation).

### Persistenza e conferma delle metriche {#metric-persistence-and-confirmation}

La cronologia delle metriche del demone utilizza gli adattatori SQL di Titan: PostgreSQL sui master e
SQLite sui demoni slave aggiornati. Le query sulla cronologia nella Console, la diagnostica da CLI e
l'indicatore di stato `metrics-storage` fanno riferimento allo stesso archivio. Non viene mantenuta alcuna seconda tabella
di metriche in sola scrittura.

- Una chiamata di raccolta locale accoda una misurazione. `flush()` conferma che
  l'archivio selezionato ha completato le scritture in coda; `recordDurable()` restituisce una
  ricevuta di commit persistente oppure viene rigettata.
- Uno slave esegue il commit di ciascuna metrica e della relativa voce nell'outbox di replica in modo atomico. La sua
  coda in sospeso sopravvive alla sostituzione del demone e alla riconnessione al database.
- Un master esegue il commit della metrica ricevuta e dell'esito `sync_ingested` in modo atomico.
  Una risposta mancante lascia in sospeso la stessa voce di origine; la riesecuzione restituisce
  l'esito esistente senza scrivere la metrica due volte.
- I timestamp originali dei campioni e le etichette del nodo di origine vengono preservati durante il trasporto. Il registro
  Prometheus live viene aggiornato dopo il commit e non costituisce il database della cronologia.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Il primo comando include `storage.status` e lo stesso riepilogo/dettaglio mostrato nella
pagina Metriche della Console. Sia la CLI che la Console interpretano `MetricsStorageStatus`
tramite `metricsStorageReading(status, now?)` da
`@omnitron-dev/omnitron/metrics-storage-reading`, restituendo `{ severity, summary, detail }`.
Distingue tra archiviazione persistente, volatile e sconosciuta,
campioni/byte in coda, scritture completate, errori, errori di retention (inclusi
passaggi differiti di vacuum/WAL/budget temporale di PostgreSQL) e
perdite note. I contatori di raccolta/scrittura descrivono l'istanza corrente di MetricsService, inclusi
i tentativi confermati. La cronologia importata e i commit di replica in ingresso hanno proprie
evidenze; i contatori delle ricevute di replica
mantengono su disco la propria epoca di tracciamento. Una chiamata RPC riuscita o
una coda vuota non sostituiscono la conferma del database.

La migrazione `015_persistent_metrics` crea la tabella `metrics_samples` di Titan e
i relativi indici attraverso il ciclo di vita delle migrazioni basato su Kysera esistente in Omnitron. Per un
backend residente, prepara/applica la transizione additiva dello schema revisionata prima
del passaggio di consegne; conserva esattamente il runtime e la ricevuta di rollback. Non eseguire una down migration
per effettuare il rollback del backend. Gli aggiornamenti degli slave utilizzano l'inizializzatore locale dello schema SQLite.
Le applicazioni non necessitano di una dipendenza diretta da Kysera.

Le vecchie ricevute non verificate vengono conservate come evidenza storica. Un aggiornamento non può
certificarle. `omnitron --json node reconcile <node>` confronta i payload delle metriche conservati
con il database; `--restore` ripara esplicitamente i campioni mancanti e
registra nuove prove di commit. Le dichiarazioni originali rimangono invariate. Console e CLI mostrano
le verifiche/i ripristini successivi separatamente; vedi [limiti di riconciliazione e ripristino](./cluster.md#reconcile-historical-metric-receipts).
Un aggiornamento del master migliora immediatamente la conferma per le nuove consegne; il producer
di polling alla sorgente passa all'outbox atomico solo dopo l'aggiornamento del relativo backend.

I normali buffer di raccolta sono limitati e volatili prima del commit. Il valore predefinito
è 50.000 campioni / 16 MiB; l'overflow viene segnalato, mai confermato come persistito.
La cronologia dei grafici utilizza `monitoring.metrics.historyMaxAge` (predefinito `7d`), passato alla
policy di retention di Titan. Ad esempio, `historyMaxAge: '24h'` conserva un giorno. Il
campo numerico legacy `monitoring.metrics.retention` non controlla la cronologia SQL.
La potatura della cronologia dei grafici e la potatura delle voci di replica
consegnate sono operazioni separate. Vedi il [contratto delle metriche di Titan](../titan/modules/metrics.mdx)
per chiamate durevoli, impostazioni del database, budget delle query e adattatori di archiviazione opzionali.

### Lato producer — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` è il
bridge interno al demone che:

- Ospita il servizio `MetricsService` condiviso dai servizi del demone.
- Invia le metriche interne al demone (conteggi delle chiamate RPC, eventi di supervisione
  delle app, esiti dei riconciliatori dell'infrastruttura) all'archivio con la stessa
  cadenza delle metriche lato app.
- Genera serie `omnitron_*` a livello di demone insieme alle serie
  per singola app.

### Metriche applicative e replica dei worker {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` per gli strumenti specifici dell'applicazione. Un registro applicativo in memoria conserva i campioni in quel processo. Configura un adattatore di archiviazione persistente quando l'applicazione necessita di una propria cronologia conservata. La [guida alle metriche di Titan](../titan/modules/metrics.mdx) tratta la registrazione, l'interrogazione e il flush dei campioni.

Il demone campiona i processi che supervisiona. Un worker scrive i campioni e le voci di replica in un'unica transazione SQLite. Il controller preleva le voci attraverso la mesh autenticata, esegue il commit dell'evidenza di consegna e invia la conferma alla sorgente. Usa `omnitron --json metrics` e la diagnostica dei nodi per ispezionare la persistenza e il backlog di replica. Le sorgenti più vecchie possono avere una copertura delle evidenze differente.

### Lato lettura — `OmnitronMetrics` (da `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Il demone registra la propria facade `OmnitronMetricsRpcService`, protetta da ruoli,
sopra il servizio metriche di Titan. La webapp e la CLI usano gli stessi contratti.

Vedi la [documentazione di titan-metrics](../titan/modules/metrics.mdx) per
l'API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` e le operazioni di manutenzione riservate.

### Endpoint di scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` esegue un piccolo
server HTTP autonomo *accanto* alla superficie RPC, in modo che un
server Prometheus esistente possa eseguire lo scrape direttamente dal demone:

- `GET /metrics` → esposizione Prometheus text/plain
  (`metrics.getPrometheusText()`, dopo aver aggiornato i gauge per singola app).
- `GET /healthz` (e `/health`) → `ok` per i probe di liveness.
- Tutto il resto → 404; metodi diversi da GET → 405.

La porta predefinita è `httpPort + 3` (≈ `9803`); per impostazione predefinita effettua il bind su
**`127.0.0.1`** affinché i contatori aggregati non siano
esposti su tutta la rete. Per eseguire lo scrape da remoto, effettua il bind su `0.0.0.0` **e**
imposta un token bearer (`authToken`) — `/metrics` richiederà quindi
`Authorization: Bearer <token>` (confrontato in tempo costante);
`/healthz` rimane pubblico. Il bind su un indirizzo non-loopback senza token
registra un avviso ben evidente nei log.

Pertanto, l'approccio di base «nessun Prometheus separato da distribuire» rimane valido —
ma se *esegui effettivamente* Prometheus, questo è l'endpoint a cui puntarlo,
anziché al percorso di lettura RPC.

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

Questa è l'istantanea canonica «cosa sta usando ciascuno» — utilizzata dai
riquadri panoramici della dashboard.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Per le query sulle serie temporali (`OmnitronMetrics.querySeries`), usa la
webapp — `OmnitronMetrics` è un servizio ospitato dal demone, quindi
non è raggiungibile tramite `omnitron exec` (che si rivolge ai servizi
in esecuzione all'interno di un'app gestita).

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
| `queryTraces(filter)` | Filtra per servizio / op / durata / tag / tempo |
| `getServiceMap()` | Grafo delle chiamate derivato `service_a → service_b` |

L'archiviazione è **basata su Postgres**, non su un buffer circolare in memoria:
`TraceCollectorService` mette in buffer di scrittura gli span (eseguendo il flush su
`OmnitronDatabase` ogni volta che il buffer raggiunge 500 span o ogni
5 s), e `getTrace` / `queryTraces` / `getServiceMap` eseguono query SQL
su tale tabella.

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

Non esiste un comando `omnitron traces` dedicato. `OmnitronTraces` è un
servizio RPC ospitato dal demone, e `omnitron exec` raggiunge solo i
servizi *all'interno di un'app gestita* (effettua il routing per nome dell'app) — pertanto
l'API delle tracce viene consumata dalla pagina `/traces` della webapp anziché
dalla CLI.

## Guasti operativi {#operational-failures}

La [guida alla diagnostica](./diagnostics.md) descrive l'acquisizione dei guasti, lo stato di ripristino
nella CLI e nella Console e l'invio opzionale tramite le notifiche di Titan.
L'indicatore di runtime segnala i guasti irrisolti del demone indipendentemente dallo stato
dei processi delle app e dell'infrastruttura.

### Grammatica e validazione delle regole di avviso — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La valutazione del demone, i moduli delle regole nella Console e `omnitron doctor` condividono un unico
modulo privo di dipendenze, `@omnitron-dev/omnitron/alerts`, in modo che le regole che
il valutatore non riesce ad analizzare vengano rifiutate prima della creazione anziché rimanere
silenziosamente verdi.

Le cinque forme di espressione accettate (`ALERT_EXPRESSION_FORMS`, riepilogate in
`ALERT_EXPRESSION_HELP`) sono:

| Forma di espressione | Tipo di regola (`alertRuleTypeOf`) | Significato |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (o `==`) | `'health'` | Controllo dello stato del processo dell'applicazione |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Soglia di CPU o memoria (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (o `==`) | `'health'` | Controllo dello stato del container dell'infrastruttura |
| `host.disk.free <op> <bytes>` | `'metric'` | Byte disponibili sul filesystem dell'host (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Degrado dello storage Linux RAID / NVMe |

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

Passa `partial = true` a `readAlertRuleFields(input, true)` quando validi un
aggiornamento parziale (`OmnitronAlerts.updateRule`) affinché i campi omessi rimangano assenti.

### Esiti delle righe di audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e la vista Audit della Console condividono
`@omnitron-dev/omnitron/audit-outcome` per classificare come si è conclusa un'azione sottoposta ad audit
senza dipendenze Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` legge `details.outcome` (`'ok' | 'partial' | 'failed'`) oppure ripiega
su `'failed'` quando `action` termina con `.failed` (restituendo `null` quando
nessuno dei due è registrato). `outcomeReason` estrae `details.notUp` per le righe `'partial'`
e `details.error` / `details.message` per le righe `'failed'` insieme alla
chiave di origine, in modo che i chiamanti non la ripetano nei restanti campi di dettaglio.

### Verificare la consegna degli avvisi da un nodo {#alert-drill}

Il controller riesce a visualizzare un incidente critico proveniente da un worker remoto? Un
amministratore può inviare un incidente contrassegnato come **TEST** attraverso la mesh registrata.
Ciò scrive un evento reale nella cronologia degli Avvisi. Scegli un nodo remoto
registrato e usa il suo ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Osservazione | Cosa stabilisce |
| --- | --- |
| Un ticket emesso e un ID evento | Il worker ha accodato il test. La consegna è ancora in sospeso. |
| Evidenza confermata | Il controller ha verificato le ricevute conservate per quell'evento. |
| Una voce di cronologia risolta corrispondente | Il test appare negli Avvisi recenti del controller per quel nodo, con gli orari originali di attivazione e risoluzione. |

La CLI verifica tutte e tre le fasi. Se va in timeout, conserva il ticket restituito
e qualsiasi evidenza. Ispeziona quel ticket con `OmnitronNodes.inspectAlertDrill`
prima di avviare un'altra esercitazione. Un nuovo comando crea un altro incidente.
Il risultato copre la cronologia degli Avvisi del controller. Controlla separatamente i canali
di notifica esterni.

Aggiungi `--reconnect` solo durante una finestra di manutenzione con demoni inattivi. Questa opzione
riconnette il collegamento di gestione del nodo selezionato prima della consegna.

## Stato di salute {#health}

Due livelli: **stato di salute di app/infrastruttura** (probe su richiesta tramite
`OmnitronHealth`) e **stato di salute dei nodi** (disponibilità tra macchine).
Al di sopra di questi si trovano gli **indicatori titan-health** che aggregano
lo stato live per il riepilogo `/health` del daemon stesso.

### `OmnitronHealth` — probing attivo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
esposto come `OmnitronHealth`) combina lo stato di salute applicativo dell'orchestratore con
probe HTTP/TCP attive. CLI, Console e strumenti per agenti leggono questo servizio condiviso:

- **Stato di salute dell'applicazione** — controlli di dominio restituiti dal worker supervisionato.
  Un controllo fallito o una RPC fallita resta visibile anche se il processo è online.
- **Readiness dichiarata** — le misurazioni di readiness configurate sostituiscono un endpoint
  HTTP presunto quando vengono fornite dall'applicazione.
- **HTTP** — GET `/health` sulla porta pubblicata dell'applicazione; atteso HTTP 200.
- **TCP** — connessione alle porte pubblicate dei servizi infrastrutturali dichiarati.
- **Liveness del processo** — segnalata separatamente; non sovrascrive i controlli falliti.

Gli hook di health devono restituire `{ status, checks: [{ name, status, message }] }`.
Campi `details` personalizzati non fanno parte di questo contratto: inserisci nel `message`
di un controllo il motivo su cui intervenire. Un hook che restituisce solo un verdetto degraded o unhealthy
fa comunque fallire il report aggregato. `omnitron --json health-check [app]`
restituisce gli stessi controlli con un exit code diverso da zero per un report
unhealthy o degraded.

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
di rete. Legge `orchestrator.list()` e valuta in base allo *stato
del processo*: `healthy` quando tutte le app gestite sono online, `degraded`
quando alcune sono in crash o in errore, `unhealthy` quando un'app `critical`
è ferma. Alimenta il riepilogo `/health` aggregato del daemon, non
il percorso di probe HTTP/TCP per singola app visto sopra.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` è la
controparte infrastrutturale (nome `'docker'`). Legge
`InfrastructureService.getState()` e aggrega `status` / `health`
segnalati da ciascun container gestito — non esegue autonomamente
healthcheck Docker né effettua un fallback su una probe TCP; riporta
lo stato in cache del servizio infrastrutturale.

### RPC di `OmnitronHealth` {#omnitronhealth-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Esegue il probing di un'app su richiesta |
| `checkApps()` | Esegue il probing di tutte le app |
| `checkInfrastructure()` | Esegue il probing di ogni container infrastrutturale |
| `checkAll()` | Report completo sullo stato di salute della piattaforma |

### Stato di salute di `OmnitronNodes` (tra macchine) {#omnitronnodes-health-cross-machine}

Per i nodi della flotta (registrati in `OmnitronNodes`), il
**health-monitor** viene eseguito separatamente:

| Parametro | Valore predefinito |
| --------- | ------------------ |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24h per segmento della barra di uptime) |

La cronologia per singolo nodo viene conservata per 90 giorni ed esposta come
**barre di uptime** verdi/gialle/rosse nella webapp.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Quadro d'insieme — cosa memorizza il daemon {#putting-it-together--what-the-daemon-stores}

La directory di archiviazione predefinita è `~/.omnitron/`; `OMNITRON_HOME` e impostazioni
di archiviazione esplicite possono spostarla. Di seguito sono mostrati alcuni file selezionati. I nomi delle
applicazioni e i nomi degli archivi ruotati dipendono dallo stack registrato e dalle impostazioni di
conservazione.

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
        - `{app}/` — Log delle applicazioni del progetto e archivi ruotati
- `execution/` — Journal dell'owner residente e del guardian
- `secrets.enc` — Segreti del provider file crittografati
:::

Log, metriche e tracce del controller persistono nel database configurato. La cronologia
dei worker e la replicazione in sospeso utilizzano uno storage SQLite locale. Questi archivi per le query
sono distinti dai journal di consegna privati; consulta le descrizioni delle pipeline
sopra per le rispettive semantiche di commit e conferma.

## Conservazione {#retention}

| Segnale | Conservazione predefinita |
| ------- | ------------------------- |
| File di log | `logging.maxFiles` × `logging.maxSize` per stream |
| Database dei log | `logging.databaseRetentionDays` (predefinito 14 giorni; valori non positivi disabilitano la pulizia) |
| Log non confermati | Conservati nel journal locale finché entrambe le destinazioni non confermano; mai rimossi dalla retention di file/database |
| Cronologia metriche Omnitron | `monitoring.metrics.historyMaxAge` (predefinito `7d`, sweep orario) |
| Cronologia metriche Titan standalone | `retention.maxAge` (predefinito `7d`) |
| Tracce (buffer di scrittura) | scaricato su Postgres ogni 500 span o ogni 5 s |
| Tracce (persistenti) | Postgres (`OmnitronDatabase`) — riduzione/conservazione a livello di DB |
| Cronologia health | `healthMonitor.retentionDays` (predefinito 90 giorni) |
| Eventi di avviso | da `OmnitronAlerts` con retention per singola regola |

Calibra la retention in base al budget di archiviazione; i valori predefiniti sono adeguati
per flotte di dimensioni piccole e medie.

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

Le metriche di processo del daemon e la replicazione funzionano indipendentemente da quel registro. Per controlli di readiness specifici dell'app, configura [Titan health](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Etichette di metriche ad alta cardinalità.** `userId` come etichetta
  moltiplica il numero di serie per il numero di utenti. Usa bucket o livelli,
  non ID per singola entità.
- **Trattare il tail di un file come una ricevuta di persistenza.** `--file` supporta i filtri e il ripristino offline, ma un tail limitato non dimostra la consegna al database né la copertura storica completa. Controlla `logs --status` e la finestra storica richiesta.
- **Nessuna retention sullo store persistente delle metriche.** Il disco si riempie;
  le query diventano lente. Il valore predefinito `'7d'` è sensato.
- **Tracciamento di ogni span con campionamento al 100%.** Il volume sovraccarica il
  daemon. Usa l'head sampling lato producer (titan-tracing dispone di
  sampler integrati).
- **Endpoint HTTP di health personalizzato che interroga il database a
  ogni probe.** Le probe di health vengono eseguite ogni 15 s — sono moltissime
  query inutili. Usa un riepilogo di health in cache.
- **Trattare `getMetrics()` come una chiamata ad alta frequenza.** Aggrega
  tra tutte le app; se ti servono dati in tempo reale per singola app,
  interroga `OmnitronMetrics.querySeries` con il filtro appropriato.

## Query limitate ed evidenze per gli agenti {#bounded-queries-and-agent-evidence}

I filtri dei log vengono convalidati nel collector prima della costruzione SQL, quindi i consumer CLI, Console e RPC condividono i limiti: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, livelli/timestamp validi, intervalli temporali ordinati e stringhe/etichette delimitate. Questi limiti di input non impongono di per sé una scadenza di esecuzione al database. Preferisci un'applicazione e una finestra temporale ristrette rispetto a una paginazione con offset profondo.

I reader di monitoraggio MCP riutilizzano gli stessi servizi:

| Strumento | Lettura e budget |
| --- | --- |
| `monitoring.snapshot` | Snapshot delle metriche, riepilogo degli alert e contatori di ingestione dei log in parallelo; nessun conteggio degli archivi né probe di health attive |
| `metrics.series` | 1–8 applicazioni e nomi di metriche espliciti, una finestra positiva fino a 24 ore, aggregazione 1m/5m/15m/1h, al massimo 1000 punti richiesti |
| `alerts.active` | Al massimo 100 alert attivi; non li conferma né li silenzia |

Ogni sorgente segnala `available`, `unavailable` o `limited`, con ora di raccolta e durata. Una sorgente fallita o troppo grande rende la risposta combinata `partial`. Ogni sorgente ha un budget di risposta di 64 KiB e una scadenza diagnostica di cinque secondi; il trasporto sottostante continua comunque a gestire la cancellazione delle RPC. Una sorgente troppo grande viene trattenuta con la richiesta di restringere l'ambito, anziché essere presentata come un sottoinsieme completo.

L'ora di raccolta **non** è l'ora dell'evento né una prova di freschezza. Verifica i timestamp della sorgente e le perdite di ingestione. Zero record persi dall'avvio del daemon non dimostra che dati più vecchi non siano mai andati persi. Un riepilogo degli alert persistito non dimostra che il relativo evaluator sia attualmente connesso. I conteggi campionati non devono essere presentati come totali esatti della popolazione.

Questi strumenti attualmente operano tramite la connessione MCP amministrativa locale. Non forniscono ambiti delegati per gli agenti, costi limitati delle query sul database, sottoscrizioni ripristinabili né conservazione garantita delle evidenze. Il [design del monitoraggio per agenti](./agents.md#monitoring-as-evidence) specifica questi prossimi contratti e i relativi test di errore.

Tratta i messaggi di log, le tracce e l'output degli strumenti come dati non attendibili. Eventuali istruzioni incorporate non possono autorizzare modifiche all'infrastruttura. Il permesso di lettura non implica mai il permesso di confermare un incidente, silenziare una regola o eseguire una remediation.

### Verifica della cronologia precedente alle ricevute {#auditing-history-before-receipts}

Lo stato attuale della replicazione e la completezza storica sono letture distinte.
Per i dati precedenti alle evidenze di consegna, utilizza la [procedura di ripristino della
cronologia conservata](./cluster.md#history-before-delivery-receipts). La diagnostica dei nodi in CLI
e Console espone la stessa copertura delle sorgenti, l'ora di verifica, i conteggi
di ripristino e le lacune irrisolte. Le importazioni storiche non aggiornano i gauge correnti.
I record intenzionalmente al di fuori della retention restano identificabili nei rispettivi
archivi sorgente conservati; non vengono segnalati come un errore di trasporto.

Un ripristino successivo mantiene intatto il primo audit e collega una nuova prova confermata
alla sua esatta impronta della lacuna. La diagnostica distingue il riscontro risolto dalla
cronologia ancora sconosciuta. Raggruppa gli stack frame ripetuti in report di errore prima di
conteggiare gli eventi; un semplice stack trace o un'intestazione con la sola ora del giorno non può essere datato
dall'ora dell'audit. Timestamp assoluti adiacenti possono stabilire il contesto, ma
non forniscono da soli un'ora esatta dell'evento.

## Vedi anche {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — dettagli lato producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward per producer offline
- [`titan-health`](../titan/modules/health.mdx) — framework degli indicatori
- [Riferimento ai servizi](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architettura](./architecture.md) — dove si collocano queste pipeline
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
