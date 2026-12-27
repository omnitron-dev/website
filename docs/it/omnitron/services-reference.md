---
sidebar_position: 6
id: "it/omnitron/services-reference"
slug: "/it/docs/omnitron/services-reference"
title: "Riferimento ai servizi"
description: "Ogni servizio RPC esposto dal daemon — nomi, metodi, ruoli."
locale: "it"
canonicalId: "omnitron/services-reference"
canonicalSha256: "b36b1d8b8dd81c21"
---

# Riferimento ai servizi {#services-reference}

Consulta qui sotto l'id del servizio e il numero di metodi pubblici per il [sorgente indicizzato](../reference/api-index.mdx). Ruoli, restrizioni di trasporto e moduli abilitati determinano quali chiamate può effettuare un client. Un amministratore locale e un peer registrato utilizzano servizi diversi per esaminare un trasferimento di flusso. [Autenticazione del daemon](./daemon.md#auth-flow)

Ricontrolla questa pagina dalla root del repository del sito web, sostituendo il percorso di esempio
con il checkout del sorgente Omni ottenuto separatamente:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Il controllo legge ciascuna classe di servizio e i rispettivi metodi `@Public` dal daemon e dal servizio di health importato di Titan, quindi li confronta con la tabella. Consulta le
[istruzioni per il checkout dei sorgenti](../community/contributing.md#work-on-the-documentation).

## Indice rapido {#quick-index}

| File | ID servizio (Netron) | Metodi | Controllo ruoli (tipico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lettura control-plane (stato); admin Unix locale (indirizzo di controllo e pubblicazione Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permessi effettivi) + admin (account) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessione umana attiva / CLI locale attendibile |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (lettura) + operator (modifica) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticati) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lettura) + admin (modifica) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (cronologia) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Letture viewer e modifiche dell'inventario operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Gli operatori visualizzano in anteprima i grafi e inviano proposte di room. Gli amministratori gestiscono attivazioni e consegne. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L'amministratore prepara, invita, revoca, consegna e verifica la ricevuta del controller ricevente. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identità del servizio registrato e ammissione al trasferimento per probe e ricevuta del peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventario viewer, controllo container operator, azioni limitate su host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer per query sui log e statistiche, `service_role` per `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventario viewer, operazioni sui bundle operator, riparazione admin, esercitazioni e transizioni di sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Ogni operazione verifica la propria identità registrata, firma o prova specifica della cerimonia. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessione umana attiva / CLI locale attendibile |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Letture e revisioni viewer, avvio/arresto operator, gestione registrazioni admin, ricaricamenti gateway locale e protocollo destinatario per credenziali macchina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario viewer, anteprima test operator, log, build e attestazione, pruning e override admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Amministratore dell'istanza sul socket Unix locale privato. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Azioni di room operator, strumenti con ambito di turno e adapter connessi localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Letture control-plane, riparazione limitata e operazioni di esercitazione solo macchina |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Statistiche di relay autenticate |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lettura); operator/admin (ingestione) |

La partecipazione al cluster è esposta su controller, worker e daemon standalone:

| File | ID servizio (Netron) | Metodi | Controllo ruoli |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | letture autenticate e step-down dell'amministratore |

Inoltre il supervisore principale:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — vedi [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Il daemon espone la propria facade di metriche protetta da ruoli e importa il servizio di health di Titan:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Letture viewer/control-plane (incluso `getStorageStatus`); `flush` operator/control-plane; `cleanup` e `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` pubblici, 5 metodi dettagliati richiedono accesso in lettura control-plane |

`OmnitronMetrics` richiede l'autorizzazione per ogni metodo. Usa `omnitron doctor` per verificare quali metodi diagnostici un determinato daemon espone a una connessione non autenticata. Segnala l'esposizione osservata come `auth.anonymous-surface`.

## Convenzione di denominazione {#naming-convention}

La maggior parte degli id di servizio utilizza la forma PascalCase `Omnitron<Subsystem>` senza
suffisso di versione. `Health@1.0.0` fa eccezione e non verrà
rinominato: l'id è la forma versionata propria di Netron, dichiarata da
`@omnitron-dev/titan-health` per ogni applicazione che importa il
modulo, quindi non spetta a omnitron modificarlo. Esegui la query includendo il
suffisso.

## Cosa elenca `availableServices` {#what-availableservices-lists}

Quando una chiamata `query_interface` fallisce, il daemon registra nei log gli id di cui dispone.
Tale elenco è un **superset** di questa pagina: le applicazioni gestite registrano
i propri servizi nello stesso registro Netron. Un'applicazione può
registrare `TransformWorker` accanto ai servizi propri del daemon.
Un nome in quell'elenco non è prova dell'esistenza di un servizio del daemon, e la sua assenza
da questa pagina non indica una lacuna.

Interroga i servizi tramite il meccanismo di interfaccia standard di Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI e la webapp fanno esattamente questo internamente. Le interfacce client
tipizzate sono pubblicate dal sottopercorso `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); gli altri servizi possono essere interrogati
senza tipizzazione tramite `queryInterface(serviceId)`.

