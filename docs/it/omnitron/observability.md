---
sidebar_position: 10
id: "it/omnitron/observability"
slug: "/it/docs/omnitron/observability"
title: "Osservabilità"
description: "Come fluiscono log, metriche, tracce e stato di salute attraverso Omnitron."
locale: "it"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# Osservabilità {#observability}

Le applicazioni supervisionate possono emettere log, metriche, tracce e segnali di salute tramite Titan e Omnitron. I segnali disponibili dipendono dai moduli dell'applicazione, dalla strumentazione e dallo storage configurato. Un demone in esecuzione non implica una strumentazione completa. La configurazione di base non richiede un deployment separato di Prometheus, Loki o Tempo.

Questa pagina descrive tali pipeline end-to-end in modo da sapere quale
parametro regolare e quale storage ispezionare quando qualcosa va
storto.

Verificato su `apps/omnitron/src/{observability,monitoring,services}/`.

## Le quattro pipeline {#the-four-pipelines}

| Segnale | Responsabile | Storage | Esposizione |
| ------ | ----- | ------- | -------- |
| **Log** | Acquisizione Titan PM + `LogManager` + `LogCollectorService` | Journal di consegna SQLite privati; file per singola app; `logs` PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriche** | `MetricsBridge`, storage Titan e `OmnitronSync` | PostgreSQL sui controller, storico SQLite e outbox sui worker | CLI e Console interrogano `OmnitronMetrics` |
| **Tracce** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con buffer di scrittura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Salute** | `OmnitronHealth` (probe app/infra) + monitor di salute `OmnitronNodes` (flotta) | finestra mobile nello state-store / storico del nodo | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM installa l'acquisizione dell'output prima della readiness, inclusi i worker sostituiti da un pool. Un lettore UTF-8 gestisce ciascuna pipe dall'avvio fino a EOF. Un'inizializzazione fallita non richiede che esista un `WorkerHandle` prima che l'output raggiunga lo storage. Stdout e stderr provenienti da istanze di processo diverse vengono assemblati separatamente. Lo stesso record canonico alimenta i file, il database e la replica.

I file di consegna locali sono `data/application-logs.sqlite` e `data/backend-logs.sqlite` sotto la directory di storage Omnitron configurata. Utilizzano SQLite WAL con `synchronous=FULL` e permessi privati. I messaggi in sospeso e i record finalizzati sopravvivono alla sostituzione del processo. Non viene applicata alcuna rimozione oldest-first ai log non confermati. Il ripristino verifica l'avvio dell'host e l'identità di avvio del processo writer, non soltanto il suo PID. Riesamina periodicamente i record incompiuti, così un backend precedente che termina dopo l'handoff non li lascia bloccati fino a un altro riavvio. Se il ciclo di vita del writer originale non può essere verificato, quei byte rimangono in sospeso con una diagnostica esplicita; non vengono finalizzati finché un writer potrebbe ancora starli assemblando. Su macOS, tutti i lettori di processo usano l'UUID della sessione di boot e un timestamp di creazione acquisito esplicitamente in UTC. I timestamp legacy non conservavano il proprio fuso orario: un rendering modificato o un'identità mista legacy/UTC non dimostra che il writer sia terminato. I suoi byte incompiuti restano in sospeso finché non si osserva la terminazione nativa o un cambio verificato dell'avvio dell'host. Se l'acquisizione non riesce a scrivere sul proprio journal, la pipe viene messa in pausa e lo stesso frame viene ritentato. Monitora la disponibilità dello storage: la backpressure può arrivare a bloccare un'applicazione che continua a scrivere su una pipe piena.

Una risposta del database viene confermata solo dopo il commit della transazione che la racchiude. La conferma PostgreSQL richiede `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e una tabella `logs` con logging attivo. SQLite persistente richiede WAL con `FULL`/`EXTRA`, oppure un rollback journal su disco con `EXTRA`. Le righe locali di uno slave e l'outbox di replica condividono un'unica transazione. I tentativi successivi mantengono gli ID originali; eventuali contenuti in conflitto associati a un ID esistente vengono conservati e segnalati, mai sovrascritti.

I guasti del database e dell'outbox utilizzano il formattatore diagnostico limitato di Titan, inclusi gli errori di connessione sottostanti di un `AggregateError` con messaggio vuoto. I formati comuni di credenziali vengono oscurati. Una conferma fallita rifiuta lo svuotamento corrente e conserva gli stessi record per un tentativo successivo; non entra immediatamente in loop durante la conferma del titolare o lo spegnimento. Lo stato di ingestione della CLI e la Console utilizzano la stessa lettura e mostrano separatamente gli errori di ingestione, del journal locale e del journal del titolare. Un errore vuoto segnalato da un backend più datato rimane comunque un errore, con un avviso esplicito che i relativi dettagli non sono disponibili.

La proiezione su file ha una propria conferma. Prima di aggiungere in coda, il journal registra l'identità del file e l'offset originale. Dopo un crash, i byte completi corrispondenti vengono accettati una sola volta; un'aggiunta parziale accertata viene rieseguita a partire da quell'offset. Byte non correlati o sostituiti generano una diagnostica e rimangono intatti. La rotazione e la compressione sono serializzate con le aggiunte in coda. La retention dei file può rimuovere gli archivi storici confermati in base a `maxSize`/`maxFiles`; non elimina i record di consegna in sospeso.

### Orario e messaggi multiriga {#time-and-multiline-messages}

- Un messaggio strutturato mantiene il timestamp fornito. PostgreSQL memorizza i microsecondi; il timestamp originale sopravvive inoltre nei metadati di acquisizione. L'ordinamento non inventa mai frazioni di secondo. La sequenza di acquisizione e gli ID stabili sono separati dall'orario dell'evento.
- I messaggi non strutturati riportano l'istante della prima lettura dalla pipe da parte del processo padre. Si tratta del momento di acquisizione, non della prova di quando il processo figlio abbia generato il testo. Il dettaglio del record identifica il tempo `reported`, `captured`, `inferred` oppure il valore legacy `observed`.
- Le righe JSON definiscono confini espliciti. Le continuazioni indentate e lo stderr non strutturato contiguo vengono assemblati per processo/stream fino al confine strutturato successivo o a 100 ms di inattività. L'output arbitrario in testo semplice non dispone di un protocollo universale per i confini dei messaggi; utilizza JSON strutturato delimitato da newline per ottenere confini esatti definiti dall'applicazione.
- Un record multiriga in sospeso viene registrato nel journal prima di essere considerato accettato. Un titolare interrotto lascia quei byte recuperabili. Le righe fisiche superiori a 256 KiB utilizzano frammenti collegati; i record multiriga di dimensioni eccessive mantengono un riferimento di continuazione. I confini dei frammenti sono metadati espliciti, non testo scartato.
- Le intestazioni formattate con sola ora del giorno richiedono l'inferenza della data. L'output storico privo di data rimane incerto; questa implementazione non inventa retroattivamente timestamp per i vecchi file.

### File ed errori di avvio {#files-and-startup-failures}

Le app standalone scrivono in `logs/{app}/app.log`; le app di progetto scrivono in `projects/{project}/{stack}/logs/{app}/app.log`. I record di errore e fatali finiscono anche in `error.log`. I file JSON includono i metadati di acquisizione `_omnitron`. Il demone scrive in `logs/omnitron.log`. I valori predefiniti rimangono `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; le sovrascritture per singola app utilizzano `observability.logging`.

