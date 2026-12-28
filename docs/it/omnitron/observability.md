---
sidebar_position: 10
id: "it/omnitron/observability"
slug: "/it/docs/omnitron/observability"
title: "Osservabilità"
description: "Come log, metriche, tracce e stato di salute fluiscono attraverso Omnitron."
locale: "it"
canonicalId: "omnitron/observability"
canonicalSha256: "607bba01059dd0bb"
---

# Osservabilità {#observability}

Le applicazioni supervisionate possono emettere log, metriche, tracce e segnali di stato di salute tramite Titan e Omnitron. I segnali disponibili dipendono dai moduli dell'applicazione, dalla strumentazione e dallo storage configurato. Un demone in esecuzione non implica una strumentazione completa. La configurazione di base non richiede un deployment separato di Prometheus, Loki o Tempo.

Questa pagina descrive queste pipeline end-to-end in modo da sapere su quale
parametro intervenire e quale storage ispezionare quando qualcosa va
storto.

Verificato rispetto a `apps/omnitron/src/{observability,monitoring,services}/`.

## Le quattro pipeline {#the-four-pipelines}

| Segnale | Responsabile | Storage | Esposizione |
| ------- | ------------ | ------- | ----------- |
| **Log** | Acquisizione Titan PM + `LogManager` + `LogCollectorService` | Journal di consegna SQLite privati; file per singola app; `logs` PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriche** | `MetricsBridge`, storage Titan e `OmnitronSync` | PostgreSQL sui controller, cronologia SQLite e outbox sui worker | CLI e Console interrogano `OmnitronMetrics` |
| **Tracce** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con buffer in scrittura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Stato di salute** | `OmnitronHealth` (probe app/infra) + monitor di salute `OmnitronNodes` (flotta) | finestra mobile nello state-store / cronologia del nodo | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM installa l'acquisizione dell'output prima dello stato di readiness, inclusi i worker sostituiti da un pool. Un lettore UTF-8 gestisce ogni pipe dall'avvio fino a EOF. Un'inizializzazione fallita non richiede l'esistenza di un `WorkerHandle` prima che l'output raggiunga lo storage. Stdout e stderr provenienti da istanze di processo diverse vengono assemblati separatamente. Lo stesso record canonico alimenta i file, il database e la replica.

I file di consegna locali sono `data/application-logs.sqlite` e `data/backend-logs.sqlite` nella directory di storage configurata per Omnitron. Utilizzano SQLite WAL con `synchronous=FULL` e permessi privati. I messaggi in sospeso e i record finalizzati sopravvivono alla sostituzione del processo. Ai log non confermati non viene applicata alcuna rimozione (eviction) a partire dai più vecchi. Il ripristino verifica l'identità di avvio dell'host e di avvio del processo del writer, non solo il suo PID. Riesamina periodicamente i record incompleti, in modo che un backend precedente che muore dopo il passaggio di consegne non li lasci bloccati fino a un altro riavvio. Se il ciclo di vita del writer originale non può essere verificato, quei byte rimangono in sospeso con una diagnostica esplicita; non vengono finalizzati finché un writer potrebbe ancora starli assemblando. Su macOS, tutti i lettori di processo usano l'UUID della sessione di boot e un timestamp di creazione acquisito esplicitamente in UTC. I timestamp legacy non conservavano il proprio fuso orario: una rappresentazione modificata o un'identità mista legacy/UTC non dimostra che il writer sia terminato. I suoi byte incompleti rimangono in sospeso finché non si osserva la terminazione nativa o un cambio verificato di boot dell'host. Se l'acquisizione non riesce a scrivere nel proprio journal, la pipe viene messa in pausa e lo stesso frame viene ritentato. Monitorare la disponibilità dello storage: la contropressione (backpressure) può infine bloccare un'applicazione che continua a scrivere su una pipe piena.

