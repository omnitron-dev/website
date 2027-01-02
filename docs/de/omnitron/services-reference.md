---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Service-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service – Namen, Methoden, Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# Service-Referenz {#services-reference}

Schlagen Sie die Service-ID und die Anzahl der öffentlichen Methoden für den [indizierten Quellcode](../reference/api-index.mdx) unten nach. Rollen, Transporteinschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um eine Flow-Übertragung zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite vom Stammverzeichnis des Website-Repositorys aus erneut und ersetzen Sie dabei den Beispielpfad durch Ihren separat bezogenen Omni-Quellcode-Checkout:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Die Prüfung liest jede Service-Klasse und ihre eigenen `@Public`-Methoden aus dem Daemon und dem importierten Titan-Health-Service aus und vergleicht sie anschließend mit der Tabelle. Siehe die [Anleitung zum Quellcode-Checkout](../community/contributing.md#work-on-the-documentation).

## Kurzübersicht {#quick-index}

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate (typisch) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | Control-Plane-Lesezugriff (Status); lokaler Unix-Administrator (Control-Adresse und Console-Veröffentlichung) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | Viewer (effektive Berechtigungen) + Admin (Konten) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | Viewer (Lesen + eigene Lesebestätigungen) + Operator (Änderungen) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | Admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | gemischt (5 allowAnonymous; 2 authentifiziert) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | Viewer (Lesen) + Admin (Änderungen) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | Viewer (Verlauf) + Operator (Deploy/Rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | Viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | Viewer (Subscribe, Unsubscribe, Statistiken) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer-Lesezugriffe, Operator-Bestand & Platzierungssperren (`drainNode`/`resumeNode`), Admin-Offline-Freigabe |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatoren erstellen eine Vorschau von Graphen und reichen Raum-Vorschläge ein. Administratoren verwalten Aktivierungen, Zustellungen und Lesebestätigungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator bereitet vor, lädt ein, widerruft, liefert aus und prüft die Empfangsbestätigung des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Übertragungszulassung für Peer-Probe und Empfangsbestätigung. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | Viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | Viewer-Bestand & Speicherbeobachtungen, Operator-Container-Steuerung, Control-Plane-Speicherzulassung & Ablehnungs-Guards, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | Admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | Viewer für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | Viewer-Bestand, Operator-Bundle-Operationen, Admin-Reparatur, Übungen, Systemübergänge, erneute Vorbereitungsvalidierung und Aktualisierungen von Linux-User-Manager-Paaren |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft ihre registrierte Identität, Signatur oder zeremoniespezifischen Nachweis. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer-Lesezugriffe und Stopp-Prüfungen; Operator-Lebenszyklus, Start-Prüfungen und Release-Prüfungen; Administrator verwaltet Registrierungen, Host-/Migrations-/Platzierungsprüfungen, lokale Gateway-Reloads, vorbereitete Release-Migrationen, geprüfte additive PostgreSQL-Migrationen und das Empfängerprotokoll für Maschinen-Anmeldeinformationen |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer-Bestand, Operator-Testvorschau, Logs, Build und Attestierung, Admin-Bereinigung und Überschreibungen |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanz-Administrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator-Raumaktionen, Turn-bezogene Tools und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | Admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Control-Plane-Lesezugriffe, eingeschränkte Reparatur und reine Maschinen-Übungsoperationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | Viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | Viewer (Lesen); Operator/Admin (Ingestion) |

Die Cluster-Teilnahme wird auf Controllern, Workern und Standalone-Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authentifizierte Lesezugriffe und Administrator-Step-down |

Sowie der zentrale Supervisor:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt – siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metrik-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer-/Control-Plane-Lesezugriffe (einschließlich `getStorageStatus`); Operator/Control-Plane `flush`; Admin `cleanup` und `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentlich `live` und `ready`, 5 detaillierte Methoden erfordern Control-Plane-Lesezugriff |

`OmnitronMetrics` erfordert eine Autorisierung für jede Methode. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon gegenüber einer nicht authentifizierten Verbindung offenlegt. Das Tool meldet die beobachtete Offenlegung als `auth.anonymous-surface`.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden das PascalCase-Muster `Omnitron<Subsystem>` ohne Versionssuffix. `Health@1.0.0` bildet die Ausnahme und wird nicht umbenannt: Die ID entspricht Netrons eigener versionierter Form, die von `@omnitron-dev/titan-health` für jede Anwendung deklariert wird, die das Modul importiert, sodass sie nicht von Omnitron geändert werden kann. Fragen Sie sie daher inklusive des Suffixes ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn ein `query_interface` fehlschlägt, protokolliert der Daemon die ihm bekannten IDs. Diese Liste ist eine **Obermenge** dieser Seite: Verwaltete Anwendungen registrieren ihre eigenen Services in derselben Netron-Registry. Eine Anwendung kann neben den eigenen Services des Daemons `TransformWorker` registrieren. Ein Name in dieser Liste ist kein Beleg für einen Daemon-Service, und sein Fehlen auf dieser Seite ist kein Beleg für eine Lücke.

Fragen Sie Services über den Standard-Interface-Mechanismus von Netron ab:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Die CLI und die Webanwendung tun genau das unter der Haube. Typisierte Client-Interfaces für die Daemon-Services werden über `@omnitron-dev/omnitron/dto/services` veröffentlicht (darunter `IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService` und weitere); private interne Daemon-/Guardian-IPC-Services auf dedizierten lokalen Unix-Sockets (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) werden nicht auf dem öffentlichen Daemon-Bus bereitgestellt.

## Zusammenfassung pro Service {#per-service-summary}

Jeder Unterabschnitt führt die Methoden auf, die Sie direkt aufrufen können. Die vollständigen Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts` sowie in den dort importierten `src/shared/dto/`-Typen.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alarmregeln und Zustellung für von Operatoren definierte Schwellenwerte (Metrik überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Wirkung |
| ------ | ------ |
| `getRules()` | Alle Alarmregeln |
| `createRule(...)` | Eine neue Regel definieren |
| `updateRule({id, expectedRevision?, ...})` | Eine Regel aktualisieren (optionales `expectedRevision` schützt vor gleichzeitigen Änderungen) |
| `deleteRule({id, expectedRevision?})` | Eine Regel entfernen (`AlertRuleTarget` mit optionalem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alarm-Events |
| `acknowledgeAlert({alertId})` | Als bestätigt markieren (der Bestätigende wird aus der authentifizierten Session abgeleitet) |
| `getActiveAlerts({limit?, inboxFor?})` | Aktuell ausgelöste, ungelöste Alarme (`inboxFor` übergeben, um den Lesestatus pro Benutzer zu projizieren) |
| `markNotificationsRead({inboxFor, ids})` | Lesebestätigungen für den Alarm-Posteingang pro Benutzer persistieren (`viewer`+) |
| `getSummary()` | Aggregierte Zählerstände (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Session-Verwaltung, JWT-Ausstellung.

| Methode | Wirkung |
| ------ | ------ |
| `signIn(credentials)` | Eine Session starten; gibt JWT + Session-ID zurück |
| `validateToken({token})` | Ein JWT verifizieren; gibt Claims zurück |
| `validateSession({sessionId})` | Eine Session-ID verifizieren |
| `refreshSession({sessionId})` | Ablaufzeit der Session verlängern |
| `signOut({sessionId})` | Session beenden |
| `getActiveSessions()` | Eigene aktive Sessions des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Passwortänderung im Self-Service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` sind alle `allowAnonymous` (die Session-ID bzw. das Token dient als Credential). `getActiveSessions` und `changePassword` sind `@Public({ auth: true })` — jeder authentifizierte Aufrufer kann sie für seine eigene Identität nutzen (nicht auf Admins beschränkt).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Datenbank-Backup, Wiederherstellung, Zeitplanung.

| Methode | Wirkung |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Einmaliges Backup einer einzelnen Datenbank |
| `createArtifactBackup({project, stack, kind, bucket?})` | `storage-objects` (expliziter Bucket) oder `tor-keys` eines Stacks sichern |
| `createAllBackups(...)` | Backup jeder registrierten Datenbank erstellen |
| `createFullBackup(...)` | Vollständiges Backup einschließlich Nicht-Datenbank-Zustand |
| `listBackups({database?})` | Verfügbare Backups auflisten |
| `restoreBackup({backupId, operationId?})` | Aus einem Backup wiederherstellen |
| `deleteBackup({backupId})` | Eine Backup-Datei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan auslesen |
| `listSchedules()` | Alle konfigurierten Zeitpläne |
| `getBackupStatus()` | Effektives Datenbank-Transferbudget, Zeitplan-Ergebnisse, nächste Läufe und Stack-Abdeckung |
| `removeSchedule({database})` | Einen Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Wiederherstellungs-Quittungen, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Eine aufbewahrte Operations-Quittung auslesen, oder `null`, falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch genau der geprüften Operations-Revision anfordern |
| `reconcileOperation({id, revision})` | Aufbewahrte Ausführungsnachweise prüfen, nachdem die Backend-Zuständigkeit verloren ging; wiederholt niemals die Ausführung |
| `acknowledgeUnknownBackup({id, revision, reason})` | Entscheidung eines Administrators protokollieren, ein neues Backup zuzulassen, während das unbekannte Ergebnis und die Wiederherstellungseinschränkung erhalten bleiben; verfügbar ab 0.4.13 |

Gesteuert durch `omnitron backup`-Befehle. Lesezugriffe (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern `viewer`; jede Mutation erfordert `admin`.

Eine Operations-ID identifiziert einen einzelnen Versuch; eine Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie vor dem Abbruch oder Abgleich die aktuelle Quittung: Eine geänderte Revision wird abgelehnt. Ein Abbruch kann `cancelling` oder `unknown` zurückgeben, solange der Abschluss unbestätigt ist, und macht bereits durch eine Wiederherstellung angewendete Datenbank-Schreibvorgänge nicht rückgängig. Der Abgleich (Reconciliation) beobachtet die protokollierte Ausführungsressource; er kann aus einem fehlenden Prozess keinen Erfolg ableiten und eine unbestätigte Operation nicht erneut ausführen. Die administrative Prüfung protokolliert den authentifizierten Akteur und die exakte Revision; sie zertifiziert kein Archiv und stoppt keinen Executor. Siehe [Prüfung unbekannter Backups](./cli.md#backup-unknown-review) für die Online-/Offline-Zulassung und die Anforderung an eine kompatible Runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf ältere Operations-Einträge pro App.

| Methode | Wirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Wird abgelehnt: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Wird vor jeder Mutation abgelehnt; wählen Sie das vorherige Release über den Stack-Workflow aus |
| `getHistory({app?, limit?})` | Aufbewahrte ältere Operations-Einträge; Labels sind kein Artefakt-Nachweis |
| `listDeployableApps()` | Leere Liste: Es ist kein Artefakt-Executor pro App installiert |

Historische Strategie-Labels werden als protokollierte Anfragen aufbewahrt, nicht als Nachweis eines durchgeführten Rollouts.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH.

| Methode | Wirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker scannen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH scannen |
| `scanAll()` | Kombinierter Scan |

Wird von `omnitron discover` verwendet.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Webapp abonniert diesen für Live-UI-Updates.

| Methode | Wirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Einen Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das Abonnement der aufrufenden Verbindung beenden |
| `getStats()` | Anzahl der Abonnenten |

Alle drei Methoden lassen `viewer` zu. Die Veröffentlichung erfolgt intern durch den Daemon.

Typisierte Kanal-Konstanten und Event-Payloads werden aus `@omnitron-dev/omnitron/dto/events` exportiert (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — einschließlich `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'` sowie die Typen `DaemonEvent<T>` und `EventChannel`):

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

Knotenübergreifende Fleet-Operationen: Nodes registrieren, leeren (Drain), Rollen festlegen.

| Methode | Wirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Nodes |
| `getNode({nodeId})` | Einen Node inspizieren |
| `getSummary()` | Aggregierter Zustand / Zählerstände |
| `registerNode(registration)` | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Einen Node hochstufen / herabstufen |
| `drainNode({nodeId})` | Eine Endpoint-Platzierungssperre setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | Eine Platzierungssperre aufheben, wenn der Node einen aktuellen Heartbeat (`<= 30s`) und eine übereinstimmende `drainRevision` hat (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Eine Platzierungssperre auf einem Offline-Node aufheben und diesen als offline markieren (`admin`) |

Lesezugriffe (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`; Bestandsaktualisierungen und Platzierungssperren (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) erfordern `operator`; `releaseOfflineNode` erfordert `admin`. Der Scheduler protokolliert die lokale Liveness anhand seiner eigenen Registrierung.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes — führt HTTP- / TCP- / DB-Prüfungen bei Bedarf aus.

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Postgres / Redis / usw. prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Bereitgestelltes Infrastruktur-Inventar, Container-Steuerung und host-eigener Ingress.

| Methode | Wirkung |
| ------ | ------ |
| `getState()` | Vollständiger Infrastrukturzustand (Container, Umgebung, Netzwerke) |
| `listContainers({owner?}?)` | Alle verwalteten Container (optionaler `owner`-Filter) |
| `getConnectionInfo({service, project?, stack?})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Service |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Die Logs eines Containers im Tail-Modus abrufen |
| `startContainer({container, expectedContainerId?})` | Einen verwalteten Container starten (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Einen verwalteten Container stoppen (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Einen verwalteten Container entfernen (`ManagedContainerTarget`) |
| `reviewStack` | Eine bestehende Stack-Infrastruktur zur Aufbewahrung inspizieren, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Logs oder Zugangsdaten zu lesen |
| `selectGatewayModule` | Das geprüfte Lua-Modul auf einem beibehaltenen Gateway unter dem Empfänger-Stopp verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Zuständigkeit konfigurieren oder den konfigurierten/beobachteten Zustand auslesen |
| `checkHostIngress` / `validateHostIngress` | Die vorgeschlagene Änderung inspizieren und Publikations-Eingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Den Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Einen Eigentümer wiederherstellen oder eine Übernahme anhand der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Eine unterbrochene Ingress-Veröffentlichung wiederherstellen |
| `observeStorage` / `storageActivity` | Lokale Storage-Reserven, Mount-Limits (`readyDecline?`) und aktive/pausierte Storage-Batch-Reservierungen auslesen (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | Begrenzte Controller-Storage-Batch-Tickets inspizieren, nicht genehmigte Ablehnungen absichern, reservieren, einreichen und abrechnen (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` akzeptiert optionale `declineId`- und `headroom`-Snapshot-IDs (`StorageStatusRequest`) und meldet `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard` und `declineAfterMs`; `guardStorageDecline` verhindert, dass ein veralteter Controller nach einer nicht genehmigten Ablehnung einen zweiten Schreibvorgang akzeptiert; unterstützt `observedSettlement: true`, `jobVersion`- / `withdrawalDigest`-Bindung (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), frisches `settleStorage({ ticket, outcome, snapshot?, recovery? })` nach dem Schreiben sowie nicht beanspruchten Widerruf über `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Viewer können Inventar und Logs lesen. Das Starten, Stoppen und Entfernen von Containern erfordert einen Operator oder Administrator. Verbindungsdetails, Provisionierung, Host-Inspektion und Gateway-Auswahl lassen Operatoren, Administratoren und authentifizierte Maschinen zu. Ingress-Konfiguration, Rückgängigmachung von Übernahmen und Wiederherstellung erfordern `admin` oder `service_role`. Ein Service-Credential gewährt nur die Methoden, die es ausdrücklich zulassen.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes-Integration.

| Methode | Wirkung |
| ------- | ------- |
| `listPods({namespace?, labelSelector?})` | Pods auflisten |
| `getPod({name, namespace?})` | Einzelner Pod |
| `deletePod({name, namespace?})` | Pod löschen |
| `getPodLogs({name, namespace?, tail?})` | Letzte Logs abrufen |
| `listDeployments({namespace?})` | Deployments auflisten |
| `scaleDeployment({name, replicas, namespace?})` | Skalieren |
| `restartDeployment({name, namespace?})` | Rollierender Neustart |
| `listServices({namespace?})` | Services auflisten |
| `execInPod({pod, command, namespace?})` | Befehl im Pod ausführen |

Gesteuert über `omnitron k8s ...`. Jede Methode erfordert `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log-Abfrage und -Streaming.

| Methode | Wirkung |
| ------- | ------- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logs filtern |
| `getLogStats()` | Log-Größe und Rotationsstatistiken pro App |
| `getIngestionStats()` | Gesamtzahl erfasster / verworfener Logs sowie Puffertiefe |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Die letzten `tail`-Einträge, älteste zuerst (Standard: 100) |
| `readLocalLaunchLogs({handles, ...})` | Empfängerlokale `logs`-Datenbankzeilen (`nodeId IS NULL`) für bestätigte Handles und das Startfenster seitenweise abrufen (`service_role`) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der Volltextfilter `search` und nicht `grep` heißt und dass `streamLogs` ein Polling-Aufruf ist – die Methode gibt eine bis zum aktuellen Zeitpunkt reichende Seite zurück und hält keine Subscription offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um einen registrierten Rechner zu prüfen, dessen Health-Verlauf einzusehen oder die darauf installierte Software zu verwalten. Die Reihenfolge der Vorgänge finden Sie unter [Linux-Bereitstellung und -Wiederherstellung](./cluster.md#linux-system-delivery).

| Methodenkategorie | Methoden |
| ---------------- | -------- |
| Inventar | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Prüfungen | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Verlauf | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Sonstiges | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Remote-Daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh und Telemetrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Verlaufsreparatur (Admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle-Operationen | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Übung zur Alarmzustellung](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Passive Stage-Wiederherstellung | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Systembereitstellung und -aktivierung | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Aktualisierungen von User-Manager-Paaren (Admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Verwaltetes Backend-Rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (legt `preflightSelectionRevision` auf `KernelRolloutTarget` offen) |

Enthält die Uptime-Bar-Mechanik, mit der die Web-App grüne, gelbe und rote Verfügbarkeitsbalken zeichnet.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Ab Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` sowie stabile, vom Aufrufer erzeugte Run-IDs denselben dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Service-Grenze erneut validiert. Mutationen müssen eine Audit-Absicht protokollieren, bevor sie wirksam werden.

| Methode | Wirkung |
| ------- | ------- |
| `createPipeline(definition)` | Eine Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen, wobei ID und Ausführungsverlauf erhalten bleiben |
| `getPipeline({id, workspace?})` | Eine Pipeline, ihre Revision und ihre Fähigkeit zur bedingten Aktualisierung auslesen |
| `listPipelines(query?)` | Registrierte Definitionen auflisten (optionale Paginierungs-/Filterabfrage) |
| `listWorkspace({project, stack?, limit?})` | Definitionen und Zusammenfassungen historischer Runs für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Ziele und Runs die bei der Zulassung aufgezeichneten Ziele. |
| `deletePipeline({id})` | Eine Pipeline löschen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage persistieren, ohne sie auszuführen |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder ihren vorhandenen Beleg wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, abgeschlossene Arbeit bewahren und unsichere Effekte blockieren |
| `reconcileRun({runId})` | Remote-Startbelege ohne Dispatch prüfen und Zielkonvergenz oder unbekanntes Ergebnis beibehalten |
| `executePipeline({runId, id, expectedRevision, params?})` | Über denselben Vertrag mit stabiler Run-ID vorbereiten und starten |
| `cancelRun({runId})` | Abbruch anfordern und auf die eigene Ausführung warten; gibt `{ success, status?, unconfirmed? }` zurück |
| `getRunStatus({runId})` | Einzelner Run mit begrenzter Ausgabe pro Schritt, `remoteOutcome?: 'completed' \| 'unconfirmed'` und Diagnoseinformationen |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; ohne Schrittausgaben und Parameter |
| `inspectPhysicalRestore({project, stack, ...})` | Eine physische PostgreSQL-Wiederherstellungsübung und ihre aufgezeichneten Nachweise prüfen |

Informationen zu Ausführungsgrenzen, Revisionsprüfung, Abbruch und Fehlerbehebung finden Sie unter [Xec-Automatisierung](./automation.md). Ein Schritt mit `kind: "release"` trägt ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Erzeuger-Artefaktidentität und paketrelativen kompilierten Einstiegspunkt. Der verifizierte residente Owner stellt die ausführbare Datei bereit. Pro Versuch erfasste `PipelineReleaseExecution`-Datensätze halten beobachtete Installations- und Owner-Nachweise getrennt von der gespeicherten Definition. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agent-Code.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist nur für Administratoren verfügbar: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und persistiert den letzten erfolgreichen Snapshot. Es gibt `refreshed` sowie anwendungsspezifische `failures` zurück und behält im Fehlerfall die vorherigen Metadaten bei. Die `viewer`-Operationen `getTopology` und `getTopologyWorkspace` melden Deklarationsquelle, Erfassungszeitpunkt und Abdeckungswarnungen, ohne Bootstrap-Code zu importieren. Siehe [Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite `viewer`-Operation. Sie vergleicht die Hashes und Bytegrößen aufbewahrter Archive mit dem Release-Katalog, meldet geänderte installierte Einstiegspunkte sowie Metadaten des Framework-Builds und erstellt niemals Start-Quittungen. Ihr Gegenstück auf Node-Ebene, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, akzeptiert kanonische Owner-Inventarschlüssel und lässt neben menschlichen Lesern auch authentifizierte Cluster-Dienstidentitäten zu. Beide Operationen sind schreibgeschützt, begrenzt und nicht Teil des Status-Pollings. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine `viewer`-Operation. Sie liefert mit Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und explizit nicht verifizierte Abdeckung, ohne Ressourcen bereitzustellen oder Anwendungs-Bootstraps zu importieren. Importierte Konfigurationsnamen werden auf denselben Runtime-Scope wie Start aufgelöst; der Bericht behält die öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine laufende Inspektion. Siehe [Einsatzbereitschaft vor dem Start](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Account-Operationen, Infrastruktur-Eigentümerschaft sowie Lebenszyklus-Quittungen pro Node bereit.

| Methodenkategorie | Methoden |
| ----------------- | -------- |
| Projekte | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Projekt-Apps und Topologie | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Ziel-Workspace | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Stack-Inventar | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Lebenszyklus | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Infrastruktur-Eigentümerschaft | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Host-Konfiguration | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Stack-Accounts | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Empfänger-Stopp und -Fortsetzung | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Empfänger-Routing und -Übergabe | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Platzierung | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release-Vorbereitung | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` und `migrateRelease` (nur für Administratoren) prüfen und führen vorbereitete lokale Release-Migrationen gegen aufbewahrte PostgreSQL-Bindings mit programmbezogenen Ledgern aus (diese werden von `reviewStackMigrations`/`migrateStack`/`getStackMigration` abgelehnt). `dispatchReviewedRelease` (nur für Administratoren) bindet einmalig verwendbare Controller-Versuchszähler für eine fortsetzbare Release-Verteilung; `checkRelease`/`deployReviewedRelease` akzeptieren `applicationChange` (`{ add }` oder `{ returnOf }`) unter `infrastructure: 'preserve'`, und `stackMaintenance` unterstützt zusätzlich geprüfte Benutzerpaar-Wartungsaktionen `'review' | 'hold' | 'verify' | 'release'` mit `userHold` (mit Rückgabe von `UserMaintenanceReceipt` und `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
ist nur für Administratoren verfügbar. Ohne `review` erstellt es eine Vorschau eines lokalen Working-Tree-Gateway-Reloads für eine einzelne `lua/*.lua`-Änderung zwischen zwei unterschiedlichen 40-stelligen Git-Commits gegenüber dem gemounteten Checkout und dem beibehaltenen Container (`operation: 'reload'` oder `'adopt'`). Die Übergabe von `retainedStop` (die kleingeschriebene v4-UUID des aktuellen abgeschlossenen `--keep-infrastructure`-Stopps auf einem deaktivierten lokalen Stack) prüft ein kaltes Checkout-Gateway, ohne Anwendungen zu starten (`savedStart: null`, `launch: 'separate-review-required'`). Die Übergabe des zurückgegebenen 64-stelligen SHA-256-Digests `review` wendet exakt diesen Übergang an und protokolliert im Audit `project.infrastructure.reload-gateway` (einschließlich `retainedStop`, sofern vorhanden), ohne lokale Pfade, Dateiinhalte oder Worker-Beobachtungen aufzuzeichnen.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide nur für Administratoren) koordinieren die geprüfte Wiederherstellung nach einem abgelehnten direkten Gateway-Upload. `reviewGatewayPreparation` verifiziert unter einem Host-Lease beide installierten Anwendungsbäume, den direkten Selektor, die aktive Serving-Generation sowie die Ablehnungsnachweise und gibt `{ gatewayReview }` zurück. Die Übergabe von `gatewayReview` an `retryPublishedApplications` führt einen einzelnen rein statischen Wiederholungsversuch durch, ohne Anwendungen neu zu installieren, den Selektor zu ändern oder das Gateway neu zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort und behält dabei den Projektnamen, den Registrierungsverlauf, die Einstellungen aktivierter Stacks sowie den Workspace-Namespace bei. Der Basisname des Verzeichnisses stellt keine Umbenennungsanfrage dar. Stoppen Sie laufende oder startende Stacks, bevor Sie ein Projekt in ein anderes Release-Verzeichnis verschieben. Die Konfiguration wird beim nächsten Start aus dem neuen Pfad neu geladen. Ein abgelehnter Pfad lässt die Registrierung unverändert. Verwenden Sie für Updates ein unveränderliches Release-Verzeichnis; ein veränderlicher `current`-Symlink kann andernfalls dazu führen, dass Prozessdefinitionen und Identitäten installierter Pakete voneinander abweichen.

Rollen: Alle Leseoperationen (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern `viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`; Projekt-CRUD (`addProject`, `updateProject`, `removeProject`) und Stack-CRUD (`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) erfordern ebenfalls `admin`. Sie persistieren die Ziel-Intention, keine ausführbare Deployment-Konfiguration. Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und `stopStack({ project, stack, review?, keepInfrastructure? })` teilen denselben strikten booleschen Modus. Wird der Parameter weggelassen oder auf `false` gesetzt, werden die Container des Stacks nach dem Stoppen der Anwendungen entfernt; `true` behält sie sowie ihre Eigentümerschaft bei. Strings, Zahlen und `null` sind ungültig. Der Modus ist Teil des Review-Digests, des Node-Plans und des signierten Cluster-Permits; ein Wechsel macht das Review ungültig. Eine bestätigte Aufbewahrungsquittung erfasst `keepInfrastructure: true`, `keptContainers` und eine leere Liste `removedContainers`. Das öffentliche Feld `stopOperation.keepInfrastructure` überträgt den gewählten Modus über Seiten- und Backend-Neuladevorgänge hinweg. Die Aufbewahrung erhält die Release-Auswahl, deaktiviert jedoch – genau wie ein vollständiger Stopp – den automatischen Anwendungsstart. Sie fügt keinen reinen Administrator-Ausführungspfad hinzu und gewährt einem `viewer` keine Berechtigung zur Änderung.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Verschlüsseltes Secret-CRUD.

| Methode | Wirkung |
| ------- | ------- |
| `get({key})` | Entschlüsseln und einen Eintrag lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte verborgen) |
| `generate({key, bytes?, encoding?})` | Ein zufälliges Secret generieren und speichern, ohne seinen Klartext zurückzugeben |
| `copy({from, to})` | Ein Secret zwischen Vault-Schlüsseln kopieren, ohne seinen Klartext offenzulegen |

Immer durch die Rolle `admin` geschützt.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisation (Service-to-Service, im Cluster-Modus verwendet).

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Sync-Daten abrufen |
| `issueAlertDrill()` | Einen markierten Testvorfall auf dem Worker für den authentifizierten Controller in die Warteschlange stellen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket lesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids, receipt?})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Sync-Zustand |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; `admin`- oder Dienstidentität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen payload-gebundene Datenbankbelege abgleichen (nur Dienstidentität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` kann einen abgerufenen Batch bestätigen oder historische Nachweise abgleichen. Administratoren prüfen und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Die Prüfung ist der Standard; übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Console-Leserollen sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktionsreplikation nutzt die authentifizierte Mesh-Verbindung des Masters, um `drainBuffer`-Batches von jedem Slave abzurufen. Der Master übernimmt einen Batch, bevor er `ackDrained` aufruft; ausstehende Einträge bleiben bis zur Bestätigung für Wiederholungsversuche verfügbar. Abgelehnte Einträge bleiben ausstehend. Dauerhaft verworfene Einträge werden als Fehler protokolliert und explizit bestätigt.

Prüfen Sie bei der Diagnose der Replikation die ausstehenden Einträge, die letzte Bestätigung, die Erreichbarkeit der Nodes sowie die Mesh-Logs. Ein nicht verfügbarer Messwert bedeutet unbekannt, nicht einen leeren Rückstand.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Wirkung |
| ------- | ------- |
| `getSnapshot({ fresh?, section? }?)` | Host-CPU, Arbeitsspeicher, Mounts, externe Schnittstellen, Container und laufender Daemon. Ein frisches Lesen wartet auf eine gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist; übergeben Sie `{ fresh: true, section: 'disks' }` für einen leichtgewichtigen `DiskSnapshot`. |

Die Webapp verwendet dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Methode | Rolle | Auswirkung |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Relay-Statistiken für autorisierte Leser und Maschinen-Peers auf dem Master |
| `previewReset({ scope })` | `admin` | Vorschau der betroffenen Tabellengrößen (`TelemetryResetPreview`) und Ausstellung einer einmalig verwendbaren Review-UUID mit 2 Minuten Gültigkeit |
| `resetHistory({ scope, review })` | `admin` | Überprüfung der gebundenen Review, Leeren (Truncate) der ausgewählten Tabelle(n) und Commit des `telemetry.reset`-Audit-Belegs in einer einzigen Transaktion (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Abrufen des committeten `TelemetryResetResult` (oder `null`) nach einer verloren gegangenen Bestätigungsantwort |

Worker verwenden das authentifizierte `OmnitronSync`-Protokoll für die Log- und Metrik-Replikation; ein Controller bestätigt committete Daten (siehe [Replikationsnachweise](./cluster.md)).

Die Reset-Operationen erfordern einen PostgreSQL-Controller mit aktiviertem Audit-Speicher (Worker/Slaves und reine SQLite-Daemons lehnen sie ab). Jede Review ist an `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) sowie die Datenbank-/Tabellenidentität (`oid` und `pg_relation_filenode`) des Aufrufers gebunden, läuft nach 120 Sekunden ab und wird vor Beginn der Datenbankausführung verbraucht.

Geteilte DTOs und Runtime-Type-Guards werden aus `@omnitron-dev/omnitron/dto/services` exportiert: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` und `isTelemetryResetResult`. Siehe [`omnitron telemetry reset`](./cli.md#telemetry-reset) und [Telemetrie-Verlauf zurücksetzen](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und eigenständige Daemons melden ihre Teilnahme. Ein registrierter Controller meldet zusätzlich sein PostgreSQL-Lease.

| Methode | Auswirkung |
| --- | --- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Lease-Aktualität, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokal herabstufen und die Epoche dieses Controllers freigeben |
| `isLeader()` | Ob dieser Node ein bestätigtes aktuelles Lease hält |

Alle Lesevorgänge erfordern Viewer/Operator/Admin oder eine Control-Plane-Service-Identität. Ein Step-Down erfordert einen Administrator. Die früheren anonymen Vote- und Heartbeat-Methoden wurden entfernt. Eine Lease-Beobachtung stellt keinen Fence für Remote-Auswirkungen dar; siehe [Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Verteilte Trace-Erfassung und -Abfrage.

| Methode | Auswirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einen einzelnen Span senden |
| `ingestBatch({spans})` | Mehrere Spans senden |
| `getTrace({traceId})` | Einen Trace abrufen |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeitraum filtern |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Überblick über die Authentifizierungsrollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigung |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Nur lesende Einsichtnahme |
| `operator`  | `operator`, `admin`                | Lebenszyklus + Skalierung |
| `admin`     | nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Herunterfahren, Secrets, Rollenänderungen |
| anonym      | jeder mit Socket-Zugriff           | `ping` und öffentliche Anmelde-/Session-Endpunkte |

Methoden desselben Service können unterschiedliche Rollen erfordern:
- `OmnitronAuth.signIn` ist anonym; `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten Aufrufer (`@Public({ auth: true })`) und arbeitet auf der eigenen Identität des Aufrufers — nicht auf Admin beschränkt.
- `OmnitronProject.listProjects` erfordert `viewer`; `OmnitronProject.startStack` erfordert `operator`; `OmnitronProject.deleteStack` erfordert `admin`.

## Einen Service aus Ihrem Code heraus abfragen {#querying-a-service-from-your-code}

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

Derselbe Code funktioniert auch gegen einen entfernten Daemon, indem Sie die URL austauschen (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exportiert außerdem gemeinsame Control-Plane-Hilfsfunktionen wie `isLostRpcAcknowledgement` (unterscheidet mehrdeutigen Transportverlust von bestätigter RPC-Ablehnung), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` und `projectStarterOptions`.

### Request-only-Bootstrap-Deklarationen — `defineRequestOnly` {#define-request-only}

Wenn ein versiegeltes Bootstrap-Artefakt Requests auf einem verschobenen Port-Offset annehmen muss, während nebenwirkungsbehaftete Hintergrundaufgaben bis zur expliziten Verifizierung zurückgestellt werden, exportieren Sie dessen Definition mit `defineRequestOnly(input, spec)` aus `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Sie filtert reine Hintergrundmodule ohne Listener-Ports oder exponierte Topologie heraus, wendet `spec.portOffset` an und versiegelt Lifecycle-Hooks, sodass Metadaten-Leser und gewöhnliche Prozess-Owner keine zurückgestellten Worker versehentlich starten können.

## Anti-Patterns {#anti-patterns}

- **Aufrufen mutierender Methoden über die öffentliche TCP-Ebene ohne RBAC.** Methoden auf Operator-Ebene ändern den App-Zustand — stellen Sie diese nur hinter einer ordnungsgemäßen Authentifizierung bereit.
- **Langlaufende Aufrufe über RPC.** Einige Methoden (Deployment, Backup-Wiederherstellung) können mehrere Minuten dauern — bevorzugen Sie Fire-and-Forget-Muster (Lauf starten; Status pollen) gegenüber einem lange gehaltenen RPC.
- **Senden unauthentifizierter Telemetrie an den Daemon.** Verwaltete Worker behalten Replikationseinträge in ihrer Outbox. Überwachen Sie die Zustellung über den registrierten Node und dessen Persistenzbelege.
- **Behandeln von `OmnitronSync` als öffentliche API.** Es handelt sich um interne Daemon-zu-Daemon-Kommunikation. Die Struktur kann sich zwischen Releases ohne Vorankündigung ändern.

## Release- und Audit-Services {#release-and-audit-services}

`OmnitronRelease` stellt `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` und `deployments` bereit. Operatoren können `previewTests` verwenden, um eine Testauswahl für die angeforderte Projekt-Revision zu prüfen, bevor ein Build gestartet wird; sowohl `projectCommit` als auch `testBase` akzeptieren vollständige kleingeschriebene 40-stellige SHA-1- oder 64-stellige SHA-256-Git-OIDs und müssen dasselbe Objektformat verwenden. `prune` (nur für Admins) akzeptiert einen optionalen `project`-Scope, schützt aktive Stack-Auswahlen (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker- oder Consumer-Nachweise) zusammen mit dem Audit-Verlauf, lehnt das veraltete `apply: true` ab und erfordert vor dem Löschen von Artefakten den von der Vorschau zurückgegebenen 64-stelligen hexadezimalen `review`-Digest. Im standardmäßigen privaten Release-Store des Controllers (wenn `OMNITRON_RELEASES_DIR` nicht gesetzt ist und keine Builds aktiv oder in der Warteschlange sind) ziehen bestätigte Anwendungs-Deployments zudem automatisch nicht referenzierte, veraltete Anwendungsarchive ein, während Rollback-Ziele, `statics/`-Gateway-Pfade, Manifest-Identität und Vorbereitungslogs erhalten bleiben (und `release.retention.archived`- oder `release.retention.deferred`-Audit-Einträge protokolliert werden). Build-Ausführung und Artefaktzustand sind vom Deployment-Verlauf getrennt. Siehe [Releases und Verifizierung](./releases.md) für den Workflow.

`OmnitronAudit` stellt `available` und `list` bereit, die beide auf Administratoren beschränkt sind. Prüfen Sie die Verfügbarkeit, bevor Sie ein leeres Ergebnis als Beweis dafür interpretieren, dass keine Operation stattgefunden hat. Der Audit-Trail protokolliert, wer Control-Plane-Änderungen angefordert hat, sowie deren Ergebnisse.

## Console-Verwaltung und SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Siehe [Console-Zugriff](./access.md) für Transaktionen, Audit und Widerruf.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Siehe [SSH-Workspace](./terminal.md) für Eigentümerschaft, Host-Verifizierung und begrenztes binäres I/O. Beide Services sind auf einem Master registriert; sie sind keine APIs zur Verwaltung von Anwendungsbenutzern.

## Weitere Methoden der Daemon-Services {#additional-daemon-service-methods}

| Service | Öffentliche Methoden |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |

## Datei-Workspace-Services {#file-workspace-services}

| Datei | Service-ID | Methoden | Rollenbeschränkung |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | Admin + aktive menschliche Session / vertrauenswürdige lokale CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | authentifizierte Mesh-Service-Identität |

`OmnitronFiles` ist die reine Master-Administrator-API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf revalidiert die menschliche Autorität; Mutationen und Inhaltslesevorgänge erfordern eine Audit-Absicht.

`OmnitronFileNode` läuft auf jedem Node und stellt `invoke` (das typisierte v1-Dateiprotokoll für OS-Zugriff, privates Staging und dauerhafte Schreibbelege) sowie `confirmArchiveRetirement` (nur für Slaves bestimmter Empfängerhinweis zur Bestätigung eingezogener Transfer-Archive nach bestätigter Release-Promotion) ausschließlich für authentifizierte Control-Plane-Service-Peers (`service_role`) bereit. Er ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe [Datei-Workspace](./files.md).

Die Empfänger-Operationen zum Stoppen, Fortsetzen, Routing und Handoff in `OmnitronProject` akzeptieren ausschließlich ein authentifiziertes Maschinen-Credential. `stopStack` und `resumeInstalledStack` koordinieren diese im Auftrag eines Operators. Nodes überprüfen Eigentümerschaft und Zulassung, bevor sie eine Auswirkung anwenden. Ihre dauerhaften Belege stehen dem Controller nach einer Transportunterbrechung zur Verfügung.

`OmnitronProject` koordiniert außerdem geprüfte additive PostgreSQL-Migrationen über sechs Methoden (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) und delegiert Writer-Fencing sowie die dauerhafte Ergebnispersistierung an den unabhängigen lokalen Unix-Socket-Service `OmnitronPreservedDataOwner` des Empfängers (`serveMigrationDataOwner` aus `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` stellt zusätzlich `markNotificationsRead` (und `inboxFor` bei `notifications`) neben `OmnitronAlerts.markNotificationsRead` bereit, um Lesebestätigungen privater Posteingänge über Netron (`daemon.inbox_changed`) zu synchronisieren. Container-Mutationen auf `OmnitronInfra` akzeptieren `ManagedContainerTarget` (`expectedContainerId`), sodass eine veraltete Aktion nicht auf einen neu erstellten Container wirken kann. Siehe [Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der Service `OmnitronDaemon` + Authentifizierungsmodell
- [Architektur](./architecture.md) — wo diese Services laufen
- [CLI](./cli.md) — die meisten Befehle entsprechen direkt einer Methode hier
- [Console](./console.md) — die Web-App verwendet dieselben Services
