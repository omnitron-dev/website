---
sidebar_position: 6
id: "it/omnitron/services-reference"
slug: "/it/docs/omnitron/services-reference"
title: "Riferimento ai servizi"
description: "Ogni servizio RPC esposto dal daemon: nomi, metodi e ruoli."
locale: "it"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Riferimento ai servizi {#services-reference}

Consulta di seguito l'ID del servizio e il numero di metodi pubblici per il [codice sorgente indicizzato](../reference/api-index.mdx). I ruoli, le restrizioni di trasporto e i moduli abilitati determinano quali chiamate può effettuare un client. Un amministratore locale e un peer registrato utilizzano servizi diversi per esaminare il trasferimento di un flusso. [Autenticazione del daemon](./daemon.md#auth-flow)

Verifica nuovamente questa pagina dalla root del repository del sito web, sostituendo il percorso di esempio
con il checkout del codice sorgente di Omni ottenuto separatamente:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La verifica legge ogni classe di servizio e i rispettivi metodi `@Public` dal daemon e dal servizio di health Titan importato, quindi li confronta con la tabella. Consulta le
[istruzioni per il checkout del codice sorgente](../community/contributing.md#work-on-the-documentation).

## Indice rapido {#quick-index}

| File | ID servizio (Netron) | Metodi | Controllo ruoli (tipico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lettura del control plane (stato); admin Unix locale (indirizzo di controllo e pubblicazione Console) |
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
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L'amministratore prepara, invita, revoca, consegna e verifica la ricevuta del controller ricevente. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identità del servizio registrata e ammissione al trasferimento per probe e ricevuta del peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventario viewer e osservazioni dello storage, controllo container operator, ammissione storage del control plane, azioni limitate su host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer per query sui log e statistiche, `service_role` per `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventario viewer, operazioni sui bundle operator, riparazione admin, esercitazioni e transizioni di sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Ogni operazione verifica la propria identità registrata, la firma o la prova specifica della procedura. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessione umana attiva / CLI locale attendibile |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Letture e revisioni viewer, avvio/arresto operator, l'amministratore gestisce registrazioni, ricaricamenti locali del gateway, migrazioni di release preparate, migrazioni PostgreSQL additive esaminate e protocollo destinatario con credenziali macchina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario viewer, anteprima test operator, log, build e attestazione, pulizia e override admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Amministratore dell'istanza tramite il socket Unix locale privato. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Azioni di room operator, strumenti con ambito per turno e adattatori connessi localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Letture del control plane, riparazione limitata e operazioni di esercitazione solo per macchine |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lettura); operator/admin (acquisizione) |

La partecipazione al cluster è esposta su controller, worker e daemon standalone:

| File | ID servizio (Netron) | Metodi | Controllo ruoli |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | letture autenticate e dimissioni dell'amministratore |

Inoltre il supervisore principale:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — vedi [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Il daemon espone la propria facade di metriche protetta dai ruoli e importa il servizio di health Titan:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Letture viewer/control-plane (incluso `getStorageStatus`); operator/control-plane `flush`; admin `cleanup` ed `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` pubblici, 5 metodi dettagliati richiedono accesso in lettura al control plane |

`OmnitronMetrics` richiede l'autorizzazione per ogni metodo. Usa `omnitron doctor` per verificare quali metodi diagnostici espone un determinato daemon a una connessione non autenticata. Segnala l'esposizione rilevata come `auth.anonymous-surface`.

## Convenzione di denominazione {#naming-convention}

La maggior parte degli ID di servizio utilizza il formato PascalCase `Omnitron<Subsystem>` senza
suffisso di versione. `Health@1.0.0` rappresenta l'eccezione e non verrà
rinominato: l'ID è la forma versionata propria di Netron, dichiarata da
`@omnitron-dev/titan-health` per ogni applicazione che importa il
modulo, quindi non spetta a omnitron modificarlo. Interrogalo includendo
il suffisso.

## Cosa elenca `availableServices` {#what-availableservices-lists}

Quando una chiamata `query_interface` fallisce, il daemon registra nei log gli ID di cui dispone.
Tale elenco è un **sovrainsieme** di questa pagina: le applicazioni gestite registrano
i propri servizi nello stesso registro Netron. Un'applicazione può
registrare `TransformWorker` insieme ai servizi propri del daemon.
Un nome in quell'elenco non dimostra l'esistenza di un servizio del daemon, così come la sua assenza
da questa pagina non indica una lacuna.

Interroga i servizi tramite il meccanismo standard delle interfacce di Netron:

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

Ogni sottosezione elenca i metodi che è possibile chiamare direttamente. Per i tipi completi
dei parametri e dei valori restituiti, fai riferimento a `src/services/<name>.rpc-service.ts`
e ai tipi in `src/shared/dto/` che importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regole di avviso e recapito per soglie definite dall'operatore (metrica
oltre il valore soglia, crash dell'app N volte, ecc.).

| Metodo | Effetto |
| ------ | ------ |
| `getRules()` | Tutte le regole di avviso |
| `createRule(...)` | Definisce una nuova regola |
| `updateRule({id, expectedRevision?, ...})` | Applica una patch a una regola (`expectedRevision` opzionale protegge da modifiche concorrenti) |
| `deleteRule({id, expectedRevision?})` | Rimuove una regola (`AlertRuleTarget` con `expectedRevision` opzionale) |
| `getEvents({ruleId?, status?, limit?})` | Eventi di avviso attivati |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Contrassegna come preso in carico |
| `getActiveAlerts({limit?, inboxFor?})` | Avvisi attualmente attivi e non risolti (passa `inboxFor` per proiettare lo stato di lettura per singolo utente) |
| `markNotificationsRead({inboxFor, ids})` | Persiste le conferme di lettura della posta in arrivo degli avvisi per singolo utente (`viewer`+) |
| `getSummary()` | Conteggi aggregati (aperti / presi in carico / risolti) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticazione utente, gestione delle sessioni, emissione di JWT.

| Metodo | Effetto |
| ------ | ------ |
| `signIn(credentials)` | Avvia una sessione; restituisce JWT + ID sessione |
| `validateToken({token})` | Verifica un JWT; restituisce i claim |
| `validateSession({sessionId})` | Verifica un ID sessione |
| `refreshSession({sessionId})` | Rinnova la scadenza della sessione |
| `signOut({sessionId})` | Termina la sessione |
| `getActiveSessions()` | Elenca le sessioni attive del chiamante stesso |
| `changePassword({oldPassword, newPassword})` | Cambio password self-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` sono tutti `allowAnonymous` (l'ID sessione / il token costituisce la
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
| `createFullBackup(...)` | Backup completo che include lo stato non-database |
| `listBackups({database?})` | Elenca i backup disponibili |
| `restoreBackup({backupId, operationId?})` | Ripristina da un backup |
| `deleteBackup({backupId})` | Elimina un file di backup |
| `setSchedule({database, cron})` | Configura backup ricorrenti |
| `getSchedule({database})` | Legge la pianificazione corrente |
| `listSchedules()` | Ogni pianificazione configurata |
| `getBackupStatus()` | Budget effettivo di trasferimento database, esiti delle pianificazioni, prossime esecuzioni e copertura degli stack |
| `removeSchedule({database})` | Elimina una pianificazione |
| `listOperations()` | Ricevute di backup e ripristino in sospeso, inclusi i backup con esito sconosciuto esaminati |
| `getOperation({id})` | Legge una ricevuta di operazione conservata, oppure `null` se assente |
| `cancelOperation({id, revision})` | Richiede l'annullamento dell'esatta revisione esaminata dell'operazione |
| `reconcileOperation({id, revision})` | Ispeziona le evidenze di esecuzione conservate dopo la perdita della titolarità del backend; non riesegue mai l'effetto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisione di un amministratore di consentire un nuovo backup preservando l'esito sconosciuto e la restrizione di ripristino; disponibile dalla 0.4.13 |

Azionato dai comandi `omnitron backup`. Le letture (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) richiedono
`viewer`; ogni modifica richiede `admin`.

Un ID operazione identifica un singolo tentativo;
il suo riutilizzo non riesegue il backup o il ripristino. Leggi la ricevuta più recente
prima dell'annullamento o della riconciliazione: una revisione modificata viene rifiutata. L'annullamento
può restituire `cancelling` o `unknown` mentre il completamento non è confermato e non
annulla le scritture sul database già applicate da un ripristino. La riconciliazione osserva la
risorsa di esecuzione registrata; non può dedurre il successo dall'assenza di un processo né
rieseguire un'operazione non confermata. La revisione amministrativa registra l'attore autenticato
e la revisione esatta; non certifica un archivio né arresta un esecutore. Vedi
[revisione dei backup con esito sconosciuto](./cli.md#backup-unknown-review) per l'ammissione online/offline
e il requisito di runtime compatibile.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accesso di compatibilità ai record storici delle operazioni per singola app.

| Metodo | Effetto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rifiuta: utilizzare il flusso di lavoro di distribuzione release/stack |
| `rollback({app, deployedBy?})` | Rifiuta prima di qualsiasi modifica; selezionare la release precedente tramite il flusso di lavoro dello stack |
| `getHistory({app?, limit?})` | Record storici delle operazioni conservati; le etichette non costituiscono prova dell'artefatto |
| `listDeployableApps()` | Elenco vuoto: non è installato alcun esecutore di artefatti per singola app |

Le etichette storiche delle strategie sono conservate come richieste registrate, non come prova di un rollout implementato.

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
| `subscribe({channels, ...})` | Registra un sottoscrittore; restituisce `subscriberId` |
| `unsubscribe()` | Rimuove la sottoscrizione di proprietà della connessione chiamante |
| `getStats()` | Conteggio dei sottoscrittori |

Tutti e tre i metodi ammettono i visualizzatori (`viewer`). La pubblicazione è interna al daemon.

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

Operazioni cross-nodo sulla flotta: registrazione nodi, svuotamento (drain), impostazione dei ruoli.

| Metodo | Effetto |
| ------ | ------ |
| `listNodes()` | Tutti i nodi registrati |
| `getNode({nodeId})` | Ispeziona un nodo |
| `getSummary()` | Stato di salute aggregato / conteggi |
| `registerNode(registration)` | Aggiunge un nodo alla flotta |
| `removeNode({nodeId})` | Rimuove |
| `setRole({nodeId, role})` | Promuove / declassa un nodo |
| `drainNode({nodeId})` | Imposta un blocco di posizionamento degli endpoint (`{ success, drainRevision }`); i processi in esecuzione restano attivi |
| `resumeNode({nodeId, drainRevision})` | Rimuove un blocco di posizionamento quando il nodo ha un heartbeat recente (`<= 30s`) e `drainRevision` corrispondente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Rimuove un blocco di posizionamento su un nodo offline e lo contrassegna come offline (`admin`) |

Le letture (`listNodes`, `getNode`, `getSummary`) richiedono il ruolo `viewer`;
gli aggiornamenti dell'inventario e i blocchi di posizionamento (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
richiedono `operator`; `releaseOfflineNode` richiede `admin`. Lo scheduler registra la liveness locale rispetto alla propria registrazione.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sonde di integrità attive — eseguono controlli HTTP / TCP / DB su richiesta.

| Metodo | Effetto |
| ------ | ------ |
| `checkApp({appName, port?})` | Verifica una singola app |
| `checkApps()` | Verifica tutte le app |
| `checkInfrastructure()` | Verifica Postgres / Redis / ecc. |
| `checkAll()` | Report completo sullo stato di salute della piattaforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario dell'infrastruttura sottoposta a provisioning, controllo dei container e ingress gestito dall'host.

| Metodo | Effetto |
| ------ | ------ |
| `getState()` | Stato completo dell'infrastruttura (container, env, reti) |
| `listContainers()` | Tutti i container gestiti |
| `getConnectionInfo({service})` | Host / porta / credenziali risolti per un servizio logico |
| `getContainerLogs({container, tail?})` | Mostra la coda dei log di un container |
| `startContainer({container, expectedContainerId?})` | Avvia un container gestito (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Arresta un container gestito (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Rimuove un container gestito (`ManagedContainerTarget`) |
| `reviewStack` | Ispeziona un'infrastruttura di stack esistente per preservarla senza riconciliarla |
| `provisionStack` / `inspectHostServices` | Riconcilia o ispeziona l'infrastruttura sull'host di esecuzione |
| `observeHostStartup` | Esegue il polling di unità host selezionate senza leggere righe di comando, log o credenziali |
| `selectGatewayModule` | Verifica e seleziona il modulo Lua revisionato su un gateway mantenuto durante l'arresto del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la proprietà dell'ingress o legge lo stato configurato/osservato |
| `checkHostIngress` / `validateHostIngress` | Ispeziona la modifica proposta e valida gli input di pubblicazione |
| `applyHostIngress` / `removeHostIngress` | Pubblica o rimuove l'ingress di un proprietario con verifiche sulla generazione |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Ripristina un proprietario o annulla un subentro utilizzando la generazione attesa |
| `recoverHostIngress` | Ripristina una pubblicazione ingress interrotta |
| `observeStorage` / `storageActivity` | Legge i margini di archiviazione locali, i limiti di mount e le prenotazioni batch di storage attive/in pausa (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Ispeziona, prenota, invia e finalizza i ticket batch di storage limitati del controller (`CONTROL_PLANE_ROLES`) |

I visualizzatori possono leggere l'inventario e i log. L'avvio, l'arresto e la rimozione dei container
richiedono un operatore o un amministratore. I dettagli di connessione, il provisioning, l'ispezione
dell'host e la selezione del gateway ammettono operatori, amministratori e macchine
autenticate. La configurazione dell'ingress, il rollback del subentro e il ripristino richiedono `admin`
o `service_role`. Una credenziale di servizio concede accesso solo ai metodi che la ammettono.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrazione Kubernetes.

| Metodo | Effetto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Elenca i pod |
| `getPod({name, namespace?})` | Un singolo pod |
| `deletePod({name, namespace?})` | Elimina il pod |
| `getPodLogs({name, namespace?, tail?})` | Mostra la coda dei log |
| `listDeployments({namespace?})` | Elenca i deployment |
| `scaleDeployment({name, replicas, namespace?})` | Scala |
| `restartDeployment({name, namespace?})` | Riavvio graduale |
| `listServices({namespace?})` | Elenca i servizi |
| `execInPod({pod, command, namespace?})` | Esegue un comando nel pod |

Gestito tramite `omnitron k8s ...`. Ogni metodo richiede `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Interrogazione e streaming dei log.

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra i log |
| `getLogStats()` | Dimensione dei log e statistiche di rotazione per singola app |
| `getIngestionStats()` | Totali acquisiti / scartati e profondità del buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ultime `tail` voci, dalla più vecchia alla più recente (predefinito 100) |
| `readLocalLaunchLogs({app, ...})` | Legge i file di avvio locali stdout/stderr (`service_role`) |

`omnitron logs` richiama `queryLogs` o `streamLogs`. Si noti che il
filtro full-text è `search`, non `grep`, e `streamLogs` è un'operazione
di polling — restituisce una pagina che termina al momento attuale, non mantiene
aperta alcuna sottoscrizione.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Utilizzare `OmnitronNodes` per verificare una macchina registrata, ispezionarne la cronologia dello stato di salute o gestirne il software. Vedere [Consegna e ripristino Linux](./cluster.md#linux-system-delivery) per l'ordine delle operazioni.

| Categoria di metodo | Metodi |
| --------------- | ------- |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Controlli | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Cronologia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varie | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Riparazione storica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operazioni sui bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Esercitazione sulla consegna degli avvisi](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Ripristino stage passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Consegna e attivazione di sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Aggiornamenti | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout del backend gestito | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Include il meccanismo della barra di uptime utilizzato dalla webapp per disegnare
le barre di disponibilità verdi/gialle/rosse.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automazione Xec e shell, condivisa da Console, CLI e MCP locale. A partire da Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e gli ID di esecuzione stabili generati dal chiamante condividono un unico contratto di esecuzione durevole. Tutti i metodi richiedono `admin`; una sessione umana viene rivalidata al confine del servizio. Le mutazioni devono registrare un intento di audit prima di avere effetto.

| Metodo | Effetto |
| ------ | ------ |
| `createPipeline(definition)` | Definisce una pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Sostituisce condizionalmente la definizione revisionata, preservandone l'ID e la cronologia delle esecuzioni |
| `getPipeline({id})` | Legge una pipeline, la sua revisione e la capacità di aggiornamento condizionale |
| `listPipelines()` | Elenca tutte le definizioni registrate |
| `listWorkspace({project, stack?, limit?})` | Restituisce le definizioni e i riepiloghi storici delle esecuzioni per il workspace selezionato. Le definizioni utilizzano i target correnti e le esecuzioni utilizzano i target registrati al momento dell'ammissione. |
| `deletePipeline({id})` | Elimina una pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Rende persistente una richiesta stabile senza eseguirla |
| `startRun({runId, expectedDigest, params?})` | Rivendica una sola volta la richiesta revisionata, oppure recupera la ricevuta esistente |
| `resumeRun({runId, expectedDigest, params?})` | Prosegue dal checkpoint revisionato, preservando il lavoro completato e bloccando gli effetti incerti |
| `reconcileRun({runId})` | Ispeziona le ricevute di avvio remoto senza dispatch, mantenendo la convergenza del target o l'esito sconosciuto |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e avvia tramite lo stesso contratto basato su ID di esecuzione stabile |
| `cancelRun({runId})` | Richiede l'annullamento e attende l'esecuzione posseduta |
| `getRunStatus({runId})` | Una singola esecuzione con output per passaggio e diagnostica delimitati |
| `listRuns({pipelineId?, limit?})` | Riepiloghi storici delimitati; esclude l'output dei passaggi e i parametri |
| `inspectPhysicalRestore({project, stack, ...})` | Ispeziona una simulazione di ripristino fisico PostgreSQL e le relative prove registrate |

Vedere [Automazione Xec](./automation.md) per i limiti di esecuzione, la revisione delle versioni, l'annullamento e il ripristino dai guasti. Un passaggio `kind: "release"` trasporta un `PipelineReleaseTarget`: progetto registrato, stack, app, identità dell'artefatto produttore ed entry compilata relativa al pacchetto. Il proprietario residente verificato fornisce l'eseguibile. I record `PipelineReleaseExecution` per singolo tentativo mantengono le prove osservate dell'installazione e del proprietario separate dalla definizione salvata. Vedere [passaggi di rilascio fissati](./automation.md#execute-a-pinned-release). Un processo figlio non è una sandbox per codice agente non attendibile.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` è riservato agli amministratori (`admin`): acquisisce le dichiarazioni di bootstrap in processi figlio delimitati e salva in modo persistente l'ultimo snapshot riuscito. Restituisce `refreshed` e i `failures` per applicazione, mantenendo i metadati precedenti in caso di errore. Le operazioni per `viewer` `getTopology` e `getTopologyWorkspace` segnalano l'origine della dichiarazione, l'ora di acquisizione e gli avvisi di copertura senza importare il codice di bootstrap. Consulta [copertura delle dichiarazioni](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` è un'operazione esplicita per `viewer`. Confronta gli hash degli archivi conservati e i conteggi dei byte con il catalogo delle release, segnala gli entry point installati modificati e i metadati di build del framework, e non crea mai ricevute di avvio. La controparte sul nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accetta chiavi canoniche dell'inventario del proprietario e ammette lettori umani oltre alle identità di servizio autenticate del cluster. Entrambe sono in sola lettura, delimitate e assenti dal polling dello stato. Consulta [evidenza delle release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` è un'operazione per `viewer`. Restituisce verifiche dei prerequisiti con timestamp, modifiche pianificate e copertura esplicitamente non verificata senza effettuare provisioning né importare i bootstrap delle applicazioni. I nomi delle configurazioni importate si risolvono nello stesso ambito di runtime di Start; il report conserva i nomi pubblici di progetto e stack. I lettori concorrenti condividono un'ispezione in corso. Consulta [prontezza prima dell'avvio](./console.md#stacks).

Il registro dei progetti e degli stack espone controlli sulle release, operazioni sugli account, proprietà dell'infrastruttura e ricevute del ciclo di vita per nodo.

| Categoria di metodo | Metodi |
| ------------------- | ------ |
| Progetti | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| App e topologia di progetto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace di destinazione | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario degli stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo di vita | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Proprietà dell'infrastruttura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configurazione dell'host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Account dello stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arresto e ripristino del destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Instradamento e handoff del destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posizionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparazione della release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrazione e ripristino | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Distribuzione | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` e `migrateRelease` (solo `admin`) esaminano ed eseguono migrazioni locali preparate della release rispetto ai binding PostgreSQL conservati con registri per programma (rifiutate da `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (solo `admin`) associa contatori di tentativi del controller monouso per il dispatch ripristinabile della release, e `checkRelease`/`deployReviewedRelease` accettano `applicationChange` (`{ add }` oppure `{ returnOf }`) sotto `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
è riservato ad `admin`. Senza `review`, visualizza un'anteprima del ricaricamento del gateway sul working tree locale per una singola modifica `lua/*.lua` tra due commit Git distinti da 40 caratteri rispetto al checkout montato e al container preservato (`operation: 'reload'` oppure `'adopt'`). Passando `retainedStop` (l'UUID v4 in minuscolo dell'arresto `--keep-infrastructure` corrente completato su uno stack locale disabilitato), esamina un checkout gateway a freddo senza avviare le applicazioni (`savedStart: null`, `launch: 'separate-review-required'`). Passando il digest SHA-256 `review` da 64 caratteri restituito, applica quell'esatta transizione ed esegue l'audit di `project.infrastructure.reload-gateway` (includendo `retainedStop` quando presente) senza registrare percorsi locali, contenuti di file o osservazioni dei worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (entrambi riservati ad `admin`) coordinano il ripristino sottoposto a revisione dopo un caricamento diretto del gateway rifiutato. `reviewGatewayPreparation` verifica entrambi gli alberi delle applicazioni installate, il selettore diretto, la generazione servita e le evidenze del rifiuto sotto un lease dell'host, restituendo `{ gatewayReview }`. Passando `gatewayReview` a `retryPublishedApplications` viene eseguito un singolo nuovo tentativo solo statico senza reinstallare le applicazioni, modificare il selettore o ricaricare il gateway.

`updateProject({ name, path })` modifica il percorso registrato preservando il nome del progetto, la cronologia di registrazione, le impostazioni degli stack abilitati e il namespace del workspace. Il basename della directory non rappresenta una richiesta di rinomina. Arresta gli stack in esecuzione o in fase di avvio prima di spostare un progetto in un'altra directory di release. La configurazione viene ricaricata dal nuovo percorso all'avvio successivo. Un percorso rifiutato lascia invariata la registrazione. Usa una directory di release immutabile per gli aggiornamenti; un collegamento simbolico `current` mutabile può altrimenti creare discrepanze tra le definizioni dei processi e le identità dei pacchetti installati.

Ruoli: tutte le letture (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) richiedono `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` richiedono `operator`; il CRUD dei progetti (`addProject`, `updateProject`, `removeProject`) e il CRUD degli stack (`createStack`, `deleteStack`) richiedono `admin`. Anche le mutazioni di destinazione (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) richiedono `admin`. Esse salvano in modo persistente l'intento di destinazione, non una configurazione di distribuzione eseguibile. Consulta il [contratto del workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` condividono la stessa modalità booleana rigorosa. Omesso o impostato su `false`, rimuove i container dello stack dopo l'arresto delle applicazioni; `true` li conserva insieme alla loro proprietà. Stringhe, numeri e `null` non sono validi. La modalità fa parte del digest di revisione, del piano del nodo e del permesso firmato del cluster; cambiarla invalida la revisione. Una ricevuta di conservazione confermata registra `keepInfrastructure: true`, `keptContainers` e una lista `removedContainers` vuota. Il campo pubblico `stopOperation.keepInfrastructure` propaga la modalità selezionata tra i ricaricamenti della pagina e del backend. La conservazione preserva la selezione della release ma disabilita l'avvio automatico delle applicazioni, proprio come un arresto completo. Non aggiunge un percorso di esecuzione riservato agli amministratori né concede a un `viewer` il permesso di mutare stato.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD per segreti cifrati.

| Metodo | Effetto |
| ------ | ------- |
| `get({key})` | Decifra e legge un segreto |
| `set({key, value})` | Cifra e memorizza |
| `delete({key})` | Rimuove |
| `list()` | Elenca le chiavi (valori nascosti) |
| `generate({key, bytes?, encoding?})` | Genera e memorizza un segreto casuale senza restituirne il testo in chiaro |
| `copy({from, to})` | Copia un segreto tra chiavi del vault senza esporne il testo in chiaro |

Sempre protetto dal ruolo `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronizzazione dello stato tra daemon (service-to-service, usata in modalità cluster).

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Estrae i dati di sincronizzazione in sospeso |
| `issueAlertDrill()` | Accoda un incidente di test contrassegnato sul worker per il controller autenticato |
| `inspectAlertDrill(ticket)` | Legge le evidenze del worker per il ticket originale. Entrambi i metodi drill richiedono `service_role`. |
| `ackDrained({ids})` | Conferma ciò che il chiamante ha acquisito in modo durevole |
| `getSyncStatus()` | Stato attuale della sincronizzazione |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Legge una pagina delimitata di metriche storiche conservate; identità `admin` o di servizio |
| `acknowledgeReconciliation({proofs})` | Regola le evidenze conservate rispetto alle prove nel database vincolate al payload (solo identità di servizio) |

`drainBuffer` e `readUnverifiedMetrics` accettano amministratori e macchine autenticate. Solo `service_role` può confermare un batch svuotato o regolare le evidenze storiche. Gli amministratori ispezionano e riparano i record tramite `OmnitronNodes.reconcileNodeMetrics` sul controller. L'ispezione è l'impostazione predefinita. Passa `restore: true` per la riparazione. Il controller associa ogni batch alla propria connessione autenticata del nodo. Tutti i ruoli di lettura di Console e la macchina autenticata possono chiamare `getSyncStatus`.

La replica in produzione utilizza la connessione mesh autenticata del master per prelevare batch `drainBuffer` da ciascuno slave. Il master acquisisce un batch prima di chiamare `ackDrained`; le voci in sospeso rimangono disponibili per un nuovo tentativo fino alla conferma. Le voci rifiutate restano in sospeso. Le voci scartate definitivamente vengono registrate nei log come errori e confermate esplicitamente.

Ispeziona le voci in sospeso, l'ultima conferma, la raggiungibilità del nodo e i log della mesh durante la diagnosi della replica. Una lettura non disponibile equivale a uno stato sconosciuto, non a un backlog vuoto.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getSnapshot({ fresh?, section? }?)` | CPU dell'host, memoria, mount, interfacce esterne, container e daemon in esecuzione. Una lettura aggiornata attende una raccolta condivisa quando lo snapshot nella cache è scaduto; passa `{ fresh: true, section: 'disks' }` per ottenere un `DiskSnapshot` leggero. |

La webapp utilizza questo metodo per la scheda delle informazioni sull'host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metodo | Ruolo | Effetto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistiche del relay per lettori autorizzati e peer macchina sul master |
| `previewReset({ scope })` | `admin` | Anteprima delle dimensioni delle tabelle interessate (`TelemetryResetPreview`) ed emissione di un UUID di revisione monouso valido per 2 minuti |
| `resetHistory({ scope, review })` | `admin` | Verifica della revisione associata, troncamento delle tabelle selezionate e commit della ricevuta di audit `telemetry.reset` in un'unica transazione (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Ricerca del `TelemetryResetResult` sottoposto a commit (o `null`) dopo la perdita di una risposta di conferma |

I worker utilizzano il protocollo autenticato `OmnitronSync` per la replica di log e metriche; un controller conferma i dati sottoposti a commit (vedi [evidenze di replica](./cluster.md)).

Le operazioni di reset richiedono un controller PostgreSQL con archiviazione di audit abilitata (i worker/slave e i daemon solo SQLite le rifiutano). Ogni revisione è associata a `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) e identità del database/tabella (`oid` e `pg_relation_filenode`) del chiamante, scade dopo 120 secondi e viene consumata prima dell'inizio dell'esecuzione sul database.

I DTO condivisi e i type guard a runtime sono esportati da `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`. Vedi [`omnitron telemetry reset`](./cli.md#telemetry-reset) e [Ripristino della cronologia di telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

I controller, i worker e i daemon standalone segnalano la propria partecipazione. Un controller registrato segnala inoltre il proprio lease PostgreSQL.

| Metodo | Effetto |
| --- | --- |
| `getClusterState()` | Autorità, motivo, epoca durevole, freschezza del lease, leader osservato e conteggio dei peer |
| `stepDown()` | Declassamento locale e rilascio dell'epoca di questo controller |
| `isLeader()` | Indica se questo nodo detiene un lease fresco confermato |

Tutte le letture richiedono un ruolo viewer/operator/admin oppure un'identità di servizio del control plane. Lo step-down richiede un amministratore. I precedenti metodi anonimi di voto e heartbeat sono stati rimossi. L'osservazione di un lease non costituisce un fence per gli effetti remoti; vedi [coordinamento del cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Acquisizione e interrogazione di tracce distribuite.

| Metodo | Effetto |
| ------ | ------ |
| `ingestSpan(span)` | Invia un singolo span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Ottiene una singola traccia |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / intervallo temporale |
| `getServiceMap()` | Topologia derivata delle chiamate tra servizi |

## Riepilogo dei ruoli di autenticazione {#auth-role-recap}

| Ruolo        | Membri                            | Capacità tipica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Ispezione in sola lettura |
| `operator`  | `operator`, `admin`                | Ciclo di vita + scalatura |
| `admin`     | solo `admin`                       | Esecuzione arbitraria, automazione, SSH, arresto, segreti, modifiche ai ruoli |
| anonimo   | chiunque abbia accesso al socket          | `ping` ed endpoint pubblici di accesso/sessione |

Metodi dello stesso servizio possono richiedere ruoli diversi:
- `OmnitronAuth.signIn` è anonimo;
  `OmnitronAuth.getActiveSessions` richiede qualsiasi chiamante autenticato
  (`@Public({ auth: true })`), operando sull'identità del chiamante stesso
  — non è riservato ad admin.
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

Lo stesso codice funziona contro un daemon remoto sostituendo l'URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` esporta anche helper condivisi del control plane tra cui `isLostRpcAcknowledgement` (che distingue la perdita ambigua del trasporto dal rifiuto RPC confermato), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` e `projectStarterOptions`.

### Dichiarazioni di bootstrap solo richiesta — `defineRequestOnly` {#define-request-only}

Quando un artefatto di bootstrap sigillato deve accettare richieste su un offset di porta spostato differendo al contempo i task in background con effetti collaterali fino a una verifica esplicita, esporta la sua definizione con `defineRequestOnly(input, spec)` da `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Filtra i moduli esclusivamente in background privi di porte in ascolto o topologia esposta, applica `spec.portOffset` e sigilla gli hook del ciclo di vita in modo che i lettori di metadati e i normali proprietari di processo non possano avviare accidentalmente worker differiti.

## Anti-pattern {#anti-patterns}

- **Chiamare metodi mutanti sul piano TCP pubblico senza
  RBAC.** I metodi di livello operator modificano lo stato dell'applicazione — esponili solo
  dietro un'autenticazione adeguata.
- **Chiamate a lunga esecuzione su RPC.** Alcuni metodi (deploy, ripristino di
  backup) possono durare minuti — preferisci pattern fire-and-forget
  (avvia l'esecuzione; effettua il polling dello stato) rispetto a una RPC mantenuta aperta a lungo.
- **Inviare telemetria non autenticata al daemon.** I worker gestiti trattengono le voci di replica nel proprio outbox. Monitora la consegna tramite il nodo registrato e le relative ricevute di persistenza.
- **Trattare `OmnitronSync` come un'API pubblica.** È infrastruttura interna
  daemon-to-daemon. La sua struttura può cambiare tra una release e l'altra senza
  preavviso.

## Servizi di rilascio e audit {#release-and-audit-services}

`OmnitronRelease` fornisce `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Gli operatori possono usare `previewTests` per ispezionare una selezione di test alla
revisione del progetto richiesta prima di avviare una build. `prune` (solo admin) accetta uno
scope `project` opzionale, protegge le selezioni di stack attive (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, ed evidenze di worker o
consumer) insieme alla cronologia di audit, rifiuta il parametro legacy `apply: true` e richiede
il digest `review` esadecimale a 64 caratteri restituito dalla relativa anteprima prima di eliminare gli artefatti. L'esecuzione della build e lo stato degli artefatti sono separati dalla cronologia dei deployment. Vedi [Release e verifica](./releases.md) per il flusso di lavoro.

`OmnitronAudit` espone `available` e `list`, entrambi riservati agli amministratori.
Verifica la disponibilità prima di interpretare un risultato vuoto come prova che non sia avvenuta alcuna
operazione. La traccia di audit registra chi ha richiesto modifiche al control plane
e i relativi esiti.

## Amministrazione della Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Vedi [Accesso alla Console](./access.md) per transazioni, audit e revoca.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Vedi [Workspace SSH](./terminal.md) per ownership, verifica dell'host e I/O binario delimitato. Entrambi i servizi sono registrati su un master; non sono API di gestione utenti dell'applicazione.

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

| File | ID servizio | Metodi | Controllo ruolo |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessione umana attiva / CLI locale attendibile |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identità di servizio mesh autenticata |

`OmnitronFiles` è l'API per amministratori esclusivamente sul master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Ogni chiamata rivalida l'autorità umana; le mutazioni e le letture di contenuto richiedono un intento di audit.

`OmnitronFileNode.invoke` viene eseguito su ciascun nodo e accetta il protocollo file tipizzato v1 esclusivamente per peer di servizio del control plane autenticati. Implementa l'accesso al sistema operativo, lo staging privato e le ricevute di scrittura durevoli. Non è un proxy RPC per browser o applicazioni. Vedi [Workspace file](./files.md).


Le operazioni del destinatario di arresto, ripresa, instradamento e passaggio di consegne in `OmnitronProject` accettano esclusivamente una credenziale macchina autenticata.
`stopStack` e `resumeInstalledStack` le coordinano per conto di un operatore.
I nodi verificano l'ownership e l'ammissione prima di applicare un effetto. Le loro ricevute durevoli sono disponibili per il controller dopo un'interruzione del trasporto.

`OmnitronProject` coordina inoltre le migrazioni PostgreSQL additive revisionate
tramite sei metodi (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando il fencing del writer
e la persistenza durevole degli esiti al servizio locale indipendente su
Unix socket del destinatario `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
da `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` espone inoltre
`markNotificationsRead` (e `inboxFor` su `notifications`) insieme a
`OmnitronAlerts.markNotificationsRead` per sincronizzare le ricevute di lettura della casella privata
su Netron (`daemon.inbox_changed`). Le mutazioni dei container su
`OmnitronInfra` accettano `ManagedContainerTarget` (`expectedContainerId`) affinché un'azione
obsoleta non possa agire su un container ricreato. Vedi
[Migrazioni PostgreSQL additive revisionate](./migrations.md#reviewed-additive-postgres-migrations).

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — il servizio `OmnitronDaemon` + modello di autenticazione
- [Architettura](./architecture.md) — dove risiedono questi servizi
- [CLI](./cli.md) — la maggior parte dei comandi mappa direttamente a un metodo qui
- [Console](./console.md) — la webapp utilizza gli stessi servizi