Una risposta del database viene confermata solo dopo il commit della transazione che la racchiude. La conferma PostgreSQL richiede `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e una tabella `logs` con logging (logged). SQLite persistente richiede WAL con `FULL`/`EXTRA`, oppure un rollback journal su disco con `EXTRA`. Le righe locali di uno slave e l'outbox di replica condividono un'unica transazione. I tentativi successivi mantengono gli ID originali; eventuali contenuti in conflitto sotto un ID esistente vengono conservati e segnalati, mai sovrascritti.

Gli errori del database e dell'outbox utilizzano il formattatore diagnostico limitato di Titan, inclusi gli errori di connessione sottostanti di un `AggregateError` con messaggio vuoto. I formati comuni di credenziali vengono oscurati. Una conferma fallita rifiuta lo svuotamento corrente e conserva gli stessi record per un tentativo successivo; non entra immediatamente in ciclo durante la conferma da parte del proprietario o lo spegnimento. Lo stato di acquisizione della CLI e la Console utilizzano la stessa lettura e mostrano separatamente gli errori di acquisizione, del journal locale e del journal del proprietario. Un errore vuoto segnalato da un backend precedente rimane comunque un fallimento, con un avviso esplicito che i relativi dettagli non sono disponibili.

La proiezione su file ha una propria conferma. Prima di accodare, il journal registra l'identità del file e l'offset originale. Dopo un arresto anomalo, i byte completi corrispondenti vengono accettati una sola volta; un accodamento parziale dimostrato viene rieseguito a partire da quell'offset. Byte non correlati o sostituiti generano una diagnostica e rimangono intatti. Rotazione e compressione sono serializzate con gli accodamenti. La conservazione dei file può rimuovere gli archivi storici confermati in base a `maxSize`/`maxFiles`; non rimuove i record di consegna in sospeso.

### Orario e messaggi multiriga {#time-and-multiline-messages}

- Un messaggio strutturato mantiene il timestamp fornito. PostgreSQL memorizza i microsecondi; il timestamp originale sopravvive anche nei metadati di acquisizione. L'ordinamento non genera mai frazioni di secondo artificiali. La sequenza di acquisizione e gli ID stabili sono separati dall'orario dell'evento.
- I messaggi non strutturati riportano l'orario della prima lettura dalla pipe da parte del processo padre. Questo rappresenta l'orario di acquisizione, non la prova di quando il processo figlio abbia generato il testo. Il dettaglio del record identifica l'orario come `reported`, `captured`, `inferred` o legacy `observed`.
- Le righe JSON definiscono delimitazioni esplicite. Le continuazioni rientrate e lo stderr contiguo non strutturato vengono assemblati per processo/stream fino alla delimitazione strutturata successiva o a 100 ms di inattività. L'output arbitrario in testo semplice non dispone di un protocollo universale di delimitazione dei messaggi; utilizzare JSON strutturato delimitato da newline per ottenere delimitazioni esatte definite dall'applicazione.
- Un record multiriga in sospeso viene registrato nel journal prima di essere considerato accettato. Un proprietario interrotto lascia quei byte recuperabili. Le righe fisiche superiori a 256 KiB utilizzano frammenti collegati; i record multiriga fuori misura conservano un riferimento di continuazione. I confini dei frammenti sono metadati espliciti, non testo scartato.
- Le intestazioni formattate contenenti solo l'ora del giorno richiedono l'inferenza della data. L'output storico privo di data rimane incerto; questa implementazione non inventa retroattivamente timestamp per i vecchi file.

### File e errori di avvio {#files-and-startup-failures}

Le app standalone scrivono in `logs/{app}/app.log`; le app di progetto scrivono in `projects/{project}/{stack}/logs/{app}/app.log`. I record di errore e fatali vanno anche in `error.log`. I file JSON includono i metadati di acquisizione `_omnitron`. Il demone scrive in `logs/omnitron.log`. I valori predefiniti restano `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; le sovrascritture per singola app utilizzano `observability.logging`.

Le guardie di ingresso native coprono import e inizializzazione prima che Titan sia disponibile. Segnalano in modo sincrono un singolo errore strutturato con orario UTC, ID, componente e stack su stderr, e conservano un file sorgente privato in `$OMNITRON_HOME/data/startup-failures`. Il successivo backend funzionante importa tali file attraverso il proprio journal durevole con un checkpoint di importazione atomico. Avvii ripetuti non duplicano la riga. Conservare questi file sorgente come prova; un guasto dello storage può comunque lasciare stderr come destinazione finale disponibile.

La coda in memoria è una vista di comodo limitata. La cronologia del database, le consegne durevoli in sospeso e i file ruotati hanno criteri di conservazione e disponibilità distinti; una finestra live piena non costituisce prova che non esistano altri record.

La proiezione su file durante `LogManager.dispose()` dispone di un budget predefinito di cinque secondi,
configurabile tramite `LogManagerConfig.shutdownProjectionTimeoutMs`. Un record in corso
termina prima della chiusura del journal; il record successivo viene differito alla scadenza
del budget. Questo limita lo svuotamento dell'arretrato, non una chiamata I/O bloccata
del sistema operativo. I record differiti e gli intenti di accodamento rimangono in SQLite e vengono rieseguiti
al riavvio successivo con gli stessi ID e offset. I chiamanti concorrenti di dismissione attendono lo
stesso completamento. Questo impedisce a un vasto arretrato di file derivati di trattenere indefinitamente
la ricevuta di spegnimento del proprietario; non scarta né conferma record non scritti.
Un `flush()` esplicito al di fuori della dismissione continua ad attendere la proiezione su file.

### Journal dell'owner e del supervisor {#owner-and-supervisor-journals}

L'owner di esecuzione residente detiene i pool di worker anche quando il backend viene sostituito.
Il suo stdout strutturato include i motivi di sostituzione dei worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e le terminazioni dei processi. Conservare
solo stderr fa perdere questi eventi, inclusi gli errori emessi dal logger JSON.

