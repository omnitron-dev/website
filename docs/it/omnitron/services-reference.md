---
sidebar_position: 6
id: "it/omnitron/services-reference"
slug: "/it/docs/omnitron/services-reference"
title: "Riferimento dei servizi"
description: "Tutti i servizi RPC esposti dal demone — nomi, metodi e ruoli."
locale: "it"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# Riferimento dei servizi {#services-reference}

Consulta l'ID del servizio e il conteggio dei metodi pubblici per il [sorgente indicizzato](../reference/api-index.mdx) qui sotto. Ruoli, restrizioni di trasporto e moduli abilitati determinano quali chiamate può effettuare un client. Un amministratore locale e un peer registrato utilizzano servizi diversi per esaminare un trasferimento di flusso. [Autenticazione del demone](./daemon.md#auth-flow)

Verifica nuovamente questa pagina dalla root del repository del sito web, sostituendo il percorso di esempio
con il tuo checkout dei sorgenti Omni ottenuto separatamente:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Il controllo legge ciascuna classe di servizio e i rispettivi metodi `@Public` dal demone e dal servizio di health importato di Titan, quindi li confronta con la tabella. Consulta le
[istruzioni per il checkout dei sorgenti](../community/contributing.md#work-on-the-documentation).

## Indice rapido {#quick-index}

| File | ID servizio (Netron) | Metodi | Controllo dei ruoli (tipico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lettura del control-plane (stato); amministratore Unix locale (indirizzo di controllo e pubblicazione di Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permessi effettivi) + admin (account) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessione umana attiva / CLI locale attendibile |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lettura + proprie conferme di lettura) + operator (modifica) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticati) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lettura) + admin (modifica) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (cronologia) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (sottoscrizione, annullamento sottoscrizione, statistiche) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Letture viewer, inventario operator e blocchi di posizionamento (`drainNode`/`resumeNode`), rilascio offline admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Gli operator visualizzano l'anteprima dei grafi e inviano proposte di room. Gli amministratori gestiscono attivazioni, consegne e conferme di lettura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L'amministratore prepara, invita, revoca, consegna e verifica la conferma di ricezione del controller destinatario. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identità del servizio registrata e ammissione del trasferimento per probe e conferma di ricezione del peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventario viewer e osservazioni dello storage, controllo container operator, ammissione storage del control-plane, azioni limitate su host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer per query sui log e statistiche, `service_role` per `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Inventario viewer, operazioni sui bundle operator, riparazione admin, esercitazioni, transizioni di sistema e aggiornamenti delle coppie user-manager Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Ogni operazione verifica la propria identità registrata, firma o prova specifica della cerimonia. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessione umana attiva / CLI locale attendibile |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Letture viewer e revisioni di arresto; ciclo di vita operator, revisioni di avvio e verifiche dei rilasci; l'amministratore gestisce registrazioni, revisioni di host/migrazione/posizionamento, ricaricamenti locali del gateway, migrazioni di rilascio preparate, migrazioni PostgreSQL additive revisionate e protocollo destinatario per credenziali macchina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario viewer, anteprima test operator, log, build e attestazione, pulizia e override admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Amministratore dell'istanza sul socket Unix locale privato. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Azioni di room operator, strumenti con ambito per turno e adattatori connessi localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Letture del control-plane, riparazione limitata e operazioni di esercitazione solo macchina |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lettura); operator/admin (acquisizione) |

La partecipazione al cluster è esposta su controller, worker e demoni standalone:

| File | ID servizio (Netron) | Metodi | Controllo dei ruoli |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | letture autenticate e step-down dell'amministratore |

Inoltre, il supervisore core:

| File | ID servizio | Metodi | Controllo dei ruoli |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — vedi [Demone](./daemon.md#rpc-surface--omnitrondaemon-service) |

Il demone espone la propria facade delle metriche protetta dai ruoli e importa il servizio di health di Titan:

| File | ID servizio | Metodi | Controllo dei ruoli |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Letture viewer/control-plane (incluso `getStorageStatus`); `flush` operator/control-plane; `cleanup` ed `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` pubblici, 5 metodi dettagliati richiedono accesso in lettura al control-plane |

`OmnitronMetrics` richiede l'autorizzazione per ogni metodo. Usa `omnitron doctor` per verificare quali metodi diagnostici espone un determinato demone a una connessione non autenticata. Segnala l'esposizione rilevata come `auth.anonymous-surface`.

## Convenzione di denominazione {#naming-convention}

La maggior parte degli ID di servizio utilizza la forma PascalCase `Omnitron<Subsystem>` senza
suffisso di versione. `Health@1.0.0` è l'eccezione e non verrà
rinominato: l'ID è la forma con versione propria di Netron, dichiarata da
`@omnitron-dev/titan-health` per ogni applicazione che importa il
modulo, quindi non spetta a omnitron modificarlo. Interrogalo includendo il
suffisso.

## Cosa elenca `availableServices` {#what-availableservices-lists}

Quando una `query_interface` fallisce, il demone registra nei log gli ID di cui dispone.
Tale elenco è un **sovrainsieme** di questa pagina: le applicazioni gestite registrano
i propri servizi nello stesso registro di Netron. Un'applicazione può
registrare `TransformWorker` accanto ai servizi propri del demone.
Un nome presente in tale elenco non dimostra che si tratti di un servizio del demone, e la sua assenza
da questa pagina non indica una lacuna.

Interroga i servizi tramite il meccanismo di interfaccia standard di Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI e la webapp fanno esattamente questo dietro le quinte. Le interfacce client
tipizzate per i servizi del demone sono pubblicate da
`@omnitron-dev/omnitron/dto/services` (incluse `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
e altre); i servizi IPC interni privati tra demone e guardian su socket Unix
locali dedicati (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) non sono esposti sul bus pubblico del demone.