Le guardie di ingresso native coprono gli import e l'inizializzazione prima che Titan sia disponibile. Segnalano in modo sincrono su stderr un errore strutturato con orario UTC, ID, componente e stack, e conservano un file sorgente privato sotto `$OMNITRON_HOME/data/startup-failures`. Il successivo backend funzionante importa tali file attraverso il proprio journal durevole con un checkpoint di importazione atomico. Avvii ripetuti non duplicano la riga. Conserva questi file sorgente come prova: un guasto dello storage può comunque lasciare stderr come unica destinazione finale disponibile.

Il tail in memoria è una vista di comodo limitata. Lo storico su database, le consegne durevoli in sospeso e i file ruotati hanno retention e disponibilità distinte; una finestra live piena non dimostra che non esistano altri record.

La proiezione su file durante `LogManager.dispose()` dispone di un budget predefinito di cinque secondi,
configurabile tramite `LogManagerConfig.shutdownProjectionTimeoutMs`. Un record in corso
termina prima che il journal si chiuda; il record successivo viene rinviato allo scadere
del budget. Questo limita lo smaltimento del backlog, non una chiamata di I/O del sistema
operativo bloccata. I record rinviati e gli intenti di aggiunta rimangono in SQLite e vengono rieseguiti al
riavvio successivo con gli stessi ID e offset. I chiamanti concorrenti della dismissione attendono il
medesimo completamento. Ciò impedisce a un ampio backlog di file derivati di trattenere indefinitamente
la ricevuta di spegnimento del titolare; non scarta né conferma i record non scritti. Una chiamata esplicita a `flush()` al di fuori della dismissione attende comunque la proiezione su file.

### Journal dell'owner e del supervisor {#owner-and-supervisor-journals}

L'execution owner residente gestisce i pool di worker anche quando il backend viene sostituito.
Il suo stdout strutturato include i motivi di sostituzione dei worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e le terminazioni dei processi. Conservando
solo lo stderr si perdono questi eventi, inclusi gli errori emessi dal logger JSON.

