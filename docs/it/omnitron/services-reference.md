---
sidebar_position: 6
id: "it/omnitron/services-reference"
slug: "/it/docs/omnitron/services-reference"
title: "Riferimento dei servizi"
description: "Ogni servizio RPC esposto dal daemon — nomi, metodi, ruoli."
locale: "it"
canonicalId: "omnitron/services-reference"
canonicalSha256: "9f3f638794cce52e"
---

# Riferimento dei servizi {#services-reference}

Consulta l'ID del servizio e il numero di metodi pubblici per il [sorgente indicizzato](../reference/api-index.mdx) riportato di seguito. I ruoli, le restrizioni di trasporto e i moduli abilitati determinano quali chiamate può effettuare un client. Un amministratore locale e un peer registrato utilizzano servizi diversi per esaminare il trasferimento di un flusso. [Autenticazione del daemon](./daemon.md#auth-flow)

Verifica nuovamente questa pagina dalla root del repository del sito web, sostituendo il percorso di esempio
con il tuo checkout separato del sorgente di Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Il controllo legge ciascuna classe di servizio e i rispettivi metodi `@Public` dal daemon e dal servizio di health importato da Titan, quindi li confronta con la tabella. Consulta le
[istruzioni per il checkout del sorgente](../community/contributing.md#work-on-the-documentation).

## Indice rapido {#quick-index}

| File | ID servizio (Netron) | Metodi | Controllo ruolo (tipico) |
| ---- | -------------------- | ------ | ------------------------ |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lettura del control plane (stato); admin Unix locale (indirizzo di controllo e pubblicazione di Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permessi effettivi) + admin (account) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessione umana attiva / CLI locale attendibile |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lettura + proprie ricevute di lettura) + operator (modifica) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticati) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lettura) + admin (modifica) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (storico) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (iscrizione, disiscrizione, statistiche) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Letture per viewer e modifiche all'inventario per operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Gli operator visualizzano l'anteprima dei grafi e inviano proposte di stanza. Gli amministratori gestiscono attivazioni, consegne e ricevute di lettura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L'amministratore prepara, invita, revoca, consegna e verifica la ricevuta del controller ricevente. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identità di servizio registrata e ammissione al trasferimento per probe tra peer e ricevuta. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventario per viewer, controllo container per operator, azioni riservate su host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer per query sui log e statistiche, `service_role` per `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventario per viewer, operazioni sui bundle per operator, riparazioni per admin, esercitazioni e transizioni di sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Ogni operazione verifica la propria identità registrata, la firma o la prova specifica della cerimonia. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessione umana attiva / CLI locale attendibile |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Letture e revisioni per viewer, avvii/arresti per operator; l'amministratore gestisce registrazioni, ricaricamenti del gateway locale, migrazioni PostgreSQL additive sottoposte a revisione e protocollo dei destinatari con credenziali macchina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario per viewer, anteprima dei test per operator, log, build e attestazione, pruning e override per admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Amministratore dell'istanza tramite il socket Unix locale privato. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Azioni di stanza per operator, strumenti con ambito di turno e adattatori connessi localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Letture del control plane, riparazioni riservate e operazioni di esercitazione riservate alle macchine |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Statistiche di relay autenticate |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lettura); operator/admin (ingestione) |

La partecipazione al cluster è esposta su controller, worker e daemon standalone:

| File | ID servizio (Netron) | Metodi | Controllo ruolo |
| ---- | -------------------- | ------ | --------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | letture autenticate e step-down dell'amministratore |

In aggiunta al supervisore principale:

| File | ID servizio | Metodi | Controllo ruolo |
| ---- | ----------- | ------ | --------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — vedere [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Il daemon espone la propria facciata delle metriche protetta da ruoli e importa il servizio di health di Titan:

| File | ID servizio | Metodi | Controllo ruolo |
| ---- | ----------- | ------ | --------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Letture per viewer/control plane (incluso `getStorageStatus`); `flush` per operator/control plane; `cleanup` ed `evictApp` per admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` pubblici, 5 metodi dettagliati richiedono l'accesso in lettura al control plane |

`OmnitronMetrics` richiede l'autorizzazione per ogni metodo. Usa `omnitron doctor` per verificare quali metodi diagnostici un determinato daemon espone a una connessione non autenticata. L'esposizione rilevata viene segnalata come `auth.anonymous-surface`.

## Convenzione di denominazione {#naming-convention}

La maggior parte degli ID di servizio utilizza la forma PascalCase `Omnitron<Subsystem>` senza
suffisso di versione. `Health@1.0.0` fa eccezione e non verrà
rinominato: l'ID utilizza la forma versionata propria di Netron, dichiarata da
`@omnitron-dev/titan-health` per ogni applicazione che importa il
modulo, quindi non spetta a omnitron modificarlo. Esegui la query includendo il
suffisso.

## Cosa elenca `availableServices` {#what-availableservices-lists}

Quando una `query_interface` fallisce, il daemon registra nei log gli ID di cui dispone.
Tale elenco è un **sovrainsieme** di questa pagina: le applicazioni gestite registrano
i propri servizi nello stesso registro di Netron. Un'applicazione può
registrare `TransformWorker` insieme ai servizi propri del daemon.
La presenza di un nome in quell'elenco non dimostra che sia un servizio del daemon, così come la sua assenza
da questa pagina non indica una lacuna.

Interroga i servizi tramite il meccanismo di interfaccia standard di Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI e la webapp fanno esattamente questo sotto il cofano. Le interfacce client tipizzate
sono pubblicate dal subpath `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); gli altri servizi possono essere interrogati
senza tipi tramite `queryInterface(serviceId)`.

## Riepilogo per servizio {#per-service-summary}

Ciascuna sottosezione elenca i metodi che puoi chiamare direttamente. Per i tipi completi
di parametri e valori di ritorno, fai riferimento a `src/services/<name>.rpc-service.ts`
e ai tipi in `src/shared/dto/` che importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regole di avviso + consegna per soglie definite dall'operator (una metrica
supera un valore, un'app è andata in crash N volte, ecc.).

| Metodo | Effetto |
| ------ | ------- |
| `getRules()` | Tutte le regole di avviso |
| `createRule(...)` | Definisce una nuova regola |
| `updateRule({id, expectedRevision?, ...})` | Applica una patch a una regola (il parametro opzionale `expectedRevision` protegge dalle modifiche concorrenti) |
| `deleteRule({id, expectedRevision?})` | Rimuove una regola (`AlertRuleTarget` con `expectedRevision` opzionale) |
| `getEvents({ruleId?, status?, limit?})` | Eventi di avviso attivati |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Contrassegna come confermato |
| `getActiveAlerts({limit?, inboxFor?})` | Avvisi attualmente attivi e irrisolti (passa `inboxFor` per proiettare lo stato di lettura per utente) |
| `markNotificationsRead({inboxFor, ids})` | Persiste le ricevute di lettura della casella di avvisi per utente (`viewer`+) |
| `getSummary()` | Conteggi aggregati (aperti / confermati / risolti) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticazione utente, gestione delle sessioni, emissione di JWT.

