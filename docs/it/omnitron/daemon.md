---
sidebar_position: 4
id: "it/omnitron/daemon"
slug: "/it/docs/omnitron/daemon"
title: "Demone"
description: "Il supervisore a lunga esecuzione — il suo ciclo di vita, lo stato e la superficie RPC."
locale: "it"
canonicalId: "omnitron/daemon"
canonicalSha256: "cfe593c26e9bbd78"
---

# Demone {#daemon}

Il backend serve la CLI, la Console e il mesh. Nella modalità accoppiata
predefinita possiede anche i processi applicativi. L'esecuzione residente
opzionale mantiene tali processi in un owner separato affinché il backend possa
essere sostituito senza riavviarli. Consulta
[sostituzione del backend](./backend-handoff.md) per la finestra di manutenzione
iniziale, gli ambienti supportati, la validazione degli artefatti e il
ripristino.

Il ciclo di vita seguente descrive la modalità accoppiata. In modalità
residente, il ritiro del backend preserva l'owner; un arresto esplicito ferma
comunque le applicazioni.

Verificato rispetto a `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — classe principale del demone
- `daemon.rpc-service.ts` — servizio esposto a Netron
- `daemon.module.ts` — cablaggio del modulo Titan
- `daemon-client.ts` — client RPC tipizzato (usato dalla CLI)
- `daemon-entry.ts` — entrypoint standalone
- `daemon-scheduler.ts` — scheduler dei task periodici
- `pid-manager.ts` — lock su file PID + scansione di liveness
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

Un master prepara il proprio database del control plane prima che Titan
inizializzi in modo eager i provider. La CLI in foreground, la CLI in
background e la supervisione nativa condividono questo percorso. Un
`OMNITRON_DATABASE_URL` configurato utilizza il database fornito senza creare
un container PostgreSQL locale. `--no-infra` salta il provisioning Docker, ma
inizializza comunque lo schema del master tramite il runner di migrazione
condiviso di Kysera. Uno slave mantiene il proprio ciclo di vita SQLite e non si
connette a PostgreSQL.

Durante l'handoff del backend, questa fase verifica solo la compatibilità dello
schema; non effettua provisioning né migrazioni. Errori del database o di
migrazione interrompono l'avvio prima di rivendicare l'owner residente o
pubblicare i listener, preservando la causa concreta nella diagnostica di
boot. Prepara le modifiche allo schema prima di sostituire un backend.

`omnitron up` avvia un demone scollegato e rilascia sia i riferimenti al
processo figlio sia quelli all'event loop IPC. La CLI termina dopo i controlli
di readiness mentre il demone continua a girare. Lo stderr di avvio viene
accodato al log di boot segnalato dal comando, inclusi gli errori precedenti
alla disponibilità di RPC.

L'API Nodes espone `getNodeDaemonStatus`, `getNodeDaemonHealth` e
`getNodeDaemonMetrics` per ogni nodo registrato. Le richieste locali usano gli
stessi reader live del demone utilizzati dalla CLI; le richieste remote usano
il mesh autenticato. `reachable: false` include il motivo dell'errore e nessuna
risposta. Non rappresenta un verdetto sullo stato di salute e un errore remoto
non ricade mai sui dati del nodo locale.

### Arresto durante l'avvio {#shutdown-during-startup}

Il demone registra il cleanup prima che Titan installi i propri gestori di
segnale. Se `SIGTERM` o `SIGINT` arriva durante l'avvio, smette di iniziare
nuove fasi di avvio e stack abilitati. Il primo task di arresto di Titan
attende l'operazione di avvio corrente e qualsiasi spawn o riavvio in corso
dell'health monitor prima che il cleanup chiuda le relative risorse. La
scadenza di arresto esistente di Titan continua ad applicarsi: un'operazione
che non riesce a concludersi viene segnalata come errore di arresto, non come
cleanup riuscito.

Un avvio interrotto non annuncia `daemon.started` né la readiness di un backend
sostitutivo. La diagnostica di avvio rimane un errore se un'operazione
effettiva è fallita mentre l'arresto era in sospeso. Le applicazioni di un owner
residente continuano a girare quando termina solo il suo backend; un
`omnitron down` esplicito richiede comunque l'arresto delle applicazioni. Il
monitoraggio dell'event loop e il gestore del segnale di reload vengono dismessi
insieme al backend.

## Gestore PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Possiede il file di lock del demone `~/.omnitron/daemon.pid`. Responsabilità:

- **Acquisizione** al boot: scrive `process.pid` nel file con apertura
  esclusiva. Se il file esiste e il PID al suo interno è ancora attivo,
  interrompe l'operazione.
- **Verifica della firma.** Il file PID registra
  `${process.pid}\n${process.argv[1]}\n` (PID più percorso dello script di
  entry-point, `PidManager.currentSignature()`). Prima di inviare un segnale a
  un processo in esecuzione (`SIGTERM`/`SIGKILL`), `PidManager` ne verifica la
  durata di vita live nel sistema operativo (`readProcessLifetime(pid)`)
  affinché un PID riciclato non riceva mai un segnale per errore.
- **Pulizia on-demand dei lock obsoleti.** `cleanupStale(socketPath)` controlla
  su richiesta la liveness e la raggiungibilità del socket (ad esempio durante
  `omnitron up` e `awaitExit`) e rivendica il lock se il precedente detentore si
  è arrestato in modo anomalo senza rilasciarlo.
- **Rilascio** su `SIGTERM` / `SIGINT` / uscita normale.

Quando `omnitron up` segnala "daemon already running", è questo il controllo che
è scattato.

## Archivio di stato — `state-store.ts` {#state-store--state-storets}

Persiste l'intento del demone in una riga chiave/valore **basata su SQLite**
(`DaemonStateStore`, chiave `state_kv` `orchestrator:persisted-state`) collocata
insieme alle altre superfici di stato del demone (lock PID, registro dei
progetti, registro dei nodi, indice dei backup). Le transazioni SQLite in
modalità WAL eliminano il rischio di scritture parziali da cui proteggeva la
precedente strategia JSON basata su `fsync` + rinomina atomica. Le scritture
sono serializzate tramite una catena interna di promise in modo che chiamate
`save()` consecutive non si sovrappongano mai; i chiamanti usano un'API sincrona
e la scrittura effettiva viene attesa in background.

Ogni voce di applicazione persistita registra `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` e `port`:

| Modalità    | Quando                                                              | Layout                                              |
| ----------- | ------------------------------------------------------------------- | --------------------------------------------------- |
| `classic`   | L'app è stata avviata tramite il launcher classico (singolo fork)   | Un PID + stato per app                              |
| `bootstrap` | L'app è stata avviata tramite il supervisore PM (per processo)      | PID + stato per processo, l'app padre aggrega       |

**Migrazione legacy.** Al primo boot del codice basato su SQLite, se esiste un
vecchio `~/.omnitron/state.json` viene letto una sola volta, migrato nella riga
SQLite e scollegato. Dopodiché il file JSON non riappare più.

Lo stato viene persistito a ogni transizione di stato (avvio, arresto, crash,
riavvio). Un crash del demone stesso lascia la riga in uno stato coerente: al
boot successivo, il demone reidrata e rilancia tutto ciò che era in esecuzione.

### Permessi dei file e lock SQLite {#file-permissions-and-sqlite-locks}

Stato, certificati di ripristino e log journal utilizzano directory (`0700`) e
file (`0600`) accessibili solo al proprietario sui sistemi POSIX. I controlli
dei permessi su un database SQLite aperto ispezionano i metadati senza aprire o
chiudere un altro descrittore. La chiusura di qualsiasi descrittore per lo
stesso inode può annullare i lock SQLite del processo, anche quando il
descrittore è stato aperto solo per restringere i permessi
([linee guida sui lock SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Se i permessi esistenti richiedono una riparazione, Omnitron esegue
l'operazione senza seguire i link simbolici e con verifica del proprietario in
un processo Node separato di breve durata, verificandone il risultato. I
database già privati non richiedono alcun sottoprocesso. I link simbolici e gli
hard link aggiuntivi vengono rifiutati. La protezione equivalente su Windows
dipende dalle ACL del sistema operativo; le modalità POSIX non stabiliscono il
controllo degli accessi su Windows.

Usa l'API di backup online di SQLite per i database live. Non copiare,
sostituire o rimuovere i file WAL/SHM di un database live. Uno stato di
ripristino mantenuto in memoria non costituisce una prova sufficiente per
l'attivazione: le transizioni di schema richiedono un certificato attuale e
leggibile in modo durevole che identifichi il backend e l'owner in esecuzione.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` verifica l'esclusione
dei writer tra processi, i reader ripetuti, la visibilità dei commit e i
permessi dei file rispetto al runtime compilato; la build CI lo esegue prima di
accettare modifiche.

