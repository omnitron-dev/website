---
sidebar_position: 9
id: "it/omnitron/cluster"
slug: "/it/docs/omnitron/cluster"
title: "Cluster e Fleet"
description: "Omnitron multi-nodo — elezione del leader, replicazione dello stato e operazioni sulla fleet."
locale: "it"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# Cluster e fleet {#cluster-fleet}

Quando esegui Omnitron su più nodi, due sottosistemi li coordinano: **cluster** (elezione del leader, coerenza del control plane) e **fleet** (inventario dei nodi, interrogazioni tra nodi).

Questa pagina illustra entrambi. Chi opera su un singolo nodo può saltarla: nulla di tutto questo viene eseguito senza `cluster.enabled: true` o nodi fleet registrati.

Verificato rispetto a `apps/omnitron/src/cluster/` e `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Per un'introduzione visiva a owner, guardian, topologia dei nodi e terminologia della Console, inizia dalla [guida all'architettura](./architecture.md).

## Due ruoli, due livelli {#two-roles-two-layers}

| Livello | Concetto | ID servizio |
| ------- | -------- | ----------- |
| Cluster | Leader / follower tra un piccolo insieme di demoni | `OmnitronCluster` |
| Fleet | Inventario dei nodi, operazioni cross-node sulla fleet | `OmnitronFleet`, `OmnitronNodes` |
| Sincronizzazione dello stato | Replicazione batch da demone a demone | `OmnitronSync` |

Un demone con `role: master` funge da control plane. Un demone con `role: slave` opera in autonomia e si sincronizza verso il master tramite `OmnitronSync`. Il coordinamento opzionale del cluster osserva l'attuale titolare del lease sul database tramite `OmnitronCluster`; non trasferisce automaticamente la ownership delle applicazioni.

## Quando usare cosa {#when-to-use-what}

| Configurazione | Uso |
| -------------- | --- |
| Macchina singola, nessuna HA necessaria | Nessuno dei due — impostazione predefinita `role: master`, nessun cluster |
| Più macchine, nessun concetto di leader (ogni demone indipendente) | Fleet — registra i nodi e interrogali in modo distribuito |
| Più controller che richiedono un'osservazione condivisa dell'autorità | Coordinamento opzionale tramite lease PostgreSQL; gli effetti esterni richiedono comunque il fencing sul destinatario |
| Multi-region con nodi edge autonomi sincronizzati verso un master centrale | Pattern Fleet + ruolo master-slave (nessun cluster necessario) |

## Coordinamento autorevole basato su PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` utilizza ora il provider opzionale
`@omnitron-dev/titan-database/coordination`. Una riga in
`titan_database_leases` registra l'identità del controller, una nuova incarnazione per
ogni ciclo di vita del processo, un'epoca decimale persistente e la scadenza misurata da PostgreSQL.
La migrazione `016_cluster_lease` crea questa tabella tramite la facade delle migrazioni di Omnitron.
Il provider non crea tabelle durante l'avvio.

Questo sostituisce la precedente implementazione di elezione tra peer. `requestVote` e
`leaderHeartbeat` non sono più metodi RPC. Un chiamante remoto non può auto-proclamarsi
leader, modificare un term o bloccare le elezioni. Tutti i restanti metodi RPC del cluster
richiedono un'autorità autenticata.

L'acquisizione e il rinnovo effettuano il commit in modo sincrono. I contendenti si serializzano sulla
stessa riga del database; il rilascio di un lease conserva l'epoca anziché eliminarla.
Un nuovo owner riceve un'epoca più alta. Una concessione scaduta non può essere rinnovata e un vecchio
owner non può rilasciare il lease del proprio successore. Le stringhe decimali preservano le epoche oltre
l'intervallo di interi sicuri di JavaScript.