## Riepilogo per servizio {#per-service-summary}

Ogni sottosezione elenca i metodi che puoi chiamare direttamente. Per i tipi completi
dei parametri e di ritorno, fai riferimento a `src/services/<name>.rpc-service.ts`
e ai tipi `src/shared/dto/` importati.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regole di avviso e recapito per soglie definite dall'operatore (la metrica
supera un valore, l'app è andata in crash N volte, ecc.).

| Metodo | Effetto |
| ------ | ------ |
| `getRules()` | Tutte le regole di avviso |
| `createRule(...)` | Definisce una nuova regola |
| `updateRule({id, updates})` | Aggiorna parzialmente una regola |
| `deleteRule({id})` | Rimuove una regola |
| `getEvents({ruleId?, status?, limit?})` | Eventi di avviso attivati |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Contrassegna come confermato (acknowledged) |
| `getActiveAlerts()` | Avvisi attualmente attivi e non risolti |
| `getSummary()` | Conteggi aggregati (aperti / confermati / risolti) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticazione utente, gestione delle sessioni, emissione di JWT.

| Metodo | Effetto |
| ------ | ------ |
| `signIn(credentials)` | Avvia una sessione; restituisce JWT + id sessione |
| `validateToken({token})` | Verifica un JWT; restituisce i claim |
| `validateSession({sessionId})` | Verifica un id sessione |
| `refreshSession({sessionId})` | Rinnova la scadenza della sessione |
| `signOut({sessionId})` | Termina la sessione |
| `getActiveSessions()` | Elenca le sessioni attive del chiamante |
| `changePassword({oldPassword, newPassword})` | Cambio password self-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` sono tutti `allowAnonymous` (l'id sessione / token funge da
credenziale). `getActiveSessions` e `changePassword` sono
`@Public({ auth: true })` — qualsiasi chiamante autenticato, che opera sulla
propria identità (non limitato ad admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, ripristino e pianificazione dei database.

| Metodo | Effetto |
| ------ | ------ |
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
| `getBackupStatus()` | Budget effettivo di trasferimento dei database, esiti delle pianificazioni, prossime esecuzioni e copertura degli stack |
| `removeSchedule({database})` | Rimuove una pianificazione |
| `listOperations()` | Ricevute di backup e ripristino in sospeso, inclusi i backup con esito unknown esaminati |
| `getOperation({id})` | Legge una ricevuta di operazione conservata, oppure `null` se assente |
| `cancelOperation({id, revision})` | Richiede l'annullamento dell'esatta revisione dell'operazione esaminata |
| `reconcileOperation({id, revision})` | Ispeziona le evidenze di esecuzione conservate dopo la perdita della titolarità del backend; non riesegue mai l'effetto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisione di un amministratore di consentire un nuovo backup preservando al contempo l'esito unknown e la restrizione di ripristino; disponibile dalla 0.4.13 |

Gestito tramite i comandi `omnitron backup`. Le letture (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) richiedono il ruolo
`viewer`; ogni modifica richiede `admin`.

Un ID operazione identifica un singolo tentativo;
riutilizzarlo non esegue nuovamente il backup o il ripristino. Leggi l'ultima ricevuta
prima dell'annullamento o della riconciliazione: una revisione modificata viene rifiutata. L'annullamento
può restituire `cancelling` o `unknown` finché il completamento non è confermato e non
annulla le scritture sul database già applicate da un ripristino. La riconciliazione osserva la
risorsa di esecuzione registrata; non può dedurre il successo da un processo mancante né
rieseguire un'operazione non confermata. La revisione amministrativa registra l'attore autenticato
e la revisione esatta; non certifica un archivio né arresta un executor. Consulta
[revisione dei backup unknown](./cli.md#backup-unknown-review) per l'ammissione online/offline
e il requisito del runtime compatibile.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accesso di compatibilità ai record legacy delle operazioni per singola app.

| Metodo | Effetto |
| ------ | ------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Rifiuta: usa il flusso di lavoro di distribuzione release/stack |
| `rollback({app, deployedBy?})` | Rifiuta prima di qualsiasi mutazione; seleziona la release precedente tramite il flusso di lavoro dello stack |
| `getHistory({app?, limit?})` | Record legacy delle operazioni conservati; le etichette non costituiscono prova dell'artefatto |
| `listDeployableApps()` | Lista vuota: non è installato alcun esecutore di artefatti per singola app |

Le etichette storiche delle strategie sono conservate come richieste registrate, non come prova di un rollout implementato.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Individuazione dei target gestiti da Omnitron su Docker e SSH.

| Metodo | Effetto |
| ------ | ------- |
| `discoverContainers()` | Scansiona Docker locale |
| `discoverNodes({hosts})` | Scansiona via SSH gli host specificati |
| `scanAll()` | Scansione combinata |

Utilizzato da `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus di eventi cross-process su Netron. La webapp si sottoscrive qui per
gli aggiornamenti in tempo reale dell'interfaccia utente.

