---
sidebar_position: 6
id: "it/omnitron/services-reference"
slug: "/it/docs/omnitron/services-reference"
title: "Riferimento dei servizi"
description: "Tutti i servizi RPC esposti dal daemon: nomi, metodi, ruoli."
locale: "it"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# Riferimento dei servizi {#services-reference}

Consulta di seguito l'ID del servizio e il conteggio dei metodi pubblici per il [codice sorgente indicizzato](../reference/api-index.mdx). I ruoli, le restrizioni di trasporto e i moduli abilitati determinano quali chiamate può effettuare un client. Un amministratore locale e un peer registrato utilizzano servizi diversi per esaminare un trasferimento di flusso. [Autenticazione del daemon](./daemon.md#auth-flow)

Verifica nuovamente questa pagina dalla root del repository del sito web, sostituendo il percorso di esempio
con il tuo checkout separato del sorgente di Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Il controllo legge ciascuna classe di servizio e i rispettivi metodi `@Public` dal daemon e dal servizio di health importato da Titan, quindi li confronta con la tabella. Consulta le
[istruzioni per il checkout del sorgente](../community/contributing.md#work-on-the-documentation).

## Indice rapido {#quick-index}

| File | ID servizio (Netron) | Metodi | Controllo ruoli (tipico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lettura control-plane (stato); admin Unix locale (indirizzo di controllo e pubblicazione della Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permessi effettivi) + admin (account) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessione umana attiva / CLI locale attendibile |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lettura + proprie conferme di lettura) + operator (modifica) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticati) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lettura) + admin (modifica) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (cronologia) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (sottoscrizione, annullamento sottoscrizione, statistiche) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Letture viewer, inventario operator e sospensioni di posizionamento (`drainNode`/`resumeNode`), rilascio offline admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Gli operator visualizzano in anteprima i grafi e inviano proposte di room. Gli amministratori gestiscono attivazioni, consegne e conferme di lettura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L'amministratore prepara, invita, revoca, consegna e verifica la ricevuta del controller ricevente. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identità di servizio registrata e ammissione del trasferimento per probe e ricevuta del peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventario e osservazioni di storage viewer, controllo container operator, ammissione storage control-plane, azioni ristrette su host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer per query sui log e statistiche, `service_role` per `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventario viewer, operazioni sui bundle operator, riparazione admin, esercitazioni e transizioni di sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Ogni operazione verifica la propria identità registrata, firma o prova specifica della cerimonia. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessione umana attiva / CLI locale attendibile |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Letture viewer e revisioni di arresto; ciclo di vita operator, revisioni di avvio e verifiche di rilascio; l'amministratore gestisce registrazioni, revisioni di host/migrazione/posizionamento, ricaricamenti del gateway locale, migrazioni di rilascio preparate, migrazioni PostgreSQL additive revisionate e protocollo di ricezione delle credenziali macchina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario viewer, anteprima test operator, log, build e attestazione, pruning e override admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Amministratore dell'istanza sul socket Unix locale privato. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Azioni di room operator, strumenti con ambito di turno e adattatori connessi localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Letture control-plane, riparazioni ristrette e operazioni di esercitazione solo per macchine |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lettura); operator/admin (ingestione) |

La partecipazione al cluster è esposta su controller, worker e daemon standalone:

| File | ID servizio (Netron) | Metodi | Controllo ruoli |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | letture autenticate e step-down dell'amministratore |

