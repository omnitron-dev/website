---
sidebar_position: 9
id: "it/omnitron/cluster"
slug: "/it/docs/omnitron/cluster"
title: "Cluster e fleet"
description: "Omnitron multi-nodo — elezione del leader, replica dello stato, operazioni di fleet."
locale: "it"
canonicalId: "omnitron/cluster"
canonicalSha256: "fbf8aeac9871a062"
---

# Cluster e fleet {#cluster-fleet}

Quando esegui Omnitron su più di un nodo, due sottosistemi li coordinano:
**cluster** (elezione del leader, coerenza del control plane) e **fleet**
(inventario dei nodi, query cross-node).

Questa pagina li descrive entrambi. Chi opera su un singolo nodo può saltarla —
nulla di tutto ciò viene eseguito senza `cluster.enabled: true` o nodi di fleet
registrati.

Verificato rispetto a `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Per un'introduzione visiva alla terminologia di owner, guardian, topologia dei nodi e Console, inizia dalla [guida all'architettura](./architecture.md).

## Due ruoli, due livelli {#two-roles-two-layers}

| Livello | Concetto | ID servizio |
| ------- | -------- | ----------- |
| Cluster | Leader / follower tra un piccolo insieme di demoni | `OmnitronCluster` |
| Fleet | Inventario dei nodi, operazioni di fleet cross-node | `OmnitronFleet`, `OmnitronNodes` |
| Sincronizzazione dello stato | Replica batch da demone a demone | `OmnitronSync` |

Un demone in `role: master` funge da control plane. Un demone in
`role: slave` viene eseguito in modo autonomo e si sincronizza verso il master tramite
`OmnitronSync`. Il coordinamento opzionale del cluster osserva l'attuale titolare del lease nel database tramite
`OmnitronCluster`; non trasferisce automaticamente la ownership delle applicazioni.

## Quando usare cosa {#when-to-use-what}

| Configurazione | Cosa usare |
| -------------- | ---------- |
| Singola macchina, nessuna HA richiesta | Nessuno dei due — `role: master` predefinito, nessun cluster |
| Più macchine, nessun concetto di leader (ogni demone indipendente) | Fleet — registra i nodi ed esegui query tra essi |
| Più controller che richiedono un'osservazione condivisa dell'autorità | Coordinamento opzionale tramite lease PostgreSQL; gli effetti esterni richiedono comunque il fencing lato destinatario |
| Multi-regione con nodi edge autonomi che si sincronizzano verso un master centrale | Pattern di ruolo fleet + master-slave (nessun cluster necessario) |

## Coordinamento autorevole basato su PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` utilizza ora il provider opzionale
`@omnitron-dev/titan-database/coordination`. Una riga in
`titan_database_leases` registra l'identità del controller, una nuova incarnazione per
ogni ciclo di vita del processo, un'epoca decimale persistente e la scadenza misurata da PostgreSQL.
La migrazione `016_cluster_lease` crea questa tabella tramite la facciata di migrazione di Omnitron.
Il provider non crea tabelle durante l'avvio.

Questo sostituisce la precedente implementazione di elezione tra peer. `requestVote` e
`leaderHeartbeat` non sono più metodi RPC. Un chiamante remoto non può annunciarsi
come leader, modificare un term o sopprimere le elezioni. Tutti i restanti metodi RPC del cluster
richiedono un'autorità autenticata.

Acquisizione e rinnovo eseguono il commit in modo sincrono. I contendenti si serializzano sulla
stessa riga del database; il rilascio di un lease preserva l'epoca anziché eliminarla.
Un nuovo titolare riceve un'epoca più alta. Una concessione scaduta non può essere rinnovata e un vecchio
titolare non può rilasciare il lease del proprio successore. Le stringhe decimali preservano epoche oltre
l'intervallo di interi sicuri di JavaScript.