| Metodo | Effetto |
| ------ | ------- |
| `subscribe({channels, ...})` | Registra un sottoscrittore; restituisce `subscriberId` |
| `unsubscribe()` | Rimuove la sottoscrizione di proprietà della connessione chiamante |
| `getStats()` | Conteggio dei sottoscrittori |

Tutti e tre i metodi ammettono i viewer. La pubblicazione è interna al daemon.

Le costanti tipizzate dei canali e i payload degli eventi vengono esportati da
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS`, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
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

Operazioni di flotta cross-nodo: registrazione dei nodi, drenaggio, impostazione dei ruoli.

| Metodo | Effetto |
| ------ | ------- |
| `listNodes()` | Tutti i nodi registrati |
| `getNode({nodeId})` | Ispeziona un nodo |
| `getSummary()` | Stato di salute aggregato / conteggi |
| `registerNode(registration)` | Aggiunge un nodo alla flotta |
| `removeNode({nodeId})` | Rimuove |
| `setRole({nodeId, role})` | Promuove / declassa un nodo |
| `drainNode({nodeId})` | Drena i carichi di lavoro da un nodo |

Le letture (`listNodes`, `getNode`, `getSummary`) richiedono il ruolo `viewer`;
le mutazioni (`registerNode`, `removeNode`, `setRole`, `drainNode`)
richiedono `operator`. Lo scheduler registra la liveness locale rispetto alla propria registrazione.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Probe di salute attive — esegue controlli HTTP / TCP / DB su richiesta.

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Verifica una singola app |
| `checkApps()` | Verifica tutte le app |
| `checkInfrastructure()` | Verifica Postgres / Redis / ecc. |
| `checkAll()` | Report completo sullo stato di salute della piattaforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario dell'infrastruttura sottoposta a provisioning, controllo dei container e ingress gestito dall'host.

| Metodo | Effetto |
| ------ | ------- |
| `getState()` | Stato completo dell'infrastruttura (container, env, reti) |
| `listContainers()` | Tutti i container gestiti |
| `getConnectionInfo({service})` | Host / porta / credenziali risolti per un servizio logico |
| `getContainerLogs({container, tail?})` | Recupera gli ultimi log di un container |
| `startContainer({container})` | Avvia un container gestito |
| `stopContainer({container})` | Arresta un container gestito |
| `removeContainer({container})` | Rimuove un container gestito |
| `reviewStack` | Ispeziona l'infrastruttura di uno stack esistente per la conservazione senza riconciliarla |
| `provisionStack` / `inspectHostServices` | Riconcilia o ispeziona l'infrastruttura sull'host di esecuzione |
| `observeHostStartup` | Esegue il polling delle unità host selezionate senza leggere righe di comando, log o credenziali |
| `selectGatewayModule` | Verifica e seleziona il modulo Lua revisionato su un gateway mantenuto durante l'arresto del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la titolarità dell'ingress o legge lo stato configurato/osservato |
| `checkHostIngress` / `validateHostIngress` | Ispeziona la modifica proposta e valida gli input di pubblicazione |
| `applyHostIngress` / `removeHostIngress` | Pubblica o rimuove l'ingress di un proprietario con controlli di generazione |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Ripristina un proprietario o annulla un subentro usando la generazione attesa |
| `recoverHostIngress` | Ripristina una pubblicazione dell'ingress interrotta |

I viewer possono leggere inventario e log. L'avvio, l'arresto e la rimozione dei container
richiedono un operatore o un amministratore. I dettagli di connessione, il provisioning,
l'ispezione dell'host e la selezione del gateway ammettono operatori, amministratori e macchine
autenticate. La configurazione dell'ingress, il rollback del subentro e il ripristino richiedono
`admin` o `service_role`. Una credenziale di servizio concede solo i metodi che la ammettono.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrazione con Kubernetes.

| Metodo | Effetto |
| ------ | ------- |
| `listPods({namespace?, labelSelector?})` | Elenca i pod |
| `getPod({name, namespace?})` | Un singolo pod |
| `deletePod({name, namespace?})` | Elimina il pod |
| `getPodLogs({name, namespace?, tail?})` | Recupera gli ultimi log |
| `listDeployments({namespace?})` | Elenca i deployment |
| `scaleDeployment({name, replicas, namespace?})` | Scala |
| `restartDeployment({name, namespace?})` | Riavvio progressivo (rolling restart) |
| `listServices({namespace?})` | Elenca i service |
| `execInPod({pod, command, namespace?})` | Esegue un comando nel pod |

Pilotato da `omnitron k8s ...`. Ogni metodo richiede `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Interrogazione e streaming dei log.

