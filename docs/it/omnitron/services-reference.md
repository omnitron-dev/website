---
sidebar_position: 6
id: "it/omnitron/services-reference"
slug: "/it/docs/omnitron/services-reference"
title: "Riferimento ai servizi"
description: "Tutti i servizi RPC esposti dal daemon: nomi, metodi e ruoli."
locale: "it"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# Riferimento ai servizi {#services-reference}

Consulta qui sotto l'ID del servizio e il numero di metodi pubblici per il [codice sorgente indicizzato](../reference/api-index.mdx). I ruoli, le restrizioni di trasporto e i moduli abilitati determinano quali chiamate può effettuare un client. Un amministratore locale e un peer registrato utilizzano servizi diversi per revisionare un trasferimento di flusso. [Autenticazione del daemon](./daemon.md#auth-flow)

Verifica nuovamente questa pagina dalla root del repository del sito web, sostituendo il percorso di esempio
con il checkout del codice sorgente di Omni ottenuto separatamente:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Il controllo legge ogni classe di servizio e i relativi metodi `@Public` dal daemon e dal servizio di health importato da Titan, quindi li confronta con la tabella. Consulta le
[istruzioni per il checkout del codice sorgente](../community/contributing.md#work-on-the-documentation).

## Indice rapido {#quick-index}

| File | ID servizio (Netron) | Metodi | Controllo dei ruoli (tipico) |
| ---- | -------------------- | ------ | ---------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lettura del control plane (stato); amministratore Unix locale (indirizzo di controllo e pubblicazione di Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permessi effettivi) + admin (account) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessione umana attiva / CLI locale attendibile |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lettura + proprie ricevute di lettura) + operator (modifica) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticati) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lettura) + admin (modifica) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (cronologia) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (sottoscrizione, annullamento sottoscrizione, statistiche) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Letture per viewer, inventario per operator e blocchi di posizionamento (`drainNode`/`resumeNode`), rilascio offline per admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Gli operator visualizzano l'anteprima dei grafi e inviano proposte nella room. Gli amministratori gestiscono attivazioni, consegne e ricevute di lettura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L'amministratore prepara, invita, revoca, consegna e verifica la ricevuta del controller ricevente. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identità di servizio registrata e ammissione del trasferimento per probe e ricevuta del peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventario e osservazioni di storage per viewer, controllo container per operator, ammissione dello storage sul control plane, azioni riservate su host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer per query sui log e statistiche, `service_role` per `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventario per viewer, operazioni sui bundle per operator, riparazione, esercitazioni e transizioni di sistema per admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Ogni operazione verifica la propria identità registrata, la firma o la prova specifica della cerimonia. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessione umana attiva / CLI locale attendibile |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Letture e revisioni per viewer, avvio/arresto per operator; l'amministratore gestisce registrazioni, ricaricamenti del gateway locale, migrazioni delle release preparate, migrazioni PostgreSQL additive revisionate e il protocollo dei destinatari per le credenziali macchina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario per viewer, anteprima dei test, log, build e attestazione per operator, pulizia e override per admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Amministratore dell'istanza tramite il socket Unix locale privato. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Azioni nella room per operator, strumenti con ambito sul turno e adapter connessi localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Letture del control plane, riparazioni riservate e operazioni di esercitazione solo per macchine |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lettura); operator/admin (acquisizione) |

La partecipazione al cluster è esposta su controller, worker e daemon standalone:

| File | ID servizio (Netron) | Metodi | Controllo dei ruoli |
| ---- | -------------------- | ------ | ------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | letture autenticate e passo indietro (step-down) dell'amministratore |

In aggiunta al supervisore principale:

| File | ID servizio | Metodi | Controllo dei ruoli |
| ---- | ----------- | ------ | ------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — vedi [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Il daemon espone la propria facade di metriche protetta da ruoli e importa il servizio di health di Titan:

| File | ID servizio | Metodi | Controllo dei ruoli |
| ---- | ----------- | ------ | ------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Letture per viewer/control plane (incluso `getStorageStatus`); `flush` per operator/control plane; `cleanup` ed `evictApp` per admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` pubblici, i 5 metodi dettagliati richiedono l'accesso in lettura al control plane |

`OmnitronMetrics` richiede l'autorizzazione per ogni metodo. Usa `omnitron doctor` per verificare quali metodi diagnostici espone un determinato daemon a una connessione non autenticata. Segnala l'esposizione rilevata come `auth.anonymous-surface`.

## Convenzione di denominazione {#naming-convention}

La maggior parte degli ID dei servizi utilizza il formato PascalCase `Omnitron<Subsystem>` senza suffisso di versione. `Health@1.0.0` fa eccezione e non verrà rinominato: l'ID è il formato versionato proprio di Netron, dichiarato da `@omnitron-dev/titan-health` per ogni applicazione che importa il modulo, quindi non spetta a omnitron modificarlo. Interrogalo includendo il suffisso.