PostgreSQL fornisce [inserimento con gestione dei conflitti](https://www.postgresql.org/docs/current/sql-insert.html),
[row locking](https://www.postgresql.org/docs/current/explicit-locking.html) e
[il clock del database](https://www.postgresql.org/docs/current/functions-datetime.html).
Tutti i contendenti devono utilizzare lo stesso database scrivibile. La relativa policy di ripristino/failover
deve preservare le epoche di cui è stato eseguito il commit. Si tratta di coordinamento supportato da database, non di un
quorum Raft indipendente né di un log di comandi Omnitron replicato.

### Autorità e fencing degli effetti {#authority-and-effect-fencing}

Un worker ammette l'arresto di uno stack gestito solo dopo aver verificato la firma Ed25519
del controller e aver letto il lease corrente sul nodo primario scrivibile di PostgreSQL. Il
piano firmato vincola cluster e nodo registrati, progetto e stack di origine, revisione
dell'owner, generazioni delle applicazioni, ID immutabili dei container e scadenza. Il worker
memorizza l'epoca più alta accettata nel proprio stato persistente e verifica nuovamente
l'autorità tra l'arresto delle applicazioni, il ritiro dell'infrastruttura e la rimozione dei container.
La perdita di un lease può lasciare un arresto parziale: ispeziona l'esito per singolo nodo e ottieni un nuovo
piano dal leader corrente prima di continuare. Le operazioni ammesse prima di un trasferimento possono
completarsi; un nodo non raggiungibile rimane non confermato.

Usa `PostgresLeaseStore.withLease` per gli effetti all'interno della stessa transazione PostgreSQL.
Il protocollo del destinatario supporta `stack.stop` e `stack.resume-installed`.
Il ripristino vincola l'ultimo arresto del nodo, le generazioni delle applicazioni, la release conservata, la configurazione
di avvio e il posizionamento a una nuova operazione firmata. Ciascun nodo verifica il lease
attivo prima di aprire il proprio owner e prima di inviare ciascun avvio. Un avvio già
ammesso può completarsi attraverso un trasferimento di leadership; gli avvii successivi richiedono l'autorità
corrente. Un piano di ripristino ha una finestra di ammissione di cinque minuti. I nuovi deploy e il provisioning dell'infrastruttura richiedono adattatori
destinatari separati. Consulta [Riprendere le applicazioni installate](./projects.md#resume-installed-applications). Il failover stateful richiede inoltre
un fence applicato dal servizio dati. Consulta i [gate di rilascio](./release-readiness.md).

Il controller limita la freschezza locale a partire da **prima** della propria richiesta al database, utilizzando
tempo monotonico e una guardia di scadenza wall-clock per la sospensione dell'host. Una risposta ritardata
non può avviare un nuovo intero ciclo di validità. Errori del database, mancato rinnovo o conferma
scaduta rendono il controller un follower. Le richieste pendenti non possono riattivarlo
dopo lo spegnimento o un step-down richiesto dall'operatore.

### Registrare un controller o un worker {#enroll-a-controller-or-worker}

Applica la migrazione Omnitron `016_cluster_lease` al database di autorità condiviso.
Configura l'ambiente del servizio del demone con `OMNITRON_CLUSTER_DATABASE_URL`.
Concedi ai controller i permessi `SELECT`, `INSERT` e `UPDATE` su `titan_database_leases`.
I worker richiedono solo `SELECT`. Le connessioni remote richiedono `sslmode=verify-full`.
Adotta una policy di failover del database che preservi le scritture dei lease confermate.

Imposta i campi seguenti nel file privato `$OMNITRON_HOME/config.json` dell'istanza.
Usa lo stesso ID cluster tra tutti i partecipanti e un ID destinatario univoco e stabile per
ciascuna installazione. Fissa il corrispondente `nodeId` di ogni target nella relativa topologia dello stack. L'indirizzo di un nodo
può cambiare indipendentemente dall'identità che ha accettato un'allocazione.

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

I due campi temporali sono opzionali. Ogni lease deve coprire almeno tre intervalli
di heartbeat. I controller necessitano anche di un'identità fleet locale per l'elezione. La registrazione
persistente di un worker rifiuta una configurazione mancante o un'identità diversa al riavvio.
Le normali fleet con un singolo controller possono utilizzare la modalità disabilitata predefinita.

## Servizio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metodo | Autorizzazione | Effetto |
| ------ | -------------- | ------- |
| `getClusterState()` | viewer/operator/admin o servizio del control plane | Coordinamento, motivazione dell'autorità, epoca, leader osservato e freschezza del lease |
| `stepDown()` | amministratore | Declassa localmente, rilascia questa epoca e attende un intervallo di lease prima di competere nuovamente |
| `isLeader()` | viewer/operator/admin o servizio del control plane | Indica se questo controller detiene attualmente una concessione fresca confermata |

```bash
omnitron cluster status
omnitron cluster step-down
```

Lo stato include `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
le operazioni lato destinatario supportate da questo backend in `fencedOperations`.
Usa `omnitron --json cluster status` nell'automazione. `participant` distingue tra
controller, worker registrato e demone standalone. I worker riportano la propria identità
registrata. Un peer legacy privo del servizio di diagnostica restituisce una partecipazione sconosciuta
e un codice di uscita CLI diverso da zero. Il preflight di ripristino verifica separatamente le capacità del process owner
e le evidenze conservate.
`term` è una stringa decimale dell'epoca, oppure `null` quando non è stata osservata alcuna autorità.
Un'osservazione scaduta non ha `leaderId`. Il precedente campo `votedFor` è stato rimosso.
La CLI riporta la stessa autorità e le stesse motivazioni restituite alla diagnostica dei nodi della Console.

Se il rilascio di un lease non può essere confermato, lo step-down segnala un errore; il controller
locale rimane declassato e il lease sul database scade normalmente. Non afferma mai
che un altro controller abbia già assunto il controllo. Anche lo spegnimento del processo
invalida i risultati pendenti di acquisizione o rinnovo prima di rilasciare l'autorità.

### Confine di aggiornamento {#upgrade-boundary}

Prepara l'espansione additiva dello schema e conserva un artefatto di rollback verificato
prima di sostituire un backend. I processi master/slave esistenti non richiedono l'attivazione del coordinamento
del cluster. Non mescolare controller con elezione peer legacy e controller con lease
in un control plane abilitato: disabilita l'elezione legacy su tutti i relativi
partecipanti prima di ammettere la nuova modalità di coordinamento. Questa modifica da sola
non trasferisce i carichi di lavoro in esecuzione né dimostra la sicurezza di un failover stateful.

## Sincronizzazione della configurazione — `ConfigSyncService` {#config-sync--configsyncservice}

Il demone crea un tracker degli hash di configurazione quando l'avvio del cluster ha successo su un controller.
Il tracker espone helper di confronto e sincronizzazione. La distribuzione automatica
dei file dell'ecosistema tra i controller non è collegata all'avvio del demone. Distribuisci
in modo indipendente le dichiarazioni revisionate su ciascun controller.

## Servizio RPC `OmnitronFleet` — inventario dei nodi {#omnitronfleet-rpc-service--node-inventory}

Distinto dai cluster. Una fleet è un qualsiasi insieme di nodi registrati;
non richiede l'elezione del leader.

| Metodo | Autorizzazione | Effetto |
| ------ | -------------- | ------- |
| `listNodes()` | viewer | Tutti i nodi di fleet registrati |
| `getNode({nodeId})` | viewer | Un nodo per ID |
| `getSummary()` | viewer | Stato di salute aggregato, conteggi |
| `registerNode(registration)` | operator | Aggiunge un nodo alla fleet |
| `removeNode({nodeId})` | operator | Rimuove il nodo |
| `setRole({nodeId, role})` | operator | Promuove / declassa |
| `drainNode({nodeId})` | operator | Svuota i carichi di lavoro da questo nodo |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### Liveness della fleet {#fleet-liveness}

Lo scheduler del master aggiorna la propria riga registrata all'intervallo di controllo di integrità configurato. Lo stato di salute e la connettività remoti derivano dai controlli sui nodi registrati e dalle osservazioni autenticate della mesh. Un chiamante non può aggiornare la liveness di un nodo arbitrario fornendo semplicemente il suo ID.

La soglia di rilevamento offline della fleet è determinata da
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` predefinito).

## `OmnitronNodes` — gestione estesa dei nodi {#omnitronnodes--extended-node-management}

Il servizio fleet mantiene il registro attivo; `OmnitronNodes` mantiene
l'**inventario registrato** (nodi dichiarati, credenziali SSH,
storico dello stato di salute). I due si sovrappongono ma servono a scopi diversi.

Categorie principali di metodi:

- **Inventario**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Connettività**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Storico**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configurazione dei controlli**: `getCheckConfig`, `setCheckConfig`
  (timeout ping/SSH/omnitron).

### Barre di uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` restituisce
lo storico dello stato di salute suddiviso in segmenti temporali. La web app lo utilizza
per le barre di disponibilità verde/giallo/rosso.

| Parametro | Predefinito (metodo RPC) |
| --------- | ------------------------ |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min per bucket) |

Ogni bucket riporta l'uptime ping / omnitron come percentuale `0.0–1.0`.
(Il worker health-monitor del demone mantiene una finestra di conservazione più lunga —
`retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — ma quei valori regolano l'archiviazione
dei controlli, non la finestratura predefinita di questo metodo.)

## Sincronizzazione dello stato — servizio `OmnitronSync` {#state-sync--omnitronsync-service}

Il meccanismo di replica master-slave. Gli slave raccolgono localmente metriche, log, tracce ed eventi di alert. Il master estrae i batch tramite la connessione Netron autenticata ogni 15 secondi, li acquisisce, quindi conferma la ricezione degli ID accettati, duplicati o esplicitamente scartati. Le voci non riuscite rimangono in sospeso.

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?})` | Lato slave: estrae i dati in sospeso senza attendere la sincronizzazione periodica |
| `ackDrained({ids, receipt?})` | Rilascia atomicamente gli ID e registra il relativo esito confermato, scartato o non verificato |
| `getSyncStatus()` | Byte ed età misurati della coda, cronologia persistente delle ricevute, avanzamento contiguo e perdite registrate |

Per la cronologia conservata, utilizza `readUnverifiedMetrics` e `acknowledgeReconciliation` tramite la [riconciliazione dal controller](#reconcile-historical-metric-receipts).
I metodi riservati alle macchine `issueAlertDrill` e `inspectAlertDrill` forniscono il
lato worker del [test di consegna degli alert](./observability.md#alert-drill).

### Credenziali di connessione {#connection-credentials}

Per i nodi registrati, il controller apre sempre un tunnel SSH Xec verso il demone e presenta il proprio token bearer esclusivamente al listener loopback numerico. Una porta TCP pubblica raggiungibile da sola consente soltanto un probe di liveness. Il dialer mesh integrato genera una credenziale `service_role` della durata di cinque minuti per ciascun nodo. Rinnova tale credenziale sullo stesso peer Netron 30 secondi prima della scadenza, accorpando le chiamate concorrenti e le letture heartbeat. Il tunnel SSH e le operazioni in esecuzione restano attivi. Il nodo verifica in modo indipendente l'identità firmata e la relativa scadenza a ogni invocazione.

Il rinnovo delle credenziali ha una scadenza massima di dieci secondi. Un fallimento impedisce l'invio dell'operazione in attesa e avvia una riconnessione con una nuova credenziale; non riesegue una mutazione applicativa. Una firma rifiutata svuota il segreto di firma del nodo memorizzato nella cache, mentre un timeout di trasporto non indica che il segreto sia errato. Lo stato mesh espone `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, senza materiale delle credenziali. CLI e Console distinguono un'identità scaduta da una connessione autenticata integra.

Aggiorna il master prima dei nodi quando introduci la scadenza dei token per chiamata: i master meno recenti non possono rinnovare l'identità di un peer ammesso. Un dialer personalizzato può fornire `refreshCredential` e `expiresAt`; le credenziali non rinnovabili richiedono una nuova connessione dopo la scadenza. Una connessione semplice non autenticata può eseguire un probe di liveness ma non può replicare.

L'autenticazione mesh richiede che il demone remoto confermi un principal `service_role` con scadenza finita. Un ping dimostra la raggiungibilità. La lettura di una versione di rilascio per l'ammissione, il polling di un outbox e l'invio di comandi richiedono tutti il peer autenticato. Più ID nodo registrati che puntano allo stesso indirizzo del demone rendono tale indirizzo non disponibile per il controllo finché la registrazione non diventa univoca.

I deployment degli stack utilizzano lo stesso host del demone registrato, la stessa porta e lo stesso ID nodo opzionale del mesh. Un errore del registro o del trust-store interrompe il deployment prima dell'invio SSH.

Per il bootstrap SSH, confronta il fingerprint dell'host osservato con una copia attendibile in modo indipendente prima di approvarlo. L'automazione utilizza il pin registrato per host, porta SSH e utente esatti. Senza un pin, Xec richiede una voce corrispondente già esistente nel file `known_hosts` dell'account del controller. Una nuova macchina necessita di una decisione di trust esplicita prima di poter ricevere credenziali. [Ispeziona e approva una chiave host.](./terminal.md#verify-the-host-before-connecting)

### Configurazione della sincronizzazione — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Progettata per una replica **eventually consistent**:
- Gli slave memorizzano nel buffer locale SQLite WAL con `synchronous=FULL` le categorie di dati abilitate. Il budget di byte configurato può rimuovere le voci non consegnate più vecchie; tali perdite vengono registrate.
- L'estrazione da parte del master riprende dopo la riconnessione autenticata; le voci non riuscite rimangono nel buffer.
- I tentativi di riconnessione utilizzano un backoff esponenziale; i processi applicativi continuano in modo indipendente.
- Batch idempotenti — sicuri da ritentare.
- Risoluzione dei conflitti: per la configurazione prevale il timestamp del master; i dati
  dello slave sono append-only.

### Flusso di sincronizzazione {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

Se il master è offline, le applicazioni slave continuano in modo indipendente. La replica
conserva i dati fino al budget di buffer configurato. Quando il master torna online, i dati
in sospeso vengono svuotati nei cicli successivi; lo stato conserva inoltre traccia di eventuali perdite.

### Lettura separata di connessione, backlog e consegna {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e i dettagli del nodo nella Console utilizzano la stessa interpretazione.
Un canale RPC connesso dimostra la raggiungibilità, non la replica. È necessario uno stato
aggiornato prima che il master segnali un avanzamento. Una coda vuota è svuotata; una
conferma recente con una coda recente indica che il nodo è al passo. Dati in sospeso vecchi indicano che sta recuperando,
mentre una coda priva di una conferma recente è in ritardo. Le durate sono misurate
sul nodo sorgente in modo che il disallineamento degli orologi tra host non generi ritardi fittizi.

I nuovi nodi riportano i byte esatti del payload UTF-8. `bufferSize` copre i payload in sospeso;
`retainedBufferSize` include anche le voci rilasciate in attesa della scadenza di conservazione. Nessuno dei due
rappresenta la dimensione su filesystem di SQLite, dei suoi indici o del WAL. Un singleton mantenuto da
trigger transazionali più ricerche indicizzate fornisce lo stato senza scansionare
l'intera coda a ogni poll. Gli schemi legacy utilizzano un fallback misurato.

L'oggetto opzionale `evidence` sopravvive alla sostituzione del demone e alla normale conservazione:

| Campo | Significato |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Ambito della cronologia registrata; nessuna garanzia viene dedotta per i dati precedenti |
| `producedThrough` | Sequenza locale più alta generata in questo buffer |
| `releasedThrough` | Sequenza contigua non più in sospeso; può includere scarti o rimozioni per limite di buffer |
| `committedThrough` | Ricevute persistenti contigue del payload a partire da `firstTrackedId`; si arresta a una voce in sospeso, non verificata o persa |
| `committedRows` | Voci confermate da un commit iniziale su database o da una successiva riconciliazione vincolata al payload |
| `discardedRows` | Voci rifiutate permanentemente e rilasciate dopo aver registrato il rifiuto |
| `unverifiedRows` | Voci rilasciate prive di prova persistente del payload |
| `evictedRows` | Voci non consegnate rimosse dai limiti del buffer locale |
| `lastCommittedAt`, `lastLossAt` | Timestamp persistiti per i commit confermati e le perdite note |
| `reconciliation` | Valori successivi `verifiedRows`, `restoredRows`, `lastReconciledAt` e ambito della prova (`master` o `source`) |

Un conteggio pari a zero per `unverifiedRows` copre questa epoca registrata a partire da `firstTrackedId`.
Le righe più vecchie nel buffer possono avere `syncOutcome = NULL` perché il rispettivo ricevitore è precedente
al tracciamento delle ricevute. Tale assenza non attesta né la persistenza né la perdita;
si trovano al di fuori di questa frontiera di riconciliazione e non vengono certificate tacitamente.

Questi campi di sequenza sono stringhe, per preservare la precisione degli interi. La frontiera
precedente alla prima voce tracciata indica che nessuna ricevuta contigua è stata ancora dimostrata.
I contatori si applicano all'epoca di tracciamento indicata. Le perdite restano visibili anche quando la
coda si svuota; un riavvio o un ciclo di conservazione non deve cancellarle.

Il master persiste l'esito di ogni ricevuta nella stessa transazione dei relativi dati.
Una risposta persa e un batch ripetuto mantengono tale esito: uno scarto precedente non
diventa mai un duplicato confermato. Se la registrazione di uno scarto fallisce, la sorgente mantiene
quella voce in sospeso. A partire dalla migrazione `015_persistent_metrics`, le metriche vengono
scritte tramite l'adapter PostgreSQL di Titan nella stessa transazione. Le ricevute riuscite
dimostrano quindi il commit sia del payload sia della relativa voce di registro. Il
timestamp di misurazione originale e il nodo sorgente autenticato vengono preservati.

Sui demoni slave aggiornati, l'adapter SQLite di Titan scrive la cronologia dei grafici e l'outbox
di replica in un'unica transazione. Una scrittura fallita sull'outbox esegue il rollback di entrambi;
i nuovi tentativi con gli stessi ID di campione non accodano duplicati. Questo sostituisce il
watermark di polling che poteva saltare campioni in ritardo. La conservazione dei grafici non rimuove mai
le voci outbox non ancora consegnate.

Le voci storiche `unverifiedRows` non vengono promosse automaticamente da un aggiornamento. Una
destinazione in memoria meno recente potrebbe aver ricevuto valori senza persistere i relativi
campioni originali. I nodi più vecchi possono ricevere subito nuove ricevute persistenti, ma necessitano
del proprio aggiornamento del backend per ottenere l'outbox locale atomico. I limiti del buffer e i contatori
delle perdite note continuano ad applicarsi; consulta la [diagnostica sulla persistenza delle metriche](./observability.md#metric-persistence-and-confirmation).

### Riconciliare le ricevute storiche delle metriche {#reconcile-historical-metric-receipts}

Utilizza `omnitron --json node reconcile <node>` per ispezionare le voci delle metriche conservate e
rilasciate. Aggiungi `--restore` quando si intende riparare la cronologia identificata.
Le pagine sono limitate per numero di voci e byte, fissano l'epoca e la frontiera della sorgente e restituiscono
un cursore keyset. La raccolta normale e la replica proseguono in modo indipendente.

Un campione corrisponde solo quando coincidono nome della metrica, applicazione, nodo sorgente, etichette,
timestamp originale e valore. I grafici ricampionati non sono campioni sorgente esatti.
Il riutilizzo di un'identità con contenuto diverso fa fallire la transazione. La cronologia mancante
viene ripristinata utilizzando la stessa identità stabile del campione e lo stesso adapter PostgreSQL di Titan della
normale acquisizione. Il ripristino di un punto vecchio non sostituisce l'ultimo valore del gauge.

Il journal `sync_reconciliations` del master registra una nuova prova `present` o `restored`,
l'hash del payload, l'identità del campione, l'epoca sorgente, l'esito originale del registro,
l'ID ricevuta e l'ora di verifica. I campioni ripristinati, le prove e i contatori riepilogativi
vengono committati insieme. L'attestazione originale `sync_ingested` viene preservata: una riparazione eseguita oggi
non dimostra che il ricevitore legacy abbia eseguito il commit dei dati al momento della consegna originale.

Sulla sorgente, la prova deve corrispondere al payload immutabile ancora conservato e all'epoca.
Il relativo journal, il decremento di `unverifiedRows` e l'incremento di `committedRows`
vengono committati in un'unica transazione SQLite WAL/FULL. La conferma riserva il
writer SQLite prima di leggere lo snapshot sorgente, così l'acquisizione live concorrente
non può invalidare un aggiornamento differito da lettura a scrittura. I campi originali `syncOutcome` e `syncedAt`
restano invariati. Pagine ripetute e risposte perse non possono conteggiare o ripristinare una voce
due volte. Ripeti lo stesso cursore dopo un errore; non è necessario alcun reset della coda o ripristino del database.
Altre categorie, payload eliminati dalla retention, voci rifiutate, contenuti in conflitto
e un'altra epoca non possono essere certificati tramite questo percorso di recupero delle metriche.

Il journal opzionale dispone di una propria cronologia con checksum `sync_reconciliation_migrations`,
utilizzando il runner di migrazione pubblico di Omnitron tramite Titan/Kysera. Aggiunge
due tabelle e lascia invariato il registro principale. Un worker revisionato compilato con
lo stesso codice può riconciliare un nodo più vecchio insieme al suo demone in esecuzione, senza
modificare la titolarità dell'applicazione o le unità di servizio. Fissa la versione e verifica il worker, usa
le dipendenze native esistenti del nodo e testa prima la riapertura del relativo database con il
runtime precedente. La CLI normale utilizza RPC e non installa mai un worker implicitamente.

Il ripristino rispetta `monitoring.metrics.historyMaxAge`; i dati già confermati ma mancanti
dopo la conservazione non vengono resuscitati tacitamente. Una prova registra un commit passato, non
una conservazione indefinita del payload né la disponibilità di repliche o backup. I journal delle prove conservano
hash e identità indipendentemente dalla conservazione dei grafici e delle code, senza i payload
completi. Finché rimane qualsiasi lacuna storica irrisolta o perdita registrata, la
frontiera contigua è conservativa e può rimanere al proprio confine precedente. Avanza
oltre tale incertezza solo quando tutte le lacune sono risolte e non restano perdite
note. CLI e Console distinguono i conteggi verificati/ripristinati dalla cronologia
irrisolta; un journal delle prove illeggibile rimane un errore diagnostico esplicito.

### Cronologia prima delle ricevute di consegna {#history-before-delivery-receipts}

I dati precedenti a `firstTrackedId` non dispongono di una prova durevole originale di consegna. Il normale comando `node reconcile` rimane deliberatamente all'interno della frontiera tracciata. Un audit separato della cronologia conservata può stabilire ciò che esiste attualmente senza riscrivere le attestazioni originali né spostare indietro tale frontiera.

Segui quest'ordine durante il recupero della cronologia legacy:

1. Preserva snapshot SQLite coerenti sui rispettivi nodi di origine prima che la conservazione della coda rimuova ulteriori prove. Inventaria gli snapshot più vecchi e i backup PostgreSQL; escludi i database di validazione e i record sintetici di smoke-test.
2. Verifica le identità sorgente sovrapposte rispetto al loro contenuto completo. Unisci gli snapshot ripetuti in base alla sequenza del buffer originale o all'UUID del log. Registra gli hash dei file sorgente, i limiti temporali esatti, il numero di righe e gli eventuali intervalli di sequenza mancanti.
3. Ispeziona le pagine delimitate rispetto alla destinazione. Una metrica deve corrispondere a nome, valore, timestamp ed etichette normalizzate originali. Un gauge ricampionato non è una misurazione originale. I vecchi log SQLite conservavano i millisecondi anziché la sequenza trasmessa in microsecondi: confrontali alla precisione conservata, includendo tutti i campi strutturati e il numero di record uguali.
4. Ripristina solo i record idonei mancanti. `reconcileHistoryPage` utilizza l'adattatore di transazione PostgreSQL di Titan; i payload, le prove di pagina e i contatori di avanzamento eseguono il commit insieme a impostazioni durevoli di PostgreSQL. Mantieni espliciti il trasporto autenticato, il runtime nativo e i budget di memoria/pagina nel worker di manutenzione revisionato. Il demone non ne installa né esegue mai uno implicitamente.
5. Ripeti un confronto dei contenuti in sola lettura dopo il ripristino. Preserva gli snapshot e il report di audit, includendo qualsiasi intervallo irrisolto o limitazione di precisione.

I file grezzi possono fornire eventi aggiuntivi assenti dagli snapshot del database. Preserva i file originali sul relativo host, includendo un intervallo di byte fisso per i file attivi. Importa solo i record con un timestamp assoluto affidabile e un'identità di evento univoca. Prima dell'inserimento, verifica sia il contenuto strutturato completo sia l'ora e il messaggio dell'evento esistente: una mancata corrispondenza nei metadati rappresenta un caso esplicitamente irrisolto, non il permesso di aggiungere un duplicato o sovrascrivere la vecchia riga. Mantieni archiviate le righe prive di data e i record multiriga incompleti; il conteggio delle righe fisiche non equivale a un conteggio degli eventi persi.

Una collisione di tempo/messaggio può essere risolta solo con ulteriori prove d'identità. Ad esempio, due record di ciclo di vita adiacenti possono indicare valori `workerId` diversi nello stesso millisecondo. Confronta le righe originali, i relativi hash e tutti i campi archiviati prima di trattarli come due eventi distinti. Un diverso valore di metadati da solo non stabilisce se l'evento sia mancante o se lo stesso evento sia stato trasformato.

Registra un recupero revisionato come un nuovo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (da `historyGapDigest`), `evidenceDigest` e una concisa `explanation`. Il riferimento deve corrispondere a una sorgente già verificata sullo stesso nodo e nella stessa categoria, con un conteggio positivo noto delle lacune pari al conteggio atteso della nuova sorgente. Il manifest originale e le prove di pagina rimangono invariati. Conteggi sconosciuti, impronte modificate, recuperi concorrenti e record scaduti non possono chiudere una lacuna. Solo la transazione finale con tutte le righe attese e la catena di hash corretta espone la prova di recupero separata. Si tratta di operazioni di manutenzione revisionate, non di una nuova RPC che accetta flag di risoluzione arbitrari.

`sync_history_sources` memorizza manifest immutabili e avanzamento; `sync_history_pages` memorizza gli hash ordinati delle pagine e i risultati dei commit. La loro cronologia separata delle migrazioni con checksum utilizza il runner di Omnitron/Titan/Kysera. Le pagine formano una catena di hash il cui digest finale e conteggio totale delle righe devono corrispondere al manifest della sorgente. Una risposta persa può ripetere la stessa pagina; dati modificati, una catena interrotta o un'identità in conflitto fanno fallire la transazione. Un'importazione parziale rimane esplicitamente parziale. L'acquisizione normale, i gauge in tempo reale, i contatori delle sorgenti e la proprietà delle applicazioni non subiscono alcuna alterazione.

Ispeziona la copertura con `omnitron node check <node>` oppure espandi **Cronologia prima delle ricevute · copertura e lacune** nella diagnostica del nodo della Console. Entrambi leggono lo stesso DTO `history`: limiti temporali della sorgente, righe verificate/attese, conteggi presenti/ripristinati, tempo di verifica, precisione conservata dei timestamp e lacune esplicite. Una lacuna recuperata mostra la propria spiegazione, il tempo di verifica e l'ID sorgente separato sotto `resolved`; le lacune irrisolte restano visibili. Un intervallo sorgente verificato non certifica la cronologia precedente. Un numero sconosciuto di righe mancanti rimane sconosciuto; una coda vuota non può trasformarlo in zero.

Rispetta la policy di conservazione configurata durante la riparazione. Il recupero delle metriche rifiuta i punti oltre il proprio orizzonte storico. I log mancanti al di fuori dell'orizzonte dei log selezionato vengono conteggiati come `expiredRows` e rimangono negli archivi sorgente preservati; non vengono reinseriti solo per essere nuovamente eliminati. Le prove di commit descrivono un audit in un momento specifico, non la conservazione permanente di ogni payload. I backup del database possono dimostrare in modo indipendente gli UUID dei log esistenti e il loro contenuto completo senza creare una seconda copia nella tabella attiva.

### Bundle nativi riproducibili dei nodi {#reproducible-native-node-bundles}

Prepara gli aggiornamenti del demone nativo accanto alla versione in esecuzione. Un bundle che include `package-lock.json` viene installato con `npm ci --omit=dev`; l'installer rifiuta qualsiasi modifica a quel lock prima di pubblicare la directory candidata. I bundle più vecchi privi di lock mantengono il proprio percorso di installazione, ma le versioni delle loro dipendenze transitive non sono congelate. Includi e valida un lock quando prepari un rollout ripetibile della flotta.

Installazione e attivazione sono separate. L'installazione verifica l'hash dell'archivio, installa in una nuova directory adiacente, esegue la relativa CLI e registra l'albero delle dipendenze risultante. Il riutilizzo di tale versione verifica la sua ricevuta di installazione completa. Non ripara in loco una release in esecuzione. Le dipendenze native devono essere compilate e testate per il sistema operativo, l'architettura e il runtime Node di destinazione; un runtime congelato su macOS non è un bundle Linux.

Un demone che detiene ancora la proprietà dei processi applicativi richiede un riavvio controllato per un aggiornamento completo del nodo. Acquisisci prima l'inventario esatto delle applicazioni in esecuzione e arrestate, la policy di avvio del progetto, la versione corrente del framework, la service unit, lo stato privato e la coda di replica. Ogni applicazione deve dichiarare se le sue dipendenze sono indipendenti o fornire un contratto reversibile di binding al framework. Verifica sia il binding candidato sia il ripristino del binding precedente su copie isolate prima della manutenzione. Preserva release, credenziali e dati dell'applicazione durante il rollback; non ripristinare mai un vecchio database di replica sopra voci raccolte dopo il backup.

Prima dell'attivazione, Omnitron legge le dichiarazioni di bootstrap su disco delle applicazioni precedentemente online utilizzando il reader isolato del candidato, l'eseguibile Node in servizio, gli argomenti di preload, la directory di lavoro e l'ambiente privato. Una lettura fallita rifiuta la transizione prima che qualsiasi processo venga arrestato o che qualsiasi dipendenza venga riassociata; CLI e Console ricevono lo stesso errore di aggiornamento. L'ambiente rimane sul nodo e non viene scritto nell'inventario né nelle ricevute di ripristino. I percorsi di bootstrap identici vengono controllati una sola volta, le applicazioni offline non vengono importate e le applicazioni classiche restano coperte dai rispettivi contratti di binding e integrità. La lettura ha una scadenza totale di due minuti. Ciò valida il loader rispetto ai binding applicativi correnti; non sostituisce il test dei binding candidati su copie isolate.

La lettura di una dichiarazione non importa ogni modulo del worker. Prima di commutare un runtime applicativo isolato o fissato, verifica il suo grafo fisico completo delle dipendenze npm così come gli hash dei pacchetti e gli addon nativi. Una dipendenza dichiarata come `process`, `buffer` o `events` è un pacchetto npm anche se Node dispone di un modulo builtin con lo stesso nome; un manifest che sostituisce il builtin può superare un controllo hash pur fallendo su un'importazione come `process/`. Conserva il verificatore e lo snapshot delle dipendenze di ciascuna registrazione insieme ai relativi artefatti e rifiuta gli snapshot incompleti prima di arrestare le applicazioni.

Aggiorna un nodo alla volta. Verifica lo stato di integrità, l'autenticazione RPC e l'avanzamento della replica di ogni applicazione precedentemente in esecuzione prima di passare al nodo successivo. Un demone in esecuzione da solo non soddisfa questo controllo. Il [workflow di handoff del backend](./backend-handoff.md) diventa disponibile solo dopo una transizione del proprietario residente preparata separatamente; un normale aggiornamento di bundle non modifica silenziosamente la proprietà dei processi né l'account di sistema.

### Aggiornamenti rolling e sostituzione del database {#rolling-upgrades-and-database-replacement}

Aggiorna il master e i nodi in modo indipendente. I nuovi master allegano una ricevuta con versione contenente `committedIds` e `discardedIds`; i vecchi nodi ignorano il campo aggiuntivo. I nuovi nodi continuano ad accettare i vecchi riscontri, registrandoli come non verificati. Un worker che effettua solo push verso un ricevitore personalizzato deve supportare il pull autenticato prima dell'aggiornamento del proprio controller. Verifica la presenza di uno stato della mesh aggiornato e di una nuova ricevuta prima di far avanzare il rollout.

Gli ID in sospeso esistenti rimangono invariati durante la migrazione SQLite. Le nuove voci accodate utilizzano sulla rete un'epoca di buffer casuale persistente e una sequenza. Un nuovo database locale non può quindi entrare in collisione con gli ID del database precedente nel registro del master. Una ricevuta proveniente da un'altra epoca viene rifiutata. Il ripristino di uno snapshot del database non equivale alla creazione di un nuovo database: ripristina l'intero stato congiuntamente e coordina il replay con il master. Non copiare tabelle né reimpostare manualmente le sequenze.

Le prove SQLite utilizzano il runner pubblico delle migrazioni di Omnitron, supportato da Titan e Kysera. Le modifiche allo schema e la cronologia delle migrazioni eseguono il commit insieme. La migrazione è additiva e non prevede un rollback automatico distruttivo. I master più vecchi possono confermare la ricezione di nuovi batch dei nodi, ma le loro ricevute rimangono non verificate. Dopo che un nodo inizia a emettere ID qualificati dall'epoca, il downgrade del suo binario richiede un piano di compatibilità esplicito: un produttore più vecchio tornerebbe agli ID numerici e potrebbe inviare nuovamente una voce in sospeso sotto una diversa chiave di registro. I controlli di compatibilità del backend coprono sia i registri delle migrazioni del master sia quelli del nodo locale. La migrazione del master `014_replication_receipts` contrassegna gli esiti storici come non verificati perché gli scarti precedenti non possono essere dedotti in modo affidabile. Il registro di deduplicazione ha una finestra di conservazione; non è un archivio illimitato exactly-once.

## Distribuire un aggiornamento di sistema Linux {#linux-system-delivery}

Un host Linux registrato può ricevere un operatore qualificato e un piano host
mentre i servizi correnti continuano a funzionare. Tratta la distribuzione e l'attivazione come
approvazioni separate. Utilizza un account amministratore e conserva gli
ID inbox originali, i digest dei manifest e le revisioni per ciascun host.

| Fase | Comando | Evidenze da conservare |
| --- | --- | --- |
| Identificare l'host | `omnitron fleet rollout delivery-recipient <node>` | Registrazione amministrativa fissata. Legge il record del controller senza contattare il nodo. |
| Ammettere l'archivio del ricevitore | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisione del catalogo locale dell'archivio originale e prova di qualificazione indipendente. |
| Associare il ricevitore | `omnitron fleet rollout import-receiver <binding>` | ID inbox locale e manifest per il destinatario selezionato. |
| Installare il ricevitore | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` restituisce un digest. `install` e `inspect` richiedono tale digest e il manifest originale. L'installazione lascia invariata la selezione del runtime. |
| Importare un operatore o un piano | `omnitron fleet rollout delivery-import <binding>` | Un'inbox locale e un manifest separati per ciascuna distribuzione. |
| Distribuire gli input | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserva il digest del destinatario ottenuto da `review`. Usalo per `operator` o `plan` e per successivi `inbox-status` o `inspect`. |
| Revisionare il passaggio | `omnitron fleet rollout system-transition prepare <inboxId>` | Usa l'inbox del **piano**, il relativo manifest, la revisione del destinatario e la revisione della selezione nativa. Verifica gli stack restituiti e i conteggi di applicazioni e container prima di approvare. |

Questi sono i nomi dei comandi. Usa `--help` della CLI fissata per verificare gli input richiesti.
Solo l'operazione `apply` della transizione può richiedere il passaggio revisionato. Sia `apply`
sia `recover` richiedono il digest di preparazione originale in `--review`, oltre
al digest del destinatario in `--recipient-review`.

**Se una risposta viene persa**, mantieni la stessa inbox. Per un'installazione del ricevitore, usa
`receiver inspect`. Per la distribuzione passiva, confronta `delivery inbox-status`
con `delivery inspect`. Per una transizione, verifica le ricevute originali dell'istanza e
dell'operatore prima di valutare un ripristino. L'invio di un'altra richiesta apply
può interrompere un passaggio già in corso.

### Dove subentra l'host {#linux-host-operations}

Sul destinatario, `omnitron service system-delivery` verifica l'endpoint
registrato, l'account e l'istanza fisica prima di ricevere i file.
`omnitron service system-transition` supervisiona una transizione revisionata di una coppia systemd.
La riconciliazione lato host può ispezionare un'operazione interrotta.
L'avvio in avanti (forward boot) dopo una sostituzione esterna richiede un digest `review-forward`
separato. `omnitron service system-transition-worker` è un worker nascosto
avviato dal meccanismo di transizione. Non invocarlo manualmente.

Consulta la [guida all'aggiornamento dell'host 0.4.40](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md)
per gli input di qualificazione, le condizioni di ammissione e le procedure di ripristino.

## Pattern multi-regione {#multi-region-patterns}

Usa un ID cluster e un database di autorità distinti per ciascuna regione indipendente. Un
singolo control plane cross-regione richiede che ogni partecipante raggiunga lo stesso
primario scrivibile entro il proprio budget di lease. I nodi amministrati in modo indipendente possono
utilizzare l'inventario della flotta e la replica senza registrarsi in un cluster.

## Perdita di connettività e failover del database {#connectivity-loss-and-database-failover}

Un controller partizionato perde la propria autorità utilizzabile quando il rinnovo fallisce o la
scadenza locale viene superata. Un worker che non riesce a leggere il primario autorevole
rifiuta un nuovo effetto di arresto. Uno standby leggibile non può autorizzare un arresto.
Dopo un ripristino del database, confronta la cronologia dei lease ripristinata con le epoche
accettate dai destinatari. Un'epoca precedente o un'incarnazione in conflitto alla stessa
epoca richiede riconciliazione. Mantieni i proprietari delle applicazioni esistenti e ispeziona
le ricevute del nodo prima di ritentare un'operazione parziale.

## Operazioni {#operations}

| Obiettivo | Comando |
| ---- | ------- |
| Verificare lo stato del cluster | `omnitron cluster status` |
| Rilasciare la leadership corrente (amministratore) | `omnitron cluster step-down` |
| Registrare un nodo | `omnitron node add --name N --host H ...` |
| Verificare tutti i nodi | `omnitron node check` |
| Svuotare un nodo (drain) | `omnitron --json` poi `OmnitronFleet.drainNode` (nessuna scorciatoia CLI al momento) |
| Connettività per nodo | `omnitron node check <id>` |
| Stato della flotta | `omnitron fleet status` |
| Integrità della flotta | `omnitron fleet health` |
| Metriche della flotta | `omnitron fleet metrics` |

## Anti-pattern {#anti-patterns}

- **Trattare un leader osservato come autorizzazione per un effetto successivo.** Richiedi
  un'epoca corrente a livello di transazione del database o presso il destinatario remoto.
- **Database indipendenti per controller nello stesso namespace di coordinamento.** Tutti i
  contendenti devono utilizzare un'unica autorità scrivibile il cui ripristino preservi le epoche.
- **Mescolare la votazione tra peer legacy con i lease PostgreSQL.** Fai transitare tutti i
  partecipanti abilitati tramite un piano revisionato prima di ammettere lavoro coordinato.
- **Eliminare le righe di lease scadute.** Questo reimposta le epoche di fencing; rilascia la proprietà
  senza eliminare la sua cronologia.
- **Attese illimitate su pool/lock.** Configura scadenze finite per l'acquisizione dal pool;
  le operazioni di lease limitano già gli statement SQL e le attese sui lock.
- **Trattare `OmnitronSync` come un RPC a bassa latenza.** È una replica
  batch con una cadenza nominale di pull dal master di 15 s. Per il coordinamento
  cross-daemon in tempo reale, utilizza una chiamata RPC diretta al servizio
  pertinente.
- **Modificare il file `state.json` di uno slave aspettandosi che si propaghi.**
  Gli slave dipendono dalla configurazione del master. Le modifiche vengono sovrascritte alla
  sincronizzazione successiva.

## Vedi anche {#see-also}

- [Architettura](./architecture.md#cluster-subsystem) — dove
  si colloca il cluster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Riferimento dei servizi](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campi di configurazione del cluster