| Metodo | Effetto |
| ------ | ------- |
| `signIn(credentials)` | Avvia una sessione; restituisce JWT + ID sessione |
| `validateToken({token})` | Verifica un JWT; restituisce i claim |
| `validateSession({sessionId})` | Verifica un ID sessione |
| `refreshSession({sessionId})` | Rinnova la scadenza della sessione |
| `signOut({sessionId})` | Chiude la sessione |
| `getActiveSessions()` | Elenca le sessioni attive del chiamante |
| `changePassword({oldPassword, newPassword})` | Cambio password self-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` sono tutti `allowAnonymous` (l'ID sessione / il token costituisce la
credenziale). `getActiveSessions` e `changePassword` sono
`@Public({ auth: true })` — accessibili a qualsiasi chiamante autenticato, che opera sulla
propria identità (non riservati ad admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, ripristino e pianificazione dei database.

| Metodo | Effetto |
| ------ | ------- |
| `createBackup({database, compress?, operationId?})` | Backup una tantum di un singolo database |
| `createArtifactBackup({project, stack, kind, bucket?})` | Acquisisce `storage-objects` (bucket esplicito) o `tor-keys` di uno stack |
| `createAllBackups(...)` | Esegue il backup di ogni database registrato |
| `createFullBackup(...)` | Backup completo che include lo stato non relativo al database |
| `listBackups({database?})` | Elenca i backup disponibili |
| `restoreBackup({backupId, operationId?})` | Ripristina da un backup |
| `deleteBackup({backupId})` | Elimina un file di backup |
| `setSchedule({database, cron})` | Configura backup ricorrenti |
| `getSchedule({database})` | Legge la pianificazione corrente |
| `listSchedules()` | Tutte le pianificazioni configurate |
| `getBackupStatus()` | Budget effettivo di trasferimento dei database, esiti delle pianificazioni, prossime esecuzioni e copertura degli stack |
| `removeSchedule({database})` | Rimuove una pianificazione |
| `listOperations()` | Ricevute di backup e ripristino in sospeso, inclusi i backup con esito sconosciuto revisionati |
| `getOperation({id})` | Legge una ricevuta di operazione conservata, oppure `null` se assente |
| `cancelOperation({id, revision})` | Richiede l'annullamento della revisione esatta dell'operazione esaminata |
| `reconcileOperation({id, revision})` | Ispeziona le evidenze di esecuzione conservate dopo la perdita della titolarità del backend; non riesegue mai l'effetto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisione di un amministratore di consentire un nuovo backup preservando al contempo l'esito sconosciuto e la restrizione al ripristino; disponibile dalla 0.4.13 |

Guidato dai comandi `omnitron backup`. Le letture (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) richiedono il ruolo
`viewer`; ogni modifica richiede `admin`.

Un ID operazione identifica un singolo tentativo;
riutilizzarlo non esegue nuovamente il backup o il ripristino. Leggi la ricevuta più recente
prima di procedere con l'annullamento o la riconciliazione: una revisione modificata viene rifiutata. L'annullamento
può restituire `cancelling` o `unknown` finché il completamento non è confermato e non
annulla le scritture su database già applicate da un ripristino. La riconciliazione osserva la
risorsa di esecuzione registrata; non può dedurre il successo dall'assenza di un processo né
rieseguire un'operazione non confermata. La revisione amministrativa registra l'attore autenticato
e la revisione esatta; non certifica un archivio né arresta un executor. Consulta la sezione dedicata alla
[revisione dei backup con esito sconosciuto](./cli.md#backup-unknown-review) per l'ammissione online/offline
e il requisito di runtime compatibile.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accesso di compatibilità ai record delle operazioni legacy per singola app.

| Metodo | Effetto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rifiuta: usa il workflow di deploy di release/stack |
| `rollback({app, deployedBy?})` | Rifiuta prima di qualsiasi mutazione; seleziona la release precedente tramite il workflow dello stack |
| `getHistory({app?, limit?})` | Record delle operazioni legacy conservati; le etichette non costituiscono prova degli artefatti |
| `listDeployableApps()` | Elenco vuoto: non è installato alcun esecutore di artefatti per singola app |

Le etichette storiche delle strategie vengono conservate come richieste registrate, non come prova di un rollout implementato.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Rilevamento dei target gestiti da Omnitron su Docker e SSH.

| Metodo | Effetto |
| ------ | ------ |
| `discoverContainers()` | Scansiona Docker locale |
| `discoverNodes({hosts})` | Scansiona via SSH gli host indicati |
| `scanAll()` | Scansione combinata |

Usato da `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus di eventi cross-processo su Netron. La webapp si sottoscrive qui per
gli aggiornamenti live dell'interfaccia utente.

| Metodo | Effetto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un sottoscrittore; restituisce `subscriberId` |
| `unsubscribe()` | Rimuove la sottoscrizione associata alla connessione chiamante |
| `getStats()` | Conteggio dei sottoscrittori |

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

Operazioni di flotta cross-nodo: registrazione dei nodi, drain, impostazione dei ruoli.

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
richiedono `operator`. Lo scheduler registra la liveness locale rispetto alla propria registrazione.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Probe di salute attivi — esegue controlli HTTP / TCP / DB su richiesta.

| Metodo | Effetto |
| ------ | ------ |
| `checkApp({appName, port?})` | Verifica una singola app |
| `checkApps()` | Verifica tutte le app |
| `checkInfrastructure()` | Verifica Postgres / Redis / ecc. |
| `checkAll()` | Report completo sullo stato della piattaforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario dell'infrastruttura provisionata, controllo dei container e ingress di proprietà dell'host.