| Metodo | Effetto |
| ------ | ------- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra i log |
| `getLogStats()` | Dimensione dei log per app e statistiche di rotazione |
| `getIngestionStats()` | Totali acquisiti / scartati e profondità del buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ultime `tail` voci, dalla meno recente (predefinito 100) |

`omnitron logs` invoca `queryLogs` o `streamLogs`. Si noti che il
filtro full-text è `search`, non `grep`, e che `streamLogs` funziona in
polling — restituisce una pagina che termina al momento attuale e non
mantiene aperta una sottoscrizione.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` per verificare una macchina registrata, ispezionarne la cronologia dello stato di salute o gestirne il software. Consulta [Distribuzione e ripristino su Linux](./cluster.md#linux-system-delivery) per l'ordine delle operazioni.

| Categoria di metodi | Metodi |
| ------------------- | ------ |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Controlli | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Cronologia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varie | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Riparazione storica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operazioni sui bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Esercitazione di recapito avvisi](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Ripristino stage passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Distribuzione e attivazione di sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aggiornamenti | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout gestito del backend | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Include il meccanismo dell'uptime bar usato dalla webapp per disegnare
le barre di disponibilità verdi/gialle/rosse.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automazione Xec e shell, condivisa da Console, CLI e MCP locale. Da Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e gli ID di esecuzione stabili generati dal chiamante condividono un unico contratto di esecuzione durevole. Tutti i metodi richiedono `admin`; una sessione umana viene rivalidata al confine del servizio. Le mutazioni devono registrare un intento di audit prima di avere effetto.

| Metodo | Effetto |
| ------ | ------- |
| `createPipeline(definition)` | Definisce una pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Sostituisce condizionalmente la definizione revisionata, preservandone l'ID e la cronologia delle esecuzioni |
| `getPipeline({id})` | Legge una pipeline, la sua revisione e la capacità di aggiornamento condizionale |
| `listPipelines()` | Elenca tutte le definizioni registrate |
| `listWorkspace({project, stack?, limit?})` | Restituisce le definizioni e i riepiloghi storici delle esecuzioni per il workspace selezionato. Le definizioni usano i loro target attuali e le esecuzioni usano i target registrati all'ammissione. |
| `deletePipeline({id})` | Elimina una pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Rende persistente una richiesta stabile senza eseguirla |
| `startRun({runId, expectedDigest, params?})` | Acquisisce una sola volta la richiesta revisionata, oppure ne recupera la ricevuta esistente |
| `resumeRun({runId, expectedDigest, params?})` | Riprende dal checkpoint revisionato, preservando il lavoro completato e bloccando gli effetti incerti |
| `reconcileRun({runId})` | Ispeziona le ricevute di avvio remoto senza eseguire il dispatch, mantenendo la convergenza del target o l'esito sconosciuto |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e avvia tramite lo stesso contratto di ID esecuzione stabile |
| `cancelRun({runId})` | Richiede l'annullamento e attende l'esecuzione di propria competenza |
| `getRunStatus({runId})` | Una singola esecuzione con output per step e diagnostica delimitati |
| `listRuns({pipelineId?, limit?})` | Riepiloghi storici delimitati; esclude l'output degli step e i parametri |

Consulta [Automazione Xec](./automation.md) per i limiti di esecuzione, la verifica delle revisioni, l'annullamento e il ripristino dai guasti. Uno step `kind: "release"` contiene un `PipelineReleaseTarget`: progetto registrato, stack, app, identità dell'artefatto produttore ed entry compilata relativa al pacchetto. Il proprietario residente verificato fornisce l'eseguibile. I record `PipelineReleaseExecution` per ogni tentativo mantengono separate le evidenze osservate di installazione e proprietario dalla definizione salvata. Consulta [step di release fissati](./automation.md#execute-a-pinned-release). Un processo figlio non costituisce una sandbox per codice agente non attendibile.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` è riservato agli amministratori: acquisisce le dichiarazioni di bootstrap in processi figli limitati e persiste l'ultimo snapshot riuscito. Restituisce `refreshed` e `failures` per applicazione, mantenendo i metadati precedenti in caso di errore. Le operazioni viewer `getTopology` e `getTopologyWorkspace` segnalano la sorgente della dichiarazione, il momento dell'acquisizione e gli avvisi di copertura senza importare il codice di bootstrap. Consulta [copertura delle dichiarazioni](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` è un'operazione viewer esplicita. Confronta gli hash degli archivi conservati e il conteggio dei byte con il catalogo delle release, segnala gli entry point installati modificati e i metadati di build del framework e non crea mai ricevute di avvio. La sua controparte sul nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accetta chiavi canoniche dell'inventario dell'owner e ammette lettori umani oltre a identità di servizio cluster autenticate. Entrambe sono di sola lettura, limitate e assenti dal polling dello stato. Consulta [evidenza delle release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` è un'operazione viewer. Restituisce verifiche dei prerequisiti con timestamp, modifiche pianificate e copertura esplicita non verificata senza effettuare il provisioning né importare i bootstrap delle applicazioni. I nomi delle configurazioni importate si risolvono nello stesso ambito di runtime di Start; il report mantiene i nomi pubblici di progetto e stack. I lettori concorrenti condividono un'ispezione in corso. Consulta [prontezza prima dell'avvio](./console.md#stacks).

Il registro di progetti e stack espone verifiche delle release, operazioni sugli account, proprietà dell'infrastruttura e ricevute del ciclo di vita per nodo.

| Categoria di metodi | Metodi |
| ------------------- | ------ |
| Progetti | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| App di progetto e topologia | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace di destinazione | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario dello stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo di vita | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Proprietà dell'infrastruttura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configurazione host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Account dello stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arresto e ripresa sul destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing e handoff sul destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posizionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparazione della release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrazione e ripristino | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Distribuzione | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
è riservato agli amministratori. Senza `review`, visualizza in anteprima un ricaricamento del gateway sul working tree locale per una singola modifica `lua/*.lua` tra due commit Git distinti di 40 caratteri rispetto al checkout montato e al container preservato (`operation: 'reload'` o `'adopt'`). Passando il digest SHA-256 `review` di 64 caratteri restituito si applica esattamente quella transizione e si registra l'evento di audit `project.infrastructure.reload-gateway` senza memorizzare percorsi locali, contenuti dei file o osservazioni dei worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (entrambi riservati agli amministratori)
coordinano il ripristino revisionato dopo un caricamento diretto del gateway rifiutato.
`reviewGatewayPreparation` verifica entrambi gli alberi delle applicazioni installate, il selettore diretto, la generazione attiva e l'evidenza del rifiuto sotto un lease host, restituendo `{ gatewayReview }`. Passando `gatewayReview` a `retryPublishedApplications` si esegue un singolo nuovo tentativo solo statico senza reinstallare le applicazioni, modificare il selettore o ricaricare il gateway.

`updateProject({ name, path })` modifica la posizione registrata preservando il nome del progetto, la cronologia delle registrazioni, le impostazioni degli stack abilitati e il namespace del workspace. Il basename della directory non è una richiesta di rinomina. Arresta gli stack in esecuzione o in avvio prima di spostare un progetto in un'altra directory di release. La configurazione viene ricaricata dal nuovo percorso al successivo avvio. Un percorso rifiutato lascia invariata la registrazione. Usa una directory di release immutabile per gli aggiornamenti; un collegamento simbolico `current` mutabile può altrimenti creare discrepanze tra le definizioni dei processi e le identità dei pacchetti installati.

Ruoli: tutte le letture (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) richiedono `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` richiedono `operator`; il CRUD dei progetti (`addProject`, `updateProject`, `removeProject`) e il CRUD degli stack (`createStack`, `deleteStack`) richiedono `admin`. Anche le mutazioni di destinazione (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) richiedono `admin`. Esse persistono l'intento di destinazione, non una configurazione di distribuzione eseguibile. Consulta il [contratto del workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e
`stopStack({ project, stack, review?, keepInfrastructure? })` condividono la stessa modalità booleana rigorosa. Se omesso o `false`, rimuove i container dello stack dopo l'arresto delle applicazioni; `true` li conserva insieme alla loro proprietà. Stringhe, numeri e `null` non sono validi. La modalità fa parte del digest di revisione, del piano del nodo e del permesso firmato del cluster; cambiarla invalida la revisione. Una ricevuta di conservazione confermata registra `keepInfrastructure: true`, `keptContainers` e una lista `removedContainers` vuota. Il campo pubblico `stopOperation.keepInfrastructure` trasporta la modalità selezionata attraverso i ricaricamenti di pagina e del backend. La conservazione preserva la selezione della release ma disabilita l'avvio automatico delle applicazioni, esattamente come un arresto completo. Non aggiunge un percorso di esecuzione riservato agli amministratori né concede a un viewer il permesso di effettuare mutazioni.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD per segreti cifrati.

| Metodo | Effetto |
| ------ | ------- |
| `get({key})` | Decifra e legge un segreto |
| `set({key, value})` | Cifra e memorizza |
| `delete({key})` | Rimuove |
| `list()` | Elenca le chiavi (valori nascosti) |

Sempre riservato al ruolo `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronizzazione dello stato tra daemon (service-to-service, usata in modalità cluster).

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Preleva i dati di sincronizzazione in sospeso |
| `issueAlertDrill()` | Accoda un incidente di test contrassegnato sul worker per il controller autenticato |
| `inspectAlertDrill(ticket)` | Legge l'evidenza del worker per il ticket originale. Entrambi i metodi di esercitazione richiedono `service_role`. |
| `ackDrained({ids})` | Conferma ciò che il chiamante ha acquisito in modo durevole |
| `getSyncStatus()` | Stato corrente della sincronizzazione |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Legge una pagina limitata di metriche storiche conservate; identità admin o di servizio |
| `acknowledgeReconciliation({proofs})` | Regolarizza l'evidenza conservata rispetto alle prove di database legate al payload (solo identità di servizio) |

`drainBuffer` e `readUnverifiedMetrics` accettano amministratori e macchine autenticate. Solo `service_role` può confermare un batch svuotato o regolarizzare l'evidenza storica. Gli amministratori ispezionano e riparano i record tramite `OmnitronNodes.reconcileNodeMetrics` sul controller. L'ispezione è il comportamento predefinito. Passa `restore: true` per la riparazione. Il controller associa ciascun batch alla propria connessione autenticata del nodo. Tutti i ruoli di lettura della Console e la macchina autenticata possono chiamare `getSyncStatus`.

La replica in produzione utilizza la connessione mesh autenticata del master per prelevare batch `drainBuffer` da ciascuno slave. Il master acquisisce un batch prima di chiamare `ackDrained`; le voci in sospeso restano disponibili per nuovi tentativi fino alla conferma. Le voci rifiutate restano in sospeso. Le voci scartate definitivamente vengono registrate come errori nei log e confermate esplicitamente.

Ispeziona le voci in sospeso, l'ultima conferma, la raggiungibilità del nodo e i log della mesh quando diagnostichi la replica. Una lettura non disponibile è sconosciuta, non un backlog vuoto.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getSnapshot({ fresh? }?)` | CPU dell'host, memoria, mount, interfacce esterne, container e daemon in esecuzione. Una lettura fresh attende una raccolta condivisa quando lo snapshot nella cache è scaduto. |

L'app web utilizza questo metodo per la scheda delle informazioni sull'host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` restituisce le statistiche di relay ai lettori autorizzati e ai peer macchina sul master. I worker utilizzano il protocollo autenticato `OmnitronSync` per la replica di log e metriche. Un controller conferma i dati consolidati. Consulta [evidenza della replica](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker e daemon standalone segnalano la propria partecipazione. Un controller registrato segnala inoltre il proprio lease PostgreSQL.

| Metodo | Effetto |
| --- | --- |
| `getClusterState()` | Autorità, motivo, epoca durevole, validità del lease, leader osservato e numero di peer |
| `stepDown()` | Esegue il declassamento locale e rilascia l'epoca di questo controller |
| `isLeader()` | Indica se questo nodo detiene un lease recente confermato |

Tutte le letture richiedono viewer/operator/admin o un'identità di servizio del control plane. Il declassamento richiede un amministratore. I precedenti metodi anonimi di voto e heartbeat sono stati rimossi. Un'osservazione del lease non costituisce una barriera (fence) per gli effetti remoti; consulta [coordinamento del cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Acquisizione e query di tracce distribuite.

| Metodo | Effetto |
| ------ | ------- |
| `ingestSpan(span)` | Invia un singolo span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Una traccia |
| `queryTraces(filter)` | Filtra per servizio / durata / stato / intervallo temporale |
| `getServiceMap()` | Topologia derivata delle chiamate tra servizi |

## Riepilogo dei ruoli di autenticazione {#auth-role-recap}

| Ruolo       | Membri                             | Capacità tipiche |
| ----------- | ---------------------------------- | ---------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Ispezione in sola lettura |
| `operator`  | `operator`, `admin`                | Ciclo di vita + scalabilità |
| `admin`     | solo `admin`                       | Esecuzione arbitraria, automazione, SSH, arresto, segreti, modifiche ai ruoli |
| anonimo     | chiunque abbia accesso al socket   | `ping` ed endpoint pubblici di accesso/sessione |

I metodi sullo stesso servizio possono variare per ruolo:
- `OmnitronAuth.signIn` è anonimo;
  `OmnitronAuth.getActiveSessions` richiede qualsiasi chiamante autenticato
  (`@Public({ auth: true })`), operando sull'identità del chiamante stesso
  — non è riservato agli admin.
- `OmnitronProject.listProjects` è viewer;
  `OmnitronProject.startStack` è operator; `OmnitronProject.deleteStack`
  è admin.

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

Lo stesso codice funziona con un daemon remoto sostituendo l'URL
(`tcp://server:9700`).

### Dichiarazioni di bootstrap solo-richiesta — `defineRequestOnly` {#define-request-only}

Quando un artefatto di bootstrap sigillato deve accettare richieste su un offset di porta traslato
rinviando al contempo i task in background con effetti collaterali fino a una verifica esplicita,
esporta la sua definizione con `defineRequestOnly(input, spec)` da
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Questa funzione
filtra i moduli esclusivamente in background privi di porte in ascolto o di topologia esposta,
applica `spec.portOffset` e sigilla gli hook del ciclo di vita in modo che i lettori di metadati e
i normali proprietari di processo non possano avviare accidentalmente i worker differiti.

## Anti-pattern {#anti-patterns}

- **Chiamare metodi mutanti sul piano TCP pubblico senza
  RBAC.** I metodi a livello di operatore modificano lo stato dell'app: esponili solo
  dietro un'autenticazione adeguata.
- **Chiamate a lunga esecuzione su RPC.** Alcuni metodi (deploy, ripristino di
  backup) possono durare diversi minuti: preferisci pattern fire-and-forget
  (avvia l'esecuzione; esegui il polling dello stato) rispetto a una RPC mantenuta aperta a lungo.
- **Inviare telemetria non autenticata al daemon.** I worker gestiti mantengono le voci di replica nella propria outbox. Monitora la consegna tramite il nodo registrato e le relative ricevute di persistenza.
- **Trattare `OmnitronSync` come un'API pubblica.** È un meccanismo interno di comunicazione
  daemon-to-daemon. La sua struttura può cambiare tra una release e l'altra senza
  preavviso.

## Servizi di release e audit {#release-and-audit-services}

`OmnitronRelease` fornisce `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Gli operatori possono usare `previewTests` per ispezionare una selezione di test alla
revisione di progetto richiesta prima di avviare una build. L'esecuzione della build e lo stato degli artefatti sono separati dalla cronologia
dei deployment. Consulta [Release e verifica](./releases.md) per il flusso di lavoro.

`OmnitronAudit` espone `available` e `list`, entrambi riservati agli amministratori.
Verifica la disponibilità prima di interpretare un risultato vuoto come prova che nessuna
operazione sia avvenuta. L'audit trail registra chi ha richiesto le modifiche al
piano di controllo e i relativi esiti.

## Amministrazione della Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Accesso alla Console](./access.md) per transazioni, audit e revoca.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Area di lavoro SSH](./terminal.md) per titolarità, verifica dell'host e I/O binario delimitato. Entrambi i servizi sono registrati su un master; non sono API di gestione degli utenti dell'applicazione.


## Servizi dell'area di lavoro file {#file-workspace-services}

| File | ID servizio | Metodi | Controllo ruoli |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessione umana attiva / CLI locale attendibile |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identità di servizio mesh autenticata |

`OmnitronFiles` è l'API di amministrazione disponibile solo sul master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Ogni chiamata rivalida l'autorità umana; le mutazioni e le letture di contenuto richiedono un intento di audit.

`OmnitronFileNode.invoke` viene eseguito su ciascun nodo e accetta il protocollo file tipizzato v1 solo per i peer di servizio del piano di controllo autenticati. Implementa l'accesso al sistema operativo, lo staging privato e le ricevute di scrittura durevoli. Non è un proxy RPC per browser o applicazioni. Consulta [Area di lavoro file](./files.md).


Le operazioni di arresto, ripresa, instradamento e handoff lato destinatario in `OmnitronProject` accettano esclusivamente una credenziale macchina autenticata.
`stopStack` e `resumeInstalledStack` le coordinano per conto di un operatore.
I nodi verificano la titolarità e l'ammissione prima di applicare un effetto. Le loro ricevute
durevoli sono disponibili per il controller dopo un'interruzione del trasporto.

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — il servizio `OmnitronDaemon` + modello di autenticazione
- [Architettura](./architecture.md) — dove risiedono questi servizi
- [CLI](./cli.md) — la maggior parte dei comandi corrisponde direttamente a un metodo elencato qui
- [Console](./console.md) — la web app utilizza gli stessi servizi
