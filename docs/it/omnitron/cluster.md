---
sidebar_position: 9
id: "it/omnitron/cluster"
slug: "/it/docs/omnitron/cluster"
title: "Cluster e flotta"
description: "Omnitron multi-nodo — elezione del leader, replica dello stato, operazioni sulla flotta."
locale: "it"
canonicalId: "omnitron/cluster"
canonicalSha256: "1fd88246587d1191"
---

# Cluster e flotta {#cluster-fleet}

Quando si esegue Omnitron su più nodi, due sottosistemi li coordinano:
**cluster** (elezione del leader, coerenza del control plane) e **fleet**
(inventario dei nodi, interrogazioni tra nodi).

Questa pagina li tratta entrambi. Chi opera su un singolo nodo può saltarla —
nulla di tutto questo viene eseguito senza `cluster.enabled: true` o nodi
registrati nella flotta.

Verificato rispetto a `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Per un'introduzione visiva a owner, guardian, topologia dei nodi e terminologia
della Console, inizia dalla [guida all'architettura](./architecture.md).

## Due ruoli, due livelli {#two-roles-two-layers}

| Livello | Concetto | ID del servizio |
| ------- | -------- | --------------- |
| Cluster | Leader / follower tra un piccolo insieme di demoni | `OmnitronCluster` |
| Fleet | Inventario dei nodi, operazioni cross-nodo sulla flotta | `OmnitronFleet`, `OmnitronNodes` |
| Sincronizzazione dello stato | Replica in batch da demone a demone | `OmnitronSync` |

Un demone in `role: master` rappresenta il control plane. Un demone in
`role: slave` viene eseguito autonomamente e si sincronizza con il master tramite
`OmnitronSync`. Il coordinamento opzionale del cluster osserva l'attuale titolare
del lease sul database tramite `OmnitronCluster`; non trasferisce automaticamente
la proprietà delle applicazioni.

## Quando usare cosa {#when-to-use-what}

| Configurazione | Utilizzo |
| -------------- | -------- |
| Macchina singola, nessuna HA richiesta | Nessuno dei due — `role: master` predefinito, nessun cluster |
| Più macchine, nessun concetto di leader (ogni demone indipendente) | Fleet — registra i nodi ed esegui query su di essi |
| Più controller che richiedono un'osservazione condivisa dell'autorità | Coordinamento opzionale tramite lease PostgreSQL; gli effetti esterni richiedono comunque il fencing lato destinatario |
| Multi-regione con nodi edge autonomi che si sincronizzano con un master centrale | Modello Fleet + ruolo master-slave (nessun cluster necessario) |

## Coordinamento autorevole tramite PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` utilizza ora il provider opzionale
`@omnitron-dev/titan-database/coordination`. Una riga in
`titan_database_leases` registra l'identità del controller, una nuova incarnazione
per ciascun ciclo di vita del processo, un'epoca decimale durevole e la scadenza
misurata da PostgreSQL. La migrazione `016_cluster_lease` crea questa tabella
tramite la facade delle migrazioni di Omnitron. Il provider non crea tabelle
durante l'avvio.

Questo sostituisce la precedente implementazione peer-election. `requestVote` e
`leaderHeartbeat` non sono più metodi RPC. Un chiamante remoto non può
autoproclamarsi leader, cambiare un term o sopprimere le elezioni. Tutti i
restanti metodi RPC del cluster richiedono un'autorità autenticata.

L'acquisizione e il rinnovo eseguono il commit in modo sincrono. I contendenti si
serializzano sulla stessa riga del database; il rilascio di un lease preserva
l'epoca anziché eliminarla. Un nuovo owner riceve un'epoca superiore. Una
concessione scaduta non può essere rinnovata e un vecchio owner non può rilasciare
il lease del proprio successore. Le stringhe decimali preservano epoche
superiori all'intervallo intero sicuro di JavaScript.