## Cosa elenca `availableServices` {#what-availableservices-lists}

Quando una chiamata `query_interface` fallisce, il daemon registra nei log gli ID di cui dispone. Tale elenco è un **sovrainsieme** di questa pagina: le applicazioni gestite registrano i propri servizi nello stesso registro Netron. Un'applicazione può registrare `TransformWorker` accanto ai servizi propri del daemon. La presenza di un nome in tale elenco non dimostra che si tratti di un servizio del daemon, e la sua assenza da questa pagina non indica una lacuna.

Interroga i servizi tramite il meccanismo di interfaccia standard di Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI e la webapp fanno esattamente questo internamente. Le interfacce client tipizzate sono pubblicate dal sottopercorso `@omnitron-dev/omnitron/dto/services` (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); gli altri servizi possono essere interrogati senza tipizzazione tramite `queryInterface(serviceId)`.

## Riepilogo per singolo servizio {#per-service-summary}

Ogni sottosezione elenca i metodi che puoi chiamare direttamente. Per i tipi completi dei parametri e dei valori restituiti, consulta `src/services/<name>.rpc-service.ts` e i tipi `src/shared/dto/` che importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regole di avviso e recapito per soglie definite dall'operatore (la metrica supera il valore, l'app è andata in crash N volte, ecc.).

| Metodo | Effetto |
| ------ | ------- |
| `getRules()` | Tutte le regole di avviso |
| `createRule(...)` | Definisce una nuova regola |
| `updateRule({id, expectedRevision?, ...})` | Aggiorna parzialmente una regola (`expectedRevision` opzionale protegge da modifiche concorrenti) |
| `deleteRule({id, expectedRevision?})` | Rimuove una regola (`AlertRuleTarget` con `expectedRevision` opzionale) |
| `getEvents({ruleId?, status?, limit?})` | Eventi di avviso attivati |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Contrassegna come confermato (acknowledged) |
| `getActiveAlerts({limit?, inboxFor?})` | Avvisi attualmente attivi e non risolti (passa `inboxFor` per proiettare lo stato di lettura per utente) |
| `markNotificationsRead({inboxFor, ids})` | Rende persistenti le ricevute di lettura della casella degli avvisi per utente (`viewer`+) |
| `getSummary()` | Conteggi aggregati (aperti / confermati / risolti) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticazione utente, gestione delle sessioni, emissione di JWT.

| Metodo | Effetto |
| ------ | ------- |
| `signIn(credentials)` | Avvia una sessione; restituisce JWT + ID sessione |
| `validateToken({token})` | Verifica un JWT; restituisce i claim |
| `validateSession({sessionId})` | Verifica un ID sessione |
| `refreshSession({sessionId})` | Rinnova la scadenza della sessione |
| `signOut({sessionId})` | Termina la sessione |
| `getActiveSessions()` | Elenca le sessioni attive del chiamante |
| `changePassword({oldPassword, newPassword})` | Cambio password self-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` sono tutti `allowAnonymous` (l'ID sessione / il token costituisce la credenziale). `getActiveSessions` e `changePassword` sono `@Public({ auth: true })` — qualsiasi chiamante autenticato, che opera sulla propria identità (non riservato ad admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, ripristino e pianificazione dei database.

| Metodo | Effetto |
| ------ | ------- |
| `createBackup({database, compress?, operationId?})` | Backup singolo di un database |
| `createArtifactBackup({project, stack, kind, bucket?})` | Acquisisce `storage-objects` (bucket esplicito) o `tor-keys` di uno stack |
| `createAllBackups(...)` | Esegue il backup di ogni database registrato |
| `createFullBackup(...)` | Backup completo incluso lo stato non-database |
| `listBackups({database?})` | Elenca i backup disponibili |
| `restoreBackup({backupId, operationId?})` | Ripristina da un backup |
| `deleteBackup({backupId})` | Elimina un file di backup |
| `setSchedule({database, cron})` | Configura backup ricorrenti |
| `getSchedule({database})` | Legge la pianificazione corrente |
| `listSchedules()` | Tutte le pianificazioni configurate |
| `getBackupStatus()` | Budget effettivo di trasferimento del database, esiti delle pianificazioni, prossime esecuzioni e copertura degli stack |
| `removeSchedule({database})` | Rimuove una pianificazione |
| `listOperations()` | Ricevute di backup e ripristino in sospeso, inclusi i backup sconosciuti revisionati |
| `getOperation({id})` | Legge una ricevuta di operazione conservata, oppure `null` se assente |
| `cancelOperation({id, revision})` | Richiede l'annullamento della revisione esatta dell'operazione revisionata |
| `reconcileOperation({id, revision})` | Ispeziona le prove di esecuzione conservate dopo la perdita della titolarità del backend; non riesegue mai l'effetto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisione di un amministratore di consentire un nuovo backup preservando l'esito sconosciuto e la restrizione di ripristino; disponibile dalla 0.4.13 |

Azionato dai comandi `omnitron backup`. Le letture (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) richiedono `viewer`; ogni modifica richiede `admin`.

Un ID operazione identifica un singolo tentativo; riutilizzarlo non riesegue il backup o il ripristino. Leggi l'ultima ricevuta prima dell'annullamento o della riconciliazione: una revisione modificata viene rifiutata. L'annullamento può restituire `cancelling` o `unknown` mentre il completamento non è confermato e non annulla le scritture sul database già applicate da un ripristino. La riconciliazione osserva la risorsa di esecuzione registrata; non può dedurre il successo da un processo mancante né rieseguire un'operazione non confermata. La revisione amministrativa registra l'attore autenticato e la revisione esatta; non certifica un archivio né arresta un executor. Vedi [revisione dei backup sconosciuti](./cli.md#backup-unknown-review) per l'ammissione online/offline e il requisito del runtime compatibile.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accesso di compatibilità ai record delle operazioni legacy per singola applicazione.

| Metodo | Effetto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rifiuta: usa il workflow di distribuzione release/stack |
| `rollback({app, deployedBy?})` | Rifiuta prima di qualsiasi mutazione; seleziona la release precedente tramite il workflow dello stack |
| `getHistory({app?, limit?})` | Record storici delle operazioni legacy conservati; le etichette non costituiscono prova dell'artefatto |
| `listDeployableApps()` | Elenco vuoto: non è installato alcun esecutore di artefatti per singola applicazione |

Le etichette storiche delle strategie vengono conservate come richieste registrate, non come prova di un rollout implementato.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Rilevamento dei target gestiti da Omnitron su Docker e SSH.

| Metodo | Effetto |
| ------ | ------ |
| `discoverContainers()` | Scansiona Docker locale |
| `discoverNodes({hosts})` | Scansiona via SSH gli host specificati |
| `scanAll()` | Scansione combinata |

Utilizzato da `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus di eventi cross-processo su Netron. La webapp si sottoscrive qui per
gli aggiornamenti in tempo reale dell'interfaccia utente.