## Scheduler del demone — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Un piccolo insieme di job periodici registrati su `titan-scheduler` e legati al
ciclo di vita del demone. `registerDaemonJobs()` collega:

| Job                  | Cadenza                                                 | Note                                                                                           |
| -------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (predefinito 5 s)         | Interroga lo stato dell'app, registra tramite `titan-metrics`                                  |
| `log-rotation`       | 60 s                                                    | `LogManager.checkRotation`                                                                     |
| `session-cleanup`    | 5 min                                                   | Solo master (richiede il servizio auth / PG)                                                   |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (predefinito 15 s)    | Master e slave (viene eseguito immediatamente all'ammissione, poi secondo `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (predefinito 15 s)    | Solo master (richiede PG)                                                                      |

I job solo master vengono saltati in una configurazione standalone a nodo
singolo in cui i servizi auth / alert / fleet non sono collegati.

## Configurazione del daemon {#daemon-configuration}

La configurazione propria del daemon (non quella di progetto / ecosistema) risiede nell'oggetto `DEFAULT_DAEMON_CONFIG`: la maggior parte degli operatori non la modifica mai. Valori:

| Campo                                | Valore predefinito                              |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                      |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file` (vault attivo nel database SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (percorso di importazione legacy) |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (cronologia di uptime)                     |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h per segmento della barra)    |

È possibile sovrascriverli tramite i flag CLI di `omnitron up` oppure tramite il file di configurazione del daemon (opzione avanzata — non fa parte della configurazione di ecosistema del progetto).

### Limiti delle richieste della Console {#console-request-limits}

Il daemon condivide un unico limiter Netron tra HTTP e WebSocket. Configura `requestRateLimit` nelle impostazioni del daemon. I valori predefiniti sono 3.000 richieste per client e 6.000 totali per una finestra di 60 secondi. Cambiare trasporto o aprire un'altra scheda consuma la stessa quota disponibile. L'impostazione legacy `httpRateLimit` copre entrambi i listener. Se sono presenti entrambe le impostazioni, `requestRateLimit` ha la precedenza.

Il gateway della Console sovrascrive `X-Forwarded-For` e `X-Real-IP` su HTTP e WebSocket. Con il valore predefinito `trustProxy: false`, i client dietro lo stesso proxy condividono la quota del suo indirizzo socket. Imposta `trustProxy: true` solo quando l'accesso ai listener upstream è limitato a quel proxy attendibile. Il socket Unix amministrativo locale ha il proprio confine di accesso a livello di sistema operativo. [Budget delle richieste Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Superficie RPC — servizio `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Il daemon registra `@Service({ name: 'OmnitronDaemon' })` sul bus Netron. Verificato in [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Il daemon verifica questi ruoli per ogni richiesta.

| Ruolo        | Membri                               | Metodi                                                                  |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Lettura del control plane | `viewer`, `operator`, `admin`, `service_role` autenticato | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operazione del control plane | `operator`, `admin`, `service_role` autenticato | `getEnv` (valori oscurati), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | solo `admin`                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonimo      | chiunque abbia accesso al socket     | `ping` (allowAnonymous) |

### Metodi, per finalità {#methods-by-intent}

#### Ciclo di vita delle app (`operator`) {#app-lifecycle-operator}

| Metodo                                                          | Valore restituito                |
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

`scale` richiede un processo di pool esplicitamente dichiarato e un intero sicuro positivo. Restituisce il `ProcessInfoDto` esistente; leggi `processes` per ottenere il valore osservato di `instances` e quello invariato di `declaredInstances` del pool selezionato. Il ridimensionamento dura fino al riavvio e lascia abilitato lo scaling automatico. L'owner applica i limiti configurati per il pool e deve annunciare `processPoolResize@1`; un owner precedente rifiuta l'operazione prima di applicare modifiche. Questa capacità opzionale non impedisce un aggiornamento del backend quando l'owner rimane invariato.

`restartAfterChange` è l'operazione automatica di aggiornamento dei sorgenti utilizzata dalla modalità watch dell'SDK. Fornisci il nome canonico dell'applicazione, la generazione e la revisione della dichiarazione osservati in `getWatchStatus()`. L'owner di esecuzione deve annunciare `sourceRefresh@1`; prima di riavviare rifiuta binding obsoleti, watch disabilitato e applicazioni con release fissata. La risposta è esattamente il `SourceRefreshReceipt` dell'owner: `{ process, source }`. `process` conferma una nuova generazione online; `source` contiene la stessa generazione con i relativi `name`, `directory` e `definitionRevision`. Una lettura successiva dell'inventario non deve essere usata al posto di questa conferma. Una build riuscita da sola non dimostra che un'applicazione l'abbia caricata. I probe di health dell'applicazione restano separati dalla ricevuta di aggiornamento.

#### Ispezione (`viewer`) {#inspection-viewer}

| Metodo                                                          | Valore restituito                |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Evidenza degli artefatti installati per ogni applicazione |
| `getDependencyGraph({ name })`                                  | Oggetto grafo                    |
| `inspectSourceWatch({ name })`                                  | L'osservazione corrente dei sorgenti dell'applicazione e l'ultima ricevuta dell'owner |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Ispezione dell'owner e dell'ambiente {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` restituisce il timbro di build pulita dell'owner osservato. Il nodo verifica il proprio lease attivo del controller. Per un owner legacy, verifica il processo supervisionato e il runtime sigillato prima di ricontrollare il lease. Il normale polling di stato non esegue alcuna scansione del disco. Consulta [ammissione della release dell'applicazione](./releases.md#build-and-inspect).

`getEnv({ name })` restituisce i valori d'ambiente oscurati. `revealEnv({ name })` richiede un amministratore e rilascia i valori in chiaro solo dopo che il database di audit ha confermato la scrittura. Un nodo privo di archiviazione di audit può comunque restituire i valori oscurati.

#### Controllo del watch (`operator`) {#watch-control-operator}

| Metodo                                                          | Valore restituito                |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | Sospende l'osservazione per un'applicazione e restituisce la relativa ricevuta |
| `resumeSourceWatch`                                             | Ripristina la registrazione identificata da tale ricevuta |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Amministrazione (`admin`) {#admin-admin}

| Metodo                                                          | Valore restituito                |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Heartbeat (anonimo) {#heartbeat-anonymous}

| Metodo                                                          | Valore restituito                |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Infrastruttura RPC (`admin`) {#rpc-plumbing-admin}

| Metodo                                                          | Valore restituito                |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (qualunque valore restituito dal metodo invocato) |

`exec` è il meccanismo attraverso cui passa `omnitron exec api users findById u_42`. È **riservato agli amministratori** — invocare metodi arbitrari su un'app gestita è un'operazione privilegiata.

## Flusso di autenticazione {#auth-flow}

L'autenticazione è intenzionalmente suddivisa tra i diversi trasporti:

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

Il bypass dell'autenticazione su socket Unix è **intenzionale**: i permessi di file `0o600` implicano che solo l'UID del daemon possa aprirlo. Se il sistema operativo ti consente di scrivere sul socket, il daemon si fida della richiesta. TCP e HTTP richiedono sempre un JWT.

## Client del daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

L'API operatore espone il client locale tipizzato tramite
`@omnitron-dev/omnitron/operations`. Si connette al socket Unix del proprietario
del daemon e dispone della stessa autorità della CLI locale. Mantienilo
sull'host dell'operatore, non nel codice del browser.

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

I client TCP locali e di flotta condividono la gestione del ciclo di vita della
connessione. Le chiamate concorrenti condividono un unico tentativo di
connessione; gli handle di servizio mantenuti si riconnettono dopo la
sostituzione del backend. Connessione, raggiungibilità e chiusura hanno limiti
temporali distinti. Una risposta persa in transito rigetta la chiamata senza
ripeterla. `@omnitron-dev/omnitron/operations` esporta inoltre
`LONG_REQUEST_TIMEOUT`, `assertExecutionCapabilities`, `PLATFORM_PROBE`,
`parsePlatformProbe`, `planProvisioning`, `summariseProvisioning` e
`compileCustomRoutes` per l'automazione dell'host e le verifiche delle
capacità. Consulta
[client RPC a lunga durata](./backend-handoff.md#long-lived-rpc-clients) prima
di aggiornare un'applicazione che mantiene un client attraverso le sostituzioni
del backend.

## Riavvio automatico e backoff {#auto-restart-and-backoff}

Le applicazioni ereditano le impostazioni `supervision` dell'ecosistema. È
possibile sovrascriverle per una singola app tramite `apps[].restartPolicy`. Per
impostazione predefinita, possono iniziare fino a cinque riavvii automatici in
una finestra mobile di 60 secondi. Il primo tentativo attende 1 s. I tentativi
successivi nella stessa finestra utilizzano un backoff esponenziale fino a
30 s. Imposta `maxRestarts: 0` o `enabled: false` nella policy di riavvio
dell'app per disabilitare i tentativi automatici.

Se uno script classico esaurisce i tentativi e fallisce nuovamente, il
proprietario lo contrassegna come `crashed`, emette `app:escalated` e attende
dieci minuti prima di riprovare con un nuovo budget. Per i figli supervisionati da
Titan, l'esaurimento del budget termina il ripristino automatico di quel figlio.
Il fallimento di un figlio critico viene segnalato al rispettivo supervisore.

Usa `omnitron stop <app>` durante il backoff o il periodo di raffreddamento per
annullare l'avvio in sospeso. L'app rimane arrestata finché non viene richiesto
un nuovo avvio. Quando sei pronto, esegui `omnitron start <app>`. Per uno stack
arrestato, usa `omnitron stack start <project> <stack>` per ripristinarne le
applicazioni insieme.

## Scenari di guasto {#failure-scenarios}

| Scenario                                  | Cosa fa il daemon                                              |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Un'app classica termina durante un arresto richiesto | Contrassegna l'app come arrestata                                 |
| Un'app classica termina inaspettatamente  | Registra l'uscita e applica la policy di riavvio configurata      |
| Il processo figlio si blocca (nessun heartbeat) | Il probe di integrità fallisce; riavvio dopo il periodo di grazia |
| Il daemon stesso va in crash              | systemd / launchd lo riavvia; lo stato SQLite persistito viene reidratato |
| Il PID nel file di lock è vivo ma il daemon è bloccato | `omnitron kill` rimuove forzatamente il lock                      |
| Due `omnitron up` in competizione         | Il secondo perde il lock sul PID; termina con errore              |
| Errore di archiviazione nel salvare lo stato | Registra a livello error; lo stato in memoria continua; il flush successivo riprova |
| Disco pieno                               | Persistenza dello stato e log falliscono in modo esplicito        |
| Partizione del cluster (cluster.enabled)  | Il controller partizionato perde l'autorità del lease PostgreSQL e si retrocede a follower; i worker rifiutano le operazioni prive di fencing o con epoca obsoleta (vedi [Failover del cluster](./cluster.md#connectivity-loss-and-database-failover)) |

## Runbook operativo {#operating-runbook}

| Obiettivo                             | Comando                                          |
| ------------------------------------- | ------------------------------------------------ |
| Il daemon è attivo?                   | `omnitron ping`                                  |
| Cosa è in esecuzione adesso?          | `omnitron status` / `omnitron --json status`     |
| Arresto forzato                       | `omnitron down` (controllato) o `omnitron kill` (forzato) |
| Applicare la policy di avvio del daemon modificata | Prepara e verifica una [sostituzione del backend](./backend-handoff.md), oppure pianifica un riavvio |
| Vedere chi detiene il lock            | `cat ~/.omnitron/daemon.pid`                     |
| Ispezionare lo stato di sostituzione/ripristino | `omnitron backend status`                        |

Non eliminare `daemon-state.db` per reimpostare un processo: contiene le
registrazioni di progetti e nodi, il vault cifrato dei segreti (`state_kv`),
l'intento di esecuzione e l'indice dei backup (eventuali file legacy `secrets.enc`
vengono importati in `daemon-state.db` e rimossi al primo caricamento). Ripristina
questi archivi solo da un backup verificato con un piano di perdita dati e
rollback revisionato. Usa i normali comandi del ciclo di vita di applicazioni e
stack per modificare i processi.

## Anti-pattern {#anti-patterns}

- **Modifica manuale del DB di stato del daemon.** Lo stato persistito risiede in
  un database SQLite (`~/.omnitron/data/daemon-state.db`), non in un file JSON
  modificabile a mano. Lo schema può evolvere; intervenendovi direttamente si
  rischia di compromettere il riavvio successivo. Preferisci l'uso della CLI per
  guidare i cambiamenti di stato.
- **Esecuzione di due daemon sulla stessa directory `~/.omnitron/`.** Entrambi
  competono per il lock. Più daemon richiedono home directory diverse.
- **Esposizione della porta TCP senza un segreto JWT.** Chiunque raggiunga la
  porta può almeno ispezionare e, con i ruoli predefiniti, operare o
  amministrare. Configura l'autenticazione prima di aprire la porta `9700`.
- **Trattamento di `kill` come operazione di routine.** L'arresto forzato salta
  lo spegnimento controllato: i log in sospeso possono andare persi e i processi
  figli possono essere riassegnati a init. Usa prima `down`.
- **Rimozione del file di lock mentre il daemon è in esecuzione.** Provoca uno
  stato incoerente in cui due daemon possono avviarsi contemporaneamente in
  seguito.

## Aggiornamento di un runtime da sorgente {#updating-a-source-runtime}

In modalità accoppiata il daemon supervisiona direttamente i processi delle
applicazioni. Sostituirlo richiede una finestra di manutenzione controllata. Un
proprietario residente può mantenere attive le applicazioni in esecuzione
durante un aggiornamento del backend. Verifica la modalità di esecuzione riportata
prima di scegliere la [procedura di handoff](./backend-handoff.md).

1. Registra la build attiva, gli stack abilitati, gli stati delle applicazioni e
   gli ID di processo dei nodi remoti. Salva la configurazione del daemon, il
   database degli account, il registro dei progetti, le dipendenze di runtime e
   le build necessarie per il rollback. Preserva i volumi di dati persistenti e
   le registrazioni di esperimenti esistenti.
2. Compila e valida separatamente la revisione di destinazione. Usa la versione
   esatta di `packageManager` del repository e testa le dipendenze native con
   l'eseguibile Node utilizzato dal servizio installato. Mantieni il package
   manager in un percorso permanente accessibile a tale servizio.
3. Scarica il supervisore del sistema operativo prima di sostituire un checkout
   sotto osservazione. Attendi che i processi applicativi posseduti si arrestino.
   Esegui il fast-forward delle copie di lavoro pulite e installa dai lockfile
   verificati; preserva gli altri branch e la configurazione locale.
4. Installa l'adapter di ciascuna applicazione da sorgente e Titan dal
   rispettivo lockfile congelato. Devono risolvere un unico pacchetto fisico
   Titan. Il daemon può usare il proprio SDK. Verifica le capacità del
   proprietario attivo quando aggiorni un'installazione precedente. I deployment
   pubblicati utilizzano i propri artefatti di framework fissati.
5. Compila il daemon e la Console dalla stessa revisione, quindi ripristina la
   supervisione del sistema operativo. Confronta ciascuno stack abilitato e i
   relativi processi figli con la baseline salvata. Un daemon che risponde non
   significa che le sue applicazioni abbiano terminato l'avvio.
6. Ricarica la Console e verifica i [controlli di accesso](./access.md),
   [l'identità dell'host SSH e le sessioni](./terminal.md), lo stato di salute
   delle applicazioni e i record di audit. Conferma che i processi dei nodi
   remoti rimangano invariati per un aggiornamento locale.

Mantieni intatti i manifest immutabili degli esperimenti quando i relativi
alberi dei pacchetti registrati non sono disponibili. Ripristina l'ambiente
originale oppure crea un esperimento registrato separatamente; modificare vecchi
hash ne invaliderebbe la riproducibilità.


### Passaggio di esecuzione: confine architetturale {#execution-handoff-architecture-boundary}

In modalità accoppiata il daemon di controllo possiede i supervisori Titan PM, i
canali IPC dei fork, i worker thread e il routing delle applicazioni. I worker
fork terminano alla disconnessione del genitore; il watchdog di morte del
genitore e il janitor di avvio a freddo impongono tale proprietà. Limitarsi a
disabilitare `stopAll` o riutilizzare i PID farebbe perdere i worker in-process
oppure creerebbe processi non gestiti.

In modalità residente un proprietario di esecuzione supervisionato separatamente
usa Titan PM per gestire processi applicativi, thread, policy di riavvio,
cattura dei log, metriche e registro dei figli attraverso le sostituzioni del
backend. Omnitron mantiene l'orchestrazione dei progetti e l'RBAC, comunicando
tramite Netron RPC locale autenticato. Prima che un controller possa collegarsi,
devono essere verificati un socket privato e un'identità persistente dell'host;
la sola esistenza del PID non costituisce prova di identità.

Il trasferimento di proprietà richiede un'epoca di fencing monotonica e un solo
writer attivo. Prepara il nuovo controller, riconcilia la sua configurazione
desiderata con il registro effettivo dell'host, quindi trasferisci atomicamente
il lease di scrittura. I comandi trasportano l'epoca e l'identità
dell'operazione; l'host rifiuta i vecchi writer e deduplica i tentativi ripetuti.
Un'interruzione del controller lascia supervisionato il lavoro esistente, mentre
le nuove mutazioni si arrestano finché autorizzazione e proprietà non possono
essere verificate. La telemetria dispone di un buffer limitato e osservabile e
riprende con conferme di ricezione anziché perdite silenziose.

Usa la [procedura di handoff del backend](./backend-handoff.md) per ispezionare
le capacità, preparare il candidato, commutare i controller e verificare il
rollback. La migrazione dei worker accoppiati esistenti richiede un riavvio
controllato; solo i worker già posseduti dall'host di esecuzione possono
sopravvivere ai successivi aggiornamenti del daemon di controllo. I runtime
applicativi immutabili e le registrazioni degli esperimenti devono rimanere
separati dagli aggiornamenti del controller.

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — dove si colloca il daemon nel quadro
  generale
- [Orchestratore](./orchestrator.md) — a cosa il daemon affida le app
- [Riferimento ai servizi](./services-reference.md) — tutti i 35 servizi RPC del
  daemon (36 includendo `Health` importato, più `OmnitronPreservedDataOwner`
  locale all'host)
- [CLI](./cli.md) — ogni comando che comunica con questo daemon