## Riepilogo per servizio {#per-service-summary}

Ogni sottosezione elenca i metodi che puoi chiamare direttamente. Per i tipi completi di parametri e valori di ritorno, fai riferimento a `src/services/<name>.rpc-service.ts` e ai tipi `src/shared/dto/` che importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regole di avviso e recapito per soglie definite dall'operatore (metrica oltre la soglia, app andata in crash N volte, ecc.).

| Metodo | Effetto |
| ------ | ------ |
| `getRules()` | Tutte le regole di avviso |
| `createRule(...)` | Definisce una nuova regola |
| `updateRule({id, expectedRevision?, ...})` | Aggiorna parzialmente una regola (`expectedRevision` opzionale protegge da modifiche concorrenti) |
| `deleteRule({id, expectedRevision?})` | Rimuove una regola (`AlertRuleTarget` con `expectedRevision` opzionale) |
| `getEvents({ruleId?, status?, limit?})` | Eventi di avviso attivati |
| `acknowledgeAlert({alertId})` | Segna come confermato (chi effettua la conferma è derivato dalla sessione autenticata) |
| `getActiveAlerts({limit?, inboxFor?})` | Avvisi attualmente attivi e non risolti (passa `inboxFor` per proiettare lo stato di lettura per utente) |
| `markNotificationsRead({inboxFor, ids})` | Salva le ricevute di lettura della casella avvisi per utente (`viewer`+) |
| `getSummary()` | Conteggi aggregati (aperti / confermati / risolti) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticazione utente, gestione delle sessioni, emissione di JWT.

| Metodo | Effetto |
| ------ | ------ |
| `signIn(credentials)` | Avvia una sessione; restituisce JWT + ID sessione |
| `validateToken({token})` | Verifica un JWT; restituisce i claim |
| `validateSession({sessionId})` | Verifica un ID sessione |
| `refreshSession({sessionId})` | Rinnova la scadenza della sessione |
| `signOut({sessionId})` | Elimina la sessione |
| `getActiveSessions()` | Elenca le sessioni attive del chiamante |
| `changePassword({oldPassword, newPassword})` | Cambio password self-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` sono tutti `allowAnonymous` (l'ID sessione o il token costituisce
la credenziale). `getActiveSessions` e `changePassword` sono
`@Public({ auth: true })` — qualsiasi chiamante autenticato, operando sulla
propria identità (non riservato agli amministratori).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, ripristino e pianificazione dei database.

| Metodo | Effetto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup singolo di un database |
| `createArtifactBackup({project, stack, kind, bucket?})` | Acquisisce `storage-objects` (bucket esplicito) o `tor-keys` di uno stack |
| `createAllBackups(...)` | Esegue il backup di ogni database registrato |
| `createFullBackup(...)` | Backup completo incluso lo stato non su database |
| `listBackups({database?})` | Elenca i backup disponibili |
| `restoreBackup({backupId, operationId?})` | Ripristina da un backup |
| `deleteBackup({backupId})` | Elimina un file di backup |
| `setSchedule({database, cron})` | Configura backup ricorrenti |
| `getSchedule({database})` | Legge la pianificazione corrente |
| `listSchedules()` | Tutte le pianificazioni configurate |
| `getBackupStatus()` | Budget effettivo di trasferimento database, esiti delle pianificazioni, prossime esecuzioni e copertura degli stack |
| `removeSchedule({database})` | Elimina una pianificazione |
| `listOperations()` | Ricevute di backup e ripristino in sospeso, inclusi i backup sconosciuti riesaminati |
| `getOperation({id})` | Legge una ricevuta di operazione conservata, oppure `null` se assente |
| `cancelOperation({id, revision})` | Richiede l'annullamento della revisione esatta dell'operazione riesaminata |
| `reconcileOperation({id, revision})` | Ispeziona le evidenze di esecuzione conservate dopo la perdita della titolarità da parte del backend; non riesegue mai l'effetto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisione di un amministratore di consentire un nuovo backup preservando l'esito sconosciuto e la restrizione di ripristino; disponibile dalla 0.4.13 |

Pilotato dai comandi `omnitron backup`. Le letture (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) richiedono
`viewer`; ogni mutazione richiede `admin`.

Un ID operazione identifica un singolo tentativo;
riutilizzarlo non esegue nuovamente il backup o il ripristino. Leggi l'ultima ricevuta
prima dell'annullamento o della riconciliazione: una revisione modificata viene rifiutata. L'annullamento
può restituire `cancelling` o `unknown` finché il completamento non è confermato e non
annulla le scritture sul database già applicate da un ripristino. La riconciliazione osserva la
risorsa di esecuzione registrata; non può dedurre il successo da un processo mancante né
rieseguire un'operazione non confermata. La revisione amministrativa registra l'attore autenticato
e la revisione esatta; non certifica un archivio né arresta un executor. Consulta
[revisione dei backup sconosciuti](./cli.md#backup-unknown-review) per l'ammissione online/offline
e il requisito di runtime compatibile.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accesso di compatibilità ai record storici delle operazioni per singola app.

| Metodo | Effetto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rifiuta: usa il flusso di lavoro di deployment di release/stack |
| `rollback({app, deployedBy?})` | Rifiuta prima di qualsiasi mutazione; seleziona la release precedente tramite il flusso di lavoro dello stack |
| `getHistory({app?, limit?})` | Record storici delle operazioni conservati; le etichette non costituiscono evidenza di artefatti |
| `listDeployableApps()` | Elenco vuoto: non è installato alcun executor di artefatti per singola app |

Le etichette storiche delle strategie sono conservate come richieste registrate, non come evidenza di un rollout implementato.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Rilevamento dei target gestiti da Omnitron su Docker e SSH.

| Metodo | Effetto |
| ------ | ------ |
| `discoverContainers()` | Scansiona il Docker locale |
| `discoverNodes({hosts})` | Scansiona tramite SSH gli host specificati |
| `scanAll()` | Scansione combinata |

Usato da `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus eventi inter-processo su Netron. La webapp si sottoscrive qui per
gli aggiornamenti live della UI.

