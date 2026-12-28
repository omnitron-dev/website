---
sidebar_position: 4
id: "it/omnitron/daemon"
slug: "/it/docs/omnitron/daemon"
title: "Il daemon"
description: "Il supervisore a lunga esecuzione — ciclo di vita, stato e superficie RPC."
locale: "it"
canonicalId: "omnitron/daemon"
canonicalSha256: "ab14056d2b8b2099"
---

# Il daemon {#daemon}

Il backend serve la CLI, la Console e la mesh. Nella modalità accoppiata
predefinita gestisce anche i processi delle applicazioni. L'esecuzione residente
opzionale mantiene tali processi in un owner separato, in modo che il backend
possa essere sostituito senza riavviarli. Consulta
[sostituzione del backend](./backend-handoff.md) per la finestra di
manutenzione iniziale, gli ambienti supportati, la validazione degli artefatti
e il ripristino.

Il ciclo di vita descritto di seguito si riferisce alla modalità accoppiata. In
modalità residente, il ritiro del backend preserva l'owner; uno spegnimento
esplicito arresta comunque le applicazioni.

Verificato rispetto a `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — classe principale del daemon
- `daemon.rpc-service.ts` — servizio esposto a Netron
- `daemon.module.ts` — cablaggio del modulo Titan
- `daemon-client.ts` — client RPC tipizzato (usato dalla CLI)
- `daemon-entry.ts` — entrypoint standalone
- `daemon-scheduler.ts` — pianificatore di task periodici
- `pid-manager.ts` — lock su file PID e controllo di attività
- `daemon-state-store.service.ts` — archiviazione transazionale dello stato su SQLite
- `state-store.ts` — snapshot delle applicazioni e intento di esecuzione
- `execution-owner.ts` — owner indipendente delle applicazioni
- `backend-supervisor.ts` — guardian del backend
- `backend-upgrade.ts` — handoff validato del backend
:::

## Ciclo di vita {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## Avvio e diagnostica dei nodi {#startup-and-node-diagnostics}

Un nodo master prepara il proprio database del control plane prima che Titan
inizializzi in modo eager i provider. La CLI in foreground, la CLI scollegata e
la supervisione nativa condividono questo percorso. Se `OMNITRON_DATABASE_URL` è
configurata, viene utilizzato il database fornito senza creare un container
PostgreSQL locale. `--no-infra` salta il provisioning Docker, ma inizializza
comunque lo schema del master tramite il runner di migrazione condiviso Kysera.
Un nodo slave mantiene il proprio ciclo di vita SQLite e non si connette a
PostgreSQL.

Durante l'handoff del backend, questa fase verifica esclusivamente la
compatibilità dello schema; non esegue né provisioning né migrazioni. Errori del
database o di migrazione interrompono l'avvio prima di rivendicare l'owner
residente o pubblicare i listener, conservando la causa concreta nella
diagnostica di avvio. Prepara le modifiche allo schema prima di sostituire un
backend.

`omnitron up` avvia un daemon scollegato e rilascia sia i riferimenti al
processo figlio sia quelli all'event loop IPC. La CLI termina dopo i controlli
di disponibilità mentre il daemon continua a girare. Lo stderr dell'avvio viene
accodato al log di boot segnalato dal comando, inclusi gli errori verificatisi
prima che l'RPC diventi disponibile.

L'API Nodes espone `getNodeDaemonStatus`, `getNodeDaemonHealth` e
`getNodeDaemonMetrics` per ogni nodo registrato. Le richieste locali utilizzano
gli stessi reader live del daemon usati dalla CLI; le richieste remote
utilizzano la mesh autenticata. `reachable: false` include il motivo dell'errore
e nessuna risposta. Non è un verdetto sullo stato di salute e un errore remoto
non ripiega mai sui dati del nodo locale.

### Arresto durante l'avvio {#shutdown-during-startup}

Il daemon registra le operazioni di cleanup prima che Titan installi i propri
gestori di segnale. Se `SIGTERM` o `SIGINT` arriva durante l'avvio, smette di
avviare nuove fasi di startup e stack abilitati. Il primo task di arresto di
Titan attende il completamento dell'operazione di avvio corrente e di eventuali
spawn o riavvii in corso dell'health monitor prima che il cleanup chiuda le
relative risorse. La scadenza di arresto esistente di Titan continua ad
applicarsi: un'operazione che non riesce a concludersi viene segnalata come
errore di arresto, non come cleanup riuscito.

Un avvio interrotto non annuncia `daemon.started` né la disponibilità di un
backend sostitutivo. La diagnostica di avvio rimane in stato di errore se
un'operazione effettiva è fallita mentre l'arresto era pendente. Le
applicazioni di un owner residente continuano a girare quando termina solo il
suo backend; un comando esplicito `omnitron down` richiede comunque l'arresto
delle applicazioni. Il monitoraggio dell'event loop e il gestore del segnale di
reload vengono dismessi insieme al backend.

## Gestore PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Gestisce il file di lock del daemon `~/.omnitron/daemon.pid`. Responsabilità:

- **Acquisizione** all'avvio: scrive `process.pid` nel file con
  un'apertura esclusiva. Se il file esiste e il PID al suo interno
  è ancora attivo, interrompe l'operazione.
- **Verifica della firma.** Il file contiene una firma di avvio del
  processo (PID + impronta dell'istante di avvio). Un PID obsoleto
  con lo stesso valore numerico di un nuovo processo riciclato viene
  rilevato e trattato come terminato.
- **Controllo di attività (liveness sweep).** Una verifica periodica
  assicura che il detentore del lock sia ancora attivo; lo reclama se
  il processo si è bloccato senza rilasciarlo.
- **Rilascio** su `SIGTERM` / `SIGINT` / uscita normale.

Quando `omnitron up` segnala "daemon already running", questo è il
controllo che è scattato.

## Archiviazione dello stato — `state-store.ts` {#state-store--state-storets}

Rende persistente l'intento del daemon in una riga chiave/valore **basata su
SQLite** (`DaemonStateStore`, chiave `state_kv` `orchestrator:persisted-state`)
collocata insieme alle altre superfici di stato del daemon (lock PID, registro
dei progetti, registro dei nodi, indice dei backup). Le transazioni SQLite in
modalità WAL eliminano il rischio di scritture parziali (torn-write) da cui
proteggeva il precedente schema JSON con `fsync` + rinomina atomica. Le
scritture sono serializzate tramite una catena interna di Promise affinché
chiamate consecutive a `save()` non si sovrappongano mai; i chiamanti usano
un'API sincrona e la scrittura effettiva viene attesa in background.

Ogni voce persistita di un'applicazione registra `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` e `port`:

| Modalità    | Quando                                                              | Layout                                                    |
| ----------- | ------------------------------------------------------------------- | --------------------------------------------------------- |
| `classic`   | L'app è stata avviata tramite il launcher classico (singolo fork)   | Un PID + stato per app                                    |
| `bootstrap` | L'app è stata avviata tramite il supervisore PM (per processo)      | PID + stato per processo, l'app padre aggrega             |

**Migrazione legacy.** Al primo avvio del codice basato su SQLite,
se esiste un vecchio `~/.omnitron/state.json`, viene letto una sola
volta, migrato nella riga SQLite ed eliminato (unlink). Dopodiché il
file JSON non ricompare più.

Lo stato viene reso persistente a ogni transizione di stato (avvio,
arresto, crash, riavvio). Un crash del daemon stesso lascia la riga
in uno stato coerente: al riavvio successivo, il daemon reidrata lo
stato e rilancia tutto ciò che era in esecuzione.

### Permessi dei file e lock SQLite {#file-permissions-and-sqlite-locks}

Lo stato, i certificati di ripristino e il journal dei log utilizzano directory
accessibili solo al proprietario (`0700`) e file (`0600`) sui sistemi POSIX. I
controlli dei permessi su un database SQLite aperto ispezionano i metadati senza
aprire o chiudere un altro descrittore. La chiusura di qualsiasi descrittore per
lo stesso inode può annullare i lock SQLite del processo, anche quando il
descrittore è stato aperto solo per restringere i permessi
([guida ai lock di SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Se i permessi esistenti necessitano di riparazione, Omnitron esegue l'operazione
senza seguire i collegamenti simbolici (no-follow) e con verifica del
proprietario in un processo Node separato di breve durata e ne verifica il
risultato. I database già privati non richiedono alcun sottoprocesso. I
collegamenti simbolici e gli hard link aggiuntivi vengono rifiutati. La
protezione equivalente su Windows dipende dalle ACL del sistema operativo; le
modalità POSIX non stabiliscono il controllo degli accessi su Windows.

Usa l'API di backup online di SQLite per i database attivi. Non copiare,
sostituire o rimuovere i file WAL/SHM di un database attivo. Uno stato di
ripristino mantenuto in memoria non costituisce una prova sufficiente per
l'attivazione: le transizioni di schema richiedono un certificato aggiornato e
leggibile in modo durevole che identifichi il backend e l'owner in esecuzione.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` verifica l'esclusione
dei writer tra processi, i reader ripetuti, la visibilità dei commit e i permessi
dei file rispetto al runtime compilato; la build CI lo esegue prima di
accettare le modifiche.

