---
sidebar_position: 10
id: "it/omnitron/observability"
slug: "/it/docs/omnitron/observability"
title: "Osservabilità"
description: "Come fluiscono log, metriche, tracce e stato di salute attraverso Omnitron."
locale: "it"
canonicalId: "omnitron/observability"
canonicalSha256: "ceb9b6c089655e9e"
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
| **Log** | Cattura Titan PM + `LogManager` + `LogCollectorService` | Journal di consegna privati SQLite; file per singola app; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriche** | `MetricsBridge`, storage Titan e `OmnitronSync` | PostgreSQL sui controller, storico SQLite e outbox sui worker | CLI e Console interrogano `OmnitronMetrics` |
| **Tracce** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con buffer in scrittura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Stato di salute** | `OmnitronHealth` (probe app/infra) + monitor di salute `OmnitronNodes` (flotta) | finestra mobile in state-store / storico dei nodi | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM installa l'acquisizione dell'output prima che il processo sia pronto, inclusi i worker sostituiti da un pool. Un lettore UTF-8 gestisce ciascuna pipe dallo spawn fino a EOF. Un'inizializzazione fallita non richiede che esista un `WorkerHandle` prima che l'output raggiunga lo storage. Stdout e stderr provenienti da istanze di processo diverse vengono assemblati separatamente. Lo stesso record canonico alimenta i file, il database e la replica.

I file di consegna locali sono `data/application-logs.sqlite` e `data/backend-logs.sqlite` nella directory di storage configurata per Omnitron. Utilizzano SQLite WAL con `synchronous=FULL` e permessi privati. I messaggi in sospeso e i record finalizzati sopravvivono alla sostituzione del processo. Ai log non confermati non viene applicata alcuna rimozione a partire dai più vecchi. Il ripristino verifica il boot dell'host e l'identità di avvio del processo writer, non soltanto il suo PID. Riesamina periodicamente i record incompleti, in modo che un backend precedente che termina dopo l'handoff non li lasci bloccati fino a un ulteriore riavvio. Se non è possibile verificare il ciclo di vita del writer originale, quei byte rimangono in sospeso con una diagnostica esplicita; non vengono finalizzati finché un writer potrebbe ancora starli assemblando. Su macOS, tutti i lettori di processo utilizzano l'UUID della sessione di boot e un timestamp di creazione acquisito esplicitamente in UTC. I timestamp legacy non conservavano il fuso orario: una rappresentazione modificata o un'identità mista legacy/UTC non dimostra che il writer sia terminato. I suoi byte incompleti rimangono in sospeso finché non si osserva la terminazione nativa o un cambio verificato del boot dell'host. Se l'acquisizione non riesce a scrivere nel proprio journal, la pipe viene messa in pausa e lo stesso frame viene ritentato. Monitorate la disponibilità dello storage: la backpressure può arrivare a bloccare un'applicazione che continua a scrivere su una pipe piena.

