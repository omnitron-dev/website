---
sidebar_position: 9
id: "it/omnitron/cluster"
slug: "/it/docs/omnitron/cluster"
title: "Cluster e Fleet"
description: "Omnitron multi-nodo — elezione del leader, replica dello stato, operazioni sulla fleet."
locale: "it"
canonicalId: "omnitron/cluster"
canonicalSha256: "c206b30444f4423f"
---

# Cluster e fleet {#cluster-fleet}

Quando esegui Omnitron su più di un nodo, due sottosistemi li coordinano:
**cluster** (elezione del leader, coerenza del control plane) e **fleet**
(inventario dei nodi, query tra nodi).

Questa pagina copre entrambi. Gli operatori con un singolo nodo possono saltarla —
nulla di tutto ciò viene eseguito senza `cluster.enabled: true` o nodi fleet
registrati.

Verificato rispetto a `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Per un'introduzione visiva alla terminologia di owner, guardian, topologia dei nodi
e Console, inizia dalla [guida all'architettura](./architecture.md).

## Due ruoli, due livelli {#two-roles-two-layers}

| Livello | Concetto | ID servizio |
| ------- | -------- | ----------- |
| Cluster | Leader / follower tra un piccolo insieme di demoni | `OmnitronCluster` |
| Fleet | Inventario dei nodi, operazioni fleet tra nodi | `OmnitronFleet`, `OmnitronNodes` |
| Sincronizzazione dello stato | Replica in batch da demone a demone | `OmnitronSync` |

Un demone con `role: master` funge da control plane. Un demone con
`role: slave` viene eseguito autonomamente e si sincronizza con il master tramite
`OmnitronSync`. Il coordinamento opzionale del cluster osserva l'attuale titolare del lease
sul database tramite `OmnitronCluster`; non trasferisce automaticamente la proprietà delle applicazioni.

## Quando usare cosa {#when-to-use-what}

| Configurazione | Cosa usare |
| -------------- | ---------- |
| Singola macchina, nessuna HA necessaria | Nessuno dei due — `role: master` predefinito, nessun cluster |
| Più macchine, nessun concetto di leader (ogni demone indipendente) | Fleet — registra i nodi ed esegui query su tutti |
| Più controller che richiedono un'osservazione condivisa dell'autorità | Coordinamento opzionale tramite lease PostgreSQL; gli effetti esterni richiedono comunque il fencing lato destinatario |
| Multi-regione con nodi edge autonomi sincronizzati verso un master centrale | Fleet + pattern di ruoli master-slave (nessun cluster necessario) |

## Coordinamento autorevole tramite PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` utilizza ora il provider opzionale
`@omnitron-dev/titan-database/coordination`. Una riga in
`titan_database_leases` registra l'identità del controller, una nuova incarnazione per
ciascun ciclo di vita del processo, un'epoca decimale durevole e la scadenza misurata da PostgreSQL.
La migrazione `016_cluster_lease` crea questa tabella attraverso la facade di migrazione di Omnitron.
Il provider non crea tabelle all'avvio.

Questo sostituisce la precedente implementazione peer-election. `requestVote` e
`leaderHeartbeat` non sono più metodi RPC. Un chiamante remoto non può annunciarsi
come leader, modificare un termine o sopprimere le elezioni. Tutti i rimanenti metodi RPC del cluster
richiedono un'autorità autenticata.

L'acquisizione e il rinnovo vengono committati in modo sincrono. I contendenti si serializzano attraverso
la stessa riga del database; il rilascio di un lease preserva l'epoca anziché eliminarla.
Un nuovo proprietario riceve un'epoca superiore. Una concessione scaduta non può essere rinnovata e un vecchio
proprietario non può rilasciare il lease del proprio successore. Le stringhe decimali preservano epoche oltre
l'intervallo sicuro degli interi di JavaScript.