Inoltre il supervisore core:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — vedi [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Il daemon espone la propria facade delle metriche protetta da ruoli e importa il servizio di health di Titan:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Letture viewer/control-plane (incluso `getStorageStatus`); `flush` operator/control-plane; `cleanup` ed `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` pubblici, 5 metodi dettagliati richiedono accesso in lettura al control-plane |

`OmnitronMetrics` richiede l'autorizzazione per ogni metodo. Usa `omnitron doctor` per verificare quali metodi diagnostici espone un determinato daemon a una connessione non autenticata. Segnala l'esposizione osservata come `auth.anonymous-surface`.

## Convenzione di denominazione {#naming-convention}

La maggior parte degli ID di servizio utilizza la forma PascalCase `Omnitron<Subsystem>` senza
suffisso di versione. `Health@1.0.0` è l'eccezione e non verrà
rinominato: l'ID segue la forma versionata propria di Netron, dichiarata da
`@omnitron-dev/titan-health` per ogni applicazione che importa il
modulo, quindi non spetta a omnitron modificarlo. Interrogalo includendo
il suffisso.

## Cosa elenca `availableServices` {#what-availableservices-lists}

Quando una `query_interface` fallisce, il daemon registra nei log gli ID di cui dispone.
Tale elenco è un **sovrainsieme** di questa pagina: le applicazioni gestite registrano
i propri servizi nello stesso registro Netron. Un'applicazione può
registrare `TransformWorker` insieme ai servizi propri del daemon.
Un nome in quell'elenco non dimostra che si tratti di un servizio del daemon, e la sua assenza
da questa pagina non indica una lacuna.

Interroga i servizi tramite il meccanismo di interfaccia standard di Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI e la webapp fanno esattamente questo sotto il cofano. Le interfacce client
tipizzate per i servizi del daemon sono pubblicate da
`@omnitron-dev/omnitron/dto/services` (incluse `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
e altre); i servizi IPC interni privati del daemon/guardian su socket Unix
locali dedicati (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) non sono esposti sul bus pubblico del daemon.

## Riepilogo per servizio {#per-service-summary}

Ogni sottosezione elenca i metodi che è possibile invocare direttamente. Per i tipi completi dei parametri e dei valori di ritorno, fare riferimento a `src/services/<name>.rpc-service.ts` e ai tipi in `src/shared/dto/` che importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regole di avviso e recapito per soglie definite dall'operatore (una metrica supera un valore, un'app è andata in crash N volte, ecc.).

| Metodo | Effetto |
| ------ | ------ |
| `getRules()` | Tutte le regole di avviso |
| `createRule(...)` | Definisce una nuova regola |
| `updateRule({id, expectedRevision?, ...})` | Applica una patch a una regola (il parametro opzionale `expectedRevision` protegge da modifiche concorrenti) |
| `deleteRule({id, expectedRevision?})` | Rimuove una regola (`AlertRuleTarget` con `expectedRevision` opzionale) |
| `getEvents({ruleId?, status?, limit?})` | Eventi degli avvisi attivati |
| `acknowledgeAlert({alertId})` | Contrassegna come preso in carico (l'autore della conferma viene ricavato dalla sessione autenticata) |
| `getActiveAlerts({limit?, inboxFor?})` | Avvisi attualmente attivi e non risolti (passare `inboxFor` per proiettare lo stato di lettura per singolo utente) |
| `markNotificationsRead({inboxFor, ids})` | Salva le ricevute di lettura della posta degli avvisi per singolo utente (`viewer`+) |
| `getSummary()` | Conteggi aggregati (aperti / presi in carico / risolti) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticazione utente, gestione delle sessioni, emissione di JWT.

| Metodo | Effetto |
| ------ | ------ |
| `signIn(credentials)` | Avvia una sessione; restituisce il JWT e l'ID di sessione |
| `validateToken({token})` | Verifica un JWT; restituisce i claim |
| `validateSession({sessionId})` | Verifica un ID di sessione |
| `refreshSession({sessionId})` | Rinnova la scadenza della sessione |
| `signOut({sessionId})` | Termina la sessione |
| `getActiveSessions()` | Elenca le sessioni attive del chiamante |
| `changePassword({oldPassword, newPassword})` | Cambio password self-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` sono tutti `allowAnonymous` (l'ID di sessione / il token costituisce la credenziale). `getActiveSessions` e `changePassword` sono `@Public({ auth: true })` — accessibili a qualsiasi chiamante autenticato, che opera sulla propria identità (senza restrizione ad admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, ripristino e pianificazione dei database.

| Metodo | Effetto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup singolo di un database |
| `createArtifactBackup({project, stack, kind, bucket?})` | Acquisisce `storage-objects` (bucket esplicito) o `tor-keys` di uno stack |
| `createAllBackups(...)` | Esegue il backup di tutti i database registrati |
| `createFullBackup(...)` | Backup completo che include lo stato non relativo ai database |
| `listBackups({database?})` | Elenca i backup disponibili |
| `restoreBackup({backupId, operationId?})` | Ripristina da un backup |
| `deleteBackup({backupId})` | Elimina un file di backup |
| `setSchedule({database, cron})` | Configura backup ricorrenti |
| `getSchedule({database})` | Legge la pianificazione corrente |
| `listSchedules()` | Tutte le pianificazioni configurate |
| `getBackupStatus()` | Budget effettivo di trasferimento dei database, esiti delle pianificazioni, prossime esecuzioni e copertura degli stack |
| `removeSchedule({database})` | Rimuove una pianificazione |
| `listOperations()` | Ricevute di backup e ripristino in sospeso, inclusi i backup sconosciuti revisionati |
| `getOperation({id})` | Legge la ricevuta conservata di un'operazione, oppure `null` se assente |
| `cancelOperation({id, revision})` | Richiede l'annullamento della revisione esatta dell'operazione esaminata |
| `reconcileOperation({id, revision})` | Ispeziona le evidenze di esecuzione conservate dopo la perdita di titolarità del backend; non ripete mai l'effetto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisione di un amministratore di consentire un nuovo backup mantenendo l'esito sconosciuto e la restrizione sul ripristino; disponibile dalla 0.4.13 |

Guidato dai comandi `omnitron backup`. Le letture (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) richiedono `viewer`; ogni modifica richiede `admin`.

Un ID operazione identifica un singolo tentativo; riutilizzarlo non esegue nuovamente il backup o il ripristino. Leggere l'ultima ricevuta prima di procedere con l'annullamento o la riconciliazione: una revisione modificata viene rifiutata. L'annullamento può restituire `cancelling` o `unknown` mentre il completamento non è confermato e non annulla le scritture sul database già applicate da un ripristino. La riconciliazione osserva la risorsa di esecuzione registrata; non può dedurre il successo dall'assenza di un processo né rieseguire un'operazione non confermata. La revisione amministrativa registra l'attore autenticato e la revisione esatta; non certifica un archivio né arresta un esecutore. Consultare [revisione dei backup sconosciuti](./cli.md#backup-unknown-review) per l'ammissione online/offline e il requisito di compatibilità del runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accesso di compatibilità ai record legacy delle operazioni per singola app.

| Metodo | Effetto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rifiuta: utilizzare il flusso di distribuzione per release/stack |
| `rollback({app, deployedBy?})` | Rifiuta prima di qualsiasi modifica; selezionare la release precedente tramite il flusso dello stack |
| `getHistory({app?, limit?})` | Record legacy conservati delle operazioni; le etichette non costituiscono evidenza di artefatti |
| `listDeployableApps()` | Elenco vuoto: nessun esecutore di artefatti per singola app è installato |

Le etichette storiche di strategia sono conservate come richieste registrate, non come evidenza di un rollout effettivamente implementato.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Individuazione dei target gestiti da Omnitron tramite Docker e SSH.

| Metodo | Effetto |
| ------ | ------ |
| `discoverContainers()` | Esegue la scansione di Docker locale |
| `discoverNodes({hosts})` | Esegue la scansione via SSH degli host indicati |
| `scanAll()` | Scansione combinata |

Utilizzato da `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus di eventi inter-processo su Netron. La webapp si sottoscrive qui per ricevere aggiornamenti in tempo reale dell'interfaccia.

| Metodo | Effetto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un sottoscrittore; restituisce `subscriberId` |
| `unsubscribe()` | Rimuove la sottoscrizione appartenente alla connessione chiamante |
| `getStats()` | Numero di sottoscrittori |

Tutti e tre i metodi ammettono i viewer. La pubblicazione è interna al daemon.

Le costanti tipizzate dei canali e i payload degli eventi sono esportati da `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — incluso `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, oltre ai tipi `DaemonEvent<T>` ed `EventChannel`):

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

Operazioni multi-nodo sulla flotta: registrazione dei nodi, drenaggio, impostazione dei ruoli.

| Metodo | Effetto |
| ------ | ------ |
| `listNodes()` | Tutti i nodi registrati |
| `getNode({nodeId})` | Ispeziona un nodo |
| `getSummary()` | Stato di salute e conteggi aggregati |
| `registerNode(registration)` | Aggiunge un nodo alla flotta |
| `removeNode({nodeId})` | Rimuove |
| `setRole({nodeId, role})` | Promuove / declassa un nodo |
| `drainNode({nodeId})` | Imposta un blocco di allocazione degli endpoint (`{ success, drainRevision }`); i processi in esecuzione restano attivi |
| `resumeNode({nodeId, drainRevision})` | Rimuove un blocco di allocazione quando il nodo ha un heartbeat recente (`<= 30s`) e una `drainRevision` corrispondente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Rimuove un blocco di allocazione su un nodo offline e lo contrassegna come offline (`admin`) |

Le letture (`listNodes`, `getNode`, `getSummary`) richiedono `viewer`; gli aggiornamenti dell'inventario e i blocchi di allocazione (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) richiedono `operator`; `releaseOfflineNode` richiede `admin`. Lo scheduler registra la propria liveness locale rispetto alla sua registrazione.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Probe attive di stato — esegue controlli HTTP / TCP / DB su richiesta.

| Metodo | Effetto |
| ------ | ------ |
| `checkApp({appName, port?})` | Verifica un'app |
| `checkApps()` | Verifica tutte le app |
| `checkInfrastructure()` | Verifica Postgres / Redis / ecc. |
| `checkAll()` | Report completo dello stato di salute della piattaforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario dell'infrastruttura sottoposta a provisioning, controllo dei container e ingress di proprietà dell'host.

| Metodo | Effetto |
| ------ | ------ |
| `getState()` | Stato completo dell'infrastruttura (container, variabili d'ambiente, reti) |
| `listContainers({owner?}?)` | Tutti i container gestiti (filtro `owner` opzionale) |
| `getConnectionInfo({service, project?, stack?})` | Host / porta / credenziali risolti per un servizio logico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Legge le ultime righe dei log di un container |
| `startContainer({container, expectedContainerId?})` | Avvia un container gestito (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Arresta un container gestito (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Rimuove un container gestito (`ManagedContainerTarget`) |
| `reviewStack` | Ispeziona l'infrastruttura di uno stack esistente ai fini della preservazione senza riconciliarla |
| `provisionStack` / `inspectHostServices` | Riconcilia o ispeziona l'infrastruttura sull'host di esecuzione |
| `observeHostStartup` | Esegue il polling delle unità host selezionate senza leggere righe di comando, log o credenziali |
| `selectGatewayModule` | Verifica e seleziona il modulo Lua revisionato su un gateway mantenuto sotto l'arresto del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la titolarità dell'ingress o legge lo stato configurato/osservato |
| `checkHostIngress` / `validateHostIngress` | Ispeziona la modifica proposta e valida gli input di pubblicazione |
| `applyHostIngress` / `removeHostIngress` | Pubblica o rimuove l'ingress di un proprietario con controlli di generazione |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Ripristina un proprietario o annulla un subentro utilizzando la generazione attesa |
| `recoverHostIngress` | Ripristina una pubblicazione dell'ingress interrotta |
| `observeStorage` / `storageActivity` | Legge i margini dello storage locale, i limiti di mount e le prenotazioni attive/in pausa dei batch di storage (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Ispeziona, prenota, invia e regola i ticket limitati dei batch di storage del controller (`CONTROL_PLANE_ROLES`); supporta `observedSettlement: true` su `StorageBatch`/`StorageReservation` e il regolamento aggiornato post-scrittura tramite `settleStorage({ ticket, outcome, snapshot? })` |

I viewer possono leggere l'inventario e i log. L'avvio, l'arresto e la rimozione dei container richiedono un operatore o un amministratore. I dettagli di connessione, il provisioning, l'ispezione dell'host e la selezione del gateway ammettono operatori, amministratori e macchine autenticate. La configurazione dell'ingress, il rollback del subentro e il ripristino richiedono `admin` o `service_role`. Una credenziale di servizio concede esclusivamente i metodi che la ammettono.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrazione con Kubernetes.

| Metodo | Effetto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Elenca i pod |
| `getPod({name, namespace?})` | Singolo pod |
| `deletePod({name, namespace?})` | Elimina pod |
| `getPodLogs({name, namespace?, tail?})` | Visualizza gli ultimi log |
| `listDeployments({namespace?})` | Elenca i deployment |
| `scaleDeployment({name, replicas, namespace?})` | Scala |
| `restartDeployment({name, namespace?})` | Riavvio progressivo |
| `listServices({namespace?})` | Elenca i service |
| `execInPod({pod, command, namespace?})` | Esegue un comando nel pod |

Pilotato da `omnitron k8s ...`. Ogni metodo richiede `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Query e streaming dei log.

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra i log |
| `getLogStats()` | Dimensione dei log per app e statistiche di rotazione |
| `getIngestionStats()` | Totali acquisiti/scartati e profondità del buffer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Ultime `tail` voci, dalla più vecchia alla più recente (predefinito 100) |
| `readLocalLaunchLogs({app, ...})` | Legge i file di avvio stdout/stderr locali (`service_role`) |

`omnitron logs` chiama `queryLogs` o `streamLogs`. Si noti che il
filtro full-text è `search`, non `grep`, e `streamLogs` è un
polling: restituisce una pagina che termina all'istante attuale, non mantiene aperta una
sottoscrizione.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` per verificare una macchina registrata, ispezionarne la cronologia dello stato di salute o gestirne il software. Consulta [Distribuzione e ripristino Linux](./cluster.md#linux-system-delivery) per l'ordine delle operazioni.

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
| [Esercitazione di invio degli avvisi](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Ripristino dello stage passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Distribuzione e attivazione del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Aggiornamenti | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout del backend gestito | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Include il meccanismo della barra di uptime usato dalla web app per disegnare
le barre di disponibilità verdi/gialle/rosse.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automazione Xec e shell, condivisa tra Console, CLI e MCP locale. A partire da Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e gli ID di esecuzione stabili generati dal chiamante condividono un unico contratto di esecuzione durevole. Tutti i metodi richiedono `admin`; una sessione umana viene riconvalidata al confine del servizio. Le mutazioni devono registrare un intento di audit prima di avere effetto.

| Metodo | Effetto |
| ------ | ------ |
| `createPipeline(definition)` | Definisce una pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Sostituisce condizionalmente la definizione esaminata, preservandone l'ID e la cronologia delle esecuzioni |
| `getPipeline({id, workspace?})` | Legge una pipeline, la sua revisione e la capacità di aggiornamento condizionale |
| `listPipelines(query?)` | Elenca le definizioni registrate (query di paginazione/filtro opzionale) |
| `listWorkspace({project, stack?, limit?})` | Restituisce le definizioni e i riepiloghi storici delle esecuzioni per il workspace selezionato. Le definizioni usano i rispettivi target attuali e le esecuzioni usano i target registrati al momento dell'ammissione. |
| `deletePipeline({id})` | Elimina una pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persiste una richiesta stabile senza eseguirla |
| `startRun({runId, expectedDigest, params?})` | Reclama una sola volta la richiesta esaminata oppure ne recupera la ricevuta esistente |
| `resumeRun({runId, expectedDigest, params?})` | Riprende dal checkpoint esaminato, preservando il lavoro completato e bloccando gli effetti incerti |
| `reconcileRun({runId})` | Ispeziona le ricevute di avvio remoto senza invio, mantenendo la convergenza del target o un esito sconosciuto |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e avvia tramite lo stesso contratto con ID di esecuzione stabile |
| `cancelRun({runId})` | Richiede l'annullamento e attende l'esecuzione posseduta |
| `getRunStatus({runId})` | Una singola esecuzione con output per singolo step e diagnostica delimitati |
| `listRuns({pipelineId?, limit?})` | Riepiloghi storici delimitati; esclude l'output degli step e i parametri |
| `inspectPhysicalRestore({project, stack, ...})` | Ispeziona una prova di ripristino fisico di PostgreSQL e le relative evidenze registrate |

Consulta [Automazione Xec](./automation.md) per limiti di esecuzione, revisione delle modifiche, annullamento e ripristino dai guasti. Uno step `kind: "release"` trasporta un `PipelineReleaseTarget`: progetto registrato, stack, app, identità dell'artefatto produttore ed entry compilata relativa al pacchetto. Il proprietario residente verificato fornisce l'eseguibile. I record `PipelineReleaseExecution` per singolo tentativo mantengono le evidenze osservate di installazione e proprietario separate dalla definizione salvata. Consulta [step di release fissati](./automation.md#execute-a-pinned-release). Un processo figlio non è una sandbox per codice agente non attendibile.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` è riservato agli amministratori (`admin`): acquisisce le dichiarazioni di bootstrap in processi figli limitati e rende persistente l'ultimo snapshot riuscito. Restituisce `refreshed` e `failures` per applicazione, mantenendo i metadati precedenti in caso di errore. Le operazioni di lettura (`viewer`) `getTopology` e `getTopologyWorkspace` riportano l'origine della dichiarazione, l'orario di acquisizione e gli avvisi di copertura senza importare il codice di bootstrap. Vedi [copertura delle dichiarazioni](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` è un'operazione esplicita di livello `viewer`. Confronta gli hash e il conteggio dei byte degli archivi conservati con il catalogo delle release, segnala gli entry point installati modificati e i metadati di build del framework, e non crea mai ricevute di avvio. La sua controparte sul nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accetta chiavi canoniche di inventario del proprietario e ammette sia lettori umani sia identità di servizio autenticate del cluster. Entrambe sono in sola lettura, limitate ed escluse dal polling dello stato. Vedi [evidenze della release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` è un'operazione di livello `viewer`. Restituisce controlli dei prerequisiti con timestamp, modifiche pianificate e copertura esplicitamente non verificata, senza eseguire provisioning né importare i bootstrap delle applicazioni. I nomi di configurazione importati vengono risolti nello stesso ambito di runtime di Start; il report conserva i nomi pubblici di progetto e stack. I lettori concorrenti condividono un'ispezione già in corso. Vedi [idoneità prima dell'avvio](./console.md#stacks).

Il registro dei progetti e degli stack espone verifiche delle release, operazioni sugli account, proprietà dell'infrastruttura e ricevute del ciclo di vita per nodo.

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
| Arresto e ripresa del destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing e passaggio di consegne del destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posizionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparazione della release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrazione e ripristino | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Distribuzione | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` e `migrateRelease` (riservati ad `admin`) esaminano ed eseguono le migrazioni di release locali preparate rispetto ai binding PostgreSQL conservati con registri per singolo programma (rifiutate da `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (riservato ad `admin`) associa contatori di tentativi monouso del controller per l'invio riprendibile delle release, e `checkRelease`/`deployReviewedRelease` accettano `applicationChange` (`{ add }` o `{ returnOf }`) con `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
è riservato ad `admin`. Senza `review`, mostra un'anteprima del ricaricamento locale del gateway dal working tree
per una singola modifica `lua/*.lua` tra due commit Git distinti di 40 caratteri
rispetto al checkout montato e al container preservato (`operation: 'reload'` o
`'adopt'`). Passando `retainedStop` (l'UUID v4 in minuscolo dell'arresto
`--keep-infrastructure` corrente completato su uno stack locale disabilitato) si esamina un
checkout gateway a freddo senza avviare applicazioni (`savedStart: null`,
`launch: 'separate-review-required'`). Passando il digest SHA-256 di 64 caratteri
`review` restituito viene applicata esattamente quella transizione e registrato l'audit
`project.infrastructure.reload-gateway` (incluso `retainedStop` quando presente)
senza registrare percorsi locali, contenuti dei file o osservazioni del worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (entrambi riservati ad `admin`)
coordinano il ripristino revisionato dopo il rifiuto di un caricamento diretto sul gateway.
`reviewGatewayPreparation` verifica entrambi gli alberi delle applicazioni installate, il selettore
diretto, la generazione attiva e le evidenze del rifiuto sotto un lease dell'host, restituendo
`{ gatewayReview }`. Passando `gatewayReview` a `retryPublishedApplications`
viene eseguito un singolo nuovo tentativo solo statico senza reinstallare le applicazioni, modificare
il selettore o ricaricare il gateway.

`updateProject({ name, path })` modifica la posizione registrata preservando il nome del
progetto, la cronologia di registrazione, le impostazioni degli stack abilitati e il namespace del workspace.
Il nome base della directory non costituisce una richiesta di rinomina. Arresta gli stack in esecuzione o in fase di avvio prima
di spostare un progetto in un'altra directory di release. La configurazione viene ricaricata dal
nuovo percorso all'avvio successivo. Un percorso rifiutato lascia la registrazione invariata.
Usa una directory di release immutabile per gli aggiornamenti; un collegamento simbolico `current` mutabile può
altrimenti creare discrepanze tra le definizioni dei processi e le identità dei pacchetti installati.

Ruoli: tutte le letture (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) richiedono
`viewer`; `startStack`, `stopStack` e `resumeInstalledStack` richiedono `operator`; il CRUD dei progetti
(`addProject`, `updateProject`, `removeProject`) e il CRUD degli stack
(`createStack`, `deleteStack`) richiedono `admin`. Anche le mutazioni di destinazione (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) richiedono `admin`. Rendono persistente l'intento di destinazione,
non una configurazione di distribuzione eseguibile. Vedi il [contratto del workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e
`stopStack({ project, stack, review?, keepInfrastructure? })` condividono la stessa modalità booleana
rigorosa. Se omesso o impostato su `false`, rimuove i container dello stack dopo l'arresto delle
applicazioni; `true` li conserva insieme alla loro proprietà. Stringhe, numeri e `null` non sono
validi. La modalità fa parte del digest di revisione, del piano del nodo e del permesso firmato del
cluster; cambiarla invalida la revisione. Una ricevuta di conservazione confermata registra
`keepInfrastructure: true`, `keptContainers` e una lista `removedContainers` vuota.
La proprietà pubblica `stopOperation.keepInfrastructure` propaga la modalità selezionata attraverso i ricaricamenti della pagina
e del backend. La conservazione mantiene la selezione della release ma disabilita l'avvio automatico delle
applicazioni, esattamente come un arresto completo. Non aggiunge un percorso di esecuzione riservato agli amministratori
né concede a un `viewer` il permesso di eseguire mutazioni.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD dei segreti cifrati.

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
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Estrae i dati di sincronizzazione in sospeso |
| `issueAlertDrill()` | Accoda un incidente di test contrassegnato sul worker per il controller autenticato |
| `inspectAlertDrill(ticket)` | Legge le evidenze del worker per il ticket originale. Entrambi i metodi di esercitazione richiedono `service_role`. |
| `ackDrained({ids, receipt?})` | Conferma ciò che il chiamante ha acquisito in modo durevole |
| `getSyncStatus()` | Stato attuale della sincronizzazione |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Legge una pagina limitata di metriche storiche conservate; richiede un'identità `admin` o di servizio |
| `acknowledgeReconciliation({proofs})` | Regolarizza le evidenze conservate rispetto alle prove del database associate al payload (solo identità di servizio) |

`drainBuffer` e `readUnverifiedMetrics` accettano amministratori e macchine autenticate. Solo `service_role` può confermare un batch estratto o regolarizzare le evidenze storiche. Gli amministratori ispezionano e riparano i record tramite `OmnitronNodes.reconcileNodeMetrics` sul controller. L'ispezione è il comportamento predefinito. Passa `restore: true` per eseguire la riparazione. Il controller associa ogni batch alla propria connessione autenticata del nodo. Tutti i ruoli di lettura della Console e la macchina autenticata possono chiamare `getSyncStatus`.

La replica in produzione utilizza la connessione mesh autenticata del master per prelevare
batch `drainBuffer` da ciascuno slave. Il master acquisisce un batch prima di chiamare
`ackDrained`; le voci in sospeso restano disponibili per nuovi tentativi fino alla conferma.
Le voci rifiutate restano in sospeso. Le voci scartate in modo permanente vengono registrate come
errori e confermate esplicitamente.

Ispeziona le voci in sospeso, l'ultima
conferma, la raggiungibilità dei nodi e i log della mesh durante la diagnosi della replica.
Una lettura non disponibile indica uno stato sconosciuto, non un backlog vuoto.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getSnapshot({ fresh?, section? }?)` | CPU, memoria, mount, interfacce esterne, container e demone in esecuzione sull'host. Una lettura aggiornata attende una raccolta condivisa quando lo snapshot in cache è invecchiato; passa `{ fresh: true, section: 'disks' }` per un `DiskSnapshot` leggero. |

L'applicazione web la utilizza per la scheda informativa dell'host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metodo | Ruolo | Effetto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistiche di relay per lettori autorizzati e peer macchina sul master |
| `previewReset({ scope })` | `admin` | Anteprima delle dimensioni delle tabelle interessate (`TelemetryResetPreview`) ed emissione di un UUID di revisione monouso valido per 2 minuti |
| `resetHistory({ scope, review })` | `admin` | Verifica della revisione associata, troncamento delle tabelle selezionate e commit della ricevuta di audit `telemetry.reset` in un'unica transazione (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Ricerca del `TelemetryResetResult` consolidato (o `null`) dopo una risposta di conferma andata persa |

I worker utilizzano il protocollo autenticato `OmnitronSync` per la replica di log e
metriche; un controller conferma i dati consolidati (vedi
[evidenza di replica](./cluster.md)).

Le operazioni di reset richiedono un controller PostgreSQL con archiviazione di audit abilitata
(i worker/slave e i daemon basati solo su SQLite le rifiutano). Ogni revisione è associata a
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) del chiamante e
all'identità del database/tabella (`oid` e `pg_relation_filenode`), scade dopo 120
secondi e viene consumata prima dell'inizio dell'esecuzione sul database.

I DTO condivisi e i type guard a runtime vengono esportati da
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`.
Vedi [`omnitron telemetry reset`](./cli.md#telemetry-reset) e
[Azzeramento della cronologia della telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

I controller, i worker e i daemon standalone segnalano la propria partecipazione. Un controller registrato segnala inoltre il proprio lease PostgreSQL.

| Metodo | Effetto |
| --- | --- |
| `getClusterState()` | Autorità, motivazione, epoca durevole, freschezza del lease, leader osservato e conteggio dei peer |
| `stepDown()` | Retrocessione locale e rilascio dell'epoca di questo controller |
| `isLeader()` | Indica se questo nodo detiene un lease fresco confermato |

Tutte le letture richiedono un ruolo viewer/operator/admin oppure un'identità di servizio del control plane.
Lo step-down richiede un amministratore. I precedenti
metodi anonimi di voto e heartbeat sono stati rimossi. L'osservazione di un lease non
costituisce una barriera (fence) per gli effetti remoti; vedi [coordinamento del cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestione e interrogazione delle tracce distribuite.

| Metodo | Effetto |
| ------ | ------ |
| `ingestSpan(span)` | Invia un singolo span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Recupera una traccia |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / intervallo temporale |
| `getServiceMap()` | Topologia derivata delle chiamate tra servizi |

## Riepilogo dei ruoli di autenticazione {#auth-role-recap}

| Ruolo       | Membri                             | Capacità tipica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Ispezione in sola lettura |
| `operator`  | `operator`, `admin`                | Ciclo di vita e scalabilità |
| `admin`     | solo `admin`                       | Esecuzione arbitraria, automazione, SSH, spegnimento, segreti, modifica dei ruoli |
| anonimo     | chiunque abbia accesso al socket   | `ping` ed endpoint pubblici di accesso/sessione |

I metodi dello stesso servizio possono variare per ruolo:
- `OmnitronAuth.signIn` è anonimo;
  `OmnitronAuth.getActiveSessions` richiede qualsiasi chiamante autenticato
  (`@Public({ auth: true })`), operando sull'identità del chiamante stesso
  — non è riservato agli admin.
- `OmnitronProject.listProjects` è viewer;
  `OmnitronProject.startStack` è operator; `OmnitronProject.deleteStack`
  è admin.

## Interrogazione di un servizio dal proprio codice {#querying-a-service-from-your-code}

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

Lo stesso codice funziona su un daemon remoto sostituendo l'URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` esporta anche helper
condivisi del control plane tra cui `isLostRpcAcknowledgement` (che distingue una
perdita ambigua del trasporto da un rifiuto RPC confermato), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` e
`projectStarterOptions`.

### Dichiarazioni di bootstrap solo per richieste — `defineRequestOnly` {#define-request-only}

Quando un artefatto di bootstrap sigillato deve accettare richieste su un offset di porta spostato
rinviando al contempo i task in background con effetti collaterali fino a una verifica esplicita,
esporta la sua definizione con `defineRequestOnly(input, spec)` da
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Filtra
i moduli esclusivamente in background privi di porte di ascolto o topologia esposta,
applica `spec.portOffset` e sigilla gli hook del ciclo di vita in modo che i lettori di metadati e i
normali proprietari di processo non possano avviare accidentalmente worker differiti.

## Anti-pattern {#anti-patterns}

- **Chiamare metodi mutanti sul piano TCP pubblico senza
  RBAC.** I metodi di livello operator modificano lo stato dell'applicazione — esponili solo
  dietro un'autenticazione adeguata.
- **Chiamate a lunga esecuzione su RPC.** Alcuni metodi (deploy, ripristino di
  backup) possono richiedere minuti — preferisci pattern fire-and-forget
  (avvia l'esecuzione; esegui il polling dello stato) rispetto a una RPC mantenuta aperta a lungo.
- **Inviare telemetria non autenticata al daemon.** I worker gestiti mantengono le voci di replica nella propria outbox. Monitora la consegna tramite il nodo registrato e le relative ricevute di persistenza.
- **Trattare `OmnitronSync` come un'API pubblica.** È infrastruttura interna
  daemon-to-daemon. La sua forma può cambiare tra le release senza
  preavviso.

## Servizi di rilascio e audit {#release-and-audit-services}

`OmnitronRelease` fornisce `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Gli operatori possono usare `previewTests` per ispezionare una selezione di test alla
revisione del progetto richiesta prima di avviare una build. `prune` (solo admin) accetta uno
scope `project` opzionale, protegge le selezioni attive dello stack (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ed evidenze di worker o
consumer) insieme alla cronologia di audit, rifiuta il parametro legacy `apply: true` e richiede
il digest esadecimale a 64 caratteri `review` restituito dalla sua anteprima prima di eliminare gli artefatti. L'esecuzione delle build e lo stato degli artefatti sono separati dalla cronologia dei
deployment. Vedi [Rilasci e verifica](./releases.md) per il flusso di lavoro.

`OmnitronAudit` espone `available` e `list`, entrambi riservati agli amministratori.
Verifica la disponibilità prima di interpretare un risultato vuoto come prova che non sia stata eseguita
alcuna operazione. Il registro di audit registra chi ha richiesto modifiche al control plane
e i relativi esiti.

## Amministrazione della Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Vedi [Accesso alla Console](./access.md) per transazioni, audit e revoca.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Vedi [Area di lavoro SSH](./terminal.md) per proprietà, verifica dell'host e I/O binario delimitato. Entrambi i servizi sono registrati su un master; non sono API di gestione degli utenti dell'applicazione.

## Metodi aggiuntivi dei servizi daemon {#additional-daemon-service-methods}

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


## Servizi dell'area di lavoro file {#file-workspace-services}

| File | ID servizio | Metodi | Controllo ruolo |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessione umana attiva / CLI locale affidabile |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identità di servizio mesh autenticata |

`OmnitronFiles` è l'API per amministratori disponibile solo sul master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Ogni chiamata rivalida l'autorità umana; le mutazioni e le letture di contenuto richiedono un intento di audit.

`OmnitronFileNode.invoke` viene eseguito su ciascun nodo e accetta il protocollo file tipizzato v1 solo per peer di servizio autenticati del control plane. Implementa l'accesso al sistema operativo, lo staging privato e ricevute di scrittura durevoli. Non è un proxy RPC per browser o applicazioni. Vedi [Area di lavoro file](./files.md).


Le operazioni di arresto, ripresa, instradamento e passaggio di consegne lato destinatario in `OmnitronProject` accettano solo una credenziale macchina autenticata.
`stopStack` e `resumeInstalledStack` le coordinano per conto di un operatore.
I nodi verificano proprietà e ammissione prima di applicare un effetto. Le relative ricevute durevoli
sono disponibili per il controller dopo un'interruzione del trasporto.

`OmnitronProject` coordina inoltre le migrazioni PostgreSQL additive sottoposte a revisione
tramite sei metodi (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando il fencing del writer
e la persistenza durevole dell'esito al servizio locale indipendente su socket
Unix `OmnitronPreservedDataOwner` del destinatario (`serveMigrationDataOwner`
da `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` espone inoltre
`markNotificationsRead` (e `inboxFor` su `notifications`) insieme a
`OmnitronAlerts.markNotificationsRead` per sincronizzare le ricevute di lettura delle caselle
private su Netron (`daemon.inbox_changed`). Le mutazioni sui container in
`OmnitronInfra` accettano `ManagedContainerTarget` (`expectedContainerId`) in modo che
un'azione obsoleta non possa agire su un container ricreato. Vedi
[Migrazioni PostgreSQL additive sottoposte a revisione](./migrations.md#reviewed-additive-postgres-migrations).

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — il servizio `OmnitronDaemon` e il modello di autenticazione
- [Architettura](./architecture.md) — dove risiedono questi servizi
- [CLI](./cli.md) — la maggior parte dei comandi corrisponde direttamente a un metodo qui elencato
- [Console](./console.md) — la webapp utilizza gli stessi servizi