| Metodo | Effetto |
| ------ | ------ |
| `getState()` | Stato completo dell'infrastruttura (container, env, reti) |
| `listContainers()` | Tutti i container gestiti |
| `getConnectionInfo({service})` | Host / porta / credenziali risolti per un servizio logico |
| `getContainerLogs({container, tail?})` | Mostra le ultime righe dei log di un container |
| `startContainer({container})` | Avvia un container gestito |
| `stopContainer({container})` | Arresta un container gestito |
| `removeContainer({container})` | Rimuove un container gestito |
| `reviewStack` | Ispeziona un'infrastruttura di stack esistente per la conservazione senza riconciliarla |
| `provisionStack` / `inspectHostServices` | Riconcilia o ispeziona l'infrastruttura sull'host di esecuzione |
| `observeHostStartup` | Esegue il polling di unità host selezionate senza leggere righe di comando, log o credenziali |
| `selectGatewayModule` | Verifica e seleziona il modulo Lua revisionato su un gateway mantenuto durante l'arresto del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la proprietà dell'ingress o legge lo stato configurato/osservato |
| `checkHostIngress` / `validateHostIngress` | Ispeziona la modifica proposta e valida gli input di pubblicazione |
| `applyHostIngress` / `removeHostIngress` | Pubblica o rimuove l'ingress di un proprietario con controlli sulla generazione |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Ripristina un proprietario o annulla un subentro usando la generazione attesa |
| `recoverHostIngress` | Ripristina una pubblicazione dell'ingress interrotta |

I viewer possono leggere l'inventario e i log. L'avvio, l'arresto e la rimozione dei container
richiedono un operatore o un amministratore. I dettagli di connessione, il provisioning, l'ispezione
dell'host e la selezione del gateway ammettono operatori, amministratori e macchine autenticate.
La configurazione dell'ingress, il rollback del subentro e il ripristino richiedono `admin`
o `service_role`. Una credenziale di servizio concede esclusivamente i metodi che la ammettono.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrazione Kubernetes.

| Metodo | Effetto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Elenca i pod |
| `getPod({name, namespace?})` | Singolo pod |
| `deletePod({name, namespace?})` | Elimina il pod |
| `getPodLogs({name, namespace?, tail?})` | Mostra le ultime righe dei log |
| `listDeployments({namespace?})` | Elenca i deployment |
| `scaleDeployment({name, replicas, namespace?})` | Scala |
| `restartDeployment({name, namespace?})` | Riavvio rolling |
| `listServices({namespace?})` | Elenca i servizi |
| `execInPod({pod, command, namespace?})` | Esegue un comando nel pod |