Una risposta del database viene confermata solo dopo il commit della transazione che la racchiude. La conferma su PostgreSQL richiede `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e una tabella `logs` con logging attivo. SQLite persistente richiede WAL con `FULL`/`EXTRA`, oppure un rollback journal su disco con `EXTRA`. Le righe locali di uno slave e l'outbox di replica condividono un'unica transazione. I tentativi successivi mantengono gli ID originali; eventuali contenuti in conflitto sotto un ID esistente vengono conservati e segnalati, mai sovrascritti.

Gli errori del database e dell'outbox utilizzano il formattatore diagnostico a dimensione limitata di Titan, inclusi gli errori di connessione sottostanti di un `AggregateError` con messaggio vuoto. I formati comuni di credenziali vengono oscurati. Una conferma fallita rifiuta lo svuotamento corrente e conserva gli stessi record per un tentativo successivo; non entra immediatamente in loop durante la conferma dell'owner o lo shutdown. Lo stato di ingestione della CLI e la Console utilizzano la stessa lettura e mostrano separatamente gli errori di ingestione, del journal locale e del journal dell'owner. Un errore vuoto segnalato da un backend precedente rimane comunque un errore, con un avviso esplicito che i relativi dettagli non sono disponibili.

La proiezione su file dispone di una propria conferma. Prima di accodare, il journal registra l'identità del file e l'offset originale. Dopo un crash, i byte completi corrispondenti vengono accettati una sola volta; un accodamento parziale dimostrato viene rieseguito a partire da quell'offset. Byte non correlati o sostituiti generano una diagnostica e rimangono intatti. Rotazione e compressione sono serializzate rispetto agli accodamenti. La retention dei file può rimuovere archivi storici già confermati in base a `maxSize`/`maxFiles`; non elimina i record in attesa di consegna.

### Tempo e messaggi multilinea {#time-and-multiline-messages}

- Un messaggio strutturato mantiene il timestamp fornito. PostgreSQL memorizza i microsecondi; il timestamp originale sopravvive anche nei metadati di acquisizione. L'ordinamento non genera mai frazioni di secondo artificiali. La sequenza di acquisizione e gli ID stabili sono separati dal tempo dell'evento.
- I messaggi non strutturati riportano l'istante della prima lettura dalla pipe da parte del processo padre. Si tratta del tempo di acquisizione, non della prova di quando il processo figlio abbia generato il testo. Il dettaglio del record identifica il tempo come `reported`, `captured`, `inferred` o legacy `observed`.
- Le righe JSON definiscono confini espliciti. Le continuazioni indentate e lo stderr non strutturato contiguo vengono assemblati per processo/stream fino al confine strutturato successivo o a 100 ms di inattività. L'output in testo semplice arbitrario non ha un protocollo universale di delimitazione dei messaggi; utilizzate JSON strutturato delimitato da newline per confini esatti definiti dall'applicazione.
- Un record multilinea in sospeso viene registrato nel journal prima di essere considerato accettato. Un owner interrotto lascia quei byte recuperabili. Le righe fisiche superiori a 256 KiB utilizzano frammenti collegati; i record multilinea di dimensioni eccessive mantengono un riferimento di continuazione. I confini dei frammenti sono metadati espliciti, non testo scartato.
- Le intestazioni formattate con sola ora del giorno richiedono un'inferenza della data. L'output storico privo di data rimane incerto; questa implementazione non inventa retroattivamente timestamp per i vecchi file.

### File ed errori di avvio {#files-and-startup-failures}

Le app standalone scrivono su `logs/{app}/app.log`; le app di progetto scrivono su `projects/{project}/{stack}/logs/{app}/app.log`. I record di livello error e fatal confluiscono anche in `error.log`. I file JSON includono i metadati di acquisizione `_omnitron`. Il demone scrive su `logs/omnitron.log`. I valori predefiniti restano `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; le sovrascritture per singola app utilizzano `observability.logging`.

I guardiani nativi di ingresso coprono gli import e l'inizializzazione prima che Titan sia disponibile. Segnalano in modo sincrono su stderr un singolo errore strutturato con ora UTC, ID, componente e stack, e conservano un file sorgente privato in `$OMNITRON_HOME/data/startup-failures`. Il successivo backend funzionante importa tali file tramite il proprio journal durevole con un checkpoint di importazione atomico. Avvii ripetuti non duplicano la riga. Conservate questi file sorgente come prova: un guasto dello storage può comunque lasciare stderr come ultima destinazione disponibile.

La coda in memoria è una vista di comodità a dimensione limitata. La cronologia del database, le consegne durevoli in sospeso e i file ruotati hanno retention e disponibilità distinte; una finestra live piena non dimostra che non esistano altri record.

La proiezione su file durante `LogManager.dispose()` dispone di un budget predefinito di cinque secondi,
configurabile tramite `LogManagerConfig.shutdownProjectionTimeoutMs`. Un record già
in corso termina prima della chiusura del journal; il record successivo viene rinviato
allo scadere del budget. Questo limita lo svuotamento del backlog, non una chiamata
di I/O bloccata del sistema operativo. I record rinviati e gli intenti di accodamento
rimangono in SQLite e vengono rieseguiti dopo il riavvio successivo con gli stessi
ID e offset. I chiamanti concorrenti della chiusura attendono lo stesso completamento.
Ciò impedisce che un backlog esteso di file derivati trattenga indefinitamente la
ricevuta di arresto dell'owner; non scarta né conferma record non scritti. Un `flush()`
esplicito al di fuori della chiusura continua ad attendere la proiezione su file.

### Journal dell'owner e del supervisor {#owner-and-supervisor-journals}

L'owner di esecuzione residente detiene i pool di worker anche quando il backend viene sostituito.
Il suo stdout strutturato include i motivi di sostituzione dei worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e le terminazioni dei processi. Conservare
soltanto stderr fa perdere questi eventi, inclusi gli errori emessi dal logger JSON.