PostgreSQL fornisce [l'inserimento con gestione dei conflitti](https://www.postgresql.org/docs/current/sql-insert.html),
[il row locking](https://www.postgresql.org/docs/current/explicit-locking.html) e
[il clock del database](https://www.postgresql.org/docs/current/functions-datetime.html).
Tutti i contendenti devono utilizzare lo stesso database scrivibile. La sua politica di recovery/failover
deve preservare le epoche confermate. Si tratta di un coordinamento basato su database, non di un
quorum Raft indipendente né di un log di comandi Omnitron replicato.

### Autorità e fencing degli effetti {#authority-and-effect-fencing}

Un worker ammette l'arresto di uno stack gestito solo dopo aver verificato la firma Ed25519
del controller e letto il lease corrente sul nodo primario PostgreSQL scrivibile. Il
piano firmato vincola il cluster e il nodo registrati, il progetto e lo stack di origine, la
revisione dell'owner, le generazioni delle applicazioni, gli ID immutabili dei container e la scadenza. Il worker
memorizza l'epoca più alta accettata nel proprio stato persistente. Verifica nuovamente l'autorità
tra lo spegnimento dell'applicazione, la dismissione dell'infrastruttura e la rimozione dei container.
La perdita del lease può lasciare un arresto parziale. Esamina l'esito per singolo nodo e ottieni un nuovo
piano dal leader corrente prima di proseguire. Il lavoro ammesso prima di un trasferimento può
concludersi. Un nodo irraggiungibile rimane non confermato.

Usa `PostgresLeaseStore.withLease` per gli effetti all'interno della stessa transazione PostgreSQL.
Il protocollo del destinatario supporta `stack.stop` e `stack.resume-installed`.
Il ripristino vincola l'ultimo arresto del nodo, le generazioni delle applicazioni, la release conservata, la configurazione
di avvio e il posizionamento a una nuova operazione firmata. Ciascun nodo verifica il lease attivo
prima di aprire il proprio owner e prima di inviare ogni avvio. Un avvio già
ammesso può completarsi attraverso un trasferimento di leadership. Gli avvii successivi richiedono l'autorità
corrente. Un piano di recovery ha una finestra di ammissione di cinque minuti. I nuovi deployment e il provisioning dell'infrastruttura richiedono adapter destinatari
separati. Consulta [Ripristinare applicazioni installate](./projects.md#resume-installed-applications). Il failover stateful richiede inoltre
un fence applicato dal servizio dati. Consulta i [gate di rilascio](./release-readiness.md).

Il controller delimita la freschezza locale a partire da **prima** della propria richiesta al database, utilizzando
il tempo monotonico e una guardia sulla scadenza dell'orologio di sistema per gestire la sospensione dell'host (e verificando
`NodeLease.authorizeRenewal` prima di estendere un lease). Una risposta ritardata
non può avviare un nuovo ciclo di vita completo. Un errore del database, un rinnovo mancato o una conferma
scaduta rendono il controller un follower. Le richieste in sospeso non possono riattivarlo
dopo uno spegnimento o uno step-down richiesto dall'operatore.

### Registrare un controller o un worker {#enroll-a-controller-or-worker}

Applica la migrazione `016_cluster_lease` di Omnitron al database condiviso dell'autorità.
Configura l'ambiente del servizio demone con `OMNITRON_CLUSTER_DATABASE_URL`.
Concedi ai controller i permessi `SELECT`, `INSERT` e `UPDATE` su `titan_database_leases`.
I worker richiedono solo `SELECT`. Le connessioni remote richiedono `sslmode=verify-full`.
Adotta una politica di failover del database che preservi le scritture dei lease già confermate.

Imposta i seguenti campi nel file privato `$OMNITRON_HOME/config.json` dell'istanza.
Usa lo stesso ID di cluster tra tutti i partecipanti e un ID destinatario univoco e stabile per
ciascuna installazione. Fissa il corrispondente `nodeId` di ogni target nella topologia del suo stack. L'indirizzo di un nodo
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

I due campi di temporizzazione sono opzionali. Ogni lease deve coprire almeno tre intervalli di
heartbeat. I controller necessitano inoltre di un'identità fleet locale per l'elezione. La registrazione
persistente di un worker rifiuta una configurazione mancante o un'identità diversa al riavvio.
Le normali fleet con un singolo controller possono utilizzare la modalità predefinita disabilitata.

## Servizio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metodo | Autenticazione | Effetto |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin o servizio di control plane | Coordinamento, motivo dell'autorità, epoca, leader osservato e freschezza del lease |
| `stepDown()` | administrator | Retrocede localmente, rilascia questa epoca e attende un intervallo di lease prima di competere nuovamente |
| `isLeader()` | viewer/operator/admin o servizio di control plane | Indica se questo controller dispone attualmente di una concessione confermata e fresca |

```bash
omnitron cluster status
omnitron cluster step-down
```

Lo stato include `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
le operazioni del destinatario supportate da questo backend in `fencedOperations`.
Usa `omnitron --json cluster status` nell'automazione. `participant` distingue tra
controller, worker registrato e demone standalone. I worker riportano la propria identità
registrata. Un peer legacy privo del servizio di diagnostica restituisce una partecipazione sconosciuta
e un codice di uscita CLI diverso da zero. Il preflight di recovery verifica separatamente le capacità del process owner
e le evidenze conservate.
`term` è una stringa decimale dell'epoca, oppure `null` quando non è stata osservata alcuna autorità.
Un'osservazione scaduta non ha alcun `leaderId`. Il precedente campo `votedFor` è stato rimosso.
La CLI riporta la stessa autorità e gli stessi motivi restituiti alla diagnostica dei nodi della Console.

Se il rilascio di un lease non può essere confermato, lo step-down segnala un errore; il controller
locale rimane retrocesso e il lease sul database scade normalmente. Non afferma mai
che un altro controller abbia già assunto il controllo. Anche lo spegnimento del processo
invalida i risultati di acquisizione o rinnovo in sospeso prima di rilasciare l'autorità.

### Confine di aggiornamento {#upgrade-boundary}

Prepara l'espansione additiva dello schema e conserva un artefatto di rollback verificato
prima di sostituire un backend. I processi master/slave esistenti non richiedono l'attivazione del coordinamento
del cluster. Non mescolare controller con elezione legacy tra peer e controller
basati su lease in un control plane attivo: disabilita l'elezione legacy su tutti i
relativi partecipanti prima di ammettere la nuova modalità di coordinamento. Questa modifica da sola
non trasferisce i carichi di lavoro in esecuzione né dimostra che un failover stateful sia sicuro.

## Sincronizzazione della configurazione — `ConfigSyncService` {#config-sync--configsyncservice}

Il demone crea un tracker degli hash di configurazione quando l'avvio del cluster ha successo su un controller.
Il tracker espone helper di confronto e sincronizzazione. La distribuzione automatica
dei file ecosystem tra i controller non è collegata all'avvio del demone. Esegui il provisioning
delle dichiarazioni verificate su ciascun controller in modo indipendente.

## Servizio RPC `OmnitronFleet` — inventario dei nodi {#omnitronfleet-rpc-service--node-inventory}

Distinta dai cluster. Una fleet è un qualsiasi insieme di nodi registrati;
non richiedono l'elezione del leader.

| Metodo | Autenticazione | Effetto |
| ------ | -------------- | ------- |
| `listNodes()` | viewer | Tutti i nodi della fleet registrati |
| `getNode({nodeId})` | viewer | Un singolo nodo per ID |
| `getSummary()` | viewer | Stato di salute aggregato, conteggi |
| `registerNode(registration)` | operator | Aggiunge un nodo alla fleet |
| `removeNode({nodeId})` | operator | Rimuove |
| `setRole({nodeId, role})` | operator | Promuove / retrocede |
| `drainNode({nodeId})` | operator | Imposta un blocco di posizionamento sull'endpoint (`{ success, drainRevision }`); i processi in esecuzione restano attivi |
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

`FleetSummary` riporta anche `drainingNodes` insieme ai conteggi online/offline. Il draining applica un blocco di ammissione esattamente su quell'endpoint (`host` senza distinzione tra maiuscole e minuscole + `port`), in modo che i nuovi posizionamenti lo saltino mentre i carichi di lavoro in esecuzione rimangono online fino a quando non vengono esplicitamente migrati o arrestati.

### Stato di attività (liveness) della fleet {#fleet-liveness}

Lo scheduler master aggiorna la propria riga registrata all'intervallo di health-check configurato. Lo stato di salute e la connettività remoti derivano dai controlli sui nodi registrati e dalle osservazioni mesh autenticate. Un chiamante non può aggiornare la liveness di un nodo arbitrario fornendone l'ID.

La soglia di rilevamento offline della fleet è determinata da
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(valore predefinito `90_000 ms`).

## `OmnitronNodes` — gestione estesa dei nodi {#omnitronnodes--extended-node-management}

Il servizio fleet mantiene il registro attivo; `OmnitronNodes` mantiene
l'**inventario registrato** (nodi dichiarati, credenziali SSH,
storico dello stato di salute). Si sovrappongono ma servono a scopi diversi.

Categorie principali di metodi:

- **Inventario**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Connettività**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Storico**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configurazione dei controlli**: `getCheckConfig`, `setCheckConfig`
  (timeout di ping/SSH/omnitron).
- **Rollout ed enrollment su Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` insieme alle operazioni di consegna,
  anteprima, transizione e associazione utente (56 metodi pubblici in totale).

### Barre di uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` restituisce
lo storico dello stato di salute suddiviso in segmenti temporali. La webapp utilizza
questo metodo per le barre di disponibilità verde/gialla/rossa.

| Parametro | Predefinito (metodo RPC) |
| --------- | ------------------------ |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min per bucket) |

Ogni bucket riporta l'uptime di ping / omnitron come percentuale `0.0–1.0`.
(Il worker di monitoraggio della salute del demone mantiene una finestra di
conservazione più lunga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ma tali valori regolano l'archiviazione dei controlli, non la finestra
predefinita di questo metodo.)

## Sincronizzazione dello stato — Servizio `OmnitronSync` {#state-sync--omnitronsync-service}

Il meccanismo di replica master-slave. Gli slave raccolgono localmente metriche, log, tracce ed eventi di avviso. Il master preleva i batch tramite la connessione Netron autenticata ogni 15 secondi, li acquisisce e quindi conferma gli ID accettati, duplicati o esplicitamente scartati. Le voci non riuscite restano in sospeso.

| Metodo | Effetto |
| ------ | ------ |
| `drainBuffer({limit?})` | Lato slave: estrae i dati in sospeso senza attendere la sincronizzazione periodica |
| `ackDrained({ids, receipt?})` | Rilascia atomicamente gli ID e registra il relativo esito confermato, scartato o non verificato |
| `getSyncStatus()` | Byte ed età misurati della coda, cronologia persistente delle ricevute, avanzamento contiguo e perdite registrate |

Per la cronologia conservata, utilizza `readUnverifiedMetrics` e `acknowledgeReconciliation` tramite la [riconciliazione del controller](#reconcile-historical-metric-receipts).
I metodi riservati alle macchine `issueAlertDrill` e `inspectAlertDrill` forniscono la controparte worker dell'[esercitazione sulla consegna degli avvisi](./observability.md#alert-drill).

### Credenziali di connessione {#connection-credentials}

Per i nodi registrati, il controller apre sempre un tunnel SSH Xec verso il daemon e presenta il proprio token bearer esclusivamente al listener loopback numerico. Una porta TCP pubblica raggiungibile consente soltanto un probe di liveness. Il dialer mesh integrato emette una credenziale `service_role` della durata di cinque minuti per ciascun nodo. Rinnova tale credenziale sullo stesso peer Netron 30 secondi prima della scadenza, aggregando le chiamate concorrenti e le letture degli heartbeat. Il tunnel SSH e le operazioni in corso rimangono attivi. Il nodo verifica in modo indipendente l'identità firmata e la relativa scadenza a ogni invocazione.

Il rinnovo delle credenziali ha una scadenza di dieci secondi. Un errore impedisce l'invio dell'operazione in attesa e riconnette con una nuova credenziale; non riesegue una mutazione applicativa. Una firma rifiutata cancella il segreto di firma del nodo memorizzato nella cache, mentre un timeout di trasporto non presume che il segreto sia errato. Lo stato del mesh espone `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, senza materiale delle credenziali. CLI e Console distinguono un'identità scaduta da una connessione autenticata integra.

Aggiorna il master prima dei nodi quando introduci la scadenza del token per singola chiamata: i master meno recenti non possono rinnovare l'identità di un peer ammesso. Un dialer personalizzato può fornire `refreshCredential` e `expiresAt`; le credenziali non rinnovabili richiedono una nuova connessione dopo la scadenza. Una semplice connessione non autenticata può eseguire un probe di liveness ma non può replicare.

L'autenticazione del mesh richiede che il daemon remoto confermi un principal `service_role` con una scadenza finita. Un ping dimostra la raggiungibilità. Leggere una versione di rilascio per l'ammissione, eseguire il polling di una outbox e inviare comandi richiedono tutti il peer autenticato. Più ID nodo registrati che puntano allo stesso indirizzo di daemon rendono tale indirizzo non disponibile per il controllo finché la registrazione non è priva di ambiguità.

I deployment degli stack utilizzano lo stesso host di daemon registrato, porta e ID nodo opzionale del mesh. Un errore del registro o del trust store interrompe il deployment prima dell'invio SSH.

Per il bootstrap SSH, confronta il fingerprint dell'host osservato con una copia attendibile verificata in modo indipendente prima di approvarlo. L'automazione utilizza il pin registrato per l'host, la porta SSH e l'utente esatti. Senza un pin, Xec richiede una voce corrispondente già presente nel file `known_hosts` dell'account del controller. Una nuova macchina necessita di una decisione di attendibilità esplicita prima di poter ricevere credenziali. [Ispeziona e approva una chiave host.](./terminal.md#verify-the-host-before-connecting)

### Configurazione di sincronizzazione — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Progettata per una replica **eventually consistent**:
- Gli slave memorizzano nel buffer le categorie di dati abilitate in SQLite WAL locale con `synchronous=FULL`. Il budget di byte configurato può rimuovere per eviction le voci non consegnate più vecchie; queste perdite vengono registrate.
- Il pull del master riprende dopo una riconnessione autenticata; le voci non riuscite rimangono nel buffer.
- I tentativi di riconnessione utilizzano un backoff esponenziale; i processi applicativi continuano in modo indipendente.
- Batch idempotenti — sicuri da ritentare.
- Risoluzione dei conflitti: il timestamp del master prevale per la configurazione; i dati dello slave sono append-only.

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

Se il master è offline, le applicazioni sullo slave continuano in modo indipendente. La replica conserva i dati fino al budget del buffer configurato. Quando il master torna disponibile, i dati in sospeso vengono svuotati nei passaggi successivi; lo stato preserva inoltre traccia di eventuali perdite.

### Lettura separata di connessione, coda arretrata e consegna {#reading-connection-backlog-and-delivery-separately}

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

Un canale RPC connesso dimostra la raggiungibilità, non la replica. È necessario uno stato aggiornato prima che il master segnali un avanzamento. Una coda vuota è svuotata; una conferma recente con una coda giovane indica che il nodo sta tenendo il passo. Dati in sospeso datati indicano un recupero in corso, mentre una coda senza conferme recenti indica un ritardo. Le durate vengono misurate sul nodo sorgente in modo che il clock skew dell'host non generi ritardi fittizi.

I nodi più recenti riportano i byte esatti del payload UTF-8. `bufferSize` copre i payload in sospeso; `retainedBufferSize` include anche le voci rilasciate in attesa di scadenza della retention. Nessuno dei due rappresenta la dimensione su filesystem di SQLite, dei relativi indici o del WAL. Un singleton mantenuto da trigger transazionali insieme a ricerche indicizzate fornisce lo stato senza scansionare l'intera coda a ogni poll. Gli schemi legacy utilizzano un fallback misurato.

L'oggetto opzionale `evidence` sopravvive alla sostituzione del daemon e alla normale retention:

| Campo | Significato |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Ambito della cronologia registrata; non viene inferita alcuna garanzia per i dati precedenti |
| `producedThrough` | Sequenza locale più alta generata in questo buffer |
| `releasedThrough` | Sequenza contigua non più in sospeso; può includere scarti o eviction |
| `committedThrough` | Ricevute contigue e durevoli dei payload a partire da `firstTrackedId`; si arresta in presenza di una voce in sospeso, non verificata o persa |
| `committedRows` | Voci confermate da un commit iniziale su database o da una successiva riconciliazione vincolata al payload |
| `discardedRows` | Voci rifiutate in modo permanente e rilasciate dopo aver registrato il rifiuto |
| `unverifiedRows` | Voci rilasciate prive di prova durevole del payload |
| `evictedRows` | Voci non consegnate rimosse dai limiti locali del buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamp persistiti per i commit confermati e le perdite note |
| `reconciliation` | Valori successivi di `verifiedRows`, `restoredRows`, `lastReconciledAt` e ambito della prova (`master` o `source`) |

Un conteggio `unverifiedRows` pari a zero copre questa epoca registrata a partire da `firstTrackedId`. Le righe più vecchie nel buffer possono avere `syncOutcome = NULL` perché il loro ricevitore è antecedente alla contabilità delle ricevute. Tale assenza non dimostra né la persistenza né la perdita; tali righe si trovano al di fuori di questa frontiera di riconciliazione e non vengono certificate implicitamente.

Questi campi di sequenza sono stringhe, per preservare la precisione intera. La frontiera precedente alla prima voce tracciata indica che nessuna ricevuta contigua è stata ancora dimostrata. I contatori si applicano all'epoca di tracciamento indicata. Le perdite rimangono visibili anche quando la coda diventa vuota; un riavvio o un passaggio di retention non deve cancellarle.

Il master persiste l'esito di ciascuna ricevuta nella stessa transazione dei relativi dati. Una risposta persa e un batch ripetuto mantengono tale esito: uno scarto precedente non diventa mai un duplicato confermato. Se la registrazione di uno scarto fallisce, la sorgente mantiene quella voce in sospeso. A partire dalla migrazione `015_persistent_metrics`, le metriche vengono scritte tramite l'adattatore PostgreSQL di Titan nella stessa transazione. Le ricevute riuscite dimostrano quindi che sia il payload sia la relativa voce nel registro sono stati confermati. Il timestamp originale di misurazione e il nodo sorgente autenticato vengono preservati.

Sui daemon slave aggiornati, l'adattatore SQLite di Titan scrive la cronologia dei grafici e l'outbox di replica in un'unica transazione. Un errore di scrittura sull'outbox annulla entrambe le operazioni; i nuovi tentativi con gli stessi ID campione non accodano duplicati. Questo sostituisce il watermark di polling che poteva saltare campioni in ritardo. La retention dei grafici non rimuove mai voci outbox non ancora consegnate.

Le `unverifiedRows` storiche non vengono promosse automaticamente da un aggiornamento. Una destinazione in-memory meno recente potrebbe aver ricevuto valori senza persistere i campioni originali. I nodi più vecchi possono ricevere subito nuove ricevute durevoli, ma necessitano di un proprio aggiornamento del backend per ottenere l'outbox locale atomica. I limiti del buffer e i contatori delle perdite note continuano ad applicarsi; vedi la [diagnostica sulla persistenza delle metriche](./observability.md#metric-persistence-and-confirmation).

### Riconciliazione delle ricevute storiche delle metriche {#reconcile-historical-metric-receipts}

Usa `omnitron --json node reconcile <node>` per ispezionare le voci delle metriche conservate e rilasciate. Aggiungi `--restore` quando intendi riparare la cronologia individuata. Le pagine sono limitate per numero di voci e byte, fissano l'epoca e la frontiera della sorgente e restituiscono un cursore keyset. La raccolta normale e la replica continuano in modo indipendente.

Un campione corrisponde solo quando coincidono il nome della metrica, l'applicazione, il nodo sorgente, le etichette, il timestamp originale e il valore. I grafici ricampionati non sono campioni sorgente esatti. Riutilizzare un'identità con contenuto diverso fa fallire la transazione. La cronologia mancante viene ripristinata usando la stessa identità stabile del campione e lo stesso adattatore PostgreSQL di Titan della normale acquisizione. Il ripristino di un punto passato non sostituisce il valore più recente del gauge.

Il journal `sync_reconciliations` del master registra una nuova prova `present` o `restored`, l'hash del payload, l'identità del campione, l'epoca della sorgente, l'esito originale nel registro, l'ID ricevuta e l'istante di verifica. Campioni ripristinati, prove e contatori riepilogativi vengono confermati insieme. L'attestazione originale `sync_ingested` viene preservata: una riparazione odierna non dimostra che il ricevitore legacy abbia confermato i dati alla consegna originale.

Sulla sorgente, la prova deve corrispondere al payload immutabile ancora conservato e all'epoca. Il relativo journal, il decremento di `unverifiedRows` e l'incremento di `committedRows` vengono confermati in un'unica transazione SQLite WAL/FULL. La conferma riserva il writer SQLite prima di leggere lo snapshot della sorgente, in modo che l'acquisizione live concorrente non possa invalidare un upgrade differito da lettura a scrittura. I valori originali di `syncOutcome` e `syncedAt` restano invariati. Pagine ripetute e risposte perse non possono conteggiare né ripristinare una voce due volte. Ripeti lo stesso cursore dopo un errore; non è necessario alcun reset della coda né ripristino del database. Altre categorie, payload eliminati dal pruning, voci rifiutate, contenuti in conflitto e un'altra epoca non possono essere certificati tramite questo percorso di recupero delle metriche.

Il journal opzionale dispone di una propria cronologia `sync_reconciliation_migrations` protetta da checksum, utilizzando il runner pubblico delle migrazioni di Omnitron tramite Titan/Kysera. Aggiunge due tabelle e lascia invariato il registro principale. Un worker verificato compilato con lo stesso codice può riconciliare un nodo più vecchio insieme al daemon in esecuzione, senza modificare l'ownership dell'applicazione né le unit di servizio. Fissa la versione e verifica il worker, utilizza le dipendenze native esistenti del nodo e testa prima la riapertura del database con il runtime precedente. La CLI normale utilizza RPC e non installa mai un worker implicitamente.

Il ripristino rispetta `monitoring.metrics.historyMaxAge`; i dati già confermati e mancanti dopo la retention non vengono resuscitati silenziosamente. Una prova registra un commit passato, non la conservazione indefinita del payload né la disponibilità di repliche o backup. I journal delle prove conservano hash e identità indipendentemente dalla retention dei grafici e della coda, senza i payload completi. Finché permane qualsiasi lacuna storica irrisolta o perdita registrata, la frontiera contigua è conservativa e può rimanere al limite precedente. Avanza oltre tale incertezza solo quando tutte le lacune sono risolte e non rimane alcuna perdita nota. CLI e Console distinguono i conteggi verificati/ripristinati dalla cronologia irrisolta; un journal delle prove illeggibile rimane un errore diagnostico esplicito.

### Cronologia prima delle ricevute di consegna {#history-before-delivery-receipts}

I dati precedenti a `firstTrackedId` non dispongono di una prova originale di consegna durevole. Il normale comando `node reconcile` rimane deliberatamente all'interno della frontiera tracciata. Un audit separato della cronologia conservata può stabilire cosa esiste attualmente senza riscrivere le attestazioni originali né spostare indietro tale frontiera.

Segui questo ordine durante il recupero della cronologia legacy:

1. Conserva snapshot SQLite coerenti sui rispettivi nodi di origine prima che la conservazione della coda elimini ulteriori prove. Inventaria gli snapshot più vecchi e i backup PostgreSQL; escludi i database di validazione e i record sintetici di smoke test.
2. Verifica le identità delle sorgenti sovrapposte rispetto al loro contenuto completo. Unisci gli snapshot ripetuti tramite la sequenza originale del buffer o l'UUID del log. Registra gli hash dei file sorgente, i limiti temporali esatti, i conteggi delle righe e gli eventuali intervalli di sequenza mancanti.
3. Ispeziona le pagine delimitate rispetto alla destinazione. Una metrica deve corrispondere al suo nome originale, valore, timestamp ed etichette normalizzate. Un gauge ricampionato non è una misurazione originale. I vecchi log SQLite conservavano i millisecondi anziché la sequenza trasmessa in microsecondi: confronta alla precisione conservata, includendo tutti i campi strutturati e il numero di record uguali.
4. Ripristina solo i record idonei mancanti. `reconcileHistoryPage` utilizza l'adattatore di transazione PostgreSQL di Titan; payload, prove di pagina e contatori di avanzamento vengono confermati insieme alle impostazioni durevoli di PostgreSQL. Mantieni espliciti il trasporto autenticato, il runtime nativo e i budget di memoria/pagina nel worker di manutenzione revisionato. Il daemon non ne installa né esegue mai uno implicitamente.
5. Ripeti un confronto dei contenuti in sola lettura dopo il ripristino. Conserva gli snapshot e il report di audit, inclusi eventuali intervalli non risolti o limitazioni di precisione.

I file grezzi possono fornire eventi aggiuntivi assenti dagli snapshot del database. Conserva i file originali sul relativo host, incluso un intervallo di byte fisso per i file attivi. Importa solo i record con un timestamp assoluto affidabile e un'identità dell'evento non ambigua. Verifica sia l'intero contenuto strutturato sia l'orario e il messaggio dell'evento esistente prima dell'inserimento: una mancata corrispondenza dei metadati è un caso esplicito non risolto, non un'autorizzazione ad aggiungere un duplicato o a sovrascrivere la vecchia riga. Mantieni archiviate le righe prive di data e i record multilinea incompleti; un conteggio delle righe fisiche non equivale a un conteggio degli eventi persi.

Una collisione di orario/messaggio può essere risolta solo con ulteriori prove di identità. Ad esempio, due record di ciclo di vita adiacenti possono indicare valori `workerId` diversi nello stesso millisecondo. Confronta le righe originali, i relativi hash e tutti i campi memorizzati prima di trattarli come due eventi distinti. Un valore di metadati diverso da solo non stabilisce se l'evento sia mancante o se lo stesso evento sia stato trasformato.

Registra un recupero revisionato come un nuovo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (da `historyGapDigest`), `evidenceDigest` e una `explanation` concisa. Il riferimento deve corrispondere a una sorgente già verificata sullo stesso nodo e nella stessa categoria, con un conteggio positivo noto dei gap uguale al conteggio atteso della nuova sorgente. Il manifest originale e le prove di pagina rimangono invariati. Conteggi sconosciuti, fingerprint modificati, recuperi concorrenti e record scaduti non possono chiudere un gap. Solo la transazione finale con ogni riga attesa e la catena di hash corretta espone la prova di recupero separata. Si tratta di operazioni di manutenzione revisionate, non di una nuova RPC che accetta flag di risoluzione arbitrari.

`sync_history_sources` memorizza manifest immutabili e stato di avanzamento; `sync_history_pages` memorizza hash di pagina ordinati e risultati dei commit. La loro cronologia separata delle migrazioni con checksum utilizza il runner di Omnitron/Titan/Kysera. Le pagine formano una catena di hash il cui digest finale e il conteggio totale delle righe devono corrispondere al manifest della sorgente. Una risposta persa può ripetere la stessa pagina; dati modificati, una catena interrotta o un'identità in conflitto fanno fallire la transazione. Un'importazione parziale rimane esplicitamente parziale. L'ingestione normale, i gauge live, i contatori delle sorgenti e la proprietà delle applicazioni non ne risentono.

Ispeziona la copertura con `omnitron node check <node>` oppure espandi **History before receipts · coverage and gaps** nella diagnostica del nodo della Console. Entrambi leggono lo stesso DTO `history`: limiti temporali della sorgente, righe verificate/attese, conteggi presenti/ripristinati, orario di verifica, precisione del timestamp conservato e gap espliciti. Un gap recuperato mostra la propria spiegazione, l'orario di verifica e l'ID sorgente separato sotto `resolved`; i gap non risolti restano visibili. Un intervallo di sorgente verificato non certifica la cronologia precedente. Un numero sconosciuto di righe mancanti rimane sconosciuto; una coda vuota non può trasformarlo in zero.

Rispetta la policy di conservazione configurata durante la riparazione. Il recupero delle metriche rifiuta i punti oltre il relativo orizzonte storico. I log mancanti al di fuori dell'orizzonte selezionato per i log vengono conteggiati come `expiredRows` e rimangono negli archivi sorgente conservati; non vengono reinseriti solo per essere nuovamente eliminati. Le prove di commit descrivono un audit in un determinato momento, non la conservazione permanente di ogni payload. I backup del database possono dimostrare in modo indipendente gli UUID dei log esistenti e il loro contenuto completo senza creare una seconda copia nella tabella attiva.

### Bundle nativi riproducibili per i nodi {#reproducible-native-node-bundles}

Prepara gli aggiornamenti del daemon nativo accanto alla versione in esecuzione. Un bundle che include `package-lock.json` viene installato con `npm ci --omit=dev`; l'installer rifiuta qualsiasi modifica a tale lock prima di pubblicare la directory candidata. I bundle più vecchi privi di lock mantengono il proprio percorso di installazione, ma le versioni delle loro dipendenze transitive non sono bloccate. Includi e valida un lock quando prepari un rollout ripetibile sulla flotta.

Installazione e attivazione sono separate. L'installazione verifica l'hash dell'archivio, installa in una nuova directory adiacente, esegue la propria CLI e registra l'albero delle dipendenze risultante. Il riutilizzo di tale versione ne verifica la ricevuta di installazione completa. Non ripara in loco un rilascio in esecuzione. Le dipendenze native devono essere compilate e testate rispetto al sistema operativo, all'architettura e al runtime Node di destinazione; un runtime congelato su macOS non è un bundle Linux.

Un daemon che detiene ancora la proprietà dei processi applicativi richiede un riavvio controllato per un aggiornamento completo del nodo. Acquisisci prima l'inventario esatto delle applicazioni avviate e arrestate, la policy di avvio del progetto, la versione corrente del framework, la service unit, lo stato privato e la coda di replica. Ogni applicazione deve dichiarare se le sue dipendenze sono indipendenti o fornire un contratto reversibile di binding del framework. Verifica sia il binding candidato sia il ripristino del binding precedente su copie isolate prima della manutenzione. Preserva rilasci, credenziali e dati delle applicazioni durante il rollback; non ripristinare mai un vecchio database di replica sopra voci raccolte dopo il backup.

Prima dell'attivazione, Omnitron legge su disco le dichiarazioni di bootstrap delle applicazioni precedentemente online tramite il lettore isolato del candidato, l'eseguibile Node attivo, gli argomenti di preload, la directory di lavoro e l'ambiente privato. Una lettura non riuscita rifiuta la transizione prima che qualsiasi processo venga arrestato o che una dipendenza venga ricollegata; CLI e Console ricevono lo stesso errore di aggiornamento. L'ambiente rimane sul nodo e non viene scritto nell'inventario né nelle ricevute di ripristino. Percorsi di bootstrap identici vengono verificati una sola volta, le applicazioni offline non vengono importate e le applicazioni classiche rimangono coperte dai rispettivi contratti di binding e integrità. La lettura ha una scadenza totale di due minuti. Ciò convalida il loader rispetto ai binding correnti delle applicazioni; non sostituisce il test dei binding candidati su copie isolate.

La lettura di una dichiarazione non importa ogni modulo del worker. Prima di commutare il runtime di un'applicazione isolata o fissata a una versione, verifica il suo grafo fisico completo delle dipendenze npm, nonché gli hash dei pacchetti e gli addon nativi. Una dipendenza dichiarata come `process`, `buffer` o `events` è un pacchetto npm anche se Node dispone di un modulo builtin con lo stesso nome; un manifest che sostituisce il builtin può superare un controllo dell'hash ma fallire su un import come `process/`. Conserva il verificatore e lo snapshot delle dipendenze di ciascuna registrazione insieme ai relativi artefatti e rifiuta gli snapshot incompleti prima di arrestare le applicazioni.

Aggiorna un nodo alla volta. Verifica l'integrità, l'autenticazione RPC e l'avanzamento della replica di ogni applicazione precedentemente in esecuzione prima di passare al nodo successivo. Un daemon in esecuzione da solo non soddisfa questo controllo. Il [flusso di handoff del backend](./backend-handoff.md) diventa disponibile solo dopo una transizione del proprietario residente preparata separatamente; un normale aggiornamento del bundle non modifica silenziosamente la proprietà del processo né l'account di sistema.

### Aggiornamenti graduali e sostituzione del database {#rolling-upgrades-and-database-replacement}

Aggiorna il master e i nodi in modo indipendente. I nuovi master allegano una ricevuta con versione dotata di `committedIds` e `discardedIds`; i vecchi nodi ignorano il campo aggiuntivo. I nuovi nodi continuano ad accettare i vecchi acknowledgement, registrandoli come non verificati. Un worker che effettua solo push verso un ricevitore personalizzato deve supportare il pull autenticato prima di aggiornare il proprio controller. Verifica uno stato aggiornato della mesh e una nuova ricevuta prima di far avanzare il rollout.

Gli ID pendenti esistenti restano invariati durante la migrazione SQLite. Le nuove voci aggiunte utilizzano un'epoca del buffer casuale persistente e una sequenza sul wire. Un nuovo database locale non può quindi entrare in collisione con gli ID del database precedente nel registro del master. Una ricevuta proveniente da un'altra epoca viene rifiutata. Il ripristino di uno snapshot del database non equivale alla creazione di un nuovo database: ripristina l'intero stato insieme e coordina il replay con il master. Non copiare tabelle né reimpostare manualmente le sequenze.

Le prove SQLite utilizzano il runner pubblico delle migrazioni di Omnitron, supportato da Titan e Kysera. Le modifiche allo schema e la cronologia delle migrazioni vengono confermate insieme. La migrazione è additiva e non prevede alcun rollback automatico distruttivo. I master più vecchi possono confermare i batch dei nuovi nodi, ma le loro ricevute restano non verificate. Dopo che un nodo inizia a emettere ID qualificati dall'epoca, il downgrade del relativo binario richiede un piano di compatibilità esplicito: un producer più vecchio tornerebbe a ID numerici e potrebbe inviare nuovamente una voce pendente sotto una diversa chiave del registro. I controlli di compatibilità del backend coprono sia il registro delle migrazioni del master sia quello del nodo locale. La migrazione del master `014_replication_receipts` contrassegna gli esiti storici come non verificati perché gli scarti precedenti non possono essere dedotti in modo affidabile. Il registro di deduplicazione ha una finestra di conservazione; non è un archivio illimitato exactly-once.

## Distribuire un aggiornamento di sistema Linux {#linux-system-delivery}

Un host Linux registrato può ricevere un operatore qualificato e un piano host
mentre i suoi servizi correnti continuano a funzionare. Tratta la consegna e l'attivazione
come approvazioni separate. Usa un account amministratore e conserva gli ID inbox,
i digest dei manifest e le review originali per ciascun host.

| Fase | Comando | Evidenze da conservare |
| --- | --- | --- |
| Identificare l'host | `omnitron fleet rollout delivery-recipient <node>` | Registrazione amministrativa fissata. Legge il record sul controller senza contattare il nodo. |
| Ammettere l'archivio del receiver | `omnitron fleet rollout import-receiver-catalog <directory>` | Review del catalogo locale dell'archivio originale e prova di qualificazione indipendente. |
| Associare il receiver | `omnitron fleet rollout import-receiver <binding>` | ID inbox locale e manifest per il destinatario selezionato. |
| Installare il receiver | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` restituisce un digest. `install` e `inspect` richiedono quel digest e il manifest originale. I budget di volume pre-trasferimento e post-estrazione riservano `runtimeReserveBytes` (1/64 della capacità, 1–8 GiB) più archivio, verificatore, sorgente, copia e arrotondamento su `/root` e `/root/.omnitron-maintenance/runtime/releases`. I rifiuti confermati della riserva pre-copia registrano `runtime-copy-refused` (`copy-refused.json`, audit `refused-before-copy`); uno slot vuoto con esito sconosciuto registra `passive-receiver-vacancy` (`replayAuthorized: false`). Usa `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` con un inspector installato indipendente per completare un receiver passivo irrisolto senza ripetere l'installazione originale. L'installazione lascia invariata la selezione del runtime. |
| Importare un operatore o un piano | `omnitron fleet rollout delivery-import <binding>` | Un'inbox locale e un manifest separati per ciascuna consegna. |
| Consegnare gli input | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserva il digest del destinatario ottenuto da `review`. Usalo per `operator` o `plan` e per i successivi `inbox-status` o `inspect`. Lo staging del catalogo kernel (`stageCatalogRuntime`) riutilizza il file `runtime.tgz` conservato da un receiver passivo verificato tramite stdin senza ricaricare byte identici. |
| Verificare il passaggio | `omnitron fleet rollout system-transition prepare <inboxId>` | Usa l'inbox del **piano**, il relativo manifest, la review del destinatario e la revisione di selezione nativa. Controlla gli stack restituiti e i conteggi delle applicazioni e dei container prima di approvare. |
| Osservare o sigillare un passaggio diretto | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview` convalida le anteprime runtime conservate e l'avvio di rollback salvato (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` espone un singolo file diagnostico delimitato `refusal-<hostReview>-<uuid>.json` in caso di errore senza ripetere prepare; `observe-external --review <sha256>` riconcilia un'installazione diretta completata in modo indipendente su un piano schema-5 non ancora tentato usando il digest della ricevuta `runtime update status --journal` accettata dall'host; `system-seal` (o `xec update seal-deploy`) sigilla una preparazione diretta non confermata tramite un operatore verificato indipendente senza avviare una sostituzione. |
| Coppia user-manager Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Registrazione in sola lettura (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), posizionamento di un archivio operatore user-manager qualificato (`xec host-operator --user-pair`), osservazione e consegna di un piano `userDeploymentPolicy` schema-1 ed esecuzione o osservazione del comando residente user-pair approvato (`xec update deploy <policy>` con `kind: 'user'`). |

Questi sono i nomi dei comandi. Usa `--help` sulla CLI fissata per gli input richiesti.
Solo il comando `apply` della transizione può richiedere il passaggio sottoposto a review. Sia `apply`
che `recover` richiedono il digest della preparazione originale in `--review`, oltre
al digest del destinatario in `--recipient-review`.

Per la sostituzione diretta a freddo non presidiata A→C di tutti e tre i ruoli su Linux systemd
(incluso systemd 249, utilizzando argomenti letterali per `systemd-run`), usa
`xec update deploy <policy>` o `xec update host-auto <policy>` quando il candidato C
annuncia `directPairRestartProtocol: 1` (qualificato su Node `22.23.4` o `24.10.0`
con due ricevute di build nativa consecutive `[A, C]`, simulando il rollback automatico
dopo 3 controlli non integri nell'arco di almeno 30s). `xec update deploy` rende persistenti
gli `acceptedUnits` (impronte SHA-256 delle unità owner/guardian) in `operation.json`
per la registrazione della policy successiva, supporta `releaseTrees` nella policy per verificare
le rilocazioni approvate dell'albero applicativo prima dello staging, all'accettazione e al
rollback, ed elimina solo i file duplicati verificati `runtime.tgz` nell'inbox dopo
l'accettazione durevole (mentre le installazioni ordinarie dei receiver successori con
`receiverRetentionProtocol: 1` ritirano solo i duplicati
`source/` e `runtime.tgz` del caricamento precedente sotto lease quando rimane sufficiente budget RPC,
mai durante `inspect`). Prima di trasferire artefatti di grandi dimensioni, ispeziona l'uso allocato
del disco dell'host con `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(genera una Pipeline in sola lettura che verifica il pin SSH prima di eseguire GNU `du`
delimitato con priorità idle). Per gli host user-manager Linux (`kind: 'user'`), ispeziona
in sola lettura l'host registrato con `omnitron --json fleet rollout user-enrollment <file>`,
registra l'archivio dell'operatore verificato in
`$OMNITRON_HOME/user-pair-operators/<review>` con
`xec host-operator <commit> ... --user-pair` ed esegui
`xec update deploy <policy>` per lo staging del backend a singola review,
il blocco/verifica/rilascio del gateway fissato a release/destinatario
(`omnitron stack maintenance --user-hold <hex>`), il passaggio di consegne residente user-pair
(`verifyManagedBoot`) e il ritiro post-accettazione di al più una copia `.install-<token>`
non pubblicata di un installer dismesso precedentemente ritirato. Usa
`xec update fetch <commit> ... --baseline-catalog <file>` per separare i download degli archivi
dai lock in lettura rispetto a un `NATIVE.json` sottoposto a review,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
per sigillare una preparazione diretta non confermata senza ripeterla,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
per ritirare una voce obsoleta `pending: 'prepare'` nel journal locale dopo un'installazione
diretta accettata o una rilocazione storica verificata (mai un apply
incerto), e `xec host-client` per generare un launcher `0700` che rilascia i privilegi di root tramite
`runuser` per la CLI selezionata dall'account di servizio.

**Se una risposta va persa**, mantieni la stessa inbox. Per un'installazione del receiver, usa
`receiver inspect`. Per una consegna passiva, confronta `delivery inbox-status`
con `delivery inspect`. Per una transizione, controlla `system-transition status` /
`observe` e le ricevute originali dell'istanza e
dell'operatore prima di valutare il ripristino. L'invio di un'altra richiesta apply
può interrompere un passaggio già in corso.

### Dove interviene l'host {#linux-host-operations}

Sul destinatario, `omnitron service system-delivery` verifica l'endpoint registrato,
l'account e l'istanza fisica prima di ricevere i file;
`omnitron service receiver-completion` e `omnitron service receiver-retention`
gestiscono il completamento del receiver passivo e la pulizia dei caricamenti precedenti;
`omnitron service system-preview` legge sia le anteprime runtime conservate sia i controlli salvati
dell'avvio di rollback sotto l'account di servizio; e
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) supervisiona una transizione della coppia systemd sottoposta a review (con il comando nascosto
`omnitron service system-seal` che sigilla le preparazioni dirette non confermate). Per gli
host user-manager Linux, `omnitron service user-enrollment` (sola lettura),
`omnitron service user-operator`, `user-pair-prepare`, `user-pair-import`,
`user-pair` (`execute`, `observe`) e il worker nascosto
`omnitron service user-pair-maintenance` gestiscono la registrazione in sola lettura,
il posizionamento dell'operatore sotto lease, l'associazione del piano, i blocchi del gateway e l'esecuzione monouso.
La riconciliazione lato host può ispezionare un'operazione interrotta.
L'avvio in avanti dopo una sostituzione esterna richiede un digest `review-forward`
separato. `omnitron service system-transition-worker` è un worker nascosto
avviato dal meccanismo di transizione. Non invocarlo manualmente.

Consulta la [guida all'aggiornamento host 0.4.48](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md),
la [guida al completamento del receiver](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md),
la [guida al deployment](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md) e la
[guida alla capacità del cluster](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md)
per gli input di qualificazione, le condizioni di ammissione, le policy di capacità delle repliche e le procedure di ripristino.

### Capacità del cluster e ammissione progressiva {#cluster-capacity-and-rolling-admission}

Dichiara il campo opzionale `capacity` (`StackCapacity`) su uno stack in `omnitron.config.ts` per
calcolare le repliche necessarie (`serving + reserveNodes` in base a picco di connessioni, picco di
richieste al secondo e margine operativo) e il costo minimo opzionale dell'host. I deployment progressivi
del cluster si mettono automaticamente in pausa se rimangono meno di `required - 1` altri host pronti
(con osservazioni risalenti a `<= 30s`), danno priorità al proprietario della migrazione seguito da
slot confermati come vuoti o arrestati e fissano l'allocazione del database Redis a livello di stack prima
della selezione per singolo nodo. Ispeziona e prepara le aggiunte con
`omnitron topology capacity <project> <stack> [--draft]`.

## Pattern multi-regione {#multi-region-patterns}

Usa un ID cluster e un database di autorità distinti per ogni regione indipendente. Un
singolo control plane cross-regione richiede che ogni partecipante raggiunga lo stesso
primario scrivibile entro il proprio budget di lease. I nodi amministrati in modo indipendente possono
utilizzare l'inventario della fleet e la replica senza registrarsi in un cluster.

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
| ---- | ------- |
| Verificare lo stato del cluster | `omnitron cluster status` |
| Rilasciare la leadership corrente (amministratore) | `omnitron cluster step-down` |
| Registrare un nodo | `omnitron node add --name N --host H ...` |
| Verificare tutti i nodi | `omnitron node check` |
| Elencare membri e blocchi della fleet | `omnitron fleet list` |
| Impostare un blocco di posizionamento (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Ripristinare un membro svuotato (drained) | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Rilasciare un membro offline in drain (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Connettività per singolo nodo | `omnitron node check <id>` |
| Test di consegna degli avvisi | `omnitron node alert-drill <node> [--reconnect]` |
| Riconciliare le metriche del worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stato della fleet | `omnitron fleet status` |
| Salute della fleet | `omnitron fleet health` |
| Metriche della fleet | `omnitron fleet metrics` |

## Anti-pattern {#anti-patterns}

- **Considerare un leader osservato come autorizzazione per un effetto successivo.** Richiedi
  un'epoca corrente nella transazione del database o presso il destinatario remoto.
- **Database indipendenti per i controller in uno stesso namespace di coordinamento.** Tutti
  i contendenti devono utilizzare un'unica autorità scrivibile il cui ripristino preservi le epoche.
- **Mescolare il voto peer legacy con i lease PostgreSQL.** Fai transitare tutti i partecipanti
  abilitati attraverso un piano verificato prima di ammettere lavoro coordinato.
- **Eliminare le righe dei lease scaduti.** Ciò azzera le epoche di fencing; rilascia la titolarità
  senza eliminarne la cronologia.
- **Attese illimitate su pool o lock.** Configura scadenze finite per l'acquisizione dal pool;
  le operazioni sui lease limitano già gli statement SQL e le attese sui lock.
- **Trattare `OmnitronSync` come un RPC a bassa latenza.** È una replica
  batch con una cadenza nominale di pull dal master di 15 s. Per il coordinamento
  in tempo reale tra daemon, utilizza RPC diretti verso il servizio
  pertinente.
- **Modificare `data/daemon-state.db` di uno slave aspettandosi che si propaghi.**
  Gli slave sono a valle della configurazione del master. Le modifiche vengono
  sovrascritte alla sincronizzazione successiva.

## Vedi anche {#see-also}

- [Architettura](./architecture.md#cluster-subsystem) — dove si
  inserisce il cluster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Riferimento dei servizi](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campi di configurazione del cluster
