---
sidebar_position: 9
id: "it/omnitron/cluster"
slug: "/it/docs/omnitron/cluster"
title: "Cluster e fleet"
description: "Omnitron multi-nodo — elezione del leader, replica dello stato, operazioni di fleet."
locale: "it"
canonicalId: "omnitron/cluster"
canonicalSha256: "791bfb0bd6b2294b"
---

# Cluster e fleet {#cluster-fleet}

Quando esegui Omnitron su più di un nodo, due sottosistemi li coordinano:
**cluster** (elezione del leader, coerenza del control plane) e **fleet**
(inventario dei nodi, query tra nodi).

Questa pagina tratta entrambi. Gli operatori con un singolo nodo possono
saltarla — nulla di tutto ciò viene eseguito senza `cluster.enabled: true` o
nodi fleet registrati.

Verificato rispetto a `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Per un'introduzione visiva alla terminologia di owner, guardian, topologia dei
nodi e Console, inizia dalla [guida all'architettura](./architecture.md).

## Due ruoli, due livelli {#two-roles-two-layers}

| Livello | Concetto | ID servizio |
| ------- | -------- | ----------- |
| Cluster | Leader / follower tra un piccolo insieme di daemon | `OmnitronCluster` |
| Fleet | Inventario dei nodi, operazioni di fleet tra nodi | `OmnitronFleet`, `OmnitronNodes` |
| Sincronizzazione dello stato | Replica batch da daemon a daemon | `OmnitronSync` |

Un daemon con `role: master` costituisce il control plane. Un daemon con
`role: slave` viene eseguito in modo autonomo e si sincronizza verso il master
tramite `OmnitronSync`. Il coordinamento opzionale del cluster osserva l'attuale
titolare del lease sul database tramite `OmnitronCluster`; non trasferisce
automaticamente la proprietà delle applicazioni.

## Quando usare cosa {#when-to-use-what}

| Configurazione | Cosa usare |
| -------------- | ---------- |
| Macchina singola, nessuna HA richiesta | Nessuno dei due — `role: master` predefinito, nessun cluster |
| Più macchine, nessun concetto di leader (ogni daemon è indipendente) | Fleet — registra i nodi ed esegui query su tutti |
| Più controller che richiedono un'osservazione condivisa dell'autorità | Coordinamento opzionale tramite lease PostgreSQL; gli effetti esterni richiedono comunque il fencing sul destinatario |
| Multi-region con nodi edge autonomi sincronizzati verso un master centrale | Fleet + pattern di ruoli master-slave (nessun cluster necessario) |

## Coordinamento autorevole basato su PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` utilizza ora il provider opzionale
`@omnitron-dev/titan-database/coordination`. Una riga in
`titan_database_leases` registra l'identità del controller, una nuova
incarnazione per ogni ciclo di vita del processo, un'epoca decimale persistente
e la scadenza misurata da PostgreSQL. La migrazione `016_cluster_lease` crea
questa tabella tramite la facade di migrazione di Omnitron. Il provider non
crea tabelle durante l'avvio.

Questo sostituisce la precedente implementazione basata sull'elezione tra peer.
`requestVote` e `leaderHeartbeat` non sono più metodi RPC. Un chiamante remoto
non può annunciarsi come leader, modificare un term o bloccare le elezioni.
Tutti i restanti metodi RPC del cluster richiedono un'autorità autenticata.

L'acquisizione e il rinnovo effettuano il commit in modo sincrono. I contendenti
si serializzano sulla stessa riga del database; il rilascio di un lease preserva
l'epoca anziché eliminarla. Un nuovo owner riceve un'epoca più alta. Una
concessione scaduta non può essere rinnovata e un vecchio owner non può
rilasciare il lease del proprio successore. Le stringhe decimali preservano le
epoche oltre l'intervallo degli interi sicuri di JavaScript.