## Pianificatore del daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Un piccolo insieme di job periodici registrati su `titan-scheduler`
e legati al ciclo di vita del daemon. `registerDaemonJobs()` collega:

| Job                  | Cadenza                                              | Note                                                  |
| -------------------- | ---------------------------------------------------- | ----------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (predefinito 5 s)      | Rileva lo stato delle app, registra tramite `titan-metrics` |
| `log-rotation`       | 60 s                                                 | `LogManager.checkRotation`                            |
| `session-cleanup`    | 5 min                                                | Solo master (richiede il servizio auth / PG)          |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (predefinito 15 s) | Solo master (richiede PG)                             |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (predefinito 15 s) | Solo master (richiede PG)                             |

I job riservati al master vengono saltati in una configurazione
standalone a nodo singolo in cui i servizi auth / alert / fleet non
sono collegati.

## Configurazione del daemon {#daemon-configuration}

La configurazione propria del daemon (non la configurazione di
progetto / ecosistema) risiede nell'oggetto `DEFAULT_DAEMON_CONFIG` —
la maggior parte degli operatori non la tocca mai. Valori:

| Campo                                | Predefinito                                                  |
| ------------------------------------ | ------------------------------------------------------------ |
| `socketPath`                         | `~/.omnitron/daemon.sock`                                    |
| `port` (TCP)                         | `9700`                                                       |
| `host` (TCP)                         | `127.0.0.1`                                                  |
| `httpPort`                           | `9800`                                                       |
| `pidFile`                            | `~/.omnitron/daemon.pid`                                     |
| `stateFile`                          | `~/.omnitron/state.json`                                     |
| `logDir`                             | `~/.omnitron/logs`                                           |
| `role`                               | `master`                                                     |
| `cluster.enabled`                    | `false`                                                      |
| `cluster.discovery`                  | `postgres`                                                   |
| `cluster.clusterId`                  | `'default'`                                                  |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                                  |
| `cluster.heartbeatInterval`          | `2 000 ms`                                                   |
| `secrets.provider`                   | `file` (vault attivo in SQLite `daemon-state.db`)            |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (percorso di importazione legacy)  |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                             |
| `healthMonitor.concurrency`          | `20`                                                         |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                                     |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                                    |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (storico dell'uptime)                                   |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h per segmento della barra)                 |

Sovrascrivibile tramite flag CLI su `omnitron up` o tramite il file di
configurazione del daemon (avanzato — non fa parte della configurazione
dell'ecosistema di progetto).

### Limiti alle richieste della Console {#console-request-limits}

Il daemon condivide un unico limitatore Netron tra HTTP e WebSocket. Configura `requestRateLimit` nelle impostazioni del daemon. I valori predefiniti sono 3.000 richieste per client e 6.000 totali per finestra di 60 secondi. Il cambio di trasporto o l'apertura di un'altra scheda consuma la stessa quota. La vecchia impostazione `httpRateLimit` copre entrambi i listener. Se sono presenti entrambe le impostazioni, `requestRateLimit` ha la precedenza.

Il gateway della Console sovrascrive `X-Forwarded-For` e `X-Real-IP` su HTTP e WebSocket. Con l'impostazione predefinita `trustProxy: false`, i client dietro lo stesso proxy condividono la quota del relativo indirizzo socket. Imposta `trustProxy: true` solo quando l'accesso ai listener upstream è limitato a quel proxy attendibile. Il socket Unix amministrativo locale dispone del proprio confine di accesso a livello di sistema operativo. [Budget delle richieste Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Superficie RPC — servizio `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Il daemon registra `@Service({ name: 'OmnitronDaemon' })` sul
bus Netron. Verificato da
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Il daemon verifica questi ruoli per ciascuna richiesta.

| Ruolo        | Membri                               | Metodi                                                                  |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Lettura del control-plane | `viewer`, `operator`, `admin`, `service_role` autenticato | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operazione del control-plane | `operator`, `admin`, `service_role` autenticato | `getEnv` (valori oscurati), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | solo `admin`                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonimo      | chiunque abbia accesso al socket     | `ping` (allowAnonymous) |

### Metodi, per finalità {#methods-by-intent}

#### Ciclo di vita delle app (`operator`) {#app-lifecycle-operator}

| Metodo                                                          | Restituisce                      |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` richiede un processo del pool esplicitamente dichiarato e un intero sicuro positivo.
Restituisce il `ProcessInfoDto` esistente; leggi `processes` per verificare le
`instances` osservate del pool selezionato e il valore invariato di `declaredInstances`.
Il ridimensionamento dura fino al riavvio e lascia abilitato lo scaling automatico.
L'owner applica i limiti configurati per il pool e deve annunciare `processPoolResize@1`;
un owner precedente rifiuta l'operazione prima della mutazione. Questa capacità opzionale
non impedisce un aggiornamento del backend quando l'owner rimane invariato.

`restartAfterChange` è l'operazione automatica di aggiornamento dei sorgenti usata dalla
modalità watch dell'SDK. Fornisci il nome canonico dell'applicazione, la generazione e la
revisione della dichiarazione osservati in `getWatchStatus()`. L'execution owner deve
annunciare `sourceRefresh@1`; prima di riavviare, rifiuta i binding obsoleti, il watching
disabilitato e le applicazioni con release bloccata. La risposta è l'esatto
`SourceRefreshReceipt` dell'owner: `{ process, source }`. `process` conferma una nuova
generazione online; `source` riporta la stessa generazione insieme a `name`, `directory` e
`definitionRevision`. Una successiva lettura dell'inventario non deve sostituire questa
conferma. Una build riuscita da sola non dimostra che un'applicazione l'abbia caricata.
I probe di health dell'applicazione restano separati dalla ricevuta di aggiornamento.

#### Ispezione (`viewer`) {#inspection-viewer}

| Metodo                                                          | Restituisce                      |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Evidenza degli artefatti installati per applicazione |
| `getDependencyGraph({ name })`                                  | Oggetto grafo                    |
| `inspectSourceWatch({ name })` | L'osservazione attuale dei sorgenti dell'applicazione e l'ultima ricevuta dell'owner |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Ispezione dell'owner e dell'ambiente {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` restituisce il
timbro di build pulita dell'owner osservato. Il nodo verifica il proprio lease attivo
del controller. Per un owner legacy, verifica il processo supervisionato e il runtime
sigillato prima di ricontrollare il lease. Il normale polling dello stato non esegue
alcuna scansione su disco. Consulta [ammissione della release applicativa](./releases.md#build-and-inspect).

`getEnv({ name })` restituisce i valori di ambiente oscurati. `revealEnv({ name })`
richiede un amministratore e rilascia i valori in chiaro solo dopo che il database di
audit ha confermato la scrittura. Un nodo privo di archiviazione di audit può comunque
restituire i valori oscurati.

#### Controllo del watch (`operator`) {#watch-control-operator}

| Metodo                                                          | Restituisce                      |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Sospende l'osservazione per un'applicazione e restituisce la relativa ricevuta |
| `resumeSourceWatch` | Ripristina la registrazione identificata da tale ricevuta |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Amministrazione (`admin`) {#admin-admin}

| Metodo                                                          | Restituisce                      |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Heartbeat (anonimo) {#heartbeat-anonymous}

| Metodo                                                          | Restituisce                      |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Infrastruttura RPC (`admin`) {#rpc-plumbing-admin}

| Metodo                                                          | Restituisce                      |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (qualsiasi valore restituito dal metodo invocato) |

`exec` è il canale attraverso cui instrada `omnitron exec api users findById u_42`.
È **riservato agli amministratori** — invocare metodi arbitrari su un'app
gestita è un'operazione privilegiata.

## Flusso di autenticazione {#auth-flow}

L'autenticazione è intenzionalmente suddivisa tra i trasporti:

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

L'esclusione dell'autenticazione su socket Unix è **intenzionale**: i permessi
`0o600` sul file garantiscono che solo l'UID del daemon possa aprirlo. Se il sistema
operativo ti autorizza a scrivere sul socket, il daemon si fida della richiesta.
TCP e HTTP richiedono sempre un JWT.

## Client del daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

L'API operatore espone il client locale tipizzato tramite
`@omnitron-dev/omnitron/operations`. Si connette al socket Unix dell'owner del
daemon e dispone della stessa autorità della CLI locale. Tienilo sull'host
dell'operatore, mai nel codice del browser.

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

I client TCP locali e della flotta condividono la gestione del ciclo di vita
della connessione. Le chiamate concorrenti condividono un unico tentativo di
connessione; gli handle di servizio mantenuti si riconnettono dopo la sostituzione
del backend. Connessione, raggiungibilità e chiusura hanno limiti distinti.
Una risposta persa in volo fa fallire la chiamata senza rieseguirla. Consulta
[client RPC a lunga durata](./backend-handoff.md#long-lived-rpc-clients) prima
di aggiornare un'applicazione che mantiene un client tra una sostituzione e
l'altra del backend.

## Riavvio automatico e backoff {#auto-restart-and-backoff}

Le applicazioni ereditano le impostazioni `supervision` dell'ecosistema.
Puoi sovrascriverle per una singola app con `apps[].restartPolicy`. Per impostazione
predefinita, possono iniziare fino a cinque riavvii automatici in una finestra
mobile di 60 secondi. Il primo tentativo attende 1 s. I tentativi successivi
nella stessa finestra usano un backoff esponenziale fino a 30 s.
Imposta `maxRestarts: 0` o `enabled: false` nella policy di riavvio dell'app
per disabilitare i tentativi automatici.

Se uno script classico esaurisce i propri tentativi e fallisce ancora, l'owner lo
contrassegna come `crashed`, emette `app:escalated` e attende dieci minuti prima di
riprovare con un nuovo budget. Per i processi figli supervisionati da Titan,
l'esaurimento del budget termina il ripristino automatico di quel figlio. Un
fallimento di un figlio critico viene escalato al relativo supervisore.

Usa `omnitron stop <app>` durante il backoff o il periodo di attesa per annullare
l'avvio in sospeso. L'app rimane ferma finché non viene richiesto un nuovo avvio.
Quando sei pronto, esegui `omnitron start <app>`. Per uno stack fermo, usa
`omnitron stack start <project> <stack>` per ripristinare insieme le sue applicazioni.

## Scenari di guasto {#failure-scenarios}

| Scenario                                  | Cosa fa il daemon                                                 |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Un'app classica termina durante uno stop richiesto | Contrassegna l'app come fermata                         |
| Un'app classica termina in modo imprevisto | Registra l'uscita e applica la policy di riavvio configurata    |
| Il processo figlio si blocca (nessun heartbeat) | Il probe di health fallisce; riavvio dopo il periodo di grazia |
| Il daemon stesso va in crash              | systemd / launchd lo riavvia; lo stato SQLite persistito viene ripristinato |
| Il PID nel lock-file è attivo ma il daemon è bloccato | `omnitron kill` rimuove forzatamente il lock        |
| Due `omnitron up` in competizione         | Il secondo perde il lock sul PID ed esce con errore               |
| Errore di archiviazione nel salvataggio dello stato | Registra a livello error; lo stato in memoria continua; il flush successivo riprova |
| Disco pieno                               | Persistenza dello stato e log falliscono in modo esplicito        |
| Split del cluster (cluster.enabled)       | Entrambi i lati possono eleggere un leader; un `step-down` manuale risolve |

## Runbook operativo {#operating-runbook}

| Obiettivo | Comando |
| ------------------------------------- | ------------------------------------------------ |
| Il daemon è attivo? | `omnitron ping` |
| Cosa è in esecuzione in questo momento? | `omnitron status` / `omnitron --json status` |
| Arresto forzato | `omnitron down` (arresto controllato) o `omnitron kill` (forzato) |
| Applicare le modifiche alla policy di avvio del daemon | Preparare e verificare una [sostituzione del backend](./backend-handoff.md), oppure pianificare un riavvio |
| Vedere il detentore del lock | `cat ~/.omnitron/daemon.pid` |
| Ispezionare lo stato di sostituzione/ripristino | `omnitron backend status` |

Non eliminare `daemon-state.db` per reimpostare un processo: contiene le registrazioni di progetti e nodi, il vault cifrato dei segreti (`state_kv`), l'intento di esecuzione e l'indice dei backup (eventuali file `secrets.enc` legacy vengono importati in `daemon-state.db` e rimossi al primo caricamento). Ripristina questi archivi solo da un backup verificato, con un piano di gestione della perdita di dati e di rollback già revisionato. Usa i normali comandi del ciclo di vita di applicazioni e stack per modificare i processi.

## Anti-pattern {#anti-patterns}

- **Modificare manualmente il DB di stato del daemon.** Lo stato persistente risiede in un database SQLite (`~/.omnitron/data/daemon-state.db`), non in un file JSON modificabile a mano. Lo schema può evolvere: intervenire direttamente comporta il rischio di compromettere il riavvio successivo. È preferibile usare la CLI per gestire le modifiche di stato.
- **Eseguire due daemon sulla stessa directory `~/.omnitron/`.** Entreranno in conflitto per il lock. Più daemon richiedono directory home diverse.
- **Esporre la porta TCP senza un segreto JWT.** Chiunque riesca a raggiungere la porta può quantomeno effettuare ispezioni e, con i ruoli predefiniti, eseguire operazioni o attività di amministrazione. Configura l'autenticazione prima di aprire la porta `9700`.
- **Trattare `kill` come un'operazione di routine.** La terminazione forzata salta l'arresto controllato: i log in sospeso possono andare persi e i processi figli possono essere riassegnati a init. Usa prima `down`.
- **Rimuovere il file di lock mentre il daemon è in esecuzione.** Provoca uno stato incoerente in cui due daemon possono avviarsi contemporaneamente in seguito.

## Aggiornamento di un runtime da sorgente {#updating-a-source-runtime}

In modalità accoppiata, il daemon supervisiona direttamente i processi delle applicazioni. Sostituirlo richiede una finestra di manutenzione controllata. Un owner residente può mantenere attive le applicazioni in esecuzione durante l'aggiornamento di un backend. Verifica la modalità di esecuzione segnalata prima di scegliere la [procedura di handoff](./backend-handoff.md).

1. Annota la build attiva, gli stack abilitati, gli stati delle applicazioni e i PID dei nodi remoti. Salva la configurazione del daemon, il database degli account, il registro dei progetti, le dipendenze di runtime e le build necessarie per il rollback. Preserva i volumi di dati persistenti e le registrazioni degli esperimenti esistenti.
2. Compila e valida separatamente la revisione di destinazione. Usa la versione esatta di `packageManager` definita dal repository e testa le dipendenze native con l'eseguibile Node utilizzato dal servizio installato. Mantieni il package manager in un percorso permanente accessibile a tale servizio.
3. Scarica il supervisore del sistema operativo prima di sostituire un checkout monitorato. Attendi che i processi applicativi gestiti terminino. Esegui il fast-forward delle copie di lavoro pulite e installa dai lockfile verificati; preserva gli altri branch e la configurazione locale.
4. Installa l'adapter e Titan di ciascuna applicazione da sorgente dal rispettivo lockfile congelato. Devono risolvere un unico pacchetto fisico di Titan. Il daemon può utilizzare il proprio SDK. Verifica le capability dell'owner attivo quando aggiorni un'installazione precedente. I deployment pubblicati utilizzano i propri artefatti di framework fissati.
5. Compila il daemon e la Console dalla stessa revisione, quindi ripristina la supervisione del sistema operativo. Confronta ogni stack abilitato e i relativi processi figli con la baseline salvata. Un daemon che risponde non implica che le sue applicazioni abbiano terminato l'avvio.
6. Ricarica la Console e verifica i [controlli di accesso](./access.md), l'[identità host SSH e le sessioni](./terminal.md), lo stato di salute delle applicazioni e i record di audit. Conferma che i processi sui nodi remoti restino invariati nel caso di un aggiornamento locale.

Mantieni intatti i manifest immutabili degli esperimenti quando i relativi alberi di pacchetti registrati non sono disponibili. Ripristina l'ambiente originale oppure crea un esperimento registrato separatamente: modificare i vecchi hash ne invaliderebbe la riproducibilità.


### Handoff dell'esecuzione: confine architetturale {#execution-handoff-architecture-boundary}

In modalità accoppiata, il daemon di controllo possiede i supervisori Titan PM, i canali IPC di fork, i worker thread e il routing delle applicazioni. I worker avviati tramite fork terminano alla disconnessione del processo padre; il watchdog di terminazione del padre e il janitor di avvio a freddo applicano questa proprietà. Disabilitare semplicemente `stopAll` o riutilizzare i PID comporterebbe la perdita dei worker in-process oppure la creazione di processi non gestiti.

In modalità residente, un execution owner supervisionato separatamente utilizza Titan PM per gestire i processi applicativi, i thread, le policy di riavvio, la raccolta dei log, le metriche e il registro dei figli attraverso le sostituzioni del backend. Omnitron mantiene l'orchestrazione dei progetti e l'RBAC, comunicando tramite Netron RPC locale autenticato. Prima che un controller possa collegarsi è necessario verificare un socket privato e un'identità host persistente; la sola esistenza del PID non costituisce prova di identità.

Il trasferimento di proprietà richiede una fencing epoch monotona e un unico writer attivo. Prepara il nuovo controller, riconcilia la configurazione desiderata con il registro effettivo dell'host, quindi trasferisci atomicamente il lease del writer. I comandi trasportano l'epoch e l'identità dell'operazione; l'host rifiuta i vecchi writer e deduplica i tentativi ripetuti. Un'interruzione del controller lascia il carico di lavoro esistente sotto supervisione, mentre le nuove mutazioni vengono bloccate finché autorizzazione e proprietà non possono essere verificate. La telemetria dispone di un buffer limitato e osservabile e riprende con conferme di ricezione anziché subire perdite silenziose.

Usa la [procedura di handoff del backend](./backend-handoff.md) per ispezionare le capability, preparare il candidato, commutare i controller e verificare il rollback. La migrazione dei worker accoppiati esistenti richiede un riavvio controllato; solo i worker già posseduti dall'execution host possono sopravvivere ai successivi aggiornamenti del daemon di controllo. I runtime applicativi immutabili e le registrazioni degli esperimenti devono restare separati dagli aggiornamenti del controller.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — dove si colloca il daemon nel quadro generale
- [Orchestratore](./orchestrator.md) — a cosa il daemon delega le applicazioni
- [Riferimento ai servizi](./services-reference.md) — tutti i 35 servizi RPC del daemon (36 includendo il servizio importato `Health`, oltre al servizio locale all'host `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — ogni comando che interagisce con questo daemon