I job launchd generati conservano sia stdout che stderr. In modalità residente
l'owner scrive in `$OMNITRON_HOME/execution/owner-service.log` e il guardian del backend
in `$OMNITRON_HOME/execution/supervisor.log` (nella directory di esecuzione
configurata, quando sovrascritta). Il rendering programmatico delle unit può impostare un
`stdoutLog` separato; altrimenti entrambi gli stream condividono `stderrLog`. I percorsi
scartati, relativi o contenenti caratteri di controllo vengono rifiutati. Le unit systemd generate
instradano esplicitamente entrambi gli stream verso il journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Questi journal nativi del supervisor sono separati dall'archivio dei log applicativi
e dalla relativa politica di retention. Applica a essi la retention del journal dell'host o la rotazione dei file.
La modifica di una unit installata non ricollega i descrittori di file di un processo in esecuzione.
Esamina la vecchia e la nuova definizione, preserva il runtime originale e la configurazione
privata, e pianifica un riavvio controllato dell'owner; ciò riavvia le applicazioni
dell'owner. Un passaggio di consegne del solo backend lascia invariato il logging dell'owner. I record
già scartati da una unit precedente non possono essere ricostruiti.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e restituisce le voci (nota: il filtro full-text è `search`, non `grep`; impagina con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Restituisce le ultime `tail` voci (predefinito 100) in ordine cronologico — esegui il polling per un tailing quasi in tempo reale |
| `getLogStats()` | Conteggi esatti archiviati e intervallo dell'archivio; è una query analitica, non un controllo di integrità tramite polling |
| `getIngestionStats()` | Capacità di cattura, record/byte durevoli in sospeso, errori dell'owner, ultimo commit DB confermato e ultimo errore di scrittura; economico per il polling |

`streamLogs` è una chiamata per «voci recenti» adatta al polling piuttosto che
una sottoscrizione push. `since` include il proprio limite temporale; deduplica tramite ID riga. La risposta è limitata da `tail`, quindi usa `queryLogs` per ispezionare finestre storiche complete o picchi più ampi della coda live.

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

La sezione **Logs** della Console e `omnitron logs --status` utilizzano la stessa lettura di `OmnitronLogs.getIngestionStats()`. I file stdout/stderr di avvio locale possono essere letti anche tramite `OmnitronLogs.readLocalLaunchLogs(...)`. Lo stato descrive il backend connesso; selezionare un nodo remoto nella tabella dei log non trasforma un contatore di ingestione locale in un'evidenza remota. Ispeziona la diagnostica di replica del nodo per il percorso di recapito remoto.

`lastCommitAt` indica un commit riuscito sul database, non il timestamp dell'evento più recente. `journal.pending` include i record in attesa di recapito e `journal.assembling` identifica i messaggi ancora in fase di assemblaggio. `ownerPending` è l'arretrato osservato sull'owner. `lastError`, `ownerError` e gli errori del journal spiegano i guasti; uno zero in un backend non disponibile o precedente non sostituisce mai un'evidenza. I contatori descrivono il ciclo di vita di questo collector, non la prova che i dati storici non siano mai andati persi.

`capture: legacy-owner` significa esplicitamente che l'owner in esecuzione non dispone del protocollo durevole. Un aggiornamento del solo backend non può riparare il vecchio troncamento, l'arretrato volatile degli eventi o i timestamp delle pipe mancanti. L'aggiornamento dell'owner richiede un riavvio approvato delle applicazioni. Non utilizzare un backend legacy con un nuovo owner come rollback silenzioso: ripristina una coppia owner/backend corrispondente, preservando tutti i journal.

Prima di sostituire un owner legacy, salva la coppia esatta di release owner/backend,
la configurazione di supervisione, l'inventario delle applicazioni, la configurazione di riavvio e i backup
SQLite online. Prepara il candidato e il rollback con la stessa chiusura delle dipendenze.
Prima di arrestare le applicazioni, leggi le rispettive dichiarazioni di bootstrap in processi isolati
utilizzando il candidato, l'eseguibile Node effettivo dell'host con i relativi argomenti di preload e
la directory di lavoro del demone. Un semplice controllo di importazione del pacchetto non esercita
il caricamento dei processi figli. I preload del framework devono risolversi dal runtime installato
anche quando il demone cambia la propria directory di lavoro; preserva la directory vista
dalle definizioni delle applicazioni.
Esegui il drain controllato delle applicazioni, arresta entrambi i supervisor, sostituisci l'owner e il backend
come un'unica coppia revisionata, quindi ripristina l'inventario salvato e lo stato di watch. Un riavvio
dell'owner non può trasferire pipe e worker thread esistenti; richiede una finestra di manutenzione
controllata delle applicazioni anche quando gli ordinari passaggi di consegne del backend sono trasparenti.

Accetta la transizione solo dopo che CLI e Console segnalano una cattura durevole, il database
ha un commit confermato, gli errori di owner/journal sono assenti e i record in sospeso risultano
confermati. Verifica lo stato di salute delle applicazioni, l'avanzamento RPC/di replica e le identità
immutabili degli esperimenti come controlli separati. Un processo in esecuzione da solo non è sufficiente.
Il rollback ripristina la coppia di release salvata e la configurazione di supervisione, mantenendo
tutti i dati correnti e i journal di recapito; non ripristinare un vecchio snapshot del database sopra
scritture più recenti. I record storici privi di evidenza di cattura originale mantengono tale
limitazione dopo l'aggiornamento; i loro timestamp originali non possono essere ricostruiti tramite
una rietichettatura.


Le righe compatte dei log mostrano l'ora dell'evento; i metadati espansi includono l'ID di cattura, il processo, lo stream, la sequenza, il timestamp completo e la base temporale. L'output JSON della CLI include gli stessi metadati. `LogEntryDto.timestamp` rimane espresso in millisecondi epoch per compatibilità; usa i metadati per ispezionare la precisione frazionaria originale.

## Metriche {#metrics}

### Flusso {#flow}

Il daemon raccoglie le osservazioni sui processi tramite Titan. I campioni dei worker entrano nella cronologia locale e nell'outbox di replica in un'unica transazione SQLite. Il controller preleva le voci in sospeso e scrive la cronologia risultante in PostgreSQL. CLI e Console leggono la stessa diagnostica di archiviazione. Vedi il [flusso dei dati delle metriche](./architecture.md#data-flow--metrics-aggregation).

### Persistenza e conferma delle metriche {#metric-persistence-and-confirmation}

La cronologia delle metriche del daemon utilizza gli adattatori SQL di Titan: PostgreSQL sui master e SQLite sui daemon slave aggiornati. Le query alla cronologia dalla Console, la diagnostica da CLI e l'indicatore di stato `metrics-storage` fanno riferimento a quello stesso archivio. Non viene mantenuta una seconda tabella delle metriche in sola scrittura.

- Una chiamata di raccolta locale accoda una misurazione. `flush()` conferma che lo storage selezionato ha completato le scritture in coda; `recordDurable()` restituisce una ricevuta di commit persistente oppure rifiuta.
- Uno slave esegue il commit atomico di ciascuna metrica e della relativa voce nell'outbox di replica. La sua coda in sospeso sopravvive alla sostituzione del daemon e alla riconnessione al database.
- Un master esegue il commit atomico della metrica ricevuta e dell'esito `sync_ingested`. Una risposta mancante lascia in sospeso la stessa voce sorgente; la riesecuzione restituisce l'esito esistente senza scrivere la metrica due volte.
- I timestamp originali dei campioni e le etichette del nodo sorgente sopravvivono al trasporto. Il registro Prometheus live viene aggiornato dopo il commit e non è il database della cronologia.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Il primo comando include `storage.status` e lo stesso riepilogo/dettaglio mostrato nella pagina Metrics della Console. Sia la CLI sia la Console interpretano `MetricsStorageStatus` tramite `metricsStorageReading(status, now?)` da `@omnitron-dev/omnitron/metrics-storage-reading`, che restituisce `{ severity, summary, detail }`. Distingue tra storage persistente, volatile e sconosciuto, campioni/byte in coda, scritture completate, errori, fallimenti di retention (inclusi i passaggi differiti di vacuum/WAL/time-budget su PostgreSQL) e perdite note. I contatori di raccolta/scrittura descrivono l'istanza corrente di MetricsService, inclusi i tentativi confermati. La cronologia importata e i commit di replica in ingresso hanno proprie evidenze; i contatori delle ricevute di replica mantengono la propria epoca di tracciamento su disco. Una chiamata RPC riuscita o una coda vuota non sostituiscono la conferma del database.

La migrazione `015_persistent_metrics` crea la tabella `metrics_samples` di Titan e i relativi indici tramite il ciclo di vita delle migrazioni esistente di Omnitron basato su Kysera. Per un backend residente, prepara/applica la transizione di schema additiva revisionata prima dell'handoff; conserva il runtime e la ricevuta di rollback esatti. Non eseguire una down migration per effettuare il rollback del backend. Gli aggiornamenti degli slave usano l'inizializzatore dello schema SQLite locale. Le applicazioni non hanno bisogno di una dipendenza diretta da Kysera.

Le vecchie ricevute non verificate vengono conservate come evidenza storica. Un aggiornamento non può certificarle. `omnitron --json node reconcile <node>` confronta i payload delle metriche conservati con il database; `--restore` ripara esplicitamente i campioni mancanti e registra nuove prove di commit. Le dichiarazioni originali rimangono invariate. Console e CLI mostrano separatamente le verifiche/i ripristini successivi; vedi [limiti di riconciliazione e ripristino](./cluster.md#reconcile-historical-metric-receipts). Un aggiornamento del master migliora immediatamente la conferma per le nuove consegne; il producer di polling sorgente passa all'outbox atomico solo dopo l'aggiornamento del proprio backend.

I normali buffer di raccolta sono limitati e volatili prima del commit. Il valore predefinito è 50.000 campioni / 16 MiB; l'overflow viene segnalato e mai confermato come persistito. La cronologia dei grafici utilizza `monitoring.metrics.historyMaxAge` (predefinito `7d`), passato alla policy di retention di Titan. Ad esempio, `historyMaxAge: '24h'` conserva un giorno. Il campo numerico legacy `monitoring.metrics.retention` non controlla la cronologia SQL. La potatura della cronologia dei grafici e la potatura delle voci di replica consegnate sono operazioni separate. Vedi il [contratto delle metriche di Titan](../titan/modules/metrics.mdx) per chiamate durevoli, impostazioni del database, budget delle query e adattatori di archiviazione opzionali.

### Lato producer — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` è il bridge interno al daemon che:

- Ospita il `MetricsService` condiviso dai servizi del daemon.
- Invia le metriche interne del daemon (conteggi delle chiamate RPC, eventi di supervisione delle app, esiti del riconciliatore dell'infrastruttura) allo storage con la stessa cadenza delle metriche lato app.
- Genera serie `omnitron_*` a livello di daemon insieme alle serie per singola app.

### Metriche applicative e replica dei worker {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` per gli strumenti specifici dell'applicazione. Un registro applicativo in-memory conserva i campioni in quel processo. Configura un adattatore di archiviazione persistente quando l'applicazione necessita di una propria cronologia conservata. La [guida alle metriche di Titan](../titan/modules/metrics.mdx) tratta registrazione, interrogazione e flush dei campioni.

Il daemon campiona i processi che supervisiona. Un worker scrive campioni e voci di replica in un'unica transazione SQLite. Il controller preleva le voci tramite la mesh autenticata, esegue il commit delle evidenze di consegna e invia conferma alla sorgente. Usa `omnitron --json metrics` e la diagnostica dei nodi per ispezionare la persistenza e il backlog di replica. Sorgenti più vecchie possono avere una copertura delle evidenze diversa.

### Lato lettura — `OmnitronMetrics` (da `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Il daemon registra la propria facciata `OmnitronMetricsRpcService`, protetta dai ruoli, sopra il servizio metriche di Titan. La webapp e la CLI usano gli stessi contratti.

Vedi la [documentazione di titan-metrics](../titan/modules/metrics.mdx) per l'API completa — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` e le operazioni di manutenzione con restrizioni.

### Endpoint di scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` esegue un piccolo server HTTP standalone *accanto* alla superficie RPC, così un'istanza Prometheus esistente può effettuare direttamente lo scrape del daemon:

- `GET /metrics` → esposizione Prometheus text/plain (`metrics.getPrometheusText()`, dopo aver aggiornato i gauge per app).
- `GET /healthz` (e `/health`) → `ok` per i probe di liveness.
- Tutto il resto → 404; metodi diversi da GET → 405.

La porta predefinita è `httpPort + 3` (≈ `9803`); effettua il bind su **`127.0.0.1` per impostazione predefinita** in modo che i contatori aggregati non siano esposti sull'intera rete. Per eseguire lo scrape da remoto, effettua il bind su `0.0.0.0` **e** imposta un bearer token (`authToken`) — `/metrics` richiederà quindi `Authorization: Bearer <token>` (confrontato a tempo costante); `/healthz` resta pubblico. Il bind su un indirizzo non-loopback senza token registra un avviso evidente nei log.

Quindi la baseline "nessun Prometheus separato da distribuire" rimane valida — ma se *esegui* effettivamente Prometheus, questo è l'endpoint verso cui puntarlo, anziché il percorso di lettura RPC.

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

Questo è lo snapshot canonico di "cosa stanno usando tutti" — utilizzato dai riquadri di riepilogo della dashboard.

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
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / tempo |
| `getServiceMap()` | Grafo delle chiamate derivato `service_a → service_b` |

Lo storage è **basato su Postgres**, non un ring buffer in memoria: `TraceCollectorService` bufferizza in scrittura gli span (effettuando il flush su `OmnitronDatabase` ogni volta che il buffer raggiunge 500 span o ogni 5 s), e `getTrace` / `queryTraces` / `getServiceMap` eseguono query SQL su quella tabella.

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

Nessun comando `omnitron traces` dedicato. `OmnitronTraces` è un servizio RPC ospitato dal daemon, e `omnitron exec` raggiunge solo i servizi *all'interno di un'app gestita* (effettua il routing per nome app) — quindi l'API delle tracce viene consumata dalla pagina `/traces` della webapp anziché dalla CLI.

## Guasti operativi {#operational-failures}

La [guida alla diagnostica](./diagnostics.md) descrive l'acquisizione dei guasti, lo stato di ripristino in CLI e Console e la consegna opzionale tramite notifiche di Titan. L'indicatore di runtime segnala i guasti irrisolti del daemon indipendentemente dallo stato di salute dei processi app e dell'infrastruttura.

### Grammatica e validazione delle regole di allerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La valutazione del daemon, i moduli delle regole nella Console e `omnitron doctor` condividono un unico modulo privo di dipendenze, `@omnitron-dev/omnitron/alerts`, così le regole che il valutatore non riesce ad analizzare vengono rifiutate prima della creazione invece di restare silenziosamente verdi.

Le cinque forme di espressione accettate (`ALERT_EXPRESSION_FORMS`, riassunte in `ALERT_EXPRESSION_HELP`) sono:

| Forma di espressione | Tipo di regola (`alertRuleTypeOf`) | Significato |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (o `==`) | `'health'` | Controllo dello stato del processo dell'applicazione |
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

Passa `partial = true` a `readAlertRuleFields(input, true)` quando validi un aggiornamento parziale (`OmnitronAlerts.updateRule`) in modo che i campi omessi restino assenti. `@omnitron-dev/omnitron/alerts` esporta anche `ALERT_QUERY_LIMIT`, il limite condiviso utilizzato dalle query sugli elenchi di allerta tra daemon e Console. Gli aggiornamenti e le eliminazioni delle regole accettano un parametro opzionale `expectedRevision` (`AlertRuleTarget`) per proteggere da modifiche concorrenti, mentre `getActiveAlerts({ inboxFor })` e `markNotificationsRead({ inboxFor, ids })` sincronizzano le conferme di lettura private.

### Esiti delle righe di audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e la vista Audit della Console condividono `@omnitron-dev/omnitron/audit-outcome` per classificare come si è conclusa un'azione sottoposta ad audit senza dipendenze da Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` legge `details.outcome` (`'ok' | 'partial' | 'failed'`) oppure ricade su `'failed'` quando `action` termina con `.failed` (restituendo `null` quando nessuno dei due è registrato). `outcomeReason` estrae `details.notUp` per le righe `'partial'` e `details.error` / `details.message` per le righe `'failed'` insieme alla chiave sorgente, così i chiamanti non la ripetono nei restanti campi di dettaglio.

### Verificare la consegna degli avvisi da un nodo {#alert-drill}

Il controller riesce a visualizzare un incidente critico proveniente da un worker remoto? Un amministratore può inviare un incidente contrassegnato come **TEST** attraverso la mesh registrata. Questo scrive un evento reale nella cronologia degli avvisi (Alerts). Scegli un nodo remoto registrato e utilizza il suo ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Osservazione | Cosa dimostra |
| --- | --- |
| Un ticket emesso e un ID evento | Il worker ha accodato il test. La consegna è ancora in sospeso. |
| Evidenza confermata | Il controller ha verificato le ricevute conservate per quell'evento. |
| Una voce corrispondente risolta nella cronologia | Il test compare negli avvisi recenti del controller per quel nodo, con i timestamp originali di attivazione e risoluzione. |

La CLI verifica tutte e tre le fasi. Se scade il timeout, conserva il ticket restituito e qualsiasi evidenza. Ispeziona quel ticket con `OmnitronNodes.inspectAlertDrill` prima di avviare un'altra esercitazione. Un nuovo comando crea un altro incidente. Il risultato riguarda la cronologia Alerts del controller. Verifica separatamente i canali di notifica esterni.

Aggiungi `--reconnect` solo durante una finestra di manutenzione con daemon inattivi. Questa opzione riconnette il collegamento di gestione del nodo selezionato prima della consegna.

## Stato di salute {#health}

Due livelli: **stato di salute di app/infrastruttura** (probe su richiesta tramite
`OmnitronHealth`) e **stato di salute dei nodi** (disponibilità
cross-macchina). Al di sopra di questi operano gli **indicatori
titan-health**, che aggregano lo stato in tempo reale per il riepilogo
`/health` del demone stesso.

### `OmnitronHealth` — probing attivo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
esposto come `OmnitronHealth`) combina lo stato di salute dell'applicazione rilevato dall'orchestratore con
probe attivi HTTP/TCP. CLI, Console e strumenti degli agenti leggono questo servizio condiviso:

- **Stato di salute dell'applicazione** — controlli di dominio restituiti dal worker supervisionato.
  Un controllo fallito o una RPC fallita rimane visibile anche se il processo è online.
- **Readiness dichiarata** — le misurazioni di readiness configurate sostituiscono un endpoint
  HTTP presunto quando vengono fornite dall'applicazione.
- **HTTP** — GET `/health` sulla porta pubblicata dell'applicazione; atteso HTTP 200.
- **TCP** — connessione alle porte pubblicate dei servizi di infrastruttura dichiarati.
- **Liveness del processo** — segnalata separatamente; non sovrascrive i controlli falliti.

Gli hook di health devono restituire `{ status, checks: [{ name, status, message }] }`.
I campi `details` personalizzati non fanno parte di questo contratto: inserisci la motivazione operativa
nel campo `message` del controllo. Un hook che restituisce soltanto un verdetto `degraded` o `unhealthy`
fa comunque fallire il report aggregato. `omnitron --json health-check [app]`
restituisce gli stessi controlli con un exit code diverso da zero in caso di report
`unhealthy` o `degraded`.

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
indicatore titan-health (nome `'apps'`) — **non** un prober di
rete. Legge `orchestrator.list()` e valuta in base allo *stato del
processo*: `healthy` quando tutte le app gestite sono online, `degraded`
quando alcune sono in crash o in errore, `unhealthy` quando un'app `critical`
è down. Alimenta il riepilogo `/health` aggregato del demone, non
il percorso dei probe HTTP/TCP per singola app descritto sopra.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` è la
controparte per l'infrastruttura (nome `'docker'`). Legge
`InfrastructureService.getState()` e aggrega `status` / `health`
segnalati da ciascun container gestito — non esegue direttamente
healthcheck Docker né ricorre a un probe TCP di fallback; riporta
lo stato in cache del servizio infrastrutturale.

### RPC di `OmnitronHealth` {#omnitronhealth-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Esegue il probe di un'app su richiesta |
| `checkApps()` | Esegue il probe di ogni app |
| `checkInfrastructure()` | Esegue il probe di ogni container infrastrutturale |
| `checkAll()` | Report completo sullo stato di salute della piattaforma |

### Stato di salute di `OmnitronNodes` (cross-macchina) {#omnitronnodes-health-cross-machine}

Per i nodi della flotta (registrati in `OmnitronNodes`), l'**health-monitor**
viene eseguito separatamente:

| Parametro | Predefinito |
| --------- | ----------- |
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

La cronologia per singolo nodo viene conservata per 90 giorni ed esposta come
**barre di uptime** verdi/gialle/rosse nella webapp.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Visione d'insieme — cosa memorizza il demone {#putting-it-together--what-the-daemon-stores}

La directory di archiviazione predefinita è `~/.omnitron/`; `OMNITRON_HOME` e le impostazioni
esplicite di storage possono spostarla. Di seguito sono mostrati i file principali. I nomi delle
applicazioni e degli archivi ruotati dipendono dallo stack registrato e dalle impostazioni di
retention.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri locali, vault dei segreti cifrato (`state_kv`), intento e stato di esecuzione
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
- `execution/` — Journal del resident owner e del guardian
- `secrets.enc` — File legacy di importazione one-shot (migrato in `daemon-state.db` e rimosso al primo caricamento)
:::

Log, metriche e tracce del controller vengono persistiti nel relativo database configurato. La cronologia
del worker e la replica in sospeso utilizzano uno storage SQLite locale. Questi archivi interrogabili
sono distinti dai journal privati di consegna; consulta le descrizioni delle pipeline
qui sopra per la relativa semantica di commit e conferma (acknowledgment).

## Retention {#retention}

| Segnale | Retention predefinita |
| ------- | ---------------------- |
| File di log | `logging.maxFiles` × `logging.maxSize` per flusso |
| Database dei log | `logging.databaseRetentionDays` (predefinito 14 giorni; valori non positivi disabilitano la pulizia) |
| Log non confermati | Conservati nel journal locale finché entrambe le destinazioni non confermano; mai rimossi dalla retention di file o database |
| Cronologia metriche Omnitron | `monitoring.metrics.historyMaxAge` (predefinito `7d`, scansione oraria) |
| Cronologia metriche Titan standalone | `retention.maxAge` (predefinito `7d`) |
| Tracce (buffer di scrittura) | scaricate su Postgres ogni 500 span o ogni 5 s |
| Tracce (persistenti) | Postgres (`OmnitronDatabase`) — trimming/retention a livello di DB |
| Cronologia health | `healthMonitor.retentionDays` (predefinito 90 giorni) |
| Eventi di alert | da `OmnitronAlerts` per singola regola |

Regola la retention in base al budget di storage; i valori predefiniti sono adeguati
per flotte di piccole e medie dimensioni.

## Collegare la telemetria dalle tue applicazioni {#wiring-telemetry-from-your-apps}

Lo stdout e lo stderr di un'applicazione supervisionata raggiungono già la cattura dei log dell'owner. Per aggiungere metriche specifiche dell'applicazione, registra il modulo delle metriche e scegli lo storage in base alla retention richiesta. Questo esempio utilizza un registry locale al processo.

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

Le metriche del processo del demone e la replica funzionano indipendentemente da tale registry. Per controlli di readiness specifici dell'app, configura [Titan health](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Etichette delle metriche ad alta cardinalità.** Usare `userId` come etichetta
  moltiplica il numero di serie per il numero di utenti. Usa bucket o tier,
  non ID per singola entità.
- **Trattare un tail su file come ricevuta di persistenza.** `--file` supporta i filtri e il ripristino offline, ma un tail limitato non dimostra l'avvenuta consegna al database né la copertura storica completa. Controlla `logs --status` e la finestra storica richiesta.
- **Nessuna retention sullo store persistente delle metriche.** Il disco si riempie e
  le query rallentano. Il valore predefinito `'7d'` è adeguato.
- **Tracciare ogni span con campionamento al 100%.** Il volume satura il
  demone. Usa il campionamento in testa (head sampling) lato producer (`titan-tracing` include
  sampler integrati).
- **Endpoint HTTP di health personalizzato che interroga il database a
  ogni probe.** I probe di health vengono eseguiti ogni 15 s — sono moltissime
  query inutili. Usa un riepilogo di health in cache.
- **Trattare `getMetrics()` come una chiamata ad alta frequenza.** Aggrega
  tra più app; se ti servono dati in tempo reale per singola app,
  interroga `OmnitronMetrics.querySeries` con il filtro appropriato.

## Query limitate ed evidenze per gli agenti {#bounded-queries-and-agent-evidence}

I filtri dei log vengono validati nel collector prima della costruzione della query SQL, quindi CLI, Console e consumer RPC condividono gli stessi limiti: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, livelli/timestamp validi, intervalli temporali ordinati e stringhe/etichette con lunghezza limitata. Questi limiti sugli input non impongono di per sé un timeout di esecuzione sul database. Preferisci un filtro ristretto per applicazione e finestra temporale rispetto a una paginazione con offset elevati.

I reader di monitoraggio MCP riutilizzano gli stessi servizi:

| Strumento | Lettura e budget |
| --- | --- |
| `monitoring.snapshot` | Snapshot delle metriche, riepilogo degli alert e contatori di ingestione dei log in parallelo; nessun conteggio degli archivi né probe di health attivi |
| `metrics.series` | Da 1 a 8 applicazioni e nomi di metriche espliciti, una finestra positiva fino a 24 ore, aggregazione 1m/5m/15m/1h, al massimo 1000 punti richiesti |
| `alerts.active` | Al massimo 100 alert attivi; non li conferma (acknowledge) né li silenzia |

Ogni sorgente segnala `available`, `unavailable` o `limited`, insieme all'istante di raccolta e alla durata. Una sorgente fallita o fuori dimensione rende la risposta combinata `partial`. Ogni sorgente ha un budget di risposta di 64 KiB e una scadenza diagnostica di cinque secondi; il trasporto sottostante continua a gestire la cancellazione delle RPC. Una sorgente che supera la dimensione viene trattenuta con la richiesta di restringere l'ambito, anziché essere presentata come un sottoinsieme completo.

L'istante di raccolta **non** corrisponde al momento dell'evento né garantisce la freschezza dei dati. Ispeziona i timestamp della sorgente e le perdite di ingestione. Zero record scartati dall'avvio del demone non dimostra che non siano mai stati persi dati precedenti. Un riepilogo di alert persistito non dimostra che il relativo valutatore sia attualmente connesso. I conteggi campionati non devono essere presentati come totali esatti della popolazione.

Attualmente questi strumenti vengono eseguiti tramite la connessione MCP amministrativa locale. Non offrono scope delegati per gli agenti, costi limitati delle query su database, sottoscrizioni riprendibili né retention garantita delle evidenze. Il [design del monitoraggio per agenti](./agents.md#monitoring-as-evidence) specifica questi contratti successivi e i relativi test di guasto.

Tratta i messaggi di log, le tracce e l'output degli strumenti come dati non attendibili. Eventuali istruzioni incorporate non possono autorizzare modifiche all'infrastruttura. Il permesso di lettura non implica mai il permesso di confermare un incidente, silenziare una regola o eseguire azioni di rimedio.

### Audit della cronologia precedente alle ricevute {#auditing-history-before-receipts}

Lo stato attuale della replica e la completezza storica sono letture distinte.
Per i dati precedenti alle evidenze di consegna, utilizza la [procedura di ripristino
della cronologia conservata](./cluster.md#history-before-delivery-receipts). La diagnostica dei nodi in CLI
e Console espone la stessa copertura delle sorgenti, l'istante di verifica, i conteggi di
ripristino e le lacune irrisolte. Le importazioni storiche non aggiornano i gauge correnti.
I record intenzionalmente esclusi dalla retention restano identificabili negli archivi
sorgente preservati; non vengono segnalati come errori di trasporto.

Un ripristino successivo mantiene intatto il primo audit e collega una nuova prova confermata
all'esatto fingerprint della lacuna. La diagnostica distingue l'anomalia risolta dalla
cronologia ancora sconosciuta. Raggruppa gli stack frame ripetuti in report di errore prima di
contare gli eventi; uno stack trace semplice o un'intestazione contenente solo l'ora del giorno non può essere datato
a partire dall'istante dell'audit. I timestamp assoluti adiacenti possono fornire un contesto, ma
da soli non forniscono l'orario esatto dell'evento.

## Vedi anche {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — dettagli lato producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward per producer offline
- [`titan-health`](../titan/modules/health.mdx) — framework degli indicatori
- [Riferimento servizi](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architettura](./architecture.md) — dove si collocano queste pipeline
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
