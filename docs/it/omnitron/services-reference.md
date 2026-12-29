---
sidebar_position: 6
id: "it/omnitron/services-reference"
slug: "/it/docs/omnitron/services-reference"
title: "Riferimento ai servizi"
description: "Tutti i servizi RPC esposti dal daemon: nomi, metodi e ruoli."
locale: "it"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# Riferimento ai servizi {#services-reference}

Consulta di seguito l'ID servizio e il conteggio dei metodi pubblici per i [sorgenti indicizzati](../reference/api-index.mdx). Ruoli, restrizioni di trasporto e moduli abilitati determinano quali chiamate può effettuare un client. Un amministratore locale e un peer registrato utilizzano servizi diversi per esaminare il trasferimento di un flusso. [Autenticazione del daemon](./daemon.md#auth-flow)

Ricontrolla questa pagina dalla directory principale del repository del sito web, sostituendo il percorso di esempio
con il tuo checkout separato dei sorgenti di Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Il controllo legge ciascuna classe di servizio e i rispettivi metodi `@Public` dal daemon e dal servizio di health Titan importato, quindi li confronta con la tabella. Consulta le
[istruzioni per il checkout dei sorgenti](../community/contributing.md#work-on-the-documentation).

## Indice rapido {#quick-index}

| File | ID servizio (Netron) | Metodi | Controllo ruoli (tipico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lettura control-plane (stato); amministratore Unix locale (indirizzo di controllo e pubblicazione della Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permessi effettivi) + admin (account) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessione umana attiva / CLI locale attendibile |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lettura + proprie conferme di lettura) + operator (modifica) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticati) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lettura) + admin (modifica) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (storico) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (sottoscrizione, annullamento sottoscrizione, statistiche) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Letture viewer e modifiche all'inventario operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Gli operatori visualizzano l'anteprima dei grafi e inviano proposte di stanza. Gli amministratori gestiscono attivazioni, consegne e conferme di lettura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L'amministratore prepara, invita, revoca, consegna e verifica la ricevuta del controller ricevente. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identità di servizio registrata e ammissione al trasferimento per probe e ricevuta del peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventario viewer, controllo container operator, azioni host e gateway con restrizioni |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer per query sui log e statistiche, `service_role` per `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventario viewer, operazioni sui bundle operator, riparazione admin, esercitazioni e transizioni di sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Ogni operazione verifica la propria identità registrata, firma o prova specifica della cerimonia. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessione umana attiva / CLI locale attendibile |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Letture e revisioni viewer, avvii/arresti operator, l'amministratore gestisce registrazioni, ricaricamenti del gateway locale, migrazioni PostgreSQL additive revisionate e protocollo destinatario per credenziali macchina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario viewer, anteprima test operator, log, build e attestazione, pruning e override admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Amministratore dell'istanza tramite socket Unix locale privato. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Azioni di stanza operator, strumenti con ambito per turno e adattatori connessi localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Letture control-plane, riparazione con restrizioni e operazioni di esercitazione riservate alle macchine |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lettura); operator/admin (ingestione) |

La partecipazione al cluster è esposta su controller, worker e daemon standalone:

| File | ID servizio (Netron) | Metodi | Controllo ruoli |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | letture autenticate e dimissione dell'amministratore |

