---
sidebar_position: 6
id: "it/omnitron/services-reference"
slug: "/it/docs/omnitron/services-reference"
title: "Riferimento ai servizi"
description: "Tutti i servizi RPC esposti dal demone — nomi, metodi, ruoli."
locale: "it"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Riferimento ai servizi {#services-reference}

Consulta l'ID del servizio e il numero di metodi pubblici per il [codice sorgente indicizzato](../reference/api-index.mdx) qui sotto. Ruoli, restrizioni di trasporto e moduli abilitati determinano quali chiamate può effettuare un client. Un amministratore locale e un peer registrato utilizzano servizi diversi per esaminare un trasferimento di flusso. [Autenticazione del demone](./daemon.md#auth-flow)

Ricontrolla questa pagina dalla root del repository del sito web, sostituendo il percorso di esempio
con il tuo checkout separato del sorgente di Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Il controllo legge ogni classe di servizio e i rispettivi metodi `@Public` dal demone e dal servizio di health di Titan importato, quindi li confronta con la tabella. Consulta le
[istruzioni per il checkout del sorgente](../community/contributing.md#work-on-the-documentation).

## Indice rapido {#quick-index}

| File | ID servizio (Netron) | Metodi | Controllo ruoli (tipico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | lettura control plane (stato); admin Unix locale (indirizzo di controllo e pubblicazione Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permessi effettivi) + admin (account) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessione umana attiva / CLI locale attendibile |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (lettura + proprie conferme di lettura) + operator (modifica) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticati) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (lettura) + admin (modifica) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (cronologia) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Letture viewer, inventario e blocchi di posizionamento operator (`drainNode`/`resumeNode`), rilascio offline admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Gli operatori visualizzano l'anteprima dei grafi e inviano proposte alla room. Gli amministratori gestiscono attivazioni, consegne e conferme di lettura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | L'amministratore prepara, invita, revoca, consegna e verifica la conferma di ricezione del controller ricevente. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identità del servizio registrata e ammissione al trasferimento per probe e conferma di ricezione tra peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Inventario viewer e osservazioni dello storage, controllo container operator, ammissione storage control plane, guardie di rifiuto/ripristino e conferme di commit, azioni riservate su host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer per query e statistiche dei log, `service_role` per `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Inventario viewer, operazioni sui bundle operator, riparazione admin, esercitazioni, installazione iniziale Linux pulita, transizioni di sistema, rivalidazione della preparazione e aggiornamenti della coppia user-manager Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Ogni operazione verifica la propria identità registrata, firma o prova specifica della cerimonia. [Ripristino del proprietario](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessione umana attiva / CLI locale attendibile |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Letture viewer e revisioni di arresto; ciclo di vita operator, revisioni di avvio e verifiche dei rilasci; l'amministratore gestisce registrazioni, revisioni di host/migrazione/posizionamento, ricaricamenti del gateway locale, migrazioni di rilasci preparati, migrazioni PostgreSQL additive revisionate e protocollo dei destinatari per le credenziali macchina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventario viewer, anteprima test operator, log, build e attestazione, pruning e override admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Amministratore dell'istanza sul socket Unix locale privato. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Azioni nella room operator, strumenti con scope sul turno e adapter connessi localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Letture control plane, riparazione riservata e operazioni di esercitazione solo macchina |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (lettura); operator/admin (ingestione) |

La partecipazione al cluster è esposta su controller, worker e demoni standalone:

| File | ID servizio (Netron) | Metodi | Controllo ruoli |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | letture autenticate e step-down dell'amministratore |

Oltre al supervisore principale:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — vedi [Demone](./daemon.md#rpc-surface--omnitrondaemon-service) |

Il demone espone la propria facade delle metriche protetta da ruoli e importa il servizio di health di Titan:

| File | ID servizio | Metodi | Controllo ruoli |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Letture viewer/control plane (incluso `getStorageStatus`); `flush` operator/control plane; `cleanup` ed `evictApp` admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` pubblici, 5 metodi dettagliati richiedono accesso in lettura al control plane |

`OmnitronMetrics` richiede l'autorizzazione per ogni metodo. Usa `omnitron doctor` per verificare quali metodi diagnostici espone un determinato demone a una connessione non autenticata. Segnala l'esposizione rilevata come `auth.anonymous-surface`.

## Convenzione di denominazione {#naming-convention}

La maggior parte degli ID dei servizi utilizza il formato PascalCase `Omnitron<Subsystem>` senza
suffisso di versione. `Health@1.0.0` fa eccezione e non verrà
rinominato: l'ID è la forma versionata propria di Netron, dichiarata da
`@omnitron-dev/titan-health` per ogni applicazione che importa il
modulo, quindi non spetta a omnitron modificarlo. Interrogalo includendo il
suffisso.

## Cosa elenca `availableServices` {#what-availableservices-lists}

Quando una chiamata `query_interface` fallisce, il demone registra nei log gli ID di cui dispone.
Quell'elenco è un **sovrainsieme** di questa pagina: le applicazioni gestite registrano
i propri servizi nello stesso registro Netron. Un'applicazione può
registrare `TransformWorker` accanto ai servizi del demone.
Un nome in quell'elenco non dimostra che si tratti di un servizio del demone, e la sua assenza
da questa pagina non indica una lacuna.

Interroga i servizi tramite il meccanismo di interfaccia standard di Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

La CLI e la webapp fanno esattamente questo sotto il cofano. Le interfacce client
tipizzate per i servizi del demone sono pubblicate da
`@omnitron-dev/omnitron/dto/services` (tra cui `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
e altre); i servizi IPC interni privati tra demone e guardian su socket Unix locali
dedicati (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) non sono esposti sul bus pubblico del demone.

## Riepilogo per servizio {#per-service-summary}

Ogni sottosezione elenca i metodi che è possibile chiamare direttamente. Per i tipi completi di parametri e valori di ritorno, fare riferimento a `src/services/<name>.rpc-service.ts` e ai tipi in `src/shared/dto/` che importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regole di avviso e recapito per soglie definite dall'operatore (la metrica supera un valore, l'app è andata in crash N volte, ecc.).

| Metodo | Effetto |
| ------ | ------- |
| `getRules()` | Tutte le regole di avviso |
| `createRule(...)` | Definisce una nuova regola |
| `updateRule({id, expectedRevision?, ...})` | Aggiorna parzialmente una regola (il parametro opzionale `expectedRevision` protegge dalle modifiche concorrenti) |
| `deleteRule({id, expectedRevision?})` | Rimuove una regola (`AlertRuleTarget` con `expectedRevision` opzionale) |
| `getEvents({ruleId?, status?, limit?})` | Eventi di avvisi attivati |
| `acknowledgeAlert({alertId})` | Contrassegna come preso in carico (l'autore della presa in carico viene ricavato dalla sessione autenticata) |
| `getActiveAlerts({limit?, inboxFor?})` | Avvisi attualmente attivi e non risolti (passare `inboxFor` per proiettare lo stato di lettura per utente) |
| `markNotificationsRead({inboxFor, ids})` | Salva le conferme di lettura della posta in arrivo degli avvisi per utente (`viewer`+) |
| `getSummary()` | Conteggi aggregati (aperti / presi in carico / risolti) |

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

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` sono tutti `allowAnonymous` (l'ID sessione / il token costituisce
la credenziale). `getActiveSessions` e `changePassword` sono
`@Public({ auth: true })` — accessibili a qualsiasi chiamante autenticato, operando sulla
propria identità (senza restrizioni da amministratore).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, ripristino e pianificazione dei database.

| Metodo | Effetto |
| ------ | ------- |
| `createBackup({database, compress?, operationId?})` | Backup puntuale di un singolo database |
| `createArtifactBackup({project, stack, kind, bucket?})` | Acquisisce gli `storage-objects` (bucket esplicito) o le `tor-keys` di uno stack |
| `createAllBackups(...)` | Esegue il backup di ogni database registrato |
| `createFullBackup(...)` | Backup completo incluso lo stato non su database |
| `listBackups({database?})` | Elenca i backup disponibili |
| `restoreBackup({backupId, operationId?})` | Ripristina da un backup |
| `deleteBackup({backupId})` | Elimina un file di backup |
| `setSchedule({database, cron})` | Configura backup ricorrenti |
| `getSchedule({database})` | Legge la pianificazione corrente |
| `listSchedules()` | Tutte le pianificazioni configurate |
| `getBackupStatus()` | Budget di trasferimento effettivo del database, esiti delle pianificazioni, prossime esecuzioni e copertura degli stack |
| `removeSchedule({database})` | Rimuove una pianificazione |
| `listOperations()` | Ricevute delle operazioni di backup e ripristino in sospeso, inclusi i backup sconosciuti esaminati |
| `getOperation({id})` | Legge una ricevuta di operazione conservata, oppure `null` se assente |
| `cancelOperation({id, revision})` | Richiede l'annullamento dell'esatta revisione dell'operazione esaminata |
| `reconcileOperation({id, revision})` | Ispeziona le evidenze di esecuzione conservate dopo la perdita di titolarità del backend; non riesegue mai l'effetto |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra la decisione di un amministratore di consentire un nuovo backup preservando al contempo l'esito sconosciuto e la restrizione di ripristino; disponibile dalla versione 0.4.13 |

Pilotato dai comandi `omnitron backup`. Le letture (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) richiedono il ruolo
`viewer`; ogni mutazione richiede `admin`.

Un ID operazione identifica un singolo tentativo;
riutilizzarlo non esegue nuovamente il backup o il ripristino. Leggere l'ultima ricevuta
prima di procedere all'annullamento o alla riconciliazione: una revisione modificata viene rifiutata. L'annullamento
può restituire `cancelling` o `unknown` finché il completamento non è confermato e non
annulla le scritture su database già applicate da un ripristino. La riconciliazione osserva la
risorsa di esecuzione registrata; non può dedurre il successo dalla mancanza di un processo né
rieseguire un'operazione non confermata. La revisione amministrativa registra l'attore autenticato
e la revisione esatta; non certifica un archivio né arresta un executor. Vedere
[revisione dei backup sconosciuti](./cli.md#backup-unknown-review) per l'ammissione online/offline
e il requisito di runtime compatibile.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Accesso di compatibilità ai record storici delle operazioni per singola app.

| Metodo | Effetto |
| ------ | ------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Rifiuta l'operazione: utilizzare il flusso di distribuzione per release/stack |
| `rollback({app, deployedBy?})` | Rifiuta prima di qualsiasi mutazione; selezionare la release precedente tramite il flusso di lavoro dello stack |
| `getHistory({app?, limit?})` | Record delle operazioni legacy conservati; le etichette non costituiscono evidenza degli artefatti |
| `listDeployableApps()` | Elenco vuoto: non è installato alcun executor di artefatti per singola app |

Le etichette storiche delle strategie vengono conservate come richieste registrate, non come prova di un rollout effettivamente implementato.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Individuazione dei target gestiti da Omnitron tramite Docker e SSH.

| Metodo | Effetto |
| ------ | ------- |
| `discoverContainers()` | Scansiona Docker locale |
| `discoverNodes({hosts})` | Scansiona tramite SSH gli host specificati |
| `scanAll()` | Scansione combinata |

Utilizzato da `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Bus di eventi inter-processo su Netron. La webapp si sottoscrive qui per
gli aggiornamenti live della UI.

| Metodo | Effetto |
| ------ | ------- |
| `subscribe({channels, ...})` | Registra un sottoscrittore; restituisce `subscriberId` |
| `unsubscribe()` | Rimuove la sottoscrizione di proprietà della connessione chiamante |
| `getStats()` | Numero di sottoscrittori |

Tutti e tre i metodi ammettono i viewer. La pubblicazione è interna al daemon.

Le costanti tipizzate dei canali e i payload degli eventi vengono esportati da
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

Operazioni sulla flotta tra nodi: registrazione dei nodi, svuotamento (drain), impostazione dei ruoli.

| Metodo | Effetto |
| ------ | ------- |
| `listNodes()` | Tutti i nodi registrati |
| `getNode({nodeId})` | Ispeziona un singolo nodo |
| `getSummary()` | Stato di salute / conteggi aggregati |
| `registerNode(registration)` | Aggiunge un nodo alla flotta |
| `removeNode({nodeId})` | Rimuove un nodo |
| `setRole({nodeId, role})` | Promuove / declassa un nodo |
| `drainNode({nodeId})` | Imposta un blocco al posizionamento degli endpoint (`{ success, drainRevision }`); i processi in esecuzione rimangono attivi |
| `resumeNode({nodeId, drainRevision})` | Rimuove un blocco al posizionamento quando il nodo ha un heartbeat recente (`<= 30s`) e una `drainRevision` corrispondente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Rimuove un blocco al posizionamento su un nodo offline e lo contrassegna come offline (`admin`) |

Le letture (`listNodes`, `getNode`, `getSummary`) richiedono `viewer`;
gli aggiornamenti dell'inventario e i blocchi al posizionamento (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
richiedono `operator`; `releaseOfflineNode` richiede `admin`. Lo scheduler registra la liveness locale rispetto alla propria registrazione.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sonde di integrità attive — esegue controlli HTTP / TCP / DB su richiesta.

| Metodo | Effetto |
| ------ | ------- |
| `checkApp({appName, port?})` | Sonda una singola app |
| `checkApps()` | Sonda tutte le app |
| `checkInfrastructure()` | Sonda Postgres / Redis / ecc. |
| `checkAll()` | Report completo sullo stato di salute della piattaforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventario dell'infrastruttura sottoposta a provisioning, controllo dei container e ingress di proprietà dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getState()` | Stato completo dell'infrastruttura (container, env, reti) |
| `listContainers({owner?}?)` | Tutti i container gestiti (filtro opzionale `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Host / porta / credenziali risolti per un servizio logico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Mostra le ultime righe dei log di un container |
| `startContainer({container, expectedContainerId?})` | Avvia un container gestito (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Arresta un container gestito (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Rimuove un container gestito (`ManagedContainerTarget`) |
| `reviewStack` | Ispeziona l'infrastruttura di uno stack esistente ai fini della conservazione senza riconciliarla |
| `provisionStack` / `inspectHostServices` | Riconcilia o ispeziona l'infrastruttura sull'host di esecuzione |
| `observeHostStartup` | Interroga unità host selezionate senza leggere righe di comando, log o credenziali |
| `selectGatewayModule` | Verifica e seleziona il modulo Lua esaminato su un gateway conservato sotto l'arresto del destinatario |
| `configureHostIngress` / `getHostIngress` | Configura la titolarità dell'ingress oppure legge lo stato configurato/osservato |
| `checkHostIngress` / `validateHostIngress` | Ispeziona la modifica proposta e convalida gli input di pubblicazione |
| `applyHostIngress` / `removeHostIngress` | Pubblica o rimuove l'ingress di un proprietario con controlli sulla generazione |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Ripristina un proprietario o annulla un subentro utilizzando la generazione attesa |
| `recoverHostIngress` | Ripristina una pubblicazione dell'ingress interrotta |
| `observeStorage` / `storageActivity` | Legge i margini di archiviazione locali, i limiti di mount (`readyDecline?`, `commitReceipts?`) e le prenotazioni attive/in pausa dei batch di archiviazione (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Ispeziona, protegge rifiuti non approvati o sessioni di ripristino esclusive, prenota, invia, regola e conferma le ricevute di commit conservate per ticket di batch di archiviazione del controller con limiti definiti (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` accetta i parametri opzionali `declineId`, `headroom`, `commitKey` e `commitSuccessor` (`StorageStatusRequest`) e riporta `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` e `commitReceipt`; `guardStorageDecline` impedisce a un controller obsoleto di accettare una seconda scrittura dopo un rifiuto non approvato; `guardStorageRecovery` / `readStorageRecovery` assegnano e rilasciano una sessione di ripristino successore per ambito; `acknowledgeStorageCommit` rilascia uno slot di regolamento `retainCommit: true` conservato dopo la conferma locale; supporta `observedSettlement: true`, associazione `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` aggiornato post-scrittura e ritiro non reclamato tramite `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

I viewer possono leggere l'inventario e i log. Avviare, arrestare e rimuovere container
richiede un operatore o un amministratore. Dettagli di connessione, provisioning, ispezione dell'host
e selezione del gateway ammettono operatori, amministratori e macchine autenticate.
Configurazione dell'ingress, rollback del subentro e ripristino richiedono `admin`
o `service_role`. Una credenziale di servizio concede esclusivamente i metodi che la ammettono.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integrazione con Kubernetes.

| Metodo | Effetto |
| ------ | ------- |
| `listPods({namespace?, labelSelector?})` | Elenca i pod |
| `getPod({name, namespace?})` | Recupera un pod |
| `deletePod({name, namespace?})` | Elimina un pod |
| `getPodLogs({name, namespace?, tail?})` | Mostra la coda dei log |
| `listDeployments({namespace?})` | Elenca i deployment |
| `scaleDeployment({name, replicas, namespace?})` | Scala il deployment |
| `restartDeployment({name, namespace?})` | Esegue un rolling restart |
| `listServices({namespace?})` | Elenca i service |
| `execInPod({pod, command, namespace?})` | Esegue un comando nel pod |

Gestito da `omnitron k8s ...`. Ogni metodo richiede `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Interrogazione e streaming dei log.

| Metodo | Effetto |
| ------ | ------- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra i log |
| `getLogStats()` | Statistiche su dimensione e rotazione dei log per app |
| `getIngestionStats()` | Totali acquisiti/scartati e profondità del buffer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Ultime `tail` voci, dalla più vecchia alla più recente (predefinito 100) |
| `readLocalLaunchLogs({handles, ...})` | Impagina le righe locali del database `logs` sul destinatario (`nodeId IS NULL`) per gli handle confermati e la finestra di avvio (`service_role`) |

`omnitron logs` richiama `queryLogs` o `streamLogs`. Si noti che
il filtro full-text è `search`, non `grep`, e `streamLogs` esegue un
polling — restituisce una pagina che termina al momento corrente, non mantiene aperta una
sottoscrizione.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Usa `OmnitronNodes` per verificare una macchina registrata, ispezionare la sua cronologia di stato o gestirne il software. Consulta [Distribuzione e ripristino su Linux](./cluster.md#linux-system-delivery) per l'ordine delle operazioni.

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
| Ripristino dello stage passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Installazione iniziale di Linux (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; richiede una build pulita del controller ed esegue l'audit di `node.initial.<phase>`) |
| Distribuzione e attivazione del sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Aggiornamenti della coppia user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Aggiornamenti | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout del backend gestito | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (che espone `preflightSelectionRevision` su `KernelRolloutTarget`) |

Include il meccanismo della barra di uptime utilizzato dalla webapp per disegnare
le barre di disponibilità verdi/gialle/rosse.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automazione Xec e shell, condivisa tra Console, CLI e MCP locale. A partire da Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e gli ID di esecuzione stabili generati dal chiamante condividono un unico contratto di esecuzione durevole. Tutti i metodi richiedono `admin`; una sessione umana viene riconvalidata al confine del servizio. Le mutazioni devono registrare un intento di audit prima di produrre effetto.

| Metodo | Effetto |
| ------ | ------- |
| `createPipeline(definition)` | Definisce una pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Sostituisce in modo condizionale la definizione revisionata, preservandone ID e cronologia delle esecuzioni |
| `getPipeline({id, workspace?})` | Legge una pipeline, la sua revisione e la capacità di aggiornamento condizionale |
| `listPipelines(query?)` | Elenca le definizioni registrate (query opzionale di paginazione/filtro) |
| `listWorkspace({project, stack?, limit?})` | Restituisce le definizioni e i riepiloghi storici delle esecuzioni per il workspace selezionato. Le definizioni usano i target correnti e le esecuzioni usano i target registrati all'ammissione. |
| `deletePipeline({id})` | Elimina una pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Rende persistente una richiesta stabile senza eseguirla |
| `startRun({runId, expectedDigest, params?})` | Acquisisce una sola volta la richiesta revisionata oppure ne recupera la ricevuta esistente |
| `resumeRun({runId, expectedDigest, params?})` | Prosegue dal checkpoint revisionato, preservando il lavoro completato e bloccando gli effetti incerti |
| `reconcileRun({runId})` | Ispeziona le ricevute di avvio remoto senza eseguire il dispatch, mantenendo la convergenza del target o un esito sconosciuto |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e avvia tramite lo stesso contratto basato su ID di esecuzione stabile |
| `cancelRun({runId})` | Richiede l'annullamento e attende l'esecuzione di proprietà, restituendo `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Restituisce una singola esecuzione con output per step limitato, `remoteOutcome?: 'completed' \| 'unconfirmed'` e diagnostica |
| `listRuns({pipelineId?, limit?})` | Riepiloghi storici limitati; esclude l'output degli step e i parametri |
| `inspectPhysicalRestore({project, stack, ...})` | Ispeziona una prova di ripristino fisico di PostgreSQL e le relative evidenze registrate |

Consulta [Automazione Xec](./automation.md) per limiti di esecuzione, revisione delle modifiche, annullamento e ripristino dai guasti. Uno step `kind: "release"` trasporta un `PipelineReleaseTarget`: progetto registrato, stack, app, identità dell'artefatto produttore ed entry compilato relativo al pacchetto. L'owner residente verificato fornisce l'eseguibile. I record `PipelineReleaseExecution` per singolo tentativo mantengono le evidenze osservate dell'installazione e dell'owner separate dalla definizione salvata. Consulta [step di release fissati](./automation.md#execute-a-pinned-release). Un processo figlio non è una sandbox per codice agente non attendibile.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` è riservato agli amministratori: acquisisce le dichiarazioni di bootstrap in processi figli con risorse limitate e rende persistente l'ultimo snapshot riuscito. Restituisce `refreshed` e `failures` per applicazione, mantenendo i metadati precedenti in caso di errore. Le operazioni in sola lettura `getTopology` e `getTopologyWorkspace` segnalano la sorgente della dichiarazione, l'ora di acquisizione e gli avvisi di copertura senza importare il codice di bootstrap. Consulta [copertura delle dichiarazioni](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` è un'operazione esplicita per i ruoli in sola lettura (`viewer`). Confronta gli hash e i conteggi dei byte degli archivi conservati con il catalogo dei rilasci, segnala i punti di ingresso installati modificati e i metadati di build del framework, e non crea mai ricevute di avvio. La sua controparte sul nodo, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, accetta chiavi canoniche dell'inventario dell'owner e ammette lettori umani oltre a identità di servizio del cluster autenticate. Entrambe sono in sola lettura, limitate e assenti dal polling di stato. Consulta [evidenze di rilascio](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` è un'operazione per `viewer`. Restituisce verifiche dei prerequisiti con timestamp, modifiche pianificate e copertura esplicitamente non verificata senza eseguire il provisioning né importare i bootstrap delle applicazioni. I nomi delle configurazioni importate si risolvono nello stesso ambito di runtime di Start; il report conserva i nomi pubblici del progetto e dello stack. I lettori concorrenti condividono un'ispezione già in corso. Consulta [idoneità prima dell'avvio](./console.md#stacks).

Il registro dei progetti e degli stack espone controlli sui rilasci, operazioni sugli account, proprietà dell'infrastruttura e ricevute del ciclo di vita per nodo.

| Categoria di metodi | Metodi |
| ------------------- | ------ |
| Progetti | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Applicazioni e topologia di progetto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace di destinazione | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventario degli stack | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo di vita | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Proprietà dell'infrastruttura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configurazione dell'host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Account dello stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Arresto e ripresa del destinatario | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Instradamento e passaggio di consegne del destinatario | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posizionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparazione del rilascio | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrazione e ripristino | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Distribuzione | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` e `migrateRelease` (riservati agli amministratori) esaminano ed eseguono le migrazioni di rilascio locali preparate sui binding PostgreSQL conservati con registri per programma (rifiutate da `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (riservato agli amministratori) associa contatori di tentativi monouso del controller per la distribuzione ripristinabile dei rilasci, `checkRelease`/`deployReviewedRelease` accettano `applicationChange` (`{ add }` o `{ returnOf }`) sotto `infrastructure: 'preserve'`, e `stackMaintenance` supporta inoltre le azioni di manutenzione esaminate per coppia di utenti `'review' | 'hold' | 'verify' | 'release'` con `userHold` (restituendo `UserMaintenanceReceipt` e `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` è riservato agli amministratori. Senza `review`, genera un'anteprima del ricaricamento locale del gateway nell'albero di lavoro per una singola modifica `lua/*.lua` tra due commit Git distinti di 40 caratteri rispetto al checkout montato e al container conservato (`operation: 'reload'` o `'adopt'`). Passando `retainedStop` (l'UUID v4 in minuscolo dell'arresto `--keep-infrastructure` completato corrente su uno stack locale disabilitato) viene esaminato un gateway di checkout a freddo senza avviare le applicazioni (`savedStart: null`, `launch: 'separate-review-required'`). Passando il digest SHA-256 `review` di 64 caratteri restituito viene applicata quell'esatta transizione e viene registrato l'audit `project.infrastructure.reload-gateway` (includendo `retainedStop` quando presente) senza registrare percorsi locali, contenuti di file o osservazioni dei worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (entrambi riservati agli amministratori) coordinano il ripristino esaminato dopo un caricamento diretto del gateway rifiutato. `reviewGatewayPreparation` verifica entrambi gli alberi delle applicazioni installate, il selettore diretto, la generazione servita e le evidenze del rifiuto sotto un lease dell'host, restituendo `{ gatewayReview }`. Passando `gatewayReview` a `retryPublishedApplications` viene eseguito un singolo nuovo tentativo solo statico senza reinstallare le applicazioni, modificare il selettore o ricaricare il gateway.

`updateProject({ name, path })` modifica la posizione registrata preservando il nome del progetto, la cronologia di registrazione, le impostazioni degli stack abilitati e il namespace del workspace. Il nome base della directory non costituisce una richiesta di rinomina. Arresta gli stack in esecuzione o in fase di avvio prima di spostare un progetto in un'altra directory di rilascio. La configurazione viene ricaricata dal nuovo percorso all'avvio successivo. Un percorso rifiutato lascia invariata la registrazione. Usa una directory di rilascio immutabile per gli aggiornamenti; un collegamento simbolico `current` mutabile può altrimenti creare discrepanze tra le definizioni dei processi e le identità dei pacchetti installati.

Ruoli: tutte le letture (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) richiedono `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` richiedono `operator`; il CRUD dei progetti (`addProject`, `updateProject`, `removeProject`) e il CRUD degli stack (`createStack`, `deleteStack`) richiedono `admin`. Anche le mutazioni di destinazione (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) richiedono `admin`. Rendono persistente l'intento di destinazione, non una configurazione di distribuzione eseguibile. Consulta il [contratto del workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` condividono la stessa modalità booleana rigorosa. Se omessa o impostata su `false`, rimuove i container dello stack dopo l'arresto delle applicazioni; `true` conserva i container e la relativa proprietà. Stringhe, numeri e `null` non sono validi. La modalità fa parte del digest di revisione, del piano del nodo e del permesso firmato del cluster; cambiarla invalida la revisione. Una ricevuta di conservazione confermata registra `keepInfrastructure: true`, `keptContainers` e un elenco `removedContainers` vuoto. Il campo pubblico `stopOperation.keepInfrastructure` propaga la modalità selezionata attraverso i ricaricamenti della pagina e del backend. La conservazione preserva la selezione del rilascio ma disabilita l'avvio automatico delle applicazioni, esattamente come un arresto completo. Non aggiunge un percorso di esecuzione riservato ai soli amministratori né concede a un `viewer` il permesso di eseguire mutazioni.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD cifrato dei segreti.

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

Sincronizzazione dello stato tra demoni (da servizio a servizio, utilizzata in modalità cluster).

| Metodo | Effetto |
| ------ | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Preleva i dati di sincronizzazione in sospeso |
| `issueAlertDrill()` | Accoda un incidente di test contrassegnato sul worker per il controller autenticato |
| `inspectAlertDrill(ticket)` | Legge le evidenze del worker per il ticket originale. Entrambi i metodi di esercitazione richiedono `service_role`. |
| `ackDrained({ids, receipt?})` | Conferma ciò che il chiamante ha acquisito in modo durevole |
| `getSyncStatus()` | Stato attuale della sincronizzazione |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Legge una pagina delimitata di metriche storiche conservate; identità admin o di servizio |
| `acknowledgeReconciliation({proofs})` | Regolarizza le evidenze conservate rispetto alle prove del database associate al payload (solo identità di servizio) |

`drainBuffer` e `readUnverifiedMetrics` accettano amministratori e macchine autenticate. Solo `service_role` può confermare un batch svuotato o regolarizzare le evidenze storiche. Gli amministratori ispezionano e riparano i record tramite `OmnitronNodes.reconcileNodeMetrics` sul controller. L'ispezione è l'impostazione predefinita. Passa `restore: true` per la riparazione. Il controller associa ciascun batch alla propria connessione al nodo autenticata. Tutti i ruoli di lettura della Console e la macchina autenticata possono chiamare `getSyncStatus`.

La replica in produzione utilizza la connessione mesh autenticata del master per prelevare i batch di `drainBuffer` da ciascuno slave. Il master acquisisce un batch prima di chiamare `ackDrained`; le voci in sospeso restano disponibili per nuovi tentativi fino alla conferma. Le voci rifiutate restano in sospeso. Le voci scartate definitivamente vengono registrate come errori e confermate esplicitamente.

Ispeziona le voci in sospeso, l'ultima conferma, la raggiungibilità dei nodi e i log mesh durante la diagnosi della replica. Una lettura non disponibile equivale a uno stato sconosciuto, non a un backlog vuoto.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventario dell'host.

| Metodo | Effetto |
| ------ | ------- |
| `getSnapshot({ fresh?, section? }?)` | CPU dell'host, memoria, mount, interfacce esterne, container e demone in esecuzione. Una lettura aggiornata attende una raccolta condivisa quando lo snapshot in cache è scaduto; passa `{ fresh: true, section: 'disks' }` per un `DiskSnapshot` leggero. |

La web app utilizza questo metodo per la scheda delle informazioni sull'host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metodo | Ruolo | Effetto |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statistiche di relay per lettori autorizzati e peer macchina sul master |
| `previewReset({ scope })` | `admin` | Visualizza in anteprima le dimensioni delle tabelle interessate (`TelemetryResetPreview`) ed emette un UUID di revisione monouso valido per 2 minuti |
| `resetHistory({ scope, review })` | `admin` | Verifica la revisione associata, tronca le tabelle selezionate ed esegue il commit della ricevuta di audit `telemetry.reset` in un'unica transazione (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Cerca il `TelemetryResetResult` confermato (o `null`) dopo la perdita di una risposta di conferma |

I worker utilizzano il protocollo autenticato `OmnitronSync` per la replica di log e metriche; un controller conferma i dati di cui è stato eseguito il commit (vedi [evidenze di replica](./cluster.md)).

Le operazioni di reset richiedono un controller PostgreSQL con archiviazione di audit abilitata (i worker/slave e i demoni solo SQLite le rifiutano). Ogni revisione è vincolata a `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) del chiamante e all'identità del database/tabella (`oid` e `pg_relation_filenode`), scade dopo 120 secondi e viene consumata prima dell'inizio dell'esecuzione sul database.

I DTO condivisi e i type guard a runtime vengono esportati da `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`. Vedi [`omnitron telemetry reset`](./cli.md#telemetry-reset) e [Ripristino della cronologia della telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

I controller, i worker e i demoni standalone segnalano la propria partecipazione. Un controller registrato segnala inoltre il proprio lease PostgreSQL.

| Metodo | Effetto |
| --- | --- |
| `getClusterState()` | Autorità, motivazione, epoca durevole, freschezza del lease, leader osservato e numero di peer |
| `stepDown()` | Declassa localmente e rilascia l'epoca di questo controller |
| `isLeader()` | Indica se questo nodo detiene un lease recente confermato |

Tutte le letture richiedono il ruolo viewer/operator/admin oppure un'identità di servizio del control plane. Lo step-down richiede un amministratore. I precedenti metodi anonimi di voto e heartbeat sono stati rimossi. L'osservazione di un lease non costituisce un fencing per gli effetti remoti; vedi [coordinamento del cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Acquisizione e interrogazione delle tracce distribuite.

| Metodo | Effetto |
| ------ | ------- |
| `ingestSpan(span)` | Invia un singolo span |
| `ingestBatch({spans})` | Invia più span |
| `getTrace({traceId})` | Una singola traccia |
| `queryTraces(filter)` | Filtra per servizio / operazione / durata / tag / intervallo temporale |
| `getServiceMap()` | Topologia derivata delle chiamate tra servizi |

## Riepilogo dei ruoli di autenticazione {#auth-role-recap}

| Ruolo       | Membri                             | Capacità tipiche |
| ----------- | ---------------------------------- | ---------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Ispezione in sola lettura |
| `operator`  | `operator`, `admin`                | Ciclo di vita + scalabilità |
| `admin`     | solo `admin`                       | Esecuzione arbitraria, automazione, SSH, arresto, segreti, modifica dei ruoli |
| anonimo     | chiunque abbia accesso al socket   | `ping` ed endpoint pubblici di accesso/sessione |

I metodi sullo stesso servizio possono variare per ruolo:
- `OmnitronAuth.signIn` è anonimo;
  `OmnitronAuth.getActiveSessions` richiede qualsiasi chiamante autenticato
  (`@Public({ auth: true })`), operando sull'identità del chiamante stesso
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

Lo stesso codice funziona con un demone remoto sostituendo l'URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` esporta anche helper condivisi del control plane, tra cui `isLostRpcAcknowledgement` (che distingue la perdita ambigua del trasporto dal rifiuto RPC confermato), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` e `projectStarterOptions`.

### Dichiarazioni di bootstrap solo per richieste — `defineRequestOnly` {#define-request-only}

Quando un artefatto di bootstrap sigillato deve accettare richieste su un offset di porta traslato rimandando i task in background con effetti collaterali fino a una verifica esplicita, esporta la sua definizione con `defineRequestOnly(input, spec)` da `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Filtra i moduli solo in background privi di porte in ascolto o topologia esposta, applica `spec.portOffset` e sigilla gli hook del ciclo di vita in modo che i lettori di metadati e i normali proprietari dei processi non possano avviare accidentalmente i worker differiti.

## Anti-pattern {#anti-patterns}

- **Chiamare metodi mutanti sul piano TCP pubblico senza RBAC.** I metodi di livello operator modificano lo stato dell'app: esponili solo dietro un'autenticazione adeguata.
- **Chiamate a lunga durata su RPC.** Alcuni metodi (deploy, ripristino di backup) possono richiedere minuti: preferisci pattern fire-and-forget (avvia l'esecuzione; esegui il polling dello stato) rispetto a una chiamata RPC mantenuta aperta a lungo.
- **Inviare telemetria non autenticata al demone.** I worker gestiti conservano le voci di replica nel proprio outbox. Monitora la consegna tramite il nodo registrato e le relative ricevute di persistenza.
- **Trattare `OmnitronSync` come un'API pubblica.** È un meccanismo interno da demone a demone. La struttura può cambiare tra una release e l'altra senza preavviso.

## Servizi di release e audit {#release-and-audit-services}

`OmnitronRelease` fornisce `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e `deployments`. Gli operatori possono usare `previewTests` per ispezionare una selezione di test alla revisione del progetto richiesta prima di avviare una build; sia `projectCommit` sia `testBase` accettano OID Git completi in minuscolo SHA-1 a 40 caratteri o SHA-256 a 64 caratteri e devono condividere lo stesso formato oggetto. `prune` (solo admin) accetta uno scope `project` opzionale, protegge le selezioni attive dello stack (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ed evidenze di worker o consumer) insieme alla cronologia di audit, rifiuta il legacy `apply: true` e richiede il digest `review` esadecimale a 64 caratteri restituito dalla sua anteprima prima di eliminare gli artefatti. Nell'archivio privato delle release predefinito del controller (quando `OMNITRON_RELEASES_DIR` non è impostato e nessuna build è attiva o in coda), i deployment confermati delle applicazioni ritirano inoltre automaticamente gli archivi obsoleti non referenziati preservando i target di rollback, i percorsi gateway `statics/`, l'identità del manifest e i log di preparazione (registrando voci di audit `release.retention.archived` o `release.retention.deferred`). L'esecuzione della build e lo stato degli artefatti sono separati dalla cronologia dei deployment. Vedi [Release e verifica](./releases.md) per il flusso di lavoro.

`OmnitronAudit` espone `available` e `list`, entrambi riservati agli amministratori. Verifica la disponibilità prima di interpretare un risultato vuoto come prova che non sia stata eseguita alcuna operazione. Il registro di audit registra chi ha richiesto modifiche al control plane e i relativi esiti.

## Amministrazione della Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Vedi [Accesso alla Console](./access.md) per transazioni, audit e revoca.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Vedi [Area di lavoro SSH](./terminal.md) per proprietà, verifica dell'host e I/O binario limitato. Entrambi i servizi sono registrati su un master; non sono API di gestione utenti dell'applicazione.

## Metodi aggiuntivi dei servizi del demone {#additional-daemon-service-methods}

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessione umana attiva / CLI locale attendibile |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | identità di servizio mesh autenticata |

`OmnitronFiles` è l'API per amministratori disponibile solo sul master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Ogni chiamata rivalida l'autorità umana; le mutazioni e le letture di contenuto richiedono un intento di audit.

`OmnitronFileNode` viene eseguito su ciascun nodo ed espone `invoke` (il protocollo file tipizzato v1 per l'accesso al sistema operativo, lo staging privato e le ricevute di scrittura durevoli) e `confirmArchiveRetirement` (notifica per il ricevitore solo slave che verifica gli archivi di trasferimento ritirati dopo la promozione confermata della release) esclusivamente per peer di servizio autenticati del control plane (`service_role`). Non è un proxy RPC per browser o applicazioni. Vedi [Area di lavoro file](./files.md).


Le operazioni lato destinatario di arresto, ripresa, instradamento e handoff in `OmnitronProject` accettano esclusivamente una credenziale macchina autenticata. `stopStack` e `resumeInstalledStack` le coordinano per conto di un operatore. I nodi verificano la proprietà e l'ammissione prima di applicare un effetto. Le relative ricevute durevoli sono disponibili per il controller dopo un'interruzione del trasporto.

`OmnitronProject` coordina inoltre le migrazioni additive PostgreSQL sottoposte a revisione tramite sei metodi (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), delegando il fencing dei writer e la persistenza durevole dell'esito al servizio locale indipendente su socket Unix del destinatario `OmnitronPreservedDataOwner` (`serveMigrationDataOwner` da `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` espone inoltre `markNotificationsRead` (e `inboxFor` su `notifications`) insieme a `OmnitronAlerts.markNotificationsRead` per sincronizzare le ricevute di lettura della casella privata su Netron (`daemon.inbox_changed`). Le mutazioni sui container in `OmnitronInfra` accettano `ManagedContainerTarget` (`expectedContainerId`) in modo che un'azione obsoleta non possa agire su un container ricreato. Vedi [Migrazioni additive PostgreSQL con revisione](./migrations.md#reviewed-additive-postgres-migrations).

## Vedi anche {#see-also}

- [Demone](./daemon.md) — il servizio `OmnitronDaemon` + modello di autenticazione
- [Architettura](./architecture.md) — dove risiedono questi servizi
- [CLI](./cli.md) — la maggior parte dei comandi corrisponde direttamente a un metodo qui
- [Console](./console.md) — la webapp utilizza gli stessi servizi