PostgreSQL fornisce [inserimento con gestione dei conflitti](https://www.postgresql.org/docs/current/sql-insert.html),
[blocco delle righe](https://www.postgresql.org/docs/current/explicit-locking.html) e
[l'orologio del database](https://www.postgresql.org/docs/current/functions-datetime.html).
Tutti i contendenti devono utilizzare lo stesso database scrivibile. La sua
politica di ripristino/failover deve preservare le epoche confermate. Si tratta
di coordinamento basato su database, non di un quorum Raft indipendente né di un
log replicato dei comandi Omnitron.

### Autorità e fencing degli effetti {#authority-and-effect-fencing}

Un worker ammette l'arresto di uno stack gestito solo dopo aver verificato la
firma Ed25519 del controller e aver letto il lease corrente sul nodo primario
scrivibile di PostgreSQL. Il piano firmato vincola il cluster e il nodo
registrati, il progetto e lo stack sorgente, la revisione dell'owner, le
generazioni delle applicazioni, gli ID immutabili dei container e la scadenza.
Il worker memorizza l'epoca più alta accettata nel proprio stato durevole.
Verifica nuovamente l'autorità tra lo spegnimento dell'applicazione, la
dismissione dell'infrastruttura e la rimozione dei container. Un lease perso può
lasciare un arresto parziale. Esamina l'esito per singolo nodo e ottieni un
nuovo piano dal leader corrente prima di continuare. Il lavoro ammesso prima di
un trasferimento può essere completato. Un nodo irraggiungibile rimane non
confermato.

Usa `PostgresLeaseStore.withLease` per gli effetti all'interno della stessa
transazione PostgreSQL. Il protocollo del destinatario supporta `stack.stop` e
`stack.resume-installed`. Il ripristino vincola l'ultimo arresto del nodo, le
generazioni delle applicazioni, la release conservata, la configurazione di
avvio e il posizionamento a una nuova operazione firmata. Ciascun nodo verifica il
lease attivo prima di aprire il proprio owner e prima di inviare ciascun avvio.
Un avvio già ammesso può terminare anche attraverso un trasferimento di
leadership. Gli avvii successivi richiedono l'autorità corrente. Un piano di
ripristino ha una finestra di ammissione di cinque minuti. Nuovi deploy e
provisioning dell'infrastruttura richiedono adattatori lato destinatario separati.
Consulta [Riprendere applicazioni installate](./projects.md#resume-installed-applications).
Il failover stateful richiede inoltre un fence applicato dal servizio dati.
Consulta i [criteri di rilascio](./release-readiness.md).

Il controller delimita la freschezza locale a partire da **prima** della propria
richiesta al database, utilizzando il tempo monotonico e una guardia sulla
scadenza basata sull'orologio di sistema per gestire la sospensione dell'host. Una
risposta ritardata non può avviare un nuovo ciclo di vita completo. Un errore del
database, un mancato rinnovo o una conferma scaduta rendono il controller un
follower. Le richieste in sospeso non possono riattivarlo dopo lo spegnimento o
uno step-down richiesto dall'operatore.

### Registrare un controller o un worker {#enroll-a-controller-or-worker}

Applica la migrazione Omnitron `016_cluster_lease` al database di autorità condiviso.
Configura l'ambiente del servizio demone con `OMNITRON_CLUSTER_DATABASE_URL`.
Concedi ai controller i permessi `SELECT`, `INSERT` e `UPDATE` su
`titan_database_leases`. I worker richiedono solo `SELECT`. Le connessioni remote
richiedono `sslmode=verify-full`. Adotta una politica di failover del database che
preservi le scritture dei lease confermate.

Imposta i seguenti campi nel file privato `$OMNITRON_HOME/config.json`
dell'istanza. Usa lo stesso ID cluster tra tutti i partecipanti e un ID
destinatario univoco e stabile per ogni installazione. Fissa il `nodeId`
corrispondente di ciascun target nella rispettiva topologia di stack.
L'indirizzo di un nodo può cambiare indipendentemente dall'identità che ha
accettato un'allocazione.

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

I due campi di temporizzazione sono opzionali. Ogni lease deve coprire almeno tre
intervalli di heartbeat. I controller necessitano anche di un'identità locale di
flotta per l'elezione. La registrazione durevole di un worker rifiuta una
configurazione mancante o un'identità diversa al riavvio. Le normali flotte a
singolo controller possono utilizzare la modalità disabilitata predefinita.

## Servizio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metodo | Autorizzazione | Effetto |
| ------ | -------------- | ------- |
| `getClusterState()` | viewer/operator/admin o servizio control-plane | Coordinamento, motivazione dell'autorità, epoca, leader osservato e freschezza del lease |
| `stepDown()` | administrator | Declassa localmente, rilascia questa epoca e attende un intervallo di lease prima di competere nuovamente |
| `isLeader()` | viewer/operator/admin o servizio control-plane | Indica se questo controller dispone attualmente di una concessione confermata e valida |

```bash
omnitron cluster status
omnitron cluster step-down
```

Lo stato include `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e le
operazioni lato destinatario supportate da questo backend in `fencedOperations`.
Usa `omnitron --json cluster status` nelle automazioni. `participant` distingue
tra controller, worker registrato e demone standalone. I worker riportano la
propria identità registrata. Un peer legacy privo del servizio di diagnostica
produce una partecipazione sconosciuta e un codice di uscita CLI diverso da zero.
Il preflight di ripristino verifica separatamente le capacità del process owner e
le evidenze conservate. `term` è una stringa decimale dell'epoca, oppure `null`
quando non è stata osservata alcuna autorità. Un'osservazione scaduta non ha
alcun `leaderId`. Il precedente campo `votedFor` è stato rimosso. La CLI riporta
la stessa autorità e le stesse motivazioni restituite alla diagnostica dei nodi
della Console.

Se il rilascio di un lease non può essere confermato, lo step-down segnala un
errore; il controller locale rimane declassato e il lease sul database scade
normalmente. Non dichiara mai che un altro controller abbia già assunto il
controllo. Anche lo spegnimento del processo invalida i risultati di
acquisizione/rinnovo in sospeso prima di rilasciare l'autorità.

### Confine di aggiornamento {#upgrade-boundary}

Prepara l'espansione additiva dello schema e conserva un artefatto di rollback
verificato prima di sostituire un backend. I processi master/slave esistenti non
richiedono l'abilitazione del coordinamento del cluster. Non mescolare
controller legacy peer-election e controller basati su lease in un control plane
abilitato: disabilita la vecchia elezione su tutti i partecipanti prima di
ammettere la nuova modalità di coordinamento. Questa modifica da sola non
trasferisce i carichi di lavoro in esecuzione né garantisce la sicurezza di un
failover stateful.

## Sincronizzazione della configurazione — `ConfigSyncService` {#config-sync--configsyncservice}

Il demone crea un tracker dell'hash di configurazione quando l'avvio del cluster
ha successo su un controller. Il tracker espone helper di confronto e
sincronizzazione. La distribuzione automatica dei file ecosystem tra controller
non è collegata all'avvio del demone. Esegui il provisioning delle dichiarazioni
verificate su ciascun controller in modo indipendente.

## Servizio RPC `OmnitronFleet` — inventario dei nodi {#omnitronfleet-rpc-service--node-inventory}

Distinto dai cluster. Una flotta è un qualsiasi insieme di nodi registrati; non
hanno bisogno dell'elezione del leader.

| Metodo | Autorizzazione | Effetto |
| ------ | -------------- | ------- |
| `listNodes()` | viewer | Tutti i nodi registrati nella flotta |
| `getNode({nodeId})` | viewer | Un singolo nodo tramite ID |
| `getSummary()` | viewer | Stato di salute aggregato, conteggi |
| `registerNode(registration)` | operator | Aggiunge un nodo alla flotta |
| `removeNode({nodeId})` | operator | Rimuove |
| `setRole({nodeId, role})` | operator | Promuove / declassa |
| `drainNode({nodeId})` | operator | Drena i carichi di lavoro da questo nodo |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:            string;
  hostname:      string;
  address:       string;
  port:          number;
  role:          'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:        'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat: string | null;
  metadata:      Record<string, unknown> | null;
  apps?:         string[];
  createdAt:     string;
}
```

### Stato di attività della flotta {#fleet-liveness}

Lo scheduler del master aggiorna la propria riga registrata all'intervallo di
controllo di integrità configurato. Lo stato di salute e la connettività remoti
derivano dai controlli sui nodi registrati e dalle osservazioni autenticate della
mesh. Un chiamante non può aggiornare lo stato di attività di un nodo arbitrario
fornendone l'ID.

La soglia di rilevamento offline della flotta è determinata da
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (`90_000 ms` predefinito).

## `OmnitronNodes` — gestione estesa dei nodi {#omnitronnodes--extended-node-management}

Il servizio fleet gestisce il registro attivo; `OmnitronNodes` gestisce
l'**inventario registrato** (nodi dichiarati, credenziali SSH, cronologia dello
stato di salute). Si sovrappongono ma servono a scopi diversi.

Categorie principali di metodi:

- **Inventario**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Connettività**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Cronologia**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configurazione dei controlli**: `getCheckConfig`, `setCheckConfig`
  (timeout ping/SSH/omnitron).

### Barre di uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` restituisce lo stato di
salute storico suddiviso in segmenti temporali. La webapp utilizza questi dati
per le barre di disponibilità verdi/gialle/rosse.

| Parametro | Predefinito (metodo RPC) |
| --------- | ------------------------ |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min per bucket) |

Ogni bucket riporta la percentuale di uptime ping / omnitron come valore
`0.0–1.0`. (Il worker di monitoraggio dello stato del demone mantiene una
finestra di conservazione più lunga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ma tali valori governano l'archiviazione dei controlli, non la
finestra predefinita di questo metodo.)

## Sincronizzazione dello stato — servizio `OmnitronSync` {#state-sync--omnitronsync-service}

Il meccanismo di replicazione master-slave. Gli slave raccolgono localmente
metriche, log, trace ed eventi di avviso. Il master preleva i batch tramite la
connessione autenticata Netron ogni 15 secondi, li acquisisce e quindi conferma
gli ID accettati, duplicati o scartati esplicitamente. Le voci non riuscite restano in sospeso.

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?})` | Lato slave: preleva i dati in sospeso senza attendere la sincronizzazione periodica |
| `ackDrained({ids, receipt?})` | Rilascia atomicamente gli ID e registra il relativo esito confermato, scartato o non verificato |
| `getSyncStatus()` | Byte ed età misurati della coda, storico delle ricevute durevoli, avanzamento contiguo e perdite registrate |

Per lo storico conservato, usa `readUnverifiedMetrics` e `acknowledgeReconciliation`
tramite la [riconciliazione del controller](#reconcile-historical-metric-receipts).
I metodi riservati alle macchine `issueAlertDrill` e `inspectAlertDrill` forniscono il
lato worker del [test di consegna degli avvisi](./observability.md#alert-drill).

### Credenziali di connessione {#connection-credentials}

Per i nodi registrati, il controller apre sempre un tunnel SSH Xec verso il demone e presenta il proprio token bearer esclusivamente al listener di loopback numerico. Una porta TCP pubblica raggiungibile consente da sola unicamente un probe di liveness. Il dialer integrato della mesh emette una credenziale `service_role` della durata di cinque minuti per ciascun nodo. Rinnova tale credenziale sullo stesso peer Netron 30 secondi prima della scadenza, accorpando le chiamate concorrenti e le letture degli heartbeat. Il tunnel SSH e le operazioni in corso rimangono attivi. Il nodo verifica in modo indipendente l'identità firmata e la relativa scadenza a ogni invocazione.

Il rinnovo della credenziale ha una scadenza di dieci secondi. Il fallimento impedisce l'invio dell'operazione in attesa e si riconnette con una nuova credenziale; non riesegue alcuna mutazione dell'applicazione. Una firma rifiutata cancella il segreto di firma del nodo memorizzato nella cache, mentre un timeout di trasporto non presume che il segreto sia errato. Lo stato della mesh espone `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, senza materiale delle credenziali. CLI e Console distinguono un'identità scaduta da una connessione autenticata integra.

