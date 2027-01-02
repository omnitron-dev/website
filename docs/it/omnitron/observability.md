---
sidebar_position: 10
id: "it/omnitron/observability"
slug: "/it/docs/omnitron/observability"
title: "Osservabilità"
description: "Come log, metriche, tracce e segnali di stato fluiscono attraverso Omnitron."
locale: "it"
canonicalId: "omnitron/observability"
canonicalSha256: "e94d594f06535bdf"
---

# Osservabilità {#observability}

Le applicazioni supervisionate possono emettere log, metriche, tracce e segnali di stato tramite Titan e Omnitron. I segnali disponibili dipendono dai moduli applicativi, dalla strumentazione e dallo storage configurato. Un demone in esecuzione non implica una strumentazione completa. La configurazione di base non richiede un deployment separato di Prometheus, Loki o Tempo.

Questa pagina descrive tali pipeline end-to-end, in modo da sapere su quale parametro intervenire e quale storage ispezionare quando qualcosa va storto.

Verificato rispetto a `apps/omnitron/src/{observability,monitoring,services}/`.

## Le quattro pipeline {#the-four-pipelines}

| Segnale | Proprietario | Storage | Esposizione |
| ------- | ------------ | ------- | ----------- |
| **Log** | Acquisizione Titan PM + `LogManager` + `LogCollectorService` | Journal di recapito SQLite privati; file per singola app; `logs` PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metriche** | `MetricsBridge`, storage Titan e `OmnitronSync` | PostgreSQL sui controller, cronologia SQLite e outbox sui worker | CLI e Console interrogano `OmnitronMetrics` |
| **Tracce** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), con buffering in scrittura | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Stato** | `OmnitronHealth` (probe app/infra) + monitor di stato `OmnitronNodes` (flotta) | finestra mobile nello state-store / cronologia del nodo | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Log {#logs}

### Acquisizione, persistenza e riproduzione {#capture-persistence-and-replay}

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

Titan PM installa l'acquisizione dell'output prima del raggiungimento dello stato di readiness, anche per i worker sostituiti da un pool. Un singolo lettore UTF-8 gestisce ogni pipe dall'avvio del processo fino a EOF. Un'inizializzazione fallita non richiede l'esistenza di un `WorkerHandle` prima che l'output raggiunga lo storage. Stdout e stderr provenienti da istanze di processo diverse vengono assemblati separatamente. Lo stesso record canonico alimenta i file, il database e la replica.

I file di recapito locali sono `data/application-logs.sqlite` e `data/backend-logs.sqlite` all'interno della directory di storage Omnitron configurata. Utilizzano SQLite WAL con `synchronous=FULL` e permessi privati. I messaggi in sospeso e i record finalizzati sopravvivono alla sostituzione del processo. Nessuna rimozione oldest-first viene applicata ai log non confermati. Il ripristino verifica il boot dell'host e l'identità di avvio del processo writer, non solo il suo PID. Riesamina periodicamente i record incompleti, in modo che un backend precedente che termina dopo il passaggio di consegne non li lasci bloccati fino a un ulteriore riavvio. Se il ciclo di vita del writer originale non può essere verificato, quei byte rimangono in sospeso con una diagnostica esplicita; non vengono finalizzati mentre un writer potrebbe ancora starli assemblando. Su macOS, tutti i lettori di processo utilizzano l'UUID della sessione di boot e un timestamp di creazione acquisito esplicitamente in UTC. I timestamp legacy non conservavano il fuso orario: una diversa rappresentazione o un'identità mista legacy/UTC non dimostra che il writer sia terminato. I suoi byte incompleti rimangono in sospeso finché non si osserva la terminazione nativa o un cambio verificato del boot dell'host. Se l'acquisizione non riesce a scrivere sul proprio journal, la pipe viene messa in pausa e lo stesso frame viene ritentato. Monitorare la disponibilità dello storage: la contropressione può arrivare a bloccare un'applicazione che continua a scrivere su una pipe piena.

Una risposta del database viene confermata solo dopo il commit della transazione che la racchiude. La conferma su PostgreSQL richiede `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e una tabella `logs` con logging attivo. SQLite persistente richiede WAL con `FULL`/`EXTRA`, oppure un rollback journal su disco con `EXTRA`. Le righe locali di uno slave e l'outbox di replica condividono un'unica transazione. I tentativi successivi mantengono gli ID originali; eventuali contenuti in conflitto sotto un ID esistente vengono conservati e segnalati, mai sovrascritti.

Gli errori del database e dell'outbox utilizzano il formattatore diagnostico limitato di Titan, inclusi gli errori di connessione sottostanti di un `AggregateError` con messaggio vuoto. I formati comuni di credenziali vengono oscurati. Una conferma fallita rifiuta lo svuotamento corrente e mantiene gli stessi record per un tentativo successivo; non entra immediatamente in loop durante la conferma del proprietario o lo spegnimento. Lo stato di ingestione da CLI e la Console utilizzano la stessa lettura e mostrano separatamente gli errori di ingestione, del journal locale e del journal del proprietario. Un errore vuoto segnalato da un backend precedente rimane comunque un errore, con una notifica esplicita che i relativi dettagli non sono disponibili.

La proiezione su file ha una propria conferma. Prima di accodare i dati, il journal registra l'identità del file e l'offset originale. Dopo un arresto anomalo, i byte completi corrispondenti vengono accettati una sola volta; un accodamento parziale accertato viene riprodotto a partire da quell'offset. Byte non correlati o sostituiti generano una diagnostica e rimangono intatti. Rotazione e compressione sono serializzate con gli accodamenti. La conservazione dei file può rimuovere gli archivi storici confermati in base a `maxSize`/`maxFiles`; non rimuove i record in attesa di recapito.

### Tempo e messaggi multiriga {#time-and-multiline-messages}

- Un messaggio strutturato mantiene il timestamp fornito. PostgreSQL memorizza i microsecondi; il timestamp originale sopravvive inoltre nei metadati di acquisizione. L'ordinamento non genera mai frazioni di secondo fittizie. La sequenza di acquisizione e gli ID stabili sono separati dal tempo dell'evento.
- I messaggi non strutturati riportano il timestamp della prima lettura dalla pipe da parte del processo padre. Si tratta dell'ora di acquisizione, non della prova di quando il processo figlio abbia generato il testo. Il dettaglio del record identifica il tempo `reported`, `captured`, `inferred` oppure il valore legacy `observed`.
- Le righe JSON definiscono delimitazioni esplicite. Le continuazioni indentate e lo stderr non strutturato contiguo vengono assemblati per processo/flusso fino al confine strutturato successivo o a 100 ms di inattività. L'output in testo semplice arbitrario non dispone di un protocollo universale per la delimitazione dei messaggi; utilizzare JSON strutturato delimitato da newline per ottenere confini esatti definiti dall'applicazione.
- Un record multiriga in sospeso viene registrato nel journal prima di essere considerato accettato. Un proprietario interrotto lascia quei byte recuperabili. Le righe fisiche superiori a 256 KiB utilizzano frammenti collegati; i record multiriga che superano il limite mantengono un riferimento di continuazione. I confini dei frammenti sono metadati espliciti, non testo scartato.
- Le intestazioni leggibili contenenti solo l'ora del giorno richiedono l'inferenza della data. L'output storico privo di data rimane incerto; questa implementazione non inventa retroattivamente timestamp per i vecchi file.

### File ed errori di avvio {#files-and-startup-failures}

Le app standalone scrivono in `logs/{app}/app.log`; le app di progetto scrivono in `projects/{project}/{stack}/logs/{app}/app.log`. I record di livello error e fatal vengono scritti anche in `error.log`. I file JSON includono i metadati di acquisizione `_omnitron`. Il demone scrive in `logs/omnitron.log`. I valori predefiniti restano `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; le sovrascritture per singola app utilizzano `observability.logging`.

Le guardie di ingresso native coprono gli import e l'inizializzazione prima che Titan sia disponibile. Segnalano in modo sincrono su stderr un singolo errore strutturato con timestamp UTC, ID, componente e stack, e conservano un file sorgente privato sotto `$OMNITRON_HOME/data/startup-failures`. Il backend funzionante successivo importa tali file attraverso il proprio journal durevole con un checkpoint di importazione atomico. Avvii ripetuti non duplicano la riga. Conservare questi file sorgente come prova: un guasto dello storage può comunque lasciare stderr come unica destinazione disponibile.

Il tail in memoria è una vista di comodo limitata. La cronologia su database, il recapito durevole in sospeso e i file ruotati hanno criteri di conservazione e disponibilità distinti; una finestra live piena non dimostra che non esistano altri record.

La proiezione su file durante `LogManager.dispose()` ha un budget predefinito di cinque secondi, configurabile tramite `LogManagerConfig.shutdownProjectionTimeoutMs`. Un record già in corso viene completato prima della chiusura del journal; il record successivo viene differito alla scadenza del budget. Questo limita lo svuotamento dell'arretrato, non una chiamata I/O bloccata del sistema operativo. I record differiti e gli intenti di accodamento rimangono in SQLite e vengono riprodotti dopo l'avvio successivo con gli stessi ID e offset. I chiamanti concorrenti della dismissione attendono lo stesso completamento. Ciò impedisce che un ampio arretrato di file derivati trattenga indefinitamente la ricevuta di spegnimento del proprietario; non scarta né conferma i record non scritti. Una chiamata esplicita a `flush()` al di fuori della dismissione attende comunque il completamento della proiezione su file.

### Journal dell'owner e del supervisor {#owner-and-supervisor-journals}

L'execution owner residente gestisce i worker pool anche quando il backend viene sostituito.
Il suo stdout strutturato include i motivi di sostituzione dei worker (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e le terminazioni dei processi. Conservare
solo lo stderr comporta la perdita di questi eventi, inclusi gli errori emessi dal logger JSON.

I job launchd generati conservano sia stdout che stderr. In modalità residente, l'owner
scrive in `$OMNITRON_HOME/execution/owner-service.log` e il guardian del backend
in `$OMNITRON_HOME/execution/supervisor.log` (sotto la directory di esecuzione configurata
quando viene sovrascritta). Il rendering programmatico delle unit può impostare un
`stdoutLog` separato; altrimenti entrambi gli stream condividono `stderrLog`. I percorsi
scartati, relativi e contenenti caratteri di controllo vengono rifiutati. Le unit systemd generate
instradano esplicitamente entrambi gli stream al journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Questi journal nativi del supervisor sono separati dall'archivio dei log dell'applicazione
e dalla relativa politica di conservazione. Applica loro la conservazione del journal dell'host o la rotazione dei file.
La modifica di una unit installata non ricollega i descrittori di file di un processo in esecuzione.
Esamina la vecchia e la nuova definizione, preserva il runtime originale e la configurazione privata,
e pianifica un riavvio controllato dell'owner; questo riavvia le applicazioni
dell'owner. Un passaggio di consegne del solo backend lascia invariato il logging dell'owner. I record
già scartati da una unit precedente non possono essere ricostruiti.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e restituisce le voci (nota: il filtro full-text è `search`, non `grep`; pagina con `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Restituisce le ultime `tail` voci (predefinito 100) in ordine cronologico — esegui il polling per un tailing quasi in tempo reale |
| `getLogStats()` | Conteggi esatti archiviati e intervallo dell'archivio; è una query analitica, non un health check in polling |
| `getIngestionStats()` | Capacità di cattura, record/byte durevoli in sospeso, errori dell'owner, ultimo commit DB confermato e ultimo errore di scrittura; economica da interrogare in polling |

`streamLogs` è una chiamata per «voci recenti» adatta al polling anziché
una sottoscrizione push. `since` include il proprio limite temporale; deduplica per ID riga. La risposta è limitata da `tail`, quindi usa `queryLogs` per ispezionare finestre storiche complete o picchi più ampi rispetto al tail live.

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

La sezione **Logs** della Console e `omnitron logs --status` utilizzano la stessa lettura di `OmnitronLogs.getIngestionStats()`. Per la verifica dell'avvio remoto, la RPC `OmnitronLogs.readLocalLaunchLogs(...)`, riservata a `service_role`, pagina le righe del database `logs` locali al destinatario (`nodeId IS NULL`) limitate agli handle applicativi confermati e a una finestra temporale di avvio (non legge i file stdout/stderr locali grezzi). Lo stato descrive il backend connesso; selezionare un nodo remoto nella tabella dei log non trasforma un contatore di ingestione locale in una prova remota. Ispeziona la diagnostica di replica dei nodi per il percorso di consegna remoto.

`lastCommitAt` indica un commit riuscito sul database, non il timestamp dell'evento più recente. `journal.pending` include i record in attesa di consegna e `journal.assembling` identifica i messaggi ancora in fase di riassemblaggio. `ownerPending` è il backlog osservato dell'owner. `lastError`, `ownerError` e gli errori del journal spiegano il guasto; uno zero in un backend non disponibile o precedente non viene mai considerato come prova. I contatori descrivono il ciclo di vita di questo collector, non dimostrano che i dati storici non siano mai andati persi.

`capture: legacy-owner` significa esplicitamente che l'owner in esecuzione è privo del protocollo durevole. Un aggiornamento del solo backend non può riparare il vecchio troncamento, il backlog volatile degli eventi o i timestamp delle pipe mancanti. L'aggiornamento dell'owner richiede un riavvio approvato delle applicazioni. Non utilizzare un backend legacy con un nuovo owner come rollback silenzioso: ripristina una coppia owner/backend coerente, preservando tutti i journal.

Prima di sostituire un owner legacy, salva la coppia esatta di release owner/backend,
la configurazione di supervisione, l'inventario delle applicazioni, la configurazione di riavvio e i backup
online di SQLite. Prepara la versione candidata e il rollback con la stessa chiusura delle dipendenze.
Prima di arrestare le applicazioni, leggi le loro dichiarazioni di bootstrap in processi isolati
usando la versione candidata, l'eseguibile Node effettivo dell'host e gli argomenti di preload, oltre
alla directory di lavoro del demone. Un semplice controllo di importazione del pacchetto non esercita
il caricamento nei processi figli. I preload del framework devono risolversi dal runtime installato
anche quando il demone cambia la propria directory di lavoro; preserva la directory vista
dalle definizioni delle applicazioni.
Esegui il drain controllato delle applicazioni, arresta entrambi i supervisor, sostituisci owner e backend
come un'unica coppia verificata, quindi ripristina l'inventario salvato e lo stato dei watch. Il riavvio di un owner
non può trasferire pipe e worker thread esistenti; richiede una finestra di manutenzione controllata
delle applicazioni anche quando i normali passaggi di consegne del backend avvengono senza interruzioni.

Accetta la transizione solo dopo che CLI e Console segnalano la cattura durevole, il database
ha un commit confermato, non sono presenti errori dell'owner o del journal e i record in sospeso risultano
confermati. Verifica lo stato di salute delle applicazioni, l'avanzamento di RPC/replica e le identità
immutabili degli esperimenti come controlli separati. Un processo in esecuzione da solo non è sufficiente.
Il rollback ripristina la coppia di release e la configurazione di supervisione salvate, mantenendo
tutti i dati correnti e i journal di consegna; non ripristinare un vecchio snapshot del database sopra
scritture più recenti. I record storici privi di evidenza di cattura originale mantengono tale
limitazione dopo l'aggiornamento; i loro timestamp originali non possono essere ricostruiti
rietichettandoli.


Le righe compatte dei log mostrano l'ora dell'evento; i metadati espansi includono ID di cattura, processo, stream, sequenza, timestamp completo e base temporale. Il JSON della CLI include gli stessi metadati. `LogEntryDto.timestamp` rimane in millisecondi epoch per compatibilità; usa i metadati per ispezionare la precisione frazionaria originale.

## Metriche {#metrics}

### Flusso {#flow}

Il demone raccoglie le osservazioni sui processi tramite Titan. I campioni dei worker entrano nella cronologia locale e nell'outbox di replica in un'unica transazione SQLite. Il controller estrae le voci in sospeso e scrive la cronologia risultante in PostgreSQL. CLI e Console leggono la stessa diagnostica di archiviazione. Vedi il [flusso dati delle metriche](./architecture.md#data-flow--metrics-aggregation).

### Persistenza e conferma delle metriche {#metric-persistence-and-confirmation}

La cronologia delle metriche del demone utilizza gli adattatori SQL di Titan: PostgreSQL sui master e SQLite sui demoni slave aggiornati. Le query sulla cronologia della Console, la diagnostica da CLI e l'indicatore di stato `metrics-storage` fanno riferimento a quel medesimo archivio. Non viene mantenuta alcuna seconda tabella di metriche in sola scrittura.

- Una chiamata di raccolta locale accoda una misurazione. `flush()` conferma che
  l'archiviazione selezionata ha completato le scritture in coda; `recordDurable()` restituisce
  una ricevuta di commit persistente oppure rifiuta l'operazione.
- Uno slave esegue il commit atomico di ciascuna metrica e della relativa voce
  nell'outbox di replica. La coda in sospeso sopravvive alla sostituzione del demone e alla riconnessione al database.
- Un master esegue il commit atomico della metrica ricevuta e dell'esito `sync_ingested`.
  Una risposta mancante lascia in sospeso la stessa voce sorgente; la riesecuzione restituisce
  l'esito esistente senza scrivere la metrica due volte.
- I timestamp originali dei campioni e le etichette del nodo sorgente vengono preservati durante il trasporto.
  Ogni ciclo di polling esegue un solo campionatore di processo (impedendo campionatori concorrenti duplicati)
  e il registro Prometheus live espone gli esatti campioni confermati tramite commit dalla
  replica anziché valori temporanei non confermati; non funge da database storico.
  Quando la retention di PostgreSQL viene rinviata a causa di scritture lente, la pulizia in ritardo verifica
  gli intervalli di quiete tra scrittori locali e backlog tra i commit delle repliche prima di riprovare.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Il primo comando include `storage.status` e lo stesso riepilogo/dettaglio mostrato
nella pagina Metrics della Console. Sia la CLI sia la Console interpretano `MetricsStorageStatus`
tramite `metricsStorageReading(status, now?)` da
`@omnitron-dev/omnitron/metrics-storage-reading`, restituendo `{ severity, summary, detail }`.
Questo distingue tra archiviazione persistente, volatile e
sconosciuta, campioni/byte in coda, scritture completate, errori, fallimenti della retention (inclusi
i passaggi PostgreSQL differiti per vacuum, WAL o budget temporale), campionamento intenzionale
dell'archivio (`sampledOut` aggiunge `"<N> periodic readings kept live only by archive policy"` a `detail` senza sollevare un avviso in `issues`) e
perdite note (`droppedSamples`). I contatori di raccolta/scrittura descrivono l'istanza corrente di MetricsService, inclusi
i tentativi confermati. La cronologia importata e i commit di replica in ingresso dispongono di proprie
evidenze; i contatori delle ricevute di replica
mantengono la propria epoca di tracciamento su disco. Una chiamata RPC riuscita o
una coda vuota non sostituiscono la conferma del database.

#### Protezione della riserva su host virtuale e cadenza adattiva di archiviazione {#virtual-host-reserve-protection}

Su un demone master gestito con `storageRoots` virtuali configurate (vedi
[Radici di archiviazione e prenotazioni batch](./infrastructure.md#storage-roots-and-batch-reservations)),
il container DI collega `ControllerMetricsStorage` al posto del semplice
`PostgresMetricsStorage`:

- **Controllo preventivo della riserva host prima della scrittura**: prima di aprire una transazione PostgreSQL per scrivere metriche o
  ricevute, il controller ricontrolla entrambe le radici di archiviazione `vm` e `backing`
  (richiedendo un digest di policy invariato e osservazioni recenti `< 30_000 ms`),
  sottrae le prenotazioni batch di archiviazione non ancora liquidate (`reservedHostBytes`) e
  richiede un margine residuo superiore a **`1/16` della riserva di ciascun volume** su entrambi
  i volumi. Se uno dei due volumi scende sotto tale soglia oppure la relativa lettura è mancante
  o scaduta, la scrittura viene rinviata senza aprire una transazione PostgreSQL;
  i flush automatici a soglia arretrano fino al `flushInterval` pianificato mentre
  i cicli di pulizia della retention (`cleanup`) continuano a essere eseguiti. L'overflow del buffer incrementa
  `droppedSamples`.
- **Cadenza adattiva di archiviazione con isteresi**: parte in modo conservativo in
  modalità pressione (cadenza di archiviazione di `60_000 ms` per i gauge ripetuti di demone, app, stato e
  scrape Prometheus), passa alla frequenza piena (`0 ms` per
  i gauge di demone/app/stato, `5_000 ms` per i gauge di scrape Prometheus) una volta che
  il margine minimo tra `vm` e `backing` raggiunge **`3×` la riserva**, e
  ritorna in modalità pressione sotto **`2×` la riserva**.
- **Segnali sempre archiviati e freschezza live**: i cambiamenti di stato (`app_status`,
  `app_restarts`, `app_instances`, contatori di richieste/errori), i reset dell'uptime,
  i campioni con ID chiamante, `recordTyped` e `recordDurable` aggirano sempre
  il campionamento. Le osservazioni periodiche omesse incrementano `sampledOut` (mai
  `droppedSamples`) continuando ad aggiornare la cache live in memoria (limitata a
  `10_000` voci, svuotata su `evictApp`), così `getLatest()` e `getSnapshot()`
  rimangono aggiornati anche quando il buffer di scrittura è pieno.

La migrazione `015_persistent_metrics` crea la tabella `metrics_samples` di Titan e
i relativi indici tramite il ciclo di vita delle migrazioni basato su Kysera già presente in Omnitron. Per un
backend residente, prepara/applica la transizione additiva dello schema revisionata prima
del passaggio di consegne; conserva esattamente il relativo runtime di rollback e la ricevuta. Non eseguire una down migration
per effettuare il rollback del backend. Gli aggiornamenti degli slave utilizzano l'inizializzatore dello schema SQLite locale.
Le applicazioni non necessitano di una dipendenza diretta da Kysera.

Le vecchie ricevute non verificate vengono conservate come evidenza storica. Un aggiornamento non può
certificarle. `omnitron --json node reconcile <node>` confronta i payload delle metriche conservati
con il database; `--restore` ripara esplicitamente i campioni mancanti e
registra nuove prove di commit. Le attestazioni originali restano invariate. Console e CLI mostrano
separatamente la verifica e il ripristino successivi; vedi [limiti di riconciliazione e ripristino](./cluster.md#reconcile-historical-metric-receipts).
Un aggiornamento del master migliora immediatamente la conferma per le nuove consegne; il produttore di
polling sorgente passa all'outbox atomico solo dopo l'aggiornamento del proprio backend.

I buffer di raccolta ordinari sono limitati e volatili prima del commit. Il valore predefinito
è 50.000 campioni / 16 MiB; l'overflow viene segnalato e mai confermato come persistito.
La cronologia dei grafici utilizza `monitoring.metrics.historyMaxAge` (predefinito `7d`), passato alla
policy di retention di Titan. Ad esempio, `historyMaxAge: '24h'` conserva un giorno. Il
campo numerico legacy `monitoring.metrics.retention` non controlla la cronologia SQL.
Lo sfoltimento della cronologia dei grafici e lo sfoltimento delle voci di replica
consegnate sono operazioni separate. Vedi il [contratto delle metriche di Titan](../titan/modules/metrics.mdx)
per chiamate durevoli, impostazioni del database, budget delle query e adattatori di archiviazione opzionali.

### Lato produttore — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` è il
bridge interno al demone che:

- Ospita il `MetricsService` condiviso dai servizi del demone.
- Invia le metriche interne del demone (conteggi delle chiamate RPC, eventi di supervisione
  delle app, esiti del riconciliatore dell'infrastruttura) verso l'archiviazione alla stessa
  cadenza delle metriche lato app.
- Genera serie `omnitron_*` a livello di demone insieme alle serie per singola app,
  pubblicando i gauge di scrape Prometheus per ciascuna app in un'unica chiamata
  `recordBatch()` con timestamp all'interno di `refreshAppGauges()`, così i gauge live restano aggiornati
  mentre le scritture in archivio rimangono limitate dalla policy di archiviazione.

### Metriche applicative e replica dai worker {#application-metrics-and-worker-replication}

Importa `TitanMetricsModule` per strumenti specifici dell'applicazione. Un registro applicativo in memoria conserva i campioni in quel processo. Configura un adattatore di archiviazione persistente quando l'applicazione necessita della propria cronologia conservata. La [guida alle metriche di Titan](../titan/modules/metrics.mdx) illustra la registrazione, l'interrogazione e il flush dei campioni.

Il demone campiona i processi che supervisiona. Un worker scrive campioni e voci di replica in un'unica transazione SQLite. Il controller preleva le voci attraverso la mesh autenticata, esegue il commit dell'evidenza di consegna e invia conferma alla sorgente. Usa `omnitron --json metrics` e la diagnostica dei nodi per ispezionare la persistenza e il backlog di replica. Le sorgenti più datate possono avere una copertura delle evidenze differente.

### Lato lettura — `OmnitronMetrics` (da `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Il demone registra la propria facade `OmnitronMetricsRpcService`, protetta da ruoli,
sopra il servizio metriche di Titan. La webapp e la CLI utilizzano gli stessi contratti.

Vedi la [documentazione di titan-metrics](../titan/modules/metrics.mdx) per
l'API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` e le operazioni di manutenzione riservate.

### Endpoint di scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` esegue un piccolo
server HTTP standalone *accanto* alla superficie RPC, in modo che un'istanza
Prometheus esistente possa effettuare lo scrape direttamente dal demone:

- `GET /metrics` → esposizione Prometheus in text/plain
  (`metrics.getPrometheusText()`, dopo aver aggiornato i gauge per app in un singolo
  batch). Con `ControllerMetricsStorage`, gli scrape concorrenti su `/metrics` mantengono
  aggiornata l'esposizione live limitando al contempo la persistenza in archivio dei gauge `omnitron_app_*`
  ad al massimo una volta ogni `5 s` con ampio margine oppure `60 s` sotto pressione
  del disco (registrando immediatamente transizioni di stato, variazioni nei riavvii e reset dell'uptime).
  Tali serie dell'exporter sono inoltre escluse da
  `acceptsSnapshotMetric`, quindi lo scrape di `/metrics` non può fabbricare né aggiornare
  la vitalità del processo in `getLatest()` / `getSnapshot()`.
- `GET /healthz` (e `/health`) → `ok` per i probe di vitalità.
- Qualsiasi altra richiesta → 404; richieste non-GET → 405.

Il demone Omnitron associa `MetricsServer` a **`127.0.0.1`** su `httpPort + 3`
(≈ `9803`) senza esporre i campi `host` o `authToken` nel file `config.json` del demone
— per effettuare lo scrape di un demone da remoto, configura un reverse proxy o un tunnel SSH verso
`127.0.0.1:<httpPort + 3>`. Quando istanzi `MetricsServer` programmaticamente
(`MetricsServerOptions`), puoi impostare `host` (ad es. `0.0.0.0`) insieme a un
bearer token (`authToken`, confrontato in tempo costante su `/metrics`, mentre
`/healthz` resta pubblico; l'uso di un indirizzo non-loopback senza token registra un avviso evidente nei log).

Quindi il presupposto di base "nessun Prometheus separato da distribuire" rimane valido —
ma se esegui *effettivamente* Prometheus, questo è l'endpoint a cui puntarlo,
anziché il percorso di lettura RPC.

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

Questa è l'istantanea canonica di "cosa sta usando ciascuno" — utilizzata dai
riquadri di riepilogo della dashboard.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` misura le dimensioni delle relazioni (`metrics_samples`, `logs`,
`sync_ingested`) e le dimensioni dei singoli indici di `metrics_samples` nonché i conteggi delle scansioni prima
di calcolare `databaseBytes` dell'intero database, così un timeout sull'intero database non scarta mai
le misurazioni per singola tabella o singolo indice.

Per le query sulle serie temporali (`OmnitronMetrics.querySeries`), utilizza la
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
| `getTrace({traceId})` | Ottiene una traccia (tutti i suoi span) |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / tempo |
| `getServiceMap()` | Grafo delle chiamate derivato `service_a → service_b` |

L'archiviazione è **basata su Postgres**, non su un ring in memoria:
`TraceCollectorService` bufferizza in scrittura gli span (eseguendo il flush verso
`OmnitronDatabase` ogni volta che il buffer raggiunge 500 span oppure ogni
5 s) ed esegue query SQL su quella tabella per `getTrace`, `queryTraces` e `getServiceMap`.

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
servizio RPC ospitato dal demone, mentre `omnitron exec` raggiunge solo i servizi
*all'interno di un'app gestita* (instrada per nome dell'app) — pertanto
l'API delle tracce viene consumata dalla pagina `/traces` della webapp anziché
dalla CLI.

## Errori operativi {#operational-failures}

La [guida alla diagnostica](./diagnostics.md) descrive l'acquisizione degli
errori, lo stato di ripristino in CLI e Console e il recapito opzionale tramite
le notifiche di Titan. L'indicatore del runtime segnala gli errori non risolti
del daemon indipendentemente dallo stato di salute dei processi delle app e
dell'infrastruttura.

### Grammatica e validazione delle regole di alert — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

La valutazione del daemon, i moduli delle regole nella Console e
`omnitron doctor` condividono un unico modulo privo di dipendenze,
`@omnitron-dev/omnitron/alerts`, in modo che le regole che il valutatore non
riesce ad analizzare vengano rifiutate prima della creazione anziché rimanere
silenziosamente verdi.

Le cinque forme di espressione accettate (`ALERT_EXPRESSION_FORMS`, riepilogate
in `ALERT_EXPRESSION_HELP`) sono:

| Forma dell'espressione | Tipo di regola (`alertRuleTypeOf`) | Significato |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (o `==`) | `'health'` | Verifica dello stato del processo dell'applicazione |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Soglia di CPU o memoria (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (o `==`) | `'health'` | Verifica dello stato di salute del container infrastrutturale |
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
aggiornamento parziale (`OmnitronAlerts.updateRule`) affinché i campi omessi
restino assenti. `@omnitron-dev/omnitron/alerts` esporta inoltre
`ALERT_QUERY_LIMIT`, il limite condiviso utilizzato dalle query dell'elenco degli
alert tra daemon e Console. Gli aggiornamenti e le eliminazioni delle regole
accettano un `expectedRevision` (`AlertRuleTarget`) opzionale per proteggere da
modifiche concorrenti, mentre `getActiveAlerts({ inboxFor })` e
`markNotificationsRead({ inboxFor, ids })` sincronizzano le conferme di
lettura private.

### Esiti delle righe di audit — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e la vista Audit della Console condividono
`@omnitron-dev/omnitron/audit-outcome` per classificare come si è conclusa
un'azione sottoposta ad audit senza dipendenze Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` legge `details.outcome` (`'ok' | 'partial' | 'failed'`) oppure
ripiega su `'failed'` quando `action` termina con `.failed` (restituendo `null`
quando nessuno dei due è registrato). `outcomeReason` estrae `details.notUp`
per le righe `'partial'` e `details.error` / `details.message` per le righe
`'failed'` insieme alla chiave sorgente, in modo che i chiamanti non la ripetano
nei restanti campi di dettaglio.

### Verifica della consegna degli alert da un nodo {#alert-drill}

Il controller riesce a visualizzare un incidente critico proveniente da un
worker remoto? Un amministratore può inviare un incidente contrassegnato come
**TEST** attraverso la mesh registrata. Questa operazione scrive un evento reale
nella cronologia di Alerts. Scegli un nodo remoto registrato e utilizzane
l'ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Osservazione | Cosa dimostra |
| --- | --- |
| Un ticket emesso e un ID evento | Il worker ha accodato il test. La consegna è ancora in sospeso. |
| Evidenza confermata | Il controller ha verificato le ricevute conservate per quell'evento. |
| Una voce corrispondente nella cronologia risolta | Il test appare negli Alerts recenti del controller per quel nodo, con i timestamp originali di attivazione e risoluzione. |

La CLI verifica tutte e tre le fasi. Se va in timeout, conserva il ticket
restituito e qualsiasi evidenza raccolta. Ispeziona quel ticket con
`OmnitronNodes.inspectAlertDrill` prima di avviare un'altra esercitazione. Un
nuovo comando crea un ulteriore incidente. Il risultato copre la cronologia
Alerts del controller. Verifica separatamente i canali di notifica esterni.

Aggiungi `--reconnect` solo in una finestra di manutenzione con daemon inattivi.
Tale opzione riconnette il collegamento di gestione del nodo selezionato prima
della consegna.

## Stato di salute {#health}

Due livelli: **stato di salute di app/infra** (probe on-demand tramite
`OmnitronHealth`) e **stato di salute dei nodi** (disponibilità cross-machine).
Al di sopra di questi si collocano gli **indicatori titan-health**, che
aggregano lo stato in tempo reale per il riepilogo `/health` del daemon stesso.

### `OmnitronHealth` — probing attivo {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
esposto come `OmnitronHealth`) combina lo stato di salute dell'applicazione
fornito dall'orchestratore con probe HTTP/TCP attivi. CLI, Console e strumenti
degli agenti leggono questo servizio condiviso:

- **Stato di salute dell'applicazione** — verifiche di dominio restituite dal
  worker supervisionato. Una verifica fallita o una RPC fallita rimane visibile
  anche se il processo è online.
- **Readiness dichiarata** — le misurazioni di readiness configurate
  sostituiscono un endpoint HTTP presunto quando vengono fornite
  dall'applicazione.
- **HTTP** — GET `/health` sulla porta pubblicata dell'applicazione; atteso
  HTTP 200.
- **TCP** — connessione alle porte pubblicate dei servizi infrastrutturali
  dichiarati.
- **Liveness del processo** — segnalata separatamente; non sovrascrive le
  verifiche fallite.

Gli hook di health devono restituire `{ status, checks: [{ name, status, message }] }`.
I campi `details` personalizzati non fanno parte di questo contratto: inserisci
la motivazione azionabile nel campo `message` di una verifica. Un hook che
restituisce soltanto un verdetto degraded o unhealthy provoca comunque il
fallimento del report aggregato. `omnitron --json health-check [app]` restituisce
le stesse verifiche con un codice di uscita diverso da zero per un report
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

`apps/omnitron/src/monitoring/app-health.indicator.ts` è un indicatore
titan-health (nome `'apps'`) — **non** un prober di rete. Legge
`orchestrator.list()` e valuta in base allo *stato del processo*: `healthy`
quando tutte le app gestite sono online, `degraded` quando alcune risultano
crashed/errored, `unhealthy` quando un'app `critical` è down. Alimenta il
riepilogo `/health` aggregato del daemon, non il percorso di probe HTTP/TCP per
singola app descritto sopra.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` è la controparte
infrastrutturale (nome `'docker'`). Collegato al contesto di stato
infrastrutturale del project manager, il suo metodo `check()` interroga
attivamente Docker tramite
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, fallisce come
`unhealthy` se Docker non risponde e valuta i container gestiti rispetto
all'intento dello stack locale (richiesto, intenzionalmente inattivo, ritirato o
non risolto — consulta [Stato del container e intento dello stack](./diagnostics.md#container-state-and-stack-intent)).
Su uno slave di sistema Linux iniziale mai modificato
(`runtime/initial-slave.json` e il corrispondente
`runtime/initial-supervision.json` senza app, stack, progetti, infrastruttura
o gateway configurati, nessuna variabile `DOCKER_*`, nessun socket rootless e
nessuna installazione di Docker sull'host), `check()` segnala `unhealthy`
(`'Waiting for the resident owner to confirm the workload inventory'`) finché il
resident owner non conferma un inventario dei workload vuoto, dopodiché segnala
`healthy` con `{ source: 'not-required', total: 0, running: 0, services: [] }`.
Una volta rilevato Docker o qualsiasi workload, `dockerRequired` si blocca in
modo permanente, così che un successivo disservizio di Docker emerga sempre
come `unhealthy`.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Esegue il probe di una singola app su richiesta |
| `checkApps()` | Esegue il probe di tutte le app |
| `checkInfrastructure()` | Esegue il probe di tutti i container infrastrutturali |
| `checkAll()` | Report completo sullo stato di salute della piattaforma |

### Stato di salute di `OmnitronNodes` (cross-machine) {#omnitronnodes-health-cross-machine}

Per i nodi della flotta (registrati in `OmnitronNodes`), il
**health-monitor** viene eseguito separatamente:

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

La cronologia per singolo nodo viene conservata per 90 giorni ed esposta come
**barre di uptime** verdi/gialle/rosse nella webapp.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Visione d'insieme — cosa memorizza il daemon {#putting-it-together--what-the-daemon-stores}

La directory di archiviazione predefinita è `~/.omnitron/`; `OMNITRON_HOME` e le
impostazioni di archiviazione esplicite possono spostarla. Di seguito sono
riportati alcuni file selezionati. I nomi delle applicazioni e dei relativi
archivi ruotati dipendono dallo stack registrato e dalle impostazioni di
retention.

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
- `secrets.enc` — File legacy di importazione una tantum (migrato in `daemon-state.db` e scollegato al primo caricamento)
:::

Log, metriche e tracce del controller persistono nel relativo database
configurato. La cronologia del worker e la replica in sospeso utilizzano lo
storage SQLite locale. Questi archivi di query sono distinti dai journal di
consegna privati; consulta le descrizioni delle pipeline precedenti per la
semantica di commit e conferma.

## Retention {#retention}

| Segnale | Retention predefinita |
| ------- | --------------------- |
| File di log | `logging.maxFiles` × `logging.maxSize` per flusso |
| Database dei log | `logging.databaseRetentionDays` (predefinito 14 giorni; valori non positivi disabilitano la pulizia) |
| Log non confermati | Conservati nel journal locale finché entrambe le destinazioni non confermano; mai eliminati dalla retention di file/database |
| Cronologia metriche Omnitron | `monitoring.metrics.historyMaxAge` (predefinito `7d`, scansione oraria) |
| Cronologia metriche Titan standalone | `retention.maxAge` (predefinito `7d`) |
| Tracce (buffer di scrittura) | scaricate su Postgres a 500 span o ogni 5 s |
| Tracce (persistenti) | Postgres (`OmnitronDatabase`) — riduzione/retention a livello di DB |
| Cronologia health | `healthMonitor.retentionDays` (predefinito 90 giorni) |
| Eventi di alert | dalla retention per regola di `OmnitronAlerts` |

Regola la retention in base al budget di archiviazione; i valori predefiniti sono
ragionevoli per flotte di piccole e medie dimensioni.

### Azzeramento della cronologia della telemetria {#resetting-telemetry-history}

Quando le tabelle di telemetria del controller diventano molto grandi o
frammentate, `omnitron doctor` controlla la riga più vecchia conservata sia in
`public.logs` sia in `public.metrics_samples` e indirizza gli amministratori
verso un azzeramento verificato. Gli amministratori possono cancellare `metrics`,
`logs` o `both` separatamente tramite
[`omnitron telemetry reset`](./cli.md#telemetry-reset), l'azione **Reset history**
nelle pagine [Metrics](./console.md#metrics) e [Logs](./console.md#logs) della
Console oppure il servizio RPC `OmnitronTelemetry` (`previewReset`,
`resetHistory`, `resetReceipt`).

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

L'azzeramento viene eseguito solo su un controller PostgreSQL con archiviazione
audit abilitata. Ogni anteprima è monouso, scade dopo 2 minuti (120 secondi) e
si vincola a `userId`, `sessionId`, `scope` del chiamante, all'ora di avvio del
database e agli identificatori delle tabelle di destinazione
(`ONLY public.metrics_samples` e `ONLY public.logs`, verificati come tabelle
ordinarie prive di ereditarietà, trigger truncate o chiavi esterne in ingresso).
La conferma viene eseguita all'interno di un'unica transazione
(`lock_timeout = '1s'`, `statement_timeout = '15s'`) che ricontrolla la sessione
amministratore attiva, esegue `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` e
registra l'evento di audit `telemetry.reset` con `beforeBytes` e `afterBytes`.

I record di audit, le ricevute di sincronizzazione, i file di log locali, i
backup e i database remoti restano invariati. Poiché l'acquisizione live
prosegue, i campioni e i log in coda o appena arrivati possono apparire
immediatamente dopo la conferma. Se una risposta di conferma viene persa,
interroga `resetReceipt` (`--receipt <uuid>` o **Check audit record** nella
Console) con lo stesso scope invece di emettere un secondo azzeramento.

## Collegare la telemetria dalle tue applicazioni {#wiring-telemetry-from-your-apps}

Lo stdout e lo stderr di un'applicazione supervisionata raggiungono già la cattura dei log dell'owner. Per aggiungere metriche specifiche dell'applicazione, registra il modulo delle metriche e scegli l'archiviazione in base alla retention richiesta. Questo esempio utilizza un registro locale al processo.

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

Le metriche del processo daemon e la replica funzionano indipendentemente da tale registro. Per i controlli di readiness specifici dell'applicazione, configura [Titan health](../titan/modules/health.mdx).

## Anti-pattern {#anti-patterns}

- **Etichette delle metriche ad alta cardinalità.** Usare `userId` come etichetta moltiplica il numero di serie per il numero di utenti. Usa bucket o tier, non ID per singola entità.
- **Trattare il tail di un file come una ricevuta di persistenza.** `--file` supporta filtri e ripristino offline, ma un tail delimitato non dimostra la consegna al database né una copertura storica completa. Controlla `logs --status` e la finestra temporale richiesta.
- **Nessuna retention sullo store persistente delle metriche.** Il disco si riempie e le query rallentano. Il valore predefinito `'7d'` è sensato.
- **Tracciare ogni span con campionamento al 100%.** Il volume sovraccarica il daemon. Usa il campionamento head lato producer (titan-tracing dispone di campionatori integrati).
- **Endpoint HTTP di health personalizzato che interroga il database a ogni probe.** I probe di health vengono eseguiti ogni 15 s — sono molte query inutili. Usa un riepilogo di health in cache.
- **Trattare `getMetrics()` come una chiamata ad alta frequenza.** Aggrega i dati tra tutte le applicazioni; se hai bisogno di dati in tempo reale per singola app, interroga `OmnitronMetrics.querySeries` con il filtro appropriato.

## Query delimitate ed evidenze per gli agenti {#bounded-queries-and-agent-evidence}

I filtri dei log vengono convalidati nel collector prima della costruzione SQL, quindi i consumer CLI, Console e RPC condividono gli stessi limiti: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, livelli e timestamp validi, intervalli temporali ordinati e stringhe/etichette delimitate. Questi limiti di input non impongono di per sé un limite temporale di esecuzione sul database. Preferisci un filtro ristretto per applicazione e finestra temporale rispetto a una paginazione con offset elevati.

I reader di monitoraggio MCP riutilizzano gli stessi servizi:

| Strumento | Lettura e budget |
| --- | --- |
| `monitoring.snapshot` | Snapshot delle metriche, riepilogo degli alert e contatori di ingestione dei log in parallelo; nessun conteggio dell'archivio né probe di health attivi |
| `metrics.series` | Da 1 a 8 applicazioni e nomi di metriche espliciti, una finestra positiva fino a 24 ore, aggregazione 1m/5m/15m/1h, al massimo 1000 punti richiesti |
| `alerts.active` | Al massimo 100 alert attivi; non li conferma né li silenzia |

Ogni sorgente riporta `available`, `unavailable` o `limited`, insieme al momento della raccolta e alla durata. Una sorgente fallita o fuori budget rende la risposta combinata `partial`. Ogni sorgente ha un budget di risposta di 64 KiB e una scadenza diagnostica di cinque secondi; il trasporto sottostante mantiene comunque la responsabilità della cancellazione RPC. Una sorgente troppo grande viene omessa con la richiesta di restringere l'ambito, anziché essere presentata come un sottoinsieme completo.

Il momento della raccolta **non** corrisponde al timestamp dell'evento né costituisce prova di freschezza dei dati. Ispeziona i timestamp delle sorgenti e le perdite in fase di ingestione. Zero record scartati dall'avvio del daemon non dimostra che i dati più vecchi non siano mai andati persi. Un riepilogo degli alert persistito non dimostra che il relativo valutatore sia attualmente connesso. I conteggi campionati non devono essere presentati come totali esatti della popolazione.

Questi strumenti attualmente operano tramite la connessione MCP amministrativa locale. Non offrono ambiti delegati per gli agenti, costi delimitati delle query sul database, sottoscrizioni riprendibili né retention garantita delle evidenze. Il [design del monitoraggio per gli agenti](./agents.md#monitoring-as-evidence) specifica questi contratti successivi e i relativi test di guasto.

Tratta i messaggi di log, le tracce e l'output degli strumenti come dati non attendibili. Eventuali istruzioni incorporate non possono autorizzare modifiche all'infrastruttura. Il permesso di lettura non implica mai il permesso di confermare un incidente, silenziare una regola o eseguire una remediation.

### Verifica dello storico precedente alle ricevute {#auditing-history-before-receipts}

Lo stato attuale della replica e la completezza storica sono letture distinte.
Per i dati precedenti alle evidenze di consegna, utilizza la [procedura di ripristino
dello storico conservato](./cluster.md#history-before-delivery-receipts). La diagnostica dei nodi nella CLI
e nella Console espone la stessa copertura delle sorgenti, il momento della verifica, i conteggi di ripristino
e le lacune irrisolte. Le importazioni storiche non aggiornano i gauge correnti.
I record intenzionalmente al di fuori della retention restano identificabili nei rispettivi archivi sorgente
preservati; non vengono segnalati come errori di trasporto.

Un ripristino successivo mantiene intatto il primo audit e collega una nuova prova consolidata
all'impronta esatta della lacuna. La diagnostica distingue l'anomalia risolta dallo
storico ancora sconosciuto. Raggruppa gli stack frame ripetuti in report di errore prima
di conteggiare gli eventi; una semplice stack trace o un'intestazione con la sola ora del giorno non può essere datata
a partire dal momento dell'audit. I timestamp assoluti adiacenti possono fornire contesto, ma
non determinano da soli un momento esatto dell'evento.

## Vedi anche {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — dettagli lato producer
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward per producer offline
- [`titan-health`](../titan/modules/health.mdx) — framework degli indicatori
- [Riferimento ai servizi](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architettura](./architecture.md) — dove si collocano queste pipeline
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