PostgreSQL fornisce [inserimento con gestione dei conflitti](https://www.postgresql.org/docs/current/sql-insert.html),
[blocco delle righe](https://www.postgresql.org/docs/current/explicit-locking.html) e
[l'orologio del database](https://www.postgresql.org/docs/current/functions-datetime.html).
Tutti i contendenti devono utilizzare lo stesso database scrivibile. La sua politica di recovery/failover
deve preservare le epoche committate. Si tratta di coordinamento basato su database, non di un
quorum Raft indipendente o di un log di comandi Omnitron replicato.

### Autorità e fencing degli effetti {#authority-and-effect-fencing}

Un worker ammette l'arresto di uno stack gestito solo dopo aver verificato la firma Ed25519
del controller e letto il lease corrente sul nodo primario scrivibile di PostgreSQL. Il
piano firmato vincola il cluster e il nodo registrati, il progetto e lo stack sorgente, la revisione
dell'owner, le generazioni applicative, gli ID immutabili dei container e la scadenza. Il worker
memorizza l'epoca più alta accettata nel proprio stato durevole. Verifica nuovamente l'autorità
tra lo spegnimento dell'applicazione, il ritiro dell'infrastruttura e la rimozione del container.
La perdita di un lease può lasciare un arresto parziale. Ispeziona l'esito per ciascun nodo e ottieni un nuovo
piano dal leader corrente prima di continuare. Il lavoro ammesso prima di un trasferimento può
essere completato. Un nodo irraggiungibile resta non confermato.

Usa `PostgresLeaseStore.withLease` per gli effetti all'interno della stessa transazione PostgreSQL.
Il protocollo del destinatario supporta `stack.stop` e `stack.resume-installed`.
Il recovery vincola l'ultimo arresto del nodo, le generazioni applicative, la release conservata, la configurazione
di avvio e il posizionamento a una nuova operazione firmata. Ciascun nodo verifica il lease attivo
prima di aprire il proprio owner e prima di inoltrare ciascun avvio. Un avvio già
ammesso può terminare durante un trasferimento di leadership. Gli avvii successivi richiedono l'autorità
corrente. Un piano di recovery ha una finestra di ammissione di cinque minuti. I nuovi deployment e il provisioning dell'infrastruttura richiedono adapter per destinatari
separati. Consulta [Riprendere le applicazioni installate](./projects.md#resume-installed-applications). Il failover stateful richiede inoltre
un fence applicato dal servizio dati. Consulta i [gate di rilascio](./release-readiness.md).

Il controller delimita la validità locale **prima** della propria richiesta al database, utilizzando
il tempo monotonico e una guardia di scadenza basata sul clock di sistema per la sospensione dell'host (e verificando
`NodeLease.authorizeRenewal` prima di estendere un lease). Una risposta ritardata
non può avviare una nuova durata completa. Un errore del database, un rinnovo perso o una conferma
scaduta rendono il controller un follower. Le richieste pendenti non possono riattivarlo
dopo lo spegnimento o una rinuncia richiesta dall'operatore.

### Registrare un controller o un worker {#enroll-a-controller-or-worker}

Applica la migrazione Omnitron `016_cluster_lease` al database di autorità condiviso.
Configura l'ambiente del servizio del demone con `OMNITRON_CLUSTER_DATABASE_URL`.
Concedi ai controller `SELECT`, `INSERT` e `UPDATE` su `titan_database_leases`.
I worker richiedono solo `SELECT`. Le connessioni remote richiedono `sslmode=verify-full`.
Utilizza una politica di failover del database che preservi le scritture dei lease confermate.

Imposta i seguenti campi nel file privato `$OMNITRON_HOME/config.json` dell'istanza.
Usa lo stesso ID cluster tra tutti i partecipanti e un ID destinatario univoco e stabile per
ogni installazione. Fissa il `nodeId` corrispondente di ciascun target nella rispettiva topologia di stack. L'indirizzo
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

I due campi temporali sono opzionali. Ogni lease deve coprire almeno tre intervalli
di heartbeat. I controller necessitano anche di un'identità fleet locale per l'elezione. La registrazione
durevole di un worker rifiuta una configurazione mancante o un'identità diversa al riavvio.
Le normali fleet con un singolo controller possono usare la modalità disabilitata predefinita.

## Servizio RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metodo | Autorizzazione | Effetto |
| ------ | -------------- | ------- |
| `getClusterState()` | viewer/operator/admin o servizio di control plane | Coordinamento, motivo dell'autorità, epoca, leader osservato e validità del lease |
| `stepDown()` | administrator | Declassa localmente, rilascia questa epoca e attende un intervallo di lease prima di competere nuovamente |
| `isLeader()` | viewer/operator/admin o servizio di control plane | Indica se questo controller detiene attualmente una concessione valida e confermata |

```bash
omnitron cluster status
omnitron cluster step-down
```

Lo stato include `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
le operazioni del destinatario supportate da questo backend in `fencedOperations`.
Usa `omnitron --json cluster status` nell'automazione. `participant` distingue tra un
controller, un worker registrato e un demone standalone. I worker riportano la propria identità
registrata. Un peer legacy privo del servizio di diagnostica produce una partecipazione sconosciuta
e un codice di uscita CLI diverso da zero. Il preflight di recovery verifica separatamente le capacità
dell'owner del processo e le evidenze conservate.
`term` è una stringa decimale dell'epoca, oppure `null` quando non è stata osservata alcuna autorità.
Un'osservazione scaduta non ha alcun `leaderId`. Il precedente campo `votedFor` è stato rimosso.
La CLI riporta la stessa autorità e le stesse motivazioni restituite alla diagnostica dei nodi della Console.

Se il rilascio di un lease non può essere confermato, lo step-down segnala un errore; il controller
locale rimane declassato e il lease sul database scade normalmente. Non dichiara mai
che un altro controller abbia già assunto il controllo. Anche lo spegnimento del processo
invalida i risultati pendenti di acquisizione/rinnovo prima di rilasciare l'autorità.

### Confine di aggiornamento {#upgrade-boundary}

Prepara l'espansione additiva dello schema e conserva un artefatto di rollback verificato
prima di sostituire un backend. I processi master/slave esistenti non richiedono l'attivazione
del coordinamento del cluster. Non mescolare controller peer-election legacy e controller basati su lease
in un control plane abilitato: disattiva l'elezione legacy su tutti i relativi
partecipanti prima di ammettere la nuova modalità di coordinamento. Questa modifica da sola
non trasferisce i carichi di lavoro in esecuzione né dimostra la sicurezza di un failover stateful.

## Sincronizzazione della configurazione — `ConfigSyncService` {#config-sync--configsyncservice}

Il demone crea un tracker degli hash di configurazione quando l'avvio del cluster ha successo su un controller.
Il tracker espone helper di confronto e sincronizzazione. La distribuzione automatica
dei file ecosystem tra i controller non è collegata all'avvio del demone. Esegui il provisioning delle
dichiarazioni revisionate su ciascun controller in modo indipendente.

## Servizio RPC `OmnitronFleet` — inventario dei nodi {#omnitronfleet-rpc-service--node-inventory}

Distinto dai cluster. Una fleet è un qualsiasi insieme di nodi registrati;
non necessitano dell'elezione del leader.

| Metodo | Autorizzazione | Effetto |
| ------ | -------------- | ------- |
| `listNodes()` | viewer | Tutti i nodi registrati nella fleet |
| `getNode({nodeId})` | viewer | Un nodo per ID |
| `getSummary()` | viewer | Stato aggregato, conteggi |
| `registerNode(registration)` | operator | Aggiunge un nodo alla fleet |
| `removeNode({nodeId})` | operator | Rimuove |
| `setRole({nodeId, role})` | operator | Promuove / declassa |
| `drainNode({nodeId})` | operator | Imposta un blocco al posizionamento sull'endpoint (`{ success, drainRevision }`); i processi in esecuzione restano attivi |
| `resumeNode({nodeId, drainRevision})` | operator | Rimuove il blocco al posizionamento quando l'heartbeat del nodo è recente (`<= 30s`) e `drainRevision` corrisponde |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Rimuove il blocco al posizionamento su un nodo offline e lo contrassegna come offline |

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

`FleetSummary` riporta inoltre `drainingNodes` insieme ai conteggi online/offline. Il draining imposta un blocco di ammissione su quell'esatto endpoint (`host` senza distinzione tra maiuscole e minuscole + `port`) in modo che i nuovi posizionamenti lo saltino mentre i carichi di lavoro in esecuzione rimangono online fino a quando non vengono migrati o arrestati esplicitamente.

### Liveness della fleet {#fleet-liveness}

Lo scheduler master aggiorna la propria riga registrata all'intervallo di health-check configurato. Lo stato di salute e la connettività remoti derivano dai controlli sui nodi registrati e dalle osservazioni autenticate della mesh. Un chiamante non può aggiornare la liveness di un nodo arbitrario fornendone l'ID.

La soglia di rilevamento offline della fleet è guidata da
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` predefiniti).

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
  (timeout ping/SSH/omnitron).

### Barre di uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` restituisce
lo stato di salute storico raggruppato in segmenti temporali. La webapp usa
questo metodo per le barre di disponibilità verdi/gialle/rosse.

| Parametro | Predefinito (metodo RPC) |
| --------- | ------------------------ |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min per bucket) |

Ogni bucket riporta l'uptime ping / omnitron come percentuale
`0.0–1.0`. (Il worker health-monitor del demone mantiene una finestra
di conservazione più lunga — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ma questi regolano l'archiviazione dei controlli, non la
finestra temporale predefinita di questo metodo.)

## Sincronizzazione dello stato — servizio `OmnitronSync` {#state-sync--omnitronsync-service}

Il meccanismo di replica master-slave. I nodi slave raccolgono localmente
metriche, log, trace ed eventi di avviso. Il master preleva i batch tramite la
connessione Netron autenticata ogni 15 secondi, li acquisisce, quindi conferma
gli ID accettati, duplicati o esplicitamente scartati. Le voci non riuscite restano in sospeso.

| Metodo | Effetto |
| ------ | ------ |
| `drainBuffer({limit?})` | Lato slave: preleva i dati in sospeso senza attendere la sincronizzazione periodica |
| `ackDrained({ids, receipt?})` | Rilascia atomicamente gli ID e registra il relativo esito confermato, scartato o non verificato |
| `getSyncStatus()` | Byte/età misurati della coda, cronologia durevole delle ricevute, avanzamento contiguo e perdite registrate |

Per la cronologia conservata, usa `readUnverifiedMetrics` e `acknowledgeReconciliation`
tramite la [riconciliazione del controller](#reconcile-historical-metric-receipts).
I metodi riservati alle macchine `issueAlertDrill` e `inspectAlertDrill` forniscono il
lato worker dell'[esercitazione sulla consegna degli avvisi](./observability.md#alert-drill).

### Credenziali di connessione {#connection-credentials}

Per i nodi registrati, il controller apre sempre un tunnel SSH Xec verso il daemon e presenta il proprio bearer token esclusivamente al listener loopback numerico. Una porta TCP pubblica raggiungibile da sola consente soltanto un probe di liveness. Il dialer mesh integrato genera una credenziale `service_role` della durata di cinque minuti per ciascun nodo e la rinnova sullo stesso peer Netron 30 secondi prima della scadenza, accorpando le chiamate concorrenti e le letture di heartbeat. Il tunnel SSH e le operazioni in esecuzione restano attivi. Il nodo verifica in modo indipendente l'identità firmata e la relativa scadenza a ogni invocazione.

Il rinnovo delle credenziali ha una scadenza di dieci secondi. Un fallimento impedisce l'invio dell'operazione in attesa e avvia una riconnessione con una nuova credenziale, senza rieseguire alcuna mutazione applicativa. Una firma rifiutata svuota il segreto di firma del nodo memorizzato nella cache, mentre un timeout di trasporto non segnala che il segreto sia errato. Lo stato della mesh espone `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, senza includere materiale delle credenziali. CLI e Console distinguono un'identità scaduta da una connessione autenticata integra.

Aggiorna il master prima dei nodi quando introduci la scadenza dei token per singola chiamata: i master meno recenti non possono rinnovare l'identità di un peer già ammesso. Un dialer personalizzato può fornire `refreshCredential` ed `expiresAt`; le credenziali non rinnovabili richiedono una nuova connessione dopo la scadenza. Una semplice connessione non autenticata può eseguire il probe di liveness, ma non può replicare.

L'autenticazione mesh richiede che il daemon remoto confermi un principal `service_role` con una scadenza finita. Un ping dimostra la raggiungibilità. La lettura di una versione di rilascio per l'ammissione, il polling di un'outbox e l'invio di comandi richiedono tutti il peer autenticato. Più ID nodo registrati che puntano allo stesso indirizzo del daemon lasciano tale indirizzo non disponibile per il controllo finché la registrazione non diventa univoca.

I deployment degli stack utilizzano lo stesso host del daemon registrato, la stessa porta e lo stesso ID nodo facoltativo della mesh. Un errore del registro o del trust store arresta il deployment prima dell'invio SSH.

Per il bootstrap SSH, confronta il fingerprint host osservato con una copia attendibile verificata in modo indipendente prima di approvarlo. L'automazione utilizza il pin registrato per l'host, la porta SSH e l'utente esatti. In assenza di un pin, Xec richiede una voce corrispondente già presente nel file `known_hosts` dell'account del controller. Una nuova macchina necessita di una decisione esplicita di attendibilità prima di poter ricevere credenziali. [Ispeziona e approva una chiave host.](./terminal.md#verify-the-host-before-connecting)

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
- Gli slave mettono in buffer le categorie di dati abilitate in SQLite WAL locale con `synchronous=FULL`. Il budget di byte configurato può rimuovere le voci non consegnate più vecchie; tali perdite vengono registrate.
- Il pull del master riprende dopo la riconnessione autenticata; le voci non riuscite restano nel buffer.
- I tentativi di riconnessione usano backoff esponenziale; i processi applicativi continuano in modo indipendente.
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

Se il master è offline, le applicazioni slave continuano in modo indipendente. La replica
conserva i dati fino al budget di buffer configurato. Quando il master torna disponibile, i dati in sospeso
vengono svuotati nei cicli successivi; lo stato conserva inoltre evidenza di eventuali perdite.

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

Un canale RPC connesso dimostra la raggiungibilità, non la replica. È necessario uno stato
aggiornato prima che il master segnali avanzamento. Una coda vuota è svuotata; una conferma
recente con una coda giovane indica che il nodo sta tenendo il passo. Dati in sospeso vecchi indicano che sta recuperando,
mentre una coda priva di conferma recente è in ritardo. Le durate sono misurate
sul nodo sorgente, così lo scostamento dell'orologio dell'host non genera ritardi fittizi.

I nuovi nodi segnalano i byte esatti del payload UTF-8. `bufferSize` copre i payload in sospeso;
`retainedBufferSize` include anche le voci rilasciate in attesa della scadenza di retention. Nessuno dei due
rappresenta la dimensione su filesystem di SQLite, dei suoi indici o del WAL. Un singleton mantenuto da
trigger transazionali insieme a ricerche indicizzate fornisce lo stato senza scansionare
l'intera coda a ogni polling. Gli schemi legacy usano un fallback misurato.

L'oggetto facoltativo `evidence` sopravvive alla sostituzione del daemon e alla normale retention:

| Campo | Significato |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Ambito della cronologia registrata; non viene dedotta alcuna garanzia per i dati precedenti |
| `producedThrough` | Sequenza locale più alta generata in questo buffer |
| `releasedThrough` | Sequenza contigua non più in sospeso; può includere scarti o espulsioni |
| `committedThrough` | Ricevute contigue e durevoli dei payload a partire da `firstTrackedId`; si ferma a una voce in sospeso, non verificata o persa |
| `committedRows` | Voci confermate da un commit iniziale su database o da una successiva riconciliazione vincolata al payload |
| `discardedRows` | Voci rifiutate permanentemente e rilasciate dopo aver registrato il rifiuto |
| `unverifiedRows` | Voci rilasciate prive di prova durevole del payload |
| `evictedRows` | Voci non consegnate rimosse dai limiti locali del buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamp persistenti per i commit confermati e le perdite note |
| `reconciliation` | Valori successivi `verifiedRows`, `restoredRows`, `lastReconciledAt` e ambito della prova (`master` o `source`) |

Un conteggio di `unverifiedRows` pari a zero copre questa epoca registrata a partire da `firstTrackedId`.
Le righe più vecchie nel buffer possono avere `syncOutcome = NULL` perché il loro ricevitore è precedente
alla contabilizzazione delle ricevute. Tale assenza non dimostra né la persistenza né la perdita;
queste righe si trovano al di fuori di questa frontiera di riconciliazione e non vengono certificate silenziosamente.

Questi campi di sequenza sono stringhe, per preservare la precisione degli interi. La frontiera
anteriore alla prima voce tracciata indica che nessuna ricevuta contigua è stata ancora dimostrata.
I contatori si applicano all'epoca di tracciamento dichiarata. Le perdite restano visibili anche quando la
coda si svuota; un riavvio o un passaggio di retention non deve cancellarle.

Il master rende persistente l'esito di ciascuna ricevuta nella stessa transazione dei relativi dati.
Una risposta persa e un batch ripetuto mantengono tale esito: uno scarto precedente non
diventa mai un duplicato confermato. Se la registrazione di uno scarto fallisce, la sorgente mantiene
quella voce in sospeso. A partire dalla migrazione `015_persistent_metrics`, le metriche vengono
scritte tramite l'adattatore PostgreSQL di Titan nella stessa transazione. Le ricevute riuscite
dimostrano quindi che sia il payload sia la relativa voce nel registro sono stati confermati. Il
timestamp originale della misurazione e il nodo sorgente autenticato vengono preservati.

Sui daemon slave aggiornati, l'adattatore SQLite di Titan scrive la cronologia dei grafici e
l'outbox di replica in un'unica transazione. Una scrittura fallita sull'outbox annulla entrambe le operazioni;
i nuovi tentativi con gli stessi ID di campione non accodano duplicati. Questo sostituisce il
watermark di polling che poteva saltare campioni in ritardo. La retention dei grafici non rimuove mai
le voci dell'outbox non ancora consegnate.

Le `unverifiedRows` storiche non vengono promosse automaticamente da un aggiornamento. Una destinazione
in-memory precedente potrebbe aver ricevuto valori senza rendere persistenti i rispettivi campioni
originali. I nodi più vecchi possono ricevere subito nuove ricevute durevoli, ma necessitano di un proprio
aggiornamento del backend per ottenere l'outbox locale atomica. I limiti del buffer e i contatori delle perdite note
continuano ad applicarsi; vedi la [diagnostica della persistenza delle metriche](./observability.md#metric-persistence-and-confirmation).

### Riconciliazione delle ricevute storiche delle metriche {#reconcile-historical-metric-receipts}

Usa `omnitron --json node reconcile <node>` per ispezionare le voci delle metriche conservate e rilasciate.
Aggiungi `--restore` quando intendi riparare la cronologia identificata.
Le pagine sono limitate per numero di voci e byte, fissano l'epoca/frontiera della sorgente e restituiscono
un cursore keyset. La raccolta normale e la replica continuano in modo indipendente.

Un campione corrisponde solo quando nome della metrica, applicazione, nodo sorgente, etichette,
timestamp originale e valore coincidono. I grafici ricampionati non sono campioni sorgente esatti.
Il riutilizzo di un'identità con contenuto diverso fa fallire la transazione. La cronologia mancante
viene ripristinata utilizzando la stessa identità stabile del campione e lo stesso adattatore PostgreSQL di Titan
della normale acquisizione. Il ripristino di un punto vecchio non sostituisce il valore più recente del gauge.

Il registro `sync_reconciliations` del master registra una nuova prova `present` o `restored`,
l'hash del payload, l'identità del campione, l'epoca sorgente, l'esito originale nel registro,
l'ID della ricevuta e l'ora di verifica. Campioni ripristinati, prove e contatori riepilogativi
vengono confermati insieme. L'attestazione originale `sync_ingested` viene preservata: una riparazione oggi
non dimostra che il ricevitore legacy abbia confermato i dati al momento della consegna originale.

Sulla sorgente, la prova deve corrispondere al payload immutabile ancora conservato e all'epoca.
Il relativo registro, il decremento di `unverifiedRows` e l'incremento di `committedRows`
vengono confermati in un'unica transazione SQLite WAL/FULL. La conferma riserva il
writer SQLite prima di leggere lo snapshot della sorgente, così l'acquisizione live concorrente
non può invalidare un upgrade differito da lettura a scrittura. I valori originali `syncOutcome` e `syncedAt`
restano invariati. Pagine ripetute e risposte perse non possono conteggiare o ripristinare una voce
due volte. Riprova lo stesso cursore dopo un errore; non è necessario alcun reset della coda né ripristino del database.
Altre categorie, payload eliminati dalla potatura, voci rifiutate, contenuti in conflitto
e un'altra epoca non possono essere certificati tramite questo percorso di recupero delle metriche.

Il registro facoltativo dispone della propria cronologia con checksum `sync_reconciliation_migrations`,
mediante il runner pubblico delle migrazioni di Omnitron tramite Titan/Kysera. Aggiunge
due tabelle e lascia invariato il registro principale. Un worker revisionato compilato con
lo stesso codice può riconciliare un nodo più vecchio affiancandosi al daemon in esecuzione, senza
modificare la titolarità delle applicazioni né le unit di servizio. Fissa e verifica il worker, utilizza
le dipendenze native esistenti del nodo e testa prima la riapertura del relativo database con il
runtime più vecchio. La CLI normale utilizza RPC e non installa mai un worker implicitamente.

Il ripristino rispetta `monitoring.metrics.historyMaxAge`; i dati già confermati e mancanti
dopo la retention non vengono ripristinati silenziosamente. Una prova registra un commit passato, non
la conservazione indefinita del payload né la disponibilità di repliche/backup. I registri delle prove conservano
hash e identità indipendentemente dalla retention di grafici e code, senza i payload
completi. Finché permane qualsiasi lacuna storica irrisolta o perdita registrata, la
frontiera contigua è prudenziale e può restare al proprio confine precedente. Avanza
oltre tale incertezza solo quando tutte le lacune sono risolte e non restano perdite
note. CLI e Console distinguono i conteggi verificati/ripristinati dalla cronologia
irrisolta; un registro delle prove illeggibile rimane un errore diagnostico esplicito.

### Cronologia prima delle ricevute di consegna {#history-before-delivery-receipts}

I dati precedenti a `firstTrackedId` non dispongono di una prova di consegna durevole originale. Il normale comando `node reconcile` rimane deliberatamente all'interno della frontiera tracciata. Un audit separato della cronologia conservata può stabilire cosa esiste attualmente senza riscrivere le attestazioni originali né spostare indietro tale frontiera.

Seguire questo ordine durante il recupero della cronologia legacy:

1. Conservare snapshot SQLite consistenti sui rispettivi nodi di origine prima che la retention della coda rimuova ulteriori evidenze. Inventariare gli snapshot meno recenti e i backup PostgreSQL; escludere i database di validazione e i record sintetici di smoke test.
2. Verificare le identità delle sorgenti sovrapposte rispetto al loro contenuto completo. Unire gli snapshot ripetuti in base alla sequenza di buffer originale o all'UUID del log. Registrare gli hash dei file sorgente, i limiti temporali esatti, i conteggi delle righe ed eventuali intervalli di sequenza mancanti.
3. Ispezionare le pagine delimitate rispetto alla destinazione. Una metrica deve corrispondere al nome originale, al valore, al timestamp e alle etichette normalizzate. Un gauge ricampionato non è una misurazione originale. I vecchi log SQLite conservavano i millisecondi anziché la sequenza in microsecondi trasmessa: confrontare alla precisione conservata, includendo tutti i campi strutturati e il numero di record uguali.
4. Ripristinare solo i record idonei mancanti. `reconcileHistoryPage` utilizza l'adattatore di transazione PostgreSQL di Titan; payload, prove di pagina e contatori di avanzamento vengono confermati insieme con impostazioni PostgreSQL durevoli. Mantenere espliciti il trasporto autenticato, il runtime nativo e i budget di memoria/pagina nel worker di manutenzione revisionato. Il daemon non ne installa né ne esegue mai uno implicitamente.
5. Ripetere un confronto dei contenuti in sola lettura dopo il ripristino. Conservare gli snapshot e il report di audit, includendo eventuali intervalli non risolti o limitazioni di precisione.

I file raw possono fornire eventi aggiuntivi assenti dagli snapshot del database. Conservare i file originali sul rispettivo host, incluso un intervallo di byte fisso per i file attivi. Importare solo record con un timestamp assoluto affidabile e un'identità dell'evento non ambigua. Verificare sia il contenuto strutturato completo sia l'orario e il messaggio dell'evento esistente prima dell'inserimento: una mancata corrispondenza dei metadati costituisce un caso esplicito non risolto, non un'autorizzazione ad aggiungere un duplicato o a sovrascrivere la vecchia riga. Mantenere archiviate le righe prive di data e i record multiriga incompleti; un conteggio delle righe fisiche non equivale a un conteggio degli eventi persi.

Una collisione di orario/messaggio può essere risolta solo con ulteriori evidenze di identità. Ad esempio, due record di ciclo di vita adiacenti possono indicare valori `workerId` diversi nello stesso millisecondo. Confrontare le righe originali, i relativi hash e tutti i campi archiviati prima di trattarli come due eventi distinti. Un valore di metadati diverso da solo non stabilisce se l'evento sia mancante o se lo stesso evento sia stato trasformato.

Registrare un ripristino revisionato come un nuovo `HistoryManifest` con `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (da `historyGapDigest`), `evidenceDigest` e una `explanation` concisa. Il riferimento deve corrispondere a una sorgente già verificata sullo stesso nodo e nella stessa categoria, con un conteggio di lacune noto e positivo uguale al conteggio atteso della nuova sorgente. Il manifest originale e le prove di pagina restano invariati. Conteggi sconosciuti, impronte digitali modificate, ripristini concorrenti e record scaduti non possono chiudere una lacuna. Solo la transazione finale con ogni riga attesa e la catena di hash corretta espone la prova di ripristino separata. Si tratta di operazioni di manutenzione revisionate, non di una nuova RPC che accetta flag di risoluzione arbitrari.

`sync_history_sources` archivia i manifest immutabili e l'avanzamento; `sync_history_pages` archivia gli hash ordinati delle pagine e i risultati dei commit. La loro cronologia di migrazione separata con checksum utilizza il runner Omnitron/Titan/Kysera. Le pagine formano una catena di hash il cui digest finale e il conteggio totale delle righe devono corrispondere al manifest sorgente. Una risposta persa può ripetere la stessa pagina; dati modificati, una catena interrotta o un'identità in conflitto fanno fallire la transazione. Un'importazione parziale rimane esplicitamente parziale. La normale ingestione, i gauge in tempo reale, i contatori delle sorgenti e la titolarità delle applicazioni non vengono interessati.

Ispezionare la copertura con `omnitron node check <node>` oppure espandere **Cronologia prima delle ricevute · copertura e lacune** nella diagnostica del nodo della Console. Entrambi leggono lo stesso DTO `history`: limiti temporali della sorgente, righe verificate/attese, conteggi presenti/ripristinati, ora di verifica, precisione del timestamp conservata e lacune esplicite. Una lacuna recuperata mostra la propria spiegazione, l'ora di verifica e l'ID sorgente separato sotto `resolved`; le lacune non risolte restano visibili. Un intervallo di sorgente verificato non certifica la cronologia precedente. Un numero sconosciuto di righe mancanti rimane sconosciuto; una coda vuota non può trasformarlo in zero.

Rispettare la policy di retention configurata durante la riparazione. Il ripristino delle metriche rifiuta i punti oltre il proprio orizzonte storico. I log mancanti al di fuori dell'orizzonte di log selezionato vengono conteggiati come `expiredRows` e rimangono negli archivi sorgente conservati; non vengono reinseriti solo per essere nuovamente eliminati dal pruning. Le prove di commit descrivono un audit in un determinato momento, non la conservazione permanente di ogni payload. I backup del database possono dimostrare in modo indipendente gli UUID dei log esistenti e il loro contenuto completo senza creare una seconda copia nella tabella attiva.

### Bundle nativi riproducibili per i nodi {#reproducible-native-node-bundles}

Preparare gli aggiornamenti del daemon nativo accanto alla versione in esecuzione. Un bundle che include `package-lock.json` viene installato con `npm ci --omit=dev`; l'installer rifiuta qualsiasi modifica a quel lock prima di pubblicare la directory candidata. I bundle meno recenti privi di lock mantengono il proprio percorso di installazione, ma le versioni delle relative dipendenze transitive non sono bloccate. Includere e validare un file di lock quando si prepara un rollout ripetibile della flotta.

Installazione e attivazione sono fasi separate. L'installazione verifica l'hash dell'archivio, installa in una nuova directory adiacente, esegue la relativa CLI e registra l'albero delle dipendenze risultante. Il riutilizzo di quella versione verifica la sua ricevuta di installazione completa. Non ripara una release in esecuzione sul posto. Le dipendenze native devono essere compilate e testate rispetto al sistema operativo, all'architettura e al runtime Node di destinazione; un runtime congelato su macOS non è un bundle Linux.

Un daemon che detiene ancora i processi applicativi richiede un riavvio controllato per un aggiornamento completo del nodo. Acquisire prima l'inventario esatto delle applicazioni in esecuzione e arrestate, la policy di avvio del progetto, la versione corrente del framework, la service unit, lo stato privato e la coda di replica. Ciascuna applicazione deve dichiarare se le proprie dipendenze siano indipendenti oppure fornire un contratto di binding del framework reversibile. Verificare sia il binding candidato sia il ripristino del binding precedente su copie isolate prima della manutenzione. Conservare le release applicative, le credenziali e i dati durante il rollback; non ripristinare mai un vecchio database di replica sopra voci raccolte dopo il backup.

Prima dell'attivazione, Omnitron legge le dichiarazioni di bootstrap su disco delle applicazioni precedentemente online tramite il lettore isolato del candidato, l'eseguibile Node in servizio, gli argomenti di preload, la directory di lavoro e l'ambiente privato. Una lettura non riuscita rifiuta la transizione prima che qualsiasi processo venga arrestato o che qualsiasi dipendenza venga ribindata; CLI e Console ricevono lo stesso errore di aggiornamento. L'ambiente rimane sul nodo e non viene scritto nelle ricevute di inventario o di ripristino. Percorsi di bootstrap identici vengono verificati una sola volta, le applicazioni offline non vengono importate e le applicazioni classiche rimangono coperte dai rispettivi contratti di binding e integrità. La lettura ha una scadenza totale di due minuti. Ciò valida il loader rispetto ai binding correnti dell'applicazione; non sostituisce il test dei binding candidati su copie isolate.

La lettura di una dichiarazione non importa ogni modulo worker. Prima di commutare un runtime applicativo isolato o fissato, verificarne il grafo fisico completo delle dipendenze npm, così come gli hash dei pacchetti e gli addon nativi. Una dipendenza dichiarata come `process`, `buffer` o `events` è un pacchetto npm anche se Node dispone di un modulo builtin con lo stesso nome; un manifest che sostituisce il builtin può superare un controllo dell'hash pur fallendo su un'importazione come `process/`. Conservare il verificatore e lo snapshot delle dipendenze di ogni registrazione insieme ai relativi artefatti e rifiutare gli snapshot incompleti prima di arrestare le applicazioni.

Aggiornare un nodo alla volta. Verificare lo stato di salute, l'autenticazione RPC e l'avanzamento della replica di ogni applicazione precedentemente in esecuzione prima di passare al nodo successivo. Un daemon in esecuzione da solo non soddisfa questo controllo. Il [flusso di lavoro di handoff del backend](./backend-handoff.md) diventa disponibile solo dopo una transizione del proprietario residente preparata separatamente; un normale aggiornamento del bundle non modifica silenziosamente la titolarità del processo né l'account di sistema.

### Aggiornamenti progressivi e sostituzione del database {#rolling-upgrades-and-database-replacement}

Aggiornare il master e i nodi in modo indipendente. I nuovi master allegano una ricevuta con versione contenente `committedIds` e `discardedIds`; i vecchi nodi ignorano il campo aggiuntivo. I nuovi nodi continuano ad accettare le vecchie conferme, registrandole come non verificate. Un worker che effettua il push solo verso un ricevitore personalizzato deve supportare il pull autenticato prima di aggiornare il proprio controller. Verificare la presenza di uno stato mesh aggiornato e di una nuova ricevuta prima di far avanzare il rollout.

Gli ID in sospeso esistenti rimangono invariati durante la migrazione SQLite. Le voci aggiunte successivamente utilizzano sul wire un'epoca di buffer casuale persistente e una sequenza. Un nuovo database locale non può quindi entrare in collisione con gli ID del database precedente nel registro del master. Una ricevuta proveniente da un'altra epoca viene rifiutata. Il ripristino di uno snapshot del database non equivale alla creazione di un nuovo database: ripristinare l'intero stato insieme e coordinare il replay con il master. Non copiare tabelle né reimpostare sequenze manualmente.

Le evidenze SQLite utilizzano il runner di migrazione pubblico di Omnitron, supportato da Titan e Kysera. Le modifiche allo schema e la cronologia delle migrazioni vengono confermate insieme. La migrazione è additiva e non prevede alcun rollback automatico distruttivo. I master meno recenti possono confermare i nuovi batch dei nodi, ma le loro ricevute restano non verificate. Dopo che un nodo inizia a emettere ID qualificati dall'epoca, il downgrade del relativo binario richiede un piano di compatibilità esplicito: un producer meno recente tornerebbe agli ID numerici e potrebbe inviare nuovamente una voce in sospeso sotto una chiave di registro diversa. I controlli di compatibilità del backend coprono sia il registro delle migrazioni del master sia quello del nodo locale. La migrazione del master `014_replication_receipts` contrassegna gli esiti storici come non verificati perché gli scarti precedenti non possono essere dedotti in modo affidabile. Il registro di deduplicazione ha una finestra di retention; non è un archivio exactly-once illimitato.

## Distribuire un aggiornamento di sistema Linux {#linux-system-delivery}

Un host Linux registrato può ricevere un operatore qualificato e un piano host mentre i servizi correnti continuano a funzionare. Tratta distribuzione e attivazione come approvazioni separate. Usa un account amministratore e conserva gli ID inbox, i digest dei manifest e le revisioni originali per ciascun host.

| Fase | Comando | Evidenze da conservare |
| --- | --- | --- |
| Identificare l'host | `omnitron fleet rollout delivery-recipient <node>` | Registrazione amministrativa fissata. Legge il record del controller senza contattare il nodo. |
| Ammettere l'archivio del ricevitore | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisione del catalogo locale dell'archivio originale e prova di qualificazione indipendente. |
| Associare il ricevitore | `omnitron fleet rollout import-receiver <binding>` | ID inbox locale e manifest per il destinatario selezionato. |
| Installare il ricevitore | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` restituisce un digest. `install` e `inspect` richiedono quel digest e il manifest originale. L'installazione lascia invariata la selezione del runtime. |
| Importare un operatore o un piano | `omnitron fleet rollout delivery-import <binding>` | Una inbox locale e un manifest separati per ciascuna distribuzione. |
| Distribuire gli input | `omnitron fleet rollout delivery <operation> <inboxId>` | Conserva il digest del destinatario ottenuto da `review`. Usalo per `operator` o `plan` e successivamente per `inbox-status` o `inspect`. |
| Esaminare lo switch | `omnitron fleet rollout system-transition prepare <inboxId>` | Usa l'inbox del **piano**, il relativo manifest, la revisione del destinatario e la revisione della selezione nativa. Verifica gli stack restituiti e i conteggi di applicazioni e container prima di approvare. |
| Osservare uno switch diretto | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` | Ispeziona le anteprime runtime conservate, riprendi l'osservazione dopo la perdita di SSH/controller o riconcilia un'installazione diretta completata in modo indipendente su un piano schema-5 non ancora tentato (`observe-external --review <sha256>` usando il digest della ricevuta `runtime update status --journal` accettata dall'host) senza arrestare i workload né rieseguire `apply`. |
| Coppia user-manager Linux | `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Posiziona un archivio operatore user-manager qualificato (`xec host-operator --user-pair`), osserva e distribuisci un piano `userDeploymentPolicy` schema-1 ed esegui o osserva il comando resident user-pair approvato (`xec update deploy <policy>` con `kind: 'user'`). |

Questi sono nomi di comandi. Usa `--help` della CLI fissata per verificare gli input richiesti.
Solo `apply` della transizione può richiedere lo switch sottoposto a revisione. Sia `apply`
che `recover` richiedono il digest di preparazione originale in `--review`, oltre al
digest del destinatario in `--recipient-review`.

Per la sostituzione diretta a freddo non presidiata A→C di tutti e tre i ruoli su Linux systemd
(incluso systemd 249, usando argomenti letterali di `systemd-run`), usa
`xec update deploy <policy>` o `xec update host-auto <policy>` quando il candidato C
annuncia `directPairRestartProtocol: 1` (qualificato su Node `22.23.4` o `24.10.0`
con due ricevute di build native consecutive `[A, C]`, testando il rollback automatico
dopo 3 controlli non integri su almeno 30s). Per gli host Linux user-manager
(`kind: 'user'`), `xec host-operator <commit> ... --user-pair` registra l'archivio
operatore user-manager verificato in `$OMNITRON_HOME/user-pair-operators/<review>`,
e `xec update deploy <policy>` guida lo staging backend a revisione singola,
il blocco/verifica/rilascio del gateway (`omnitron stack maintenance --user-hold <hex>`),
e il passaggio di consegne resident user-pair (dove `verifyManagedBoot` riverifica ricevute
installate, eseguibili, infrastruttura e alberi di rilascio tra i riavvii
resident). Usa `xec update fetch <commit> ... --baseline-catalog <file>` per
separare i download degli archivi dai lock di lettura rispetto a un `NATIVE.json` revisionato,
`xec update supersede-deploy <node-id> <request-id> --accepted <file>` per ritirare
una voce `pending: 'prepare'` obsoleta nel journal locale dopo un'installazione diretta
accettata (mai un `apply` incerto) e `xec host-client` per generare un launcher `0700`
che abbandona i privilegi root tramite `runuser` per la CLI selezionata dell'account di servizio.

**Se una risposta va persa**, mantieni la stessa inbox. Per l'installazione di un ricevitore, usa
`receiver inspect`. Per la distribuzione passiva, confronta `delivery inbox-status`
con `delivery inspect`. Per una transizione, controlla `system-transition status` /
`observe` e le ricevute originali dell'istanza e
dell'operatore prima di valutare il ripristino. L'invio di un'altra richiesta `apply`
può interrompere uno switch già in corso.

### Dove subentra l'host {#linux-host-operations}

Sul destinatario, `omnitron service system-delivery` verifica l'endpoint
registrato, l'account e l'istanza fisica prima di ricevere i file.
`omnitron service system-preview` legge entrambe le anteprime runtime conservate sotto
l'account di servizio, e `omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) supervisiona una transizione di coppia systemd sottoposta a revisione. Per gli host
Linux user-manager, `omnitron service user-operator`, `user-pair-prepare`,
`user-pair-import`, `user-pair` (`execute`, `observe`) e il worker nascosto
`omnitron service user-pair-maintenance` gestiscono il posizionamento dell'operatore in lease, l'associazione del piano,
i blocchi del gateway e l'esecuzione monouso. La riconciliazione lato host può ispezionare un'operazione interrotta.
L'avvio forward dopo una sostituzione esterna richiede un digest `review-forward`
separato. `omnitron service system-transition-worker` è un worker nascosto
avviato dal meccanismo di transizione. Non invocarlo manualmente.

Consulta la [guida all'aggiornamento dell'host 0.4.47](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md),
la [guida al deployment](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/DEPLOYMENT.md) e la
[guida alla capacità del cluster](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/CLUSTER-CAPACITY.md)
per gli input di qualificazione, le condizioni di ammissione, le policy di capacità delle repliche e le procedure di ripristino.

### Capacità del cluster e ammissione progressiva {#cluster-capacity-and-rolling-admission}

Dichiara il campo opzionale `capacity` (`StackCapacity`) su uno stack in `omnitron.config.ts` per
calcolare le repliche richieste (`serving + reserveNodes` a partire da picco di connessioni, picco di
richieste al secondo e margine operativo) e il costo minimo opzionale dell'host. I deployment progressivi
del cluster si mettono in pausa automaticamente se rimangono meno di `required - 1` altri host pronti
(con osservazioni recenti `<= 30s`), danno priorità al proprietario della migrazione seguito dagli
slot confermati vuoti o arrestati e fissano l'allocazione del database Redis a livello di stack prima
della selezione per nodo. Ispeziona e prepara le aggiunte con
`omnitron topology capacity <project> <stack> [--draft]`.

## Pattern multi-regione {#multi-region-patterns}

Usa un ID cluster e un database di autorità distinti per ciascuna regione indipendente. Un
singolo control plane cross-regione richiede che ogni partecipante raggiunga lo stesso
nodo primario scrivibile entro il budget del proprio lease. I nodi amministrati in modo indipendente possono
utilizzare l'inventario e la replica della flotta senza registrarsi in un cluster.

## Perdita di connettività e failover del database {#connectivity-loss-and-database-failover}

Un controller partizionato perde la propria autorità utilizzabile quando il rinnovo fallisce o la
scadenza locale viene superata. Un worker che non riesce a leggere il nodo primario autorevole
rifiuta un nuovo effetto di arresto. Uno standby leggibile non può autorizzare un arresto.
Dopo il ripristino di un database, confronta la cronologia dei lease ripristinata con le epoche
accettate dai destinatari. Un'epoca precedente o un'incarnazione in conflitto alla stessa
epoca richiede riconciliazione. Mantieni i proprietari delle applicazioni esistenti e ispeziona
le ricevute dei nodi prima di ritentare un'operazione parziale.

## Operazioni {#operations}

| Obiettivo | Comando |
| ---- | ------- |
| Verificare lo stato del cluster | `omnitron cluster status` |
| Rilasciare la leadership corrente (amministratore) | `omnitron cluster step-down` |
| Registrare un nodo | `omnitron node add --name N --host H ...` |
| Verificare tutti i nodi | `omnitron node check` |
| Elencare i membri della flotta e i blocchi | `omnitron fleet list` |
| Impostare un blocco di posizionamento (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Riprendere un membro in drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Rilasciare un membro offline in drain (amministratore) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Connettività per singolo nodo | `omnitron node check <id>` |
| Test di consegna degli avvisi | `omnitron node alert-drill <node> [--reconnect]` |
| Riconciliare le metriche del worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stato della flotta | `omnitron fleet status` |
| Salute della flotta | `omnitron fleet health` |
| Metriche della flotta | `omnitron fleet metrics` |

## Anti-pattern {#anti-patterns}

- **Considerare un leader osservato come autorizzazione per un effetto successivo.** Richiedi
  un'epoca corrente nella transazione del database o presso il destinatario remoto.
- **Database indipendenti per controller nello stesso namespace di coordinamento.** Tutti i
  contendenti devono usare un'unica autorità scrivibile il cui ripristino preservi le epoche.
- **Mescolare il voting legacy tra peer con i lease PostgreSQL.** Fai transizionare tutti i
  partecipanti abilitati tramite un piano sottoposto a revisione prima di ammettere lavoro coordinato.
- **Eliminare le righe di lease scadute.** Questo azzera le epoche di fencing; rilascia la titolarità
  senza eliminarne la cronologia.
- **Attese illimitate su pool o lock.** Configura scadenze finite per l'acquisizione dal pool;
  le operazioni sui lease limitano già le istruzioni SQL e le attese sui lock.
- **Trattare `OmnitronSync` come RPC a bassa latenza.** È una replica
  batch con una cadenza nominale di pull dal master di 15 s. Per il coordinamento
  in tempo reale tra daemon, usa RPC dirette verso il servizio
  pertinente.
- **Modificare `data/daemon-state.db` di uno slave aspettandosi che si propaghi.**
  Gli slave dipendono dalla configurazione del master. Le modifiche vengono sovrascritte alla
  sincronizzazione successiva.

## Vedi anche {#see-also}

- [Architettura](./architecture.md#cluster-subsystem) — dove si
  colloca il cluster
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Riferimento servizi](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campi di configurazione del cluster