Aggiorna il master prima dei nodi quando introduci la scadenza del token per singola chiamata: i master più vecchi non possono rinnovare l'identità di un peer ammesso. Un dialer personalizzato può fornire `refreshCredential` e `expiresAt`; le credenziali non rinnovabili richiedono una nuova connessione dopo la scadenza. Una semplice connessione non autenticata può verificare la liveness, ma non può replicare.

L'autenticazione della mesh richiede che il demone remoto confermi un principal `service_role` con scadenza finita. Un ping dimostra la raggiungibilità. La lettura di una versione di release per l'ammissione, il polling di un outbox e l'invio di comandi richiedono tutti il peer autenticato. Più ID nodo registrati che puntano allo stesso indirizzo di demone rendono tale indirizzo non disponibile per il controllo finché la registrazione non diventa univoca.

I deployment dello stack usano lo stesso host del demone registrato, la stessa porta e l'ID nodo facoltativo della mesh. Un errore del registro o del trust store arresta il deployment prima dell'invio tramite SSH.

Per il bootstrap SSH, confronta l'impronta dell'host osservata con una copia attendibile verificata in modo indipendente prima di approvarla. L'automazione utilizza il pin registrato per l'host, la porta SSH e l'utente esatti. Senza un pin, Xec richiede una voce corrispondente già presente nel file `known_hosts` dell'account del controller. Una nuova macchina necessita di una decisione di fiducia esplicita prima di poter ricevere credenziali. [Ispeziona e approva una chiave host.](./terminal.md#verify-the-host-before-connecting)

### Configurazione della sincronizzazione — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Progettata per una replicazione a **consistenza eventuale**:
- Gli slave memorizzano nel buffer locale SQLite WAL con `synchronous=FULL` le categorie di dati abilitate. Il budget in byte configurato può rimuovere le voci non consegnate più vecchie; tali perdite vengono registrate.
- Il pull del master riprende dopo una riconnessione autenticata; le voci non riuscite restano nel buffer.
- I tentativi di riconnessione utilizzano un backoff esponenziale; i processi delle applicazioni continuano in modo indipendente.
- Batch idempotenti — sicuri da riprovare.
- Risoluzione dei conflitti: il timestamp del master prevale per la configurazione; i dati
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

Se il master è offline, le applicazioni sullo slave continuano in modo indipendente. La replicazione
conserva i dati fino al budget del buffer configurato. Quando il master torna disponibile, i dati
in sospeso vengono svuotati nei cicli successivi; lo stato preserva inoltre evidenza di eventuali perdite.

### Lettura separata di connessione, backlog e consegna {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e i dettagli del nodo nella Console utilizzano la stessa interpretazione
tramite il punto di ingresso compatibile con il browser `@omnitron-dev/omnitron/sync-reading`:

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

Un canale RPC connesso dimostra la raggiungibilità, non la replicazione. È necessario uno stato
aggiornato prima che il master segnali l'avanzamento. Una coda vuota è svuotata; una conferma
recente con una coda giovane indica che sta tenendo il passo. Dati in sospeso vecchi indicano che sta recuperando,
e una coda senza una conferma recente è in ritardo. Le durate sono misurate
sul nodo sorgente in modo che il disallineamento degli orologi dell'host non generi ritardi fittizi.

I nuovi nodi riportano i byte esatti del payload UTF-8. `bufferSize` copre i payload in sospeso;
`retainedBufferSize` include anche le voci rilasciate in attesa di retention. Nessuno dei due
corrisponde alla dimensione su filesystem di SQLite, dei suoi indici o del WAL. Un singleton mantenuto da
trigger transazionali insieme a ricerche indicizzate fornisce lo stato senza scansionare
l'intera coda a ogni polling. Gli schemi legacy usano un fallback misurato.

L'oggetto facoltativo `evidence` sopravvive alla sostituzione del demone e alla normale retention:

| Campo | Significato |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Ambito dello storico registrato; non viene dedotta alcuna garanzia per i dati precedenti |
| `producedThrough` | Sequenza locale più alta generata in questo buffer |
| `releasedThrough` | Sequenza contigua non più in sospeso; può includere scarti o espulsioni |
| `committedThrough` | Ricevute contigue durevoli dei payload a partire da `firstTrackedId`; si ferma a una voce in sospeso, non verificata o persa |
| `committedRows` | Voci confermate da un commit iniziale nel database o da una successiva riconciliazione vincolata al payload |
| `discardedRows` | Voci rifiutate permanentemente rilasciate dopo aver registrato il rifiuto |
| `unverifiedRows` | Voci rilasciate prive di prova durevole del payload |
| `evictedRows` | Voci non consegnate rimosse dai limiti locali del buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamp persistenti per i commit confermati e le perdite note |
| `reconciliation` | Valori successivi di `verifiedRows`, `restoredRows`, `lastReconciledAt` e ambito della prova (`master` o `source`) |

Un conteggio `unverifiedRows` pari a zero copre questa epoca registrata a partire da `firstTrackedId`.
Le righe memorizzate nel buffer più vecchie possono avere `syncOutcome = NULL` perché il loro ricevitore precede
il tracciamento delle ricevute. Tale assenza non dimostra né persistenza né perdita;
si trovano al di fuori di questa frontiera di riconciliazione e non vengono certificate silenziosamente.

Questi campi di sequenza sono stringhe, preservando la precisione intera. La frontiera
precedente alla prima voce tracciata indica che non è ancora stata dimostrata alcuna ricevuta contigua.
I contatori si applicano all'epoca di tracciamento indicata. Le perdite restano visibili anche quando la
coda diventa vuota; un riavvio o un passaggio di retention non deve cancellarle.

Il master rende persistente l'esito di ciascuna ricevuta nella stessa transazione dei relativi dati.
Una risposta persa e un batch ripetuto mantengono tale esito: uno scarto precedente non
diventa mai un duplicato confermato. Se la registrazione di uno scarto fallisce, la sorgente mantiene
quella voce in sospeso. A partire dalla migrazione `015_persistent_metrics`, le metriche vengono
scritte tramite l'adattatore PostgreSQL di Titan nella stessa transazione. Le ricevute andate a buon fine
dimostrano quindi il commit sia del payload sia della sua voce nel registro. Il
timestamp originale della misurazione e il nodo sorgente autenticato vengono preservati.

Sui demoni slave aggiornati, l'adattatore SQLite di Titan scrive lo storico dei grafici e
l'outbox di replicazione in un'unica transazione. Una scrittura dell'outbox non riuscita annulla entrambe le operazioni;
i nuovi tentativi con gli stessi ID campione non accodano duplicati. Questo sostituisce il
watermark di polling che poteva saltare campioni in ritardo. La retention dei grafici non rimuove mai
le voci dell'outbox non consegnate.

I valori storici di `unverifiedRows` non vengono promossi automaticamente da un aggiornamento. Una precedente
destinazione in memoria potrebbe aver ricevuto valori senza rendere persistenti i relativi campioni
originali. I nodi più vecchi possono ricevere immediatamente nuove ricevute durevoli, ma necessitano del proprio
aggiornamento del backend per ottenere l'outbox locale atomico. I limiti del buffer e i contatori delle perdite note
continuano ad applicarsi; consulta la [diagnostica di persistenza delle metriche](./observability.md#metric-persistence-and-confirmation).

### Riconciliazione delle ricevute storiche delle metriche {#reconcile-historical-metric-receipts}

Usa `omnitron --json node reconcile <node>` per ispezionare le voci delle metriche conservate e
rilasciate. Aggiungi `--restore` quando intendi riparare lo storico identificato.
Le pagine sono limitate per numero di voci e byte, fissano l'epoca e la frontiera della sorgente e restituiscono
un cursore keyset. La raccolta normale e la replicazione continuano in modo indipendente.

Un campione corrisponde solo quando il nome della metrica, l'applicazione, il nodo sorgente, le etichette,
il timestamp originale e il valore coincidono. I grafici ricampionati non sono campioni sorgente esatti.
Il riutilizzo di un'identità con contenuto diverso fa fallire la transazione. Lo storico mancante
viene ripristinato usando la stessa identità stabile del campione e lo stesso adattatore PostgreSQL di Titan della
normale acquisizione. Il ripristino di un vecchio punto non sostituisce l'ultimo valore del gauge.

Il journal `sync_reconciliations` del master registra una nuova prova `present` o `restored`,
l'hash del payload, l'identità del campione, l'epoca della sorgente, l'esito originale nel registro,
l'ID della ricevuta e l'orario di verifica. I campioni ripristinati, le prove e i contatori riepilogativi
eseguono il commit insieme. L'attestazione originale `sync_ingested` viene preservata: una riparazione odierna
non dimostra che il ricevitore legacy abbia eseguito il commit dei dati alla consegna originale.

Sulla sorgente, la prova deve corrispondere al payload immutabile ancora conservato e all'epoca.
Il suo journal, il decremento di `unverifiedRows` e l'incremento di `committedRows`
eseguono il commit in un'unica transazione SQLite WAL/FULL. La conferma riserva il
writer SQLite prima di leggere lo snapshot della sorgente, in modo che l'acquisizione live concorrente
non possa invalidare una promozione differita da lettura a scrittura. I campi originali `syncOutcome` e `syncedAt`
restano invariati. Pagine ripetute e risposte perse non possono conteggiare o ripristinare una voce
due volte. Riprova lo stesso cursore dopo un errore; non è necessario alcun reset della coda o ripristino del database. Altre categorie, payload eliminati, voci rifiutate, contenuti in conflitto
e un'altra epoca non possono essere certificati tramite questo percorso di recupero delle metriche.

Il journal facoltativo dispone di una propria cronologia `sync_reconciliation_migrations` con checksum,
che utilizza il runner di migrazione pubblico di Omnitron tramite Titan/Kysera. Aggiunge
due tabelle e lascia invariato il registro principale. Un worker verificato compilato con lo
stesso codice può riconciliare un nodo più vecchio insieme al demone in esecuzione, senza
modificare la proprietà dell'applicazione o le unit di servizio. Fissa la versione e verifica il worker, usa
le dipendenze native esistenti del nodo e prova prima a riaprire il suo database con il
runtime più vecchio. La CLI normale utilizza RPC e non installa mai un worker implicitamente.

Il ripristino rispetta `monitoring.metrics.historyMaxAge`; i dati già confermati e mancanti
dopo la retention non vengono riportati in vita silenziosamente. Una prova registra un commit passato, non
una conservazione indefinita del payload né la disponibilità di repliche o backup. I journal delle prove conservano
hash e identità indipendentemente dalla retention dei grafici e delle code, senza payload
completi. Finché permane qualsiasi lacuna storica irrisolta o perdita registrata, la
frontiera contigua è conservativa e può restare al proprio limite precedente. Essa
avanza oltre tale incertezza solo quando tutte le lacune sono risolte e non rimane alcuna perdita
nota. CLI e Console distinguono i conteggi verificati/ripristinati dallo storico
irrisolto; un journal delle prove illeggibile rimane un errore diagnostico esplicito.

### Cronologia precedente alle ricevute di consegna {#history-before-delivery-receipts}

I dati precedenti a `firstTrackedId` non dispongono di una prova durevole di consegna originale. Il normale comando `node reconcile` rimane deliberatamente all'interno della frontiera tracciata. Un audit separato della cronologia conservata può stabilire cosa esiste attualmente senza riscrivere le attestazioni originali né arretrare tale frontiera.

Seguire quest'ordine durante il recupero della cronologia legacy:

1. Preservare snapshot SQLite coerenti sui rispettivi nodi di origine prima che la conservazione della coda rimuova ulteriori prove. Inventariare gli snapshot più vecchi e i backup PostgreSQL; escludere i database di validazione e i record sintetici di smoke-test.
2. Verificare le identità di origine sovrapposte confrontandone il contenuto completo. Unire gli snapshot ripetuti tramite la sequenza di buffer originale o l'UUID del log. Registrare gli hash dei file sorgente, i limiti temporali esatti, il conteggio delle righe ed eventuali intervalli di sequenza mancanti.
3. Ispezionare pagine delimitate rispetto alla destinazione. Una metrica deve corrispondere al nome, al valore, al timestamp e alle etichette normalizzate originali. Un gauge ricampionato non è una misurazione originale. I vecchi log SQLite conservavano i millisecondi anziché la sequenza trasmessa in microsecondi: eseguire il confronto alla precisione conservata, includendo tutti i campi strutturati e il numero di record uguali.
4. Ripristinare solo i record idonei mancanti. `reconcileHistoryPage` utilizza l'adapter di transazione PostgreSQL di Titan; payload, prove di pagina e contatori di avanzamento vengono confermati insieme con impostazioni PostgreSQL durevoli. Mantenere espliciti nel worker di manutenzione revisionato il trasporto autenticato, il runtime nativo e i budget di memoria/pagina. Il daemon non ne installa né ne esegue mai uno implicitamente.
5. Ripetere un confronto dei contenuti in sola lettura dopo il ripristino. Preservare gli snapshot e il report di audit, includendo eventuali intervalli non risolti o limitazioni di precisione.

I file raw possono fornire eventi aggiuntivi assenti dagli snapshot del database. Preservare i file originali sul relativo host, includendo un intervallo di byte fisso per i file attivi. Importare solo record con un timestamp assoluto affidabile e un'identità di evento univoca. Verificare sia il contenuto strutturato completo sia l'orario e il messaggio dell'evento esistente prima dell'inserimento: una mancata corrispondenza nei metadati costituisce un caso esplicito non risolto, non un'autorizzazione ad aggiungere un duplicato o a sovrascrivere la vecchia riga. Mantenere archiviate le righe prive di data e i record multiriga incompleti; il conteggio delle righe fisiche non equivale al conteggio degli eventi persi.

Una collisione di orario/messaggio può essere risolta solo con prove di identità aggiuntive. Ad esempio, due record di ciclo di vita adiacenti possono indicare valori `workerId` diversi nello stesso millisecondo. Confrontare le righe originali, i relativi hash e tutti i campi archiviati prima di trattarli come due eventi distinti. Un valore di metadati diverso da solo non stabilisce se l'evento sia mancante o se lo stesso evento sia stato trasformato.

Registrare un recupero revisionato come nuovo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (da `historyGapDigest`), `evidenceDigest` e una concisa `explanation`. Il riferimento deve corrispondere a una sorgente già verificata sullo stesso nodo e nella stessa categoria, con un conteggio di lacune noto e positivo uguale al conteggio atteso della nuova sorgente. Il manifest originale e le prove di pagina rimangono invariati. Conteggi sconosciuti, impronte modificate, recuperi concorrenti e record scaduti non possono chiudere una lacuna. Solo la transazione finale con tutte le righe attese e la catena di hash corretta espone la prova di recupero separata. Si tratta di operazioni di manutenzione revisionate, non di una nuova RPC che accetta flag di risoluzione arbitrari.

`sync_history_sources` memorizza manifest immutabili e avanzamento; `sync_history_pages` memorizza hash di pagina ordinati e risultati di commit. La loro cronologia di migrazione separata con checksum utilizza il runner Omnitron/Titan/Kysera. Le pagine formano una catena di hash il cui digest finale e conteggio totale delle righe devono corrispondere al manifest della sorgente. Una risposta persa può riprodurre la stessa pagina; dati modificati, una catena interrotta o un'identità in conflitto fanno fallire la transazione. Un'importazione parziale rimane esplicitamente parziale. L'ingestione normale, i gauge live, i contatori di sorgente e la titolarità delle applicazioni non vengono interessati.

Ispezionare la copertura con `omnitron node check <node>` o espandere **Cronologia precedente alle ricevute · copertura e lacune** nella diagnostica del nodo nella Console. Entrambi leggono lo stesso DTO `history`: limiti temporali della sorgente, righe verificate/attese, conteggi presenti/ripristinati, orario di verifica, precisione del timestamp conservato e lacune esplicite. Una lacuna recuperata mostra la propria spiegazione, l'orario di verifica e l'ID sorgente separato sotto `resolved`; le lacune non risolte rimangono visibili. Un intervallo sorgente verificato non certifica la cronologia precedente. Un numero sconosciuto di righe mancanti rimane sconosciuto; una coda vuota non può trasformarlo in zero.

Rispettare la policy di conservazione configurata durante il ripristino. Il recupero delle metriche rifiuta i punti oltre il proprio orizzonte storico. I log mancanti al di fuori dell'orizzonte dei log selezionato vengono conteggiati come `expiredRows` e rimangono negli archivi sorgente preservati; non vengono reinseriti solo per essere nuovamente eliminati. Le prove di commit descrivono un audit in un determinato momento, non la conservazione permanente di ogni payload. I backup del database possono provare in modo indipendente gli UUID dei log esistenti e il loro contenuto completo senza creare una seconda copia nella tabella live.

### Bundle nativi riproducibili per i nodi {#reproducible-native-node-bundles}

Preparare gli aggiornamenti del daemon nativo accanto alla versione in esecuzione. Un bundle che include `package-lock.json` viene installato con `npm ci --omit=dev`; l'installer rifiuta qualsiasi modifica a tale file di lock prima di pubblicare la directory candidata. I bundle più vecchi privi di lock mantengono il proprio percorso di installazione, ma le versioni delle relative dipendenze transitive non sono bloccate. Includere e validare un file di lock quando si prepara un rollout ripetibile sulla flotta.

Installazione e attivazione sono fasi separate. L'installazione verifica l'hash dell'archivio, esegue l'installazione in una nuova directory adiacente, esegue la relativa CLI e registra l'albero delle dipendenze risultante. Il riutilizzo di tale versione verifica la sua ricevuta di installazione completa. Non ripara sul posto una release in esecuzione. Le dipendenze native devono essere compilate e testate rispetto al sistema operativo, all'architettura e al runtime Node di destinazione; un runtime congelato su macOS non è un bundle Linux.

Un daemon che possiede ancora processi applicativi richiede un riavvio controllato per un aggiornamento completo del nodo. Acquisire prima l'inventario esatto delle applicazioni in esecuzione e arrestate, la policy di avvio del progetto, la versione corrente del framework, la service unit, lo stato privato e la coda di replica. Ogni applicazione deve dichiarare se le proprie dipendenze sono indipendenti oppure fornire un contratto reversibile di binding al framework. Verificare su copie isolate sia il binding candidato sia il ripristino del binding precedente prima della manutenzione. Preservare release applicative, credenziali e dati durante il rollback; non ripristinare mai un vecchio database di replica sopra voci raccolte dopo il backup.

Prima dell'attivazione, Omnitron legge le dichiarazioni di bootstrap su disco delle applicazioni precedentemente online utilizzando il reader isolato del candidato, l'eseguibile Node in servizio, gli argomenti di preload, la directory di lavoro e l'ambiente privato. Una lettura fallita rifiuta la transizione prima che qualsiasi processo venga arrestato o che qualsiasi dipendenza venga riassociata; CLI e Console ricevono lo stesso errore di aggiornamento. L'ambiente rimane sul nodo e non viene scritto nell'inventario né nelle ricevute di recupero. I percorsi di bootstrap identici vengono verificati una sola volta, le applicazioni offline non vengono importate e le applicazioni classiche rimangono coperte dai rispettivi contratti di binding e health. La lettura ha una scadenza totale di due minuti. Ciò valida il loader rispetto ai binding correnti delle applicazioni; non sostituisce il test dei binding candidati su copie isolate.

La lettura di una dichiarazione non importa ogni modulo worker. Prima di commutare un runtime applicativo isolato o vincolato, verificarne il grafo fisico completo delle dipendenze npm, nonché gli hash dei pacchetti e gli addon nativi. Una dipendenza dichiarata come `process`, `buffer` o `events` è un pacchetto npm anche se Node dispone di un modulo builtin con lo stesso nome; un manifest che sostituisce il builtin può superare un controllo dell'hash ma fallire su un'importazione come `process/`. Conservare il verificatore e lo snapshot delle dipendenze di ogni registrazione insieme ai relativi artefatti e rifiutare gli snapshot incompleti prima di arrestare le applicazioni.

Aggiornare un nodo alla volta. Verificare lo stato di salute, l'autenticazione RPC e l'avanzamento della replica di ogni applicazione precedentemente in esecuzione prima di passare al nodo successivo. Un daemon in esecuzione da solo non soddisfa questo controllo. Il [flusso di lavoro per il passaggio di consegne del backend](./backend-handoff.md) diventa disponibile solo dopo una transizione del proprietario residente preparata separatamente; un normale aggiornamento del bundle non modifica silenziosamente la titolarità dei processi né l'account di sistema.

### Aggiornamenti progressivi e sostituzione del database {#rolling-upgrades-and-database-replacement}

Aggiornare il master e i nodi in modo indipendente. I nuovi master allegano una ricevuta con versione contenente `committedIds` e `discardedIds`; i vecchi nodi ignorano il campo aggiuntivo. I nuovi nodi accettano ancora le vecchie conferme, registrandole come non verificate. Un worker che esegue solo push verso un ricevitore personalizzato deve supportare il pull autenticato prima di aggiornare il proprio controller. Verificare uno stato mesh aggiornato e una nuova ricevuta prima di far avanzare il rollout.

Gli ID in sospeso esistenti rimangono invariati durante la migrazione SQLite. Le voci aggiunte successivamente utilizzano in trasmissione un'epoca di buffer casuale persistente e una sequenza. Un nuovo database locale non può quindi entrare in collisione con gli ID del database precedente nel registro del master. Una ricevuta proveniente da un'altra epoca viene rifiutata. Il ripristino di uno snapshot del database non equivale alla creazione di un nuovo database: ripristinare l'intero stato insieme e coordinare il replay con il master. Non copiare tabelle né reimpostare sequenze manualmente.

Le prove SQLite utilizzano il runner pubblico delle migrazioni di Omnitron, supportato da Titan e Kysera. Le modifiche allo schema e la cronologia delle migrazioni vengono confermate insieme. La migrazione è additiva e non prevede un rollback automatico distruttivo. I master più vecchi possono confermare nuovi batch dei nodi, ma le relative ricevute rimangono non verificate. Dopo che un nodo inizia a emettere ID qualificati dall'epoca, il downgrade del relativo binario richiede un piano di compatibilità esplicito: un producer più vecchio tornerebbe a ID numerici e potrebbe inviare nuovamente una voce in sospeso sotto una diversa chiave di registro. I controlli di compatibilità del backend coprono sia i registri delle migrazioni del master sia quelli del nodo locale. La migrazione del master `014_replication_receipts` contrassegna gli esiti storici come non verificati perché gli scarti precedenti non possono essere dedotti in modo affidabile. Il registro di deduplicazione ha una finestra di conservazione; non è un archivio exactly-once illimitato.

## Distribuire un aggiornamento di sistema Linux {#linux-system-delivery}

Un host Linux registrato può ricevere un operatore qualificato e un piano host
mentre i suoi servizi correnti continuano a funzionare. Tratta la consegna e l'attivazione come
approvazioni separate. Utilizza un account amministratore e conserva gli ID
inbox, i digest dei manifest e le revisioni originali per ciascun host.

| Fase | Comando | Evidenze da conservare |
| --- | --- | --- |
| Identificare l'host | `omnitron fleet rollout delivery-recipient <node>` | Registrazione amministrativa fissata. Legge il record del controller senza contattare il nodo. |
| Ammettere l'archivio del ricevitore | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisione del catalogo locale dell'archivio originale e prova di qualificazione indipendente. |
| Associare il ricevitore | `omnitron fleet rollout import-receiver <binding>` | ID inbox locale e manifest per il destinatario selezionato. |
| Installare il ricevitore | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` restituisce un digest. `install` e `inspect` richiedono tale digest e il manifest originale. L'installazione lascia invariata la selezione runtime. |
| Importare un operatore o un piano | `omnitron fleet rollout delivery-import <binding>` | Una inbox locale e un manifest separati per ciascuna consegna. |
| Consegnare gli input | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserva il digest del destinatario ottenuto da `review`. Usalo per `operator` o `plan` e successivamente per `inbox-status` o `inspect`. |
| Verificare il passaggio | `omnitron fleet rollout system-transition prepare <inboxId>` | Usa la inbox del **plan**, il relativo manifest, la revisione del destinatario e la revisione della selezione nativa. Controlla gli stack restituiti e i conteggi di applicazioni e container prima di approvare. |

Questi sono i nomi dei comandi. Usa `--help` della CLI fissata per gli input richiesti.
Solo `apply` della transizione può richiedere il passaggio revisionato. Sia `apply`
che `recover` richiedono il digest di preparazione originale in `--review`, oltre
al digest del destinatario in `--recipient-review`.

**Se una risposta va persa**, mantieni la stessa inbox. Per l'installazione di un ricevitore, usa
`receiver inspect`. Per la consegna passiva, confronta `delivery inbox-status`
con `delivery inspect`. Per una transizione, controlla le ricevute originali dell'istanza e
dell'operatore prima di valutare il ripristino. L'invio di un'altra richiesta apply
può interrompere un passaggio già in corso.

### Dove interviene l'host {#linux-host-operations}

Sul destinatario, `omnitron service system-delivery` verifica l'endpoint
registrato, l'account e l'istanza fisica prima di ricevere i file.
`omnitron service system-transition` supervisiona una transizione revisionata di una coppia
systemd. La riconciliazione lato host può ispezionare un'operazione interrotta.
L'avvio in avanti dopo una sostituzione esterna richiede un digest `review-forward`
separato. `omnitron service system-transition-worker` è un worker nascosto
avviato dal meccanismo di transizione. Non invocarlo manualmente.

Consulta la [guida all'aggiornamento host 0.4.43](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)
per gli input di qualificazione, le condizioni di ammissione e le procedure di ripristino.

## Pattern multi-regione {#multi-region-patterns}

Utilizza un ID cluster e un database di autorità distinti per ogni regione indipendente. Un
singolo control plane multi-regione richiede che ogni partecipante raggiunga lo stesso
primario scrivibile entro il proprio budget di lease. I nodi amministrati in modo indipendente possono
utilizzare l'inventario fleet e la replica senza aderire a un cluster.

## Perdita di connettività e failover del database {#connectivity-loss-and-database-failover}

Un controller partizionato perde la propria autorità utilizzabile quando il rinnovo fallisce o la
scadenza locale viene superata. Un worker che non riesce a leggere il primario autorevole
rifiuta un nuovo effetto di arresto. Uno standby leggibile non può autorizzare un arresto.
Dopo un ripristino del database, confronta la cronologia dei lease ripristinata con le epoche
accettate dai destinatari. Un'epoca precedente o un'incarnazione in conflitto alla stessa
epoca richiede una riconciliazione. Mantieni i proprietari delle applicazioni esistenti e ispeziona
le ricevute dei nodi prima di ritentare un'operazione parziale.

## Operazioni {#operations}

| Obiettivo | Comando |
| ---- | ------- |
| Verificare lo stato del cluster | `omnitron cluster status` |
| Rilasciare la leadership corrente (amministratore) | `omnitron cluster step-down` |
| Registrare un nodo | `omnitron node add --name N --host H ...` |
| Verificare tutti i nodi | `omnitron node check` |
| Drenare un nodo | `omnitron --json` quindi `OmnitronFleet.drainNode` (nessuna scorciatoia CLI al momento) |
| Connettività per singolo nodo | `omnitron node check <id>` |
| Test di consegna degli avvisi | `omnitron node alert-drill <node> [--reconnect]` |
| Riconciliare le metriche dei worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stato della fleet | `omnitron fleet status` |
| Salute della fleet | `omnitron fleet health` |
| Metriche della fleet | `omnitron fleet metrics` |

## Anti-pattern {#anti-patterns}

- **Considerare un leader osservato come autorizzazione per un effetto successivo.** Richiedi
  un'epoca corrente nella transazione del database o presso il destinatario remoto.
- **Database indipendenti per controller nello stesso namespace di coordinamento.** Tutti
  i contendenti devono utilizzare un'unica autorità scrivibile il cui ripristino preservi le epoche.
- **Mescolare il voto peer legacy con i lease PostgreSQL.** Fai transitare tutti i partecipanti
  abilitati tramite un piano revisionato prima di ammettere lavoro coordinato.
- **Eliminare le righe di lease scadute.** Questo azzera le epoche di fencing; rilascia la proprietà
  senza eliminarne la cronologia.
- **Attese illimitate su pool o lock.** Configura scadenze finite per l'acquisizione dal pool;
  le operazioni di lease limitano già gli statement SQL e le attese sui lock.
- **Trattare `OmnitronSync` come un RPC a bassa latenza.** È una replica in batch
  con una cadenza nominale di pull dal master di 15 s. Per il coordinamento in tempo reale
  tra daemon, utilizza RPC diretto verso il servizio pertinente.
- **Modificare il file `data/daemon-state.db` di uno slave aspettandosi che si propaghi.**
  Gli slave dipendono dalla configurazione del master. Le modifiche vengono sovrascritte alla
  sincronizzazione successiva.

## Vedi anche {#see-also}

- [Architettura](./architecture.md#cluster-subsystem) — dove si colloca
  il cluster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Riferimento ai servizi](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campi di configurazione del cluster
