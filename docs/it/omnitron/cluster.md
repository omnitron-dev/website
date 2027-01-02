---
sidebar_position: 9
id: "it/omnitron/cluster"
slug: "/it/docs/omnitron/cluster"
title: "Cluster + Flotta"
description: "Omnitron multi-nodo — elezione del leader, replica dello stato, operazioni sulla flotta."
locale: "it"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# Cluster + flotta {#cluster-fleet}

Quando esegui Omnitron su più di un nodo, due sottosistemi
li coordinano: **cluster** (elezione del leader, coerenza del
control plane) e **fleet** (inventario dei nodi, operazioni tra nodi).

Questa pagina tratta entrambi. Gli operatori con un solo nodo possono saltarla — nulla
di tutto questo viene eseguito senza `cluster.enabled: true` o nodi fleet
registrati.

Verificato rispetto a `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Per un'introduzione visiva alla terminologia di owner, guardian, topologia dei nodi e Console,
inizia con [la guida all'architettura](./architecture.md).

## Due ruoli, due livelli {#two-roles-two-layers}

| Livello | Concetto | ID servizio |
| ------- | -------- | ----------- |
| Cluster | Leader / follower tra un piccolo insieme di demoni | `OmnitronCluster` |
| Fleet | Inventario dei nodi, operazioni fleet tra nodi | `OmnitronFleet`, `OmnitronNodes` |
| Sincronizzazione dello stato | Replica in batch da demone a demone | `OmnitronSync` |

Un demone con `role: master` funge da control plane. Un demone con
`role: slave` viene eseguito autonomamente e si sincronizza con il master tramite
`OmnitronSync`. Il coordinamento cluster opzionale osserva l'attuale titolare del lease del database tramite
`OmnitronCluster`; non trasferisce automaticamente la titolarità delle applicazioni.

## Quando usare cosa {#when-to-use-what}

| Configurazione | Uso |
| -------------- | --- |
| Macchina singola, nessuna HA necessaria | Nessuno dei due — `role: master` predefinito, nessun cluster |
| Più macchine, nessun concetto di leader (ogni demone indipendente) | Fleet — registra i nodi, esegui query su di essi |
| Più controller che richiedono un'osservazione condivisa dell'autorità | Coordinamento opzionale tramite lease PostgreSQL; gli effetti esterni richiedono comunque il fencing lato destinatario |
| Multi-region con nodi edge autonomi che si sincronizzano con un master centrale | Fleet + pattern di ruoli master-slave (nessun cluster necessario) |

## Coordinamento autorevole su PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` utilizza ora il provider opzionale
`@omnitron-dev/titan-database/coordination`. Una riga in
`titan_database_leases` registra l'identità del controller, una nuova incarnazione per
ciascun ciclo di vita del processo, un'epoca decimale durevole e la scadenza misurata da PostgreSQL.
La migrazione `016_cluster_lease` crea questa tabella tramite la facade di migrazione di Omnitron.
Il provider non crea tabelle durante l'avvio.

Questo sostituisce la precedente implementazione di elezione tra peer. `requestVote` e
`leaderHeartbeat` non sono più metodi RPC. Un chiamante remoto non può auto-annunciarsi
come leader, modificare un termine o sopprimere le elezioni. Tutti i restanti metodi RPC del cluster
richiedono un'autorità autenticata.

L'acquisizione e il rinnovo vengono confermati in modo sincrono. I contendenti si serializzano attraverso la
stessa riga del database; il rilascio di un lease preserva l'epoca anziché eliminarla.
Un nuovo owner riceve un'epoca più alta. Una concessione scaduta non può essere rinnovata e un vecchio
owner non può rilasciare il lease del proprio successore. Le stringhe decimali preservano epoche superiori
all'intervallo sicuro degli interi di JavaScript.

