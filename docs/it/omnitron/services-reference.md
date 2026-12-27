---
sidebar_position: 6
id: "it/omnitron/services-reference"
slug: "/it/docs/omnitron/services-reference"
title: "Riferimento ai servizi"
description: "Ogni servizio RPC esposto dal daemon — nomi, metodi, ruoli."
locale: "it"
canonicalId: "omnitron/services-reference"
canonicalSha256: "26d180535d4e0957"
---

# Riferimento ai servizi {#services-reference}

Consulta l'ID del servizio e il conteggio dei metodi pubblici per il [sorgente indicizzato](../reference/api-index.mdx) di seguito. Ruoli, restrizioni di trasporto e moduli abilitati determinano quali chiamate può effettuare un client. Un amministratore locale e un peer registrato utilizzano servizi diversi per esaminare un trasferimento di flusso. [Autenticazione del daemon](./daemon.md#auth-flow)

Ricontrolla questa pagina dalla root del repository del sito web, sostituendo il percorso di esempio
con il checkout separato del sorgente di Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Il controllo legge ciascuna classe di servizio e i rispettivi metodi `@Public` dal daemon e dal servizio di health importato di Titan, quindi li confronta con la tabella. Consulta le
[istruzioni per il checkout del sorgente](../community/contributing.md#work-on-the-documentation).

## Indice rapido {#quick-index}

| File | ID servizio (Netron) | Metodi | Controllo ruolo (tipico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lettura del control-plane (stato); admin Unix locale (indirizzo di controllo e pubblicazione Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permessi effettivi) + admin (account) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessione umana attiva / CLI locale attendibile |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (lettura) + operator (modifica) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticati) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lettura) + admin (modifica) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (cronologia) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (sottoscrizione, disiscrizione, statistiche) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Letture da viewer e modifiche all'inventario da operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Gli operator visualizzano l'anteprima dei grafi e inviano proposte nella room. Gli amministratori gestiscono attivazioni e consegne. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L'amministratore prepara, invita, revoca, consegna e verifica la ricevuta del controller ricevente. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identità di servizio registrata e ammissione al trasferimento per probe del peer e ricevuta. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventario per viewer, controllo container per operator, azioni ristrette su host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer per query sui log e statistiche, `service_role` per `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventario per viewer, operazioni sui bundle per operator, riparazione per admin, esercitazioni e transizioni di sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Ogni operazione verifica la propria identità registrata, la firma o la prova specifica della cerimonia. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessione umana attiva / CLI locale attendibile |
| `project.rpc-service.ts` | `OmnitronProject` | 80 | Letture e revisioni da viewer, avvio/arresto da operator, gestione delle registrazioni da amministratore, le credenziali macchina eseguono il protocollo del destinatario |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario per viewer, anteprima test, log, build e attestazione per operator, pruning e override per admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Amministratore dell'istanza tramite il socket Unix locale privato. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Azioni nella room per operator, strumenti con ambito sul turno e adapter connessi localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Letture del control-plane, riparazione ristretta e operazioni di esercitazione riservate alle macchine |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Statistiche di relay autenticate |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lettura); operator/admin (acquisizione) |

La partecipazione al cluster è esposta su controller, worker e daemon standalone:

| File | ID servizio (Netron) | Metodi | Controllo ruolo |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | letture autenticate e step-down dell'amministratore |

Inoltre, il supervisore principale:

| File | ID servizio | Metodi | Controllo ruolo |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — vedi [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Il daemon espone la propria facade delle metriche protetta da ruoli e importa il servizio di health di Titan:

| File | ID servizio | Metodi | Controllo ruolo |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Letture viewer/control-plane (incluso `getStorageStatus`); `flush` per operator/control-plane; `cleanup` ed `evictApp` per admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` pubblici; 5 metodi dettagliati richiedono accesso in lettura al control-plane |

`OmnitronMetrics` richiede l'autorizzazione per ogni metodo. Usa `omnitron doctor` per verificare quali metodi diagnostici espone un determinato daemon a una connessione non autenticata. Segnala l'esposizione rilevata come `auth.anonymous-surface`.

## Convenzione di denominazione {#naming-convention}

La maggior parte degli ID di servizio utilizza la forma PascalCase `Omnitron<Subsystem>` senza
suffisso di versione. `Health@1.0.0` fa eccezione e non verrà
rinominato: l'ID è la forma con versione propria di Netron, dichiarata da
`@omnitron-dev/titan-health` per ogni applicazione che importa il
modulo, quindi non spetta a Omnitron modificarlo. Interrogalo includendo
il suffisso.

## Cosa elenca `availableServices` {#what-availableservices-lists}

Quando una `query_interface` fallisce, il daemon registra nei log gli ID effettivamente presenti.
Tale elenco è un **sovrainsieme** di questa pagina: le applicazioni gestite registrano
i propri servizi nello stesso registro Netron. Un'applicazione può
registrare `TransformWorker` accanto ai servizi propri del daemon.
Un nome in quell'elenco non è prova che si tratti di un servizio del daemon, e la sua assenza
da questa pagina non indica una lacuna.

Interroga i servizi tramite il meccanismo di interfaccia standard di Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI e la webapp fanno esattamente questo sotto il cofano. Le interfacce client
tipizzate sono pubblicate dal sottopercorso `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); gli altri servizi possono essere interrogati
senza tipizzazione tramite `queryInterface(serviceId)`.

## Riepilogo per servizio {#per-service-summary}

Ogni sottosezione elenca i metodi che puoi chiamare direttamente. Per i tipi completi
dei parametri e dei valori di ritorno, fai riferimento a `src/services/<name>.rpc-service.ts`
e ai tipi in `src/shared/dto/` che importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regole di avviso e recapito per soglie definite dall'operatore (la metrica
supera il valore, l'app è andata in crash N volte, ecc.).

| Metodo | Effetto |
| ------ | ------ |
| `getRules()` | Tutte le regole di avviso |
| `createRule(...)` | Definisce una nuova regola |
| `updateRule({id, updates})` | Applica una patch a una regola |
| `deleteRule({id})` | Rimuove una regola |
| `getEvents({ruleId?, status?, limit?})` | Eventi di avviso attivati |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Contrassegna come preso in carico |
| `getActiveAlerts()` | Avvisi attualmente attivi e non risolti |
| `getSummary()` | Conteggi aggregati (aperti / presi in carico / risolti) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticazione utente, gestione delle sessioni, emissione JWT.

| Metodo | Effetto |
| ------ | ------ |
| `signIn(credentials)` | Avvia una sessione; restituisce JWT + ID sessione |
| `validateToken({token})` | Verifica un JWT; restituisce i claim |
| `validateSession({sessionId})` | Verifica un ID sessione |
| `refreshSession({sessionId})` | Rinnova la scadenza della sessione |
| `signOut({sessionId})` | Chiude la sessione |
| `getActiveSessions()` | Elenca le sessioni attive del chiamante stesso |
| `changePassword({oldPassword, newPassword})` | Cambio password self-service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` sono tutti `allowAnonymous` (l'ID sessione / il token costituisce la
credenziale). `getActiveSessions` e `changePassword` sono
`@Public({ auth: true })` — accessibili a qualsiasi chiamante autenticato che operi sulla
propria identità (non riservati ad admin).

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
| `getBackupStatus()` | Budget effettivo di trasferimento database, esiti delle pianificazioni, prossime esecuzioni e copertura degli stack |
| `removeSchedule({database})` | Elimina una pianificazione |
| `listOperations()` | Ricevute di backup e ripristino in sospeso, inclusi i backup con esito sconosciuto revisionati |
| `getOperation({id})` | Legge una ricevuta di operazione conservata, oppure `null` se assente |
| `cancelOperation({id, revision})` | Richiede l'annullamento dell'esatta revisione dell'operazione esaminata |
| `reconcileOperation({id, revision})` | Ispeziona le evidenze di esecuzione conservate dopo la perdita di titolarità del backend; non riesegue mai l'effetto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisione di un amministratore di consentire un nuovo backup preservando l'esito sconosciuto e la restrizione di ripristino; disponibile dalla 0.4.13 |

Controllato dai comandi `omnitron backup`. Le letture (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) richiedono il ruolo
`viewer`; ogni modifica richiede `admin`.

Un ID operazione identifica un singolo tentativo;
riutilizzarlo non esegue nuovamente il backup o il ripristino. Leggi la ricevuta più recente
prima dell'annullamento o della riconciliazione: una revisione modificata viene rifiutata. L'annullamento
può restituire `cancelling` o `unknown` finché il completamento non è confermato e non
annulla le scritture sul database già applicate da un ripristino. La riconciliazione osserva la
risorsa di esecuzione registrata; non può dedurre il successo da un processo mancante né
rieseguire un'operazione non confermata. La revisione amministrativa registra l'attore autenticato
e la revisione esatta; non certifica un archivio né arresta un executor. Consulta
[revisione dei backup con esito sconosciuto](./cli.md#backup-unknown-review) per l'ammissione online/offline
e il requisito di runtime compatibile.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accesso di compatibilità ai record delle operazioni legacy per singola applicazione.

| Metodo | Effetto |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Rifiuta: utilizzare il flusso di lavoro di distribuzione di release/stack |
| `rollback({app, deployedBy?})` | Rifiuta prima di qualsiasi mutazione; selezionare la release precedente tramite il flusso di lavoro dello stack |
| `getHistory({app?, limit?})` | Record delle operazioni legacy conservati; le etichette non costituiscono evidenza di artefatto |
| `listDeployableApps()` | Lista vuota: non è installato alcun esecutore di artefatti per singola applicazione |

Le etichette storiche delle strategie vengono conservate come richieste registrate, non come prova di un rollout implementato.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Individuazione dei target gestiti da Omnitron su Docker e SSH.

| Metodo | Effetto |
| ------ | ------ |
| `discoverContainers()` | Scansiona Docker locale |
| `discoverNodes({hosts})` | Scansiona tramite SSH gli host specificati |
| `scanAll()` | Scansione combinata |

Utilizzato da `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus di eventi cross-processo su Netron. La webapp si sottoscrive qui per
gli aggiornamenti live dell'interfaccia utente.

