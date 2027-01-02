---
sidebar_position: 9
id: "it/omnitron/cluster"
slug: "/it/docs/omnitron/cluster"
title: "Cluster e Fleet"
description: "Omnitron multi-nodo — elezione del leader, replicazione dello stato, operazioni di fleet."
locale: "it"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# Cluster e fleet {#cluster-fleet}

Quando si esegue Omnitron su più di un nodo, due sottosistemi li
coordinano: **cluster** (elezione del leader, coerenza del control
plane) e **fleet** (inventario dei nodi, query multi-nodo).

Questa pagina tratta entrambi. Gli operatori su nodo singolo possono
saltarla — nulla di tutto ciò viene eseguito senza `cluster.enabled: true`
o nodi fleet registrati.

Verificato rispetto a `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Per un'introduzione visiva alla terminologia di owner, guardian, topologia
dei nodi e Console, iniziare dalla [guida all'architettura](./architecture.md).

## Due ruoli, due livelli {#two-roles-two-layers}

| Livello | Concetto | ID servizio |
| ------- | -------- | ----------- |
| Cluster | Leader / follower tra un piccolo insieme di demoni | `OmnitronCluster` |
| Fleet | Inventario dei nodi, operazioni di fleet multi-nodo | `OmnitronFleet`, `OmnitronNodes` |
| Sincronizzazione dello stato | Replicazione batch da demone a demone | `OmnitronSync` |

Un demone in `role: master` rappresenta il control plane. Un demone in
`role: slave` viene eseguito autonomamente e si sincronizza con il master tramite
`OmnitronSync`. Il coordinamento opzionale del cluster osserva l'attuale titolare del lease sul database tramite
`OmnitronCluster`; non trasferisce automaticamente la proprietà delle applicazioni.

## Quando usare cosa {#when-to-use-what}

| Configurazione | Cosa usare |
| -------------- | ---------- |
| Macchina singola, nessuna alta disponibilità (HA) necessaria | Nessuno dei due — `role: master` predefinito, nessun cluster |
| Più macchine, nessun concetto di leader (ciascun demone indipendente) | Fleet — registra i nodi ed esegui query su di essi |
| Più controller che richiedono un'osservazione condivisa dell'autorità | Coordinamento opzionale basato su lease PostgreSQL; gli effetti esterni richiedono comunque il fencing lato destinatario |
| Multi-regione con nodi edge autonomi che si sincronizzano con un master centrale | Fleet + pattern di ruoli master-slave (nessun cluster necessario) |

## Coordinamento autorevole basato su PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` ora utilizza il provider opzionale
`@omnitron-dev/titan-database/coordination`. Una riga in
`titan_database_leases` registra l'identità del controller, una nuova incarnazione per
ciascun ciclo di vita del processo, un'epoca decimale persistente e la scadenza misurata da PostgreSQL.
La migrazione `016_cluster_lease` crea questa tabella tramite la facade delle migrazioni di Omnitron.
Il provider non crea tabelle durante l'avvio.

Questo sostituisce la precedente implementazione di elezione peer-to-peer. `requestVote` e
`leaderHeartbeat` non sono più metodi RPC. Un chiamante remoto non può annunciarsi
come leader, modificare un termine né sopprimere le elezioni. Tutti i restanti metodi RPC del cluster
richiedono un'autorità autenticata.

L'acquisizione e il rinnovo vengono confermati in modo sincrono. I contendenti si serializzano sulla
stessa riga del database; il rilascio di un lease preserva l'epoca anziché eliminarla.
Un nuovo proprietario riceve un'epoca superiore. Una concessione scaduta non può essere rinnovata e un vecchio
proprietario non può rilasciare il lease del proprio successore. Le stringhe decimali preservano le epoche oltre
l'intervallo di interi sicuri di JavaScript.