PostgreSQL fornisce [inserimento con gestione dei conflitti](https://www.postgresql.org/docs/current/sql-insert.html),
[blocco a livello di riga](https://www.postgresql.org/docs/current/explicit-locking.html) e
[l'orologio del database](https://www.postgresql.org/docs/current/functions-datetime.html).
Tutti i contendenti devono utilizzare lo stesso database scrivibile. La sua politica di ripristino/failover
deve preservare le epoche confermate. Si tratta di coordinamento basato su database, non di un
quorum Raft indipendente né di un log di comandi Omnitron replicato.

### Autorità e fencing degli effetti {#authority-and-effect-fencing}

Un worker ammette l'arresto di uno stack gestito solo dopo aver verificato la firma Ed25519
del controller e aver letto il lease corrente sul primario PostgreSQL scrivibile. Il
piano firmato vincola il cluster e il nodo registrati, il progetto e lo stack di origine, la revisione
dell'owner, le generazioni delle applicazioni, gli ID immutabili dei container e la scadenza. Il worker
memorizza l'epoca più alta accettata nel proprio stato durevole. Verifica nuovamente l'autorità
tra l'arresto dell'applicazione, la dismissione dell'infrastruttura e la rimozione del container.
Un lease perso può lasciare un arresto parziale. Ispeziona l'esito per ciascun nodo e ottieni un nuovo
piano dal leader corrente prima di continuare. Il lavoro ammesso prima di un trasferimento può
essere completato. Un nodo irraggiungibile rimane non confermato.

Usa `PostgresLeaseStore.withLease` per gli effetti all'interno della stessa transazione PostgreSQL.
Il protocollo del destinatario supporta `stack.stop` e `stack.resume-installed`.
Il ripristino vincola l'ultimo arresto del nodo, le generazioni delle applicazioni, la release conservata, la configurazione
di avvio e il posizionamento a una nuova operazione firmata. Ciascun nodo verifica il lease attivo
prima di aprire il proprio owner e prima di inviare ogni avvio. Un avvio già
ammesso può completarsi attraverso un trasferimento di leadership. Gli avvii successivi richiedono l'autorità
corrente. Un piano di ripristino ha una finestra di ammissione di cinque minuti. I nuovi deploy e il provisioning dell'infrastruttura richiedono
adapter destinatari separati. Consulta [Ripristinare applicazioni installate](./projects.md#resume-installed-applications). Il failover stateful richiede inoltre
un fence applicato dal servizio dati. Consulta i [gate di rilascio](./release-readiness.md).

Il controller delimita la freschezza locale a partire da **prima** della propria richiesta al database, utilizzando
il tempo monotonico e una guardia di scadenza basata sul wall-clock per la sospensione dell'host (e verificando
`NodeLease.authorizeRenewal` prima di estendere un lease). Una risposta ritardata
non può avviare una nuova durata completa. Un errore del database, un rinnovo perso o una conferma
scaduta rendono il controller un follower. Le richieste pendenti non possono riattivarlo
dopo lo spegnimento o una rinuncia richiesta dall'operatore.

### Registrare un controller o un worker {#enroll-a-controller-or-worker}

Applica la migrazione Omnitron `016_cluster_lease` al database di autorità condiviso.
Configura l'ambiente del servizio demone con `OMNITRON_CLUSTER_DATABASE_URL`.
Assegna ai controller `SELECT`, `INSERT` e `UPDATE` su `titan_database_leases`.
I worker richiedono solo `SELECT`. Le connessioni remote richiedono `sslmode=verify-full`.
Usa una politica di failover del database che preservi le scritture di lease confermate.

Imposta i seguenti campi nel file privato `$OMNITRON_HOME/config.json` dell'istanza.
Usa lo stesso ID cluster tra tutti i partecipanti e un ID destinatario univoco e stabile per
ciascuna installazione. Fissa il corrispondente `nodeId` di ciascun target nella sua topologia di stack. L'indirizzo
di un nodo può cambiare indipendentemente dall'identità che ha accettato un'allocazione.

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

I due campi di temporizzazione sono opzionali. Ogni lease deve coprire almeno tre intervalli di
heartbeat. I controller necessitano anche di un'identità fleet locale per l'elezione. La registrazione
durevole di un worker rifiuta una configurazione mancante o un'identità diversa al riavvio.
Le normali fleet con un singolo controller possono utilizzare la modalità disabilitata predefinita.

## Servizio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metodo | Auth | Effetto |
| ------ | ---- | ------- |
| `getClusterState()` | viewer/operator/admin o servizio di control plane | Coordinamento, motivo dell'autorità, epoca, leader osservato e freschezza del lease |
| `stepDown()` | administrator | Retrocede localmente, rilascia questa epoca e attende un intervallo di lease prima di competere nuovamente |
| `isLeader()` | viewer/operator/admin o servizio di control plane | Indica se questo controller detiene attualmente una concessione fresca confermata |

```bash
omnitron cluster status
omnitron cluster step-down
```

Lo stato include `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
le operazioni destinatario supportate da questo backend in `fencedOperations`.
Usa `omnitron --json cluster status` nell'automazione. `participant` distingue un
controller, un worker registrato e un demone standalone. I worker riportano la propria identità
registrata. Un peer legacy privo del servizio di diagnostica produce una partecipazione sconosciuta
e un codice di uscita CLI diverso da zero. Il preflight di ripristino verifica separatamente le capacità del process owner
e le evidenze conservate.
`term` è una stringa di epoca decimale, oppure `null` quando non è stata osservata alcuna autorità.
Un'osservazione scaduta non ha `leaderId`. Il precedente campo `votedFor` è stato rimosso.
La CLI riporta le stesse autorità e gli stessi motivi restituiti alla diagnostica dei nodi della Console.

Se non è possibile confermare il rilascio di un lease, lo step-down segnala un errore; il controller
locale rimane retrocesso e il lease nel database scade normalmente. Non dichiara mai
che un altro controller abbia già assunto il controllo. Anche lo spegnimento del processo
invalida i risultati pendenti di acquisizione/rinnovo prima di rilasciare l'autorità.

### Limite di aggiornamento {#upgrade-boundary}

Prepara l'espansione additiva dello schema e conserva un artefatto di rollback verificato
prima di sostituire un backend. I processi master/slave esistenti non richiedono
l'abilitazione del coordinamento cluster. Non mescolare controller con elezione tra peer legacy e
controller basati su lease in un control plane abilitato: disabilita l'elezione legacy su tutti
i relativi partecipanti prima di ammettere la nuova modalità di coordinamento. Questa modifica da sola
non trasferisce i workload in esecuzione né dimostra la sicurezza di un failover stateful.

## Sincronizzazione della configurazione — `ConfigSyncService` {#config-sync--configsyncservice}

Il demone crea un tracker degli hash di configurazione quando l'avvio del cluster ha successo su un controller.
Il tracker espone helper di confronto e sincronizzazione. La distribuzione automatica
dei file di ecosistema tra controller non è collegata all'avvio del demone. Esegui il provisioning
delle dichiarazioni revisionate su ciascun controller in modo indipendente.

## Servizio RPC `OmnitronFleet` — inventario dei nodi {#omnitronfleet-rpc-service--node-inventory}

Distinto dai cluster. Una fleet è qualsiasi insieme di nodi registrati;
non necessitano di elezione del leader.

| Metodo | Auth | Effetto |
| ------ | ---- | ------- |
| `listNodes()` | viewer | Tutti i nodi fleet registrati |
| `getNode({nodeId})` | viewer | Un nodo per ID |
| `getSummary()` | viewer | Stato di salute aggregato, conteggi |
| `registerNode(registration)` | operator | Aggiunge un nodo alla fleet |
| `removeNode({nodeId})` | operator | Rimuove |
| `setRole({nodeId, role})` | operator | Promuove / retrocede |
| `drainNode({nodeId})` | operator | Imposta un blocco di posizionamento dell'endpoint (`{ success, drainRevision }`); i processi in esecuzione restano attivi |
| `resumeNode({nodeId, drainRevision})` | operator | Rimuove il blocco di posizionamento quando l'heartbeat del nodo è fresco (`<= 30s`) e `drainRevision` corrisponde |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Rimuove il blocco di posizionamento su un nodo offline e lo contrassegna come offline |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` riporta anche `drainingNodes` accanto ai conteggi online/offline. Il draining imposta un blocco di ammissione su quell'esatto endpoint (`host` senza distinzione tra maiuscole e minuscole + `port`), in modo che i nuovi posizionamenti lo saltino mentre i workload in esecuzione restano online finché non vengono migrati o arrestati esplicitamente.

### Vitalità della fleet {#fleet-liveness}

Lo scheduler del master aggiorna la propria riga registrata all'intervallo di controllo di integrità configurato. Lo stato di salute e la connettività remoti derivano dai controlli sui nodi registrati e dalle osservazioni autenticate della mesh. Un chiamante non può aggiornare la vitalità di un nodo arbitrario fornendone l'ID.

La soglia di rilevamento offline della fleet è determinata da
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` predefinito).

## `OmnitronNodes` — gestione estesa dei nodi {#omnitronnodes--extended-node-management}

Il servizio fleet contiene il registro attivo; `OmnitronNodes` contiene
l'**inventario registrato** (nodi dichiarati, credenziali SSH,
cronologia dei controlli). Si sovrappongono ma servono a scopi diversi.

Categorie principali dei metodi:

- **Inventario**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Connettività**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Cronologia**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configurazione controlli**: `getCheckConfig`, `setCheckConfig`
  (timeout ping/SSH/omnitron).
- **Rollout e registrazione Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` insieme alle operazioni di distribuzione,
  anteprima, transizione e coppia di utenti (56 metodi pubblici in totale).

### Barre di uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` restituisce
lo stato di salute storico suddiviso in segmenti temporali. La webapp utilizza
questo metodo per le barre di disponibilità verde/giallo/rosso.

| Parametro | Predefinito (metodo RPC) |
| --------- | ------------------------ |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min per bucket) |

Ciascun bucket riporta l'uptime ping / omnitron come percentuale
`0.0–1.0`. (Il worker health-monitor del demone mantiene una finestra di conservazione
più lunga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ma questi parametri regolano l'archiviazione dei controlli, non la
finestra predefinita di questo metodo.)

## Sincronizzazione dello stato — servizio `OmnitronSync` {#state-sync--omnitronsync-service}

Il meccanismo di replica master-slave. Gli slave raccolgono localmente metriche, log, tracce ed eventi di avviso. Il master preleva i batch tramite la connessione Netron autenticata ogni 15 secondi, li acquisisce e poi conferma gli ID accettati, duplicati o esplicitamente scartati. Le voci non riuscite rimangono in sospeso.

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?})` | Lato slave: estrae i dati in sospeso senza attendere la sincronizzazione periodica |
| `ackDrained({ids, receipt?})` | Rilascia atomicamente gli ID e registra il relativo esito confermato, scartato o non verificato |
| `getSyncStatus()` | Byte/età misurati della coda, cronologia delle ricevute durevoli, avanzamento contiguo e perdite registrate |

Per la cronologia conservata, utilizza `readUnverifiedMetrics` e `acknowledgeReconciliation` tramite la [riconciliazione del controller](#reconcile-historical-metric-receipts). I metodi riservati alle macchine `issueAlertDrill` e `inspectAlertDrill` forniscono il lato worker dell'[esercitazione sulla consegna degli avvisi](./observability.md#alert-drill).

### Credenziali di connessione {#connection-credentials}

Per i nodi registrati, il controller apre sempre un tunnel SSH Xec verso il demone e presenta il proprio bearer token solo al listener di loopback numerico. Una porta TCP pubblica raggiungibile consente da sola soltanto una sonda di liveness. Il dialer mesh integrato genera una credenziale `service_role` della durata di cinque minuti per ciascun nodo. Rinnova tale credenziale sullo stesso peer Netron 30 secondi prima della scadenza, aggregando le chiamate concorrenti e le letture di heartbeat. Il tunnel SSH e le operazioni in esecuzione restano attivi. Il nodo verifica in modo indipendente l'identità firmata e la relativa scadenza a ogni invocazione.

Il rinnovo delle credenziali ha una scadenza di dieci secondi. Un fallimento impedisce l'invio dell'operazione in attesa e avvia una riconnessione con una nuova credenziale; non riesegue una mutazione applicativa. Una firma rifiutata cancella il segreto di firma del nodo memorizzato nella cache, mentre un timeout di trasporto non indica che il segreto sia errato. Lo stato della mesh espone `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, senza esporre il materiale delle credenziali. CLI e Console distinguono un'identità scaduta da una connessione autenticata integra.