| Metodo | Effetto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un subscriber; restituisce `subscriberId` |
| `unsubscribe()` | Rimuove la sottoscrizione di proprietà della connessione chiamante |
| `getStats()` | Numero di subscriber |

Tutti e tre i metodi ammettono i viewer. La pubblicazione è interna al daemon.

Le costanti tipizzate dei canali e i payload degli eventi sono esportati da
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — incluso `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, oltre ai tipi `DaemonEvent<T>` ed `EventChannel`):

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operazioni cross-nodo sulla flotta: registrazione dei nodi, drain, impostazione dei ruoli.

| Metodo | Effetto |
| ------ | ------ |
| `listNodes()` | Tutti i nodi registrati |
| `getNode({nodeId})` | Ispeziona un nodo |
| `getSummary()` | Stato di salute aggregato / conteggi |
| `registerNode(registration)` | Aggiunge un nodo alla flotta |
| `removeNode({nodeId})` | Rimuove |
| `setRole({nodeId, role})` | Promuove / declassa un nodo |
| `drainNode({nodeId})` | Imposta una sospensione del posizionamento degli endpoint (`{ success, drainRevision }`); i processi in esecuzione restano attivi |
| `resumeNode({nodeId, drainRevision})` | Rimuove la sospensione del posizionamento quando il nodo ha un heartbeat recente (`<= 30s`) e `drainRevision` corrispondente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Rimuove la sospensione del posizionamento su un nodo offline e lo contrassegna come offline (`admin`) |

Le operazioni di lettura (`listNodes`, `getNode`, `getSummary`) richiedono `viewer`;
gli aggiornamenti dell'inventario e le sospensioni del posizionamento (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
richiedono `operator`; `releaseOfflineNode` richiede `admin`. Lo scheduler registra la liveness locale rispetto alla propria registrazione.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Probe di salute attive — eseguono controlli HTTP / TCP / DB su richiesta.

| Metodo | Effetto |
| ------ | ------ |
| `checkApp({appName, port?})` | Verifica una singola app |
| `checkApps()` | Verifica tutte le app |
| `checkInfrastructure()` | Verifica Postgres / Redis / ecc. |
| `checkAll()` | Report completo sullo stato della piattaforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario dell'infrastruttura provisionata, controllo dei container e ingress gestito dall'host.

| Metodo | Effetto |
| ------ | ------ |
| `getState()` | Stato completo dell'infrastruttura (container, env, reti) |
| `listContainers()` | Tutti i container gestiti |
| `getConnectionInfo({service})` | Host / porta / credenziali risolti per un servizio logico |
| `getContainerLogs({container, tail?})` | Legge la coda dei log di un container |
| `startContainer({container, expectedContainerId?})` | Avvia un container gestito (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Arresta un container gestito (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Rimuove un container gestito (`ManagedContainerTarget`) |
| `reviewStack` | Ispeziona l'infrastruttura di uno stack esistente ai fini della preservazione senza riconciliarla |
| `provisionStack` / `inspectHostServices` | Riconcilia o ispeziona l'infrastruttura sull'host di esecuzione |
| `observeHostStartup` | Esegue il polling delle unità host selezionate senza leggere righe di comando, log o credenziali |
| `selectGatewayModule` | Verifica e seleziona il modulo Lua revisionato su un gateway mantenuto sotto lo stop del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la proprietà dell'ingress o legge lo stato configurato/osservato |
| `checkHostIngress` / `validateHostIngress` | Ispeziona la modifica proposta e valida gli input di pubblicazione |
| `applyHostIngress` / `removeHostIngress` | Pubblica o rimuove l'ingress di un owner con controlli sulla generazione |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Ripristina un owner o annulla un takeover utilizzando la generazione attesa |
| `recoverHostIngress` | Ripristina una pubblicazione dell'ingress interrotta |
| `observeStorage` / `storageActivity` | Legge i margini di storage locali, i limiti di mount e le prenotazioni batch di storage attive/in pausa (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Ispeziona, prenota, invia e regola i ticket batch di storage limitati del controller (`CONTROL_PLANE_ROLES`); supporta `observedSettlement: true` su `StorageBatch`/`StorageReservation` e il regolamento aggiornato post-scrittura tramite `settleStorage({ ticket, outcome, snapshot? })` |

I viewer possono leggere l'inventario e i log. Avviare, arrestare e rimuovere container
richiede un operatore o un amministratore. I dettagli di connessione, il provisioning, l'ispezione
dell'host e la selezione del gateway ammettono operatori, amministratori e macchine
autenticate. La configurazione dell'ingress, il rollback del takeover e il ripristino richiedono `admin`
o `service_role`. Una credenziale di servizio concede solo i metodi che la ammettono.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrazione con Kubernetes.

| Metodo | Effetto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Elenca i pod |
| `getPod({name, namespace?})` | Un singolo pod |
| `deletePod({name, namespace?})` | Elimina il pod |
| `getPodLogs({name, namespace?, tail?})` | Legge la coda dei log |
| `listDeployments({namespace?})` | Elenca i deployment |
| `scaleDeployment({name, replicas, namespace?})` | Scala |
| `restartDeployment({name, namespace?})` | Riavvio rolling |
| `listServices({namespace?})` | Elenca i servizi |
| `execInPod({pod, command, namespace?})` | Esegue un comando nel pod |

Pilotato da `omnitron k8s ...`. Ogni metodo richiede `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Interrogazione + streaming dei log.

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra i log |
| `getLogStats()` | Dimensione dei log per app + statistiche di rotazione |
| `getIngestionStats()` | Totali acquisiti / scartati e profondità del buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ultime `tail` voci, dalla più vecchia alla più recente (predefinito 100) |
| `readLocalLaunchLogs({app, ...})` | Legge i file locali di avvio stdout/stderr (`service_role`) |