| Metodo | Effetto |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra un sottoscrittore; restituisce `subscriberId` |
| `unsubscribe()` | Rimuove la sottoscrizione di proprietà della connessione chiamante |
| `getStats()` | Numero di sottoscrittori |

Tutti e tre i metodi ammettono i viewer. La pubblicazione è interna al daemon.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operazioni di flotta cross-nodo: registrazione dei nodi, drenaggio, impostazione dei ruoli.

| Metodo | Effetto |
| ------ | ------ |
| `listNodes()` | Tutti i nodi registrati |
| `getNode({nodeId})` | Ispeziona un nodo |
| `getSummary()` | Stato aggregato / conteggi |
| `registerNode(registration)` | Aggiunge un nodo alla flotta |
| `removeNode({nodeId})` | Rimuove |
| `setRole({nodeId, role})` | Promuove / declassa un nodo |
| `drainNode({nodeId})` | Drena i carichi di lavoro da un nodo |

Le letture (`listNodes`, `getNode`, `getSummary`) richiedono `viewer`;
le mutazioni (`registerNode`, `removeNode`, `setRole`, `drainNode`)
richiedono `operator`. Lo scheduler registra la liveness locale rispetto alla propria registrazione.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Probe di salute attive — esegue verifiche HTTP / TCP / DB su richiesta.

| Metodo | Effetto |
| ------ | ------ |
| `checkApp({appName, port?})` | Verifica una app |
| `checkApps()` | Verifica ogni app |
| `checkInfrastructure()` | Verifica Postgres / Redis / ecc. |
| `checkAll()` | Report completo sullo stato della piattaforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario dell'infrastruttura sottoposta a provisioning, controllo dei container e ingress gestito dall'host.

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
| `observeHostStartup` | Esegue il polling delle unità host selezionate senza leggere righe di comando, log o credenziali |
| `selectGatewayModule` | Verifica e seleziona il modulo Lua revisionato su un gateway mantenuto durante l'arresto del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la titolarità dell'ingress o legge lo stato configurato/osservato |
| `checkHostIngress` / `validateHostIngress` | Ispeziona la modifica proposta e valida gli input di pubblicazione |
| `applyHostIngress` / `removeHostIngress` | Pubblica o rimuove l'ingress di un owner con verifiche di generazione |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Ripristina un owner o annulla un takeover utilizzando la generazione attesa |
| `recoverHostIngress` | Ripristina una pubblicazione di ingress interrotta |