Aggiorna il master prima dei nodi quando introduci la scadenza dei token per chiamata: i master meno recenti non possono rinnovare l'identità di un peer ammesso. Un dialer personalizzato può fornire `refreshCredential` ed `expiresAt`; le credenziali non rinnovabili richiedono una nuova connessione dopo la scadenza. Una semplice connessione non autenticata può verificare la liveness ma non può replicare.

L'autenticazione della mesh richiede che il demone remoto confermi un principal `service_role` con una scadenza finita. Un ping dimostra la raggiungibilità. La lettura di una versione di rilascio per l'ammissione, il polling di una outbox e l'invio di comandi richiedono tutti il peer autenticato. Più ID nodo registrati che puntano allo stesso indirizzo del demone rendono tale indirizzo non disponibile per il controllo finché la registrazione non diventa univoca.

I deployment degli stack utilizzano lo stesso host del demone registrato, la stessa porta e lo stesso ID nodo opzionale della mesh. Un errore del registro o del trust-store arresta il deployment prima dell'invio SSH.

Per il bootstrap SSH, confronta l'impronta digitale dell'host osservata con una copia attendibile in modo indipendente prima di approvarla. L'automazione utilizza il pin registrato per l'host, la porta SSH e l'utente esatti. Senza un pin, Xec richiede una voce corrispondente esistente nel file `known_hosts` dell'account del controller. Una nuova macchina necessita di una decisione esplicita di attendibilità prima di poter ricevere credenziali. [Ispeziona e approva una chiave host.](./terminal.md#verify-the-host-before-connecting)

### Configurazione della sincronizzazione — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Progettato per una replica **eventually consistent**:
- Gli slave memorizzano nel buffer locale SQLite WAL con `synchronous=FULL` le categorie di dati abilitate. Il budget di byte configurato può espellere le voci non consegnate più vecchie; tali perdite vengono registrate.
- Il pull del master riprende dopo la riconnessione autenticata; le voci non riuscite rimangono nel buffer.
- I tentativi di riconnessione utilizzano il backoff esponenziale; i processi applicativi continuano in modo indipendente.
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

Se il master è offline, le applicazioni slave continuano in modo indipendente. La replica conserva i dati fino al budget del buffer configurato. Quando il master torna disponibile, i dati in sospeso vengono svuotati nei cicli successivi; lo stato conserva inoltre traccia di eventuali perdite.

### Lettura separata di connessione, backlog e consegna {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e i dettagli del nodo nella Console utilizzano la stessa interpretazione tramite l'entry point browser-safe `@omnitron-dev/omnitron/sync-reading`:

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

Un canale RPC connesso dimostra la raggiungibilità, non la replica. È necessario uno stato aggiornato prima che il master segnali un avanzamento. Una coda vuota è svuotata (`drained`); una conferma recente con una coda giovane è al passo (`keeping up`). Dati in sospeso datati indicano un recupero in corso (`catching up`), mentre una coda priva di una conferma recente è in ritardo (`behind`). Le durate vengono misurate sul nodo sorgente affinché il disallineamento degli orologi degli host non introduca ritardi fittizi.

I nuovi nodi riportano i byte esatti del payload UTF-8. `bufferSize` copre i payload in sospeso; `retainedBufferSize` include anche le voci rilasciate in attesa di scadenza della retention. Nessuno dei due rappresenta la dimensione su filesystem di SQLite, dei suoi indici o del WAL. Un singleton mantenuto da trigger transazionali più ricerche indicizzate fornisce lo stato senza scansionare l'intera coda a ogni polling. Gli schemi legacy utilizzano un fallback misurato.

L'oggetto opzionale `evidence` sopravvive alla sostituzione del demone e alla normale retention:

| Campo | Significato |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Ambito della cronologia registrata; nessuna garanzia viene dedotta per i dati precedenti |
| `producedThrough` | Sequenza locale più alta generata in questo buffer |
| `releasedThrough` | Sequenza contigua non più in sospeso; può includere scarti o espulsioni |
| `committedThrough` | Ricevute durevoli contigue dei payload a partire da `firstTrackedId`; si arresta in corrispondenza di una voce in sospeso, non verificata o persa |
| `committedRows` | Voci confermate da un commit iniziale su database o da una successiva riconciliazione vincolata al payload |
| `discardedRows` | Voci rifiutate in modo permanente e rilasciate dopo aver registrato il rifiuto |
| `unverifiedRows` | Voci rilasciate prive di prova durevole del payload |
| `evictedRows` | Voci non consegnate rimosse dai limiti locali del buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamp persistenti per i commit confermati e le perdite note |
| `reconciliation` | Valori successivi `verifiedRows`, `restoredRows`, `lastReconciledAt` e ambito della prova (`master` o `source`) |

Un conteggio di `unverifiedRows` pari a zero copre questa epoca registrata a partire da `firstTrackedId`. Le righe più vecchie nel buffer possono avere `syncOutcome = NULL` perché il loro ricevitore è precedente alla contabilizzazione delle ricevute. Tale assenza non attesta né persistenza né perdita; tali righe sono al di fuori di questa frontiera di riconciliazione e non vengono certificate silenziosamente.

Questi campi di sequenza sono stringhe per preservare la precisione intera. La frontiera precedente alla prima voce tracciata indica che nessuna ricevuta contigua è stata ancora dimostrata. I contatori si applicano all'epoca di tracciamento indicata. Le perdite restano visibili anche quando la coda si svuota; un riavvio o un passaggio di retention non deve cancellarle.

Il master rende persistente l'esito di ciascuna ricevuta nella stessa transazione dei relativi dati. Una risposta persa e un batch ripetuto mantengono tale esito: uno scarto precedente non diventa mai un duplicato confermato. Se la registrazione di uno scarto fallisce, la sorgente mantiene quella voce in sospeso. A partire dalla migrazione `015_persistent_metrics`, le metriche vengono scritte tramite l'adapter PostgreSQL di Titan in quella stessa transazione. Le ricevute riuscite dimostrano quindi il commit sia del payload sia della sua voce nel registro. Il timestamp originale della misurazione e il nodo sorgente autenticato vengono preservati.

Sui demoni slave aggiornati, l'adapter SQLite di Titan scrive la cronologia dei grafici e l'outbox di replica in un'unica transazione. Una scrittura fallita sull'outbox esegue il rollback di entrambi; i nuovi tentativi con gli stessi ID campione non accodano duplicati. Questo sostituisce il watermark di polling che poteva saltare i campioni in ritardo. La retention dei grafici non rimuove mai le voci non consegnate nell'outbox.

Le `unverifiedRows` storiche non vengono promosse automaticamente da un aggiornamento. Una destinazione in memoria meno recente potrebbe aver ricevuto valori senza rendere persistenti i rispettivi campioni originali. I nodi più vecchi possono ricevere immediatamente nuove ricevute durevoli, ma richiedono il proprio aggiornamento del backend per ottenere l'outbox locale atomica. I limiti del buffer e i contatori delle perdite note continuano ad applicarsi; consulta la [diagnostica di persistenza delle metriche](./observability.md#metric-persistence-and-confirmation).

### Riconciliazione delle ricevute storiche delle metriche {#reconcile-historical-metric-receipts}

Usa `omnitron --json node reconcile <node>` per ispezionare le voci metriche rilasciate e conservate. Aggiungi `--restore` quando si intende riparare la cronologia identificata. Le pagine sono limitate per numero di voci e byte, fissano l'epoca e la frontiera della sorgente e restituiscono un cursore keyset. La raccolta normale e la replica continuano in modo indipendente.

Un campione corrisponde solo quando il nome della metrica, l'applicazione, il nodo sorgente, le etichette, il timestamp originale e il valore coincidono. I grafici ricampionati non sono campioni sorgente esatti. Il riutilizzo di un'identità con contenuto diverso fa fallire la transazione. La cronologia mancante viene ripristinata utilizzando la stessa identità stabile del campione e lo stesso adapter PostgreSQL di Titan della normale acquisizione. Il ripristino di un punto vecchio non sostituisce il valore più recente del gauge.

Il registro `sync_reconciliations` del master registra una nuova prova `present` o `restored`, l'hash del payload, l'identità del campione, l'epoca della sorgente, l'esito originale nel registro, l'ID ricevuta e l'ora di verifica. I campioni ripristinati, le prove e i contatori riepilogativi vengono confermati insieme. L'attestazione originale `sync_ingested` viene preservata: una riparazione odierna non dimostra che il ricevitore legacy abbia eseguito il commit dei dati al momento della consegna originale.

Sulla sorgente, la prova deve corrispondere al payload immutabile ancora conservato e all'epoca. Il relativo registro, il decremento di `unverifiedRows` e l'incremento di `committedRows` eseguono il commit in un'unica transazione SQLite WAL/FULL. La conferma riserva il writer SQLite prima di leggere lo snapshot della sorgente, in modo che l'acquisizione live concorrente non possa invalidare un upgrade differito da lettura a scrittura. I campi originali `syncOutcome` e `syncedAt` restano invariati. Pagine ripetute e risposte perse non possono conteggiare o ripristinare due volte una voce. Riprova lo stesso cursore dopo un errore; non è necessario alcun reset della coda o ripristino del database. Altre categorie, payload eliminati, voci rifiutate, contenuti in conflitto e un'altra epoca non possono essere certificati da questo percorso di recupero delle metriche.

Il registro opzionale dispone di una propria cronologia `sync_reconciliation_migrations` verificata tramite checksum, utilizzando il runner di migrazione pubblico di Omnitron attraverso Titan/Kysera. Aggiunge due tabelle e lascia invariato il registro principale. Un worker revisionato compilato con lo stesso codice può riconciliare un nodo più vecchio insieme al relativo demone in esecuzione, senza modificare la proprietà dell'applicazione o le unità di servizio. Fissa e verifica il worker, utilizza le dipendenze native esistenti del nodo e verifica prima la riapertura del database con il runtime più vecchio. La CLI normale usa RPC e non installa mai un worker implicitamente.

Il ripristino rispetta `monitoring.metrics.historyMaxAge`; i dati già confermati e mancanti dopo la retention non vengono resuscitati silenziosamente. Una prova registra un commit passato, non una conservazione indefinita del payload né la disponibilità di repliche o backup. I registri delle prove conservano hash e identità indipendentemente dalla retention dei grafici e delle code, senza i payload completi. Finché rimane qualsiasi lacuna storica irrisolta o perdita registrata, la frontiera contigua rimane conservativa e può restare al proprio confine precedente. Avanza oltre tale incertezza solo quando tutte le lacune sono risolte e non rimane alcuna perdita nota. CLI e Console distinguono i conteggi verificati/ripristinati dalla cronologia irrisolta; un registro delle prove illeggibile rimane un errore diagnostico esplicito.

### Cronologia prima delle ricevute di consegna {#history-before-delivery-receipts}

I dati precedenti a `firstTrackedId` non dispongono di una prova di consegna durevole originale. Il normale comando `node reconcile` rimane deliberatamente all'interno della frontiera tracciata. Un audit separato della cronologia conservata può stabilire ciò che esiste attualmente senza riscrivere le attestazioni originali né spostare indietro tale frontiera.

Segui quest'ordine durante il recupero della cronologia legacy:

1. Conserva snapshot SQLite coerenti sui rispettivi nodi di origine prima che la retention della coda rimuova ulteriori evidenze. Inventaria gli snapshot più vecchi e i backup di PostgreSQL; escludi i database di validazione e i record sintetici di smoke-test.
2. Verifica le identità delle sorgenti sovrapposte confrontandone il contenuto completo. Unisci gli snapshot ripetuti tramite la sequenza originale del buffer o l'UUID del log. Registra gli hash dei file sorgente, i limiti temporali esatti, i conteggi delle righe e gli eventuali intervalli di sequenza mancanti.
3. Ispeziona pagine delimitate confrontandole con la destinazione. Una metrica deve corrispondere al nome, al valore, al timestamp e alle etichette normalizzate originali. Un gauge ricampionato non è una misurazione originale. I vecchi log SQLite conservavano i millisecondi anziché la sequenza ai microsecondi trasmessa: esegui il confronto alla precisione conservata, includendo tutti i campi strutturati e il numero di record uguali.
4. Ripristina solo i record idonei mancanti. `reconcileHistoryPage` utilizza l'adattatore transazionale PostgreSQL di Titan; payload, prove di pagina e contatori di avanzamento vengono confermati insieme con impostazioni PostgreSQL durevoli. Mantieni espliciti nel worker di manutenzione revisionato il trasporto autenticato, il runtime nativo e i budget di memoria/pagine. Il daemon non ne installa né ne esegue mai uno implicitamente.
5. Ripeti un confronto dei contenuti in sola lettura dopo il ripristino. Conserva gli snapshot e il report di audit, includendo qualsiasi intervallo irrisolto o limitazione di precisione.

I file raw possono fornire eventi aggiuntivi assenti dagli snapshot del database. Conserva i file originali sul relativo host, includendo un intervallo di byte fisso per i file attivi. Importa solo i record con un timestamp assoluto affidabile e un'identità dell'evento non ambigua. Prima dell'inserimento, verifica sia il contenuto strutturato completo sia l'orario e il messaggio dell'evento esistente: una discrepanza nei metadati costituisce un caso irrisolto esplicito, non un'autorizzazione ad aggiungere un duplicato o a sovrascrivere la vecchia riga. Mantieni archiviate le righe prive di data e i record multi-riga incompleti; il conteggio delle righe fisiche non equivale a un conteggio degli eventi persi.

Una collisione di orario/messaggio può essere risolta solo con ulteriori evidenze sull'identità. Ad esempio, due record adiacenti del ciclo di vita possono indicare valori `workerId` diversi nello stesso millisecondo. Confronta le righe originali, i relativi hash e tutti i campi archiviati prima di trattarli come due eventi distinti. Un diverso valore nei metadati da solo non stabilisce se l'evento sia mancante o se lo stesso evento sia stato trasformato.

Registra un ripristino revisionato come un nuovo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (da `historyGapDigest`), `evidenceDigest` e una concisa `explanation`. Il riferimento deve corrispondere a una sorgente già verificata sullo stesso nodo e nella stessa categoria, con un conteggio positivo noto del gap uguale al conteggio atteso della nuova sorgente. Il manifest originale e le prove di pagina rimangono invariati. Conteggi sconosciuti, fingerprint modificati, ripristini concorrenti e record scaduti non possono chiudere un gap. Solo la transazione finale contenente tutte le righe attese e la catena di hash corretta espone la prova di ripristino separata. Si tratta di operazioni di manutenzione revisionate, non di una nuova RPC che accetta flag di risoluzione arbitrari.

`sync_history_sources` archivia manifest immutabili e avanzamento; `sync_history_pages` archivia gli hash ordinati delle pagine e i risultati dei commit. La loro cronologia di migrazione separata con checksum utilizza il runner Omnitron/Titan/Kysera. Le pagine formano una catena di hash il cui digest finale e il conteggio totale delle righe devono corrispondere al manifest della sorgente. Una risposta persa può rieseguire la stessa pagina; dati modificati, una catena interrotta o un'identità in conflitto fanno fallire la transazione. Un'importazione parziale rimane esplicitamente parziale. L'ingestione normale, i gauge live, i contatori delle sorgenti e l'ownership delle applicazioni non subiscono alterazioni.

Ispeziona la copertura con `omnitron node check <node>` oppure espandi **Cronologia prima delle ricevute · copertura e gap** nella diagnostica del nodo della Console. Entrambi leggono lo stesso DTO `history`: limiti temporali della sorgente, righe verificate/attese, conteggi presenti/ripristinati, tempo di verifica, precisione del timestamp conservata e gap espliciti. Un gap recuperato mostra la propria spiegazione, l'orario di verifica e l'ID sorgente separato sotto `resolved`; i gap irrisolti restano visibili. Un intervallo sorgente verificato non certifica la cronologia precedente. Un numero sconosciuto di righe mancanti rimane sconosciuto; una coda vuota non può trasformarlo in zero.

Rispetta la policy di retention configurata durante la riparazione. Il ripristino delle metriche rifiuta i punti oltre il proprio orizzonte storico. I log mancanti al di fuori dell'orizzonte selezionato per i log vengono conteggiati come `expiredRows` e restano negli archivi sorgente conservati; non vengono reinseriti solo per essere nuovamente eliminati dal pruning. Le prove di commit descrivono un audit in un momento specifico, non la conservazione permanente di ogni payload. I backup del database possono dimostrare in modo indipendente gli UUID dei log esistenti e il loro contenuto completo senza creare una seconda copia nella tabella live.

### Bundle nativi riproducibili per i nodi {#reproducible-native-node-bundles}

Prepara gli aggiornamenti del daemon nativo accanto alla versione in esecuzione. Un bundle che include `package-lock.json` viene installato con `npm ci --omit=dev`; l'installer rifiuta qualsiasi modifica a quel lock prima di pubblicare la directory candidata. I bundle più vecchi privi di lock mantengono il proprio percorso di installazione, ma le versioni delle loro dipendenze transitive non sono congelate. Includi e valida un lock quando prepari un rollout ripetibile sulla flotta.

Installazione e attivazione sono fasi separate. L'installazione verifica l'hash dell'archivio, installa in una nuova directory adiacente, ne esegue la CLI e registra l'albero delle dipendenze risultante. Il riutilizzo di quella versione verifica la sua ricevuta di installazione completa. Non ripara una release in esecuzione sul posto. Le dipendenze native devono essere compilate e testate rispetto al sistema operativo, all'architettura e al runtime Node di destinazione; un runtime congelato su macOS non è un bundle Linux.

Un daemon che detiene ancora l'ownership dei processi applicativi richiede un riavvio controllato per un aggiornamento completo del nodo. Acquisisci prima l'inventario esatto delle applicazioni in esecuzione e arrestate, la policy di avvio del progetto, la versione corrente del framework, l'unità di servizio, lo stato privato e la coda di replica. Ogni applicazione deve dichiarare se le proprie dipendenze sono indipendenti oppure fornire un contratto di binding al framework reversibile. Verifica su copie isolate sia il binding candidato sia il ripristino del binding precedente prima della manutenzione. Preserva release, credenziali e dati delle applicazioni durante il rollback; non ripristinare mai un vecchio database di replica sopra voci raccolte dopo il backup.

Prima dell'attivazione, Omnitron legge le dichiarazioni di bootstrap su disco delle applicazioni precedentemente online utilizzando il lettore isolato del candidato, l'eseguibile Node in servizio, gli argomenti di preload, la directory di lavoro e l'ambiente privato. Una lettura non riuscita rifiuta la transizione prima che qualsiasi processo venga arrestato o che qualsiasi dipendenza venga rilegata; CLI e Console ricevono lo stesso errore di aggiornamento. L'ambiente rimane sul nodo e non viene scritto nell'inventario né nelle ricevute di ripristino. Percorsi di bootstrap identici vengono verificati una sola volta, le applicazioni offline non vengono importate e le applicazioni classiche restano coperte dai rispettivi contratti di binding e integrità. La lettura ha una scadenza complessiva di due minuti. Ciò convalida il loader rispetto ai binding correnti delle applicazioni; non sostituisce il test dei binding candidati su copie isolate.

Una lettura delle dichiarazioni non importa ogni modulo del worker. Prima di commutare il runtime isolato o fissato di un'applicazione, verifica il suo grafo fisico completo delle dipendenze npm così come gli hash dei pacchetti e gli addon nativi. Una dipendenza dichiarata come `process`, `buffer` o `events` è un pacchetto npm anche se Node dispone di un modulo builtin con lo stesso nome; un manifest che sostituisce il builtin può superare un controllo hash pur fallendo su un'importazione come `process/`. Conserva il verificatore e lo snapshot delle dipendenze di ciascuna registrazione insieme ai suoi artefatti e rifiuta gli snapshot incompleti prima di arrestare le applicazioni.

Aggiorna un nodo alla volta. Verifica lo stato di salute, l'autenticazione RPC e l'avanzamento della replica di ogni applicazione precedentemente in esecuzione prima di passare al nodo successivo. Un daemon in esecuzione da solo non soddisfa questo controllo. Il [flusso di passaggio di consegne del backend](./backend-handoff.md) diventa disponibile solo dopo una transizione del resident-owner preparata separatamente; un normale aggiornamento del bundle non modifica silenziosamente l'ownership dei processi né l'account di sistema.

### Aggiornamenti rolling e sostituzione del database {#rolling-upgrades-and-database-replacement}

Aggiorna il master e i nodi in modo indipendente. I nuovi master allegano una ricevuta con versione dotata di `committedIds` e `discardedIds`; i vecchi nodi ignorano il campo aggiuntivo. I nuovi nodi continuano ad accettare le vecchie conferme, registrandole come non verificate. Un worker che effettua solo push verso un ricevitore personalizzato deve supportare il pull autenticato prima dell'aggiornamento del proprio controller. Verifica la presenza di uno stato mesh aggiornato e di una nuova ricevuta prima di far avanzare il rollout.

Gli ID in sospeso esistenti rimangono invariati durante la migrazione di SQLite. Le voci aggiunte successivamente utilizzano in trasmissione un'epoca di buffer casuale persistente e una sequenza. Un nuovo database locale non può quindi entrare in collisione con gli ID del database precedente nel registro del master. Una ricevuta proveniente da un'altra epoca viene rifiutata. Il ripristino di uno snapshot del database non equivale alla creazione di un nuovo database: ripristina l'intero stato insieme e coordina il replay con il master. Non copiare tabelle né reimpostare sequenze manualmente.

Le evidenze SQLite utilizzano il runner pubblico delle migrazioni di Omnitron, supportato da Titan e Kysera. Le modifiche allo schema e la cronologia delle migrazioni vengono confermate insieme. La migrazione è additiva e non prevede alcun rollback automatico distruttivo. I master più vecchi possono confermare i nuovi batch dei nodi, ma le loro ricevute restano non verificate. Dopo che un nodo inizia a emettere ID qualificati dall'epoca, il downgrade del suo binario richiede un piano di compatibilità esplicito: un producer più vecchio tornerebbe agli ID numerici e potrebbe inviare nuovamente una voce in sospeso sotto una diversa chiave di registro. I controlli di compatibilità del backend coprono sia i registri di migrazione del master sia quelli del nodo locale. La migrazione del master `014_replication_receipts` contrassegna gli esiti storici come non verificati perché gli scarti precedenti non possono essere dedotti in modo affidabile. Il registro di deduplicazione dispone di una finestra di retention; non è un archivio exactly-once illimitato.

## Distribuire un aggiornamento di sistema Linux {#linux-system-delivery}

Un host Linux registrato può ricevere un operatore qualificato e un piano host mentre i suoi servizi correnti continuano a funzionare. Tratta la distribuzione e l'attivazione come approvazioni separate. Usa un account amministratore e conserva gli ID inbox, i digest dei manifest e le revisioni originali per ciascun host.

| Fase | Comando | Evidenze da conservare |
| --- | --- | --- |
| Identificare l'host | `omnitron fleet rollout delivery-recipient <node>` | Registrazione amministrativa fissata. Legge il record del controller senza contattare il nodo. |
| Ammettere l'archivio del receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisione locale del catalogo dell'archivio originale e prova indipendente di qualificazione. |
| Associare il receiver | `omnitron fleet rollout import-receiver <binding>` | ID inbox locale e manifest per il destinatario selezionato. |
| Installare il receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` restituisce un digest. `install` e `inspect` richiedono tale digest e il manifest originale. I budget di volume pre-trasferimento e post-estrazione riservano `runtimeReserveBytes` (1/64 della capacità, 1–8 GiB) più archivio, verificatore, sorgente, copia e arrotondamento su `/root` e `/root/.omnitron-maintenance/runtime/releases` (quando esistono letture complete del volume, i rifiuti per deficit aggiungono gli ammanchi esatti in byte per ruolo). I rifiuti confermati della riserva pre-copia registrano `runtime-copy-refused` (`copy-refused.json`, audit `refused-before-copy`); uno slot vuoto con esito sconosciuto registra `passive-receiver-vacancy` (`replayAuthorized: false`). Usa `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` con un ispettore indipendente installato per completare un receiver passivo irrisolto senza rieseguire l'installazione originale. Il ritiro di un caricamento del receiver passivo registra una ricevuta durevole `upload-retired.json` in modo che il successivo staging del catalogo esegua `verify-tree` solo sugli slot ritirati prima di tornare al normale trasferimento del catalogo. L'installazione lascia invariata la selezione del runtime. |
| Importare un operatore o un piano | `omnitron fleet rollout delivery-import <binding>` | Un'inbox locale e un manifest separati per ogni distribuzione. |
| Distribuire gli input | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserva il digest del destinatario restituito da `review`. Usalo per `operator` o `plan` e per i successivi `inbox-status` o `inspect`. Lo staging del catalogo del kernel (`stageCatalogRuntime`) riutilizza il `runtime.tgz` conservato di un receiver passivo verificato tramite stdin senza ricaricare byte identici. |
| Revisionare la commutazione | `omnitron fleet rollout system-transition prepare <inboxId>` | Usa l'inbox del **piano**, il suo manifest, la revisione del destinatario e la revisione nativa della selezione. Controlla gli stack restituiti e i conteggi di applicazioni e container prima di approvare. |
| Osservare, sigillare o rivalidare una commutazione diretta | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` valida le anteprime del runtime conservate e l'avvio di rollback salvato (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` espone una singola diagnostica delimitata `refusal-<hostReview>-<uuid>.json` in caso di errore senza ripetere prepare; `observe-external --review <sha256>` riconcilia un'installazione diretta completata in modo indipendente su un piano schema-5 non ancora tentato utilizzando il digest della ricevuta `runtime update status --journal` accettata dall'host; `system-seal` (o `xec update seal-deploy`) sigilla una preparazione diretta non confermata tramite un operatore indipendente verificato senza avviare una sostituzione; `system-revalidate` (o `xec update revalidate-deploy`) rinnova una sola volta una selezione di avvio sigillata con stack preservati tramite un operatore di rinnovo indipendente con voci durevoli di tentativo/ack/verifica (`node.system-transition.revalidate.<op>`). |
| Coppia user-manager Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Registrazione in sola lettura (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), posizionamento di un archivio operatore user-manager qualificato (`xec host-operator --user-pair`), osservazione e distribuzione di un piano `userDeploymentPolicy` schema-1 ed esecuzione o osservazione del comando user-pair residente approvato (`xec update deploy <policy>` con `kind: 'user'`). |

Questi sono nomi di comandi. Usa `--help` della CLI fissata per gli input richiesti. Solo `apply` della transizione può richiedere la commutazione revisionata. Sia `apply` sia `recover` richiedono il digest della preparazione originale in `--review`, oltre al digest del destinatario in `--recipient-review`.

### Mettere in servizio un host Linux vuoto come slave residente {#commission-empty-linux-slave}

Per un host systemd **Debian o Ubuntu x86-64** pulito con un endpoint SSH `root` registrato (chiave host fissata e strumenti base di lease `flock`, `timeout`, `sync` — senza Node, npm globale o checkout del progetto richiesti), puoi pubblicare una sola volta la distribuzione verificata Linux x64 `v24.10.0` sul controller ed eseguire l'installazione da [Console → Nodi](./console.md#nodes):

1. Sul controller (in esecuzione con la versione di Node di un SDK nativo verificato in modo indipendente in `$OMNITRON_HOME/runtime/releases/<readerArtifact>`, con il tarball fissato `@xec-sh/linux-fs` `0.13.10`), qualifica e pubblica la release esatta in `$OMNITRON_HOME/initial-node-catalog/<artifact>` (`inventory.json` e `verify-tree` con permessi `0600` in una directory `0700`; restituisce `activationAuthorized: false` e non contatta mai un target):

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. Apri **Console → Nodi → Installa Omnitron** sul nodo registrato e conferma. Sotto un unico lease di deployment Xec rinnovabile, il controller verifica sistema operativo/architettura/systemd/riserva disco e l'assenza di unità Omnitron precedenti, installa i pacchetti di base mancanti tramite `apt-get`, crea l'account bloccato `omnitron` con home `0700` `/var/lib/omnitron-node` e linger systemd, trasferisce e verifica il runtime tramite `bootstrapReceiver`, esegue la sequenza iniziale system-pair in 3 passaggi descritta di seguito, conferma tutti e tre i PID dei ruoli (`ownerPid`, `guardianPid`, `backendPid`) e lo stato di salute del daemon, registra `/root/.omnitron/bin/node` e `config.json` per gli aggiornamenti gestiti, abilita `omnitron-owner.service` e `omnitron-daemon.service` per il riavvio e ripulisce i file temporanei di staging mantenendo il verificatore.

Se Docker rootless è già in esecuzione per l'account di servizio (`/run/user/<uid>/docker.sock`), la prima preparazione di sistema fissa il relativo `DOCKER_HOST` verificato all'interno del record di supervisione privato; se Docker non è affatto installato su uno slave iniziale intatto senza workload, [`DockerHealthIndicator`](./observability.md#dockerhealthindicator) segnala `healthy` (`source: 'not-required'`) finché non viene introdotto Docker o un workload.

Quando metti in servizio manualmente un host Linux vuoto (con entrambi i gestori systemd di sistema e utente che segnalano l'assenza di `omnitron-owner.service` e `omnitron-daemon.service`), esegui direttamente i tre passaggi separati:

1. Sotto l'account di servizio dedicato non root (con `OMNITRON_HOME` uguale al suo `~/.omnitron`), ispeziona e scrivi solo la policy dello slave residente (`config.json` con `executionHost.enabled: true`, tracciata da `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check` seguito da `omnitron --json service initialize-system-slave <review>`.
2. Sotto lo stesso account dedicato, prepara le unità di sistema con `omnitron service install --scope system --prepare`, quindi pubblica il primo record di supervisione privato (`supervision.json` ed `execution/`, tracciati da `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check` seguito da `omnitron --json service publish-initial-system-plan <review>`.
3. Come amministratore dell'host (`root`, usando un runtime indipendente verificato in un ambiente pulito con `HOME=/root` e senza `OMNITRON_HOME`, `NODE_OPTIONS` o `NODE_PATH`), revisiona, installa o osserva la coppia di unità ferme in `/etc/systemd/system` (scrivendo i marcatori sotto `/var/lib/omnitron-system-pair` e uscendo con `1` su `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Per la sostituzione diretta a freddo A→C non presidiata di tutti e tre i ruoli su systemd Linux (incluso systemd 249, utilizzando argomenti letterali `systemd-run`), usa `xec update deploy <policy>` o `xec update host-auto <policy>` quando il candidato C annuncia `directPairRestartProtocol: 1` (qualificato su Node `22.23.4` o `24.10.0` con due ricevute di build native consecutive `[A, C]`, esercitando il rollback automatico dopo 3 controlli non integri in almeno 30s). `xec update deploy` persiste `acceptedUnits` (impronte SHA-256 delle unità owner/guardian) in `operation.json` per la successiva registrazione della policy, supporta `releaseTrees` nella policy per verificare le rilocazioni approvate degli alberi applicativi prima dello staging, all'accettazione e al rollback, e ripulisce solo i file `runtime.tgz` duplicati delle inbox verificati dopo l'accettazione durevole (mentre le normali installazioni di receiver successori con `receiverRetentionProtocol: 1` ritirano solo `source/` e `runtime.tgz` duplicati del caricamento precedente sotto lease quando rimane un budget RPC sufficiente, mai durante `inspect`, e dopo aggiornamenti a freddo confermati in ambito system o user su Linux il controller deriva automaticamente gli archi di rollout accettati consecutivi e invia un lease di retention separato — `service system-transition retire --retention <hex>` o `service user-pair-retention --request <hex>` — verificando tutti e quattro gli store SQLite locali, i processi attivi e gli artefatti current/rollback/bootstrap prima di scollegare e rimuovere il runtime sostituito e registrare l'audit `node.runtime.retention`). Prima di trasferire artefatti di grandi dimensioni, ispeziona lo spazio disco allocato sull'host con `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` (genera una Pipeline in sola lettura che verifica il pin SSH prima di eseguire GNU `du` delimitato a priorità idle, oppure capacità/inode `df` per `/` e `/home` con `--tree capacity`). Per gli host user-manager Linux (`kind: 'user'`), ispeziona in sola lettura l'host registrato con `omnitron --json fleet rollout user-enrollment <file>`, registra l'archivio dell'operatore verificato sotto `$OMNITRON_HOME/user-pair-operators/<review>` con `xec host-operator <commit> ... --user-pair [--native-archive <file>]`, ed esegui `xec update deploy <policy>` per lo staging del backend a singola revisione, l'attesa/verifica/rilascio del gateway fissato per release/destinatario (`omnitron stack maintenance --user-hold <hex>`), il passaggio di consegne user-pair residente (`verifyManagedBoot`) e il ritiro post-accettazione di al più una copia `.install-<token>` non pubblicata di un installer morto precedentemente ritirato. Usa `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]` per separare i download degli archivi dai lock del lettore rispetto a un `NATIVE.json` revisionato o per riutilizzare uno ZIP privato verificato di GitHub Actions, `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` per sigillare una preparazione diretta non confermata senza rieseguirla, `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]` per rinnovare una sola volta una selezione di avvio sigillata con stack preservati tramite un operatore di rinnovo indipendente, `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` per ritirare una voce obsoleta `pending: 'prepare'` nel journal locale dopo un'installazione diretta accettata o una rilocazione storica verificata (mai un apply incerto), e `xec host-client` per generare un launcher `0700` che abbandona i privilegi root tramite `runuser` per la CLI selezionata dell'account di servizio.

**Se una risposta va persa**, mantieni la stessa inbox. Per un'installazione del receiver, usa `receiver inspect`. Per la distribuzione passiva, confronta `delivery inbox-status` con `delivery inspect`. Per una transizione, controlla `system-transition status` / `observe` e le ricevute originali dell'istanza e dell'operatore prima di considerare il ripristino. L'invio di un'altra richiesta apply può interrompere una commutazione già in corso.

### Dove l'host prende il controllo {#linux-host-operations}

Sul destinatario, `omnitron service system-delivery` verifica l'endpoint
registrato, l'account e l'istanza fisica prima di ricevere i file;
`omnitron service receiver-completion` e `omnitron service receiver-retention`
gestiscono il completamento passivo del ricevitore e la pulizia dei caricamenti precedenti;
`omnitron service system-preview` legge sia le anteprime del runtime conservate sia i controlli
di avvio per il rollback salvati sotto l'account di servizio; e
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` con `--retention <hex>`) supervisiona una transizione
revisionata di una coppia systemd (con il comando nascosto `omnitron service system-seal` che sigilla
le preparazioni dirette non confermate e il comando nascosto `omnitron service system-revalidate`
che rinnova una sola volta una selezione di avvio sigillata dello stack preservato). Per il commissioning
di un host vuoto, l'account dedicato esegue `initialize-system-slave` e
`publish-initial-system-plan`, mentre l'amministratore root esegue
`system-pair-initial`. Per gli host con gestore utenti Linux,
`omnitron service user-enrollment` (sola lettura), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
il worker nascosto `omnitron service user-pair-maintenance` e il worker nascosto
`omnitron service user-pair-retention` gestiscono la registrazione in sola lettura,
il posizionamento dell'operatore con lease, il binding del piano, i blocchi del gateway, l'esecuzione monouso e
il ritiro dei runtime sostituiti. La riconciliazione lato host può ispezionare un'operazione interrotta.
L'avvio in avanti dopo una sostituzione esterna richiede un digest `review-forward`
separato. `omnitron service system-transition-worker` è un worker nascosto
avviato dal meccanismo di transizione. Non invocarlo manualmente.

Consulta la [guida all'aggiornamento dell'host 0.4.51](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md),
la [guida al completamento del ricevitore](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md),
la [guida al deployment](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md) e la
[guida alla capacità del cluster](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md)
per gli input di qualificazione, le condizioni di ammissione, le policy di capacità delle repliche e le procedure di ripristino.

### Capacità del cluster e ammissione progressiva {#cluster-capacity-and-rolling-admission}

Dichiara la proprietà opzionale `capacity` (`StackCapacity`) su uno stack in `omnitron.config.ts` per
calcolare le repliche richieste (`serving + reserveNodes` a partire dal picco di connessioni, dal picco di
richieste al secondo e dal margine operativo) e il costo minimo opzionale dell'host. I deployment rolling
sul cluster vanno automaticamente in pausa se rimangono meno di `required - 1` altri host pronti
(con osservazioni risalenti a `<= 30s`), danno priorità al proprietario della migrazione seguito dagli
slot confermati come vuoti o arrestati, e fissano l'allocazione dei database Redis a livello di stack prima
della selezione per singolo nodo. Ispeziona e prepara le aggiunte con
`omnitron topology capacity <project> <stack> [--draft]`.

## Pattern multi-regione {#multi-region-patterns}

Usa un ID cluster e un database di autorità distinti per ogni regione indipendente. Un
singolo control plane cross-regione richiede che ogni partecipante raggiunga lo stesso
primario scrivibile entro il proprio budget di lease. I nodi amministrati in modo indipendente possono
utilizzare l'inventario e la replica del fleet senza iscriversi a un cluster.

## Perdita di connettività e failover del database {#connectivity-loss-and-database-failover}

Un controller partizionato perde la propria autorità utilizzabile quando il rinnovo fallisce o la
scadenza locale viene superata. Un worker che non riesce a leggere il primario autorevole
rifiuta un nuovo effetto di arresto. Uno standby leggibile non può autorizzare un arresto.
Dopo un ripristino del database, confronta la cronologia dei lease ripristinata con le epoche
accettate dai destinatari. Un'epoca precedente o un'incarnazione in conflitto nella stessa
epoca richiede una riconciliazione. Mantieni i proprietari esistenti delle applicazioni e ispeziona
le ricevute dei nodi prima di ritentare un'operazione parziale.

## Operazioni {#operations}

| Obiettivo | Comando |
| --------- | ------- |
| Verifica lo stato del cluster | `omnitron cluster status` |
| Rilascia la leadership corrente (amministratore) | `omnitron cluster step-down` |
| Registra un nodo | `omnitron node add --name N --host H ...` |
| Verifica tutti i nodi | `omnitron node check` |
| Elenca i membri del fleet e i blocchi | `omnitron fleet list` |
| Imposta un blocco di posizionamento (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Ripristina un membro in drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Rilascia un membro offline in drain (amministratore) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Connettività per singolo nodo | `omnitron node check <id>` |
| Esercitazione di recapito degli avvisi | `omnitron node alert-drill <node> [--reconnect]` |
| Riconcilia le metriche del worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stato del fleet | `omnitron fleet status` |
| Integrità del fleet | `omnitron fleet health` |
| Metriche del fleet | `omnitron fleet metrics` |

## Anti-pattern {#anti-patterns}

- **Considerare un leader osservato come autorizzazione per un effetto successivo.** Richiedi
  un'epoca corrente presso la transazione del database o il destinatario remoto.
- **Database indipendenti per i controller nello stesso namespace di coordinamento.** Tutti i
  contendenti devono usare un'unica autorità scrivibile il cui ripristino preservi le epoche.
- **Mescolare il voto legacy tra peer con i lease PostgreSQL.** Esegui la transizione di tutti i
  partecipanti abilitati tramite un piano revisionato prima di ammettere lavoro coordinato.
- **Eliminare le righe dei lease scaduti.** Questo azzera le epoche di fencing; rilascia la titolarità
  senza eliminarne la cronologia.
- **Attese illimitate su pool o lock.** Configura scadenze finite per l'acquisizione dal pool;
  le operazioni sui lease delimitano già le istruzioni SQL e le attese sui lock.
- **Trattare `OmnitronSync` come un'RPC a bassa latenza.** Si tratta di una replica in batch
  con una cadenza nominale di pull dal master di 15 s. Per il coordinamento
  cross-daemon in tempo reale, usa un'RPC diretta verso il servizio
  pertinente.
- **Modificare il file `data/daemon-state.db` di uno slave aspettandosi che si propaghi.**
  Gli slave sono a valle della configurazione del master. Le modifiche vengono sovrascritte alla
  sincronizzazione successiva.

## Vedi anche {#see-also}

- [Architettura](./architecture.md#cluster-subsystem) — dove si
  colloca il cluster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Riferimento dei servizi](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campi di configurazione del cluster
