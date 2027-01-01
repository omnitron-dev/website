---
sidebar_position: 9
id: "it/omnitron/cluster"
slug: "/it/docs/omnitron/cluster"
title: "Cluster e flotta"
description: "Omnitron multi-nodo — elezione del leader, replica dello stato, operazioni sulla flotta."
locale: "it"
canonicalId: "omnitron/cluster"
canonicalSha256: "f98991fae5b2aa71"
---

# Cluster + flotta {#cluster-fleet}

Quando si esegue Omnitron su più di un nodo, due sottosistemi li
coordinano: **cluster** (elezione del leader, coerenza del
control plane) e **flotta** (inventario dei nodi, query cross-node).

Questa pagina tratta entrambi. Gli operatori con un singolo nodo possono saltarla: nulla di
tutto ciò viene eseguito senza `cluster.enabled: true` o nodi registrati
nella flotta.

Verificato rispetto a `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Per un'introduzione visiva alla topologia di owner, guardian e nodi e alla terminologia
di Console, iniziare con [la guida all'architettura](./architecture.md).

## Due ruoli, due livelli {#two-roles-two-layers}

| Livello | Concetto | ID servizio |
| ------- | -------- | ----------- |
| Cluster | Leader / follower tra un piccolo insieme di demoni | `OmnitronCluster` |
| Flotta | Inventario dei nodi, operazioni cross-node sulla flotta | `OmnitronFleet`, `OmnitronNodes` |
| Sincronizzazione dello stato | Replica batch da demone a demone | `OmnitronSync` |

Un demone con `role: master` costituisce il control plane. Un demone con
`role: slave` viene eseguito autonomamente e si sincronizza con il master tramite
`OmnitronSync`. Il coordinamento opzionale del cluster osserva l'attuale titolare del lease sul database tramite
`OmnitronCluster`; non trasferisce automaticamente la proprietà dell'applicazione.

## Quando usare cosa {#when-to-use-what}

| Configurazione | Utilizzo |
| -------------- | -------- |
| Singola macchina, nessuna HA necessaria | Nessuno — impostazione predefinita `role: master`, nessun cluster |
| Più macchine, nessun concetto di leader (ogni demone è indipendente) | Flotta — registra i nodi ed esegue query su di essi |
| Più controller che richiedono un'osservazione condivisa dell'autorità | Coordinamento opzionale tramite lease PostgreSQL; gli effetti esterni richiedono comunque il fencing lato destinatario |
| Multi-regione con nodi edge autonomi che si sincronizzano con un master centrale | Flotta + pattern di ruoli master-slave (nessun cluster necessario) |

## Coordinamento basato sull'autorità di PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` ora utilizza il provider opzionale
`@omnitron-dev/titan-database/coordination`. Una riga in
`titan_database_leases` registra l'identità del controller, una nuova incarnazione per
ogni ciclo di vita del processo, un'epoca decimale durevole e la scadenza misurata da PostgreSQL.
La migrazione `016_cluster_lease` crea questa tabella tramite la facade delle migrazioni di Omnitron.
Il provider non crea tabelle durante l'avvio.

Ciò sostituisce la precedente implementazione di elezione tra peer. `requestVote` e
`leaderHeartbeat` non sono più metodi RPC. Un chiamante remoto non può annunciarsi
come leader, modificare un termine né sopprimere le elezioni. Tutti i restanti metodi RPC del cluster
richiedono un'autorità autenticata.

L'acquisizione e il rinnovo effettuano il commit in modo sincrono. I contendenti si serializzano attraverso la
stessa riga del database; il rilascio di un lease preserva l'epoca anziché eliminarla.
Un nuovo owner riceve un'epoca superiore. Una concessione scaduta non può essere rinnovata e un vecchio
owner non può rilasciare il lease del proprio successore. Le stringhe decimali preservano le epoche oltre
l'intervallo intero sicuro di JavaScript.