I viewer possono leggere l'inventario e i log. L'avvio, l'arresto e la rimozione dei container
richiedono un operatore o un amministratore. I dettagli di connessione, il provisioning, l'ispezione dell'host
e la selezione del gateway ammettono operatori, amministratori e macchine
autenticate. La configurazione dell'ingress, il rollback del takeover e il ripristino richiedono `admin`
o `service_role`. Una credenziale di servizio concede solo i metodi che la ammettono.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrazione Kubernetes.

| Metodo | Effetto |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Elenca i pod |
| `getPod({name, namespace?})` | Un pod |
| `deletePod({name, namespace?})` | Elimina il pod |
| `getPodLogs({name, namespace?, tail?})` | Mostra le ultime righe dei log |
| `listDeployments({namespace?})` | Elenca i deployment |
| `scaleDeployment({name, replicas, namespace?})` | Scala |
| `restartDeployment({name, namespace?})` | Riavvio rolling |
| `listServices({namespace?})` | Elenca i service |
| `execInPod({pod, command, namespace?})` | Esegue un comando nel pod |

Pilotato da `omnitron k8s ...`. Ogni metodo richiede `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Interrogazione e streaming dei log.

| Metodo | Effetto |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra i log |
| `getLogStats()` | Dimensione dei log e statistiche di rotazione per singola app |
| `getIngestionStats()` | Totali acquisiti / scartati e profondità del buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ultime `tail` voci, dalla meno recente alla più recente (predefinito 100) |

`omnitron logs` chiama `queryLogs` o `streamLogs`. Si noti che il
filtro full-text è `search`, non `grep`, e `streamLogs` è un
polling — restituisce una pagina che termina al momento attuale, non mantiene aperta una
sottoscrizione.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Utilizzare `OmnitronNodes` per verificare una macchina registrata, ispezionarne la cronologia di salute o gestirne il software. Vedere [Consegna e ripristino Linux](./cluster.md#linux-system-delivery) per l'ordine delle operazioni.

| Categoria di metodi | Metodi |
| --------------- | ------- |
| Inventario | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Verifiche | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Cronologia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Varie | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Riparazione storica (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operazioni sui bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Esercitazione di consegna degli avvisi](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Ripristino stage passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Consegna e attivazione di sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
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
| `listWorkspace({project, stack?, limit?})` | Restituisce le definizioni e i riepiloghi storici delle esecuzioni per l'area di lavoro selezionata. Le definizioni usano i loro target attuali e le esecuzioni usano i target registrati al momento dell'ammissione. |
| `deletePipeline({id})` | Elimina una pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Rende persistente una richiesta stabile senza eseguirla |
| `startRun({runId, expectedDigest, params?})` | Acquisisce la richiesta revisionata una sola volta, oppure ne recupera la ricevuta esistente |
| `resumeRun({runId, expectedDigest, params?})` | Riprende dal checkpoint revisionato, preservando il lavoro completato e bloccando gli effetti incerti |
| `reconcileRun({runId})` | Ispeziona le ricevute di avvio remote senza effettuare il dispatch, mantenendo la convergenza del target o l'esito sconosciuto |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e avvia tramite lo stesso contratto stabile basato su run-ID |
| `cancelRun({runId})` | Richiede l'annullamento e attende l'esecuzione di proprietà |
| `getRunStatus({runId})` | Un'esecuzione con output per-step limitato e diagnostica |
| `listRuns({pipelineId?, limit?})` | Riepiloghi storici limitati; esclude l'output degli step e i parametri |

Vedere [Automazione Xec](./automation.md) per i limiti di esecuzione, la verifica delle revisioni, l'annullamento e il ripristino dai guasti. Uno step `kind: "release"` trasporta un `PipelineReleaseTarget`: progetto registrato, stack, app, identità dell'artefatto produttore ed entry compilata relativa al pacchetto. L'owner residente verificato fornisce l'eseguibile. I record `PipelineReleaseExecution` per singolo tentativo mantengono l'evidenza dell'installazione osservata e dell'owner separata dalla definizione salvata. Vedere [step di release fissati](./automation.md#execute-a-pinned-release). Un processo figlio non è una sandbox per codice agente non attendibile.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` è riservato agli amministratori: acquisisce le dichiarazioni di bootstrap in processi figli limitati e rende persistente l'ultimo snapshot riuscito. Restituisce `refreshed` e `failures` per singola applicazione, mantenendo i metadati precedenti in caso di errore. Le operazioni per `viewer` `getTopology` e `getTopologyWorkspace` segnalano l'origine della dichiarazione, l'ora di acquisizione e gli avvisi di copertura senza importare il codice di bootstrap. Vedere [copertura delle dichiarazioni](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` è un'operazione esplicita per `viewer`. Confronta gli hash degli archivi conservati e il conteggio dei byte con il catalogo delle release, segnala gli entry point installati modificati e i metadati di build del framework e non crea mai ricevute di avvio. La sua controparte sul nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accetta chiavi canoniche dell'inventario dell'owner e ammette lettori umani oltre alle identità di servizio autenticate del cluster. Entrambe sono di sola lettura, limitate e assenti dal polling di stato. Vedere [evidenze di release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` è un'operazione per `viewer`. Restituisce controlli dei prerequisiti con timestamp, modifiche pianificate e copertura esplicitamente non verificata senza eseguire il provisioning né importare i bootstrap delle applicazioni. I nomi di configurazione importati vengono risolti nello stesso ambito di runtime di Start; il report conserva i nomi pubblici di progetto e stack. I lettori simultanei condividono un'ispezione in corso. Vedere [prontezza prima dell'avvio](./console.md#stacks).

Il registro di progetti e stack espone controlli delle release, operazioni sugli account, proprietà dell'infrastruttura e ricevute del ciclo di vita per singolo nodo.

| Categoria di metodi | Metodi |
| --------------- | ------- |
| Progetti | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| App e topologia di progetto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace di destinazione | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario degli stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo di vita | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Proprietà dell'infrastruttura | `refreshInfrastructureOwnership`, `revalidateStack`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configurazione dell'host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Account dello stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arresto e ripresa sul destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing e handoff sul destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posizionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparazione della release | `prepareRemoteReleaseSource`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrazione e ripristino | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Distribuzione | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`updateProject({ name, path })` modifica il percorso registrato preservando il nome del progetto, la cronologia delle registrazioni, le impostazioni degli stack abilitati e il namespace del workspace. Il nome base della directory non costituisce una richiesta di rinomina. Arrestare gli stack in esecuzione o in fase di avvio prima di spostare un progetto in un'altra directory di release. La configurazione viene ricaricata dal nuovo percorso all'avvio successivo. Un percorso rifiutato lascia la registrazione invariata. Utilizzare una directory di release immutabile per gli aggiornamenti; un collegamento simbolico `current` mutabile può altrimenti far divergere le definizioni dei processi dalle identità dei pacchetti installati.

Ruoli: tutte le operazioni di lettura (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) richiedono `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` richiedono `operator`; il CRUD dei progetti (`addProject`, `updateProject`, `removeProject`) e il CRUD degli stack (`createStack`, `deleteStack`) richiedono `admin`. Anche le mutazioni di destinazione (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) richiedono `admin`. Rendono persistente l'intento di destinazione, non una configurazione di distribuzione eseguibile. Vedere il [contratto del workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` condividono la stessa modalità booleana rigorosa. Se omessa o `false`, rimuove i container dello stack dopo l'arresto delle applicazioni; se `true`, li conserva insieme alla relativa proprietà. Stringhe, numeri e `null` non sono validi. La modalità fa parte del digest di revisione, del piano del nodo e del permesso firmato del cluster; cambiarla invalida la revisione. Una ricevuta di conservazione confermata registra `keepInfrastructure: true`, `keptContainers` e un elenco `removedContainers` vuoto. Il campo pubblico `stopOperation.keepInfrastructure` mantiene la modalità selezionata tra ricaricamenti della pagina e del backend. La conservazione preserva la selezione della release ma disabilita l'avvio automatico delle applicazioni, esattamente come un arresto completo. Non aggiunge un percorso di esecuzione riservato agli amministratori né concede a un `viewer` il permesso di effettuare mutazioni.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operazioni CRUD per i segreti cifrati.

| Metodo | Effetto |
| ------ | ------ |
| `get({key})` | Decifra e legge un segreto |
| `set({key, value})` | Cifra e archivia |
| `delete({key})` | Rimuove |
| `list()` | Elenca le chiavi (valori nascosti) |

Sempre protetto dal ruolo `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronizzazione dello stato tra daemon (service-to-service, usata in modalità cluster).

| Metodo | Effetto |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Estrae i dati di sincronizzazione in sospeso |
| `issueAlertDrill()` | Accoda un incidente di test contrassegnato sul worker per il controller autenticato |
| `inspectAlertDrill(ticket)` | Legge le evidenze del worker per il ticket originale. Entrambi i metodi di esercitazione richiedono `service_role`. |
| `ackDrained({ids})` | Conferma ciò che il chiamante ha acquisito in modo durevole |
| `getSyncStatus()` | Stato attuale della sincronizzazione |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Legge una pagina limitata di metriche storiche conservate; identità admin o di servizio |
| `acknowledgeReconciliation({proofs})` | Regolarizza le evidenze conservate rispetto alle prove del database associate al payload (solo identità di servizio) |

`drainBuffer` e `readUnverifiedMetrics` accettano amministratori e macchine autenticate. Solo `service_role` può confermare un batch estratto o regolarizzare evidenze storiche. Gli amministratori ispezionano e riparano i record tramite `OmnitronNodes.reconcileNodeMetrics` sul controller. L'ispezione è il comportamento predefinito. Passare `restore: true` per la riparazione. Il controller associa ogni batch alla propria connessione autenticata del nodo. Tutti i ruoli di lettura della Console e la macchina autenticata possono chiamare `getSyncStatus`.

La replica in produzione utilizza la connessione mesh autenticata del master per estrarre batch `drainBuffer` da ciascuno slave. Il master acquisisce un batch prima di chiamare `ackDrained`; le voci in sospeso restano disponibili per nuovi tentativi fino alla conferma. Le voci rifiutate restano in sospeso. Le voci scartate definitivamente vengono registrate come errori nei log e confermate esplicitamente.

Ispezionare le voci in sospeso, l'ultima conferma, la raggiungibilità del nodo e i log della mesh durante la diagnosi della replica. Una lettura non disponibile indica uno stato sconosciuto, non una coda arretrata vuota.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario dell'host.

| Metodo | Effetto |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU, memoria, mount, interfacce esterne, container e daemon in esecuzione sull'host. Una lettura aggiornata attende una singola raccolta condivisa quando lo snapshot nella cache è scaduto. |

La webapp utilizza questo metodo per la scheda delle informazioni sull'host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` restituisce le statistiche di relay ai lettori autorizzati e ai peer macchina sul master. I worker utilizzano il protocollo autenticato `OmnitronSync` per la replica di log e metriche. Un controller conferma i dati consolidati. Vedere [evidenze di replica](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

I controller, i worker e i daemon standalone segnalano la propria partecipazione. Un controller registrato segnala inoltre il proprio lease PostgreSQL.

| Metodo | Effetto |
| --- | --- |
| `getClusterState()` | Autorità, motivo, epoca durevole, freschezza del lease, leader osservato e numero di peer |
| `stepDown()` | Declassa localmente e rilascia l'epoca di questo controller |
| `isLeader()` | Indica se questo nodo detiene un lease fresco confermato |

Tutte le operazioni di lettura richiedono viewer/operator/admin oppure un'identità di servizio del control plane. Il `stepDown` richiede un amministratore. I precedenti metodi anonimi di voto e heartbeat sono stati rimossi. L'osservazione di un lease non costituisce una barriera per gli effetti remoti; vedere [coordinamento del cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Acquisizione e interrogazione delle tracce distribuite.

| Metodo | Effetto |
| ------ | ------ |
| `ingestSpan(span)` | Invia un singolo span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Una traccia |
| `queryTraces(filter)` | Filtra per servizio / durata / stato / intervallo temporale |
| `getServiceMap()` | Topologia derivata delle chiamate tra servizi |

## Riepilogo dei ruoli di autenticazione {#auth-role-recap}

| Ruolo       | Membri                             | Capacità tipica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Ispezione in sola lettura |
| `operator`  | `operator`, `admin`                | Ciclo di vita + scalatura |
| `admin`     | solo `admin`                       | Esecuzione arbitraria, automazione, SSH, arresto, segreti, modifiche ai ruoli |
| anonimo     | chiunque abbia accesso al socket   | `ping` ed endpoint pubblici di accesso/sessione |

I metodi sullo stesso servizio possono variare per ruolo:
- `OmnitronAuth.signIn` è anonimo;
  `OmnitronAuth.getActiveSessions` richiede un qualsiasi chiamante autenticato
  (`@Public({ auth: true })`), operando sull'identità del chiamante stesso
  — non è limitato agli amministratori.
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

Lo stesso codice funziona contro un daemon remoto sostituendo l'URL
(`tcp://server:9700`).

## Anti-pattern {#anti-patterns}

- **Chiamare metodi di mutazione sul piano TCP pubblico senza
  RBAC.** I metodi di livello operator modificano lo stato delle app — esporli solo
  dietro un'autenticazione adeguata.
- **Chiamate a lunga esecuzione su RPC.** Alcuni metodi (deploy, ripristino
  di backup) possono richiedere minuti — preferire pattern fire-and-forget
  (avviare l'esecuzione; eseguire il polling dello stato) rispetto a una chiamata RPC mantenuta aperta a lungo.
- **Inviare telemetria non autenticata al daemon.** I worker gestiti conservano le voci di replica nella propria outbox. Monitorare la consegna tramite il nodo registrato e le relative ricevute di persistenza.
- **Trattare `OmnitronSync` come un'API pubblica.** È un meccanismo interno di
  comunicazione tra daemon. La sua struttura può cambiare tra una release e l'altra senza
  preavviso.

## Servizi di rilascio e audit {#release-and-audit-services}

`OmnitronRelease` fornisce `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Gli operatori possono usare `previewTests` per ispezionare una selezione di test alla
revisione del progetto richiesta prima di avviare una build. L'esecuzione della build e lo stato degli artefatti sono separati dalla cronologia dei
deployment. Consulta [Rilasci e verifica](./releases.md) per il flusso di lavoro.

`OmnitronAudit` espone `available` e `list`, entrambi limitati agli amministratori.
Verifica la disponibilità prima di interpretare un risultato vuoto come prova che non sia
stata eseguita alcuna operazione. Il registro di audit traccia chi ha richiesto modifiche al control plane
e i relativi esiti.

## Amministrazione della Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulta [Accesso alla Console](./access.md) per transazioni, audit e revoca.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulta [Area di lavoro SSH](./terminal.md) per ownership, verifica dell'host e I/O binario delimitato. Entrambi i servizi sono registrati su un master; non sono API applicative per la gestione degli utenti.


## Servizi dell'area di lavoro file {#file-workspace-services}

| File | ID servizio | Metodi | Controllo dei ruoli |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessione umana attiva / CLI locale attendibile |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identità di servizio mesh autenticata |

`OmnitronFiles` è l'API per amministratori disponibile solo sul master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Ogni chiamata rivalida l'autorità umana; le mutazioni e le letture di contenuto richiedono un intento di audit.

`OmnitronFileNode.invoke` viene eseguito su ciascun nodo e accetta il protocollo file tipizzato v1 solo per i peer di servizio del control plane autenticati. Implementa l'accesso al sistema operativo, lo staging privato e ricevute di scrittura durevoli. Non è un proxy RPC per browser o applicazioni. Consulta [Area di lavoro file](./files.md).


Le operazioni di arresto, ripresa, instradamento e handoff lato destinatario in `OmnitronProject` accettano solo una credenziale macchina autenticata.
`stopStack` e `resumeInstalledStack` le coordinano per conto di un operatore.
I nodi verificano l'ownership e l'ammissione prima di applicare un effetto. Le relative ricevute
durevoli sono disponibili al controller dopo un'interruzione del trasporto.

## Vedi anche {#see-also}

- [Daemon](./daemon.md) — il servizio `OmnitronDaemon` e il modello di autenticazione
- [Architettura](./architecture.md) — dove risiedono questi servizi
- [CLI](./cli.md) — la maggior parte dei comandi corrisponde direttamente a un metodo descritto qui
- [Console](./console.md) — la webapp utilizza gli stessi servizi