Pilotato da `omnitron k8s ...`. Ogni metodo richiede `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Interrogazione e streaming dei log.

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra i log |
| `getLogStats()` | Dimensione dei log per singola app + statistiche di rotazione |
| `getIngestionStats()` | Totali acquisiti / scartati e profondità del buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ultime `tail` voci, dalla più vecchia alla più recente (predefinito 100) |

`omnitron logs` chiama `queryLogs` o `streamLogs`. Nota che il
filtro full-text è `search`, non `grep`, e `streamLogs` è un
polling — restituisce una pagina che termina al momento attuale, non mantiene
aperta una sottoscrizione.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` per controllare una macchina registrata, ispezionarne la cronologia dello stato di salute o gestirne il software. Consulta [Distribuzione e ripristino Linux](./cluster.md#linux-system-delivery) per l'ordine delle operazioni.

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
| Ripristino stage passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Distribuzione e attivazione del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aggiornamenti | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout del backend gestito | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Include il meccanismo della barra di uptime che la webapp utilizza per disegnare
le barre di disponibilità verdi/gialle/rosse.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automazione Xec e shell, condivisa da Console, CLI e MCP locale. Da Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e gli ID di esecuzione stabili generati dal chiamante condividono un unico contratto di esecuzione durevole. Tutti i metodi richiedono `admin`; una sessione umana viene rivalidata al confine del servizio. Le mutazioni devono registrare un intento di audit prima di avere effetto.

| Metodo | Effetto |
| ------ | ------ |
| `createPipeline(definition)` | Definisce una pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Sostituisce condizionalmente la definizione revisionata, preservandone l'ID e la cronologia delle esecuzioni |
| `getPipeline({id})` | Legge una pipeline, la sua revisione e la capacità di aggiornamento condizionale |
| `listPipelines()` | Elenca tutte le definizioni registrate |
| `listWorkspace({project, stack?, limit?})` | Restituisce le definizioni e i riepiloghi storici delle esecuzioni per il workspace selezionato. Le definizioni usano i loro target correnti e le esecuzioni usano i target registrati all'ammissione. |
| `deletePipeline({id})` | Rimuove una pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Rende persistente una richiesta stabile senza eseguirla |
| `startRun({runId, expectedDigest, params?})` | Acquisisce una sola volta la richiesta revisionata, oppure recupera la ricevuta esistente |
| `resumeRun({runId, expectedDigest, params?})` | Riprende dal checkpoint revisionato, preservando il lavoro completato e bloccando gli effetti incerti |
| `reconcileRun({runId})` | Ispeziona le ricevute di avvio remoto senza invio, conservando la convergenza del target o l'esito sconosciuto |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e avvia attraverso lo stesso contratto con ID di esecuzione stabile |
| `cancelRun({runId})` | Richiede l'annullamento e attende l'esecuzione posseduta |
| `getRunStatus({runId})` | Singola esecuzione con output per step limitato e diagnostica |
| `listRuns({pipelineId?, limit?})` | Riepiloghi storici limitati; esclude l'output degli step e i parametri |

Consulta [Automazione Xec](./automation.md) per i limiti di esecuzione, la revisione delle modifiche, l'annullamento e il ripristino dai guasti. Uno step `kind: "release"` trasporta un `PipelineReleaseTarget`: progetto registrato, stack, app, identità dell'artefatto produttore ed entry compilato relativo al pacchetto. Il proprietario residente verificato fornisce l'eseguibile. I record `PipelineReleaseExecution` per singolo tentativo mantengono l'evidenza dell'installazione osservata e del proprietario separata dalla definizione salvata. Consulta [step di release bloccati](./automation.md#execute-a-pinned-release). Un processo figlio non è una sandbox per codice di agenti non attendibili.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` è riservato agli amministratori: acquisisce le dichiarazioni di bootstrap in processi figlio delimitati e persiste l'ultimo snapshot riuscito. Restituisce `refreshed` e `failures` per applicazione, mantenendo i metadati precedenti in caso di errore. Le operazioni per `viewer` `getTopology` e `getTopologyWorkspace` riportano l'origine della dichiarazione, l'orario di acquisizione e gli avvisi di copertura senza importare il codice di bootstrap. Vedi [copertura delle dichiarazioni](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` è un'operazione esplicita per `viewer`. Confronta gli hash e i conteggi di byte degli archivi conservati con il catalogo delle release, segnala gli entry point installati modificati e i metadati di build del framework e non crea mai ricevute di avvio. Il suo equivalente sul nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accetta chiavi canoniche dell'inventario dell'owner e ammette lettori umani oltre alle identità di servizio autenticate del cluster. Entrambe sono operazioni di sola lettura, delimitate e assenti dal polling di stato. Vedi [evidenze di release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` è un'operazione per `viewer`. Restituisce controlli dei prerequisiti con timestamp, modifiche pianificate e copertura esplicita non verificata senza effettuare il provisioning né importare i bootstrap delle applicazioni. I nomi di configurazione importati si risolvono nello stesso ambito di runtime dell'operazione Start; il report mantiene i nomi pubblici del progetto e dello stack. I lettori concorrenti condividono un'ispezione in corso. Vedi [idoneità prima dell'avvio](./console.md#stacks).

Il registro di progetti e stack espone controlli di release, operazioni sugli account, ownership dell'infrastruttura e ricevute del ciclo di vita per singolo nodo.

| Categoria di metodo | Metodi |
| ------------------- | ------ |
| Progetti | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| App e topologia del progetto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace di destinazione | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario degli stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo di vita | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Ownership dell'infrastruttura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configurazione dell'host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Account dello stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arresto e ripresa sul destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing e handoff sul destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posizionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparazione delle release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrazione e ripristino | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` è riservato agli amministratori. Senza `review`, genera un'anteprima di ricaricamento locale del gateway dal working tree per una singola modifica a `lua/*.lua` tra due commit Git distinti a 40 caratteri rispetto al checkout montato e al container preservato (`operation: 'reload'` o `'adopt'`). Passando il digest SHA-256 a 64 caratteri `review` restituito viene applicata esattamente quella transizione e registrato l'audit `project.infrastructure.reload-gateway` senza memorizzare percorsi locali, contenuti dei file o osservazioni dei worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (entrambi riservati agli amministratori) coordinano il ripristino revisionato dopo il rifiuto di un upload diretto al gateway. `reviewGatewayPreparation` verifica entrambi gli alberi delle applicazioni installate, il selettore diretto, la generazione servita e le evidenze del rifiuto sotto un lease dell'host, restituendo `{ gatewayReview }`. Passando `gatewayReview` a `retryPublishedApplications` viene eseguito un singolo tentativo solo statico senza reinstallare le applicazioni, modificare il selettore o ricaricare il gateway.

`updateProject({ name, path })` modifica la posizione registrata preservando il nome del progetto, la cronologia di registrazione, le impostazioni degli stack abilitati e il namespace del workspace. Il basename della directory non costituisce una richiesta di rinomina. Arresta gli stack in esecuzione o in fase di avvio prima di spostare un progetto in un'altra directory di release. La configurazione viene ricaricata dal nuovo percorso all'avvio successivo. Un percorso rifiutato lascia invariata la registrazione. Usa una directory di release immutabile per gli aggiornamenti; un symlink `current` mutabile può altrimenti causare discrepanze tra le definizioni dei processi e le identità dei pacchetti installati.

Ruoli: tutte le letture (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) richiedono `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` richiedono `operator`; il CRUD dei progetti (`addProject`, `updateProject`, `removeProject`) e il CRUD degli stack (`createStack`, `deleteStack`) richiedono `admin`. Anche le mutazioni del target (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) richiedono `admin`. Esse persistono l'intento di destinazione, non una configurazione di deployment eseguibile. Vedi il [contratto del workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` condividono la stessa modalità booleana rigorosa. Se omesso o impostato a `false`, i container dello stack vengono rimossi dopo l'arresto delle applicazioni; `true` li mantiene insieme alla relativa ownership. Stringhe, numeri e `null` non sono validi. La modalità fa parte del digest di revisione, del piano del nodo e del permesso firmato del cluster; cambiarla invalida la revisione. Una ricevuta di mantenimento confermata registra `keepInfrastructure: true`, `keptContainers` e un elenco `removedContainers` vuoto. Il campo pubblico `stopOperation.keepInfrastructure` propaga la modalità selezionata attraverso i ricaricamenti della pagina e del backend. Il mantenimento preserva la selezione della release ma disabilita l'avvio automatico delle applicazioni, esattamente come un arresto completo. Non aggiunge un percorso di esecuzione riservato agli amministratori né concede a un `viewer` il permesso di eseguire mutazioni.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD dei segreti cifrati.

| Metodo | Effetto |
| ------ | ------- |
| `get({key})` | Decifra e legge un segreto |
| `set({key, value})` | Cifra e archivia |
| `delete({key})` | Rimuove |
| `list()` | Elenca le chiavi (valori nascosti) |

Sempre protetto dal ruolo `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronizzazione dello stato cross-daemon (service-to-service, usata in modalità cluster).

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Preleva i dati di sincronizzazione in sospeso |
| `issueAlertDrill()` | Accoda un incidente di test contrassegnato sul worker per il controller autenticato |
| `inspectAlertDrill(ticket)` | Legge le evidenze del worker per il ticket originale. Entrambi i metodi drill richiedono `service_role`. |
| `ackDrained({ids})` | Conferma ciò che il chiamante ha acquisito in modo durevole |
| `getSyncStatus()` | Stato corrente della sincronizzazione |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Legge una pagina delimitata di metriche storiche conservate; richiede `admin` o identità di servizio |
| `acknowledgeReconciliation({proofs})` | Regolarizza le evidenze conservate rispetto alle prove nel database legate al payload (solo identità di servizio) |

`drainBuffer` e `readUnverifiedMetrics` accettano amministratori e macchine autenticate. Solo `service_role` può confermare un batch svuotato o regolarizzare evidenze storiche. Gli amministratori ispezionano e riparano i record tramite `OmnitronNodes.reconcileNodeMetrics` sul controller. L'ispezione è il comportamento predefinito. Passa `restore: true` per la riparazione. Il controller associa ogni batch alla propria connessione autenticata del nodo. Tutti i ruoli di lettura della Console e la macchina autenticata possono chiamare `getSyncStatus`.

La replica in produzione utilizza la connessione mesh autenticata del master per prelevare batch tramite `drainBuffer` da ciascuno slave. Il master acquisisce un batch prima di chiamare `ackDrained`; le voci in sospeso restano disponibili per nuovi tentativi finché non vengono confermate. Le voci rifiutate restano in sospeso. Le voci scartate definitivamente vengono registrate come errori nei log e confermate esplicitamente.

Ispeziona le voci in sospeso, l'ultima conferma, la raggiungibilità dei nodi e i log della mesh durante la diagnosi della replica. Una lettura non disponibile equivale a uno stato sconosciuto, non a un backlog vuoto.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getSnapshot({ fresh? }?)` | CPU, memoria, mount, interfacce esterne, container e daemon in esecuzione sull'host. Una lettura `fresh` attende una raccolta condivisa quando lo snapshot in cache è scaduto. |

La webapp usa questo metodo per la scheda delle informazioni sull'host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` restituisce le statistiche di relay ai lettori autorizzati e ai peer macchina sul master. I worker usano il protocollo autenticato `OmnitronSync` per la replica di log e metriche. Un controller conferma i dati committati. Vedi [evidenze di replica](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, worker e daemon standalone segnalano la propria partecipazione. Un controller registrato segnala inoltre il proprio lease PostgreSQL.

| Metodo | Effetto |
| --- | --- |
| `getClusterState()` | Autorità, motivo, epoca durevole, freschezza del lease, leader osservato e numero di peer |
| `stepDown()` | Esegue il demote locale e rilascia l'epoca di questo controller |
| `isLeader()` | Indica se questo nodo detiene un lease fresco confermato |

Tutte le letture richiedono `viewer`/`operator`/`admin` oppure un'identità di servizio del control plane. Lo step-down richiede un amministratore. I precedenti metodi anonimi di voto e heartbeat sono stati rimossi. L'osservazione di un lease non costituisce un fence per effetti remoti; vedi [coordinamento del cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Acquisizione e interrogazione delle tracce distribuite.

| Metodo | Effetto |
| ------ | ------- |
| `ingestSpan(span)` | Invia un singolo span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Una traccia |
| `queryTraces(filter)` | Filtra per servizio / durata / stato / intervallo temporale |
| `getServiceMap()` | Topologia derivata delle chiamate tra servizi |

## Riepilogo dei ruoli di autorizzazione {#auth-role-recap}

| Ruolo       | Membri                             | Capacità tipica |
| ----------- | ---------------------------------- | --------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Ispezione in sola lettura |
| `operator`  | `operator`, `admin`                | Ciclo di vita + scaling |
| `admin`     | solo `admin`                       | Esecuzione arbitraria, automazione, SSH, arresto, segreti, modifiche di ruolo |
| anonimo     | chiunque abbia accesso al socket   | `ping` ed endpoint pubblici di accesso/sessione |

I metodi dello stesso servizio possono variare per ruolo:
- `OmnitronAuth.signIn` è anonimo;
  `OmnitronAuth.getActiveSessions` richiede qualsiasi chiamante autenticato
  (`@Public({ auth: true })`), operando sull'identità del chiamante stesso
  — non è limitato ad `admin`.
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

Lo stesso codice funziona con un daemon remoto semplicemente sostituendo l'URL
(`tcp://server:9700`).

### Dichiarazioni di bootstrap solo-richiesta — `defineRequestOnly` {#define-request-only}

Quando un artefatto di bootstrap sigillato deve accettare richieste su un offset di porta traslato,
rimandando i task in background con effetti collaterali fino a una verifica esplicita,
esporta la sua definizione con `defineRequestOnly(input, spec)` da
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Esso
filtra i moduli solo-background privi di porte in ascolto o topologia esposta,
applica `spec.portOffset` e sigilla gli hook del ciclo di vita in modo che i lettori di metadati e
i normali proprietari dei processi non possano avviare accidentalmente i worker differiti.

## Anti-pattern {#anti-patterns}

- **Chiamare metodi mutanti sul piano TCP pubblico senza
  RBAC.** I metodi a livello di operatore modificano lo stato dell'app: esponili solo
  dietro un'autenticazione adeguata.
- **Chiamate a lunga esecuzione su RPC.** Alcuni metodi (deploy, ripristino
  di backup) possono richiedere minuti: preferisci pattern fire-and-forget
  (avvia l'esecuzione e fai polling dello stato) anziché una RPC mantenuta aperta a lungo.
- **Inviare telemetria non autenticata al daemon.** I worker gestiti mantengono le voci di replica nella propria outbox. Monitora la consegna tramite il nodo registrato e le relative ricevute di persistenza.
- **Trattare `OmnitronSync` come un'API pubblica.** È un meccanismo interno
  daemon-to-daemon. La struttura può cambiare tra una release e l'altra senza
  preavviso.

## Servizi di release e audit {#release-and-audit-services}

`OmnitronRelease` fornisce `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Gli operatori possono usare `previewTests` per ispezionare una selezione di test alla
revisione del progetto richiesta prima di avviare una build. L'esecuzione della build e lo stato dell'artefatto sono separati dalla cronologia dei
deployment. Consulta [Release e verifica](./releases.md) per il flusso di lavoro.

`OmnitronAudit` espone `available` e `list`, entrambi riservati agli amministratori.
Verifica la disponibilità prima di interpretare un risultato vuoto come prova che non sia
avvenuta alcuna operazione. Il registro di audit registra chi ha richiesto modifiche al control plane
e i relativi esiti.

## Amministrazione della Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Accesso alla Console](./access.md) per transazioni, audit e revoca.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Workspace SSH](./terminal.md) per proprietà, verifica dell'host e I/O binario delimitato. Entrambi i servizi sono registrati su un master; non sono API per la gestione degli utenti dell'applicazione.


## Servizi del workspace file {#file-workspace-services}

| File | ID servizio | Metodi | Controllo ruolo |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessione umana attiva / CLI locale attendibile |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identità di servizio mesh autenticata |

`OmnitronFiles` è l'API di amministrazione disponibile solo sul master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Ogni chiamata rivalida l'autorità umana; le mutazioni e le letture di contenuto richiedono un intento di audit.

`OmnitronFileNode.invoke` viene eseguito su ciascun nodo e accetta il protocollo file tipizzato v1 solo per peer di servizio autenticati del control plane. Implementa l'accesso al sistema operativo, lo staging privato e ricevute di scrittura durevoli. Non è un proxy RPC per browser o applicazioni. Consulta [Workspace file](./files.md).


Le operazioni del destinatario per arresto, ripresa, routing e handoff in `OmnitronProject` accettano esclusivamente una credenziale macchina autenticata.
`stopStack` e `resumeInstalledStack` le coordinano per conto di un operatore.
I nodi verificano proprietà e ammissione prima di applicare un effetto. Le loro ricevute
durevoli sono disponibili al controller dopo un'interruzione del trasporto.

`OmnitronProject` coordina inoltre le migrazioni PostgreSQL additive sottoposte a revisione
attraverso sei metodi (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando il writer
fencing e la persistenza durevole degli esiti al servizio locale indipendente su
socket Unix del destinatario `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
da `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` espone inoltre
`markNotificationsRead` (e `inboxFor` su `notifications`) insieme a
`OmnitronAlerts.markNotificationsRead` per sincronizzare le ricevute di lettura della casella
privata su Netron (`daemon.inbox_changed`). Le mutazioni dei container su
`OmnitronInfra` accettano `ManagedContainerTarget` (`expectedContainerId`) in modo che
un'azione obsoleta non possa agire su un container ricreato. Consulta
[Migrazioni PostgreSQL additive sottoposte a revisione](./migrations.md#reviewed-additive-postgres-migrations).

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — il servizio `OmnitronDaemon` + modello di autenticazione
- [Architettura](./architecture.md) — dove risiedono questi servizi
- [CLI](./cli.md) — la maggior parte dei comandi corrisponde direttamente a un metodo qui descritto
- [Console](./console.md) — l'app web utilizza gli stessi servizi