`omnitron logs` richiama `queryLogs` o `streamLogs`. Si noti che il
filtro full-text è `search`, non `grep`, e `streamLogs` è un
polling — restituisce una pagina che termina al momento attuale, non mantiene aperta una
sottoscrizione.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` per verificare una macchina registrata, ispezionarne la cronologia dello stato di salute o gestirne il software. Consulta [Distribuzione e ripristino Linux](./cluster.md#linux-system-delivery) per l'ordine delle operazioni.

| Categoria di metodi | Metodi |
| --------------- | ------- |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Controlli | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Cronologia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varie | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Riparazione storica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operazioni sui bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Esercitazione di invio alert](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Ripristino passivo di fase | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Distribuzione e attivazione di sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Aggiornamenti | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout del backend gestito | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Include il meccanismo della uptime bar usato dalla webapp per disegnare
le barre di disponibilità verde/giallo/rosso.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automazione Xec e shell, condivisa da Console, CLI e MCP locale. A partire da Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e gli ID di esecuzione stabili generati dal chiamante condividono un unico contratto di esecuzione durevole. Tutti i metodi richiedono `admin`; una sessione umana viene rivalidata al confine del servizio. Le mutazioni devono registrare un intento di audit prima di avere effetto.

| Metodo | Effetto |
| ------ | ------ |
| `createPipeline(definition)` | Definisce una pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Sostituisce in modo condizionale la definizione revisionata, preservandone l'ID e la cronologia delle esecuzioni |
| `getPipeline({id})` | Legge una pipeline, la sua revisione e la capacità di aggiornamento condizionale |
| `listPipelines()` | Elenca tutte le definizioni registrate |
| `listWorkspace({project, stack?, limit?})` | Restituisce le definizioni e i riepiloghi storici delle esecuzioni per il workspace selezionato. Le definizioni usano i propri target correnti e le esecuzioni usano i target registrati al momento dell'ammissione. |
| `deletePipeline({id})` | Elimina una pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Rende persistente una richiesta stabile senza eseguirla |
| `startRun({runId, expectedDigest, params?})` | Acquisisce una sola volta la richiesta revisionata oppure recupera la relativa ricevuta esistente |
| `resumeRun({runId, expectedDigest, params?})` | Continua dal checkpoint revisionato, preservando il lavoro completato e bloccando gli effetti incerti |
| `reconcileRun({runId})` | Ispeziona le ricevute di avvio remoto senza eseguire il dispatch, mantenendo la convergenza del target o l'esito sconosciuto |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e avvia attraverso lo stesso contratto con ID di esecuzione stabile |
| `cancelRun({runId})` | Richiede l'annullamento e attende l'esecuzione detenuta |
| `getRunStatus({runId})` | Una singola esecuzione con output per step e diagnostica delimitati |
| `listRuns({pipelineId?, limit?})` | Riepiloghi storici delimitati; esclude l'output degli step e i parametri |
| `inspectPhysicalRestore({project, stack, ...})` | Ispeziona una prova di ripristino fisico di PostgreSQL e le relative evidenze registrate |

Consulta [Automazione Xec](./automation.md) per i limiti di esecuzione, la revisione delle modifiche, l'annullamento e il ripristino dai guasti. Uno step `kind: "release"` trasporta un `PipelineReleaseTarget`: progetto registrato, stack, app, identità dell'artefatto produttore ed entry compilata relativa al package. L'owner residente verificato fornisce l'eseguibile. I record `PipelineReleaseExecution` per singolo tentativo mantengono separate le evidenze di installazione e dell'owner osservate rispetto alla definizione salvata. Consulta [step di release fissati](./automation.md#execute-a-pinned-release). Un processo figlio non è una sandbox per codice agente non attendibile.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` è riservato agli amministratori: acquisisce le
dichiarazioni di bootstrap in processi figli limitati e persiste l'ultimo snapshot riuscito.
Restituisce `refreshed` e i `failures` per singola applicazione, mantenendo i metadati
precedenti in caso di errore. I metodi per viewer `getTopology` e `getTopologyWorkspace`
riportano origine della dichiarazione, timestamp di acquisizione e avvisi di copertura senza
importare il codice di bootstrap. Vedi [copertura delle dichiarazioni](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` è un'operazione esplicita di tipo viewer. Confronta gli hash degli archivi conservati e i conteggi dei byte con il catalogo delle release, segnala gli entry point installati modificati e i metadati di build del framework, e non crea mai ricevute di avvio. La sua controparte sul nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accetta chiavi canoniche dell'inventario dell'owner e ammette sia lettori umani sia identità di servizio del cluster autenticate. Entrambe sono in sola lettura, limitate e assenti dal polling dello stato. Vedi [evidenze della release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` è un'operazione di tipo viewer. Restituisce controlli dei
prerequisiti con timestamp, modifiche pianificate e copertura esplicitamente non verificata
senza eseguire provisioning né importare i bootstrap delle applicazioni. I nomi di configurazione
importati vengono risolti nello stesso ambito runtime di Start; il report conserva i nomi
pubblici di progetto e stack. I lettori concorrenti condividono un'ispezione già in corso. Vedi
[prontezza prima dell'avvio](./console.md#stacks).

Il registro dei progetti e degli stack espone controlli delle release, operazioni sugli account, ownership dell'infrastruttura e ricevute del ciclo di vita per singolo nodo.

| Categoria di metodi | Metodi |
| ------------------- | ------ |
| Progetti | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| App e topologia del progetto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace di destinazione | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario dello stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo di vita | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Ownership dell'infrastruttura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configurazione dell'host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Account dello stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arresto e ripresa sul destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing e handoff sul destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posizionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparazione della release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrazione e ripristino | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Distribuzione | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` e `migrateRelease` (riservati agli amministratori) revisionano ed eseguono le migrazioni locali di release preparate rispetto ai binding PostgreSQL conservati con ledger per singolo programma (rifiutati da `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (riservato agli amministratori) associa contatori di tentativi monouso del controller per l'invio riprendibile delle release, e `checkRelease`/`deployReviewedRelease` accettano `applicationChange` (`{ add }` o `{ returnOf }`) con `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
è riservato agli amministratori. Senza `review`, genera l'anteprima di un ricaricamento locale
del gateway dal working tree per una singola modifica `lua/*.lua` tra due commit Git distinti
di 40 caratteri rispetto al checkout montato e al container preservato (`operation: 'reload'` o
`'adopt'`). Passando `retainedStop` (l'UUID v4 in minuscolo dell'arresto `--keep-infrastructure`
attualmente completato su uno stack locale disabilitato), revisiona un gateway di checkout a
freddo senza avviare le applicazioni (`savedStart: null`, `launch: 'separate-review-required'`).
Passando il digest `review` SHA-256 di 64 caratteri restituito, applica esattamente quella
transizione e registra l'evento di audit `project.infrastructure.reload-gateway` (includendo
`retainedStop` se presente) senza memorizzare percorsi locali, contenuti di file o osservazioni
del worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (entrambi riservati agli amministratori)
coordinano il ripristino revisionato dopo il rifiuto di un upload diretto al gateway.
`reviewGatewayPreparation` verifica entrambi gli alberi applicativi installati, il selettore
diretto, la generazione in servizio e le evidenze del rifiuto sotto un lease dell'host,
restituendo `{ gatewayReview }`. Passando `gatewayReview` a `retryPublishedApplications`, viene
eseguito un singolo nuovo tentativo solo statico senza reinstallare le applicazioni, modificare
il selettore o ricaricare il gateway.

`updateProject({ name, path })` modifica il percorso registrato preservando il nome del
progetto, la cronologia di registrazione, le impostazioni degli stack abilitati e il namespace
del workspace. Il basename della directory non costituisce una richiesta di rinomina. Arresta gli
stack in esecuzione o in fase di avvio prima di spostare un progetto in un'altra directory di
release. La configurazione viene ricaricata dal nuovo percorso al successivo avvio. Un percorso
rifiutato lascia la registrazione invariata. Usa una directory di release immutabile per gli
aggiornamenti; altrimenti un symlink `current` mutabile può far divergere le definizioni dei
processi e le identità dei pacchetti installati.

Ruoli: tutte le letture (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) richiedono
`viewer`; `startStack`, `stopStack` e `resumeInstalledStack` richiedono `operator`; il CRUD dei progetti
(`addProject`, `updateProject`, `removeProject`) e il CRUD degli stack
(`createStack`, `deleteStack`) richiedono `admin`. Anche le mutazioni del target (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) richiedono `admin`. Queste persistono l'intento di destinazione,
non una configurazione di distribuzione eseguibile. Vedi il [contratto del workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e
`stopStack({ project, stack, review?, keepInfrastructure? })` condividono la stessa modalità
booleana rigorosa. Se omesso o impostato a `false`, rimuove i container dello stack dopo l'arresto
delle applicazioni; se impostato a `true`, li conserva insieme alla relativa ownership. Stringhe,
numeri e `null` non sono validi. La modalità fa parte del digest di revisione, del piano del nodo
e del permesso firmato del cluster; cambiarla invalida la revisione. Una ricevuta di conservazione
confermata registra `keepInfrastructure: true`, `keptContainers` e una lista `removedContainers`
vuota. Il campo pubblico `stopOperation.keepInfrastructure` mantiene la modalità selezionata tra
ricaricamenti della pagina e del backend. La conservazione preserva la selezione della release ma
disabilita l'avvio automatico delle applicazioni, esattamente come un arresto completo. Non aggiunge
un percorso di esecuzione riservato agli amministratori né concede a un viewer il permesso di
eseguire mutazioni.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD dei secret cifrati.

| Metodo | Effetto |
| ------ | ------- |
| `get({key})` | Decifra e legge un secret |
| `set({key, value})` | Cifra e memorizza |
| `delete({key})` | Rimuove |
| `list()` | Elenca le chiavi (valori nascosti) |
| `generate({key, bytes?, encoding?})` | Genera e memorizza un secret casuale senza restituirne il testo in chiaro |
| `copy({from, to})` | Copia un secret tra chiavi del vault senza esporne il testo in chiaro |

Sempre protetto dal ruolo `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronizzazione dello stato tra daemon (service-to-service, utilizzata in
modalità cluster).

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Estrae i dati di sincronizzazione in sospeso |
| `issueAlertDrill()` | Accoda un incidente di test contrassegnato sul worker per il controller autenticato |
| `inspectAlertDrill(ticket)` | Legge le evidenze sul worker per il ticket originale. Entrambi i metodi di drill richiedono `service_role`. |
| `ackDrained({ids})` | Conferma la ricezione di ciò che il chiamante ha acquisito in modo durevole |
| `getSyncStatus()` | Stato attuale della sincronizzazione |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Legge una pagina limitata delle metriche storiche conservate; richiede identità admin o di servizio |
| `acknowledgeReconciliation({proofs})` | Regolarizza le evidenze conservate rispetto alle prove di database legate al payload (solo identità di servizio) |

`drainBuffer` e `readUnverifiedMetrics` accettano amministratori e macchine autenticate. Solo `service_role` può confermare un batch estratto o regolarizzare evidenze storiche. Gli amministratori ispezionano e riparano i record tramite `OmnitronNodes.reconcileNodeMetrics` sul controller. L'ispezione è il comportamento predefinito. Passa `restore: true` per la riparazione. Il controller associa ciascun batch alla propria connessione autenticata del nodo. Tutti i ruoli di lettura della Console e la macchina autenticata possono chiamare `getSyncStatus`.

La replica in produzione utilizza la connessione mesh autenticata del master per estrarre
i batch `drainBuffer` da ciascuno slave. Il master acquisisce un batch prima di chiamare
`ackDrained`; le voci in sospeso restano disponibili per nuovi tentativi fino alla conferma.
Le voci rifiutate rimangono in sospeso. Le voci scartate definitivamente vengono registrate come
errori e confermate esplicitamente.

Durante la diagnosi della replica, ispeziona le voci in sospeso, l'ultima conferma,
la raggiungibilità dei nodi e i log della mesh.
Una lettura non disponibile indica uno stato sconosciuto, non un backlog vuoto.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getSnapshot({ fresh?, section? }?)` | CPU, memoria, mount, interfacce esterne, container e daemon in esecuzione sull'host. Una lettura fresh attende un'unica raccolta condivisa quando lo snapshot in cache è scaduto; passa `{ fresh: true, section: 'disks' }` per un `DiskSnapshot` leggero. |

La webapp lo utilizza per la scheda delle informazioni sull'host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metodo | Ruolo | Effetto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistiche di relay per lettori autorizzati e peer macchina sul master |
| `previewReset({ scope })` | `admin` | Anteprima delle dimensioni delle tabelle interessate (`TelemetryResetPreview`) ed emissione di un UUID di revisione monouso valido per 2 minuti |
| `resetHistory({ scope, review })` | `admin` | Verifica della revisione associata, troncamento delle tabelle selezionate e commit della ricevuta di audit `telemetry.reset` in un'unica transazione (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Ricerca del `TelemetryResetResult` confermato (o `null`) dopo una risposta di conferma persa |

I worker utilizzano il protocollo autenticato `OmnitronSync` per la replica di
log e metriche; un controller conferma i dati sottoposti a commit (vedere
[evidenze di replica](./cluster.md)).

Le operazioni di reset richiedono un controller PostgreSQL con archiviazione di audit
abilitata (i worker/slave e i demoni solo SQLite le rifiutano). Ogni revisione è
vincolata a `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) del
chiamante e all'identità di database/tabella (`oid` e `pg_relation_filenode`), scade
dopo 120 secondi e viene consumata prima dell'inizio dell'esecuzione sul database.

I DTO condivisi e i type guard a runtime sono esportati da
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`.
Vedere [`omnitron telemetry reset`](./cli.md#telemetry-reset) e
[Azzeramento della cronologia di telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker e demoni standalone segnalano la propria partecipazione. Un controller registrato segnala inoltre il proprio lease PostgreSQL.

| Metodo | Effetto |
| --- | --- |
| `getClusterState()` | Autorità, motivo, epoca persistente, validità del lease, leader osservato e numero di peer |
| `stepDown()` | Declassamento locale e rilascio dell'epoca di questo controller |
| `isLeader()` | Indica se questo nodo detiene un lease recente confermato |

Tutte le letture richiedono un ruolo viewer/operator/admin o un'identità di servizio del control plane.
Lo step-down richiede un amministratore. I precedenti metodi anonimi di voto e
heartbeat sono stati rimossi. L'osservazione di un lease non costituisce un fence
per gli effetti remoti; vedere [coordinamento del cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Acquisizione e interrogazione di tracce distribuite.

| Metodo | Effetto |
| ------ | ------- |
| `ingestSpan(span)` | Invia un singolo span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Recupera una traccia |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / intervallo temporale |
| `getServiceMap()` | Topologia derivata delle chiamate tra servizi |

## Riepilogo dei ruoli di autenticazione {#auth-role-recap}

| Ruolo       | Membri                             | Capacità tipiche |
| ----------- | ---------------------------------- | ---------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Ispezione in sola lettura |
| `operator`  | `operator`, `admin`                | Ciclo di vita + scalabilità |
| `admin`     | solo `admin`                       | Esecuzione arbitraria, automazione, SSH, arresto, segreti, modifica dei ruoli |
| anonimo     | chiunque abbia accesso al socket   | `ping` ed endpoint pubblici di accesso/sessione |

I metodi dello stesso servizio possono richiedere ruoli diversi:
- `OmnitronAuth.signIn` è anonimo;
  `OmnitronAuth.getActiveSessions` richiede un qualsiasi chiamante autenticato
  (`@Public({ auth: true })`) e opera sull'identità del chiamante stesso
  — non è limitato agli admin.
- `OmnitronProject.listProjects` richiede `viewer`;
  `OmnitronProject.startStack` richiede `operator`; `OmnitronProject.deleteStack`
  richiede `admin`.

## Interrogare un servizio dal proprio codice {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Lo stesso codice funziona con un demone remoto sostituendo l'URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` esporta inoltre
helper condivisi per il control plane tra cui `isLostRpcAcknowledgement` (che
distingue una perdita di trasporto ambigua da un rifiuto RPC confermato),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`,
`runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` e
`projectStarterOptions`.

### Dichiarazioni di bootstrap solo per richieste — `defineRequestOnly` {#define-request-only}

Quando un artefatto di bootstrap sigillato deve accettare richieste su un offset
di porta traslato rimandando i task in background con effetti collaterali fino a
una verifica esplicita, esporta la sua definizione con
`defineRequestOnly(input, spec)` da `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Questa funzione esclude i moduli
esclusivamente in background privi di porte in ascolto o topologia esposta,
applica `spec.portOffset` e sigilla gli hook del ciclo di vita in modo che i
lettori di metadati e i normali proprietari di processo non possano avviare
accidentalmente i worker differiti.

## Anti-pattern {#anti-patterns}

- **Chiamare metodi mutanti sul piano TCP pubblico senza RBAC.**
  I metodi di livello operator modificano lo stato dell'applicazione — esporli
  solo dietro un'autenticazione adeguata.
- **Chiamate a lunga durata su RPC.** Alcuni metodi (deploy, ripristino
  di backup) possono richiedere minuti — preferire pattern fire-and-forget
  (avviare l'esecuzione; eseguire il polling dello stato) anziché mantenere aperta una RPC a lungo.
- **Inviare telemetria non autenticata al demone.** I worker gestiti conservano le voci di replica nella propria outbox. Monitorare la consegna tramite il nodo registrato e le relative ricevute di persistenza.
- **Trattare `OmnitronSync` come un'API pubblica.** È un meccanismo interno
  tra demoni. La sua struttura può cambiare tra una release e l'altra senza
  preavviso.

## Servizi di release e audit {#release-and-audit-services}

`OmnitronRelease` fornisce `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Gli operatori possono usare `previewTests` per ispezionare una selezione di test
alla revisione del progetto richiesta prima di avviare una build. `prune` (solo admin) accetta un
ambito `project` opzionale, protegge le selezioni di stack attive (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ed evidenze di worker o
consumer) insieme alla cronologia di audit, rifiuta il parametro legacy `apply: true` e richiede
il digest esadecimale a 64 caratteri `review` restituito dalla propria anteprima prima di eliminare gli artefatti. L'esecuzione della build e lo stato degli artefatti sono separati dalla cronologia dei
deployment. Vedere [Release e verifica](./releases.md) per il flusso di lavoro.

`OmnitronAudit` espone `available` e `list`, entrambi riservati agli amministratori.
Verificare la disponibilità prima di interpretare un risultato vuoto come prova che non sia
stata eseguita alcuna operazione. Il registro di audit registra chi ha richiesto modifiche
al control plane e i relativi esiti.

## Amministrazione della Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Vedere [Accesso alla Console](./access.md) per transazioni, audit e revoca.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Vedere [Area di lavoro SSH](./terminal.md) per proprietà, verifica degli host e I/O binario delimitato. Entrambi i servizi sono registrati su un master; non sono API di gestione degli utenti delle applicazioni.

## Metodi aggiuntivi dei servizi del demone {#additional-daemon-service-methods}

| Servizio | Metodi pubblici |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Servizi dell'area di lavoro file {#file-workspace-services}

| File | ID servizio | Metodi | Controllo di ruolo |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessione umana attiva / CLI locale attendibile |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identità di servizio mesh autenticata |

`OmnitronFiles` è l'API amministrativa riservata al master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Ogni chiamata rivalida l'autorità umana; le mutazioni e le letture di contenuto richiedono un intento di audit.

`OmnitronFileNode.invoke` viene eseguito su ogni nodo e accetta il protocollo file tipizzato v1 solo per peer di servizio del control plane autenticati. Implementa l'accesso al sistema operativo, lo staging privato e le ricevute di scrittura durevoli. Non è un proxy RPC per browser o applicazioni. Vedere [Area di lavoro file](./files.md).


Le operazioni di arresto, ripresa, instradamento e handoff lato destinatario in `OmnitronProject` accettano solo una credenziale macchina autenticata.
`stopStack` e `resumeInstalledStack` le coordinano per conto di un operatore.
I nodi verificano la proprietà e l'ammissione prima di applicare un effetto. Le loro ricevute durevoli
restano disponibili per il controller dopo un'interruzione del trasporto.

`OmnitronProject` coordina inoltre le migrazioni additive revisionate di PostgreSQL
tramite sei metodi (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando il fencing
dei writer e la persistenza durevole degli esiti al servizio locale indipendente su
socket Unix del destinatario `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
da `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` espone inoltre
`markNotificationsRead` (e `inboxFor` su `notifications`) insieme a
`OmnitronAlerts.markNotificationsRead` per sincronizzare le conferme di lettura della
casella privata tramite Netron (`daemon.inbox_changed`). Le mutazioni dei container su
`OmnitronInfra` accettano `ManagedContainerTarget` (`expectedContainerId`) in modo che
un'azione obsoleta non possa agire su un container ricreato. Vedere
[Migrazioni additive revisionate di PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Vedere anche {#see-also}

- [Demone](./daemon.md) — il servizio `OmnitronDaemon` e il modello di autenticazione
- [Architettura](./architecture.md) — dove risiedono questi servizi
- [CLI](./cli.md) — la maggior parte dei comandi corrisponde direttamente a un metodo elencato qui
- [Console](./console.md) — l'applicazione web utilizza gli stessi servizi