| Metodo | Effetto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un sottoscrittore; restituisce `subscriberId` |
| `unsubscribe()` | Rimuove la sottoscrizione di proprietà della connessione chiamante |
| `getStats()` | Conteggio dei sottoscrittori |

Tutti e tre i metodi ammettono i viewer. La pubblicazione è interna al daemon.

Le costanti tipizzate dei canali e i payload degli eventi sono esportati da
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — incluso `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, oltre ai tipi `DaemonEvent<T>` e `EventChannel`):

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

Operazioni di flotta multi-nodo: registrazione dei nodi, drenaggio, impostazione dei ruoli.

| Metodo | Effetto |
| ------ | ------ |
| `listNodes()` | Tutti i nodi registrati |
| `getNode({nodeId})` | Ispeziona un singolo nodo |
| `getSummary()` | Stato aggregato / conteggi |
| `registerNode(registration)` | Aggiunge un nodo alla flotta |
| `removeNode({nodeId})` | Rimuove |
| `setRole({nodeId, role})` | Promuove / declassa un nodo |
| `drainNode({nodeId})` | Imposta un blocco di posizionamento dell'endpoint (`{ success, drainRevision }`); i processi in esecuzione restano attivi |
| `resumeNode({nodeId, drainRevision})` | Rimuove un blocco di posizionamento quando il nodo ha un heartbeat recente (`<= 30s`) e `drainRevision` corrispondente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Rimuove un blocco di posizionamento su un nodo offline e lo contrassegna come offline (`admin`) |

Le letture (`listNodes`, `getNode`, `getSummary`) richiedono `viewer`;
gli aggiornamenti dell'inventario e i blocchi di posizionamento (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
richiedono `operator`; `releaseOfflineNode` richiede `admin`. Lo scheduler registra la liveness locale rispetto alla propria registrazione.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Probe di integrità attivi — esegue verifiche HTTP / TCP / DB su richiesta.

| Metodo | Effetto |
| ------ | ------ |
| `checkApp({appName, port?})` | Verifica una singola app |
| `checkApps()` | Verifica tutte le app |
| `checkInfrastructure()` | Verifica Postgres / Redis / ecc. |
| `checkAll()` | Report completo sullo stato della piattaforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario dell'infrastruttura sottoposta a provisioning, controllo dei container e ingress di proprietà dell'host.

| Metodo | Effetto |
| ------ | ------ |
| `getState()` | Stato completo dell'infrastruttura (container, env, reti) |
| `listContainers({owner?}?)` | Tutti i container gestiti (filtro `owner` opzionale) |
| `getConnectionInfo({service, project?, stack?})` | Host / porta / credenziali risolti per un servizio logico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Legge le ultime righe dei log di un container |
| `startContainer({container, expectedContainerId?})` | Avvia un container gestito (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Arresta un container gestito (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Rimuove un container gestito (`ManagedContainerTarget`) |
| `reviewStack` | Ispeziona l'infrastruttura di uno stack esistente ai fini della preservazione senza riconciliarla |
| `provisionStack` / `inspectHostServices` | Riconcilia o ispeziona l'infrastruttura sull'host di esecuzione |
| `observeHostStartup` | Esegue il polling delle unità host selezionate senza leggere righe di comando, log o credenziali |
| `selectGatewayModule` | Verifica e seleziona il modulo Lua riesaminato su un gateway mantenuto sotto lo stop del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la titolarità dell'ingress o legge lo stato configurato/osservato |
| `checkHostIngress` / `validateHostIngress` | Ispeziona la modifica proposta e valida gli input di pubblicazione |
| `applyHostIngress` / `removeHostIngress` | Pubblica o rimuove l'ingress di un proprietario con controlli sulla generazione |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Ripristina un proprietario o annulla un subentro usando la generazione attesa |
| `recoverHostIngress` | Ripristina una pubblicazione dell'ingress interrotta |
| `observeStorage` / `storageActivity` | Legge i margini dello storage locale, i limiti di mount (`readyDecline?`) e le prenotazioni di batch di storage attive/in pausa (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Ispeziona, prenota, invia e regola i ticket batch di storage delimitati del controller (`CONTROL_PLANE_ROLES`); supporta `observedSettlement: true`, il binding `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` fresco dopo la scrittura e il ritiro non reclamato tramite `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

