---
sidebar_position: 6
id: "it/omnitron/services-reference"
slug: "/it/docs/omnitron/services-reference"
title: "Riferimento dei servizi"
description: "Tutti i servizi RPC esposti dal demone — nomi, metodi, ruoli."
locale: "it"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# Riferimento dei servizi {#services-reference}

Consulta di seguito l'ID del servizio e il numero di metodi pubblici per il [codice sorgente indicizzato](../reference/api-index.mdx). I ruoli, le restrizioni di trasporto e i moduli abilitati determinano quali chiamate può effettuare un client. Un amministratore locale e un peer registrato utilizzano servizi diversi per revisionare un trasferimento di flusso. [Autenticazione del demone](./daemon.md#auth-flow)

Verifica nuovamente questa pagina dalla root del repository del sito web, sostituendo il percorso di esempio con il tuo checkout del codice sorgente di Omni ottenuto separatamente:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

La verifica legge ogni classe di servizio e i rispettivi metodi `@Public` dal demone e dal servizio di health Titan importato, quindi li confronta con la tabella. Consulta le [istruzioni per il checkout del codice sorgente](../community/contributing.md#work-on-the-documentation).

## Indice rapido {#quick-index}

| File | ID servizio (Netron) | Metodi | Controllo ruoli (tipico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lettura control-plane (status); amministratore Unix locale (indirizzo di controllo e pubblicazione di Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permessi effettivi) + admin (account) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessione umana attiva / CLI locale affidabile |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (lettura) + operator (modifica) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticati) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lettura) + admin (modifica) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (cronologia) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Letture da viewer e modifiche all'inventario da operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Gli operator visualizzano l'anteprima dei grafi e inviano proposte nella room. Gli amministratori gestiscono attivazioni e consegne. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L'amministratore prepara, invita, revoca, consegna e verifica la ricevuta del controller destinatario. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identità del servizio registrato e ammissione al trasferimento per probe del peer e ricevuta. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventario da viewer, controllo container da operator, azioni limitate su host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer per query sui log e statistiche, `service_role` per `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventario da viewer, operazioni sui bundle da operator, riparazione da admin, simulazioni e transizioni di sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Ogni operazione verifica la propria identità registrata, firma o prova specifica della cerimonia. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessione umana attiva / CLI locale affidabile |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Letture e revisioni da viewer, avvii/arresti da operator, l'amministratore gestisce registrazioni, ricaricamenti del gateway locale e protocollo del destinatario delle credenziali macchina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario da viewer, anteprima test, log, build e attestazione da operator, pruning e override da admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Amministratore dell'istanza tramite il socket Unix locale privato. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Azioni nella room da operator, strumenti con ambito sul turno e adapter connessi localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Letture control-plane, riparazione limitata e operazioni di simulazione riservate alle macchine |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Statistiche di relay autenticate |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lettura); operator/admin (acquisizione) |

La partecipazione al cluster è esposta su controller, worker e demoni standalone:

| File | ID servizio (Netron) | Metodi | Controllo ruoli |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | letture autenticate e step-down dell'amministratore |