PostgreSQL fornisce [inserimento con gestione dei conflitti](https://www.postgresql.org/docs/current/sql-insert.html),
[blocco a livello di riga](https://www.postgresql.org/docs/current/explicit-locking.html) e
[il clock del database](https://www.postgresql.org/docs/current/functions-datetime.html).
Tutti i contendenti devono utilizzare lo stesso database scrivibile. La relativa policy di ripristino/failover
deve preservare le epoche confermate. Si tratta di un coordinamento supportato da database, non di un
quorum Raft indipendente o di un log di comandi Omnitron replicato.

### Autorità e fencing degli effetti {#authority-and-effect-fencing}

Un worker ammette l'arresto di uno stack gestito solo dopo aver verificato la firma Ed25519
del controller e letto il lease corrente sul nodo primario PostgreSQL scrivibile. Il
piano firmato vincola il cluster e il nodo registrati, il progetto e lo stack di origine, la revisione
dell'owner, le generazioni delle applicazioni, gli ID immutabili dei container e la scadenza. Il worker
memorizza l'epoca più alta accettata nel proprio stato persistente e verifica nuovamente l'autorità
tra l'arresto dell'applicazione, la dismissione dell'infrastruttura e la rimozione dei container.
Un lease perso può lasciare un arresto parziale: ispezionare l'esito per ciascun nodo e ottenere un nuovo
piano dal leader corrente prima di continuare. Le operazioni ammesse prima di un trasferimento possono
concludersi; un nodo irraggiungibile rimane non confermato.

Usare `PostgresLeaseStore.withLease` per gli effetti all'interno della stessa transazione PostgreSQL.
Il protocollo del destinatario supporta `stack.stop` e `stack.resume-installed`.
Il ripristino vincola l'ultimo arresto del nodo, le generazioni delle applicazioni, la release conservata, la configurazione
di avvio e il posizionamento a una nuova operazione firmata. Ciascun nodo verifica il lease attivo
prima di aprire il proprio owner e prima di inviare ogni avvio. Un avvio già
ammesso può concludersi durante un trasferimento di leadership; gli avvii successivi richiedono l'autorità
corrente. Un piano di ripristino ha una finestra di ammissione di cinque minuti. I nuovi deployment e il provisioning dell'infrastruttura richiedono adattatori destinatario
separati. Vedere [Riprendere le applicazioni installate](./projects.md#resume-installed-applications). Il failover con stato richiede inoltre
un fence applicato dal servizio dati. Vedere i [criteri di rilascio](./release-readiness.md).

Il controller delimita la validità temporale locale a partire da **prima** della propria richiesta al database, utilizzando
il tempo monotonico e una guardia di scadenza basata sull'orologio di sistema per la sospensione dell'host (e verificando
`NodeLease.authorizeRenewal` prima di estendere un lease). Una risposta ritardata
non può avviare un nuovo ciclo di durata completo. Un errore del database, un rinnovo perso o una conferma
scaduta rendono il controller un follower. Le richieste pendenti non possono riportarlo al ruolo attivo
dopo l'arresto o una rinuncia richiesta dall'operatore.

### Registrare un controller o un worker {#enroll-a-controller-or-worker}

Applicare la migrazione Omnitron `016_cluster_lease` al database di autorità condiviso.
Configurare l'ambiente del servizio demone con `OMNITRON_CLUSTER_DATABASE_URL`.
Concedere ai controller i permessi `SELECT`, `INSERT` e `UPDATE` su `titan_database_leases`.
I worker richiedono solo `SELECT`. Le connessioni remote richiedono `sslmode=verify-full`.
Utilizzare una policy di failover del database che preservi le scritture di lease confermate.

Impostare i seguenti campi nel file privato `$OMNITRON_HOME/config.json` dell'istanza.
Utilizzare lo stesso ID cluster tra tutti i partecipanti e un ID destinatario univoco e stabile per
ciascuna installazione. Fissare il `nodeId` corrispondente di ogni destinazione nella relativa topologia di stack. L'indirizzo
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

I due campi temporali sono opzionali. Ogni lease deve coprire almeno tre intervalli di
heartbeat. I controller necessitano inoltre di un'identità fleet locale per l'elezione. La registrazione
persistente di un worker rifiuta una configurazione mancante o un'identità diversa al riavvio.
Le normali fleet con un singolo controller possono utilizzare la modalità disabilitata predefinita.

## Servizio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metodo | Autorizzazione | Effetto |
| ------ | -------------- | ------- |
| `getClusterState()` | viewer/operator/admin o servizio del control plane | Coordinamento, motivo dell'autorità, epoca, leader osservato e validità del lease |
| `stepDown()` | administrator | Declassamento locale, rilascio di questa epoca e attesa di un intervallo di lease prima di competere nuovamente |
| `isLeader()` | viewer/operator/admin o servizio del control plane | Indica se questo controller dispone attualmente di una concessione valida confermata |

```bash
omnitron cluster status
omnitron cluster step-down
```

Lo stato include `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
le operazioni destinatario supportate da questo backend in `fencedOperations`.
Utilizzare `omnitron --json cluster status` nell'automazione. `participant` distingue tra
controller, worker registrato e demone autonomo. I worker riportano la propria identità
registrata. Un peer legacy privo del servizio di diagnostica produce una partecipazione sconosciuta
e un codice di uscita CLI diverso da zero. Il preflight di ripristino verifica separatamente le capacità
del proprietario del processo e le evidenze conservate.
`term` è una stringa di epoca decimale oppure `null` quando non è stata osservata alcuna autorità.
Un'osservazione scaduta non ha alcun `leaderId`. Il precedente campo `votedFor` è stato rimosso.
La CLI riporta la stessa autorità e gli stessi motivi restituiti alla diagnostica dei nodi nella Console.

Se non è possibile confermare il rilascio di un lease, il declassamento segnala un errore; il controller
locale rimane declassato e il lease sul database scade normalmente. Non dichiara mai
che un altro controller abbia già assunto il controllo. Anche l'arresto del processo
invalida i risultati pendenti di acquisizione/rinnovo prima di rilasciare l'autorità.

### Confine di aggiornamento {#upgrade-boundary}

Preparare l'espansione additiva dello schema e conservare un artefatto di rollback verificato
prima di sostituire un backend. I processi master/slave esistenti non richiedono l'abilitazione del coordinamento
del cluster. Non mescolare controller con elezione peer-to-peer legacy e controller
basati su lease in un control plane abilitato: disabilitare l'elezione legacy su tutti i
relativi partecipanti prima di ammettere la nuova modalità di coordinamento. Questa modifica da sola
non trasferisce i carichi di lavoro in esecuzione né dimostra la sicurezza di un failover con stato.

## Sincronizzazione della configurazione — `ConfigSyncService` {#config-sync--configsyncservice}

Il demone crea un tracker degli hash di configurazione quando l'avvio del cluster ha successo su un controller.
Il tracker espone helper di confronto e sincronizzazione. La distribuzione automatica
dei file ecosystem tra i controller non è collegata all'avvio del demone. Eseguire il provisioning
delle dichiarazioni revisionate su ciascun controller in modo indipendente.

## Servizio RPC `OmnitronFleet` — inventario dei nodi {#omnitronfleet-rpc-service--node-inventory}

Distinto dai cluster. Una fleet è un qualsiasi insieme di nodi registrati;
non richiede l'elezione del leader.

| Metodo | Autorizzazione | Effetto |
| ------ | -------------- | ------- |
| `listNodes()` | viewer | Tutti i nodi fleet registrati |
| `getNode({nodeId})` | viewer | Un nodo tramite ID |
| `getSummary()` | viewer | Stato di salute aggregato, conteggi |
| `registerNode(registration)` | operator | Aggiunge un nodo alla fleet |
| `removeNode({nodeId})` | operator | Rimuove il nodo |
| `setRole({nodeId, role})` | operator | Promuove / declassa |
| `drainNode({nodeId})` | operator | Imposta un blocco di posizionamento sull'endpoint (`{ success, drainRevision }`); i processi in esecuzione restano attivi |
| `resumeNode({nodeId, drainRevision})` | operator | Rimuove il blocco di posizionamento quando l'heartbeat del nodo è recente (`<= 30s`) e `drainRevision` corrisponde |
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

`FleetSummary` riporta anche `drainingNodes` insieme ai conteggi online/offline. Il draining impone un blocco di ammissione su quell'esatto endpoint (`host` senza distinzione tra maiuscole e minuscole + `port`), in modo che i nuovi posizionamenti lo saltino mentre i carichi di lavoro in esecuzione rimangono online fino a quando non vengono migrati o arrestati esplicitamente.

### Liveness della fleet {#fleet-liveness}

Lo scheduler del master aggiorna la propria riga registrata all'intervallo di verifica dello stato configurato. Lo stato di salute e la connettività remoti derivano dai controlli sui nodi registrati e dalle osservazioni autenticate della mesh. Un chiamante non può aggiornare la liveness di un nodo arbitrario fornendo il relativo ID.

La soglia di rilevamento offline della fleet è determinata da
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(valore predefinito `90_000 ms`).

## `OmnitronNodes` — gestione estesa dei nodi {#omnitronnodes--extended-node-management}

Il servizio fleet mantiene il registro attivo; `OmnitronNodes` mantiene
l'**inventario registrato** (nodi dichiarati, credenziali SSH,
cronologia dello stato di salute). Si sovrappongono ma servono a scopi diversi.

Principali categorie di metodi:

- **Inventario**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Connettività**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Cronologia**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configurazione dei controlli**: `getCheckConfig`, `setCheckConfig`
  (timeout di ping/SSH/omnitron).
- **Rollout e registrazione Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` insieme alle operazioni di delivery,
  anteprima, transizione e coppia di utenti (56 metodi pubblici in totale).

### Barre di uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` restituisce
lo stato di salute storico suddiviso in segmenti temporali. L'applicazione web utilizza
questo metodo per le barre di disponibilità verde/giallo/rosso.

| Parametro | Valore predefinito (metodo RPC) |
| --------- | ------------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min per segmento) |

Ogni segmento riporta l'uptime di ping / omnitron come percentuale `0.0–1.0`.
(Il worker health-monitor del demone mantiene una finestra di conservazione
più lunga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ma tali valori regolano l'archiviazione dei controlli, non la
finestra temporale predefinita di questo metodo.)

## Sincronizzazione dello stato — servizio `OmnitronSync` {#state-sync--omnitronsync-service}

Il meccanismo di replica master-slave. Gli slave raccolgono localmente metriche, log, tracce ed eventi di alert. Il master preleva i batch tramite la connessione Netron autenticata ogni 15 secondi, li acquisisce e poi conferma gli ID accettati, duplicati o esplicitamente scartati. Le voci non riuscite rimangono in sospeso.

| Metodo | Effetto |
| ------ | ------ |
| `drainBuffer({limit?})` | Lato slave: preleva i dati in sospeso senza attendere la sincronizzazione periodica |
| `ackDrained({ids, receipt?})` | Rilascia atomicamente gli ID e registra il relativo esito confermato, scartato o non verificato |
| `getSyncStatus()` | Byte/età misurati della coda, cronologia durevole delle ricevute, avanzamento contiguo e perdite registrate |

Per la cronologia conservata, usa `readUnverifiedMetrics` e `acknowledgeReconciliation` tramite la [riconciliazione dal controller](#reconcile-historical-metric-receipts).
I metodi riservati alle macchine `issueAlertDrill` e `inspectAlertDrill` forniscono il lato worker dell'[esercitazione di consegna degli alert](./observability.md#alert-drill).

### Credenziali di connessione {#connection-credentials}

Per i nodi registrati, il controller apre sempre un tunnel SSH Xec verso il demone e presenta il proprio bearer token solo al listener loopback numerico. Una porta TCP pubblica raggiungibile consente da sola soltanto un probe di liveness. Il dialer mesh integrato genera una credenziale `service_role` della durata di cinque minuti per ciascun nodo. Rinnova tale credenziale sullo stesso peer Netron 30 secondi prima della scadenza, coalescendo le chiamate concorrenti e le letture di heartbeat. Il tunnel SSH e le operazioni in corso restano attivi. Il nodo verifica in modo indipendente l'identità firmata e la sua scadenza a ogni invocazione.

Il rinnovo delle credenziali ha un limite di dieci secondi. Un fallimento impedisce l'invio dell'operazione in attesa e riconnette con una credenziale nuova; non ripete una mutazione applicativa. Una firma rifiutata svuota il segreto di firma del nodo memorizzato nella cache, mentre un timeout di trasporto non presuppone che il segreto sia errato. Lo stato del mesh espone `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, senza esporre il materiale delle credenziali. CLI e Console distinguono un'identità scaduta da una connessione autenticata integra.

Aggiorna il master prima dei nodi quando introduci la scadenza del token per singola chiamata: i master più vecchi non possono rinnovare l'identità di un peer ammesso. Un dialer personalizzato può fornire `refreshCredential` ed `expiresAt`; le credenziali non rinnovabili richiedono una nuova connessione dopo la scadenza. Una semplice connessione non autenticata può effettuare un probe di liveness ma non può replicare.

L'autenticazione mesh richiede che il demone remoto confermi un principal `service_role` con scadenza finita. Un ping dimostra la raggiungibilità. Leggere una versione di release per l'ammissione, effettuare il polling di un outbox e impartire comandi richiedono tutti il peer autenticato. Più ID nodo registrati che puntano allo stesso indirizzo del demone lasciano quell'indirizzo non disponibile per il controllo finché la registrazione non diventa univoca.

I deployment degli stack usano lo stesso host del demone registrato, la stessa porta e l'ID nodo opzionale del mesh. Un errore del registry o del trust store arresta il deployment prima dell'invio SSH.

Per il bootstrap SSH, confronta il fingerprint host osservato con una copia attendibile verificata indipendentemente prima di approvarlo. L'automazione utilizza il pin registrato per l'host, la porta SSH e l'utente esatti. Senza un pin, Xec richiede una voce corrispondente già presente nel file `known_hosts` dell'account del controller. Una nuova macchina necessita di una decisione di attendibilità esplicita prima di poter ricevere credenziali. [Ispeziona e approva una chiave host.](./terminal.md#verify-the-host-before-connecting)

### Configurazione di sincronizzazione — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Progettata per una replica **a coerenza finale**:
- Gli slave mettono in buffer le categorie di dati abilitate nel WAL SQLite locale con `synchronous=FULL`. Il budget di byte configurato può espellere le voci non consegnate più vecchie; queste perdite vengono registrate.
- Il pull del master riprende dopo la riconnessione autenticata; le voci non riuscite rimangono nel buffer.
- I tentativi di riconnessione usano backoff esponenziale; i processi applicativi continuano in modo indipendente.
- Batch idempotenti — sicuri da ritentare.
- Risoluzione dei conflitti: per la configurazione prevale il timestamp del master; i dati dello slave sono append-only.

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

Se il master è offline, le applicazioni slave continuano in modo indipendente. La replica conserva i dati fino al budget del buffer configurato. Quando il master torna disponibile, i dati in sospeso vengono drenati nei passaggi successivi; lo stato preserva inoltre l'evidenza di eventuali perdite.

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

Un canale RPC connesso dimostra la raggiungibilità, non la replica. È necessario uno stato recente prima che il master segnali un avanzamento. Una coda vuota è drenata; una conferma recente con una coda giovane indica che è al passo. Dati vecchi in sospeso indicano che sta recuperando, mentre una coda senza una conferma recente indica che è in ritardo. Le durate sono misurate sul nodo sorgente in modo che lo skew dell'orologio dell'host non generi ritardi fittizi.

I nuovi nodi segnalano i byte esatti del payload UTF-8. `bufferSize` copre i payload in sospeso; `retainedBufferSize` include anche le voci rilasciate in attesa della scadenza di retention. Nessuno dei due rappresenta la dimensione su filesystem di SQLite, dei suoi indici o del WAL. Un singleton mantenuto da trigger transazionali più ricerche indicizzate fornisce lo stato senza eseguire la scansione dell'intera coda a ogni poll. Gli schemi legacy utilizzano un fallback misurato.

L'oggetto opzionale `evidence` sopravvive alla sostituzione del demone e alla normale retention:

| Campo | Significato |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Ambito della cronologia registrata; non viene inferita alcuna garanzia per i dati precedenti |
| `producedThrough` | Sequenza locale più alta generata in questo buffer |
| `releasedThrough` | Sequenza contigua non più in sospeso; può includere scarti o espulsioni |
| `committedThrough` | Ricevute contigue e durevoli del payload a partire da `firstTrackedId`; si arresta in corrispondenza di una voce in sospeso, non verificata o persa |
| `committedRows` | Voci confermate da un commit iniziale su database o da una successiva riconciliazione vincolata al payload |
| `discardedRows` | Voci rifiutate in modo permanente, rilasciate dopo la registrazione del rifiuto |
| `unverifiedRows` | Voci rilasciate prive di prova durevole del payload |
| `evictedRows` | Voci non consegnate rimosse dai limiti del buffer locale |
| `lastCommittedAt`, `lastLossAt` | Timestamp persistenti per i commit confermati e le perdite note |
| `reconciliation` | Valori successivi di `verifiedRows`, `restoredRows`, `lastReconciledAt` e ambito della prova (`master` o `source`) |

Un conteggio `unverifiedRows` pari a zero copre questa epoca registrata a partire da `firstTrackedId`. Le righe bufferizzate più vecchie possono avere `syncOutcome = NULL` perché il loro ricevitore è precedente alla contabilizzazione delle ricevute. Tale assenza non stabilisce né persistenza né perdita; si trovano al di fuori di questa frontiera di riconciliazione e non vengono certificate silenziosamente.

Questi campi di sequenza sono stringhe, preservando la precisione intera. La frontiera precedente alla prima voce tracciata indica che non è stata ancora dimostrata alcuna ricevuta contigua. I contatori si applicano all'epoca di tracciamento dichiarata. Le perdite rimangono visibili anche quando la coda diventa vuota; un riavvio o un passaggio di retention non deve cancellarle.

Il master rende persistente l'esito di ciascuna ricevuta nella stessa transazione dei suoi dati. Una risposta persa e un batch ripetuto mantengono tale esito: uno scarto precedente non diventa mai un duplicato confermato. Se la registrazione di uno scarto fallisce, la sorgente mantiene tale voce in sospeso. A partire dalla migrazione `015_persistent_metrics`, le metriche vengono scritte tramite l'adattatore PostgreSQL di Titan in quella stessa transazione. Ricevute andate a buon fine dimostrano quindi il commit sia del payload sia della relativa voce di registro. Il timestamp originale della misurazione e il nodo sorgente autenticato vengono preservati.

Sui demoni slave aggiornati, l'adattatore SQLite di Titan scrive la cronologia dei grafici e l'outbox di replica in un'unica transazione. Una scrittura fallita sull'outbox esegue il rollback di entrambi; i tentativi ripetuti con gli stessi ID campione non accodano duplicati. Questo sostituisce il watermark di polling che poteva saltare campioni in ritardo. La retention dei grafici non rimuove mai le voci dell'outbox non ancora consegnate.

Le `unverifiedRows` storiche non vengono promosse automaticamente da un aggiornamento. Una destinazione in-memory più vecchia potrebbe aver ricevuto valori senza rendere persistenti i rispettivi campioni originali. I nodi più vecchi possono ricevere immediatamente nuove ricevute durevoli, ma necessitano dell'aggiornamento del proprio backend per ottenere l'outbox locale atomico. Continuano ad applicarsi i limiti del buffer e i contatori delle perdite note; consulta la [diagnostica della persistenza delle metriche](./observability.md#metric-persistence-and-confirmation).

### Riconciliazione delle ricevute storiche delle metriche {#reconcile-historical-metric-receipts}

Usa `omnitron --json node reconcile <node>` per ispezionare le voci di metriche conservate e rilasciate. Aggiungi `--restore` quando intendi riparare la cronologia identificata. Le pagine sono limitate per voci e byte, fissano l'epoca/frontiera della sorgente e restituiscono un cursore keyset. La raccolta e la replica normali continuano in modo indipendente.

Un campione corrisponde solo quando coincidono nome della metrica, applicazione, nodo sorgente, etichette, timestamp originale e valore. I grafici ricampionati non sono campioni sorgente esatti. Il riutilizzo di un'identità con contenuto diverso fa fallire la transazione. La cronologia mancante viene ripristinata utilizzando la stessa identità stabile del campione e lo stesso adattatore PostgreSQL di Titan della normale acquisizione. Il ripristino di un punto vecchio non sostituisce il valore gauge più recente.

Il journal `sync_reconciliations` del master registra una nuova prova `present` o `restored`, hash del payload, identità del campione, epoca della sorgente, esito originale del registro, ID ricevuta e ora di verifica. Campioni ripristinati, prove e contatori riepilogativi vengono committati insieme. L'attestazione originale `sync_ingested` viene preservata: una riparazione odierna non dimostra che il ricevitore legacy abbia committato i dati alla consegna originale.

Sulla sorgente, la prova deve corrispondere al payload immutabile ancora conservato e all'epoca. Il relativo journal, il decremento di `unverifiedRows` e l'incremento di `committedRows` vengono committati in un'unica transazione SQLite WAL/FULL. La conferma riserva il writer SQLite prima di leggere lo snapshot sorgente, così che l'acquisizione live concorrente non possa invalidare un upgrade differito da lettura a scrittura. I valori originali di `syncOutcome` e `syncedAt` rimangono invariati. Pagine ripetute e risposte perse non possono conteggiare né ripristinare una voce due volte. Ritenta con lo stesso cursore dopo un errore; non è necessario alcun reset della coda né ripristino del database. Altre categorie, payload eliminati dal pruning, voci rifiutate, contenuti in conflitto e un'altra epoca non possono essere certificati da questo percorso di recupero delle metriche.

Il journal opzionale dispone della propria cronologia con checksum `sync_reconciliation_migrations`, utilizzando il migration runner pubblico di Omnitron tramite Titan/Kysera. Aggiunge due tabelle e lascia invariato il registry principale. Un worker revisionato compilato con lo stesso codice può riconciliare un nodo più vecchio insieme al relativo demone in esecuzione, senza modificare la proprietà dell'applicazione né le unit di servizio. Esegui il pin e verifica il worker, usa le dipendenze native esistenti del nodo e testa prima la riapertura del database con il runtime più vecchio. La CLI normale usa RPC e non installa mai un worker implicitamente.

Il ripristino rispetta `monitoring.metrics.historyMaxAge`; i dati già committati mancanti dopo la retention non vengono riportati in vita silenziosamente. Una prova attesta un commit passato, non la conservazione indefinita del payload né la disponibilità di repliche o backup. I journal delle prove conservano hash e identità indipendentemente dalla retention di grafici e code, senza payload completi. Finché rimane qualsiasi lacuna storica irrisolta o perdita registrata, la frontiera contigua è conservativa e può restare al proprio confine precedente. Avanza oltre tale incertezza solo quando tutte le lacune sono risolte e non rimane alcuna perdita nota. CLI e Console distinguono i conteggi verificati/ripristinati dalla cronologia irrisolta; un journal delle prove illeggibile rimane un errore diagnostico esplicito.

### Storico precedente alle ricevute di consegna {#history-before-delivery-receipts}

I dati precedenti a `firstTrackedId` non dispongono di una prova originale di consegna durevole. Il comando ordinario `node reconcile` rimane deliberatamente all'interno della frontiera tracciata. Un audit separato sullo storico conservato può stabilire cosa esiste attualmente senza riscrivere le attestazioni originali né spostare indietro tale frontiera.

Seguire quest'ordine per il ripristino dello storico legacy:

1. Conservare snapshot SQLite coerenti sui nodi di origine prima che la conservazione della coda rimuova ulteriori prove. Inventariare gli snapshot più vecchi e i backup PostgreSQL; escludere i database di validazione e i record sintetici degli smoke test.
2. Verificare le identità delle sorgenti sovrapposte confrontandone il contenuto completo. Unire gli snapshot ripetuti in base alla sequenza del buffer originale o all'UUID del log. Registrare gli hash dei file sorgente, i limiti temporali esatti, il conteggio delle righe e gli eventuali intervalli di sequenza mancanti.
3. Ispezionare le pagine delimitate rispetto alla destinazione. Una metrica deve corrispondere al nome, al valore, al timestamp e alle label normalizzate originali. Un gauge ricampionato non è una misurazione originale. I vecchi log SQLite conservavano i millisecondi anziché la sequenza ai microsecondi trasmessa: confrontare alla precisione conservata, includendo tutti i campi strutturati e il numero di record uguali.
4. Ripristinare solo i record idonei mancanti. `reconcileHistoryPage` utilizza l'adattatore di transazione PostgreSQL di Titan; i payload, le prove di pagina e i contatori di avanzamento eseguono il commit insieme alle impostazioni durevoli di PostgreSQL. Mantenere espliciti il trasporto autenticato, il runtime nativo e i budget di memoria e pagine nel worker di manutenzione sottoposto a revisione. Il daemon non ne installa né ne esegue mai uno implicitamente.
5. Ripetere un confronto dei contenuti in sola lettura dopo il ripristino. Conservare gli snapshot e il report di audit, includendo qualsiasi intervallo irrisolto o limitazione di precisione.

I file raw possono fornire eventi aggiuntivi assenti dagli snapshot del database. Conservare i file originali sul relativo host, includendo un intervallo di byte fisso per i file attivi. Importare solo i record con un timestamp assoluto affidabile e un'identità dell'evento non ambigua. Verificare sia il contenuto strutturato completo sia l'orario e il messaggio dell'evento esistente prima dell'inserimento: una discrepanza nei metadati rappresenta un caso irrisolto esplicito, non un'autorizzazione ad aggiungere un duplicato o a sovrascrivere la vecchia riga. Mantenere archiviate le righe prive di data e i record multiriga incompleti; il conteggio delle righe fisiche non equivale al conteggio degli eventi persi.

Una collisione di orario/messaggio può essere risolta solo con ulteriori prove di identità. Ad esempio, due record del ciclo di vita adiacenti possono riportare valori `workerId` diversi nello stesso millisecondo. Confrontare le righe originali, i relativi hash e tutti i campi memorizzati prima di trattarli come due eventi distinti. Un valore di metadati diverso da solo non stabilisce se l'evento sia mancante o se lo stesso evento sia stato trasformato.

Registrare un ripristino sottoposto a revisione come un nuovo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (da `historyGapDigest`), `evidenceDigest` e una `explanation` concisa. Il riferimento deve corrispondere a una sorgente già verificata sullo stesso nodo e nella stessa categoria, con un conteggio positivo noto delle lacune uguale al conteggio atteso della nuova sorgente. Il manifest originale e le prove di pagina rimangono invariati. Conteggi sconosciuti, fingerprint modificati, ripristini concorrenti e record scaduti non possono chiudere una lacuna. Solo la transazione finale con ogni riga attesa e la catena di hash corretta espone la prova di ripristino separata. Si tratta di operazioni di manutenzione sottoposte a revisione, non di una nuova RPC che accetta flag di risoluzione arbitrari.

`sync_history_sources` memorizza i manifest immutabili e l'avanzamento; `sync_history_pages` memorizza gli hash ordinati delle pagine e i risultati dei commit. La loro cronologia separata delle migrazioni con checksum utilizza il runner Omnitron/Titan/Kysera. Le pagine formano una catena di hash il cui digest finale e il conteggio totale delle righe devono corrispondere al manifest della sorgente. Una risposta persa può rieseguire la stessa pagina; dati modificati, una catena interrotta o un'identità in conflitto fanno fallire la transazione. Un'importazione parziale rimane esplicitamente parziale. L'ingestione normale, i gauge live, i contatori delle sorgenti e la titolarità delle applicazioni non vengono interessati.

Ispezionare la copertura con `omnitron node check <node>` oppure espandere **Storico precedente alle ricevute · copertura e lacune** nella diagnostica del nodo della Console. Entrambi leggono lo stesso DTO `history`: limiti temporali della sorgente, righe verificate/attese, conteggi presenti/ripristinati, orario di verifica, precisione conservata dei timestamp e lacune esplicite. Una lacuna ripristinata mostra la propria spiegazione, l'orario di verifica e l'ID sorgente separato sotto `resolved`; le lacune irrisolte restano visibili. Un intervallo sorgente verificato non certifica lo storico precedente. Un numero sconosciuto di righe mancanti rimane sconosciuto; una coda vuota non può trasformarlo in zero.

Rispettare la policy di retention configurata durante la riparazione. Il ripristino delle metriche rifiuta i punti oltre il proprio orizzonte storico. I log mancanti al di fuori dell'orizzonte dei log selezionato vengono conteggiati come `expiredRows` e rimangono negli archivi sorgente conservati; non vengono reinseriti solo per essere eliminati di nuovo. Le prove di commit descrivono un audit in un determinato momento, non la conservazione permanente di ogni payload. I backup del database possono dimostrare in modo indipendente gli UUID dei log esistenti e il loro contenuto completo senza creare una seconda copia nella tabella live.

### Bundle nativi riproducibili dei nodi {#reproducible-native-node-bundles}

Preparare gli aggiornamenti del daemon nativo accanto alla versione in esecuzione. Un bundle che include `package-lock.json` viene installato con `npm ci --omit=dev`; l'installer rifiuta qualsiasi modifica a tale file di lock prima di pubblicare la directory candidata. I bundle più vecchi privi di lock mantengono il proprio percorso di installazione, ma le versioni delle loro dipendenze transitive non sono congelate. Includere e validare un lock quando si prepara un rollout ripetibile della flotta.

Installazione e attivazione sono separate. L'installazione verifica l'hash dell'archivio, installa in una nuova directory adiacente, esegue la relativa CLI e registra l'albero delle dipendenze risultante. Il riutilizzo di tale versione ne verifica la ricevuta di installazione completa. Non ripara sul posto una release in esecuzione. Le dipendenze native devono essere compilate e testate rispetto al sistema operativo, all'architettura e al runtime Node di destinazione; un runtime congelato per macOS non è un bundle Linux.

Un daemon che possiede ancora processi applicativi necessita di un riavvio controllato per un aggiornamento completo del nodo. Acquisire prima l'inventario esatto delle applicazioni in esecuzione e arrestate, la policy di avvio del progetto, la versione corrente del framework, la service unit, lo stato privato e la coda di replica. Ogni applicazione deve dichiarare se le proprie dipendenze sono indipendenti o fornire un contratto di binding del framework reversibile. Verificare sia il binding candidato sia il ripristino del binding precedente su copie isolate prima della manutenzione. Preservare le release delle applicazioni, le credenziali e i dati durante il rollback; non ripristinare mai un vecchio database di replica sopra voci raccolte dopo il backup.

Prima dell'attivazione, Omnitron legge le dichiarazioni di bootstrap su disco delle applicazioni precedentemente online con il reader isolato del candidato, l'eseguibile Node in servizio, gli argomenti di preload, la directory di lavoro e l'ambiente privato. Una lettura fallita rifiuta la transizione prima che qualsiasi processo venga arrestato o qualsiasi dipendenza venga riassociata; CLI e Console ricevono lo stesso errore di aggiornamento. L'ambiente rimane sul nodo e non viene scritto nelle ricevute di inventario o di ripristino. Percorsi di bootstrap identici vengono controllati una sola volta, le applicazioni offline non vengono importate e le applicazioni classiche rimangono coperte dai rispettivi contratti di binding e integrità. La lettura ha una scadenza totale di due minuti. Ciò valida il loader rispetto ai binding applicativi correnti; non sostituisce il test dei binding candidati su copie isolate.

Una lettura della dichiarazione non importa ogni modulo worker. Prima di cambiare il runtime di un'applicazione isolata o fissata a una versione, verificarne il grafico fisico completo delle dipendenze npm così come gli hash dei pacchetti e gli addon nativi. Una dipendenza dichiarata come `process`, `buffer` o `events` è un pacchetto npm anche se Node dispone di un modulo integrato con lo stesso nome; un manifest che sostituisce il modulo integrato può superare un controllo dell'hash ma fallire su un import come `process/`. Conservare il verificatore e lo snapshot delle dipendenze di ogni registrazione insieme ai relativi artefatti e rifiutare gli snapshot incompleti prima di arrestare le applicazioni.

Aggiornare un nodo alla volta. Verificare l'integrità di ogni applicazione precedentemente in esecuzione, l'autenticazione RPC e l'avanzamento della replica prima di passare al nodo successivo. Un daemon in esecuzione da solo non soddisfa questo controllo. Il [workflow di handoff del backend](./backend-handoff.md) diventa disponibile solo dopo una transizione del proprietario residente preparata separatamente; un normale aggiornamento del bundle non modifica silenziosamente la titolarità del processo né l'account di sistema.

### Aggiornamenti rolling e sostituzione del database {#rolling-upgrades-and-database-replacement}

Aggiornare il master e i nodi in modo indipendente. I nuovi master allegano una ricevuta con versione contenente `committedIds` e `discardedIds`; i vecchi nodi ignorano il campo aggiuntivo. I nuovi nodi continuano ad accettare le vecchie conferme, registrandole come non verificate. Un worker che effettua solo push verso un ricevitore personalizzato deve supportare il pull autenticato prima di aggiornare il proprio controller. Verificare uno stato mesh aggiornato e una nuova ricevuta prima di far avanzare il rollout.

Gli ID pendenti esistenti rimangono invariati durante la migrazione SQLite. Le voci aggiunte successivamente utilizzano sul wire un'epoca del buffer casuale persistente e una sequenza. Un nuovo database locale non può quindi entrare in collisione con gli ID del database precedente nel registro del master. Una ricevuta proveniente da un'altra epoca viene rifiutata. Il ripristino di uno snapshot del database non equivale alla creazione di un nuovo database: ripristinare l'intero stato insieme e coordinare la riesecuzione con il master. Non copiare tabelle né reimpostare sequenze manualmente.

Le prove SQLite utilizzano il runner di migrazione pubblico di Omnitron, supportato da Titan e Kysera. Le modifiche allo schema e la cronologia delle migrazioni vengono confermate insieme tramite commit. La migrazione è additiva e non prevede alcun rollback automatico distruttivo. I master più vecchi possono confermare i nuovi batch dei nodi, ma le relative ricevute rimangono non verificate. Dopo che un nodo inizia a emettere ID qualificati dall'epoca, il downgrade del suo binario richiede un piano di compatibilità esplicito: un producer più vecchio tornerebbe agli ID numerici e potrebbe inviare nuovamente una voce pendente con una chiave di registro diversa. I controlli di compatibilità del backend coprono sia il registro delle migrazioni del master sia quello del nodo locale. La migrazione del master `014_replication_receipts` contrassegna gli esiti storici come non verificati perché gli scarti precedenti non possono essere dedotti in modo affidabile. Il registro di deduplicazione ha una finestra di conservazione; non è un archivio exactly-once illimitato.

## Distribuire un aggiornamento di sistema Linux {#linux-system-delivery}

Un host Linux registrato può ricevere un operatore qualificato e un piano host
mentre i suoi servizi attuali continuano a funzionare. Tratta la consegna e l'attivazione come
approvazioni separate. Usa un account amministratore e conserva gli ID
inbox originali, i digest dei manifest e le revisioni per ciascun host.

| Fase | Comando | Evidenze da conservare |
| --- | --- | --- |
| Identificare l'host | `omnitron fleet rollout delivery-recipient <node>` | Registrazione amministrativa fissata (pinned). Legge il record del controller senza contattare il nodo. |
| Ammettere l'archivio del ricevitore | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisione del catalogo locale dell'archivio originale e prova di qualificazione indipendente. |
| Associare il ricevitore | `omnitron fleet rollout import-receiver <binding>` | ID inbox locale e manifest per il destinatario selezionato. |
| Installare il ricevitore | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` restituisce un digest. `install` e `inspect` richiedono quel digest e il manifest originale. I budget di volume pre-trasferimento e post-spacchettamento riservano `runtimeReserveBytes` (1/64 della capacità, 1–8 GiB) più archivio, verificatore, sorgente, copia e arrotondamento su `/root` e `/root/.omnitron-maintenance/runtime/releases` (quando esistono letture complete dei volumi, i rifiuti per deficit aggiungono gli ammanchi esatti in byte per ruolo). I rifiuti confermati della riserva pre-copia registrano `runtime-copy-refused` (`copy-refused.json`, audit `refused-before-copy`); uno slot vuoto con esito sconosciuto registra `passive-receiver-vacancy` (`replayAuthorized: false`). Usa `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` con un ispettore installato indipendente per completare un ricevitore passivo irrisolto senza rieseguire l'installazione originale. Il ritiro di un upload di un ricevitore passivo registra una ricevuta durevole `upload-retired.json`, così il successivo staging dal catalogo esegue `verify-tree` solo sugli slot ritirati prima di ripiegare sul trasferimento ordinario dal catalogo. L'installazione lascia invariata la selezione del runtime. |
| Importare un operatore o un piano | `omnitron fleet rollout delivery-import <binding>` | Una inbox locale e un manifest separati per ciascuna consegna. |
| Consegnare gli input | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserva il digest del destinatario ottenuto da `review`. Usalo per `operator` o `plan` e per i successivi `inbox-status` o `inspect`. Lo staging del catalogo kernel (`stageCatalogRuntime`) riutilizza il `runtime.tgz` conservato di un ricevitore passivo verificato tramite stdin senza ricaricare byte identici. |
| Revisionare la commutazione | `omnitron fleet rollout system-transition prepare <inboxId>` | Usa la inbox del **piano**, il relativo manifest, la revisione del destinatario e la revisione della selezione nativa. Controlla gli stack restituiti e i conteggi di applicazioni e container prima di approvare. |
| Osservare, sigillare o rivalidare una commutazione diretta | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` convalida le anteprime runtime conservate e l'avvio di rollback salvato (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` espone una singola diagnostica delimitata `refusal-<hostReview>-<uuid>.json` in caso di errore senza ripetere prepare; `observe-external --review <sha256>` riconcilia un'installazione diretta completata in modo indipendente su un piano schema-5 non tentato usando il digest della ricevuta accettata dall'host `runtime update status --journal`; `system-seal` (o `xec update seal-deploy`) sigilla una preparazione diretta non confermata tramite un operatore verificato indipendente senza avviare una sostituzione; `system-revalidate` (o `xec update revalidate-deploy`) rinnova una sola volta una selezione di avvio sigillata con stack preservati tramite un operatore di rinnovo indipendente con voci durevoli di tentativo/conferma/verifica (`node.system-transition.revalidate.<op>`). |
| Coppia user-manager Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Registrazione in sola lettura (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), posizionamento di un archivio operatore user-manager qualificato (`xec host-operator --user-pair`), osservazione e consegna di un piano `userDeploymentPolicy` schema-1 ed esecuzione o osservazione del comando approvato della coppia utente residente (`xec update deploy <policy>` con `kind: 'user'`). |

Questi sono nomi di comandi. Usa `--help` della CLI fissata per gli input richiesti.
Solo `apply` della transizione può richiedere la commutazione revisionata. Sia `apply`
sia `recover` richiedono il digest originale della preparazione in `--review`, in
aggiunta al digest del destinatario in `--recipient-review`.

#### Mettere in servizio un host Linux vuoto come slave residente {#commission-empty-linux-slave}

Per un nuovo host Linux senza alcun servizio systemd di Omnitron ancora installato (sia il
gestore systemd di sistema sia quello utente segnalano `omnitron-owner.service` e
`omnitron-daemon.service` assenti), metti in servizio la coppia di unità arrestate in tre
passaggi separati:

1. Sotto l'account di servizio dedicato non-root (con `OMNITRON_HOME` uguale alla
   sua `~/.omnitron`), ispeziona e scrivi soltanto la policy di slave residente
   (`config.json` con `executionHost.enabled: true`, tracciata da
   `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check` seguito da
   `omnitron --json service initialize-system-slave <review>`.
2. Sotto lo stesso account dedicato, prepara le unità di sistema con
   `omnitron service install --scope system --prepare`, quindi pubblica il primo
   record di supervisione privato (`supervision.json` ed `execution/`, tracciato da
   `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check` seguito da
   `omnitron --json service publish-initial-system-plan <review>`.
3. Come amministratore dell'host (`root`, usando un runtime verificato indipendente in un
   ambiente pulito con `HOME=/root` e senza `OMNITRON_HOME`, `NODE_OPTIONS` o
   `NODE_PATH`), revisiona, installa o osserva la coppia di unità arrestate in `/etc/systemd/system`
   (scrivendo i marcatori sotto `/var/lib/omnitron-system-pair` e uscendo con
   `1` su `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Per la sostituzione diretta a freddo non presidiata A→C di tutti e tre i ruoli su Linux systemd
(incluso systemd 249, utilizzando argomenti letterali di `systemd-run`), usa
`xec update deploy <policy>` o `xec update host-auto <policy>` quando il candidato C
annuncia `directPairRestartProtocol: 1` (qualificato su Node `22.23.4` o `24.10.0`
con due ricevute consecutive di build nativa `[A, C]`, collaudando il rollback automatico
dopo 3 controlli non integri nell'arco di almeno 30s). `xec update deploy` persiste
`acceptedUnits` (impronte SHA-256 delle unità owner/guardian) in `operation.json`
per la successiva registrazione della policy, supporta `releaseTrees` nella policy per verificare
gli spostamenti approvati dell'albero applicativo prima dello staging, all'accettazione e al
rollback, e ripulisce solo i file `runtime.tgz` duplicati verificati nella inbox dopo
un'accettazione durevole (mentre le normali installazioni del ricevitore successore con `receiverRetentionProtocol: 1`
ritirano solo `source/` e `runtime.tgz` duplicati dell'upload precedente sotto
lease quando rimane sufficiente budget RPC, mai su `inspect`, e dopo
aggiornamenti a freddo confermati in ambito system o user su Linux il controller
deriva automaticamente gli archi consecutivi di rollout accettati e invia un lease di ritenzione
separato — `service system-transition retire --retention <hex>` o
`service user-pair-retention --request <hex>` — verificando tutti e quattro gli archivi SQLite
locali, i processi attivi e gli artefatti current/rollback/bootstrap prima di
scollegare e rimuovere il runtime sostituito e registrare l'audit
`node.runtime.retention`). Prima di trasferire artefatti di grandi dimensioni, ispeziona l'utilizzo allocato
del disco sull'host con `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(genera una Pipeline in sola lettura che verifica il pin SSH prima di eseguire GNU `du` delimitato
con priorità idle, oppure capacità/inode `df` per `/` e `/home` con
`--tree capacity`). Per gli host user-manager Linux (`kind: 'user'`), ispeziona
l'host registrato in sola lettura con `omnitron --json fleet rollout user-enrollment <file>`,
registra l'archivio operatore verificato sotto
`$OMNITRON_HOME/user-pair-operators/<review>` con
`xec host-operator <commit> ... --user-pair [--native-archive <file>]`, ed esegui
`xec update deploy <policy>` per lo staging del backend con singola revisione,
hold/verify/release del gateway fissato per rilascio/destinatario
(`omnitron stack maintenance --user-hold <hex>`), passaggio di consegne della coppia utente residente
(`verifyManagedBoot`), e ritiro post-accettazione di al massimo una copia
`.install-<token>` non pubblicata di un precedente installer inattivo già ritirato. Usa
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
per separare i download degli archivi dai lock in lettura rispetto a un `NATIVE.json` revisionato
oppure riutilizzare uno ZIP privato verificato di GitHub Actions,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
per sigillare una preparazione diretta non confermata senza rieseguirla,
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`
per rinnovare una sola volta una selezione di avvio sigillata con stack preservati tramite un
operatore di rinnovo indipendente,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
per ritirare una voce obsoleta `pending: 'prepare'` nel journal locale dopo
un'installazione diretta accettata o una rilocazione storica verificata (mai un
apply incerto), e `xec host-client` per generare un launcher `0700` che abbandona i privilegi root tramite
`runuser` per la CLI selezionata dall'account di servizio.

**Se una risposta va persa**, mantieni la stessa inbox. Per un'installazione receiver, usa
`receiver inspect`. Per la consegna passiva, confronta `delivery inbox-status`
con `delivery inspect`. Per una transizione, controlla `system-transition status` /
`observe` e le ricevute originali dell'istanza e
dell'operatore prima di valutare il ripristino. L'invio di un'altra richiesta apply
può interrompere uno switch già in corso.

### Dove subentra l'host {#linux-host-operations}

Sul destinatario, `omnitron service system-delivery` verifica l'endpoint
registrato, l'account e l'istanza fisica prima di ricevere i file;
`omnitron service receiver-completion` e `omnitron service receiver-retention`
gestiscono il completamento del receiver passivo e la pulizia dei caricamenti precedenti;
`omnitron service system-preview` legge sia le anteprime dei runtime mantenuti sia i controlli
di avvio di rollback salvati sotto l'account di servizio; e
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` con `--retention <hex>`) supervisiona una transizione
di coppia systemd revisionata (con il comando nascosto `omnitron service system-seal` che sigilla
le preparazioni dirette non confermate e il comando nascosto `omnitron service system-revalidate`
che rinnova una sola volta una selezione di avvio sigillata dello stack preservato). Per il provisioning
di host vuoti, l'account dedicato esegue `initialize-system-slave` e
`publish-initial-system-plan`, e l'amministratore root esegue
`system-pair-initial`. Per gli host con user-manager Linux,
`omnitron service user-enrollment` (sola lettura), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
il worker nascosto `omnitron service user-pair-maintenance` e il worker nascosto
`omnitron service user-pair-retention` gestiscono la registrazione in sola lettura,
il posizionamento dell'operatore in lease, il binding del piano, i blocchi del gateway, l'esecuzione monouso e
la dismissione dei runtime superati. La riconciliazione lato host può ispezionare un'operazione interrotta.
L'avvio in avanti dopo una sostituzione esterna richiede un digest `review-forward`
separato. `omnitron service system-transition-worker` è un worker nascosto
avviato dal meccanismo di transizione. Non invocarlo manualmente.

Consulta la [guida all'aggiornamento host 0.4.49](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md),
la [guida al completamento del receiver](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md),
la [guida al deployment](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md) e
la [guida alla capacità del cluster](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md)
per gli input di qualificazione, le condizioni di ammissione, le policy di capacità delle repliche e le procedure di ripristino.

### Capacità del cluster e ammissione rolling {#cluster-capacity-and-rolling-admission}

Dichiara il campo opzionale `capacity` (`StackCapacity`) su uno stack in `omnitron.config.ts` per
calcolare le repliche richieste (`serving + reserveNodes` a partire da connessioni di picco,
richieste di picco al secondo e margine operativo) e il costo minimo opzionale dell'host. I deployment rolling del cluster
vengono messi in pausa automaticamente se rimangono meno di `required - 1` altri host pronti
(con osservazioni di età `<= 30s`), danno priorità al proprietario della migrazione seguito dagli
slot confermati vuoti o fermati, e fissano l'allocazione del database Redis a livello di stack prima
della selezione per nodo. Ispeziona e prepara le aggiunte con
`omnitron topology capacity <project> <stack> [--draft]`.

## Pattern multi-regione {#multi-region-patterns}

Usa un ID cluster e un database di autorità distinti per ciascuna regione indipendente. Un
singolo control plane cross-regione richiede che ogni partecipante raggiunga lo stesso
primario scrivibile entro il budget del proprio lease. I nodi amministrati in modo indipendente possono
usare l'inventario della fleet e la replica senza registrarsi in un cluster.

## Perdita di connettività e failover del database {#connectivity-loss-and-database-failover}

Un controller partizionato perde la propria autorità utilizzabile quando il rinnovo fallisce o
la scadenza locale viene superata. Un worker che non riesce a leggere il primario autorevole
rifiuta un nuovo effetto di stop. Uno standby leggibile non può autorizzare uno stop.
Dopo un ripristino del database, confronta la cronologia dei lease ripristinata con le epoch
accettate dai destinatari. Un'epoch precedente o un'incarnazione in conflitto alla stessa
epoch richiede una riconciliazione. Mantieni i proprietari esistenti delle applicazioni e ispeziona
le ricevute dei nodi prima di ritentare un'operazione parziale.

## Operazioni {#operations}

| Obiettivo | Comando |
| ---- | ------- |
| Verificare lo stato del cluster | `omnitron cluster status` |
| Rilasciare la leadership corrente (amministratore) | `omnitron cluster step-down` |
| Registrare un nodo | `omnitron node add --name N --host H ...` |
| Verificare tutti i nodi | `omnitron node check` |
| Elencare i membri della fleet e i blocchi | `omnitron fleet list` |
| Applicare un blocco di posizionamento (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Riprendere un membro in drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Rilasciare un membro in drain offline (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Connettività per singolo nodo | `omnitron node check <id>` |
| Esercitazione di invio alert | `omnitron node alert-drill <node> [--reconnect]` |
| Riconciliare le metriche del worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stato della fleet | `omnitron fleet status` |
| Salute della fleet | `omnitron fleet health` |
| Metriche della fleet | `omnitron fleet metrics` |

## Anti-pattern {#anti-patterns}

- **Considerare un leader osservato come autorizzazione per un effetto successivo.** Richiedi
  un'epoch corrente nella transazione del database o sul destinatario remoto.
- **Database indipendenti per controller nello stesso namespace di coordinamento.** Tutti i
  contendenti devono usare un'unica autorità scrivibile il cui ripristino preservi le epoch.
- **Mescolare il voto tra peer legacy con i lease PostgreSQL.** Esegui la transizione di tutti i
  partecipanti abilitati tramite un piano revisionato prima di ammettere lavoro coordinato.
- **Eliminare le righe di lease scadute.** Questo azzera le epoch di fencing; rilascia la titolarità
  senza eliminarne la cronologia.
- **Attese illimitate su pool/lock.** Configura scadenze finite per l'acquisizione dal pool;
  le operazioni sui lease limitano già le istruzioni SQL e le attese sui lock.
- **Trattare `OmnitronSync` come RPC a bassa latenza.** È una replica
  batch con una cadenza nominale di pull dal master di 15 s. Per il coordinamento
  cross-daemon in tempo reale, usa RPC dirette verso il servizio
  pertinente.
- **Modificare `data/daemon-state.db` su uno slave aspettandosi che si propaghi.**
  Gli slave sono a valle della configurazione del master. Le modifiche vengono sovrascritte alla
  sincronizzazione successiva.

## Vedi anche {#see-also}

- [Architettura](./architecture.md#cluster-subsystem) — dove si colloca
  il cluster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Riferimento servizi](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campi di configurazione del cluster