I job launchd generati conservano sia lo stdout sia lo stderr. In modalità residente,
l'owner scrive in `$OMNITRON_HOME/execution/owner-service.log` e il guardian del backend
in `$OMNITRON_HOME/execution/supervisor.log` (nella directory di esecuzione configurata,
se sovrascritta). Il rendering programmatico delle unit può impostare un `stdoutLog`
separato; in caso contrario, entrambi gli stream condividono `stderrLog`. I percorsi
scartati, relativi o contenenti caratteri di controllo vengono rifiutati. Le unit systemd
generate instradano esplicitamente entrambi gli stream verso il journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Questi journal nativi del supervisor sono separati dall'archivio dei log applicativi
e dalla relativa politica di conservazione. Applica loro la retention del journal
dell'host o la rotazione dei file. La modifica di una unit installata non ricollega
i descrittori di file di un processo in esecuzione. Esamina le definizioni vecchia e nuova,
preserva il runtime originale e la configurazione privata, quindi pianifica un riavvio
controllato dell'owner; ciò riavvia le applicazioni dell'owner. Un passaggio di consegne
del solo backend lascia invariato il logging dell'owner. I record già scartati da una
unit precedente non possono essere ricostruiti.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e restituisce le voci (nota: il filtro full-text è `search`, non `grep`; pagina con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Restituisce le ultime `tail` voci (predefinito 100) in ordine cronologico — esegui il polling per un tailing quasi in tempo reale |
| `getLogStats()` | Conteggi esatti memorizzati e intervallo dell'archivio; è una query analitica, non un health check da polling |
| `getIngestionStats()` | Capacità di cattura, record/byte durevoli in sospeso, errori dell'owner, ultimo commit DB confermato e ultimo errore di scrittura; economica per il polling |

`streamLogs` è una chiamata alle "voci recenti" adatta al polling piuttosto che
una sottoscrizione push. `since` include il proprio limite temporale; deduplica per ID riga. La risposta è limitata da `tail`, quindi usa `queryLogs` per ispezionare finestre storiche complete o picchi più ampi della coda live.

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

La sezione **Logs** della Console e `omnitron logs --status` utilizzano la stessa lettura di `OmnitronLogs.getIngestionStats()`. Per la verifica dell'avvio remoto, la RPC `OmnitronLogs.readLocalLaunchLogs(...)`, riservata a `service_role`, pagina le righe locali del database `logs` sul destinatario (`nodeId IS NULL`) limitate agli handle applicativi confermati e a una finestra temporale di avvio (non legge i file raw locali di stdout/stderr). Lo stato descrive il backend connesso; selezionare un nodo remoto nella tabella dei log non trasforma un contatore di ingestione locale in una prova remota. Ispeziona la diagnostica di replica del nodo per verificare il percorso di consegna remoto.

`lastCommitAt` indica un commit riuscito sul database, non il timestamp dell'evento più recente. `journal.pending` include i record in attesa di consegna e `journal.assembling` identifica i messaggi ancora in fase di ricomposizione. `ownerPending` rappresenta il backlog osservato sull'owner. `lastError`, `ownerError` e gli errori del journal spiegano eventuali guasti; uno zero restituito da un backend non disponibile o precedente non va mai considerato come prova dell'assenza di errori. I contatori descrivono il ciclo di vita di questo collector, non garantiscono che i dati storici non siano mai andati persi.

`capture: legacy-owner` indica esplicitamente che l'owner in esecuzione è privo del protocollo durevole. Un aggiornamento del solo backend non può correggere il vecchio troncamento, il backlog volatile degli eventi o i timestamp mancanti sulle pipe. L'aggiornamento dell'owner richiede un riavvio approvato delle applicazioni. Non utilizzare un backend legacy con un nuovo owner come rollback silenzioso: ripristina una coppia owner/backend coerente, preservando tutti i journal.

Prima di sostituire un owner legacy, salva la coppia esatta di release owner/backend,
la configurazione di supervisione, l'inventario delle applicazioni, la configurazione di riavvio
e i backup online di SQLite. Prepara il candidato e il rollback con la stessa chiusura delle dipendenze.
Prima di arrestare le applicazioni, leggi le loro dichiarazioni di bootstrap in processi isolati
utilizzando il candidato, l'eseguibile Node effettivo dell'host con i relativi argomenti di preload e
la directory di lavoro del demone. Un semplice controllo di importazione del pacchetto non verifica
il caricamento nei processi figli. I preload del framework devono risolversi dal runtime installato
anche quando il demone cambia la propria directory di lavoro; preserva la directory vista
dalle definizioni delle applicazioni.
Esegui un drain controllato delle applicazioni, arresta entrambi i supervisor, sostituisci owner e backend
come un'unica coppia verificata, quindi ripristina l'inventario salvato e lo stato di watch. Un riavvio
dell'owner non può trasferire pipe e worker thread esistenti; richiede una finestra di manutenzione
controllata delle applicazioni anche quando i normali passaggi di consegne del backend avvengono senza interruzioni.

Accetta la transizione solo dopo che CLI e Console segnalano una cattura durevole, il database
ha un commit confermato, non ci sono errori dell'owner o del journal e i record in sospeso sono
stati confermati. Verifica lo stato di salute delle applicazioni, l'avanzamento di RPC/replica e le
identità immutabili degli esperimenti come controlli separati. Un processo in esecuzione da solo non è sufficiente.
Il rollback ripristina la coppia di release salvata e la configurazione di supervisione, mantenendo
tutti i dati correnti e i journal di consegna; non ripristinare un vecchio snapshot del database sopra
scritture più recenti. I record storici privi delle evidenze di cattura originali mantengono tale
limitazione dopo l'aggiornamento; i loro timestamp originali non possono essere ricostruiti
rietichettandoli.

Le righe compatte dei log mostrano l'orario dell'evento; i metadati espansi includono l'ID di cattura, il processo, lo stream, la sequenza, il timestamp completo e la base temporale. L'output JSON della CLI include gli stessi metadati. `LogEntryDto.timestamp` rimane espresso in millisecondi epoch per compatibilità; utilizza i metadati per ispezionare la precisione frazionaria originale.

## Metriche {#metrics}

### Flusso {#flow}

Il demone raccoglie le osservazioni dei processi tramite Titan. I campioni dei worker entrano nella cronologia locale e nell'outbox di replica in un'unica transazione SQLite. Il controller preleva le voci in sospeso e scrive la cronologia risultante su PostgreSQL. CLI e Console leggono la stessa diagnostica dello storage. Consulta il [flusso di dati delle metriche](./architecture.md#data-flow--metrics-aggregation).

### Persistenza e conferma delle metriche {#metric-persistence-and-confirmation}

La cronologia delle metriche del demone utilizza gli adattatori SQL di Titan: PostgreSQL sui master e
SQLite sui demoni slave aggiornati. Le query sulla cronologia della Console, la diagnostica della CLI e
l'indicatore di stato `metrics-storage` fanno riferimento a quel medesimo archivio. Non viene mantenuta una
seconda tabella delle metriche in sola scrittura.

- Una chiamata di raccolta locale accoda una misurazione. `flush()` conferma che lo
  storage selezionato ha completato le scritture in coda; `recordDurable()` restituisce una
  ricevuta di commit persistente oppure rifiuta.
- Uno slave esegue il commit di ciascuna metrica e della relativa voce nell'outbox di replica in modo atomico.
  La sua coda in sospeso sopravvive alla sostituzione del demone e alla riconnessione al database.
- Un master esegue il commit della metrica ricevuta e dell'esito `sync_ingested` in modo atomico.
  Una risposta mancante lascia in sospeso la stessa voce sorgente; la riesecuzione restituisce
  l'esito esistente senza scrivere la metrica due volte.
- I timestamp originali dei campioni e le etichette del nodo sorgente vengono preservati durante il trasporto.
  Ogni ciclo di polling esegue un unico campionatore di processo (impedendo campionatori concorrenti duplicati)
  e il registro Prometheus live espone gli esatti campioni confermati dalla replica anziché
  valori di staging non confermati; non costituisce il database della cronologia.
  Quando la retention di PostgreSQL viene posticipata da scritture lente, la pulizia scaduta sonda
  gli intervalli di quiete locali di writer/backlog tra i commit delle repliche prima di riprovare.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Il primo comando include `storage.status` e lo stesso riepilogo/dettaglio mostrato nella
pagina Metrics della Console. Sia la CLI che la Console interpretano `MetricsStorageStatus`
tramite `metricsStorageReading(status, now?)` da
`@omnitron-dev/omnitron/metrics-storage-reading`, restituendo `{ severity, summary, detail }`.
Distingue tra storage persistente, volatile e sconosciuto,
campioni/byte in coda, scritture completate, errori, fallimenti di retention (inclusi
i passaggi di vacuum/WAL/time-budget di PostgreSQL posticipati), campionamento intenzionale di
archiviazione (`sampledOut` aggiunge `"<N> periodic readings kept live only by archive policy"` a `detail` senza generare un avviso in `issues`) e
perdite note (`droppedSamples`). I contatori di raccolta/scrittura descrivono l'istanza corrente di MetricsService, inclusi
i tentativi confermati. La cronologia importata e i commit di replica in ingresso dispongono di una propria
evidenza; i contatori delle ricevute di replica
mantengono su disco la propria epoca di tracciamento. Una chiamata RPC riuscita o
una coda vuota non sostituiscono la conferma del database.

#### Protezione della riserva dell'host virtuale e cadenza di archiviazione adattiva {#virtual-host-reserve-protection}

Su un demone master gestito con `storageRoots` virtuali configurate (vedi
[Storage roots e prenotazioni batch](./infrastructure.md#storage-roots-and-batch-reservations)),
il container DI collega `ControllerMetricsStorage` al posto del semplice
`PostgresMetricsStorage`:

- **Protezione pre-scrittura della riserva dell'host**: prima di aprire una transazione PostgreSQL di scrittura metriche o
  ricevute, il controller ricontrolla entrambe le storage root `vm` e `backing`
  (richiedendo un digest di policy invariato e osservazioni recenti `< 30_000 ms`),
  sottrae le prenotazioni di storage batch non liquidate (`reservedHostBytes`) e
  richiede un margine residuo superiore a **`1/16` della riserva di ciascun volume** su entrambi
  i volumi. Se uno dei due volumi scende sotto tale soglia o la relativa lettura risulta mancante
  o scaduta, la scrittura viene posticipata senza aprire una transazione PostgreSQL;
  i flush automatici a soglia arretrano al `flushInterval` pianificato mentre
  le operazioni di pulizia per la retention (`cleanup`) continuano a essere eseguite. L'overflow del buffer incrementa
  `droppedSamples`.
- **Cadenza di archiviazione adattiva con isteresi**: inizia in modo conservativo in
  modalità pressione (cadenza di archiviazione di `60_000 ms` per i gauge ripetuti di demone, app, stato e
  scrape Prometheus), passa alla frequenza piena (`0 ms` per i
  gauge di demone/app/stato, `5_000 ms` per i gauge di scrape Prometheus) non appena il
  margine minimo tra `vm` e `backing` raggiunge **`3×` la riserva**, e
  torna in modalità pressione sotto **`2×` la riserva**.
- **Segnali sempre archiviati e freschezza live**: i cambi di stato (`app_status`,
  `app_restarts`, `app_instances`, contatori di richieste/errori), i reset dell'uptime,
  i campioni con ID chiamante, `recordTyped` e `recordDurable` bypassano sempre
  il campionamento. Le osservazioni periodiche omesse incrementano `sampledOut` (mai
  `droppedSamples`) continuando ad aggiornare la cache live in memoria (limitata a
  `10_000` voci, svuotata su `evictApp`) in modo che `getLatest()` e `getSnapshot()`
  restino aggiornati anche quando il buffer di scrittura è pieno.

La migrazione `015_persistent_metrics` crea la tabella `metrics_samples` e gli
indici di Titan tramite il ciclo di vita delle migrazioni esistente di Omnitron basato su Kysera. Per un
backend residente, prepara/applica la transizione additiva dello schema revisionata prima del
passaggio di consegne; conserva l'esatto runtime di rollback e la relativa ricevuta. Non eseguire una down migration
per effettuare il rollback del backend. Gli aggiornamenti degli slave utilizzano l'inizializzatore locale dello schema SQLite.
Le applicazioni non necessitano di una dipendenza diretta da Kysera.

Le vecchie ricevute non verificate vengono conservate come evidenza storica. Un aggiornamento non può
certificarle. `omnitron --json node reconcile <node>` confronta i payload delle metriche
conservati con il database; `--restore` ripara esplicitamente i campioni mancanti e
registra nuove prove di commit. Le attestazioni originali restano invariate. Console e CLI mostrano
separatamente le verifiche/i ripristini successivi; consulta [limiti della riconciliazione e ripristino](./cluster.md#reconcile-historical-metric-receipts).
Un aggiornamento del master migliora immediatamente la conferma per le nuove consegne; il producer
sorgente del polling passa all'outbox atomico solo dopo l'aggiornamento del relativo backend.

I buffer di raccolta ordinari sono limitati e volatili prima del commit. Il valore predefinito
è 50.000 campioni / 16 MiB; l'overflow viene segnalato e mai confermato come persistito.
La cronologia dei grafici utilizza `monitoring.metrics.historyMaxAge` (predefinito `7d`), passato alla
policy di retention di Titan. Ad esempio, `historyMaxAge: '24h'` conserva un giorno. Il
campo numerico legacy `monitoring.metrics.retention` non controlla la cronologia SQL.
L'eliminazione della cronologia dei grafici e l'eliminazione delle voci di replica
consegnate sono operazioni separate. Consulta il [contratto delle metriche di Titan](../titan/modules/metrics.mdx)
per chiamate durevoli, impostazioni del database, budget delle query e adattatori di storage opzionali.

### Lato producer — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` è il
bridge interno al demone che:

- Ospita il `MetricsService` condiviso dai servizi del demone.
- Invia le metriche interne del demone (conteggi delle chiamate RPC, eventi di supervisione
  delle app, esiti del reconciler dell'infrastruttura) allo storage con la stessa
  cadenza delle metriche lato applicazione.
- Genera serie `omnitron_*` a livello di demone insieme alle serie per singola app,
  pubblicando i gauge di scrape Prometheus per singola app in un'unica chiamata
  `recordBatch()` con timestamp all'interno di `refreshAppGauges()` in modo che i gauge live restino aggiornati
  mentre le scritture di archiviazione rimangono vincolate dalla policy di storage.

### Metriche dell'applicazione e replica dei worker {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` per gli strumenti specifici dell'applicazione. Un registro applicativo in memoria conserva i campioni in quel processo. Configura un adattatore di storage persistente quando l'applicazione necessita della propria cronologia conservata. La [guida alle metriche di Titan](../titan/modules/metrics.mdx) illustra registrazione, interrogazione e flush dei campioni.

Il demone campiona i processi che supervisiona. Un worker scrive i campioni e le voci di replica in un'unica transazione SQLite. Il controller preleva le voci attraverso la mesh autenticata, esegue il commit dell'evidenza di consegna e invia conferma alla sorgente. Usa `omnitron --json metrics` e la diagnostica del nodo per ispezionare la persistenza e il backlog di replica. Le sorgenti meno recenti possono avere una copertura delle evidenze differente.

### Lato lettura — `OmnitronMetrics` (da `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Il demone registra la propria facade `OmnitronMetricsRpcService`, protetta da ruoli,
sopra il servizio metriche di Titan. La webapp e la CLI utilizzano gli stessi contratti.

Consulta la [documentazione di titan-metrics](../titan/modules/metrics.mdx) per
l'API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` e le operazioni di manutenzione con accesso ristretto.

### Endpoint di scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` esegue un piccolo
server HTTP standalone *accanto* alla superficie RPC, in modo che un
Prometheus esistente possa effettuare lo scrape diretto del demone:

- `GET /metrics` → esposizione Prometheus text/plain
  (`metrics.getPrometheusText()`, dopo aver aggiornato i gauge per singola app in un unico
  batch). Con `ControllerMetricsStorage`, gli scrape concorrenti su `/metrics` mantengono
  aggiornata l'esposizione live limitando al contempo la persistenza in archivio dei gauge `omnitron_app_*`
  al massimo a una volta ogni `5 s` con margine ampio o `60 s` sotto pressione del
  disco (registrando immediatamente le transizioni di stato, i cambi di riavvio e i reset dell'uptime).
  Tali serie dell'exporter sono inoltre escluse da
  `acceptsSnapshotMetric`, quindi lo scrape di `/metrics` non può fabbricare né aggiornare
  la liveness del processo in `getLatest()` / `getSnapshot()`.
- `GET /healthz` (e `/health`) → `ok` per i probe di liveness.
- Qualsiasi altro percorso → 404; metodi diversi da GET → 405.

Il demone Omnitron associa `MetricsServer` a **`127.0.0.1`** su `httpPort + 3`
(≈ `9803`) senza esporre i campi `host` o `authToken` nel file `config.json` del demone
— per effettuare lo scrape remoto di un demone, usa un reverse proxy o un tunnel SSH verso
`127.0.0.1:<httpPort + 3>`. Quando si istanzia `MetricsServer` programmaticamente
(`MetricsServerOptions`), è possibile impostare `host` (ad es. `0.0.0.0`) insieme a un
token bearer (`authToken`, confrontato in tempo costante su `/metrics`, mentre
`/healthz` resta pubblico; un indirizzo non-loopback senza token registra un avviso evidente nei log).

Quindi la linea di base "nessun Prometheus separato da distribuire" resta valida —
ma se *esegui* comunque Prometheus, questo è l'endpoint a cui
puntarlo, anziché il percorso di lettura RPC.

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

Questo è lo snapshot canonico di "cosa stanno usando tutti" — utilizzato dai
riquadri panoramici della dashboard.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` misura le dimensioni delle relazioni (`metrics_samples`, `logs`,
`sync_ingested`) e le dimensioni dei singoli indici di `metrics_samples` oltre ai conteggi delle scansioni prima di
calcolare `databaseBytes` per l'intero database, così un timeout sull'intero database non scarta mai
le misurazioni per singola tabella o per singolo indice.

Per le query sulle serie temporali (`OmnitronMetrics.querySeries`), usa la
webapp — `OmnitronMetrics` è un servizio ospitato dal demone, quindi non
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
| ------ | ------ |
| `ingestSpan(span)` | Invia uno span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Una traccia (tutti i suoi span) |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / tempo |
| `getServiceMap()` | Grafo delle chiamate derivato `service_a → service_b` |

Lo storage è **basato su Postgres**, non su un ring buffer in memoria:
`TraceCollectorService` esegue il buffering in scrittura degli span (effettuando il flush verso
`OmnitronDatabase` ogni volta che il buffer raggiunge 500 span oppure ogni
5 s), mentre `getTrace` / `queryTraces` / `getServiceMap` eseguono query SQL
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
servizio RPC ospitato dal demone e `omnitron exec` raggiunge solo i
servizi *all'interno di un'app gestita* (instrada per nome dell'app) — quindi
l'API delle tracce viene consumata dalla pagina `/traces` della webapp anziché
dalla CLI.

## Errori operativi {#operational-failures}

La [guida alla diagnostica](./diagnostics.md) descrive l'acquisizione dei guasti,
lo stato di ripristino nella CLI e nella Console e l'invio opzionale tramite le
notifiche di Titan. L'indicatore di runtime segnala i guasti del daemon non
risolti indipendentemente dallo stato di salute dei processi applicativi e
dell'infrastruttura.

### Grammatica e validazione delle regole di alert — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La valutazione nel daemon, i moduli delle regole nella Console e
`omnitron doctor` condividono un unico modulo privo di dipendenze,
`@omnitron-dev/omnitron/alerts`, in modo che le regole non analizzabili dal
valutatore vengano rifiutate prima della creazione anziché rimanere
silenziosamente in stato verde.

Le cinque forme di espressione accettate (`ALERT_EXPRESSION_FORMS`, riepilogate
in `ALERT_EXPRESSION_HELP`) sono:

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

Passa `partial = true` a `readAlertRuleFields(input, true)` quando validi un
aggiornamento parziale (`OmnitronAlerts.updateRule`), in modo che i campi omessi
restino assenti. `@omnitron-dev/omnitron/alerts` esporta inoltre
`ALERT_QUERY_LIMIT`, il limite condiviso utilizzato dalle query dell'elenco degli
alert tra daemon e Console. Gli aggiornamenti e le eliminazioni delle regole
accettano un campo opzionale `expectedRevision` (`AlertRuleTarget`) per
proteggere da modifiche concorrenti, mentre `getActiveAlerts({ inboxFor })` e
`markNotificationsRead({ inboxFor, ids })` sincronizzano le conferme di lettura
private.

### Esiti delle righe di audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e la vista Audit della Console condividono
`@omnitron-dev/omnitron/audit-outcome` per classificare l'esito finale di
un'azione sottoposta ad audit senza dipendenze da Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` legge `details.outcome` (`'ok' | 'partial' | 'failed'`) oppure
ripiega su `'failed'` quando `action` termina con `.failed` (restituendo
`null` quando nessuno dei due è registrato). `outcomeReason` estrae
`details.notUp` per le righe `'partial'` e `details.error` / `details.message`
per le righe `'failed'` insieme alla chiave sorgente, così i chiamanti non la
ripetono nei campi di dettaglio rimanenti.

### Verifica della consegna degli alert da un nodo {#alert-drill}

Il controller riesce a visualizzare un incidente critico proveniente da un
worker remoto? Un amministratore può inviare un incidente contrassegnato come
**TEST** attraverso la mesh registrata. Questa operazione scrive un evento
reale nella cronologia degli alert. Scegli un nodo remoto registrato e utilizza
il suo ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Osservazione | Cosa dimostra |
| --- | --- |
| Un ticket e un ID evento emessi | Il worker ha accodato il test. La consegna è ancora in sospeso. |
| Evidenza confermata | Il controller ha verificato le ricevute conservate per quell'evento. |
| Una voce risolta corrispondente nella cronologia | Il test compare negli alert recenti del controller per quel nodo, con i timestamp originali di attivazione e risoluzione. |

La CLI verifica tutte e tre le fasi. Se va in timeout, conserva il ticket
restituito e qualsiasi evidenza disponibile. Ispeziona quel ticket con
`OmnitronNodes.inspectAlertDrill` prima di avviare un'altra esercitazione: un
nuovo comando crea un altro incidente. Il risultato riguarda la cronologia
degli alert del controller; verifica separatamente i canali di notifica
esterni.

Aggiungi `--reconnect` solo durante una finestra di manutenzione con i daemon
inattivi: tale opzione riconnette il collegamento di gestione del nodo
selezionato prima della consegna.

## Stato di salute {#health}

Due livelli: **stato di salute di app/infra** (probe su richiesta tramite
`OmnitronHealth`) e **stato di salute dei nodi** (disponibilità tra macchine). Al
di sopra di questi operano gli **indicatori titan-health**, che aggregano lo
stato in tempo reale per il riepilogo `/health` del daemon stesso.

### `OmnitronHealth` — probing attivo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
esposto come `OmnitronHealth`) combina lo stato di salute applicativo
dell'orchestratore con probe HTTP/TCP attivi. CLI, Console e strumenti degli
agenti leggono questo servizio condiviso:

- **Stato di salute applicativo** — controlli di dominio restituiti dal worker
  supervisionato. Un controllo fallito o una RPC fallita rimane visibile anche se
  il processo è online.
- **Readiness dichiarata** — le misurazioni di readiness configurate
  sostituiscono un endpoint HTTP presunto quando vengono fornite
  dall'applicazione.
- **HTTP** — GET `/health` sulla porta pubblicata dall'applicazione; è atteso
  HTTP 200.
- **TCP** — connessione alle porte pubblicate dei servizi infrastrutturali
  dichiarati.
- **Liveness del processo** — segnalata separatamente; non prevale sui
  controlli falliti.

Gli hook di health devono restituire
`{ status, checks: [{ name, status, message }] }`. Campi `details`
personalizzati non fanno parte di questo contratto: inserisci la motivazione
operativa nel campo `message` del controllo. Un hook che restituisce soltanto
un verdetto degradato o non integro fa comunque fallire il report aggregato.
`omnitron --json health-check [app]` restituisce gli stessi controlli con un
codice di uscita diverso da zero per un report non integro o degradato.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` è un indicatore
titan-health (nome `'apps'`) — **non** un prober di rete. Legge
`orchestrator.list()` e classifica in base allo *stato del processo*: `healthy`
quando tutte le app gestite sono online, `degraded` quando alcune risultano in
crash/errore, `unhealthy` quando un'app `critical` è inattiva. Alimenta il
riepilogo `/health` aggregato del daemon, non il percorso dei probe HTTP/TCP
per singola app descritto sopra.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` è la controparte
infrastrutturale (nome `'docker'`). Collegato al contesto dello stato di salute
dell'infrastruttura del project manager, il suo metodo `check()` interroga
attivamente Docker tramite
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, restituisce
`unhealthy` se Docker non risponde e valuta i container gestiti rispetto
all'intento dello stack locale (richiesto, intenzionalmente inattivo, ritirato o
non risolto — vedi [Stato dei container e intento dello stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC di `OmnitronHealth` {#omnitronhealth-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Esegue il probe di una singola app su richiesta |
| `checkApps()` | Esegue il probe di ogni app |
| `checkInfrastructure()` | Esegue il probe di ogni container dell'infrastruttura |
| `checkAll()` | Report completo dello stato di salute della piattaforma |

### Stato di salute di `OmnitronNodes` (multi-macchina) {#omnitronnodes-health-cross-machine}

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

La cronologia per singolo nodo viene conservata per 90 giorni e mostrata nella
webapp sotto forma di **barre di uptime** verdi/gialle/rosse.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Quadro d'insieme — cosa memorizza il daemon {#putting-it-together--what-the-daemon-stores}

La directory di archiviazione predefinita è `~/.omnitron/`; `OMNITRON_HOME` e
le impostazioni esplicite di archiviazione consentono di spostarla. Di seguito
sono riportati i file principali. I nomi delle applicazioni e degli archivi
ruotati dipendono dallo stack registrato e dalle impostazioni di conservazione.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registri locali, vault dei segreti cifrati (`state_kv`), intento e stato di esecuzione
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
- `execution/` — Journal del resident owner e del guardian
- `secrets.enc` — File di importazione legacy una tantum (migrato in `daemon-state.db` e scollegato al primo caricamento)
:::

I log, le metriche e le tracce del controller vengono salvati in modo
persistente nel database configurato. La cronologia del worker e la replica in
sospeso utilizzano uno storage SQLite locale. Questi archivi di query sono
distinti dai journal privati di consegna; consulta le descrizioni delle
pipeline qui sopra per la relativa semantica di commit e conferma.

## Conservazione dei dati {#retention}

| Segnale | Conservazione predefinita |
| ------- | ------------------------- |
| File di log | `logging.maxFiles` × `logging.maxSize` per flusso |
| Database dei log | `logging.databaseRetentionDays` (predefinito 14 giorni; valori non positivi disabilitano la pulizia) |
| Log non confermati | Conservati nel journal locale finché entrambe le destinazioni non confermano; mai rimossi dalle politiche di conservazione di file/database |
| Cronologia delle metriche Omnitron | `monitoring.metrics.historyMaxAge` (predefinito `7d`, scansione oraria) |
| Cronologia delle metriche Titan standalone | `retention.maxAge` (predefinito `7d`) |
| Tracce (buffer di scrittura) | scaricate su Postgres a 500 span o ogni 5 s |
| Tracce (persistenti) | Postgres (`OmnitronDatabase`) — riduzione/conservazione a livello di DB |
| Cronologia dello stato di salute | `healthMonitor.retentionDays` (predefinito 90 giorni) |
| Eventi di alert | dalla conservazione per singola regola di `OmnitronAlerts` |

Regola la conservazione in base al budget di archiviazione; i valori predefiniti
sono adeguati per flotte di dimensioni piccole e medie.

### Azzeramento della cronologia di telemetria {#resetting-telemetry-history}

Quando le tabelle di telemetria del controller diventano molto grandi o
frammentate, `omnitron doctor` controlla la riga conservata più vecchia sia in
`public.logs` sia in `public.metrics_samples` e indirizza gli amministratori
verso un azzeramento verificato. Gli amministratori possono ripulire
separatamente `metrics`, `logs` o `both` tramite
[`omnitron telemetry reset`](./cli.md#telemetry-reset), l'azione
**Azzera cronologia** nelle pagine [Metriche](./console.md#metrics) e
[Log](./console.md#logs) della Console, oppure il servizio RPC
`OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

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

L'azzeramento viene eseguito solo su un controller PostgreSQL con
l'archiviazione audit abilitata. Ogni anteprima è monouso, scade dopo 2 minuti
(120 secondi) ed è vincolata a `userId`, `sessionId`, `scope` del chiamante,
all'ora di avvio del database e agli identificatori delle tabelle di
destinazione (`ONLY public.metrics_samples` e `ONLY public.logs`, verificate come
tabelle ordinarie prive di ereditarietà, trigger di truncate o chiavi esterne in
ingresso). La conferma viene eseguita all'interno di un'unica transazione
(`lock_timeout = '1s'`, `statement_timeout = '15s'`) che ricontrolla la
sessione amministrativa attiva, esegue
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` e registra l'evento di audit
`telemetry.reset` con `beforeBytes` e `afterBytes`.

I record di audit, le ricevute di sincronizzazione, i file di log locali, i
backup e i database remoti restano invariati. Poiché l'acquisizione in tempo
reale prosegue, i campioni e i log accodati o appena arrivati possono comparire
subito dopo la conferma. Se la risposta di conferma viene persa, interroga
`resetReceipt` (`--receipt <uuid>` oppure **Verifica record di audit** nella
Console) con lo stesso ambito anziché avviare un secondo azzeramento.

## Collegamento della telemetria dalle applicazioni {#wiring-telemetry-from-your-apps}

Lo stdout e lo stderr di un'applicazione supervisionata raggiungono già
l'acquisizione dei log dell'owner. Per aggiungere metriche specifiche
dell'applicazione, registra il modulo delle metriche e scegli lo storage in base
alla conservazione richiesta. Questo esempio utilizza un registro locale al
processo.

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

Le metriche del processo del daemon e la replica funzionano indipendentemente da
tale registro. Per i controlli di readiness specifici dell'applicazione,
configura [Titan health](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Etichette di metriche ad alta cardinalità.** `userId` usato come etichetta moltiplica il numero di serie per il numero di utenti. Usa bucket o livelli, non ID per singola entità.
- **Trattare il tail di un file come una ricevuta di persistenza.** `--file` supporta i filtri e il ripristino offline, ma un tail limitato non dimostra la consegna al database né la copertura storica completa. Controlla `logs --status` e la finestra storica richiesta.
- **Nessuna retention sullo store persistente delle metriche.** Il disco si riempie e le query diventano lente. Il valore predefinito `'7d'` è ragionevole.
- **Tracciare ogni span con campionamento al 100%.** Il volume sovraccarica il demone. Usa l'head sampling sul producer (titan-tracing dispone di campionatori integrati).
- **Endpoint HTTP di health personalizzato che interroga il database a ogni probe.** I probe di health vengono eseguiti ogni 15 s: sono moltissime query inutili. Usa un riepilogo dello stato di salute in cache.
- **Trattare `getMetrics()` come una chiamata ad alta frequenza.** Aggrega i dati tra le app; se ti servono dati in tempo reale per singola app, interroga `OmnitronMetrics.querySeries` con il filtro appropriato.

## Query delimitate ed evidenze per gli agenti {#bounded-queries-and-agent-evidence}

I filtri dei log vengono validati nel collector prima della costruzione dell'SQL, quindi i consumer CLI, Console e RPC condividono gli stessi limiti: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, livelli e timestamp validi, intervalli temporali ordinati e stringhe/etichette delimitate. Questi limiti di input non impongono di per sé una scadenza di esecuzione sul database. Preferisci un ambito ristretto per applicazione e finestra temporale rispetto a una paginazione con offset profondi.

I reader di monitoraggio MCP riutilizzano gli stessi servizi:

| Strumento | Lettura e budget |
| --- | --- |
| `monitoring.snapshot` | Snapshot delle metriche, riepilogo degli alert e contatori di ingestione dei log in parallelo; nessun conteggio dell'archivio né probe di health attivi |
| `metrics.series` | 1–8 applicazioni e nomi di metriche espliciti, una finestra positiva fino a 24 ore, aggregazione 1m/5m/15m/1h, al massimo 1000 punti richiesti |
| `alerts.active` | Al massimo 100 alert attivi; non li conferma né li silenzia |

Ogni sorgente segnala `available`, `unavailable` o `limited`, insieme al momento e alla durata della raccolta. Una sorgente non riuscita o troppo grande rende la risposta combinata `partial`. Ogni sorgente ha un budget di risposta di 64 KiB e una scadenza diagnostica di cinque secondi; il trasporto sottostante mantiene comunque la responsabilità della cancellazione RPC. Una sorgente troppo grande viene trattenuta con una richiesta di restringere l'ambito, invece di essere presentata come un sottoinsieme completo.

Il momento della raccolta **non** corrisponde al momento dell'evento né è prova di freschezza dei dati. Ispeziona i timestamp della sorgente e le perdite in ingestione. Zero record scartati dall'avvio del demone non dimostra che i dati più vecchi non siano mai andati persi. Un riepilogo di alert persistito non dimostra che il relativo valutatore sia attualmente connesso. I conteggi campionati non devono essere presentati come totali esatti della popolazione.

Questi strumenti vengono attualmente eseguiti tramite la connessione MCP amministrativa locale. Non forniscono scope delegati per gli agenti, costi limitati delle query sul database, sottoscrizioni riprendibili né conservazione garantita delle evidenze. Il documento di [progettazione del monitoraggio per gli agenti](./agents.md#monitoring-as-evidence) specifica questi contratti successivi e i relativi test di guasto.

Tratta i messaggi di log, le trace e l'output degli strumenti come dati non attendibili. Eventuali istruzioni incorporate non possono autorizzare modifiche all'infrastruttura. Il permesso di lettura non implica mai il permesso di confermare un incidente, silenziare una regola o eseguire azioni di ripristino.

### Audit della cronologia precedente alle ricevute {#auditing-history-before-receipts}

Lo stato attuale della replica e la completezza storica sono letture distinte. Per i dati precedenti alle evidenze di consegna, usa la [procedura di ripristino della cronologia conservata](./cluster.md#history-before-delivery-receipts). La diagnostica dei nodi in CLI e Console espone la stessa copertura delle sorgenti, l'ora di verifica, i conteggi di ripristino e le lacune irrisolte. Le importazioni storiche non aggiornano i gauge correnti. I record intenzionalmente esclusi dalla retention restano identificabili nei rispettivi archivi sorgente preservati; non vengono segnalati come errori di trasporto.

Un ripristino successivo mantiene intatto il primo audit e collega una nuova prova confermata al fingerprint esatto della lacuna. La diagnostica distingue l'anomalia risolta dalla cronologia ancora sconosciuta. Raggruppa gli stack frame ripetuti in segnalazioni di errore prima di contare gli eventi; uno stack trace semplice o un'intestazione con la sola ora del giorno non può essere datato a partire dall'ora dell'audit. I timestamp assoluti adiacenti possono fornire un contesto, ma non forniscono da soli l'ora esatta dell'evento.

## Vedi anche {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — dettagli lato producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward per producer offline
- [`titan-health`](../titan/modules/health.mdx) — framework degli indicatori
- [Riferimento ai servizi](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architettura](./architecture.md) — dove si collocano queste pipeline
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