PostgreSQL fornisce [inserimento con gestione dei conflitti](https://www.postgresql.org/docs/current/sql-insert.html),
[blocco a livello di riga](https://www.postgresql.org/docs/current/explicit-locking.html) e
[l'orologio del database](https://www.postgresql.org/docs/current/functions-datetime.html).
Tutti i contendenti devono usare lo stesso database scrivibile. La sua politica di ripristino/failover
deve preservare le epoche sottoposte a commit. Si tratta di un coordinamento basato su database, non di un
quorum Raft indipendente né di un log di comandi Omnitron replicato.

### Autorità e fencing degli effetti {#authority-and-effect-fencing}

Un worker ammette l'arresto di uno stack gestito solo dopo aver verificato la firma Ed25519
del controller e letto il lease corrente sul nodo primario scrivibile di PostgreSQL. Il
piano firmato vincola il cluster e il nodo registrati, il progetto e lo stack di origine, la revisione
dell'owner, le generazioni delle applicazioni, gli ID immutabili dei container e la scadenza. Il worker
memorizza l'epoca più alta accettata nel proprio stato durevole. Verifica nuovamente l'autorità
tra lo spegnimento dell'applicazione, la dismissione dell'infrastruttura e la rimozione dei container.
Un lease perso può lasciare un arresto parziale. Esaminare l'esito per singolo nodo e ottenere un nuovo
piano dal leader corrente prima di continuare. Il lavoro ammesso prima di un trasferimento può
terminare. Un nodo irraggiungibile rimane non confermato.

Utilizzare `PostgresLeaseStore.withLease` per gli effetti all'interno della stessa transazione PostgreSQL.
Il protocollo del destinatario supporta `stack.stop` e `stack.resume-installed`.
Il ripristino vincola l'ultimo arresto del nodo, le generazioni delle applicazioni, la release conservata, la configurazione
di avvio e il posizionamento a una nuova operazione firmata. Ciascun nodo verifica il lease
attivo prima di aprire il proprio owner e prima di inviare ciascun avvio. Un avvio già
ammesso può terminare attraverso un trasferimento di leadership. Gli avvii successivi richiedono l'autorità
corrente. Un piano di ripristino ha una finestra di ammissione di cinque minuti. Nuovi deployment e provisioning dell'infrastruttura richiedono adattatori destinatari
separati. Vedere [Riprendere le applicazioni installate](./projects.md#resume-installed-applications). Il failover con stato richiede inoltre
un fence applicato dal servizio dati. Vedere i [gate di rilascio](./release-readiness.md).

Il controller limita la freschezza locale a partire da **prima** della propria richiesta al database, utilizzando
tempo monotonico e una guardia di scadenza basata sull'orologio di sistema per la sospensione dell'host. Una risposta ritardata
non può avviare una nuova durata completa. Un errore del database, un rinnovo perso o una conferma
scaduta rendono il controller un follower. Le richieste pendenti non possono riattivarlo
dopo lo spegnimento o un passo indietro richiesto dall'operatore.

### Registrare un controller o un worker {#enroll-a-controller-or-worker}

Applicare la migrazione Omnitron `016_cluster_lease` al database di autorità condiviso.
Configurare l'ambiente del servizio demone con `OMNITRON_CLUSTER_DATABASE_URL`.
Assegnare ai controller `SELECT`, `INSERT` e `UPDATE` su `titan_database_leases`.
I worker richiedono solo `SELECT`. Le connessioni remote richiedono `sslmode=verify-full`.
Utilizzare una politica di failover del database che preservi le scritture di lease confermate.

Impostare i seguenti campi nel file privato `$OMNITRON_HOME/config.json` dell'istanza.
Utilizzare lo stesso ID cluster tra i partecipanti e un ID destinatario univoco e stabile per
ciascuna installazione. Fissare il `nodeId` corrispondente di ogni target nella propria topologia di stack. L'indirizzo di un nodo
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
heartbeat. I controller necessitano anche di un'identità di flotta locale per l'elezione. La registrazione
durevole di un worker rifiuta una configurazione mancante o un'identità diversa al riavvio.
Le normali flotte con singolo controller possono utilizzare la modalità disabilitata predefinita.

## Servizio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metodo | Auth | Effetto |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin o servizio di control plane | Coordinamento, motivo dell'autorità, epoca, leader osservato e freschezza del lease |
| `stepDown()` | administrator | Retrocede localmente, rilascia questa epoca e attende un intervallo di lease prima di competere nuovamente |
| `isLeader()` | viewer/operator/admin o servizio di control plane | Indica se questo controller dispone attualmente di una concessione fresca confermata |

```bash
omnitron cluster status
omnitron cluster step-down
```

Lo stato include `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
le operazioni lato destinatario supportate da questo backend in `fencedOperations`.
Utilizzare `omnitron --json cluster status` nell'automazione. `participant` distingue un
controller, un worker registrato e un demone standalone. I worker riportano la propria identità
registrata. Un peer legacy senza il servizio di diagnostica produce una partecipazione sconosciuta
e uno stato di uscita CLI diverso da zero. Il preflight di ripristino verifica separatamente le capacità del process owner
e le evidenze conservate.
`term` è una stringa decimale di epoca, oppure `null` quando non è stata osservata alcuna autorità.
Un'osservazione scaduta non ha `leaderId`. Il precedente campo `votedFor` è stato rimosso.
La CLI riporta la stessa autorità e gli stessi motivi restituiti alla diagnostica dei nodi di Console.

Se il rilascio di un lease non può essere confermato, lo step-down segnala un errore; il controller
locale rimane retrocesso e il lease sul database scade normalmente. Non afferma mai
che un altro controller sia già subentrato. Lo spegnimento del processo invalida inoltre
i risultati pendenti di acquisizione/rinnovo prima di rilasciare l'autorità.

### Confine di aggiornamento {#upgrade-boundary}

Preparare l'espansione additiva dello schema e conservare un artefatto di rollback verificato
prima di sostituire un backend. I processi master/slave esistenti non necessitano dell'abilitazione del
coordinamento del cluster. Non mescolare controller di elezione peer legacy e controller basati su lease
in un control plane abilitato: disabilitare l'elezione legacy su tutti i relativi
partecipanti prima di ammettere la nuova modalità di coordinamento. Questa sola modifica
non trasferisce i carichi di lavoro in esecuzione né dimostra la sicurezza di un failover con stato.

## Sincronizzazione configurazione — `ConfigSyncService` {#config-sync--configsyncservice}

Il demone crea un tracker degli hash di configurazione quando l'avvio del cluster ha successo su un controller.
Il tracker espone helper di confronto e sincronizzazione. La distribuzione automatica
dei file di ecosistema tra controller non è collegata all'avvio del demone. Eseguire il provisioning delle
dichiarazioni revisionate su ciascun controller in modo indipendente.

## Servizio RPC `OmnitronFleet` — inventario dei nodi {#omnitronfleet-rpc-service--node-inventory}

Distinto dai cluster. Una flotta è qualsiasi insieme di nodi registrati;
non richiedono l'elezione del leader.

| Metodo | Auth | Effetto |
| ------ | ---- | ------- |
| `listNodes()` | viewer | Tutti i nodi registrati nella flotta |
| `getNode({nodeId})` | viewer | Un nodo per ID |
| `getSummary()` | viewer | Stato aggregato e conteggi |
| `registerNode(registration)` | operator | Aggiunge un nodo alla flotta |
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

`FleetSummary` riporta anche `drainingNodes` insieme ai conteggi online/offline. Il drenaggio impone un blocco di ammissione su quell'esatto endpoint (`host` senza distinzione tra maiuscole e minuscole + `port`) in modo che i nuovi posizionamenti lo saltino mentre i carichi di lavoro in esecuzione rimangono online finché non vengono esplicitamente migrati o arrestati.

### Vitalità della flotta {#fleet-liveness}

Lo scheduler del master aggiorna la propria riga registrata all'intervallo di controllo dello stato configurato. Lo stato e la connettività remoti provengono dai controlli sui nodi registrati e dalle osservazioni autenticate della mesh. Un chiamante non può aggiornare la vitalità di un nodo arbitrario fornendone l'ID.

La soglia di rilevamento offline della flotta è determinata da
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` predefinito).

## `OmnitronNodes` — gestione estesa dei nodi {#omnitronnodes--extended-node-management}

Il servizio fleet mantiene il registro attivo; `OmnitronNodes` mantiene
l'**inventario registrato** (nodi dichiarati, credenziali SSH,
cronologia dello stato). Si sovrappongono ma servono a scopi diversi.

Principali categorie di metodi:

- **Inventario**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Connettività**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Cronologia**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configurazione controlli**: `getCheckConfig`, `setCheckConfig`
  (timeout ping/SSH/omnitron).

### Barre di uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` restituisce
lo stato storico suddiviso in segmenti temporali. La webapp utilizza
questo metodo per le barre di disponibilità verde/giallo/rosso.

| Parametro | Valore predefinito (metodo RPC) |
| --------- | ------------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min per bucket) |

Ogni bucket riporta l'uptime ping / omnitron come una percentuale `0.0–1.0`.
(Il worker health-monitor del demone mantiene una finestra di conservazione
più lunga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ma tali parametri regolano l'archiviazione dei controlli, non la finestra
predefinita di questo metodo.)

## Sincronizzazione dello stato — servizio `OmnitronSync` {#state-sync--omnitronsync-service}

Il meccanismo di replica master-slave. Gli slave raccolgono localmente
metriche, log, trace ed eventi di alert. Il master effettua il pull dei batch sulla
connessione Netron autenticata ogni 15 secondi, li acquisisce e poi conferma
gli ID accettati, duplicati o esplicitamente scartati. Le voci non riuscite restano in sospeso.

| Metodo | Effetto |
| ------ | ------ |
| `drainBuffer({limit?})` | Lato slave: estrae i dati in sospeso senza attendere la sincronizzazione periodica |
| `ackDrained({ids, receipt?})` | Rilascia atomicamente gli ID e registra il relativo esito: confermato, scartato o non verificato |
| `getSyncStatus()` | Byte ed età misurati della coda, cronologia delle ricevute durevoli, avanzamento contiguo e perdite registrate |

Per la cronologia conservata, usa `readUnverifiedMetrics` e `acknowledgeReconciliation`
tramite la [riconciliazione dal controller](#reconcile-historical-metric-receipts).
I metodi riservati alle macchine `issueAlertDrill` e `inspectAlertDrill` forniscono il
lato worker del [test di consegna degli alert](./observability.md#alert-drill).

### Credenziali di connessione {#connection-credentials}

Per i nodi registrati, il controller apre sempre un tunnel SSH Xec verso il demone e presenta il proprio bearer token solo al listener di loopback numerico. Una porta TCP pubblica raggiungibile consente unicamente un probe di liveness. Il dialer mesh integrato genera una credenziale `service_role` della durata di cinque minuti per ciascun nodo. Rinnova tale credenziale sullo stesso peer Netron 30 secondi prima della scadenza, accorpando le chiamate concorrenti e le letture dell'heartbeat. Il tunnel SSH e le operazioni in corso restano attivi. Il nodo verifica in modo indipendente l'identità firmata e la relativa scadenza a ogni invocazione.

Il rinnovo delle credenziali ha una scadenza di dieci secondi. Un eventuale errore impedisce l'invio dell'operazione in attesa e ristabilisce la connessione con una nuova credenziale; non ripete alcuna mutazione dell'applicazione. Una firma rifiutata cancella il segreto di firma del nodo memorizzato nella cache, mentre un timeout di trasporto non indica che il segreto sia errato. Lo stato del mesh espone `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, senza esporre materiale delle credenziali. CLI e Console distinguono un'identità scaduta da una connessione autenticata integra.

Aggiorna il master prima dei nodi quando introduci la scadenza del token per singola chiamata: i master meno recenti non possono rinnovare l'identità di un peer ammesso. Un dialer personalizzato può fornire `refreshCredential` e `expiresAt`; le credenziali non rinnovabili richiedono una nuova connessione dopo la scadenza. Una semplice connessione non autenticata può verificare la liveness, ma non può eseguire la replica.

L'autenticazione del mesh richiede che il demone remoto confermi un principal `service_role` con scadenza finita. Un ping dimostra la raggiungibilità. La lettura di una versione di release per l'ammissione, il polling di un outbox e l'invio di comandi richiedono tutti il peer autenticato. Più ID nodo registrati che puntano allo stesso indirizzo del demone rendono tale indirizzo non disponibile per il controllo finché la registrazione non diventa univoca.

I deployment degli stack utilizzano lo stesso host del demone registrato, la stessa porta e lo stesso ID nodo opzionale del mesh. Un errore del registro o del trust store arresta il deployment prima dell'invio tramite SSH.

Per il bootstrap SSH, confronta il fingerprint dell'host osservato con una copia attendibile verificata in modo indipendente prima di approvarlo. L'automazione utilizza il pin registrato per l'host, la porta SSH e l'utente esatti. Senza un pin, Xec richiede una voce corrispondente già presente nel file `known_hosts` dell'account del controller. Una nuova macchina necessita di una decisione di fiducia esplicita prima di poter ricevere credenziali. [Ispeziona e approva una chiave host.](./terminal.md#verify-the-host-before-connecting)

### Configurazione della sincronizzazione — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Progettata per una replica **eventually consistent**:
- Gli slave memorizzano nel buffer le categorie di dati abilitate in un database SQLite WAL locale con `synchronous=FULL`. Il budget di byte configurato può rimuovere le voci più vecchie non ancora consegnate; tali perdite vengono registrate.
- Il pull del master riprende dopo la riconnessione autenticata; le voci non riuscite restano nel buffer.
- I tentativi di riconnessione utilizzano un backoff esponenziale; i processi delle applicazioni continuano in modo indipendente.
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

Se il master è offline, le applicazioni sullo slave continuano in modo indipendente. La replica
conserva i dati fino al limite del buffer configurato. Quando il master torna online, i dati in sospeso
vengono svuotati nei cicli successivi; lo stato conserva inoltre l'evidenza di eventuali perdite.

### Lettura separata di connessione, backlog e consegna {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e i dettagli del nodo nella Console utilizzano la stessa interpretazione
tramite l'entry point sicuro per il browser `@omnitron-dev/omnitron/sync-reading`:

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

Un canale RPC connesso dimostra la raggiungibilità, non la replica. È necessario uno stato
aggiornato prima che il master segnali un avanzamento. Una coda vuota è svuotata; una conferma
recente con una coda giovane indica che il nodo è al passo. Dati in sospeso vecchi indicano un
recupero in corso, mentre una coda priva di una conferma recente è in ritardo. Le durate vengono
misurate sul nodo sorgente in modo che eventuali disallineamenti dell'orologio dell'host non
introducano ritardi fittizi.

I nodi nuovi segnalano i byte esatti del payload UTF-8. `bufferSize` copre i payload in sospeso;
`retainedBufferSize` include anche le voci rilasciate in attesa della scadenza della retention. Nessuno
dei due valori corrisponde alla dimensione su filesystem di SQLite, dei suoi indici o del WAL. Un
singleton mantenuto da trigger transazionali insieme a ricerche indicizzate fornisce lo stato senza
scansionare l'intera coda a ogni poll. Gli schemi legacy usano un fallback misurato.

L'oggetto opzionale `evidence` sopravvive alla sostituzione del demone e alla normale retention:

| Campo | Significato |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Ambito della cronologia registrata; nessuna garanzia viene dedotta per i dati precedenti |
| `producedThrough` | Sequenza locale più alta generata in questo buffer |
| `releasedThrough` | Sequenza contigua non più in sospeso; può includere scarti o rimozioni per limite di buffer |
| `committedThrough` | Ricevute di payload durevoli contigue a partire da `firstTrackedId`; si arresta in presenza di una voce in sospeso, non verificata o persa |
| `committedRows` | Voci confermate da un commit iniziale su database o da una successiva riconciliazione vincolata al payload |
| `discardedRows` | Voci rifiutate permanentemente e rilasciate dopo aver registrato il rifiuto |
| `unverifiedRows` | Voci rilasciate prive di prova durevole del payload |
| `evictedRows` | Voci non consegnate rimosse dai limiti locali del buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamp persistiti per i commit confermati e le perdite note |
| `reconciliation` | Successivi `verifiedRows`, `restoredRows`, `lastReconciledAt` e ambito della prova (`master` o `source`) |

Un conteggio `unverifiedRows` pari a zero copre questa epoca registrata a partire da `firstTrackedId`.
Le righe più vecchie nel buffer possono avere `syncOutcome = NULL` perché il loro ricevitore è precedente
al tracciamento delle ricevute. Tale assenza non dimostra né la persistenza né la perdita;
tali righe si trovano al di fuori di questa frontiera di riconciliazione e non vengono certificate tacitamente.

Questi campi di sequenza sono stringhe, preservando la precisione intera. La frontiera
precedente alla prima voce tracciata indica che non è stata ancora dimostrata alcuna ricevuta contigua.
I contatori si applicano all'epoca di tracciamento dichiarata. Le perdite restano visibili anche quando
la coda si svuota; un riavvio o un passaggio di retention non deve cancellarle.

Il master rende persistente l'esito di ciascuna ricevuta nella stessa transazione dei relativi dati.
Una risposta persa e un batch ripetuto mantengono tale esito: uno scarto precedente non diventa mai
un duplicato confermato. Se la registrazione di uno scarto fallisce, la sorgente mantiene quella voce
in sospeso. A partire dalla migrazione `015_persistent_metrics`, le metriche vengono scritte tramite
l'adapter PostgreSQL di Titan nella stessa transazione. Le ricevute riuscite dimostrano quindi il commit
sia del payload sia della relativa voce nel registro. Il timestamp di misurazione originale e il nodo
sorgente autenticato vengono preservati.

Sui demoni slave aggiornati, l'adapter SQLite di Titan scrive la cronologia dei grafici e l'outbox
di replica in un'unica transazione. Un errore nella scrittura dell'outbox annulla entrambe le operazioni;
i nuovi tentativi con gli stessi ID campione non accodano duplicati. Questo sostituisce il watermark
di polling che poteva saltare campioni in ritardo. La retention dei grafici non rimuove mai le voci
dell'outbox non consegnate.

Le `unverifiedRows` storiche non vengono promosse automaticamente da un aggiornamento. Una destinazione
in memoria meno recente potrebbe aver ricevuto i valori senza rendere persistenti i rispettivi campioni
originali. I nodi meno recenti possono ricevere subito nuove ricevute durevoli, ma necessitano del
proprio aggiornamento del backend per ottenere l'outbox locale atomico. I limiti del buffer e i contatori
delle perdite note continuano ad applicarsi; consulta la [diagnostica sulla persistenza delle metriche](./observability.md#metric-persistence-and-confirmation).

### Riconciliazione delle ricevute storiche delle metriche {#reconcile-historical-metric-receipts}

Usa `omnitron --json node reconcile <node>` per ispezionare le voci delle metriche conservate e
rilasciate. Aggiungi `--restore` quando intendi riparare la cronologia identificata.
Le pagine sono limitate per numero di voci e byte, fissano l'epoca/frontiera della sorgente e
restituiscono un cursore keyset. La raccolta normale e la replica continuano in modo indipendente.

Un campione corrisponde solo quando nome della metrica, applicazione, nodo sorgente, etichette,
timestamp originale e valore coincidono. I grafici ricampionati non sono campioni sorgente esatti.
Il riutilizzo di un'identità con contenuto diverso fa fallire la transazione. La cronologia mancante
viene ripristinata usando la stessa identità stabile del campione e lo stesso adapter PostgreSQL di
Titan della normale acquisizione. Il ripristino di un punto vecchio non sostituisce l'ultimo valore della gauge.

Il giornale `sync_reconciliations` del master registra una nuova prova `present` o `restored`,
l'hash del payload, l'identità del campione, l'epoca sorgente, l'esito originale del registro,
l'ID della ricevuta e l'ora della verifica. I campioni ripristinati, le prove e i contatori riepilogativi
vengono confermati insieme. La dichiarazione originale `sync_ingested` viene preservata: una riparazione
odierna non dimostra che il ricevitore legacy abbia eseguito il commit dei dati alla consegna originale.

Sulla sorgente, la prova deve corrispondere al payload immutabile ancora conservato e all'epoca.
Il suo giornale, il decremento di `unverifiedRows` e l'incremento di `committedRows` vengono confermati
in un'unica transazione SQLite WAL/FULL. La conferma riserva lo scrittore SQLite prima di leggere lo
snapshot della sorgente, così l'acquisizione live concorrente non può invalidare una promozione
differita da lettura a scrittura. I valori originali `syncOutcome` e `syncedAt` restano invariati.
Pagine ripetute e risposte perse non possono contare o ripristinare una voce due volte. Ritenta lo
stesso cursore dopo un errore; non è necessario alcun reset della coda né ripristino del database.
Altre categorie, payload eliminati dal pruning, voci rifiutate, contenuti in conflitto e un'altra
epoca non possono essere certificati da questo percorso di recupero delle metriche.

Il giornale opzionale dispone di una propria cronologia con checksum `sync_reconciliation_migrations`,
utilizzando il runner pubblico delle migrazioni di Omnitron tramite Titan/Kysera. Aggiunge due
tabelle e lascia invariato il registro principale. Un worker revisionato compilato con lo stesso
codice può riconciliare un nodo meno recente parallelamente al demone in esecuzione, senza modificare
la proprietà delle applicazioni o le unit di servizio. Fissa la versione e verifica il worker, usa le
dipendenze native esistenti del nodo e testa prima la riapertura del database con il runtime più
vecchio. La CLI normale usa RPC e non installa mai un worker implicitamente.

Il ripristino rispetta `monitoring.metrics.historyMaxAge`; i dati già confermati e mancanti dopo la
retention non vengono resuscitati tacitamente. Una prova attesta un commit passato, non la conservazione
indefinita del payload né la disponibilità di repliche o backup. I giornali delle prove conservano
hash e identità indipendentemente dalla retention dei grafici e delle code, senza i payload completi.
Finché rimane una lacuna storica irrisolta o una perdita registrata, la frontiera contigua è
conservativa e può restare al proprio confine precedente. Avanza oltre tale incertezza solo quando
tutte le lacune sono risolte e non rimane alcuna perdita nota. CLI e Console distinguono i conteggi
verificati/ripristinati dalla cronologia irrisolta; un giornale delle prove illeggibile rimane un
errore diagnostico esplicito.

### Cronologia precedente alle ricevute di consegna {#history-before-delivery-receipts}

I dati precedenti a `firstTrackedId` non dispongono di una prova di consegna durevole originale. Il comando ordinario `node reconcile` rimane intenzionalmente all'interno della frontiera tracciata. Un audit separato della cronologia conservata può stabilire ciò che esiste ora senza riscrivere le attestazioni originali né spostare indietro tale frontiera.

Segui quest'ordine per il recupero della cronologia legacy:

1. Conserva gli snapshot SQLite coerenti sui rispettivi nodi di origine prima che la retention della coda rimuova ulteriori evidenze. Inventaria gli snapshot precedenti e i backup PostgreSQL; escludi i database di validazione e i record sintetici degli smoke test.
2. Verifica le identità sorgente sovrapposte confrontandone il contenuto completo. Unisci gli snapshot ripetuti in base alla sequenza di buffer originale o all'UUID del log. Registra gli hash dei file sorgente, i limiti temporali esatti, il conteggio delle righe ed eventuali intervalli di sequenza mancanti.
3. Ispeziona le pagine delimitate rispetto alla destinazione. Una metrica deve corrispondere al nome, al valore, al timestamp e alle etichette normalizzate originali. Un gauge ricampionato non è una misurazione originale. I vecchi log SQLite conservavano i millisecondi anziché la sequenza trasmessa in microsecondi: esegui il confronto alla precisione conservata, includendo tutti i campi strutturati e il numero di record uguali.
4. Ripristina solo i record idonei mancanti. `reconcileHistoryPage` utilizza l'adattatore transazionale PostgreSQL di Titan; i payload, le prove delle pagine e i contatori di avanzamento vengono confermati insieme con impostazioni PostgreSQL durevoli. Mantieni espliciti nel worker di manutenzione revisionato il trasporto autenticato, il runtime nativo e i budget di memoria/pagina. Il demone non ne installa né esegue mai uno implicitamente.
5. Ripeti un confronto dei contenuti in sola lettura dopo il recupero. Conserva gli snapshot e il report di audit, inclusi eventuali intervalli irrisolti o limitazioni di precisione.

I file raw possono fornire eventi aggiuntivi assenti dagli snapshot del database. Conserva i file originali sul rispettivo host, includendo un intervallo di byte fisso per i file attivi. Importa solo i record con un timestamp assoluto affidabile e un'identità dell'evento univoca. Verifica sia il contenuto strutturato completo sia l'orario e il messaggio dell'evento esistente prima dell'inserimento: una discrepanza nei metadati rappresenta un caso irrisolto esplicito, non un'autorizzazione ad aggiungere un duplicato o a sovrascrivere la vecchia riga. Mantieni archiviate le righe prive di data e i record multiriga incompleti; il conteggio delle righe fisiche non equivale al conteggio degli eventi persi.

Una collisione tra orario e messaggio può essere risolta solo con ulteriori evidenze sull'identità. Ad esempio, due record di ciclo di vita adiacenti possono riportare valori diversi di `workerId` nello stesso millisecondo. Confronta le righe originali, i relativi hash e tutti i campi memorizzati prima di trattarli come due eventi distinti. Un valore diverso nei metadati, da solo, non stabilisce se l'evento sia mancante o se lo stesso evento sia stato trasformato.

Registra un recupero revisionato come un nuovo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (da `historyGapDigest`), `evidenceDigest` e una `explanation` concisa. Il riferimento deve corrispondere a una sorgente già verificata sullo stesso nodo e nella stessa categoria, con un conteggio di lacune positivo e noto uguale al conteggio atteso della nuova sorgente. Il manifest originale e le prove delle pagine rimangono invariati. Conteggi sconosciuti, impronte modificate, recuperi concorrenti e record scaduti non possono chiudere una lacuna. Solo la transazione finale con tutte le righe attese e la catena di hash corretta espone la prova di recupero separata. Si tratta di operazioni di manutenzione revisionate, non di una nuova RPC che accetta flag di risoluzione arbitrari.

`sync_history_sources` memorizza i manifest immutabili e l'avanzamento; `sync_history_pages` memorizza gli hash ordinati delle pagine e i risultati dei commit. La loro cronologia di migrazione separata con checksum utilizza il runner Omnitron/Titan/Kysera. Le pagine formano una catena di hash il cui digest finale e il conteggio totale delle righe devono corrispondere al manifest sorgente. Una risposta persa può ripetere la stessa pagina; dati modificati, una catena interrotta o un'identità in conflitto fanno fallire la transazione. Un'importazione parziale rimane esplicitamente parziale. L'ingestione normale, i gauge live, i contatori sorgente e la titolarità delle applicazioni non vengono interessati.

Ispeziona la copertura con `omnitron node check <node>` oppure espandi **Cronologia precedente alle ricevute · copertura e lacune** nella diagnostica del nodo della Console. Entrambi leggono lo stesso DTO `history`: limiti temporali della sorgente, righe verificate/attese, conteggi presenti/ripristinati, ora della verifica, precisione del timestamp conservata e lacune esplicite. Una lacuna recuperata mostra la propria spiegazione, l'ora della verifica e l'ID sorgente separato sotto `resolved`; le lacune irrisolte restano visibili. Un intervallo sorgente verificato non certifica la cronologia precedente. Un numero sconosciuto di righe mancanti rimane sconosciuto; una coda vuota non può trasformarlo in zero.

Rispetta la policy di retention configurata durante la riparazione. Il recupero delle metriche rifiuta i punti oltre il proprio orizzonte cronologico. I log mancanti al di fuori dell'orizzonte dei log selezionato vengono conteggiati come `expiredRows` e rimangono negli archivi sorgente conservati; non vengono reinseriti solo per essere nuovamente eliminati. Le prove di commit descrivono un audit in un determinato momento, non la conservazione permanente di ogni payload. I backup del database possono provare in modo indipendente gli UUID dei log esistenti e il loro contenuto completo senza creare una seconda copia nella tabella live.

### Bundle nativi riproducibili dei nodi {#reproducible-native-node-bundles}

Prepara gli aggiornamenti nativi del demone accanto alla versione in esecuzione. Un bundle che include `package-lock.json` viene installato con `npm ci --omit=dev`; l'installer rifiuta qualsiasi modifica a tale file di lock prima di pubblicare la directory candidata. I bundle precedenti privi di lock mantengono il proprio percorso di installazione, ma le versioni delle relative dipendenze transitive non sono bloccate. Includi e valida un file di lock quando prepari un rollout ripetibile sulla flotta.

Installazione e attivazione sono separate. L'installazione verifica l'hash dell'archivio, esegue l'installazione in una nuova directory adiacente, avvia la relativa CLI e registra l'albero delle dipendenze risultante. Il riutilizzo di quella versione verifica la sua ricevuta di installazione completa. Non ripara in-place una release in esecuzione. Le dipendenze native devono essere compilate e testate rispetto al sistema operativo, all'architettura e al runtime Node di destinazione; un runtime congelato su macOS non è un bundle Linux.

Un demone che detiene ancora la titolarità dei processi applicativi necessita di un riavvio controllato per un aggiornamento completo del nodo. Acquisisci prima l'inventario esatto delle applicazioni avviate e arrestate, la policy di avvio del progetto, la versione corrente del framework, la service unit, lo stato privato e la coda di replicazione. Ciascuna applicazione deve dichiarare se le proprie dipendenze sono indipendenti oppure fornire un contratto di binding del framework reversibile. Prima della manutenzione, verifica su copie isolate sia il binding candidato sia il ripristino del binding precedente. Conserva release, credenziali e dati delle applicazioni durante il rollback; non ripristinare mai un vecchio database di replicazione sopra voci raccolte dopo il backup.

Prima dell'attivazione, Omnitron legge le dichiarazioni di bootstrap su disco delle applicazioni precedentemente online tramite il reader isolato del candidato, l'eseguibile Node di servizio, gli argomenti di preload, la directory di lavoro e l'ambiente privato. Una lettura non riuscita rifiuta la transizione prima che qualsiasi processo venga arrestato o che qualsiasi dipendenza venga riassociata; CLI e Console ricevono lo stesso errore di aggiornamento. L'ambiente rimane sul nodo e non viene scritto nell'inventario né nelle ricevute di recupero. Percorsi di bootstrap identici vengono controllati una sola volta, le applicazioni offline non vengono importate e le applicazioni classiche restano coperte dai rispettivi contratti di binding e integrità. La lettura ha una scadenza complessiva di due minuti. Ciò valida il loader rispetto ai binding applicativi correnti; non sostituisce il test dei binding candidati su copie isolate.

La lettura di una dichiarazione non importa ogni modulo worker. Prima di commutare un runtime applicativo isolato o fissato, verifica il suo grafo fisico completo delle dipendenze npm, nonché gli hash dei pacchetti e gli addon nativi. Una dipendenza dichiarata come `process`, `buffer` o `events` è un pacchetto npm anche se Node dispone di un modulo builtin con lo stesso nome; un manifest che sostituisce il builtin può superare un controllo dell'hash pur fallendo su un import come `process/`. Conserva il verificatore e lo snapshot delle dipendenze di ciascuna registrazione insieme ai relativi artefatti e rifiuta gli snapshot incompleti prima di arrestare le applicazioni.

Aggiorna un nodo alla volta. Verifica lo stato di integrità, l'autenticazione RPC e l'avanzamento della replicazione di ogni applicazione precedentemente in esecuzione prima di passare al nodo successivo. Un demone in esecuzione da solo non soddisfa questo controllo. Il [flusso di lavoro per il passaggio di consegne del backend](./backend-handoff.md) diventa disponibile solo dopo una transizione del titolare residente preparata separatamente; un normale aggiornamento del bundle non modifica silenziosamente la titolarità dei processi né l'account di sistema.

### Aggiornamenti rolling e sostituzione del database {#rolling-upgrades-and-database-replacement}

Aggiorna il master e i nodi in modo indipendente. I nuovi master allegano una ricevuta con versione contenente `committedIds` e `discardedIds`; i vecchi nodi ignorano il campo aggiuntivo. I nuovi nodi continuano ad accettare le vecchie conferme di ricezione, registrandole come non verificate. Un worker che effettua solo push verso un ricevitore personalizzato deve supportare il pull autenticato prima di aggiornare il proprio controller. Verifica la presenza di uno stato mesh recente e di una nuova ricevuta prima di far avanzare il rollout.

Gli ID in sospeso esistenti rimangono invariati durante la migrazione SQLite. Le voci aggiunte successivamente utilizzano una epoca di buffer casuale persistente e una sequenza sul wire. Un nuovo database locale non può quindi entrare in collisione con gli ID del database precedente nel registro del master. Una ricevuta proveniente da un'altra epoca viene rifiutata. Ripristinare uno snapshot del database non equivale a creare un nuovo database: ripristina l'intero stato insieme e coordina il replay con il master. Non copiare tabelle né reimpostare sequenze manualmente.

Le evidenze SQLite utilizzano il runner di migrazione pubblico di Omnitron, supportato da Titan e Kysera. Le modifiche allo schema e la cronologia delle migrazioni vengono confermate insieme. La migrazione è additiva e non prevede un rollback automatico distruttivo. I master più vecchi possono confermare i batch dei nuovi nodi, ma le relative ricevute restano non verificate. Dopo che un nodo inizia a emettere ID qualificati dall'epoca, il downgrade del suo binario richiede un piano di compatibilità esplicito: un produttore precedente tornerebbe agli ID numerici e potrebbe inviare nuovamente una voce in sospeso con una chiave di registro diversa. I controlli di compatibilità del backend coprono sia il registro delle migrazioni del master sia quello del nodo locale. La migrazione del master `014_replication_receipts` contrassegna gli esiti storici come non verificati perché gli scarti precedenti non possono essere dedotti in modo affidabile. Il registro di deduplicazione ha una finestra di retention; non è un archivio illimitato exactly-once.

## Distribuire un aggiornamento di sistema Linux {#linux-system-delivery}

Un host Linux registrato può ricevere un operatore qualificato e un piano
host mentre i suoi servizi correnti continuano a funzionare. Tratta la consegna
e l'attivazione come approvazioni separate. Usa un account amministratore e
conserva gli ID inbox, i digest dei manifest e le revisioni originali per
ciascun host.

| Fase | Comando | Evidenze da conservare |
| --- | --- | --- |
| Identificare l'host | `omnitron fleet rollout delivery-recipient <node>` | Registrazione amministrativa fissata. Legge il record del controller senza contattare il nodo. |
| Ammettere l'archivio del ricevitore | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisione del catalogo locale dell'archivio originale e prova di qualificazione indipendente. |
| Associare il ricevitore | `omnitron fleet rollout import-receiver <binding>` | ID inbox locale e manifest per il destinatario selezionato. |
| Installare il ricevitore | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` restituisce un digest. `install` e `inspect` richiedono quel digest e il manifest originale. L'installazione lascia invariata la selezione di runtime. |
| Importare un operatore o un piano | `omnitron fleet rollout delivery-import <binding>` | Una inbox locale e un manifest separati per ciascuna consegna. |
| Consegnare gli input | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserva il digest del destinatario da `review`. Usalo per `operator` o `plan` e per i successivi `inbox-status` o `inspect`. |
| Revisionare lo switch | `omnitron fleet rollout system-transition prepare <inboxId>` | Usa la inbox del **piano**, il relativo manifest, la revisione del destinatario e la revisione della selezione nativa. Controlla gli stack restituiti e i conteggi di applicazioni e container prima di approvare. |
| Osservare uno switch diretto | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Ispeziona le anteprime di runtime conservate o riprendi l'osservazione dopo la perdita della connessione SSH o del controller senza interrompere i carichi di lavoro né ripetere `apply`. |

Questi sono i nomi dei comandi. Usa `--help` della CLI fissata per gli input
richiesti. Solo `apply` della transizione può richiedere lo switch revisionato.
Sia `apply` che `recover` richiedono il digest di preparazione originale in
`--review`, oltre al digest del destinatario in `--recipient-review`.

Per la sostituzione diretta a freddo non presidiata A→C di tutti e tre i
ruoli su Linux systemd (incluso systemd 249, usando argomenti letterali di
`systemd-run`), usa `xec update deploy <policy>` o `xec update host-auto <policy>`
quando il candidato C annuncia `directPairRestartProtocol: 1` (qualificato su
Node `22.23.4` o `24.10.0` con due ricevute di build nativa consecutive `[A, C]`,
testando il rollback automatico dopo 3 controlli non sani nell'arco di almeno 30 s).
Usa `xec host-client` per generare un launcher `0700` che rilascia i privilegi
di root tramite `runuser` per la CLI selezionata dall'account di servizio.

**Se una risposta va persa**, mantieni la stessa inbox. Per l'installazione di
un ricevitore, usa `receiver inspect`. Per la consegna passiva, confronta
`delivery inbox-status` con `delivery inspect`. Per una transizione, controlla
`system-transition status` / `observe` e le ricevute originali dell'istanza e
dell'operatore prima di valutare il ripristino. L'invio di un'altra richiesta
apply può interrompere uno switch già in corso.

### Dove subentra l'host {#linux-host-operations}

Sul destinatario, `omnitron service system-delivery` verifica l'endpoint
registrato, l'account e l'istanza fisica prima di ricevere i file.
`omnitron service system-preview` legge entrambe le anteprime di runtime
conservate sotto l'account di servizio, e `omnitron service system-transition`
(`prepare`, `apply`, `recover`, `observe-prepare`, `observe`) supervisiona una
transizione di coppia systemd revisionata. La riconciliazione lato host può
ispezionare un'operazione interrotta. L'avvio in avanti dopo una sostituzione
esterna richiede un digest `review-forward` separato.
`omnitron service system-transition-worker` è un worker nascosto avviato dal
meccanismo di transizione. Non invocarlo manualmente.

Consulta la [guida all'aggiornamento degli host 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
la [guida al deployment](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) e la
[guida alla capacità del cluster](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)
per gli input di qualificazione, le condizioni di ammissione, le policy di
capacità delle repliche e le procedure di ripristino.

### Capacità del cluster e ammissione rolling {#cluster-capacity-and-rolling-admission}

Dichiara il campo opzionale `capacity` (`StackCapacity`) su uno stack in
`omnitron.config.ts` per calcolare le repliche necessarie (`serving + reserveNodes`
a partire dalle connessioni di picco, dalle richieste di picco al secondo e dal
margine di headroom) e il costo minimo opzionale dell'host. I deployment rolling
del cluster si mettono in pausa automaticamente se rimangono meno di
`required - 1` altri host pronti (con osservazioni recenti `<= 30s`), danno
priorità al proprietario della migrazione seguito dagli slot confermati vuoti o
fermi, e fissano l'allocazione del database Redis a livello di stack prima
della selezione per nodo. Ispeziona e prepara le aggiunte con
`omnitron topology capacity <project> <stack> [--draft]`.

## Pattern multi-regione {#multi-region-patterns}

Usa un ID cluster e un database di autorità distinti per ogni regione
indipendente. Un singolo control plane cross-regione richiede che ogni
partecipante raggiunga lo stesso primario scrivibile entro il proprio budget
di lease. I nodi amministrati in modo indipendente possono utilizzare
l'inventario della flotta e la replica senza registrarsi in un cluster.

## Perdita di connettività e failover del database {#connectivity-loss-and-database-failover}

Un controller partizionato perde la propria autorità utilizzabile quando il
rinnovo fallisce o scade la deadline locale. Un worker che non riesce a leggere
il primario autorevole rifiuta un nuovo effetto di stop. Uno standby leggibile
non può autorizzare uno stop. Dopo il ripristino di un database, confronta la
cronologia dei lease ripristinata con le epoche accettate dai destinatari.
Un'epoca precedente o un'incarnazione in conflitto alla stessa epoca richiede
una riconciliazione. Mantieni i proprietari delle applicazioni esistenti e
ispeziona le ricevute dei nodi prima di riprovare un'operazione parziale.

## Operazioni {#operations}

| Obiettivo | Comando |
| ---- | ------- |
| Verificare lo stato del cluster | `omnitron cluster status` |
| Rilasciare la leadership corrente (amministratore) | `omnitron cluster step-down` |
| Registrare un nodo | `omnitron node add --name N --host H ...` |
| Controllare tutti i nodi | `omnitron node check` |
| Elencare i membri della flotta e i blocchi | `omnitron fleet list` |
| Impostare un blocco di posizionamento (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Riprendere un membro in drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Rilasciare un membro offline in drain (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Connettività per singolo nodo | `omnitron node check <id>` |
| Simulazione di consegna degli avvisi | `omnitron node alert-drill <node> [--reconnect]` |
| Riconciliare le metriche del worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stato della flotta | `omnitron fleet status` |
| Salute della flotta | `omnitron fleet health` |
| Metriche della flotta | `omnitron fleet metrics` |

## Anti-pattern {#anti-patterns}

- **Trattare un leader osservato come autorizzazione per un effetto successivo.**
  Richiedi un'epoca corrente nella transazione del database o presso il
  destinatario remoto.
- **Database indipendenti per i controller in un unico namespace di coordinamento.**
  Tutti i contendenti devono usare un'unica autorità scrivibile il cui
  ripristino preservi le epoche.
- **Mescolare la votazione legacy tra peer con i lease PostgreSQL.** Fai
  transitare tutti i partecipanti abilitati tramite un piano revisionato prima
  di ammettere lavoro coordinato.
- **Eliminare le righe di lease scadute.** Questo azzera le epoche di fencing;
  rilascia la proprietà senza eliminare la relativa cronologia.
- **Attese illimitate su pool/lock.** Configura deadline finite per
  l'acquisizione dal pool; le operazioni di lease limitano già le istruzioni SQL
  e le attese sui lock.
- **Trattare `OmnitronSync` come un RPC a bassa latenza.** È una replica batch
  con una cadenza nominale di pull dal master di 15 s. Per il coordinamento in
  tempo reale tra demoni, usa una chiamata RPC diretta verso il servizio
  pertinente.
- **Modificare `data/daemon-state.db` di uno slave aspettandosi che si propaghi.**
  Gli slave dipendono dalla configurazione del master. Le modifiche vengono
  sovrascritte alla sincronizzazione successiva.

## Vedi anche {#see-also}

- [Architettura](./architecture.md#cluster-subsystem) — dove si colloca il
  cluster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Riferimento ai servizi](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demone](./daemon.md#daemon-configuration) — campi di configurazione del cluster