Più il supervisore principale:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — vedi [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Il daemon espone la propria facade delle metriche protetta da ruoli e importa il servizio di health di Titan:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Letture viewer/control-plane (incluso `getStorageStatus`); `flush` operator/control-plane; `cleanup` ed `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` pubblici; 5 metodi dettagliati richiedono accesso in lettura al control-plane |

`OmnitronMetrics` richiede l'autorizzazione per ogni metodo. Usa `omnitron doctor` per verificare quali metodi diagnostici un determinato daemon espone a una connessione non autenticata. L'esposizione rilevata viene segnalata come `auth.anonymous-surface`.

## Convenzione di denominazione {#naming-convention}

La maggior parte degli ID servizio utilizza il formato PascalCase `Omnitron<Subsystem>` senza
suffisso di versione. `Health@1.0.0` fa eccezione e non verrà
rinominato: l'ID adotta la forma versionata propria di Netron, dichiarata da
`@omnitron-dev/titan-health` per ogni applicazione che importa il
modulo, quindi non spetta a Omnitron modificarlo. Interrogalo includendo il suffisso.

## Cosa elenca `availableServices` {#what-availableservices-lists}

Quando una `query_interface` fallisce, il daemon registra nei log gli ID di cui dispone.
Quell'elenco è un **sovrainsieme** di questa pagina: le applicazioni gestite registrano
i propri servizi nello stesso registry di Netron. Un'applicazione può
registrare `TransformWorker` accanto ai servizi propri del daemon.
La presenza di un nome in quell'elenco non dimostra che sia un servizio del daemon, e la sua assenza
da questa pagina non indica una lacuna.

Interroga i servizi tramite il meccanismo standard di interfaccia di Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI e la webapp fanno esattamente questo dietro le quinte. Le interfacce client
tipizzate sono pubblicate dal subpath `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); gli altri servizi possono essere interrogati
senza tipizzazione tramite `queryInterface(serviceId)`.

## Riepilogo per singolo servizio {#per-service-summary}

Ogni sottosezione elenca i metodi che puoi chiamare direttamente. Per i tipi
completi di parametri e valori di ritorno, fai riferimento a `src/services/<name>.rpc-service.ts`
e ai tipi di `src/shared/dto/` che importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regole di avviso e invio per soglie definite dall'operatore (la metrica
supera un valore, l'app è andata in crash N volte, ecc.).

| Metodo | Effetto |
| ------ | ------ |
| `getRules()` | Tutte le regole di avviso |
| `createRule(...)` | Definisce una nuova regola |
| `updateRule({id, expectedRevision?, ...})` | Aggiorna parzialmente una regola (`expectedRevision` opzionale protegge dalle modifiche concorrenti) |
| `deleteRule({id, expectedRevision?})` | Rimuove una regola (`AlertRuleTarget` con `expectedRevision` opzionale) |
| `getEvents({ruleId?, status?, limit?})` | Eventi di avviso attivati |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Contrassegna come confermato (acknowledged) |
| `getActiveAlerts({limit?, inboxFor?})` | Avvisi attualmente attivi e non risolti (passa `inboxFor` per proiettare lo stato di lettura per singolo utente) |
| `markNotificationsRead({inboxFor, ids})` | Salva le conferme di lettura della casella avvisi per singolo utente (`viewer`+) |
| `getSummary()` | Conteggi aggregati (aperti / confermati / risolti) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticazione utente, gestione delle sessioni, emissione di JWT.

| Metodo | Effetto |
| ------ | ------ |
| `signIn(credentials)` | Avvia una sessione; restituisce JWT + ID sessione |
| `validateToken({token})` | Verifica un JWT; restituisce i claim |
| `validateSession({sessionId})` | Verifica un ID sessione |
| `refreshSession({sessionId})` | Rinnova la scadenza della sessione |
| `signOut({sessionId})` | Termina la sessione |
| `getActiveSessions()` | Elenca le sessioni attive del chiamante |
| `changePassword({oldPassword, newPassword})` | Cambio password autonomo |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` sono tutti `allowAnonymous` (l'ID sessione / il token costituisce la
credenziale). `getActiveSessions` e `changePassword` sono
`@Public({ auth: true })` — qualsiasi chiamante autenticato, che opera sulla
propria identità (non soggetto a controllo admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, ripristino e pianificazione dei database.

| Metodo | Effetto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup istantaneo di un database |
| `createArtifactBackup({project, stack, kind, bucket?})` | Acquisisce `storage-objects` (bucket esplicito) o `tor-keys` di uno stack |
| `createAllBackups(...)` | Esegue il backup di ogni database registrato |
| `createFullBackup(...)` | Backup completo che include lo stato non su database |
| `listBackups({database?})` | Elenca i backup disponibili |
| `restoreBackup({backupId, operationId?})` | Ripristina da un backup |
| `deleteBackup({backupId})` | Elimina un file di backup |
| `setSchedule({database, cron})` | Configura backup ricorrenti |
| `getSchedule({database})` | Legge la pianificazione corrente |
| `listSchedules()` | Tutte le pianificazioni configurate |
| `getBackupStatus()` | Budget effettivo di trasferimento database, esiti delle pianificazioni, prossime esecuzioni e copertura degli stack |
| `removeSchedule({database})` | Elimina una pianificazione |
| `listOperations()` | Ricevute pendenti di backup e ripristino, inclusi i backup con esito sconosciuto revisionati |
| `getOperation({id})` | Legge la ricevuta di un'operazione conservata, oppure `null` se assente |
| `cancelOperation({id, revision})` | Richiede l'annullamento dell'esatta revisione dell'operazione revisionata |
| `reconcileOperation({id, revision})` | Ispeziona le prove di esecuzione conservate dopo la perdita della titolarità del backend; non riesegue mai l'effetto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisione di un amministratore di consentire un nuovo backup preservando l'esito sconosciuto e la restrizione sul ripristino; disponibile dalla 0.4.13 |

Guidato dai comandi `omnitron backup`. Le letture (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) richiedono il ruolo
`viewer`; ogni operazione di modifica richiede `admin`.

Un ID operazione identifica un singolo tentativo;
riutilizzarlo non esegue nuovamente il backup o il ripristino. Leggi l'ultima ricevuta
prima dell'annullamento o della riconciliazione: una revisione modificata viene rifiutata. L'annullamento
può restituire `cancelling` o `unknown` finché il completamento non è confermato e non
annulla le scritture su database già applicate da un ripristino. La riconciliazione osserva la
risorsa di esecuzione registrata; non può dedurre il successo da un processo mancante né
rieseguire un'operazione non confermata. La revisione amministrativa registra l'attore autenticato
e la revisione esatta; non certifica un archivio né arresta un esecutore. Vedi
[revisione dei backup con esito sconosciuto](./cli.md#backup-unknown-review) per l'ammissione online/offline
e il requisito di runtime compatibile.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accesso di compatibilità ai record legacy delle operazioni per singola app.

| Metodo | Effetto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rifiuta: usa il flusso di deployment di release/stack |
| `rollback({app, deployedBy?})` | Rifiuta prima di qualsiasi mutazione; seleziona la release precedente tramite il flusso dello stack |
| `getHistory({app?, limit?})` | Record storici delle operazioni legacy; le etichette non costituiscono prova dell'artefatto |
| `listDeployableApps()` | Elenco vuoto: non è installato alcun esecutore di artefatti per singola app |

Le etichette storiche delle strategie vengono conservate come richieste registrate, non come prova di un rollout implementato.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Rilevamento dei target gestiti da Omnitron su Docker e SSH.

| Metodo | Effetto |
| ------ | ------ |
| `discoverContainers()` | Scansiona Docker locale |
| `discoverNodes({hosts})` | Scansiona gli host specificati tramite SSH |
| `scanAll()` | Scansione combinata |

Usato da `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Event bus cross-process su Netron. La webapp si sottoscrive qui per gli
aggiornamenti live della UI.

| Metodo | Effetto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un subscriber; restituisce `subscriberId` |
| `unsubscribe()` | Rimuove la sottoscrizione appartenente alla connessione chiamante |
| `getStats()` | Conteggio dei subscriber |

Tutti e tre i metodi ammettono i viewer. La pubblicazione è interna al demone.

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

Operazioni sulla flotta cross-node: registrazione nodi, drain, assegnazione dei ruoli.

| Metodo | Effetto |
| ------ | ------ |
| `listNodes()` | Tutti i nodi registrati |
| `getNode({nodeId})` | Ispeziona un nodo |
| `getSummary()` | Stato di salute / conteggi aggregati |
| `registerNode(registration)` | Aggiunge un nodo alla flotta |
| `removeNode({nodeId})` | Rimuove |
| `setRole({nodeId, role})` | Promuove / declassa un nodo |
| `drainNode({nodeId})` | Esegue il drain dei carichi di lavoro da un nodo |

Le letture (`listNodes`, `getNode`, `getSummary`) richiedono il ruolo `viewer`;
le mutazioni (`registerNode`, `removeNode`, `setRole`, `drainNode`)
il ruolo `operator`. Lo scheduler registra la liveness locale rispetto alla propria registrazione.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Health probe attivi — esegue verifiche HTTP / TCP / DB su richiesta.

| Metodo | Effetto |
| ------ | ------ |
| `checkApp({appName, port?})` | Verifica una app |
| `checkApps()` | Verifica ogni app |
| `checkInfrastructure()` | Verifica Postgres / Redis / ecc. |
| `checkAll()` | Report completo sullo stato della piattaforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario dell'infrastruttura provisionata, controllo dei container e ingress di proprietà dell'host.

| Metodo | Effetto |
| ------ | ------ |
| `getState()` | Stato completo dell'infrastruttura (container, env, reti) |
| `listContainers()` | Tutti i container gestiti |
| `getConnectionInfo({service})` | Host / porta / credenziali risolti per un servizio logico |
| `getContainerLogs({container, tail?})` | Legge le ultime righe dei log di un container |
| `startContainer({container, expectedContainerId?})` | Avvia un container gestito (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Arresta un container gestito (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Rimuove un container gestito (`ManagedContainerTarget`) |
| `reviewStack` | Ispeziona l'infrastruttura di uno stack esistente per preservarla senza riconciliarla |
| `provisionStack` / `inspectHostServices` | Riconcilia o ispeziona l'infrastruttura sull'host di esecuzione |
| `observeHostStartup` | Esegue il polling delle unità host selezionate senza leggere righe di comando, log o credenziali |
| `selectGatewayModule` | Verifica e seleziona il modulo Lua revisionato su un gateway mantenuto sotto lo stop del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la titolarità dell'ingress o legge lo stato configurato/osservato |
| `checkHostIngress` / `validateHostIngress` | Ispeziona la modifica proposta e valida gli input di pubblicazione |
| `applyHostIngress` / `removeHostIngress` | Pubblica o rimuove l'ingress di un owner con verifiche di generazione |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Ripristina un owner o annulla un takeover usando la generazione attesa |
| `recoverHostIngress` | Ripristina una pubblicazione dell'ingress interrotta |

I viewer possono leggere inventario e log. L'avvio, l'arresto e la rimozione dei container
richiedono un operator o un administrator. I dettagli di connessione, il provisioning, l'ispezione
dell'host e la selezione del gateway ammettono operator, administrator e macchine
autenticate. La configurazione dell'ingress, il rollback del takeover e il ripristino richiedono `admin`
o `service_role`. Una credenziale di servizio concede solo i metodi che la ammettono.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrazione Kubernetes.

| Metodo | Effetto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Elenca i pod |
| `getPod({name, namespace?})` | Un pod |
| `deletePod({name, namespace?})` | Elimina il pod |
| `getPodLogs({name, namespace?, tail?})` | Legge le ultime righe dei log |
| `listDeployments({namespace?})` | Elenca i deployment |
| `scaleDeployment({name, replicas, namespace?})` | Scala |
| `restartDeployment({name, namespace?})` | Rolling restart |
| `listServices({namespace?})` | Elenca i servizi |
| `execInPod({pod, command, namespace?})` | Esegue un comando nel pod |

Pilotato da `omnitron k8s ...`. Ogni metodo richiede `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Query dei log e streaming.

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra i log |
| `getLogStats()` | Dimensione dei log per app e statistiche di rotazione |
| `getIngestionStats()` | Totali acquisiti / scartati e profondità del buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ultime `tail` voci, dalla più vecchia alla più recente (predefinito 100) |
| `readLocalLaunchLogs({app, ...})` | Legge i file di lancio locali stdout/stderr (`service_role`) |

`omnitron logs` chiama `queryLogs` o `streamLogs`. Nota che il
filtro full-text è `search`, non `grep`, e `streamLogs` è un
polling — restituisce una pagina che termina al momento attuale, non mantiene
una sottoscrizione aperta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` per verificare una macchina registrata, ispezionarne la cronologia dello stato di salute o gestirne il software. Consulta [Distribuzione e ripristino su Linux](./cluster.md#linux-system-delivery) per l'ordine delle operazioni.

| Categoria di metodi | Metodi |
| --------------- | ------- |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Verifiche | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Cronologia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varie | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Demone remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Riparazione storica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operazioni sui bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Esercitazione di invio alert](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Ripristino stage passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Distribuzione e attivazione di sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aggiornamenti | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout del backend gestito | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Include il meccanismo della uptime-bar utilizzato dalla webapp per disegnare
le barre di disponibilità verdi/gialle/rosse.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automazione Xec e shell, condivisa tra Console, CLI e MCP locale. Da Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e gli ID di esecuzione stabili generati dal chiamante condividono un unico contratto di esecuzione durevole. Tutti i metodi richiedono `admin`; una sessione umana viene rivalidata al confine del servizio. Le mutazioni devono registrare un intento di audit prima di avere effetto.

| Metodo | Effetto |
| ------ | ------ |
| `createPipeline(definition)` | Definisce una pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Sostituisce condizionalmente la definizione revisionata, preservandone l'ID e la cronologia delle esecuzioni |
| `getPipeline({id})` | Legge una pipeline, la sua revisione e la capacità di aggiornamento condizionale |
| `listPipelines()` | Elenca tutte le definizioni registrate |
| `listWorkspace({project, stack?, limit?})` | Restituisce le definizioni e i riepiloghi storici delle esecuzioni per il workspace selezionato. Le definizioni usano i loro target correnti e le esecuzioni usano i target registrati al momento dell'ammissione. |
| `deletePipeline({id})` | Elimina una pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Rende persistente una richiesta stabile senza eseguirla |
| `startRun({runId, expectedDigest, params?})` | Prende in carico la richiesta revisionata una sola volta, oppure ne recupera la ricevuta esistente |
| `resumeRun({runId, expectedDigest, params?})` | Continua dal checkpoint revisionato, preservando il lavoro completato e bloccando gli effetti incerti |
| `reconcileRun({runId})` | Ispeziona le ricevute di lancio remote senza dispatch, mantenendo la convergenza del target o l'esito sconosciuto |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e avvia attraverso lo stesso contratto basato su run-ID stabile |
| `cancelRun({runId})` | Richiede l'annullamento e attende l'esecuzione di proprietà |
| `getRunStatus({runId})` | Una singola esecuzione con output per step e diagnostica limitati |
| `listRuns({pipelineId?, limit?})` | Riepiloghi storici limitati; esclude l'output degli step e i parametri |
| `inspectPhysicalRestore({project, stack, ...})` | Ispeziona una prova di ripristino fisico di PostgreSQL e le relative prove registrate |

Consulta [Automazione Xec](./automation.md) per i limiti di esecuzione, la revisione delle versioni, l'annullamento e il ripristino dai guasti. Uno step `kind: "release"` trasporta un `PipelineReleaseTarget`: progetto registrato, stack, app, identità dell'artefatto produttore ed entry point compilato relativo al pacchetto. L'owner residente verificato fornisce l'eseguibile. I record `PipelineReleaseExecution` per singolo tentativo mantengono le prove dell'installazione osservata e dell'owner separate dalla definizione salvata. Consulta [step di release fissati](./automation.md#execute-a-pinned-release). Un processo figlio non è una sandbox per codice agente non attendibile.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` è riservato agli amministratori: acquisisce le dichiarazioni di bootstrap in processi figli delimitati e persiste l'ultimo snapshot riuscito. Restituisce `refreshed` e i `failures` per applicazione, mantenendo i metadati precedenti in caso di errore. I metodi `viewer` `getTopology` e `getTopologyWorkspace` riportano la sorgente della dichiarazione, il momento di acquisizione e gli avvisi di copertura senza importare codice di bootstrap. Vedi [copertura delle dichiarazioni](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` è un'operazione esplicita di tipo `viewer`. Confronta gli hash degli archivi mantenuti e i conteggi dei byte con il catalogo delle release, segnala gli entry point installati modificati e i metadati di build del framework e non crea mai ricevute di avvio. La controparte sul nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accetta chiavi canoniche di inventario del proprietario e ammette lettori umani oltre a identità di servizio del cluster autenticate. Entrambe sono di sola lettura, delimitate e assenti dal polling di stato. Vedi [evidenze della release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` è un'operazione di tipo `viewer`. Restituisce verifiche dei prerequisiti con timestamp, modifiche pianificate e copertura esplicitamente non verificata senza effettuare provisioning né importare i bootstrap delle applicazioni. I nomi delle configurazioni importate si risolvono nello stesso scope di runtime di Start; il report mantiene i nomi pubblici del progetto e dello stack. I lettori concorrenti condividono un'ispezione in corso. Vedi [prontezza prima dell'avvio](./console.md#stacks).

Il registro dei progetti e degli stack espone controlli sulle release, operazioni sugli account, proprietà dell'infrastruttura e ricevute del ciclo di vita per singolo nodo.

| Categoria di metodi | Metodi |
| ------------------- | ------ |
| Progetti | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| App di progetto e topologia | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace di destinazione | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario degli stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo di vita | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Proprietà dell'infrastruttura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configurazione dell'host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Account dello stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arresto e ripresa sul destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Instradamento e handoff sul destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posizionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparazione della release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrazione e ripristino | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
è riservato agli amministratori. Senza `review`, mostra un'anteprima del ricaricamento del gateway sul working tree locale
per una singola modifica `lua/*.lua` tra due commit Git distinti da 40 caratteri
rispetto al checkout montato e al container preservato (`operation: 'reload'` o
`'adopt'`). Passando `retainedStop` (l'UUID v4 in minuscolo dell'arresto
`--keep-infrastructure` attualmente completato su uno stack locale disabilitato), esamina un gateway di checkout
a freddo senza avviare applicazioni (`savedStart: null`,
`launch: 'separate-review-required'`). Passando il digest SHA-256 `review` da 64 caratteri
restituito, applica esattamente quella transizione e registra l'audit
`project.infrastructure.reload-gateway` (includendo `retainedStop` quando presente)
senza registrare percorsi locali, contenuti di file o osservazioni del worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (entrambi riservati agli amministratori)
coordinano il ripristino sottoposto a revisione dopo il rifiuto di un caricamento diretto del gateway.
`reviewGatewayPreparation` verifica entrambi gli alberi delle applicazioni installate, il selettore
diretto, la generazione attiva e l'evidenza del rifiuto sotto un lease dell'host, restituendo
`{ gatewayReview }`. Passando `gatewayReview` a `retryPublishedApplications`
si esegue un singolo nuovo tentativo solo statico senza reinstallare applicazioni, cambiare
il selettore o ricaricare il gateway.

`updateProject({ name, path })` modifica la posizione registrata preservando il
nome del progetto, la cronologia delle registrazioni, le impostazioni degli stack abilitati e il namespace del workspace.
Il basename della directory non costituisce una richiesta di rinomina. Arresta gli stack in esecuzione o in fase di avvio prima
di spostare un progetto in un'altra directory di release. La configurazione viene ricaricata dal
nuovo percorso all'avvio successivo. Un percorso rifiutato lascia la registrazione invariata.
Utilizza una directory di release immutabile per gli aggiornamenti; altrimenti un symlink `current` mutabile
può far sì che le definizioni dei processi e le identità dei pacchetti installati risultino discordanti.

Ruoli: tutte le letture (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) richiedono
`viewer`; `startStack`, `stopStack` e `resumeInstalledStack` richiedono `operator`; il CRUD dei progetti
(`addProject`, `updateProject`, `removeProject`) e il CRUD degli stack
(`createStack`, `deleteStack`) richiedono `admin`. Anche le mutazioni di destinazione (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) richiedono `admin`. Esse persistono l'intento di destinazione,
non la configurazione eseguibile di deployment. Vedi il [contratto del workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e
`stopStack({ project, stack, review?, keepInfrastructure? })` condividono la stessa modalità booleana rigorosa.
Se omesso o `false`, rimuove i container dello stack dopo l'arresto delle applicazioni;
`true` li mantiene insieme alla relativa proprietà. Stringhe, numeri e `null`
non sono validi. La modalità fa parte del digest di revisione, del piano del nodo e del permesso firmato del cluster;
cambiarla invalida la revisione. Una ricevuta di mantenimento confermata registra
`keepInfrastructure: true`, `keptContainers` e un elenco `removedContainers` vuoto.
Il campo pubblico `stopOperation.keepInfrastructure` trasporta la modalità selezionata tra ricaricamenti di pagina
e del backend. Il mantenimento preserva la selezione della release ma disabilita l'avvio
automatico delle applicazioni, esattamente come un arresto completo. Non aggiunge un percorso di esecuzione riservato agli amministratori
né concede a un `viewer` il permesso di effettuare mutazioni.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD per i segreti cifrati.

| Metodo | Effetto |
| ------ | ------- |
| `get({key})` | Decifra e ne legge uno |
| `set({key, value})` | Cifra e archivia |
| `delete({key})` | Rimuove |
| `list()` | Elenca le chiavi (valori nascosti) |
| `generate({key, bytes?, encoding?})` | Genera e archivia un segreto casuale senza restituirne il testo in chiaro |
| `copy({from, to})` | Copia un segreto tra chiavi del vault senza esporne il testo in chiaro |

Sempre protetto dal ruolo `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronizzazione dello stato tra demoni (service-to-service, utilizzata in
modalità cluster).

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Estrae i dati di sincronizzazione in sospeso |
| `issueAlertDrill()` | Accoda un incidente di test contrassegnato sul worker per il controller autenticato |
| `inspectAlertDrill(ticket)` | Legge le evidenze del worker per il ticket originale. Entrambi i metodi drill richiedono `service_role`. |
| `ackDrained({ids})` | Conferma la ricezione di ciò che il chiamante ha acquisito in modo durevole |
| `getSyncStatus()` | Stato corrente della sincronizzazione |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Legge una pagina delimitata di metriche storiche conservate; amministratore o identità di servizio |
| `acknowledgeReconciliation({proofs})` | Regolarizza le evidenze conservate rispetto alle prove di database vincolate al payload (solo identità di servizio) |

`drainBuffer` e `readUnverifiedMetrics` accettano amministratori e macchine autenticate. Solo `service_role` può confermare un batch svuotato o regolarizzare le evidenze storiche. Gli amministratori ispezionano e riparano i record tramite `OmnitronNodes.reconcileNodeMetrics` sul controller. L'ispezione è il comportamento predefinito. Passa `restore: true` per la riparazione. Il controller vincola ogni batch alla propria connessione autenticata del nodo. Tutti i ruoli di lettura della Console e la macchina autenticata possono chiamare `getSyncStatus`.

La replica in produzione utilizza la connessione mesh autenticata del master per estrarre
i batch `drainBuffer` da ciascuno slave. Il master acquisisce un batch prima di chiamare
`ackDrained`; le voci in sospeso restano disponibili per nuovi tentativi fino alla conferma.
Le voci rifiutate restano in sospeso. Le voci scartate definitivamente vengono registrate come
errori e confermate esplicitamente.

Ispeziona le voci in sospeso, l'ultima
conferma, la raggiungibilità del nodo e i log della mesh quando diagnostichi la replica.
Una lettura non disponibile indica uno stato sconosciuto, non un backlog vuoto.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getSnapshot({ fresh? }?)` | CPU dell'host, memoria, mount, interfacce esterne, container e demone in esecuzione. Una lettura aggiornata attende una singola raccolta condivisa quando lo snapshot in cache è scaduto. |

La webapp lo utilizza per la scheda delle informazioni sull'host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metodo | Ruolo | Effetto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistiche di relay per i lettori autorizzati e i peer macchina sul master |
| `previewReset({ scope })` | `admin` | Anteprima delle dimensioni delle tabelle interessate (`TelemetryResetPreview`) ed emissione di un UUID di revisione monouso valido per 2 minuti |
| `resetHistory({ scope, review })` | `admin` | Verifica della revisione associata, troncamento delle tabelle selezionate e commit della ricevuta di audit `telemetry.reset` in un'unica transazione (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Ricerca del `TelemetryResetResult` confermato (o `null`) dopo la perdita di una risposta di conferma |

I worker utilizzano il protocollo autenticato `OmnitronSync` per la replica
di log e metriche; un controller conferma i dati salvati (vedi
[evidenze di replica](./cluster.md)).

Le operazioni di reset richiedono un controller PostgreSQL con l'archiviazione di audit abilitata
(i worker/slave e i daemon basati solo su SQLite le rifiutano). Ogni revisione è vincolata a
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) del chiamante e
all'identità di database/tabella (`oid` e `pg_relation_filenode`), scade dopo 120
secondi e viene consumata prima che inizi l'esecuzione sul database.

I DTO condivisi e i type guard di runtime sono esportati da
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`.
Vedi [`omnitron telemetry reset`](./cli.md#telemetry-reset) e
[Azzeramento della cronologia di telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker e daemon standalone segnalano la propria partecipazione. Un controller registrato segnala inoltre il proprio lease PostgreSQL.

| Metodo | Effetto |
| --- | --- |
| `getClusterState()` | Autorità, motivo, epoca durevole, validità del lease, leader osservato e conteggio dei peer |
| `stepDown()` | Retrocessione locale e rilascio dell'epoca di questo controller |
| `isLeader()` | Indica se questo nodo detiene un lease recente confermato |

Tutte le letture richiedono il ruolo viewer/operator/admin o un'identità di servizio del control plane.
Lo step-down richiede un amministratore. I precedenti
metodi anonimi di voto e heartbeat sono stati rimossi. L'osservazione di un lease
non costituisce un meccanismo di fencing per gli effetti remoti; vedi [coordinamento del cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Acquisizione e interrogazione delle tracce distribuite.

| Metodo | Effetto |
| ------ | ------ |
| `ingestSpan(span)` | Invia un singolo span |
| `ingestBatch({spans})` | Invia più span in batch |
| `getTrace({traceId})` | Recupera una singola traccia |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / intervallo temporale |
| `getServiceMap()` | Topologia derivata delle chiamate tra servizi |

## Riepilogo dei ruoli di autenticazione {#auth-role-recap}

| Ruolo       | Membri                             | Capacità tipiche |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Ispezione in sola lettura |
| `operator`  | `operator`, `admin`                | Ciclo di vita e scalabilità |
| `admin`     | solo `admin`                       | Esecuzione arbitraria, automazione, SSH, spegnimento, segreti, modifica dei ruoli |
| anonimo     | chiunque abbia accesso al socket   | `ping` ed endpoint pubblici di accesso/sessione |

I metodi dello stesso servizio possono richiedere ruoli diversi:
- `OmnitronAuth.signIn` è anonimo;
  `OmnitronAuth.getActiveSessions` richiede qualsiasi chiamante autenticato
  (`@Public({ auth: true })`), operando sull'identità stessa del chiamante
  — non è riservato agli admin.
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

Lo stesso codice funziona su un daemon remoto sostituendo l'URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` esporta anche helper condivisi
per il control plane, tra cui `isLostRpcAcknowledgement` (che distingue
una perdita ambigua del trasporto da un rifiuto RPC confermato), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` e
`projectStarterOptions`.

### Dichiarazioni di bootstrap solo per richieste — `defineRequestOnly` {#define-request-only}

Quando un artefatto di bootstrap sigillato deve accettare richieste su un offset di porta spostato,
differendo al contempo i task in background con effetti collaterali fino alla verifica esplicita,
esportane la definizione con `defineRequestOnly(input, spec)` da
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Questa funzione
filtra i moduli esclusivamente in background privi di porte in ascolto o topologia esposta,
applica `spec.portOffset` e sigilla gli hook del ciclo di vita affinché i lettori di metadati e
i comuni owner di processo non possano avviare accidentalmente i worker differiti.

## Anti-pattern {#anti-patterns}

- **Chiamare metodi di mutazione sul piano TCP pubblico senza
  RBAC.** I metodi di livello operator modificano lo stato dell'app: esponili solo
  dietro un'adeguata autenticazione.
- **Chiamate di lunga durata su RPC.** Alcuni metodi (deploy, ripristino di
  backup) possono durare diversi minuti: preferisci pattern fire-and-forget
  (avvia l'esecuzione; esegui il polling dello stato) anziché mantenere aperta una RPC a lungo.
- **Inviare telemetria non autenticata al daemon.** I worker gestiti trattengono le voci di replica nel proprio outbox. Monitora la consegna tramite il nodo registrato e le relative ricevute di persistenza.
- **Trattare `OmnitronSync` come un'API pubblica.** È un meccanismo interno
  tra daemon. La sua struttura può cambiare tra una release e l'altra senza
  preavviso.

## Servizi di release e audit {#release-and-audit-services}

`OmnitronRelease` fornisce `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Gli operatori possono usare `previewTests` per ispezionare una selezione di test alla
revisione di progetto richiesta prima di avviare una build. L'esecuzione della build e lo stato degli artefatti sono separati dalla cronologia
dei deployment. Vedi [Release e verifica](./releases.md) per il flusso di lavoro.

`OmnitronAudit` espone `available` e `list`, entrambi riservati agli amministratori.
Verifica la disponibilità prima di interpretare un risultato vuoto come prova che non sia stata
eseguita alcuna operazione. Il registro di audit traccia chi ha richiesto modifiche al control plane
e i relativi esiti.

## Amministrazione della Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Vedi [Accesso alla Console](./access.md) per transazioni, audit e revoca.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Vedi [Workspace SSH](./terminal.md) per ownership, verifica degli host e I/O binario limitato. Entrambi i servizi sono registrati su un master; non sono API di gestione degli utenti dell'applicazione.

## Metodi aggiuntivi dei servizi del daemon {#additional-daemon-service-methods}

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


## Servizi del workspace file {#file-workspace-services}

| File | ID servizio | Metodi | Controllo di ruolo |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessione umana attiva / CLI locale attendibile |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identità di servizio mesh autenticata |

`OmnitronFiles` è l'API amministrativa riservata al master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Ogni chiamata rivalida l'autorità umana; le mutazioni e le letture di contenuti richiedono un intento di audit.

`OmnitronFileNode.invoke` viene eseguito su ciascun nodo e accetta il protocollo file tipizzato v1 solo per i peer di servizio autenticati del control plane. Implementa l'accesso a livello di sistema operativo, lo staging privato e le ricevute di scrittura durevoli. Non è un proxy RPC per browser o applicazioni. Vedi [Workspace file](./files.md).


Le operazioni di arresto, ripresa, instradamento e handoff del destinatario in `OmnitronProject` accettano esclusivamente una credenziale macchina autenticata.
`stopStack` e `resumeInstalledStack` le coordinano per conto di un operatore.
I nodi verificano l'ownership e l'ammissione prima di applicare un effetto. Le loro ricevute
durevoli restano disponibili al controller anche dopo un'interruzione del trasporto.

`OmnitronProject` coordina inoltre le migrazioni PostgreSQL additive soggette a revisione
tramite sei metodi (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando il fencing
del writer e la persistenza durevole degli esiti al servizio locale indipendente su socket Unix
del destinatario `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
da `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` espone inoltre
`markNotificationsRead` (e `inboxFor` su `notifications`) insieme a
`OmnitronAlerts.markNotificationsRead` per sincronizzare le conferme di lettura della casella privata
tramite Netron (`daemon.inbox_changed`). Le mutazioni dei container su
`OmnitronInfra` accettano `ManagedContainerTarget` (`expectedContainerId`) in modo che
un'azione obsoleta non possa agire su un container ricreato. Vedi
[Migrazioni PostgreSQL additive revisionate](./migrations.md#reviewed-additive-postgres-migrations).

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — il servizio `OmnitronDaemon` e il modello di autenticazione
- [Architettura](./architecture.md) — dove risiedono questi servizi
- [CLI](./cli.md) — la maggior parte dei comandi corrisponde direttamente a un metodo descritto qui
- [Console](./console.md) — la web app utilizza gli stessi servizi