I job launchd generati conservano sia stdout sia stderr. In modalità residente
l'owner scrive in `$OMNITRON_HOME/execution/owner-service.log` e il guardian
del backend in `$OMNITRON_HOME/execution/supervisor.log` (nella directory di
esecuzione configurata quando sovrascritta). Il rendering programmatico delle unit
può impostare un `stdoutLog` separato; altrimenti entrambi gli stream condividono
`stderrLog`. I percorsi scartati, relativi o contenenti caratteri di controllo vengono
rifiutati. Le unit systemd generate instradano esplicitamente entrambi gli stream
verso il journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Questi journal nativi del supervisor sono separati dall'archivio dei log applicativi
e dalla relativa politica di retention. Applicate loro la retention del journal
dell'host o la rotazione dei file. La modifica di una unit installata non ricollega
i descrittori di file di un processo in esecuzione. Esaminate la vecchia e la nuova
definizione, preservate la configurazione runtime originale e quella privata, e
pianificate un riavvio controllato dell'owner; questo riavvia le applicazioni dell'owner.
Un handoff limitato al solo backend lascia invariato il logging dell'owner. I record
già scartati da una unit precedente non possono essere ricostruiti.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e restituisce le voci (nota: il filtro full-text è `search`, non `grep`; pagina con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Restituisce le ultime `tail` voci (predefinito 100) in ordine cronologico — effettuate polling per un tailing quasi in tempo reale |
| `getLogStats()` | Conteggi esatti memorizzati e intervallo dell'archivio; è una query analitica, non un controllo di integrità tramite polling |
| `getIngestionStats()` | Capacità di acquisizione, record/byte durevoli in sospeso, errori dell'owner, ultimo commit DB confermato e ultimo errore di scrittura; economico da interrogare in polling |

`streamLogs` è una chiamata di tipo "voci recenti" adatta al polling, anziché
una sottoscrizione push. `since` include il proprio estremo temporale; deduplicate
in base all'ID di riga. La risposta è limitata da `tail`, quindi utilizzate `queryLogs`
per esaminare finestre storiche complete o picchi superiori alla coda live.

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

La sezione **Logs** della Console e `omnitron logs --status` utilizzano la stessa lettura di `OmnitronLogs.getIngestionStats()`. Lo stato descrive il backend connesso; selezionare un nodo remoto nella tabella dei log non trasforma un contatore di ingestione locale in una prova remota. Ispezionate la diagnostica di replica del nodo per verificare il percorso di consegna remoto.

`lastCommitAt` indica un commit riuscito sul database, non il timestamp dell'evento più recente. `journal.pending` include i record in attesa di consegna e `journal.assembling` identifica i messaggi ancora in fase di assemblaggio. `ownerPending` è il backlog osservato dell'owner. `lastError`, `ownerError` e gli errori del journal spiegano l'errore; uno zero in un backend non disponibile o precedente non viene mai sostituito a una prova effettiva. I contatori descrivono il ciclo di vita di questo collector, non la prova che i dati storici non siano mai andati persi.

`capture: legacy-owner` indica esplicitamente che l'owner in esecuzione non supporta il protocollo durevole. Un aggiornamento del solo backend non può correggere i vecchi troncamenti, il backlog volatile degli eventi o i timestamp mancanti delle pipe. L'aggiornamento dell'owner richiede un riavvio approvato delle applicazioni. Non utilizzate un backend legacy con un nuovo owner come rollback silenzioso: ripristinate una coppia owner/backend coerente, preservando tutti i journal.

Prima di sostituire un owner legacy, salvate la coppia esatta di release owner/backend,
la configurazione di supervisione, l'inventario delle applicazioni, la configurazione
di riavvio e i backup online di SQLite. Preparate il candidato e il rollback con la
medesima chiusura delle dipendenze. Prima di arrestare le applicazioni, leggete le
relative dichiarazioni di bootstrap in processi isolati utilizzando il candidato,
l'eseguibile Node effettivo dell'host con i relativi argomenti di preload e la
directory di lavoro del demone. Una semplice verifica di importazione dei pacchetti
non mette alla prova il caricamento dei processi figli. I preload dei framework
devono risolversi dal runtime installato anche quando il demone cambia la propria
directory di lavoro; preservate la directory vista dalle definizioni delle applicazioni.
Eseguite il drain controllato delle applicazioni, arrestate entrambi i supervisor,
sostituite owner e backend come un'unica coppia verificata, quindi ripristinate
l'inventario salvato e lo stato di watch. Un riavvio dell'owner non può trasferire
pipe e thread worker esistenti; richiede una finestra di manutenzione controllata
delle applicazioni anche quando i normali handoff del backend avvengono senza interruzioni.

Accettate la transizione solo dopo che CLI e Console segnalano l'acquisizione durevole,
il database ha un commit confermato, non sono presenti errori dell'owner o del
journal e i record in sospeso risultano confermati. Verificate lo stato di salute
delle applicazioni, l'avanzamento di RPC/replica e le identità immutabili degli
esperimenti come controlli distinti. Un processo semplicemente in esecuzione non è
sufficiente. Il rollback ripristina la coppia di release salvata e la configurazione
di supervisione, mantenendo tutti i dati correnti e i journal di consegna; non
ripristinate un vecchio snapshot del database sopra scritture più recenti. I record
storici privi di prove di acquisizione originali mantengono tale limitazione dopo
l'aggiornamento; i loro timestamp originali non possono essere ricostruiti rietichettandoli.


Le righe compatte dei log mostrano il tempo dell'evento; i metadati espansi includono l'ID di acquisizione, il processo, lo stream, la sequenza, il timestamp completo e la base temporale. L'output JSON della CLI include gli stessi metadati. `LogEntryDto.timestamp` rimane in millisecondi epoch per compatibilità; utilizzate i metadati per ispezionare la precisione frazionaria originale.

## Metriche {#metrics}

### Flusso {#flow}

Il daemon raccoglie le osservazioni dei processi tramite Titan. I campioni dei worker entrano nella cronologia locale e nell'outbox di replica in un'unica transazione SQLite. Il controller preleva le voci in sospeso e scrive la cronologia risultante su PostgreSQL. La CLI e la Console leggono la stessa diagnostica dello storage. Consulta il [flusso dei dati delle metriche](./architecture.md#data-flow--metrics-aggregation).

### Persistenza e conferma delle metriche {#metric-persistence-and-confirmation}

La cronologia delle metriche del daemon utilizza gli adattatori SQL di Titan: PostgreSQL sui master e
SQLite sui daemon slave aggiornati. Le query sulla cronologia della Console, la diagnostica della CLI e l'indicatore
di stato `metrics-storage` fanno riferimento a quello stesso archivio. Non viene mantenuta una seconda
tabella delle metriche in sola scrittura.

- Una chiamata di raccolta locale accoda una misurazione. `flush()` conferma che lo
  storage selezionato ha completato le scritture in coda; `recordDurable()` restituisce una
  ricevuta di commit persistente oppure rifiuta l'operazione.
- Uno slave esegue il commit atomico di ciascuna metrica e della relativa voce nell'outbox di replica.
  La sua coda in sospeso sopravvive alla sostituzione del daemon e alla riconnessione al database.
- Un master esegue il commit atomico della metrica ricevuta e dell'esito `sync_ingested`.
  Una risposta mancante lascia in sospeso la stessa voce di origine; il replay restituisce
  l'esito esistente senza scrivere due volte la metrica.
- I timestamp originali dei campioni e le etichette del nodo di origine vengono preservati durante il trasporto. Il registro
  Prometheus live viene aggiornato dopo il commit e non costituisce il database della cronologia.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Il primo comando include `storage.status` e lo stesso riepilogo/dettaglio mostrato nella
pagina Metrics della Console. Sia la CLI sia la Console interpretano `MetricsStorageStatus`
tramite `metricsStorageReading(status, now?)` da
`@omnitron-dev/omnitron/metrics-storage-reading`, restituendo `{ severity, summary, detail }`.
Questo distingue lo storage persistente, volatile e sconosciuto,
i campioni/byte in coda, le scritture completate, gli errori, i fallimenti della retention (inclusi
i passaggi PostgreSQL differiti per vacuum/WAL/budget temporale) e
le perdite note. I contatori di raccolta/scrittura descrivono l'istanza corrente di MetricsService, inclusi
i tentativi confermati. La cronologia importata e i commit di replica in ingresso dispongono di proprie
evidenze; i contatori delle ricevute di replica
mantengono su disco la propria epoca di tracciamento. Una chiamata RPC riuscita o
una coda vuota non sostituiscono la conferma del database.

La migrazione `015_persistent_metrics` crea la tabella `metrics_samples` di Titan e i relativi
indici tramite il ciclo di vita delle migrazioni esistente di Omnitron basato su Kysera. Per un
backend residente, prepara e applica la transizione additiva dello schema revisionata prima
del passaggio di consegne; conserva esattamente il relativo runtime di rollback e la ricevuta. Non eseguire una down migration
per effettuare il rollback del backend. Gli aggiornamenti degli slave utilizzano l'inizializzatore locale dello schema SQLite.
Le applicazioni non necessitano di una dipendenza diretta da Kysera.

Le vecchie ricevute non verificate vengono conservate come evidenza storica. Un aggiornamento non può
certificarle. `omnitron --json node reconcile <node>` confronta i payload delle metriche conservati
con il database; `--restore` ripristina esplicitamente i campioni mancanti e
registra nuove prove di commit. Le attestazioni originali restano invariate. La Console e la CLI mostrano
separatamente le verifiche/ripristini successivi; consulta [limiti della riconciliazione e ripristino](./cluster.md#reconcile-historical-metric-receipts).
Un aggiornamento del master migliora immediatamente la conferma per le nuove consegne; il producer di polling sull'origine
passa all'outbox atomico solo dopo l'aggiornamento del relativo backend.

I normali buffer di raccolta sono limitati e volatili prima del commit. Il valore predefinito
è 50.000 campioni / 16 MiB; l'overflow viene segnalato e mai riconosciuto come reso persistente.
La cronologia dei grafici utilizza `monitoring.metrics.historyMaxAge` (predefinito `7d`), passato alla
policy di retention di Titan. Ad esempio, `historyMaxAge: '24h'` conserva un giorno. Il
campo numerico legacy `monitoring.metrics.retention` non controlla la cronologia SQL.
La pulizia della cronologia dei grafici e la pulizia delle voci di replica consegnate
sono operazioni separate. Consulta il [contratto delle metriche di Titan](../titan/modules/metrics.mdx)
per le chiamate durevoli, le impostazioni del database, i budget delle query e gli adattatori di storage opzionali.

### Lato producer — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` è il
bridge interno al daemon che:

- Ospita il `MetricsService` condiviso dai servizi del daemon.
- Invia le metriche interne del daemon (conteggi delle chiamate RPC, eventi di supervisione
  delle app, esiti del reconciler dell'infrastruttura) allo storage con la stessa
  cadenza delle metriche lato app.
- Genera serie `omnitron_*` a livello di daemon insieme alle serie per singola
  app.

### Metriche dell'applicazione e replica dei worker {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` per strumenti specifici dell'applicazione. Un registro applicativo in memoria conserva i campioni in quel processo. Configura un adattatore di storage persistente quando l'applicazione necessita della propria cronologia conservata. La [guida alle metriche di Titan](../titan/modules/metrics.mdx) illustra registrazione, interrogazione e flush dei campioni.

Il daemon campiona i processi che supervisiona. Un worker scrive i campioni e le voci di replica in un'unica transazione SQLite. Il controller preleva le voci attraverso la mesh autenticata, esegue il commit dell'evidenza di consegna e invia conferma all'origine. Usa `omnitron --json metrics` e la diagnostica del nodo per ispezionare la persistenza e il backlog di replica. Le origini più datate possono avere una copertura delle evidenze differente.

### Lato lettura — `OmnitronMetrics` (da `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Il daemon registra la propria facade `OmnitronMetricsRpcService`, protetta da ruoli,
sopra il servizio metriche di Titan. La webapp e la CLI utilizzano gli stessi contratti.

Consulta la [documentazione di titan-metrics](../titan/modules/metrics.mdx) per
l'API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` e le operazioni di manutenzione riservate.

### Endpoint di scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` esegue un piccolo
server HTTP standalone *accanto* alla superficie RPC, così un'istanza
Prometheus esistente può effettuare direttamente lo scrape del daemon:

- `GET /metrics` → esposizione Prometheus in text/plain
  (`metrics.getPrometheusText()`, dopo aver aggiornato i gauge per singola app).
- `GET /healthz` (e `/health`) → `ok` per le probe di liveness.
- Tutto il resto → 404; metodi diversi da GET → 405.

La porta predefinita è `httpPort + 3` (≈ `9803`); esegue il bind su
**`127.0.0.1` per impostazione predefinita** in modo che i contatori aggregati non siano
esposti sull'intera rete. Per effettuare lo scrape da remoto, esegui il bind su `0.0.0.0` **e**
imposta un bearer token (`authToken`) — `/metrics` richiederà quindi
`Authorization: Bearer <token>` (confrontato in tempo costante);
`/healthz` resta pubblico. Il bind su un indirizzo non-loopback senza token
registra un avviso evidente.

Pertanto il presupposto di base "nessun Prometheus separato da distribuire" rimane valido —
ma se *esegui effettivamente* Prometheus, questo è l'endpoint verso cui
puntarlo, anziché il percorso di lettura RPC.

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

Questo è lo snapshot canonico di "cosa stanno usando tutti" — utilizzato dai
riquadri di panoramica della dashboard.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Per le query sulle serie temporali (`OmnitronMetrics.querySeries`), utilizza la
webapp — `OmnitronMetrics` è un servizio ospitato dal daemon, quindi non
è raggiungibile tramite `omnitron exec` (che si rivolge ai servizi in
esecuzione all'interno di un'app gestita).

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

Lo storage è **basato su Postgres**, non un ring in memoria:
`TraceCollectorService` bufferizza gli span in scrittura (effettuando il flush verso
`OmnitronDatabase` ogni volta che il buffer raggiunge 500 span o ogni
5 s), mentre `getTrace` / `queryTraces` / `getServiceMap` eseguono query SQL
su quella tabella.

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
servizio RPC ospitato dal daemon, e `omnitron exec` raggiunge solo i
servizi *all'interno di un'app gestita* (effettua il routing per nome dell'app) — pertanto
l'API delle tracce viene utilizzata dalla pagina `/traces` della webapp anziché
dalla CLI.

## Errori operativi {#operational-failures}

La [guida alla diagnostica](./diagnostics.md) descrive l'acquisizione degli errori, lo stato di
ripristino in CLI e Console e l'invio opzionale tramite le notifiche di Titan.
L'indicatore di runtime segnala gli errori irrisolti del daemon indipendentemente dallo stato
dei processi delle app e dell'infrastruttura.

### Grammatica e validazione delle regole di alert — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La valutazione nel daemon, i moduli delle regole nella Console e `omnitron doctor` condividono un
unico modulo privo di dipendenze, `@omnitron-dev/omnitron/alerts`, in modo che le regole che il
valutatore non riesce ad analizzare vengano rifiutate prima della creazione anziché rimanere
silenziosamente verdi.

Le cinque forme di espressione accettate (`ALERT_EXPRESSION_FORMS`, riassunte in
`ALERT_EXPRESSION_HELP`) sono:

| Forma dell'espressione | Tipo di regola (`alertRuleTypeOf`) | Significato |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (o `==`) | `'health'` | Controllo dello stato del processo dell'applicazione |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Soglia di CPU o memoria (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (o `==`) | `'health'` | Controllo di integrità del container infrastrutturale |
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

Passa `partial = true` a `readAlertRuleFields(input, true)` durante la validazione di un
aggiornamento parziale (`OmnitronAlerts.updateRule`) in modo che i campi omessi rimangano assenti.
`@omnitron-dev/omnitron/alerts` esporta inoltre `ALERT_QUERY_LIMIT`, il limite condiviso
utilizzato dalle query sugli elenchi di alert tra daemon e Console. Gli aggiornamenti e le
eliminazioni delle regole accettano un parametro opzionale `expectedRevision` (`AlertRuleTarget`) per proteggere
da modifiche concorrenti, mentre `getActiveAlerts({ inboxFor })` e
`markNotificationsRead({ inboxFor, ids })` sincronizzano le ricevute di lettura private.

### Esiti delle righe di audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e la vista Audit della Console condividono
`@omnitron-dev/omnitron/audit-outcome` per classificare come si è conclusa un'azione sottoposta ad audit
senza dipendenze da Node:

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
chiave sorgente, così che i chiamanti non la ripetano nei restanti campi di dettaglio.

### Verifica della consegna degli alert da un nodo {#alert-drill}

Il controller riesce a visualizzare un incidente critico proveniente da un worker remoto? Un
amministratore può inviare un incidente contrassegnato come **TEST** attraverso la mesh registrata.
Questo scrive un evento reale nella cronologia di Alerts. Scegli un nodo remoto registrato
e utilizza il suo ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Osservazione | Cosa dimostra |
| --- | --- |
| Un ticket emesso e un ID evento | Il worker ha accodato il test. La consegna è ancora in sospeso. |
| Evidenza confermata | Il controller ha verificato le ricevute conservate per quell'evento. |
| Una voce corrispondente risolta nella cronologia | Il test compare negli Alerts recenti del controller per quel nodo, con gli orari originali di attivazione e risoluzione. |

La CLI verifica tutte e tre le fasi. Se va in timeout, conserva il ticket restituito
ed eventuali evidenze. Ispeziona quel ticket con `OmnitronNodes.inspectAlertDrill`
prima di avviare un altro test. Un nuovo comando crea un altro incidente.
Il risultato riguarda la cronologia di Alerts del controller. Verifica separatamente i
canali di notifica esterni.

Aggiungi `--reconnect` solo durante una finestra di manutenzione con daemon inattivi. Questa opzione
riconnette il collegamento di gestione del nodo selezionato prima della consegna.

## Stato di salute {#health}

Due livelli: **stato di salute app/infra** (sonde on-demand tramite
`OmnitronHealth`) e **stato di salute dei nodi** (disponibilità
cross-machine). Sopra di essi si collocano gli **indicatori
titan-health**, che aggregano lo stato live per il riepilogo
`/health` del demone stesso.

### `OmnitronHealth` — probing attivo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
esposto come `OmnitronHealth`) combina lo stato di salute dell'applicazione
fornito dall'orchestratore con sonde HTTP/TCP attive. CLI, Console e strumenti
degli agenti leggono questo servizio condiviso:

- **Stato di salute dell'applicazione** — controlli di dominio restituiti dal
  worker supervisionato. Un controllo fallito o una RPC fallita rimane visibile
  anche se il processo è online.
- **Readiness dichiarata** — le misurazioni di readiness configurate
  sostituiscono un endpoint HTTP presunto quando vengono fornite
  dall'applicazione.
- **HTTP** — GET `/health` sulla porta pubblicata dell'applicazione; attende
  HTTP 200.
- **TCP** — connessione alle porte pubblicate dei servizi di infrastruttura
  dichiarati.
- **Liveness del processo** — segnalata separatamente; non sovrascrive i
  controlli falliti.

Gli hook di health devono restituire `{ status, checks: [{ name, status, message }] }`.
I campi `details` personalizzati non fanno parte di questo contratto: inserisci
la motivazione operativa nel campo `message` di un controllo. Un hook che
restituisce solo un verdetto degraded o unhealthy provoca comunque il fallimento
del report aggregato. `omnitron --json health-check [app]` restituisce gli
stessi controlli con un codice di uscita diverso da zero per un report unhealthy
o degraded.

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
Legge `orchestrator.list()` e valuta in base allo *stato del processo*:
`healthy` quando tutte le app gestite sono online, `degraded` quando
alcune sono in crash o in errore, `unhealthy` quando un'app `critical`
è down. Alimenta il riepilogo `/health` aggregato del demone, non il
percorso di probing HTTP/TCP per singola app visto sopra.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` è la
controparte infrastrutturale (nome `'docker'`). Legge
`InfrastructureService.getState()` e aggrega `status` / `health`
segnalati da ciascun container gestito — non esegue direttamente
healthcheck Docker né ricorre a una sonda TCP; riporta lo stato
in cache del servizio infrastrutturale.

### RPC di `OmnitronHealth` {#omnitronhealth-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Esegue il probing on-demand di una singola app |
| `checkApps()` | Esegue il probing di tutte le app |
| `checkInfrastructure()` | Esegue il probing di tutti i container infrastrutturali |
| `checkAll()` | Report completo dello stato di salute della piattaforma |

### Stato di salute di `OmnitronNodes` (cross-machine) {#omnitronnodes-health-cross-machine}

Per i nodi della flotta (registrati in `OmnitronNodes`),
l'**health-monitor** viene eseguito separatamente:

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

La cronologia per nodo viene archiviata per 90 giorni ed esposta
nella webapp come **barre di uptime** verdi/gialle/rosse.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Quadro d'insieme — cosa archivia il demone {#putting-it-together--what-the-daemon-stores}

La directory di archiviazione predefinita è `~/.omnitron/`; `OMNITRON_HOME` e
le impostazioni esplicite di archiviazione possono spostarla. Di seguito sono
riportati alcuni file principali. I nomi delle applicazioni e degli archivi
ruotati dipendono dallo stack registrato e dalle impostazioni di retention.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri locali, intenti di esecuzione e stato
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
        - `{app}/` — Log dell'applicazione del progetto e archivi ruotati
- `execution/` — Journal dell'owner residente e del guardian
- `secrets.enc` — Segreti del file-provider cifrati
:::

Log, metriche e tracce del controller persistono nel relativo database
configurato. La cronologia dei worker e la replica in sospeso utilizzano
l'archiviazione locale SQLite. Questi archivi di query sono distinti dai
journal di consegna privati; consulta le descrizioni delle pipeline qui sopra
per la rispettiva semantica di commit e acknowledgment.

## Retention dei dati {#retention}

| Segnale | Retention predefinita |
| ------- | --------------------- |
| File di log | `logging.maxFiles` × `logging.maxSize` per stream |
| Database dei log | `logging.databaseRetentionDays` (predefinito 14 giorni; valori non positivi disabilitano la pulizia) |
| Log non confermati | Conservati nel journal locale finché entrambe le destinazioni non confermano; mai eliminati dalla retention di file/database |
| Cronologia metriche Omnitron | `monitoring.metrics.historyMaxAge` (predefinito `7d`, pulizia oraria) |
| Cronologia metriche Titan standalone | `retention.maxAge` (predefinito `7d`) |
| Tracce (buffer di scrittura) | scaricate su Postgres ogni 500 span o ogni 5 s |
| Tracce (persistenti) | Postgres (`OmnitronDatabase`) — riduzione/retention a livello di DB |
| Cronologia dello stato di salute | `healthMonitor.retentionDays` (predefinito 90 giorni) |
| Eventi di alert | da `OmnitronAlerts` in base alla retention per singola regola |

Regola la retention in base al budget di archiviazione; i valori
predefiniti sono adeguati per flotte di dimensioni medio-piccole.

## Collegare la telemetria dalle proprie applicazioni {#wiring-telemetry-from-your-apps}

Lo stdout e lo stderr di un'applicazione supervisionata raggiungono già l'acquisizione dei log dell'owner. Per aggiungere metriche specifiche dell'applicazione, registra il modulo delle metriche e scegli l'archiviazione in base alla retention richiesta. Questo esempio utilizza un registro locale al processo.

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

Le metriche di processo del demone e la replica funzionano indipendentemente da quel registro. Per controlli di readiness specifici dell'app, configura [Titan health](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Etichette delle metriche ad alta cardinalità.** `userId` come
  etichetta moltiplica il numero di serie per il numero di utenti.
  Usa bucket o tier, non ID per singola entità.
- **Trattare un tail su file come ricevuta di persistenza.** `--file` supporta filtri e ripristino offline, ma un tail limitato non dimostra la consegna al database né una copertura storica completa. Controlla `logs --status` e la finestra storica richiesta.
- **Nessuna retention sullo store persistente delle metriche.** Il
  disco si riempie e le query rallentano. Il valore predefinito `'7d'`
  è adeguato.
- **Tracciare ogni span con campionamento al 100%.** Il volume satura
  il demone. Usa l'head sampling lato producer (titan-tracing include
  sampler integrati).
- **Endpoint HTTP di health personalizzato che interroga il database a
  ogni sonda.** Le sonde di health vengono eseguite ogni 15 s — sono
  molte query inutili. Usa un riepilogo dello stato di salute in cache.
- **Trattare `getMetrics()` come una chiamata ad alta frequenza.**
  Aggrega tra le diverse app; se hai bisogno di dati per singola app
  in tempo reale, interroga `OmnitronMetrics.querySeries` con il filtro
  appropriato.

## Query delimitate ed evidenze per gli agenti {#bounded-queries-and-agent-evidence}

I filtri dei log vengono validati nel collector prima della costruzione SQL, così i consumer CLI, Console e RPC condividono gli stessi limiti: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, livelli/timestamp validi, intervalli temporali ordinati e stringhe/etichette delimitate. Questi limiti di input non impongono di per sé una scadenza di esecuzione al database. Preferisci un'applicazione specifica e una finestra temporale ristretta rispetto a una paginazione con offset elevati.

I reader di monitoraggio MCP riutilizzano gli stessi servizi:

| Strumento | Lettura e budget |
| --- | --- |
| `monitoring.snapshot` | Snapshot delle metriche, riepilogo degli alert e contatori di ingestione dei log in parallelo; nessun conteggio degli archivi né sonde di health attive |
| `metrics.series` | 1–8 applicazioni esplicite e nomi di metriche, una finestra positiva fino a 24 ore, aggregazione 1m/5m/15m/1h, al massimo 1000 punti richiesti |
| `alerts.active` | Al massimo 100 alert attivi; non li conferma né li silenzia |

Ogni sorgente riporta `available`, `unavailable` o `limited`, con il timestamp di raccolta e la durata. Una sorgente fallita o fuori scala rende la risposta combinata `partial`. Ogni sorgente ha un budget di risposta di 64 KiB e una scadenza diagnostica di cinque secondi; il trasporto sottostante mantiene comunque la titolarità della cancellazione RPC. Una sorgente che supera la dimensione massima viene trattenuta con una richiesta di restringere l'ambito, invece di essere presentata come un sottoinsieme completo.

Il tempo di raccolta **non** è il tempo dell'evento né una prova di aggiornamento. Verifica i timestamp della sorgente e le perdite in fase di ingestione. Zero record scartati dall'avvio del demone non dimostra che i dati precedenti non siano mai andati persi. Un riepilogo di alert persistito non dimostra che il relativo evaluator sia attualmente connesso. I conteggi campionati non devono essere presentati come totali esatti della popolazione.

Questi strumenti operano attualmente tramite la connessione MCP amministrativa locale. Non forniscono scope delegati per gli agenti, costi limitati delle query su database, sottoscrizioni riprendibili o retention garantita delle evidenze. Il [design del monitoraggio per gli agenti](./agents.md#monitoring-as-evidence) specifica questi prossimi contratti e i relativi test di guasto.

Tratta i messaggi di log, le tracce e l'output degli strumenti come dati non attendibili. Eventuali istruzioni incorporate non possono autorizzare modifiche all'infrastruttura. Il permesso di lettura non implica mai il permesso di confermare un incidente, silenziare una regola o eseguire una remediation.

### Audit della cronologia precedente alle ricevute {#auditing-history-before-receipts}

Lo stato attuale della replica e la completezza storica sono letture distinte.
Per i dati precedenti alle evidenze di consegna, utilizza la [procedura di
ripristino della cronologia conservata](./cluster.md#history-before-delivery-receipts).
La diagnostica dei nodi in CLI e Console espone la stessa copertura delle
sorgenti, il tempo di verifica, i conteggi di ripristino e le lacune
irrisolte. Le importazioni storiche non aggiornano i gauge correnti. I record
intenzionalmente fuori retention restano identificabili nei rispettivi archivi
sorgente conservati; non vengono segnalati come errori di trasporto.

Un ripristino successivo mantiene intatto il primo audit e collega una nuova
prova confermata al suo esatto fingerprint della lacuna. La diagnostica
distingue i riscontri risolti dalla cronologia ancora sconosciuta. Raggruppa gli
stack frame ripetuti in report di errore prima di contare gli eventi; una
semplice stack trace o un'intestazione con il solo orario del giorno non può
essere datata a partire dall'ora dell'audit. Timestamp assoluti adiacenti possono
fornire contesto, ma non forniscono da soli l'orario esatto di un evento.

## Vedi anche {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — dettagli lato producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward per producer offline
- [`titan-health`](../titan/modules/health.mdx) — framework degli indicatori
- [Riferimento dei servizi](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architettura](./architecture.md) — dove si collocano queste pipeline
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