Più il supervisore principale:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — vedi [Demone](./daemon.md#rpc-surface--omnitrondaemon-service) |

Il demone espone la propria facade delle metriche protetta da ruoli e importa il servizio di health Titan:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Letture da viewer/control-plane (incluso `getStorageStatus`); `flush` da operator/control-plane; `cleanup` e `evictApp` da admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` pubblici, 5 metodi dettagliati richiedono l'accesso in lettura al control-plane |

`OmnitronMetrics` richiede l'autorizzazione per ogni metodo. Usa `omnitron doctor` per verificare quali metodi diagnostici espone un determinato demone a una connessione non autenticata. L'esposizione rilevata viene segnalata come `auth.anonymous-surface`.

## Convenzione di denominazione {#naming-convention}

La maggior parte degli ID di servizio adotta il formato PascalCase `Omnitron<Subsystem>` senza suffisso di versione. `Health@1.0.0` fa eccezione e non verrà rinominato: l'ID è nella forma versionata propria di Netron, dichiarata da `@omnitron-dev/titan-health` per ogni applicazione che importa il modulo, quindi non spetta a omnitron modificarlo. Esegui la query includendo il suffisso.

## Cosa elenca `availableServices` {#what-availableservices-lists}

Quando una `query_interface` fallisce, il demone registra nei log gli ID di cui dispone. Tale elenco è un **superset** di questa pagina: le applicazioni gestite registrano i propri servizi nello stesso registro di Netron. Un'applicazione può registrare `TransformWorker` insieme ai servizi propri del demone. Un nome in quell'elenco non dimostra che si tratti di un servizio del demone, e la sua assenza da questa pagina non indica una lacuna.

Interroga i servizi tramite il meccanismo di interfaccia standard di Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI e la webapp fanno esattamente questo sotto il cofano. Le interfacce client tipizzate sono pubblicate dal sottopercorso `@omnitron-dev/omnitron/dto/services` (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); gli altri servizi possono essere interrogati senza tipizzazione tramite `queryInterface(serviceId)`.

## Riepilogo per servizio {#per-service-summary}

Ogni sottosezione elenca i metodi che puoi chiamare direttamente. Per i tipi completi dei parametri e dei valori di ritorno, fai riferimento a `src/services/<name>.rpc-service.ts` e ai tipi in `src/shared/dto/` che importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regole di avviso e recapito per soglie definite dall'operatore (metrica che supera un valore, app andata in crash N volte, ecc.).

| Metodo | Effetto |
| ------ | ------ |
| `getRules()` | Tutte le regole di avviso |
| `createRule(...)` | Definisce una nuova regola |
| `updateRule({id, updates})` | Aggiorna parzialmente una regola |
| `deleteRule({id})` | Rimuove una regola |
| `getEvents({ruleId?, status?, limit?})` | Eventi di avviso attivati |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Contrassegna come preso in carico |
| `getActiveAlerts()` | Avvisi attualmente attivi e non risolti |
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
| `getActiveSessions()` | Elenca le sessioni attive del chiamante |
| `changePassword({oldPassword, newPassword})` | Cambio password self-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` sono tutti `allowAnonymous` (l'ID sessione o il token fungono da credenziale). `getActiveSessions` e `changePassword` sono `@Public({ auth: true })` — accessibili a qualsiasi chiamante autenticato, che opera sulla propria identità (non limitati ad admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, ripristino e pianificazione dei database.

| Metodo | Effetto |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup singolo di un database |
| `createArtifactBackup({project, stack, kind, bucket?})` | Acquisisce `storage-objects` (bucket esplicito) o `tor-keys` di uno stack |
| `createAllBackups(...)` | Esegue il backup di ogni database registrato |
| `createFullBackup(...)` | Backup completo incluso lo stato non relativo al database |
| `listBackups({database?})` | Elenca i backup disponibili |
| `restoreBackup({backupId, operationId?})` | Ripristina da un backup |
| `deleteBackup({backupId})` | Elimina un file di backup |
| `setSchedule({database, cron})` | Configura backup ricorrenti |
| `getSchedule({database})` | Legge la pianificazione corrente |
| `listSchedules()` | Tutte le pianificazioni configurate |
| `getBackupStatus()` | Budget effettivo di trasferimento dei database, esiti delle pianificazioni, prossime esecuzioni e copertura degli stack |
| `removeSchedule({database})` | Rimuove una pianificazione |
| `listOperations()` | Ricevute di backup e ripristino in sospeso, inclusi i backup sconosciuti revisionati |
| `getOperation({id})` | Legge una ricevuta di operazione conservata, oppure `null` se assente |
| `cancelOperation({id, revision})` | Richiede l'annullamento dell'esatta revisione dell'operazione esaminata |
| `reconcileOperation({id, revision})` | Ispeziona le prove di esecuzione conservate dopo la perdita della titolarità del backend; non ripete mai l'effetto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisione di un amministratore di consentire un nuovo backup preservando l'esito sconosciuto e la restrizione di ripristino; disponibile dalla 0.4.13 |

Azionato dai comandi `omnitron backup`. Le operazioni di lettura (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) richiedono il ruolo `viewer`; ogni mutazione richiede `admin`.

Un ID operazione identifica un singolo tentativo; riutilizzarlo non esegue nuovamente il backup o il ripristino. Leggi l'ultima ricevuta prima dell'annullamento o della riconciliazione: una revisione modificata viene rifiutata. L'annullamento può restituire `cancelling` o `unknown` mentre il completamento non è confermato e non annulla le scritture su database già applicate da un ripristino. La riconciliazione osserva la risorsa di esecuzione registrata; non può dedurre il successo dall'assenza di un processo né ripetere un'operazione non confermata. La revisione amministrativa registra l'attore autenticato e la revisione esatta; non certifica un archivio né arresta un executor. Vedi la [revisione dei backup sconosciuti](./cli.md#backup-unknown-review) per l'ammissione online/offline e il requisito di runtime compatibile.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accesso di compatibilità ai record delle operazioni legacy per singola app.

| Metodo | Effetto |
| ------ | ------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Rifiuta: utilizzare il flusso di distribuzione di release/stack |
| `rollback({app, deployedBy?})` | Rifiuta prima di qualsiasi modifica; selezionare la release precedente tramite il flusso dello stack |
| `getHistory({app?, limit?})` | Record delle operazioni legacy conservati; le etichette non costituiscono prova dell'artefatto |
| `listDeployableApps()` | Elenco vuoto: non è installato alcun esecutore di artefatti per singola app |

Le etichette storiche delle strategie sono conservate come richieste registrate, non come prova di un rollout eseguito.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Individuazione dei target gestiti da Omnitron su Docker e SSH.

| Metodo | Effetto |
| ------ | ------- |
| `discoverContainers()` | Scansiona Docker locale |
| `discoverNodes({hosts})` | Scansiona via SSH gli host specificati |
| `scanAll()` | Scansione combinata |

Utilizzato da `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus di eventi inter-processo su Netron. La webapp si sottoscrive qui per
gli aggiornamenti in tempo reale dell'interfaccia utente.

| Metodo | Effetto |
| ------ | ------- |
| `subscribe({channels, ...})` | Registra un sottoscrittore; restituisce `subscriberId` |
| `unsubscribe()` | Rimuove la sottoscrizione appartenente alla connessione chiamante |
| `getStats()` | Numero di sottoscrittori |

Tutti e tre i metodi ammettono i viewer. La pubblicazione è interna al demone.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operazioni sulla flotta cross-nodo: registrazione dei nodi, drenaggio e impostazione dei ruoli.

| Metodo | Effetto |
| ------ | ------- |
| `listNodes()` | Tutti i nodi registrati |
| `getNode({nodeId})` | Ispeziona un nodo |
| `getSummary()` | Stato di salute e conteggi aggregati |
| `registerNode(registration)` | Aggiunge un nodo alla flotta |
| `removeNode({nodeId})` | Rimuove il nodo |
| `setRole({nodeId, role})` | Promuove / declassa un nodo |
| `drainNode({nodeId})` | Drena i workload da un nodo |

Le letture (`listNodes`, `getNode`, `getSummary`) richiedono `viewer`;
le modifiche (`registerNode`, `removeNode`, `setRole`, `drainNode`)
richiedono `operator`. Lo scheduler registra la liveness locale sulla propria registrazione.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Probe di integrità attive — esegue controlli HTTP / TCP / DB su richiesta.

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Verifica una singola app |
| `checkApps()` | Verifica tutte le app |
| `checkInfrastructure()` | Verifica Postgres / Redis / ecc. |
| `checkAll()` | Report completo sullo stato di salute della piattaforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario dell'infrastruttura provisionata, controllo dei container e ingress di proprietà dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getState()` | Stato completo dell'infrastruttura (container, variabili d'ambiente, reti) |
| `listContainers()` | Tutti i container gestiti |
| `getConnectionInfo({service})` | Host / porta / credenziali risolti per un servizio logico |
| `getContainerLogs({container, tail?})` | Legge gli ultimi log di un container |
| `startContainer({container})` | Avvia un container gestito |
| `stopContainer({container})` | Arresta un container gestito |
| `removeContainer({container})` | Rimuove un container gestito |
| `reviewStack` | Ispeziona l'infrastruttura di uno stack esistente per la conservazione senza riconciliarla |
| `provisionStack` / `inspectHostServices` | Riconcilia o ispeziona l'infrastruttura sull'host di esecuzione |
| `observeHostStartup` | Interroga le unità host selezionate senza leggere righe di comando, log o credenziali |
| `selectGatewayModule` | Verifica e seleziona il modulo Lua revisionato su un gateway mantenuto sotto lo stop del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la proprietà dell'ingress o legge lo stato configurato/osservato |
| `checkHostIngress` / `validateHostIngress` | Ispeziona la modifica proposta e valida gli input di pubblicazione |
| `applyHostIngress` / `removeHostIngress` | Pubblica o rimuove l'ingress di un owner con controlli sulla generazione |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Ripristina un owner o annulla un subentro utilizzando la generazione attesa |
| `recoverHostIngress` | Ripristina una pubblicazione dell'ingress interrotta |

I viewer possono leggere l'inventario e i log. L'avvio, l'arresto e la rimozione dei container
richiedono un operatore o un amministratore. I dettagli di connessione, il provisioning, l'ispezione
dell'host e la selezione del gateway ammettono operatori, amministratori e macchine
autenticate. La configurazione dell'ingress, il rollback del subentro e il ripristino richiedono `admin`
o `service_role`. Una credenziale di servizio concede l'accesso solo ai metodi che la ammettono.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrazione con Kubernetes.

| Metodo | Effetto |
| ------ | ------- |
| `listPods({namespace?, labelSelector?})` | Elenca i pod |
| `getPod({name, namespace?})` | Dettagli di un pod |
| `deletePod({name, namespace?})` | Elimina un pod |
| `getPodLogs({name, namespace?, tail?})` | Legge gli ultimi log |
| `listDeployments({namespace?})` | Elenca i deployment |
| `scaleDeployment({name, replicas, namespace?})` | Scala il numero di repliche |
| `restartDeployment({name, namespace?})` | Riavvio rolling |
| `listServices({namespace?})` | Elenca i servizi |
| `execInPod({pod, command, namespace?})` | Esegue un comando nel pod |

Utilizzato da `omnitron k8s ...`. Ogni metodo richiede `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Interrogazione e streaming dei log.

| Metodo | Effetto |
| ------ | ------- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra i log |
| `getLogStats()` | Dimensione dei log per singola app e statistiche di rotazione |
| `getIngestionStats()` | Totali acquisiti / scartati e profondità del buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ultime `tail` voci, dalla più vecchia alla più recente (predefinito 100) |

`omnitron logs` invoca `queryLogs` o `streamLogs`. Nota che il
filtro full-text è `search`, non `grep`, e `streamLogs` effettua un
polling — restituisce una pagina che termina all'istante corrente, senza mantenere aperta
una sottoscrizione.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` per verificare una macchina registrata, ispezionarne la cronologia dello stato di salute o gestirne il software. Consulta [Distribuzione e ripristino su Linux](./cluster.md#linux-system-delivery) per l'ordine delle operazioni.

| Categoria di metodi | Metodi |
| ------------------- | ------ |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Controlli | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Cronologia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varie | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Demone remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Riparazione storica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operazioni sui bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Esercitazione di invio avvisi](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Ripristino di stage passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Distribuzione e attivazione del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aggiornamenti | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout backend gestito | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Include i meccanismi della barra di uptime utilizzati dalla webapp per disegnare
le barre di disponibilità verdi/gialle/rosse.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automazione Xec e shell, condivisa da Console, CLI e MCP locale. A partire da Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e gli ID di esecuzione stabili generati dal chiamante condividono un unico contratto di esecuzione durevole. Tutti i metodi richiedono `admin`; una sessione umana viene rivalidata al confine del servizio. Le modifiche devono registrare un intento di audit prima di avere effetto.

| Metodo | Effetto |
| ------ | ------- |
| `createPipeline(definition)` | Definisce una pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Sostituisce in modo condizionale la definizione revisionata, preservandone l'ID e la cronologia delle esecuzioni |
| `getPipeline({id})` | Legge una pipeline, la relativa revisione e la capacità di aggiornamento condizionale |
| `listPipelines()` | Elenca tutte le definizioni registrate |
| `listWorkspace({project, stack?, limit?})` | Restituisce le definizioni e i riepiloghi storici delle esecuzioni per il workspace selezionato. Le definizioni utilizzano i propri target attuali e le esecuzioni utilizzano i target registrati all'ammissione. |
| `deletePipeline({id})` | Elimina una pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Rende persistente una richiesta stabile senza eseguirla |
| `startRun({runId, expectedDigest, params?})` | Acquisisce la richiesta revisionata una sola volta o recupera la ricevuta esistente |
| `resumeRun({runId, expectedDigest, params?})` | Riprende il checkpoint revisionato, preservando il lavoro completato e bloccando gli effetti incerti |
| `reconcileRun({runId})` | Ispeziona le ricevute di avvio remoto senza eseguire il dispatch, mantenendo la convergenza del target o l'esito sconosciuto |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e avvia tramite lo stesso contratto basato su ID di esecuzione stabile |
| `cancelRun({runId})` | Richiede l'annullamento e attende l'esecuzione posseduta |
| `getRunStatus({runId})` | Singola esecuzione con output per step limitato e diagnostica |
| `listRuns({pipelineId?, limit?})` | Riepiloghi storici limitati; esclude l'output degli step e i parametri |

Consulta [Automazione Xec](./automation.md) per i limiti di esecuzione, la revisione delle modifiche, l'annullamento e il ripristino dai guasti. Uno step `kind: "release"` trasporta un `PipelineReleaseTarget`: progetto registrato, stack, app, identità dell'artefatto produttore ed entry compilata relativa al pacchetto. L'owner residente verificato fornisce l'eseguibile. I record `PipelineReleaseExecution` per singolo tentativo mantengono le prove dell'installazione osservata e dell'owner separate dalla definizione salvata. Consulta [step di release fissati](./automation.md#execute-a-pinned-release). Un processo figlio non è una sandbox per codice agente non attendibile.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` è riservato a `admin`: acquisisce le
dichiarazioni di bootstrap in processi figli limitati e rende persistente l'ultimo
snapshot riuscito. Restituisce `refreshed` e i `failures` per applicazione, mantenendo
i metadati precedenti in caso di errore. Le operazioni per `viewer` `getTopology` e
`getTopologyWorkspace` riportano l'origine della dichiarazione, il momento dell'acquisizione
e gli avvisi di copertura senza importare il codice di bootstrap. Consulta
[copertura delle dichiarazioni](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` è un'operazione esplicita per `viewer`. Confronta gli hash degli archivi conservati e i conteggi dei byte con il catalogo delle release, segnala gli entry point installati modificati e i metadati di build del framework, e non crea mai ricevute di avvio. La sua controparte lato nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accetta chiavi canoniche di inventario del proprietario e ammette lettori umani oltre alle identità di servizio autenticate del cluster. Entrambe sono in sola lettura, limitate e assenti dal polling di stato. Consulta [evidenze delle release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` è un'operazione per `viewer`. Restituisce verifiche
dei prerequisiti con timestamp, modifiche pianificate e copertura esplicitamente non
verificata senza effettuare provisioning né importare i bootstrap delle applicazioni.
I nomi di configurazione importati vengono risolti nello stesso ambito runtime di Start;
il report mantiene i nomi pubblici di progetto e stack. I lettori concorrenti condividono
un'ispezione già in corso. Consulta [prontezza prima dell'avvio](./console.md#stacks).

Il registro dei progetti e degli stack espone controlli delle release, operazioni sugli account, proprietà dell'infrastruttura e ricevute del ciclo di vita per nodo.

| Categoria di metodi | Metodi |
| ------------------- | ------ |
| Progetti | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| App di progetto e topologia | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace di destinazione | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario degli stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo di vita | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Proprietà dell'infrastruttura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configurazione host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Account dello stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arresto e ripresa sul destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing e handoff sul destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posizionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparazione delle release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrazione e ripristino | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
è riservato a `admin`. Senza `review`, mostra un'anteprima di ricaricamento locale del
gateway dal working tree per una singola modifica `lua/*.lua` tra due distinti commit
Git da 40 caratteri rispetto al checkout montato e al container preservato
(`operation: 'reload'` o `'adopt'`). Passando il digest SHA-256 `review` da 64 caratteri
restituito, viene applicata esattamente quella transizione e registrato l'audit
`project.infrastructure.reload-gateway` senza memorizzare percorsi locali, contenuti dei
file o osservazioni dei worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (entrambi riservati a `admin`)
coordinano il ripristino revisionato dopo il rifiuto di un upload diretto sul gateway.
`reviewGatewayPreparation` verifica entrambi gli alberi delle applicazioni installate,
il selettore diretto, la generazione in servizio e le evidenze del rifiuto sotto un lease
host, restituendo `{ gatewayReview }`. Passando `gatewayReview` a `retryPublishedApplications`
viene eseguito un singolo tentativo solo statico senza reinstallare le applicazioni,
modificare il selettore o ricaricare il gateway.

`updateProject({ name, path })` modifica il percorso registrato preservando il nome del
progetto, la cronologia di registrazione, le impostazioni degli stack abilitati e il
namespace del workspace. Il basename della directory non costituisce una richiesta di
rinomina. Arresta gli stack in esecuzione o in fase di avvio prima di spostare un progetto
in un'altra directory di release. La configurazione viene ricaricata dal nuovo percorso
all'avvio successivo. Un percorso rifiutato lascia invariata la registrazione. Usa una
directory di release immutabile per gli aggiornamenti; in caso contrario, un symlink
`current` mutabile può causare discrepanze tra le definizioni dei processi e le identità
dei pacchetti installati.

Ruoli: tutte le letture (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) richiedono
`viewer`; `startStack`, `stopStack` e `resumeInstalledStack` richiedono `operator`; il CRUD dei progetti
(`addProject`, `updateProject`, `removeProject`) e il CRUD degli stack
(`createStack`, `deleteStack`) richiedono `admin`. Anche le mutazioni di destinazione (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) richiedono `admin`. Queste rendono persistente l'intento di destinazione,
non la configurazione eseguibile del deployment. Consulta il [contratto del workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e
`stopStack({ project, stack, review?, keepInfrastructure? })` condividono la stessa modalità
booleana rigorosa. Se omesso o `false`, rimuove i container dello stack dopo l'arresto
delle applicazioni; `true` li mantiene insieme alla relativa proprietà. Stringhe, numeri e
`null` non sono validi. La modalità fa parte del digest di revisione, del piano del nodo
e del permesso firmato del cluster; cambiarla invalida la revisione. Una ricevuta di
conservazione confermata registra `keepInfrastructure: true`, `keptContainers` e una lista
`removedContainers` vuota. Il campo pubblico `stopOperation.keepInfrastructure` propaga
la modalità selezionata attraverso i ricaricamenti della pagina e del backend. La
conservazione preserva la selezione della release ma disabilita l'avvio automatico delle
applicazioni, esattamente come un arresto completo. Non aggiunge un percorso di esecuzione
riservato agli amministratori né concede a un `viewer` il permesso di effettuare mutazioni.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD dei segreti cifrati.

| Metodo | Effetto |
| ------ | ------- |
| `get({key})` | Decifra e legge un segreto |
| `set({key, value})` | Cifra e memorizza |
| `delete({key})` | Rimuove |
| `list()` | Elenca le chiavi (valori nascosti) |

Sempre protetto dal ruolo `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronizzazione dello stato tra daemon (service-to-service, usata in
modalità cluster).

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Estrae i dati di sincronizzazione in sospeso |
| `issueAlertDrill()` | Accoda un incidente di test contrassegnato sul worker per il controller autenticato |
| `inspectAlertDrill(ticket)` | Legge le evidenze del worker per il ticket originale. Entrambi i metodi di simulazione richiedono `service_role`. |
| `ackDrained({ids})` | Conferma quanto acquisito in modo durevole dal chiamante |
| `getSyncStatus()` | Stato attuale della sincronizzazione |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Legge una pagina limitata di metriche storiche conservate; identità admin o di servizio |
| `acknowledgeReconciliation({proofs})` | Chiude la riconciliazione delle evidenze conservate rispetto alle prove di database legate al payload (solo identità di servizio) |

`drainBuffer` e `readUnverifiedMetrics` accettano amministratori e macchine autenticate. Solo `service_role` può confermare la ricezione di un batch drenato o chiudere la riconciliazione delle evidenze storiche. Gli amministratori ispezionano e riparano i record tramite `OmnitronNodes.reconcileNodeMetrics` sul controller. L'ispezione è il comportamento predefinito. Passa `restore: true` per la riparazione. Il controller associa ogni batch alla propria connessione autenticata del nodo. Tutti i ruoli di lettura della Console e la macchina autenticata possono chiamare `getSyncStatus`.

La replica in produzione utilizza la connessione mesh autenticata del master per prelevare
i batch di `drainBuffer` da ciascuno slave. Il master acquisisce un batch prima di chiamare
`ackDrained`; le voci in sospeso restano disponibili per nuovi tentativi fino alla conferma.
Le voci rifiutate restano in sospeso. Le voci scartate definitivamente vengono registrate
come errori e confermate esplicitamente.

Durante la diagnosi della replica, esamina le voci in sospeso, l'ultima
conferma, la raggiungibilità dei nodi e i log della mesh.
Una lettura non disponibile indica uno stato sconosciuto, non un backlog vuoto.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getSnapshot({ fresh? }?)` | CPU dell'host, memoria, mount, interfacce esterne, container e daemon in esecuzione. Una lettura aggiornata attende una raccolta condivisa quando lo snapshot memorizzato nella cache è scaduto. |

La webapp utilizza questo metodo per la scheda delle informazioni sull'host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` restituisce le statistiche di relay ai lettori autorizzati e ai peer macchina sul master. I worker utilizzano il protocollo autenticato `OmnitronSync` per la replica di log e metriche. Un controller conferma i dati consolidati. Consulta [evidenze della replica](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

I controller, i worker e i daemon standalone segnalano la propria partecipazione. Un controller registrato segnala inoltre il proprio lease PostgreSQL.

| Metodo | Effetto |
| --- | --- |
| `getClusterState()` | Autorità, motivo, epoca durevole, freschezza del lease, leader osservato e numero di peer |
| `stepDown()` | Esegue il demote locale e rilascia l'epoca di questo controller |
| `isLeader()` | Indica se questo nodo detiene un lease confermato e valido |

Tutte le letture richiedono `viewer`/`operator`/`admin` oppure un'identità di servizio del control plane.
Lo step-down richiede un amministratore. I precedenti metodi anonimi
di voto e heartbeat sono stati rimossi. L'osservazione di un lease non
costituisce un meccanismo di fencing per gli effetti remoti; consulta [coordinamento del cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Acquisizione e interrogazione delle tracce distribuite.

| Metodo | Effetto |
| ------ | ------- |
| `ingestSpan(span)` | Invia un singolo span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Una singola traccia |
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
  — non è riservato a `admin`.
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
(`tcp://server:9700`).

## Anti-pattern {#anti-patterns}

- **Chiamare metodi mutanti sul piano TCP pubblico senza
  RBAC.** I metodi a livello operatore modificano lo stato dell'app: esponili solo
  dietro un'autenticazione adeguata.
- **Chiamate a lunga esecuzione su RPC.** Alcuni metodi (deploy, ripristino
  backup) possono durare diversi minuti: preferisci pattern fire-and-forget
  (avvia l'esecuzione; esegui il polling dello stato) a una chiamata RPC mantenuta aperta a lungo.
- **Inviare telemetria non autenticata al demone.** I worker gestiti conservano le voci di replica nel proprio outbox. Monitora la consegna tramite il nodo registrato e le relative ricevute di persistenza.
- **Trattare `OmnitronSync` come un'API pubblica.** È infrastruttura interna da
  demone a demone. La sua forma può cambiare tra una release e l'altra senza
  preavviso.

## Servizi di rilascio e audit {#release-and-audit-services}

`OmnitronRelease` fornisce `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Gli operatori possono usare `previewTests` per ispezionare una selezione di test alla
revisione del progetto richiesta prima di avviare una build. L'esecuzione della build e lo stato degli artefatti sono separati dalla cronologia dei
deployment. Consulta [Rilasci e verifica](./releases.md) per il flusso di lavoro.

`OmnitronAudit` espone `available` e `list`, entrambi riservati agli amministratori.
Verifica la disponibilità prima di interpretare un risultato vuoto come prova che non sia avvenuta
alcuna operazione. Il registro di audit traccia chi ha richiesto modifiche al
control plane e i relativi esiti.

## Amministrazione di Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Accesso a Console](./access.md) per transazioni, audit e revoca.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Workspace SSH](./terminal.md) per proprietà, verifica degli host e I/O binario limitato. Entrambi i servizi sono registrati su un master; non sono API di gestione utenti dell'applicazione.


## Servizi del workspace file {#file-workspace-services}

| File | ID servizio | Metodi | Controllo ruoli |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessione umana attiva / CLI locale attendibile |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identità di servizio mesh autenticata |

`OmnitronFiles` è l'API di amministrazione disponibile solo sul master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Ogni chiamata rivalida l'autorità umana; le mutazioni e le letture di contenuto richiedono un intento di audit.

`OmnitronFileNode.invoke` viene eseguito su ciascun nodo e accetta il protocollo file tipizzato v1 solo per peer di servizio del control plane autenticati. Implementa l'accesso al sistema operativo, lo staging privato e ricevute di scrittura durevoli. Non è un proxy RPC per browser o applicazioni. Consulta [Workspace file](./files.md).


Le operazioni di arresto, ripresa, instradamento e handoff lato destinatario in `OmnitronProject` accettano solo una credenziale macchina autenticata.
`stopStack` e `resumeInstalledStack` le coordinano per conto di un operatore.
I nodi verificano la proprietà e l'ammissione prima di applicare un effetto. Le loro ricevute
durevoli sono disponibili per il controller dopo un'interruzione del trasporto.

## Vedi anche {#see-also}

- [Demone](./daemon.md) — il servizio `OmnitronDaemon` + modello di autenticazione
- [Architettura](./architecture.md) — dove risiedono questi servizi
- [CLI](./cli.md) — la maggior parte dei comandi corrisponde direttamente a un metodo qui descritto
- [Console](./console.md) — l'app web utilizza gli stessi servizi