PostgreSQL fornisce [inserimento con gestione dei conflitti](https://www.postgresql.org/docs/current/sql-insert.html),
[blocco a livello di riga](https://www.postgresql.org/docs/current/explicit-locking.html) e
[clock del database](https://www.postgresql.org/docs/current/functions-datetime.html).
Tutti i contendenti devono utilizzare lo stesso database scrivibile. La sua
policy di ripristino/failover deve preservare le epoche di cui è stato
effettuato il commit. Si tratta di un coordinamento basato su database, non di
un quorum Raft indipendente o di un log dei comandi di Omnitron replicato.

### Autorità e fencing degli effetti {#authority-and-effect-fencing}

Un worker accetta l'arresto di uno stack gestito solo dopo aver verificato la
firma Ed25519 del controller e aver letto il lease corrente sul primario
PostgreSQL scrivibile. Il piano firmato vincola il cluster e il nodo registrati,
il progetto e lo stack sorgente, la revisione dell'owner, le generazioni delle
applicazioni, gli ID immutabili dei container e la scadenza. Il worker memorizza
l'epoca più alta accettata nel proprio stato persistente. Verifica nuovamente
l'autorità tra l'arresto dell'applicazione, la dismissione dell'infrastruttura e
la rimozione dei container. La perdita di un lease può lasciare un arresto
parziale. Ispeziona l'esito per singolo nodo e ottieni un nuovo piano dal leader
corrente prima di continuare. Il lavoro ammesso prima di un trasferimento può
completarsi. Un nodo irraggiungibile rimane non confermato.

Usa `PostgresLeaseStore.withLease` per gli effetti all'interno della stessa
transazione PostgreSQL. Il protocollo del destinatario supporta `stack.stop` e
`stack.resume-installed`. Il ripristino vincola l'ultimo arresto del nodo, le
generazioni delle applicazioni, la release conservata, la configurazione di avvio
e il posizionamento a una nuova operazione firmata. Ogni nodo verifica il lease
attivo prima di aprire il proprio owner e prima di inviare ciascun avvio. Un
avvio già ammesso può terminare attraverso un trasferimento di leadership. Gli
avvii successivi richiedono l'autorità corrente. Un piano di ripristino ha una
finestra di ammissione di cinque minuti. I nuovi deployment e il provisioning
dell'infrastruttura richiedono adapter destinatari separati. Vedi
[Riprendere le applicazioni installate](./projects.md#resume-installed-applications).
Il failover stateful richiede inoltre un fence applicato dal servizio dati. Vedi
i [requisiti di rilascio](./release-readiness.md).

Il controller delimita la validità locale a partire da **prima** della propria
richiesta al database, utilizzando il tempo monotonico e un controllo di
scadenza sull'orologio di sistema per gestire la sospensione dell'host. Una
risposta ritardata non può avviare un nuovo ciclo di durata completo. Un errore
del database, un rinnovo perso o una conferma scaduta rendono il controller un
follower. Le richieste in sospeso non possono riattivarlo dopo uno spegnimento
o un passaggio a follower richiesto dall'operatore.

### Registrazione di un controller o di un worker {#enroll-a-controller-or-worker}

Applica la migrazione di Omnitron `016_cluster_lease` al database condiviso per
l'autorità. Configura l'ambiente del servizio daemon con
`OMNITRON_CLUSTER_DATABASE_URL`. Concedi ai controller i permessi `SELECT`,
`INSERT` e `UPDATE` su `titan_database_leases`. Ai worker occorre solo
`SELECT`. Le connessioni remote richiedono `sslmode=verify-full`. Adotta una
policy di failover del database che preservi le scritture dei lease confermate.

Imposta i seguenti campi nel file privato `$OMNITRON_HOME/config.json`
dell'istanza. Usa lo stesso ID di cluster tra tutti i partecipanti e un ID
destinatario univoco e stabile per ogni installazione. Fissa il `nodeId`
corrispondente di ciascun target nella relativa topologia dello stack.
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

I due campi temporali sono opzionali. Ogni lease deve coprire almeno tre
intervalli di heartbeat. I controller necessitano anche di un'identità fleet
locale per l'elezione. La registrazione persistente di un worker rifiuta una
configurazione mancante o un'identità diversa al riavvio. Le normali fleet con
un singolo controller possono utilizzare la modalità disabilitata predefinita.

## Servizio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metodo | Autorizzazione | Effetto |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin o servizio del control plane | Coordinamento, motivo dell'autorità, epoca, leader osservato e validità residua del lease |
| `stepDown()` | administrator | Degrada localmente, rilascia questa epoca e attendi un intervallo di lease prima di competere nuovamente |
| `isLeader()` | viewer/operator/admin o servizio del control plane | Indica se questo controller dispone attualmente di una concessione valida e confermata |

```bash
omnitron cluster status
omnitron cluster step-down
```

Lo stato include `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e le
operazioni sul destinatario supportate da questo backend in `fencedOperations`.
Usa `omnitron --json cluster status` nell'automazione. `participant` distingue
tra un controller, un worker registrato e un daemon autonomo. I worker riportano
la propria identità registrata. Un peer legacy privo del servizio di diagnostica
restituisce una partecipazione sconosciuta e un codice di uscita CLI diverso da
zero. Il controllo preliminare di ripristino verifica separatamente le capacità
del proprietario del processo e le evidenze conservate. `term` è una stringa
decimale dell'epoca, oppure `null` quando non è stata osservata alcuna autorità.
Un'osservazione scaduta non ha un `leaderId`. Il precedente campo `votedFor` è
stato rimosso. La CLI riporta le stesse informazioni su autorità e motivazioni
restituite alla diagnostica dei nodi della Console.

Se non è possibile confermare il rilascio di un lease, il passaggio a follower
segnala un errore; il controller locale rimane degradato e il lease sul
database scade normalmente. Non dichiara mai che un altro controller sia già
subentrato. Anche lo spegnimento del processo invalida i risultati in sospeso di
acquisizione/rinnovo prima di rilasciare l'autorità.

### Confine di aggiornamento {#upgrade-boundary}

Prepara l'espansione additiva dello schema e conserva un artefatto di rollback
verificato prima di sostituire un backend. I processi master/slave esistenti non
richiedono l'abilitazione del coordinamento del cluster. Non mescolare
controller con elezione tra peer legacy e controller basati su lease in un
control plane abilitato: disabilita l'elezione legacy su tutti i relativi
partecipanti prima di ammettere la nuova modalità di coordinamento. Questa
modifica da sola non trasferisce i carichi di lavoro in esecuzione né dimostra
la sicurezza di un failover stateful.

## Sincronizzazione della configurazione — `ConfigSyncService` {#config-sync--configsyncservice}

Il daemon crea un tracker degli hash di configurazione quando l'avvio del
cluster ha successo su un controller. Il tracker espone helper di confronto e
sincronizzazione. La distribuzione automatica dei file dell'ecosistema tra i
controller non è collegata all'avvio del daemon. Esegui il provisioning delle
dichiarazioni revisionate su ciascun controller in modo indipendente.

## Servizio RPC `OmnitronFleet` — inventario dei nodi {#omnitronfleet-rpc-service--node-inventory}

Distinto dai cluster. Una fleet è un qualsiasi insieme di nodi registrati; non
richiede l'elezione del leader.

| Metodo | Autorizzazione | Effetto |
| ------ | -------------- | ------- |
| `listNodes()` | viewer | Tutti i nodi registrati nella fleet |
| `getNode({nodeId})` | viewer | Un singolo nodo per ID |
| `getSummary()` | viewer | Stato di salute aggregato, conteggi |
| `registerNode(registration)` | operator | Aggiungi un nodo alla fleet |
| `removeNode({nodeId})` | operator | Rimuovi |
| `setRole({nodeId, role})` | operator | Promuovi / degrada |
| `drainNode({nodeId})` | operator | Imposta un blocco di posizionamento sull'endpoint (`{ success, drainRevision }`); i processi in esecuzione restano attivi |
| `resumeNode({nodeId, drainRevision})` | operator | Rimuovi il blocco di posizionamento quando l'heartbeat del nodo è recente (`<= 30s`) e `drainRevision` corrisponde |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Rimuovi il blocco di posizionamento su un nodo offline e contrassegnalo come offline |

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

`FleetSummary` segnala anche `drainingNodes` insieme ai conteggi online/offline.
Il draining imposta un blocco di ammissione su quell'esatto endpoint (`host`
senza distinzione tra maiuscole e minuscole + `port`), in modo che i nuovi
posizionamenti lo saltino mentre i carichi di lavoro in esecuzione restano
online finché non vengono migrati o arrestati esplicitamente.

### Liveness della fleet {#fleet-liveness}

Lo scheduler master aggiorna la propria riga registrata all'intervallo di
controllo dello stato configurato. Lo stato di salute e la connettività remoti
derivano dai controlli sui nodi registrati e dalle osservazioni autenticate della
mesh. Un chiamante non può aggiornare la liveness di un nodo arbitrario
fornendone l'ID.

La soglia di rilevamento offline della fleet è determinata da
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (`90_000 ms`
predefinito).

## `OmnitronNodes` — gestione estesa dei nodi {#omnitronnodes--extended-node-management}

Il servizio fleet contiene il registro attivo; `OmnitronNodes` contiene
l'**inventario registrato** (nodi dichiarati, credenziali SSH, storico dello
stato di salute). Si sovrappongono ma servono scopi diversi.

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

### Barre di uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` restituisce lo storico dello
stato di salute suddiviso in segmenti temporali. L'applicazione web lo utilizza
per le barre di disponibilità verdi/gialle/rosse.

| Parametro | Valore predefinito (metodo RPC) |
| --------- | ------------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min per bucket) |

Ciascun bucket riporta l'uptime di ping / omnitron come percentuale `0.0–1.0`.
(Il worker di monitoraggio dello stato del daemon mantiene una finestra di
conservazione più lunga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ma questi parametri regolano l'archiviazione dei controlli, non la
finestra predefinita di questo metodo.)

## Sincronizzazione dello stato — servizio `OmnitronSync` {#state-sync--omnitronsync-service}

Il meccanismo di replica master-slave. Gli slave raccolgono localmente
metriche, log, tracce ed eventi di avviso. Il master preleva i batch tramite la
connessione Netron autenticata ogni 15 secondi, li acquisisce, quindi conferma
gli ID accettati, duplicati o esplicitamente scartati. Le voci non riuscite restano in sospeso.

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?})` | Lato slave: preleva i dati in sospeso senza attendere la sincronizzazione periodica |
| `ackDrained({ids, receipt?})` | Rilascia atomicamente gli ID e registra l'esito confermato, scartato o non verificato |
| `getSyncStatus()` | Byte/età misurati della coda, cronologia delle ricevute durevoli, avanzamento contiguo e perdite registrate |

Per la cronologia conservata, usa `readUnverifiedMetrics` e `acknowledgeReconciliation`
tramite la [riconciliazione lato controller](#reconcile-historical-metric-receipts).
I metodi riservati alle macchine `issueAlertDrill` e `inspectAlertDrill` forniscono il
lato worker del [test di consegna degli avvisi](./observability.md#alert-drill).

### Credenziali di connessione {#connection-credentials}

Per i nodi registrati, il controller apre sempre un tunnel SSH Xec verso il demone e presenta il proprio token bearer solo al listener loopback numerico. Una porta TCP pubblica raggiungibile da sola consente esclusivamente un probe di liveness. Il dialer mesh integrato genera una credenziale `service_role` della durata di cinque minuti per ciascun nodo. Rinnova tale credenziale sullo stesso peer Netron 30 secondi prima della scadenza, accorpando le chiamate concorrenti e le letture di heartbeat. Il tunnel SSH e le operazioni in corso rimangono attivi. Il nodo verifica indipendentemente l'identità firmata e la relativa scadenza a ogni invocazione.

Il rinnovo delle credenziali ha una scadenza di dieci secondi. Un fallimento impedisce l'invio dell'operazione in attesa e avvia una riconnessione con una nuova credenziale; non riesegue alcuna mutazione applicativa. Una firma rifiutata cancella il segreto di firma del nodo memorizzato nella cache, mentre un timeout di trasporto non considera errato il segreto. Lo stato della mesh espone `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, senza materiale delle credenziali. CLI e Console distinguono un'identità scaduta da una connessione autenticata integra.

Aggiorna il master prima dei nodi quando introduci la scadenza del token per singola chiamata: i master meno recenti non possono rinnovare l'identità di un peer ammesso. Un dialer personalizzato può fornire `refreshCredential` e `expiresAt`; le credenziali non rinnovabili richiedono una nuova connessione dopo la scadenza. Una semplice connessione non autenticata può eseguire il probe di liveness ma non può replicare.

L'autenticazione mesh richiede che il demone remoto confermi un principal `service_role` con scadenza finita. Un ping dimostra la raggiungibilità. La lettura di una versione di rilascio per l'ammissione, il polling di una outbox e l'invio di comandi richiedono tutti il peer autenticato. Più ID nodo registrati che puntano allo stesso indirizzo del demone rendono tale indirizzo non disponibile per il controllo finché la registrazione non è univoca.

I deployment degli stack utilizzano lo stesso host del demone registrato, la stessa porta e l'ID nodo facoltativo della mesh. Un errore del registro o del trust-store interrompe il deployment prima dell'invio via SSH.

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

Progettato per una replica **eventually consistent**:
- Gli slave accumulano nel buffer le categorie di dati abilitate in un database SQLite locale in modalità WAL con `synchronous=FULL`. Il budget in byte configurato può rimuovere le voci non consegnate più vecchie; queste perdite vengono registrate.
- Il prelievo da parte del master riprende dopo una riconnessione autenticata; le voci non riuscite restano nel buffer.
- I tentativi di riconnessione utilizzano un backoff esponenziale; i processi applicativi continuano in modo indipendente.
- Batch idempotenti — sicuri da riprovare.
- Risoluzione dei conflitti: per la configurazione prevale il timestamp del master; i dati
  degli slave sono append-only.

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

Se il master è offline, le applicazioni sugli slave continuano in modo indipendente. La replica
conserva i dati fino al budget configurato per il buffer. Quando il master torna online, i dati
in sospeso vengono smaltiti nei cicli successivi; lo stato conserva inoltre traccia di eventuali perdite.

### Lettura separata di connessione, backlog e consegna {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e i dettagli del nodo nella Console utilizzano la stessa interpretazione
tramite l'entry point browser-safe `@omnitron-dev/omnitron/sync-reading`:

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

Un canale RPC connesso dimostra la raggiungibilità, non la replica. Prima che il master
segnali un avanzamento è necessario uno stato aggiornato. Una coda vuota è svuotata; una conferma
recente con una coda giovane indica che sta tenendo il passo. Dati in sospeso vecchi indicano che sta recuperando,
e una coda senza una conferma recente è in ritardo. Le durate sono misurate
sul nodo sorgente affinché il disallineamento degli orologi host non generi ritardi fittizi.

I nuovi nodi riportano i byte esatti del payload UTF-8. `bufferSize` copre i payload in sospeso;
`retainedBufferSize` include anche le voci rilasciate in attesa di scadenza della retention. Nessuno dei due
corrisponde alla dimensione su filesystem di SQLite, dei suoi indici o del WAL. Un singleton mantenuto tramite
trigger transazionali insieme a ricerche indicizzate fornisce lo stato senza scansionare
l'intera coda a ogni polling. Gli schemi legacy usano un fallback misurato.

L'oggetto facoltativo `evidence` sopravvive alla sostituzione del demone e alla normale retention:

| Campo | Significato |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Ambito della cronologia registrata; nessuna garanzia viene dedotta per i dati precedenti |
| `producedThrough` | Sequenza locale più alta generata in questo buffer |
| `releasedThrough` | Sequenza contigua non più in sospeso; può includere scarti o rimozioni per limite |
| `committedThrough` | Ricevute di payload durevoli contigue a partire da `firstTrackedId`; si ferma a una voce in sospeso, non verificata o persa |
| `committedRows` | Voci confermate da un commit iniziale su database o da una successiva riconciliazione vincolata al payload |
| `discardedRows` | Voci rifiutate permanentemente e rilasciate dopo aver registrato il rifiuto |
| `unverifiedRows` | Voci rilasciate prive di prova durevole del payload |
| `evictedRows` | Voci non consegnate rimosse dai limiti locali del buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamp persistenti per i commit confermati e le perdite note |
| `reconciliation` | Successivi `verifiedRows`, `restoredRows`, `lastReconciledAt` e ambito della prova (`master` o `source`) |

Un conteggio di `unverifiedRows` pari a zero copre questa epoca registrata a partire da `firstTrackedId`.
Le righe più vecchie nel buffer possono avere `syncOutcome = NULL` perché il loro ricevitore è precedente
alla contabilità delle ricevute. Tale assenza non stabilisce né la persistenza né la perdita;
sono fuori da questa frontiera di riconciliazione e non vengono certificate silenziosamente.

Questi campi di sequenza sono stringhe, preservando la precisione intera. La frontiera
prima della prima voce tracciata indica che nessuna ricevuta contigua è stata ancora dimostrata.
I contatori si applicano all'epoca di tracciamento indicata. Le perdite restano visibili anche quando la
coda diventa vuota; un riavvio o un passaggio di retention non deve cancellarle.

Il master rende persistente l'esito di ciascuna ricevuta nella stessa transazione dei relativi dati.
Una risposta persa e un batch ripetuto mantengono tale esito: uno scarto precedente non diventa mai
un duplicato confermato. Se la registrazione di uno scarto fallisce, la sorgente mantiene
tale voce in sospeso. A partire dalla migrazione `015_persistent_metrics`, le metriche vengono
scritte tramite l'adattatore PostgreSQL di Titan in quella stessa transazione. Le ricevute andate a buon fine
dimostrano quindi che sia il payload sia la relativa voce nel registro sono stati confermati. Il
timestamp originale della misurazione e il nodo sorgente autenticato vengono preservati.

Sui demoni slave aggiornati, l'adattatore SQLite di Titan scrive la cronologia dei grafici e l'outbox
di replica in un'unica transazione. Un errore nella scrittura dell'outbox annulla entrambe le operazioni;
i nuovi tentativi con gli stessi ID campione non accodano duplicati. Questo sostituisce il
watermark di polling che poteva saltare campioni in ritardo. La retention dei grafici non rimuove mai
voci non consegnate dell'outbox.

Le `unverifiedRows` storiche non vengono promosse automaticamente da un aggiornamento. Una destinazione
in-memory più vecchia potrebbe aver ricevuto valori senza rendere persistenti i relativi campioni
originali. I nodi più vecchi possono ricevere immediatamente nuove ricevute durevoli, ma necessitano del proprio
aggiornamento del backend per ottenere l'outbox locale atomica. I limiti del buffer e i contatori delle perdite note
continuano ad applicarsi; consulta la [diagnostica sulla persistenza delle metriche](./observability.md#metric-persistence-and-confirmation).

### Riconciliare le ricevute storiche delle metriche {#reconcile-historical-metric-receipts}

Usa `omnitron --json node reconcile <node>` per ispezionare le voci delle metriche
conservate e rilasciate. Aggiungi `--restore` quando intendi riparare la cronologia identificata.
Le pagine sono limitate per numero di voci e byte, fissano l'epoca/frontiera della sorgente e restituiscono
un cursore keyset. La raccolta e la replica normali continuano in modo indipendente.

Un campione corrisponde solo quando nome della metrica, applicazione, nodo sorgente, etichette,
timestamp originale e valore coincidono. I grafici ricampionati non sono campioni sorgente esatti.
Riutilizzare un'identità con contenuto diverso fa fallire la transazione. La cronologia mancante
viene ripristinata utilizzando la stessa identità stabile del campione e lo stesso adattatore PostgreSQL di Titan
della normale acquisizione. Il ripristino di un vecchio punto non sostituisce il valore gauge più recente.

Il registro `sync_reconciliations` del master registra una nuova prova `present` o `restored`,
l'hash del payload, l'identità del campione, l'epoca sorgente, l'esito originale del registro,
l'ID della ricevuta e l'ora della verifica. Campioni ripristinati, prove e contatori riepilogativi
vengono confermati insieme. L'attestazione originale `sync_ingested` viene preservata: una riparazione odierna
non dimostra che il ricevitore legacy abbia confermato i dati alla consegna originale.

Sulla sorgente, la prova deve corrispondere al payload immutabile ancora conservato e all'epoca.
Il suo registro, il decremento di `unverifiedRows` e l'incremento di `committedRows`
vengono confermati in un'unica transazione SQLite WAL/FULL. La conferma riserva il
writer SQLite prima di leggere lo snapshot della sorgente, così l'acquisizione live concorrente
non può invalidare un upgrade differito da lettura a scrittura. `syncOutcome` e `syncedAt` originali
restano invariati. Pagine ripetute e risposte perse non possono conteggiare o ripristinare una voce
due volte. Riprova lo stesso cursore dopo un errore; non è necessario alcun reset della coda o ripristino del database.
Altre categorie, payload eliminati dalla retention, voci rifiutate, contenuti in conflitto
e un'altra epoca non possono essere certificati da questo percorso di recupero delle metriche.

Il registro facoltativo dispone della propria cronologia `sync_reconciliation_migrations` con checksum,
utilizzando il runner pubblico delle migrazioni Omnitron tramite Titan/Kysera. Aggiunge
due tabelle e lascia invariato il registro principale. Un worker verificato compilato con
lo stesso codice può riconciliare un nodo più vecchio insieme al relativo demone in esecuzione, senza
modificare la proprietà dell'applicazione o le unità di servizio. Fissa e verifica il worker, usa
le dipendenze native esistenti del nodo e testa prima la riapertura del relativo database con il
runtime più vecchio. La CLI normale usa RPC e non installa mai un worker implicitamente.

Il ripristino rispetta `monitoring.metrics.historyMaxAge`; i dati già confermati e mancanti
dopo la retention non vengono resuscitati silenziosamente. Una prova registra un commit passato, non
la conservazione indefinita del payload né la disponibilità di repliche o backup. I registri delle prove conservano
hash e identità indipendentemente dalla retention dei grafici e delle code, senza i payload
completi. Finché rimane qualsiasi lacuna storica irrisolta o perdita registrata, la
frontiera contigua è conservativa e può rimanere al confine precedente. Avanza
oltre tale incertezza solo quando tutte le lacune sono risolte e non rimane alcuna perdita
nota. CLI e Console distinguono i conteggi verificati/ripristinati dalla cronologia
irrisolta; un registro delle prove illeggibile rimane un errore diagnostico esplicito.

### Cronologia precedente alle ricevute di consegna {#history-before-delivery-receipts}

I dati precedenti a `firstTrackedId` non dispongono di una prova originale di consegna durevole. Il comando ordinario `node reconcile` rimane deliberatamente all'interno della frontiera tracciata. Un audit separato della cronologia conservata può stabilire ciò che esiste attualmente senza riscrivere le attestazioni originali né spostare indietro tale frontiera.

Segui questo ordine durante il ripristino della cronologia legacy:

1. Conserva snapshot SQLite coerenti sui rispettivi nodi di origine prima che la retention delle code rimuova ulteriori evidenze. Inventaria gli snapshot più vecchi e i backup PostgreSQL; escludi i database di validazione e i record sintetici di smoke test.
2. Verifica le identità sorgente sovrapposte rispetto al loro contenuto completo. Unisci gli snapshot ripetuti tramite la sequenza originale del buffer o l'UUID del log. Registra gli hash dei file sorgente, i limiti temporali esatti, il conteggio delle righe ed eventuali intervalli di sequenza mancanti.
3. Ispeziona le pagine delimitate confrontandole con la destinazione. Una metrica deve corrispondere al nome originale, al valore, al timestamp e alle etichette normalizzate. Un gauge ricampionato non è una misurazione originale. I vecchi log SQLite conservavano i millisecondi anziché la sequenza in microsecondi trasmessa: confrontali alla precisione conservata, includendo tutti i campi strutturati e il numero di record uguali.
4. Ripristina solo i record idonei mancanti. `reconcileHistoryPage` utilizza l'adapter transazionale PostgreSQL di Titan; i payload, le prove di pagina e i contatori di avanzamento vengono confermati insieme con impostazioni PostgreSQL durevoli. Mantieni espliciti il trasporto autenticato, il runtime nativo e i budget di memoria/pagina nel worker di manutenzione sottoposto a revisione. Il daemon non ne installa né ne esegue mai uno implicitamente.
5. Ripeti un confronto dei contenuti in sola lettura dopo il ripristino. Conserva gli snapshot e il report di audit, inclusi eventuali intervalli non risolti o limitazioni di precisione.

I file raw possono fornire eventi aggiuntivi assenti negli snapshot del database. Conserva i file originali sul rispettivo host, incluso un intervallo di byte fisso per i file attivi. Importa solo i record con un timestamp assoluto affidabile e un'identità dell'evento non ambigua. Verifica sia il contenuto strutturato completo sia l'orario e il messaggio dell'evento esistente prima dell'inserimento: una mancata corrispondenza nei metadati rappresenta un caso esplicito non risolto, non un'autorizzazione ad aggiungere un duplicato o sovrascrivere la vecchia riga. Mantieni archiviate le righe prive di data e i record multi-riga incompleti; il conteggio delle righe fisiche non equivale al conteggio degli eventi persi.

Una collisione di orario/messaggio può essere risolta solo con ulteriori evidenze di identità. Ad esempio, due record di ciclo di vita adiacenti possono indicare valori `workerId` diversi nello stesso millisecondo. Confronta le righe originali, i relativi hash e tutti i campi memorizzati prima di trattarli come due eventi distinti. Un valore di metadati differente, da solo, non stabilisce se l'evento sia mancante o se lo stesso evento sia stato trasformato.

Registra un ripristino sottoposto a revisione come un nuovo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (da `historyGapDigest`), `evidenceDigest` e una `explanation` concisa. Il riferimento deve corrispondere a una sorgente già verificata sullo stesso nodo e nella stessa categoria, con un conteggio positivo noto delle lacune pari al conteggio atteso della nuova sorgente. Il manifest originale e le prove di pagina restano invariati. Conteggi sconosciuti, fingerprint modificati, ripristini in competizione e record scaduti non possono chiudere una lacuna. Solo la transazione finale con tutte le righe attese e la catena di hash corretta espone la prova di ripristino separata. Si tratta di operazioni di manutenzione sottoposte a revisione, non di una nuova RPC che accetta flag di risoluzione arbitrari.

`sync_history_sources` memorizza manifest immutabili e stato di avanzamento; `sync_history_pages` memorizza gli hash ordinati delle pagine e i risultati dei commit. La loro cronologia separata delle migrazioni con checksum utilizza il runner di Omnitron/Titan/Kysera. Le pagine formano una catena di hash il cui digest finale e il conteggio totale delle righe devono corrispondere al manifest sorgente. Una risposta persa può rieseguire la stessa pagina; dati modificati, una catena interrotta o un'identità in conflitto fanno fallire la transazione. Un'importazione parziale rimane esplicitamente parziale. L'ingestione normale, i gauge live, i contatori sorgente e la titolarità delle applicazioni non vengono interessati.

Ispeziona la copertura con `omnitron node check <node>` oppure espandi **Cronologia precedente alle ricevute · copertura e lacune** nella diagnostica del nodo della Console. Entrambi leggono lo stesso DTO `history`: limiti temporali della sorgente, righe verificate/attese, conteggi presenti/ripristinati, orario di verifica, precisione del timestamp conservato e lacune esplicite. Una lacuna ripristinata mostra la propria spiegazione, l'orario di verifica e l'ID sorgente separato sotto `resolved`; le lacune non risolte restano visibili. Un intervallo sorgente verificato non certifica la cronologia precedente. Un numero sconosciuto di righe mancanti rimane sconosciuto; una coda vuota non può trasformarlo in zero.

Rispetta la policy di retention configurata durante la riparazione. Il ripristino delle metriche rifiuta i punti oltre il proprio orizzonte storico. I log mancanti al di fuori dell'orizzonte dei log selezionato vengono conteggiati come `expiredRows` e restano negli archivi sorgente conservati; non vengono reinseriti solo per essere nuovamente eliminati. Le prove di commit descrivono un audit in un determinato momento, non la conservazione permanente di ogni payload. I backup del database possono dimostrare in modo indipendente gli UUID dei log esistenti e il loro contenuto completo senza creare una seconda copia nella tabella live.

### Bundle nativi riproducibili dei nodi {#reproducible-native-node-bundles}

Prepara gli aggiornamenti nativi del daemon accanto alla versione in esecuzione. Un bundle che include `package-lock.json` viene installato con `npm ci --omit=dev`; l'installer rifiuta qualsiasi modifica a tale lock prima di pubblicare la directory candidata. I bundle più vecchi privi di lock mantengono il proprio percorso di installazione, ma le versioni delle relative dipendenze transitive non sono congelate. Includi e valida un lock quando prepari un rollout ripetibile della flotta.

Installazione e attivazione sono separate. L'installazione verifica l'hash dell'archivio, installa in una nuova directory adiacente, esegue la sua CLI e registra l'albero delle dipendenze risultante. Il riutilizzo di quella versione ne verifica la ricevuta completa di installazione. Non ripara una release in esecuzione sul posto. Le dipendenze native devono essere compilate e testate rispetto al sistema operativo, all'architettura e al runtime Node di destinazione; un runtime congelato su macOS non è un bundle Linux.

Un daemon che possiede ancora processi applicativi necessita di un riavvio controllato per un aggiornamento completo del nodo. Acquisisci prima l'inventario esatto delle applicazioni in esecuzione e arrestate, la policy di avvio del progetto, la versione attuale del framework, l'unità di servizio, lo stato privato e la coda di replica. Ogni applicazione deve dichiarare se le sue dipendenze sono indipendenti oppure fornire un contratto reversibile di binding del framework. Verifica sia il binding candidato sia il ripristino del binding precedente su copie isolate prima della manutenzione. Preserva le release delle applicazioni, le credenziali e i dati durante il rollback; non ripristinare mai un vecchio database di replica sopra voci raccolte dopo il backup.

Prima dell'attivazione, Omnitron legge le dichiarazioni di bootstrap su disco delle applicazioni precedentemente online utilizzando il reader isolato del candidato, l'eseguibile Node in servizio, gli argomenti di preload, la directory di lavoro e l'ambiente privato. Una lettura fallita rifiuta la transizione prima che qualsiasi processo venga arrestato o che qualsiasi dipendenza venga riassociata; CLI e Console ricevono lo stesso errore di aggiornamento. L'ambiente rimane sul nodo e non viene scritto nell'inventario né nelle ricevute di ripristino. I percorsi di bootstrap identici vengono verificati una sola volta, le applicazioni offline non vengono importate e le applicazioni classiche restano coperte dai rispettivi contratti di binding e integrità. La lettura ha una scadenza totale di due minuti. Ciò valida il loader rispetto ai binding attuali delle applicazioni; non sostituisce il test dei binding candidati su copie isolate.

La lettura di una dichiarazione non importa ogni modulo worker. Prima di commutare un runtime applicativo isolato o pinned, verifica il suo grafo fisico completo delle dipendenze npm oltre agli hash dei pacchetti e agli addon nativi. Una dipendenza dichiarata come `process`, `buffer` o `events` è un pacchetto npm anche se Node dispone di un modulo builtin con lo stesso nome; un manifest che sostituisce il modulo builtin può superare un controllo dell'hash pur fallendo su un'importazione come `process/`. Conserva il verificatore e lo snapshot delle dipendenze di ciascuna registrazione insieme ai relativi artefatti e rifiuta gli snapshot incompleti prima di arrestare le applicazioni.

Aggiorna un nodo alla volta. Verifica lo stato di integrità, l'autenticazione RPC e l'avanzamento della replica di ogni applicazione precedentemente in esecuzione prima di passare al nodo successivo. Un daemon in esecuzione da solo non soddisfa questo controllo. Il [workflow di handoff del backend](./backend-handoff.md) diventa disponibile solo dopo una transizione del proprietario residente preparata separatamente; un normale aggiornamento del bundle non modifica silenziosamente la titolarità dei processi né l'account di sistema.

### Aggiornamenti rolling e sostituzione del database {#rolling-upgrades-and-database-replacement}

Aggiorna il master e i nodi in modo indipendente. I nuovi master allegano una ricevuta con versione dotata di `committedIds` e `discardedIds`; i vecchi nodi ignorano il campo aggiuntivo. I nuovi nodi accettano comunque i vecchi acknowledgement, registrandoli come non verificati. Un worker che effettua esclusivamente push verso un ricevitore personalizzato deve supportare il pull autenticato prima di aggiornare il proprio controller. Verifica la presenza di uno stato mesh aggiornato e di una nuova ricevuta prima di far avanzare il rollout.

Gli ID in sospeso esistenti rimangono invariati durante la migrazione SQLite. Le nuove voci aggiunte utilizzano un'epoca casuale persistente del buffer e una sequenza sul canale di trasmissione. Un nuovo database locale non può quindi entrare in collisione con gli ID del database precedente nel ledger del master. Una ricevuta proveniente da un'altra epoca viene rifiutata. Il ripristino di uno snapshot del database non equivale alla creazione di un nuovo database: ripristina l'intero stato insieme e coordina il replay con il master. Non copiare tabelle né reimpostare sequenze manualmente.

Le evidenze SQLite utilizzano il runner pubblico delle migrazioni di Omnitron, supportato da Titan e Kysera. Le modifiche allo schema e la cronologia delle migrazioni vengono confermate insieme. La migrazione è additiva e non prevede alcun rollback automatico distruttivo. I master più vecchi possono confermare i batch dei nuovi nodi, ma le relative ricevute restano non verificate. Dopo che un nodo inizia a emettere ID qualificati dall'epoca, il downgrade del relativo binario richiede un piano di compatibilità esplicito: un producer più vecchio tornerebbe agli ID numerici e potrebbe reinviare una voce in sospeso sotto una chiave del ledger diversa. I controlli di compatibilità del backend coprono sia il registro delle migrazioni del master sia quello del nodo locale. La migrazione del master `014_replication_receipts` contrassegna gli esiti storici come non verificati perché gli scarti precedenti non possono essere dedotti in modo affidabile. Il ledger di deduplicazione dispone di una finestra di retention; non è un archivio illimitato exactly-once.

## Distribuire un aggiornamento di sistema Linux {#linux-system-delivery}

Un host Linux registrato può ricevere un operatore qualificato e un piano host mentre i suoi servizi correnti continuano a funzionare. Tratta distribuzione e attivazione come approvazioni separate. Usa un account amministratore e conserva gli ID inbox originali, i digest dei manifest e le revisioni per ciascun host.

| Fase | Comando | Evidenze da conservare |
| --- | --- | --- |
| Identifica l'host | `omnitron fleet rollout delivery-recipient <node>` | Registrazione amministrativa fissata. Legge il record del controller senza contattare il nodo. |
| Ammetti l'archivio del ricevitore | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisione del catalogo locale dell'archivio originale e prova di qualificazione indipendente. |
| Associa il ricevitore | `omnitron fleet rollout import-receiver <binding>` | ID inbox locale e manifest per il destinatario selezionato. |
| Installa il ricevitore | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` restituisce un digest. `install` e `inspect` richiedono quel digest e il manifest originale. L'installazione lascia invariata la selezione di runtime. |
| Importa un operatore o un piano | `omnitron fleet rollout delivery-import <binding>` | Una inbox locale separata e un manifest per ogni distribuzione. |
| Distribuisci gli input | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserva il digest del destinatario da `review`. Usalo per `operator` o `plan` e per i successivi `inbox-status` o `inspect`. |
| Revisiona la commutazione | `omnitron fleet rollout system-transition prepare <inboxId>` | Usa la inbox **plan**, il relativo manifest, la revisione del destinatario e la revisione della selezione nativa. Verifica gli stack restituiti e i conteggi di applicazioni e container prima di approvare. |
| Osserva una commutazione diretta | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Ispeziona le anteprime di runtime conservate o riprendi l'osservazione dopo una perdita di SSH/controller senza arrestare i carichi di lavoro né rieseguire `apply`. |

Questi sono nomi di comandi. Usa `--help` della CLI fissata per gli input richiesti. Solo il comando `apply` della transizione può richiedere la commutazione revisionata. Sia `apply` sia `recover` richiedono il digest di preparazione originale in `--review`, oltre al digest del destinatario in `--recipient-review`.

Per la sostituzione a freddo diretta e non presidiata A→C di tutti e tre i ruoli su Linux systemd (incluso systemd 249, usando argomenti letterali di `systemd-run`), usa `xec update deploy <policy>` o `xec update host-auto <policy>` quando il candidato C annuncia `directPairRestartProtocol: 1` (qualificato su Node `22.23.4` o `24.10.0` con due ricevute di build native consecutive `[A, C]`, provando il rollback automatico dopo 3 controlli non sani nell'arco di almeno 30s). Usa `xec host-client` per generare un launcher `0700` che rilascia i privilegi di root tramite `runuser` per la CLI selezionata dall'account di servizio.

**Se una risposta viene persa**, mantieni la stessa inbox. Per un'installazione del ricevitore, usa `receiver inspect`. Per una distribuzione passiva, confronta `delivery inbox-status` con `delivery inspect`. Per una transizione, controlla `system-transition status` / `observe` e le ricevute originali dell'istanza e dell'operatore prima di considerare il ripristino. L'invio di un'altra richiesta apply può interrompere una commutazione già in corso.

### Dove subentra l'host {#linux-host-operations}

Sul destinatario, `omnitron service system-delivery` verifica l'endpoint registrato, l'account e l'istanza fisica prima di ricevere i file. `omnitron service system-preview` legge entrambe le anteprime di runtime conservate sotto l'account di servizio, e `omnitron service system-transition` (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`) supervisiona una transizione di coppia systemd revisionata. La riconciliazione lato host può ispezionare un'operazione interrotta. L'avvio in avanti dopo una sostituzione esterna richiede un digest `review-forward` separato. `omnitron service system-transition-worker` è un worker nascosto avviato dal meccanismo di transizione. Non invocarlo manualmente.

Consulta la [guida all'aggiornamento host 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md), la [guida alla distribuzione](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) e la [guida alla capacità del cluster](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md) per gli input di qualificazione, le condizioni di ammissione, le policy di capacità delle repliche e le procedure di ripristino.

### Capacità del cluster e ammissione progressiva {#cluster-capacity-and-rolling-admission}

Dichiara il campo opzionale `capacity` (`StackCapacity`) su uno stack in `omnitron.config.ts` per calcolare le repliche richieste (`serving + reserveNodes` a partire da connessioni di picco, richieste al secondo di picco e margine di sicurezza) e il costo minimo opzionale dell'host. Le distribuzioni progressive del cluster si mettono automaticamente in pausa se rimangono meno di `required - 1` altri host pronti (con osservazioni vecchie al massimo `<= 30s`), danno priorità al proprietario della migrazione seguito da slot confermati vuoti o arrestati, e fissano l'allocazione del database Redis a livello di stack prima della selezione per singolo nodo. Ispeziona e prepara le aggiunte con `omnitron topology capacity <project> <stack> [--draft]`.

## Pattern multi-regione {#multi-region-patterns}

Usa un ID cluster e un database di autorità distinti per ogni regione indipendente. Un singolo piano di controllo cross-regione richiede che ogni partecipante raggiunga lo stesso primario scrivibile entro il proprio budget di lease. I nodi amministrati in modo indipendente possono usare l'inventario della flotta e la replica senza registrarsi in un cluster.

## Perdita di connettività e failover del database {#connectivity-loss-and-database-failover}

Un controller partizionato perde la propria autorità utilizzabile quando il rinnovo fallisce o la scadenza locale viene superata. Un worker che non riesce a leggere il primario autorevole rifiuta un nuovo effetto di arresto. Uno standby leggibile non può autorizzare un arresto. Dopo un ripristino del database, confronta la cronologia dei lease ripristinata con le epoche accettate dai destinatari. Un'epoca precedente o un'incarnazione in conflitto alla stessa epoca richiede la riconciliazione. Mantieni i proprietari delle applicazioni esistenti e ispeziona le ricevute dei nodi prima di riprovare un'operazione parziale.

## Operazioni {#operations}

| Obiettivo | Comando |
| --------- | ------- |
| Verifica lo stato del cluster | `omnitron cluster status` |
| Rilascia la leadership corrente (amministratore) | `omnitron cluster step-down` |
| Registra un nodo | `omnitron node add --name N --host H ...` |
| Verifica tutti i nodi | `omnitron node check` |
| Elenca membri della flotta e blocchi | `omnitron fleet list` |
| Imposta un blocco di posizionamento (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Ripristina un membro in drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Rilascia un membro offline in drain (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Connettività per singolo nodo | `omnitron node check <id>` |
| Esercitazione di consegna avvisi | `omnitron node alert-drill <node> [--reconnect]` |
| Riconcilia le metriche del worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stato della flotta | `omnitron fleet status` |
| Salute della flotta | `omnitron fleet health` |
| Metriche della flotta | `omnitron fleet metrics` |

## Anti-pattern {#anti-patterns}

- **Trattare un leader osservato come autorizzazione per un effetto successivo.** Richiedi un'epoca corrente nella transazione del database o sul destinatario remoto.
- **Database indipendenti per controller in uno stesso namespace di coordinamento.** Tutti i contendenti devono usare un'unica autorità scrivibile il cui ripristino preservi le epoche.
- **Mescolare il voto tra peer legacy con i lease PostgreSQL.** Fai transitare tutti i partecipanti abilitati attraverso un piano revisionato prima di ammettere lavoro coordinato.
- **Eliminare le righe di lease scadute.** Questo azzera le epoche di fencing; rilascia la proprietà senza eliminarne la cronologia.
- **Attese illimitate su pool o lock.** Configura scadenze finite per l'acquisizione dal pool; le operazioni sui lease limitano già le istruzioni SQL e le attese sui lock.
- **Trattare `OmnitronSync` come RPC a bassa latenza.** È una replica batch con una cadenza nominale di pull dal master di 15 s. Per il coordinamento cross-daemon in tempo reale, usa RPC dirette verso il servizio pertinente.
- **Modificare `data/daemon-state.db` di uno slave aspettandosi che si propaghi.** Gli slave dipendono dalla configurazione del master. Le modifiche vengono sovrascritte alla sincronizzazione successiva.

## Vedi anche {#see-also}

- [Architettura](./architecture.md#cluster-subsystem) — dove si colloca il cluster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Riferimento dei servizi](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campi di configurazione del cluster