I viewer possono leggere inventario e log. L'avvio, l'arresto e la rimozione dei container
richiedono un operatore o un amministratore. I dettagli di connessione, il provisioning, l'ispezione
dell'host e la selezione del gateway ammettono operatori, amministratori e macchine
autenticate. La configurazione dell'ingress, il rollback di un subentro e il ripristino richiedono `admin`
o `service_role`. Una credenziale di servizio concede esclusivamente i metodi che la ammettono.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrazione con Kubernetes.

| Metodo | Effetto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Elenca i pod |
| `getPod({name, namespace?})` | Un singolo pod |
| `deletePod({name, namespace?})` | Elimina il pod |
| `getPodLogs({name, namespace?, tail?})` | Ultime righe dei log |
| `listDeployments({namespace?})` | Elenca i deployment |
| `scaleDeployment({name, replicas, namespace?})` | Ridimensiona |
| `restartDeployment({name, namespace?})` | Riavvio graduale (rolling restart) |
| `listServices({namespace?})` | Elenca i servizi |
| `execInPod({pod, command, namespace?})` | Esegui un comando nel pod |

Gestito tramite `omnitron k8s ...`. Ogni metodo richiede il ruolo `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Interrogazione e streaming dei log.

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra i log |
| `getLogStats()` | Dimensione dei log per app e statistiche di rotazione |
| `getIngestionStats()` | Totali acquisiti / scartati e profondità del buffer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Ultime `tail` voci, dalla più vecchia alla più recente (predefinito 100) |
| `readLocalLaunchLogs({handles, ...})` | Impagina le righe locali del database `logs` del destinatario (`nodeId IS NULL`) per gli handle confermati e la finestra di avvio (`service_role`) |

`omnitron logs` invoca `queryLogs` o `streamLogs`. Nota che il
filtro full-text è `search`, non `grep`, e `streamLogs` funziona tramite
polling — restituisce una pagina che termina al momento attuale e non mantiene
una sottoscrizione aperta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` per verificare una macchina registrata, ispezionarne la cronologia di stato o gestirne il software. Vedi [Distribuzione e ripristino su Linux](./cluster.md#linux-system-delivery) per l'ordine delle operazioni.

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
| [Esercitazione sulla consegna degli avvisi](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Ripristino dello stage passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Distribuzione e attivazione del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Aggiornamenti della coppia user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Aggiornamenti | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout del backend gestito | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (che espone `preflightSelectionRevision` su `KernelRolloutTarget`) |

Include il meccanismo per la barra di disponibilità usato dall'app web per
disegnare le barre verdi/gialle/rosse.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automazione Xec e shell, condivisa da Console, CLI e MCP locale. A partire da Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e gli ID di esecuzione stabili generati dal chiamante condividono un unico contratto di esecuzione durevole. Tutti i metodi richiedono il ruolo `admin`; una sessione umana viene rivalidata al confine del servizio. Le mutazioni devono registrare un intento di audit prima di avere effetto.

| Metodo | Effetto |
| ------ | ------ |
| `createPipeline(definition)` | Definisci una pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Sostituisci condizionalmente la definizione revisionata, preservandone l'ID e la cronologia delle esecuzioni |
| `getPipeline({id, workspace?})` | Leggi una pipeline, la sua revisione e la capacità di aggiornamento condizionale |
| `listPipelines(query?)` | Elenca le definizioni registrate (query facoltativa di paginazione/filtro) |
| `listWorkspace({project, stack?, limit?})` | Restituisci le definizioni e i riepiloghi storici delle esecuzioni per il workspace selezionato. Le definizioni usano i loro target correnti e le esecuzioni usano i target registrati al momento dell'ammissione. |
| `deletePipeline({id})` | Elimina una pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Rendi persistente una richiesta stabile senza eseguirla |
| `startRun({runId, expectedDigest, params?})` | Prendi in carico una sola volta la richiesta revisionata oppure recupera la ricevuta esistente |
| `resumeRun({runId, expectedDigest, params?})` | Continua dal checkpoint revisionato, preservando il lavoro completato e bloccando gli effetti incerti |
| `reconcileRun({runId})` | Ispeziona le ricevute di avvio remoto senza dispatch, mantenendo la convergenza del target o l'esito sconosciuto |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e avvia tramite lo stesso contratto con ID di esecuzione stabile |
| `cancelRun({runId})` | Richiedi l'annullamento e attendi l'esecuzione presa in carico |
| `getRunStatus({runId})` | Una singola esecuzione con output delimitato per passaggio e diagnostica |
| `listRuns({pipelineId?, limit?})` | Riepiloghi storici delimitati; esclude l'output dei passaggi e i parametri |
| `inspectPhysicalRestore({project, stack, ...})` | Ispeziona una prova di ripristino fisico di PostgreSQL e le relative evidenze registrate |

Vedi [Automazione Xec](./automation.md) per i limiti di esecuzione, la revisione delle modifiche, l'annullamento e il ripristino dai guasti. Un passaggio `kind: "release"` trasporta un `PipelineReleaseTarget`: progetto registrato, stack, app, identità dell'artefatto produttore ed entry compilata relativa al pacchetto. Il proprietario residente verificato fornisce l'eseguibile. I record `PipelineReleaseExecution` per ogni tentativo mantengono le evidenze osservate dell'installazione e del proprietario separate dalla definizione salvata. Vedi [passaggi di release fissati](./automation.md#execute-a-pinned-release). Un processo figlio non costituisce una sandbox per codice non attendibile di agenti.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` è riservato agli amministratori (`admin`):
acquisisce le dichiarazioni di bootstrap in processi figlio delimitati e rende persistente
l'ultimo snapshot riuscito. Restituisce `refreshed` e i `failures` per singola applicazione,
conservando i metadati precedenti in caso di errore. Le operazioni di lettura (`viewer`)
`getTopology` e `getTopologyWorkspace` riportano l'origine della dichiarazione, l'orario
di acquisizione e gli avvisi di copertura senza importare il codice di bootstrap. Vedere
[copertura delle dichiarazioni](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` è un'operazione esplicita di tipo `viewer`. Confronta gli hash degli archivi conservati e i conteggi dei byte con il catalogo delle release, segnala gli entry point installati modificati e i metadati di build del framework, e non crea mai ricevute di avvio. La controparte sul nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accetta chiavi di inventario canoniche del proprietario e ammette lettori umani oltre alle identità di servizio del cluster autenticate. Entrambe sono operazioni di sola lettura, delimitate e assenti dal polling di stato. Vedere [evidenze della release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` è un'operazione di tipo `viewer`. Restituisce verifiche
dei prerequisiti con timestamp, modifiche pianificate e copertura esplicita non verificata
senza eseguire il provisioning né importare i bootstrap delle applicazioni. I nomi di
configurazione importati risolvono allo stesso ambito runtime dell'avvio (Start); il report
mantiene i nomi pubblici del progetto e dello stack. I lettori concorrenti condividono
un'ispezione già in corso. Vedere [idoneità prima dell'avvio](./console.md#stacks).

Il registro dei progetti e degli stack espone verifiche delle release, operazioni sugli account, proprietà dell'infrastruttura e ricevute del ciclo di vita per singolo nodo.

| Categoria di metodi | Metodi |
| ------------------- | ------ |
| Progetti | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| App del progetto e topologia | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace di destinazione | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario degli stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo di vita | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Proprietà dell'infrastruttura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configurazione dell'host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Account dello stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arresto e ripresa sul destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing e handoff sul destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posizionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparazione della release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrazione e ripristino | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Distribuzione | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` e `migrateRelease` (solo `admin`) esaminano ed eseguono le migrazioni di release locali preparate rispetto ai binding PostgreSQL conservati con registri per singolo programma (rifiutate da `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (solo `admin`) associa contatori monouso dei tentativi del controller per l'invio riprendibile delle release, `checkRelease`/`deployReviewedRelease` accettano `applicationChange` (`{ add }` o `{ returnOf }`) con `infrastructure: 'preserve'`, e `stackMaintenance` supporta inoltre le azioni di manutenzione esaminate su coppie di utenti `'review' | 'hold' | 'verify' | 'release'` con `userHold` (restituendo `UserMaintenanceReceipt` e `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
è riservato agli amministratori (`admin`). Senza `review`, mostra un'anteprima del ricaricamento
locale del gateway dal working tree per una singola modifica a `lua/*.lua` tra due distinti
commit Git a 40 caratteri rispetto al checkout montato e al container preservato
(`operation: 'reload'` o `'adopt'`). Passando `retainedStop` (l'UUID v4 in minuscolo
dell'arresto `--keep-infrastructure` attualmente completato su uno stack locale
disabilitato), esamina un gateway di checkout a freddo senza avviare le applicazioni
(`savedStart: null`, `launch: 'separate-review-required'`). Passando il digest SHA-256
a 64 caratteri `review` restituito, applica esattamente quella transizione e registra in
audit `project.infrastructure.reload-gateway` (includendo `retainedStop` quando presente)
senza memorizzare percorsi locali, contenuti di file o osservazioni dei worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (entrambi riservati agli amministratori)
coordinano il ripristino esaminato dopo il rifiuto di un caricamento diretto sul gateway.
`reviewGatewayPreparation` verifica entrambi gli alberi delle applicazioni installate, il
selettore diretto, la generazione attiva e l'evidenza del rifiuto sotto un lease dell'host,
restituendo `{ gatewayReview }`. Passando `gatewayReview` a `retryPublishedApplications` si
esegue un singolo nuovo tentativo esclusivamente statico senza reinstallare le applicazioni,
modificare il selettore o ricaricare il gateway.

`updateProject({ name, path })` modifica il percorso registrato preservando il nome del
progetto, la cronologia di registrazione, le impostazioni degli stack abilitati e il
namespace del workspace. Il nome base della directory non costituisce una richiesta di
rinomina. Arresta gli stack in esecuzione o in fase di avvio prima di spostare un progetto
in un'altra directory di release. La configurazione viene ricaricata dal nuovo percorso
all'avvio successivo. Un percorso rifiutato lascia invariata la registrazione. Usa una
directory di release immutabile per gli aggiornamenti; in caso contrario, un collegamento
simbolico `current` mutabile può creare discrepanze tra le definizioni dei processi e le
identità dei pacchetti installati.

Ruoli: tutte le operazioni di lettura (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) richiedono
`viewer`; `startStack`, `stopStack` e `resumeInstalledStack` richiedono `operator`; le operazioni CRUD sui progetti
(`addProject`, `updateProject`, `removeProject`) e sugli stack
(`createStack`, `deleteStack`) richiedono `admin`. Anche le mutazioni di destinazione (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) richiedono `admin`. Esse salvano l'intento di destinazione,
non una configurazione di distribuzione eseguibile. Vedere il [contratto del workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e
`stopStack({ project, stack, review?, keepInfrastructure? })` condividono la stessa modalità
booleana rigorosa. Se omessa o `false`, rimuove i container dello stack dopo l'arresto delle
applicazioni; `true` li conserva insieme alla relativa proprietà. Stringhe, numeri e `null`
non sono validi. La modalità fa parte del digest di revisione, del piano del nodo e del
permesso firmato del cluster; cambiarla invalida la revisione. Una ricevuta di conservazione
confermata registra `keepInfrastructure: true`, `keptContainers` e un elenco `removedContainers`
vuoto. Il campo pubblico `stopOperation.keepInfrastructure` mantiene la modalità selezionata
attraverso i ricaricamenti della pagina e del backend. La conservazione preserva la selezione
della release ma disabilita l'avvio automatico delle applicazioni, esattamente come un arresto
completo. Non aggiunge un percorso di esecuzione riservato agli amministratori né concede a un
`viewer` il permesso di effettuare mutazioni.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operazioni CRUD per segreti crittografati.

| Metodo | Effetto |
| ------ | ------- |
| `get({key})` | Decifra e legge un segreto |
| `set({key, value})` | Cifra e archivia |
| `delete({key})` | Rimuove |
| `list()` | Elenca le chiavi (valori nascosti) |
| `generate({key, bytes?, encoding?})` | Genera e archivia un segreto casuale senza restituirne il testo in chiaro |
| `copy({from, to})` | Copia un segreto tra chiavi del vault senza esporne il testo in chiaro |

Sempre protetto dal ruolo `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronizzazione dello stato tra demoni (da servizio a servizio, utilizzata in
modalità cluster).

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Recupera i dati di sincronizzazione in sospeso |
| `issueAlertDrill()` | Accoda un incidente di test contrassegnato sul worker per il controller autenticato |
| `inspectAlertDrill(ticket)` | Legge le evidenze del worker per il ticket originale. Entrambi i metodi di esercitazione richiedono `service_role`. |
| `ackDrained({ids, receipt?})` | Conferma ciò che il chiamante ha acquisito in modo durevole |
| `getSyncStatus()` | Stato corrente della sincronizzazione |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Legge una pagina delimitata di metriche storiche conservate; identità `admin` o di servizio |
| `acknowledgeReconciliation({proofs})` | Regolarizza le evidenze conservate rispetto alle prove di database vincolate al payload (solo identità di servizio) |

`drainBuffer` e `readUnverifiedMetrics` accettano amministratori e macchine autenticate. Solo `service_role` può confermare un batch svuotato o regolarizzare le evidenze storiche. Gli amministratori ispezionano e riparano i record tramite `OmnitronNodes.reconcileNodeMetrics` sul controller. L'ispezione è il comportamento predefinito. Passare `restore: true` per la riparazione. Il controller associa ogni batch alla propria connessione autenticata del nodo. Tutti i ruoli di lettura della Console e la macchina autenticata possono chiamare `getSyncStatus`.

La replica in produzione utilizza la connessione mesh autenticata del master per prelevare
batch `drainBuffer` da ciascuno slave. Il master acquisisce un batch prima di chiamare
`ackDrained`; le voci in sospeso restano disponibili per nuovi tentativi fino alla conferma.
Le voci rifiutate restano in sospeso. Le voci scartate definitivamente vengono registrate nei
log come errori e confermate esplicitamente.

Ispeziona le voci in sospeso, l'ultima
conferma, la raggiungibilità dei nodi e i log della mesh durante la diagnosi della replica.
Una lettura non disponibile indica uno stato sconosciuto, non un backlog vuoto.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getSnapshot({ fresh?, section? }?)` | CPU dell'host, memoria, mount, interfacce esterne, container e demone in esecuzione. Una lettura aggiornata attende una raccolta condivisa quando lo snapshot in cache è scaduto; passare `{ fresh: true, section: 'disks' }` per un `DiskSnapshot` leggero. |

La webapp utilizza questo metodo per la scheda delle informazioni sull'host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metodo | Ruolo | Effetto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistiche di relay per lettori autorizzati e peer macchina sul master |
| `previewReset({ scope })` | `admin` | Anteprima delle dimensioni delle tabelle interessate (`TelemetryResetPreview`) ed emissione di un UUID di revisione monouso valido per 2 minuti |
| `resetHistory({ scope, review })` | `admin` | Verifica la revisione associata, tronca le tabelle selezionate ed esegue il commit della ricevuta di audit `telemetry.reset` in un'unica transazione (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Recupera il risultato `TelemetryResetResult` confermato (o `null`) dopo la perdita di una risposta di conferma |

I worker utilizzano il protocollo autenticato `OmnitronSync` per la replica di log e metriche; un controller conferma i dati sottoposti a commit (vedi [evidenze di replica](./cluster.md)).

Le operazioni di reset richiedono un controller PostgreSQL con lo storage di audit abilitato (i worker/slave e i daemon solo SQLite le rifiutano). Ogni revisione è vincolata a `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) del chiamante e all'identità del database/tabella (`oid` e `pg_relation_filenode`), scade dopo 120 secondi e viene consumata prima che inizi l'esecuzione sul database.

I DTO condivisi e i type guard a runtime sono esportati da `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`. Vedi [`omnitron telemetry reset`](./cli.md#telemetry-reset) e [Azzeramento della cronologia di telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker e daemon standalone segnalano la propria partecipazione. Un controller registrato segnala inoltre il proprio lease PostgreSQL.

| Metodo | Effetto |
| --- | --- |
| `getClusterState()` | Autorità, motivo, epoca durevole, freschezza del lease, leader osservato e numero di peer |
| `stepDown()` | Declassa localmente e rilascia l'epoca di questo controller |
| `isLeader()` | Indica se questo nodo detiene un lease fresco confermato |

Tutte le letture richiedono il ruolo viewer/operator/admin oppure un'identità di servizio del control plane. Lo step-down richiede un amministratore. I precedenti metodi anonimi di voto e heartbeat sono stati rimossi. L'osservazione di un lease non costituisce un fence per gli effetti remoti; vedi [coordinamento del cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Acquisizione e interrogazione delle tracce distribuite.

| Metodo | Effetto |
| ------ | ------- |
| `ingestSpan(span)` | Invia un singolo span |
| `ingestBatch({spans})` | Invia più span in batch |
| `getTrace({traceId})` | Recupera una singola traccia |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / intervallo temporale |
| `getServiceMap()` | Topologia derivata delle chiamate tra servizi |

## Riepilogo dei ruoli di autenticazione {#auth-role-recap}

| Ruolo | Membri | Capacità tipica |
| ----- | ------ | --------------- |
| `viewer` | `viewer`, `operator`, `admin` | Ispezione in sola lettura |
| `operator` | `operator`, `admin` | Ciclo di vita e scaling |
| `admin` | Solo `admin` | Esecuzione arbitraria, automazione, SSH, arresto, segreti, modifica dei ruoli |
| anonimo | chiunque abbia accesso al socket | `ping` ed endpoint pubblici di accesso/sessione |

I metodi dello stesso servizio possono avere requisiti di ruolo diversi:
- `OmnitronAuth.signIn` è anonimo; `OmnitronAuth.getActiveSessions` richiede qualsiasi chiamante autenticato (`@Public({ auth: true })`) e opera sull'identità del chiamante stesso — non è riservato agli admin.
- `OmnitronProject.listProjects` richiede `viewer`; `OmnitronProject.startStack` richiede `operator`; `OmnitronProject.deleteStack` richiede `admin`.

## Interrogare un servizio dal proprio codice {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Lo stesso codice funziona con un daemon remoto sostituendo l'URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` esporta inoltre helper condivisi del control plane, tra cui `isLostRpcAcknowledgement` (che distingue la perdita ambigua del trasporto dal rifiuto RPC confermato), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` e `projectStarterOptions`.

### Dichiarazioni di bootstrap solo-richiesta — `defineRequestOnly` {#define-request-only}

Quando un artefatto di bootstrap sigillato deve accettare richieste su un offset di porta traslato rimandando al contempo i task in background con effetti collaterali fino a una verifica esplicita, esporta la sua definizione con `defineRequestOnly(input, spec)` da `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Esso esclude i moduli solo-background privi di porte in ascolto o topologia esposta, applica `spec.portOffset` e sigilla gli hook del ciclo di vita in modo che i lettori di metadati e i normali proprietari di processo non possano avviare accidentalmente i worker differiti.

## Anti-pattern {#anti-patterns}

- **Chiamare metodi mutanti sul piano TCP pubblico senza RBAC.** I metodi di livello operatore modificano lo stato dell'applicazione — esponili solo dietro un'autenticazione adeguata.
- **Chiamate di lunga durata su RPC.** Alcuni metodi (deploy, ripristino di backup) possono richiedere minuti — preferisci pattern fire-and-forget (avvia l'esecuzione; effettua il polling dello stato) rispetto a una chiamata RPC mantenuta aperta a lungo.
- **Inviare telemetria non autenticata al daemon.** I worker gestiti trattengono le voci di replica nella propria outbox. Monitora la consegna tramite il nodo registrato e le relative ricevute di persistenza.
- **Trattare `OmnitronSync` come un'API pubblica.** È un meccanismo interno daemon-to-daemon. La sua struttura può cambiare tra una release e l'altra senza preavviso.

## Servizi di release e audit {#release-and-audit-services}

`OmnitronRelease` fornisce `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e `deployments`. Gli operatori possono usare `previewTests` per ispezionare una selezione di test alla revisione del progetto richiesta prima di avviare una build. `prune` (solo admin) accetta un ambito `project` opzionale, protegge le selezioni di stack attive (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` e le evidenze di worker o consumer) insieme alla cronologia di audit, rifiuta il parametro legacy `apply: true` e richiede il digest esadecimale a 64 caratteri `review` restituito dalla sua anteprima prima di eliminare gli artefatti. Nell'archivio release privato predefinito del controller (quando `OMNITRON_RELEASES_DIR` non è impostato e nessuna build è attiva o in coda), i deployment applicativi confermati ritirano inoltre automaticamente gli archivi applicativi obsoleti non referenziati, preservando i target di rollback, i percorsi gateway `statics/`, l'identità del manifest e i log di preparazione (registrando le voci di audit `release.retention.archived` o `release.retention.deferred`). L'esecuzione della build e lo stato degli artefatti sono separati dalla cronologia dei deployment. Vedi [Release e verifica](./releases.md) per il flusso di lavoro.

`OmnitronAudit` espone `available` e `list`, entrambi riservati agli amministratori. Verifica la disponibilità prima di interpretare un risultato vuoto come prova che non sia avvenuta alcuna operazione. Il registro di audit registra chi ha richiesto modifiche al control plane e i relativi esiti.

## Amministrazione della Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Vedi [Accesso alla Console](./access.md) per transazioni, audit e revoca.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Vedi [Workspace SSH](./terminal.md) per proprietà, verifica dell'host e I/O binario limitato. Entrambi i servizi sono registrati su un master; non sono API di gestione degli utenti dell'applicazione.

## Metodi aggiuntivi dei servizi del daemon {#additional-daemon-service-methods}

| Servizio | Metodi pubblici |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Servizi del workspace dei file {#file-workspace-services}

| File | ID servizio | Metodi | Controllo ruolo |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessione umana attiva / CLI locale attendibile |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identità di servizio mesh autenticata |

`OmnitronFiles` è l'API di amministrazione esclusiva del master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Ogni chiamata rivalida l'autorità umana; le mutazioni e le letture di contenuto richiedono un intento di audit.

`OmnitronFileNode.invoke` viene eseguito su ciascun nodo e accetta il protocollo file tipizzato v1 solo per peer di servizio del control plane autenticati. Implementa l'accesso al sistema operativo, lo staging privato e le ricevute di scrittura durevoli. Non è un proxy RPC per browser o applicazioni. Vedi [Workspace dei file](./files.md).


Le operazioni di arresto, ripresa, instradamento e passaggio di consegne del destinatario in `OmnitronProject` accettano solo una credenziale macchina autenticata. `stopStack` e `resumeInstalledStack` le coordinano per conto di un operatore. I nodi verificano proprietà e ammissione prima di applicare un effetto. Le loro ricevute durevoli sono disponibili al controller dopo un'interruzione del trasporto.

`OmnitronProject` coordina inoltre le migrazioni PostgreSQL additive soggette a revisione tramite sei metodi (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), delegando il fencing degli scrittori e la persistenza durevole degli esiti al servizio locale indipendente su Unix socket `OmnitronPreservedDataOwner` del destinatario (`serveMigrationDataOwner` da `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` espone inoltre `markNotificationsRead` (e `inboxFor` su `notifications`) insieme a `OmnitronAlerts.markNotificationsRead` per sincronizzare le ricevute di lettura della casella privata su Netron (`daemon.inbox_changed`). Le mutazioni dei container su `OmnitronInfra` accettano `ManagedContainerTarget` (`expectedContainerId`) affinché un'azione obsoleta non possa agire su un container ricreato. Vedi [Migrazioni PostgreSQL additive soggette a revisione](./migrations.md#reviewed-additive-postgres-migrations).

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — il servizio `OmnitronDaemon` e il modello di autenticazione
- [Architettura](./architecture.md) — dove risiedono questi servizi
- [CLI](./cli.md) — la maggior parte dei comandi corrisponde direttamente a un metodo qui elencato
- [Console](./console.md) — la webapp utilizza gli stessi servizi
