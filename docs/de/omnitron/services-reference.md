---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Service-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service — Namen, Methoden, Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Service-Referenz {#services-reference}

Nachfolgend können Sie die Service-ID und die Anzahl der öffentlichen Methoden für die [indexierte Quelle](../reference/api-index.mdx) nachschlagen. Rollen, Transportbeschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um eine Flow-Übertragung zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite vom Stammverzeichnis des Website-Repositories aus erneut, indem Sie den Beispielpfad
durch Ihren separat bezogenen Omni-Quellcode-Checkout ersetzen:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Die Prüfung liest jede Service-Klasse und ihre eigenen `@Public`-Methoden aus dem Daemon sowie dem importierten Titan-Health-Service aus und vergleicht sie anschließend mit der Tabelle. Siehe die
[Anleitung zum Quellcode-Checkout](../community/contributing.md#work-on-the-documentation).

## Schnellübersicht {#quick-index}

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate (typisch) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | Lesezugriff auf der Control Plane (Status); lokaler Unix-Admin (Steuerungsadresse und Console-Veröffentlichung) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | Viewer (effektive Berechtigungen) + Admin (Konten) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | Viewer (Lesen + eigene Lesebestätigungen) + Operator (Änderungen) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | Admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | gemischt (5 allowAnonymous; 2 authentifiziert) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | Viewer (Lesen) + Admin (Änderungen) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | Viewer (Verlauf) + Operator (Deployment/Rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | Viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | Viewer (Abonnieren, Abbestellen, Statistiken) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lesezugriff für Viewer, Bestands- & Platzierungssperren für Operator (`drainNode`/`resumeNode`), Offline-Freigabe für Admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatoren erstellen Vorschauen von Graphen und reichen Raumvorschläge ein. Administratoren verwalten Aktivierungen, Auslieferungen und Lesebestätigungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Der Administrator bereitet vor, lädt ein, widerruft, liefert aus und prüft die Empfangsbestätigung des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Übertragungszulassung für Peer-Probe und Empfangsbestätigung. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | Viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Bestands- & Storage-Beobachtungen für Viewer, Container-Steuerung für Operator, Storage-Zulassung der Control Plane, Ablehnungs-/Wiederherstellungs-Guards & Commit-Bestätigungen, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | Admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | Viewer für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Bestand für Viewer, Bundle-Operationen für Operator, Reparatur, Übungen, saubere Linux-Erstinstallation, Systemübergänge, erneute Vorbereitungsvalidierung und Aktualisierungen von Linux-Benutzer-Manager-Paaren für Admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft ihre registrierte Identität, Signatur oder den zeremoniespezifischen Nachweis. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lesezugriff und Stopp-Prüfungen für Viewer; Lebenszyklus, Start-Prüfungen und Release-Prüfungen für Operator; der Administrator verwaltet Registrierungen, Host-/Migrations-/Platzierungsprüfungen, lokale Gateway-Neuladevorgänge, vorbereitete Release-Migrationen, geprüfte additive PostgreSQL-Migrationen und das Empfängerprotokoll für Maschinen-Zugangsdaten |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Bestand für Viewer, Testvorschau, Logs, Build und Attestierung für Operator, Bereinigung und Überschreibungen für Admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanz-Administrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Raum-Aktionen für Operator, Turn-bezogene Tools und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | Admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lesezugriff auf der Control Plane, eingeschränkte Reparatur und reine Maschinen-Übungsoperationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | Viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | Viewer (Lesen); Operator/Admin (Ingestion) |

Die Cluster-Teilnahme wird auf Controllern, Workern und eigenständigen Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authentifizierter Lesezugriff und Herabstufung durch den Administrator |

Sowie der Kern-Supervisor:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt — siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metrik-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lesezugriff für Viewer/Control Plane (einschließlich `getStorageStatus`); `flush` für Operator/Control Plane; `cleanup` und `evictApp` für Admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentliches `live` und `ready`, 5 detaillierte Methoden erfordern Lesezugriff auf der Control Plane |

`OmnitronMetrics` erfordert für jede Methode eine Autorisierung. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon einer nicht authentifizierten Verbindung bereitstellt. Die beobachtete Freigabe wird als `auth.anonymous-surface` gemeldet.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden die PascalCase-Form `Omnitron<Subsystem>` ohne
Versionssuffix. `Health@1.0.0` bildet die Ausnahme und wird nicht
umbenannt: Die ID ist die eigene versionierte Form von Netron, die von
`@omnitron-dev/titan-health` für jede Anwendung deklariert wird, die das
Modul importiert, sodass Omnitron sie nicht ändern kann. Fragen Sie sie mit dem
enthaltenen Suffix ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn ein `query_interface` fehlschlägt, protokolliert der Daemon die vorhandenen IDs.
Diese Liste ist eine **Obermenge** dieser Seite: Verwaltete Anwendungen registrieren
ihre eigenen Services in derselben Netron-Registry. Eine Anwendung kann
`TransformWorker` neben den eigenen Services des Daemons registrieren.
Ein Name in dieser Liste ist kein Beleg für einen Daemon-Service, und sein Fehlen
auf dieser Seite ist kein Hinweis auf eine Lücke.

Fragen Sie Services über den Standard-Interface-Mechanismus von Netron ab:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Genau das tun die CLI und die Webanwendung unter der Haube. Typisierte Client-
Interfaces für die Daemon-Services werden über
`@omnitron-dev/omnitron/dto/services` veröffentlicht (darunter `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
und weitere); private interne Daemon-/Guardian-IPC-Services auf dedizierten lokalen
Unix-Sockets (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) werden nicht über den öffentlichen Daemon-Bus bereitgestellt.

## Zusammenfassung pro Dienst {#per-service-summary}

Jeder Unterabschnitt listet die Methoden auf, die Sie direkt aufrufen können. Die vollständigen Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts` sowie in den dort importierten Typen unter `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alarmregeln und Zustellung für vom Operator definierte Schwellenwerte (Metrik überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Wirkung |
| ------ | ------ |
| `getRules()` | Alle Alarmregeln |
| `createRule(...)` | Eine neue Regel definieren |
| `updateRule({id, expectedRevision?, ...})` | Eine Regel aktualisieren (optionales `expectedRevision` schützt vor gleichzeitigen Änderungen) |
| `deleteRule({id, expectedRevision?})` | Eine Regel entfernen (`AlertRuleTarget` mit optionalem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alarmereignisse |
| `acknowledgeAlert({alertId})` | Als bestätigt markieren (der Bestätigende wird aus der authentifizierten Session abgeleitet) |
| `getActiveAlerts({limit?, inboxFor?})` | Derzeit aktive, ungelöste Alarme (`inboxFor` übergeben, um den benutzerspezifischen Lesestatus abzubilden) |
| `markNotificationsRead({inboxFor, ids})` | Benutzerbezogene Lesebestätigungen für den Alarm-Posteingang speichern (`viewer`+) |
| `getSummary()` | Aggregierte Zählerstände (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Session-Verwaltung, JWT-Ausstellung.

| Methode | Wirkung |
| ------ | ------ |
| `signIn(credentials)` | Eine Session starten; gibt JWT + Session-ID zurück |
| `validateToken({token})` | Ein JWT überprüfen; gibt Claims zurück |
| `validateSession({sessionId})` | Eine Session-ID überprüfen |
| `refreshSession({sessionId})` | Ablaufzeit der Session verlängern |
| `signOut({sessionId})` | Session beenden |
| `getActiveSessions()` | Die eigenen aktiven Sessions des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Passwortänderung im Self-Service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` sind allesamt `allowAnonymous` (die Session-ID bzw. das Token dient
als Anmeldeinformation). `getActiveSessions` und `changePassword` sind
`@Public({ auth: true })` — jeder authentifizierte Aufrufer, der auf
seiner eigenen Identität operiert (nicht auf Administratoren beschränkt).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Datenbank-Backup, Wiederherstellung, Zeitplanung.

| Methode | Wirkung |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Einmaliges Backup einer einzelnen Datenbank |
| `createArtifactBackup({project, stack, kind, bucket?})` | Die `storage-objects` (expliziter Bucket) oder `tor-keys` eines Stacks sichern |
| `createAllBackups(...)` | Jede registrierte Datenbank sichern |
| `createFullBackup(...)` | Vollständiges Backup einschließlich Nicht-Datenbank-Zustand |
| `listBackups({database?})` | Verfügbare Backups auflisten |
| `restoreBackup({backupId, operationId?})` | Aus einem Backup wiederherstellen |
| `deleteBackup({backupId})` | Eine Backup-Datei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan auslesen |
| `listSchedules()` | Alle konfigurierten Zeitpläne |
| `getBackupStatus()` | Effektives Datenbank-Transferbudget, Zeitplanergebnisse, nächste Ausführungen und Stack-Abdeckung |
| `removeSchedule({database})` | Einen Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Wiederherstellungsbelege, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Einen gespeicherten Operationsbeleg auslesen oder `null`, falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch genau der geprüften Operationsrevision anfordern |
| `reconcileOperation({id, revision})` | Gespeicherte Ausführungsnachweise nach Verlust der Backend-Zuständigkeit prüfen; wiederholt niemals die Wirkung |
| `acknowledgeUnknownBackup({id, revision, reason})` | Die Entscheidung eines Administrators protokollieren, ein neues Backup zuzulassen, während das unbekannte Ergebnis und die Wiederherstellungseinschränkung erhalten bleiben; verfügbar ab 0.4.13 |

Gesteuert durch `omnitron backup`-Befehle. Lesezugriffe (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern
`viewer`; jede Schreiboperation erfordert `admin`.

Eine Operations-ID identifiziert genau einen Versuch;
ihre Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie vor einem Abbruch oder Abgleich den neuesten Beleg: Eine geänderte Revision wird abgewiesen. Ein Abbruch kann `cancelling` oder `unknown` zurückgeben, solange der Abschluss unbestätigt ist, und macht bereits durch eine Wiederherstellung angewendete Datenbank-Schreibvorgänge nicht rückgängig. Der Abgleich beobachtet die protokollierte Ausführungsressource; er kann aus einem fehlenden Prozess keinen Erfolg ableiten oder eine unbestätigte Operation erneut ausführen. Die administrative Prüfung protokolliert den authentifizierten Akteur und die genaue Revision; sie zertifiziert kein Archiv und stoppt keinen Executor. Siehe
[Prüfung unbekannter Backups](./cli.md#backup-unknown-review) für Online-/Offline-Zulassung
und die Anforderung an eine kompatible Runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf ältere Operationsdatensätze pro App.

| Methode | Wirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Lehnt ab: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Lehnt vor jeder Änderung ab; wählen Sie das vorherige Release über den Stack-Workflow aus |
| `getHistory({app?, limit?})` | Aufbewahrte ältere Operationsdatensätze; Labels sind kein Artefaktnachweis |
| `listDeployableApps()` | Leere Liste: Es ist kein Artefakt-Executor pro App installiert |

Historische Strategie-Labels werden als protokollierte Anfragen aufbewahrt, nicht als Nachweis eines durchgeführten Rollouts.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH.

| Methode | Wirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker durchsuchen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH durchsuchen |
| `scanAll()` | Kombinierter Scan |

Wird von `omnitron discover` verwendet.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Webapp abonniert diesen für
Live-UI-Aktualisierungen.

| Methode | Wirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Einen Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das zur aufrufenden Verbindung gehörende Abonnement beenden |
| `getStats()` | Anzahl der Abonnenten |

Alle drei Methoden lassen `viewer` zu. Die Veröffentlichung erfolgt intern im Daemon.

Typisierte Kanal-Konstanten und Event-Payloads werden aus
`@omnitron-dev/omnitron/dto/events` exportiert (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — einschließlich `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'` sowie die Typen `DaemonEvent<T>` und `EventChannel`):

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

Knotenübergreifende Fleet-Operationen: Nodes registrieren, entleeren (Drain), Rollen festlegen.

| Methode | Wirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Nodes |
| `getNode({nodeId})` | Einen einzelnen Node inspizieren |
| `getSummary()` | Aggregierter Zustand / Zählerstände |
| `registerNode(registration)` | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Einen Node hoch- oder herabstufen |
| `drainNode({nodeId})` | Eine Endpoint-Platzierungssperre setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | Eine Platzierungssperre aufheben, wenn der Node einen aktuellen Heartbeat (`<= 30s`) und eine passende `drainRevision` aufweist (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Eine Platzierungssperre auf einem Offline-Node aufheben und ihn als offline markieren (`admin`) |

Lesezugriffe (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`;
Bestandsaktualisierungen und Platzierungssperren (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
erfordern `operator`; `releaseOfflineNode` erfordert `admin`. Der Scheduler protokolliert die lokale Erreichbarkeit (Liveness) gegen seine eigene Registrierung.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes — führt HTTP-, TCP- und DB-Prüfungen bei Bedarf aus.

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Postgres / Redis usw. prüfen |
| `checkAll()` | Vollständiger Plattform-Zustandsbericht |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Bestand der bereitgestellten Infrastruktur, Container-Steuerung und host-eigener Ingress.

| Methode | Wirkung |
| ------ | ------ |
| `getState()` | Vollständiger Infrastrukturzustand (Container, Umgebung, Netzwerke) |
| `listContainers({owner?}?)` | Alle verwalteten Container (optionaler `owner`-Filter) |
| `getConnectionInfo({service, project?, stack?})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Dienst |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Die Logs eines Containers am Ende mitlesen |
| `startContainer({container, expectedContainerId?})` | Einen verwalteten Container starten (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Einen verwalteten Container stoppen (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Einen verwalteten Container entfernen (`ManagedContainerTarget`) |
| `reviewStack` | Eine bestehende Stack-Infrastruktur zur Beibehaltung prüfen, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Logs oder Zugangsdaten auszulesen |
| `selectGatewayModule` | Das geprüfte Lua-Modul auf einem beibehaltenen Gateway unter dem Empfänger-Stopp verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Eigentümerschaft konfigurieren oder den konfigurierten/beobachteten Zustand auslesen |
| `checkHostIngress` / `validateHostIngress` | Die vorgeschlagene Änderung prüfen und die Veröffentlichungseingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Den Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Einen Eigentümer wiederherstellen oder eine Übernahme anhand der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Eine unterbrochene Ingress-Veröffentlichung wiederherstellen |
| `observeStorage` / `storageActivity` | Lokale Storage-Reserven, Mount-Limits (`readyDecline?`, `commitReceipts?`) sowie aktive/pausierte Storage-Batch-Reservierungen auslesen (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Aufbewahrte Commit-Belege für begrenzte Controller-Storage-Batch-Tickets inspizieren, nicht genehmigte Ablehnungen oder exklusive Recovery-Sessions absichern, reservieren, einreichen, abrechnen und bestätigen (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` akzeptiert optional `declineId`, `headroom`, `commitKey` und `commitSuccessor` (`StorageStatusRequest`) und meldet `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` und `commitReceipt`; `guardStorageDecline` verhindert, dass ein veralteter Controller nach einer nicht genehmigten Ablehnung einen zweiten Schreibvorgang akzeptiert; `guardStorageRecovery` / `readStorageRecovery` weisen pro Scope eine Nachfolge-Recovery-Session zu und geben sie wieder frei; `acknowledgeStorageCommit` gibt einen aufbewahrten `retainCommit: true`-Abrechnungsslot nach lokaler Bestätigung frei; unterstützt `observedSettlement: true`, `jobVersion`- / `withdrawalDigest`-Bindung (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), frisches `settleStorage({ ticket, outcome, snapshot?, recovery? })` nach dem Schreibvorgang sowie nicht beanspruchten Rückzug über `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Viewer können den Bestand und Logs lesen. Das Starten, Stoppen und Entfernen von Containern
erfordert einen Operator oder Administrator. Verbindungsdetails, Bereitstellung, Host-Inspektion
und Gateway-Auswahl lassen Operatoren, Administratoren und authentifizierte
Maschinen zu. Ingress-Konfiguration, Rücknahme von Übernahmen und Wiederherstellung erfordern `admin`
oder `service_role`. Eine Service-Berechtigung gewährt nur Zugriff auf die Methoden, die sie zulassen.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes-Integration.

| Methode | Wirkung |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pods auflisten |
| `getPod({name, namespace?})` | Einzelnen Pod abrufen |
| `deletePod({name, namespace?})` | Pod löschen |
| `getPodLogs({name, namespace?, tail?})` | Log-Ende abrufen (Tail) |
| `listDeployments({namespace?})` | Deployments auflisten |
| `scaleDeployment({name, replicas, namespace?})` | Skalieren |
| `restartDeployment({name, namespace?})` | Rolling-Restart durchführen |
| `listServices({namespace?})` | Services auflisten |
| `execInPod({pod, command, namespace?})` | Befehl im Pod ausführen |

Gesteuert durch `omnitron k8s ...`. Jede Methode erfordert `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log-Abfrage und Streaming.

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logs filtern |
| `getLogStats()` | Log-Größe pro App und Rotationsstatistiken |
| `getIngestionStats()` | Summen für erfasste / verworfene Logs und Puffertiefe |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Letzte `tail`-Einträge, älteste zuerst (Standard: 100) |
| `readLocalLaunchLogs({handles, ...})` | Empfängerlokale `logs`-Datenbankzeilen (`nodeId IS NULL`) für bestätigte Handles und das Startfenster seitenweise lesen (`service_role`) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der
Volltextfilter `search` heißt, nicht `grep`, und `streamLogs` ein
Polling-Aufruf ist – er gibt eine Seite zurück, die beim aktuellen Zeitpunkt endet, und hält keine
Subscription offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um eine registrierte Maschine zu prüfen, ihre Health-Historie einzusehen oder ihre Software zu verwalten. Siehe [Linux-Auslieferung und -Wiederherstellung](./cluster.md#linux-system-delivery) für die Reihenfolge der Vorgänge.

| Methodenkategorie | Methoden |
| --------------- | ------- |
| Inventar | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Prüfungen | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historie | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Sonstiges | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Remote-Daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh und Telemetrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Historische Reparatur (Admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle-Operationen | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Alert-Zustellübung](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Wiederherstellung passiver Stages | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Initiale Linux-Installation (Admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; erfordert einen sauberen Controller-Build und auditiert `node.initial.<phase>`) |
| Systemauslieferung und -aktivierung | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| User-Manager-Paar-Updates (Admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Verwaltetes Backend-Rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (stellt `preflightSelectionRevision` auf `KernelRolloutTarget` bereit) |

Enthält die Uptime-Bar-Mechanik, die die Webapp zum Zeichnen
der grün/gelb/roten Verfügbarkeitsbalken verwendet.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Ab Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` und stabile, vom Aufrufer generierte Run-IDs denselben dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Service-Grenze erneut validiert. Mutationen müssen vor ihrer Ausführung einen Audit-Intent aufzeichnen.

| Methode | Wirkung |
| ------ | ------ |
| `createPipeline(definition)` | Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen, wobei ID und Run-Historie erhalten bleiben |
| `getPipeline({id, workspace?})` | Eine Pipeline, ihre Revision und die Fähigkeit zur bedingten Aktualisierung auslesen |
| `listPipelines(query?)` | Registrierte Definitionen auflisten (optionale Paginierungs-/Filterabfrage) |
| `listWorkspace({project, stack?, limit?})` | Die Definitionen und historischen Run-Zusammenfassungen für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Targets und Runs verwenden die bei der Zulassung aufgezeichneten Targets. |
| `deletePipeline({id})` | Pipeline löschen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage persistieren, ohne sie auszuführen |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder ihren bestehenden Beleg (Receipt) wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, wobei abgeschlossene Arbeit erhalten bleibt und unsichere Effekte blockiert werden |
| `reconcileRun({runId})` | Remote-Startbelege ohne Dispatch prüfen und dabei Target-Konvergenz oder unbekanntes Ergebnis beibehalten |
| `executePipeline({runId, id, expectedRevision, params?})` | Über denselben stabilen Run-ID-Vertrag vorbereiten und starten |
| `cancelRun({runId})` | Abbruch anfordern und die zugehörige Ausführung abwarten; gibt `{ success, status?, unconfirmed? }` zurück |
| `getRunStatus({runId})` | Ein Run mit begrenzter Ausgabe pro Schritt, `remoteOutcome?: 'completed' \| 'unconfirmed'` und Diagnosedaten |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; schließt Schrittausgaben und Parameter aus |
| `inspectPhysicalRestore({project, stack, ...})` | Eine physische PostgreSQL-Wiederherstellungsübung und ihre aufgezeichneten Nachweise prüfen |

Siehe [Xec-Automatisierung](./automation.md) für Ausführungsgrenzen, Revisionsprüfung, Abbruch und Fehlerbehebung. Ein `kind: "release"`-Schritt trägt ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Producer-Artefaktidentität und paketrelativer kompilierter Einstiegspunkt. Der verifizierte residente Owner stellt die ausführbare Datei bereit. Pro Versuch erfasste `PipelineReleaseExecution`-Datensätze halten beobachtete Installations- und Owner-Nachweise getrennt von der gespeicherten Definition. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agentencode.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist Administratoren vorbehalten: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und speichert den letzten erfolgreichen Snapshot dauerhaft. Es gibt `refreshed` sowie anwendungsspezifische `failures` zurück und behält bei einem Fehlschlag die vorherigen Metadaten bei. Die Viewer-Methoden `getTopology` und `getTopologyWorkspace` melden Deklarationsquelle, Erfassungszeitpunkt und Abdeckungswarnungen, ohne Bootstrap-Code zu importieren. Siehe [Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite Viewer-Operation. Sie vergleicht aufbewahrte Archiv-Hashes und Byte-Anzahlen mit dem Release-Katalog, meldet geänderte installierte Einstiegspunkte sowie Framework-Build-Metadaten und erstellt niemals Startbelege. Ihr Node-Gegenstück `OmnitronDaemon.inspectInstalledArtifacts({ names })` akzeptiert kanonische Owner-Inventarschlüssel und lässt menschliche Leser sowie authentifizierte Cluster-Service-Identitäten zu. Beide Operationen sind schreibgeschützt, begrenzt und nicht Teil des Status-Pollings. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine Viewer-Operation. Sie gibt mit Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und explizite ungeprüfte Abdeckungsbereiche zurück, ohne Anwendungs-Bootstraps bereitzustellen oder zu importieren. Importierte Konfigurationsnamen werden in denselben Runtime-Bereich aufgelöst wie beim Start; der Bericht behält die öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine laufende Inspektion. Siehe [Bereitschaft vor dem Start](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Kontooperationen, Infrastruktur-Eigentümerschaft und node-spezifische Lebenszyklusbelege bereit.

| Methodenkategorie | Methoden |
| ----------------- | -------- |
| Projekte | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Projekt-Apps und Topologie | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Ziel-Workspace | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Stack-Inventar | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Lebenszyklus | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Infrastruktur-Eigentümerschaft | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Host-Konfiguration | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Stack-Konten | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Empfänger-Stopp und -Fortsetzung | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Empfänger-Routing und -Übergabe | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Platzierung | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release-Vorbereitung | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` und `migrateRelease` (nur für Administratoren) prüfen und führen vorbereitete lokale Release-Migrationen gegen beibehaltene PostgreSQL-Bindings mit programmspezifischen Ledgers aus (abgelehnt durch `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (nur für Administratoren) bindet einmalig verwendbare Controller-Versuchszähler für eine fortsetzbare Release-Auslieferung, `checkRelease`/`deployReviewedRelease` akzeptieren `applicationChange` (`{ add }` oder `{ returnOf }`) unter `infrastructure: 'preserve'`, und `stackMaintenance` unterstützt zusätzlich geprüfte Benutzerpaar-Wartungsaktionen `'review' | 'hold' | 'verify' | 'release'` mit `userHold` (Rückgabe von `UserMaintenanceReceipt` und `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
ist Administratoren vorbehalten. Ohne `review` erstellt es eine Vorschau für ein
lokales Working-Tree-Gateway-Neuladen bei einer einzelnen `lua/*.lua`-Änderung
zwischen zwei unterschiedlichen 40-stelligen Git-Commits gegen den eingebundenen
Checkout und den erhaltenen Container (`operation: 'reload'` oder `'adopt'`). Die
Übergabe von `retainedStop` (der kleingeschriebenen v4-UUID des aktuell
abgeschlossenen `--keep-infrastructure`-Stopps auf einem deaktivierten lokalen
Stack) prüft ein kaltes Checkout-Gateway, ohne Anwendungen zu starten
(`savedStart: null`, `launch: 'separate-review-required'`). Die Übergabe des
zurückgegebenen 64-stelligen SHA-256-`review`-Digests wendet genau diesen Übergang
an und protokolliert im Audit `project.infrastructure.reload-gateway`
(einschließlich `retainedStop`, sofern vorhanden), ohne lokale Pfade, Dateiinhalte
oder Worker-Beobachtungen aufzuzeichnen.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide nur für Administratoren)
koordinieren die geprüfte Wiederherstellung nach einem abgelehnten direkten
Gateway-Upload. `reviewGatewayPreparation` verifiziert unter einem Host-Lease beide
installierten Anwendungsbäume, den direkten Selektor, die bedienende Generation
und die Ablehnungsnachweise und gibt `{ gatewayReview }` zurück. Die Übergabe von
`gatewayReview` an `retryPublishedApplications` führt einen einzelnen rein
statischen Wiederholungsversuch durch, ohne Anwendungen neu zu installieren, den
Selektor zu ändern oder das Gateway neu zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort unter
Beibehaltung des Projektnamens, der Registrierungshistorie, der Einstellungen für
aktivierte Stacks und des Workspace-Namespace. Der Basisname des Verzeichnisses
stellt keine Umbenennungsanfrage dar. Stoppen Sie laufende oder startende Stacks,
bevor Sie ein Projekt in ein anderes Release-Verzeichnis verschieben. Die
Konfiguration wird beim nächsten Start aus dem neuen Pfad neu geladen. Ein
abgelehnter Pfad lässt die Registrierung unverändert. Verwenden Sie für Updates ein
unveränderliches Release-Verzeichnis; ein veränderlicher `current`-Symlink kann sonst
dazu führen, dass Prozessdefinitionen und installierte Paketidentitäten voneinander
abweichen.

Rollen: Alle Lesezugriffe (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern
`viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`;
Projekt-CRUD (`addProject`, `updateProject`, `removeProject`) und Stack-CRUD
(`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) setzen ebenfalls `admin` voraus. Sie speichern
die Zielabsicht dauerhaft, nicht jedoch eine ausführbare Deployment-Konfiguration.
Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und
`stopStack({ project, stack, review?, keepInfrastructure? })` teilen denselben
strikten booleschen Modus. Wird er weggelassen oder auf `false` gesetzt, werden die
Container des Stacks entfernt, nachdem die Anwendungen gestoppt wurden; `true`
behält sie sowie ihre Eigentümerschaft bei. Zeichenketten, Zahlen und `null` sind
ungültig. Der Modus ist Bestandteil des Review-Digests, des Node-Plans und der
signierten Cluster-Genehmigung; ein Wechsel macht die Prüfung ungültig. Ein
bestätigter Beibehaltungsbeleg erfasst `keepInfrastructure: true`, `keptContainers`
sowie eine leere `removedContainers`-Liste. Das öffentliche Feld
`stopOperation.keepInfrastructure` überträgt den gewählten Modus über Seiten- und
Backend-Neuladevorgänge hinweg. Die Beibehaltung bewahrt die Release-Auswahl,
deaktiviert jedoch wie ein vollständiger Stopp den automatischen Anwendungsstart.
Sie fügt weder einen reinen Administrator-Ausführungspfad hinzu noch gewährt sie
einem Viewer Schreibberechtigungen.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-Operationen für verschlüsselte Secrets.

| Methode | Wirkung |
| ------- | ------- |
| `get({key})` | Entschlüsseln und ein Secret lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte bleiben verborgen) |
| `generate({key, bytes?, encoding?})` | Zufälliges Secret erzeugen und speichern, ohne seinen Klartext zurückzugeben |
| `copy({from, to})` | Secret zwischen Vault-Schlüsseln kopieren, ohne seinen Klartext offenzulegen |

Immer durch die Rolle `admin` geschützt.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisation (Service-zu-Service, im Cluster-Modus
verwendet).

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Synchronisationsdaten abrufen |
| `issueAlertDrill()` | Einen markierten Testvorfall auf dem Worker für den authentifizierten Controller in die Warteschlange stellen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket lesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids, receipt?})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Synchronisationsstatus |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; Admin- oder Service-Identität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen payload-gebundene Datenbankbeweise abrechnen (nur Service-Identität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` darf einen abgerufenen Batch bestätigen oder historische Nachweise abrechnen. Administratoren prüfen und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Die Prüfung ist der Standardmodus. Übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Console-Leserollen sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktionsreplikation nutzt die authentifizierte Mesh-Verbindung des Masters,
um `drainBuffer`-Batches von jedem Slave abzurufen. Der Master übernimmt einen
Batch, bevor er `ackDrained` aufruft; ausstehende Einträge bleiben bis zur
Bestätigung für einen erneuten Versuch verfügbar. Abgelehnte Einträge bleiben
ausstehend. Dauerhaft verworfene Einträge werden als Fehler protokolliert und
explizit bestätigt.

Prüfen Sie bei der Diagnose der Replikation ausstehende Einträge, die letzte
Bestätigung, die Erreichbarkeit des Nodes sowie die Mesh-Logs. Ein nicht
verfügbarer Messwert bedeutet einen unbekannten Zustand, keinen leeren Rückstau.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Wirkung |
| ------- | ------- |
| `getSnapshot({ fresh?, section? }?)` | CPU, Arbeitsspeicher, Mounts, externe Schnittstellen, Container und laufender Daemon des Hosts. Ein frischer Lesevorgang wartet auf eine gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist; übergeben Sie `{ fresh: true, section: 'disks' }` für einen schlanken `DiskSnapshot`. |

Die Web-App nutzt dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Methode | Rolle | Wirkung |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Relay-Statistiken für autorisierte Leseberechtigte und Maschinen-Peers auf dem Master |
| `previewReset({ scope })` | `admin` | Vorschau der betroffenen Tabellengrößen (`TelemetryResetPreview`) und Ausstellung einer einmalig verwendbaren Review-UUID mit 2 Minuten Gültigkeit |
| `resetHistory({ scope, review })` | `admin` | Gebundene Review verifizieren, ausgewählte Tabelle(n) leeren und den Audit-Beleg `telemetry.reset` in einer Transaktion festschreiben (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Nach einer verlorenen Bestätigungsantwort das festgeschriebene `TelemetryResetResult` (oder `null`) nachschlagen |

Worker verwenden das authentifizierte `OmnitronSync`-Protokoll für die Log- und
Metrik-Replikation; ein Controller bestätigt festgeschriebene Daten (siehe
[Replikationsnachweise](./cluster.md)).

Die Zurücksetzungsoperationen erfordern einen PostgreSQL-Controller mit aktiviertem
Audit-Speicher (Worker/Slaves und reine SQLite-Daemons lehnen sie ab). Jede Review ist an
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) sowie die
Datenbank-/Tabellenidentität (`oid` und `pg_relation_filenode`) des Aufrufers gebunden, läuft
nach 120 Sekunden ab und wird vor Beginn der Datenbankausführung verbraucht.

Gemeinsam genutzte DTOs und Runtime-Type-Guards werden aus
`@omnitron-dev/omnitron/dto/services` exportiert: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` und `isTelemetryResetResult`.
Siehe [`omnitron telemetry reset`](./cli.md#telemetry-reset) und
[Telemetrie-Verlauf zurücksetzen](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und Standalone-Daemons melden ihre Teilnahme. Ein registrierter Controller meldet zusätzlich sein PostgreSQL-Lease.

| Methode | Wirkung |
| --- | --- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Aktualität des Leases, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokal herabstufen und die Epoche dieses Controllers freigeben |
| `isLeader()` | Ob dieser Node ein bestätigtes, aktuelles Lease hält |

Alle Lesezugriffe erfordern Viewer/Operator/Admin oder eine Control-Plane-Service-Identität.
Das Herabstufen erfordert einen Administrator. Die früheren
anonymen Vote- und Heartbeat-Methoden wurden entfernt. Eine Lease-Beobachtung stellt
kein Fencing für entfernte Effekte dar; siehe [Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Erfassung und Abfrage verteilter Traces.

| Methode | Wirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einzelnen Span senden |
| `ingestBatch({spans})` | Mehrere Spans senden |
| `getTrace({traceId})` | Einen einzelnen Trace abrufen |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeitraum filtern |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Zusammenfassung der Auth-Rollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigungen |
| ----------- | ---------------------------------- | ----------------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Nur-Lese-Inspektion |
| `operator`  | `operator`, `admin`                | Lebenszyklus + Skalierung |
| `admin`     | Nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Herunterfahren, Secrets, Rollenänderungen |
| anonym      | Alle mit Socket-Zugriff            | `ping` sowie öffentliche Anmelde-/Session-Endpunkte |

Methoden desselben Service können unterschiedliche Rollen erfordern:
- `OmnitronAuth.signIn` ist anonym;
  `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten Aufrufer
  (`@Public({ auth: true })`) und arbeitet auf der eigenen Identität des Aufrufers
  — ohne Admin-Beschränkung.
- `OmnitronProject.listProjects` erfordert `viewer`;
  `OmnitronProject.startStack` erfordert `operator`; `OmnitronProject.deleteStack`
  erfordert `admin`.

## Einen Service aus Ihrem Code abfragen {#querying-a-service-from-your-code}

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

Derselbe Code funktioniert auch gegen einen entfernten Daemon, indem Sie die URL
austauschen (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exportiert außerdem gemeinsam genutzte
Control-Plane-Hilfsfunktionen, darunter `isLostRpcAcknowledgement` (zur Unterscheidung eines
mehrdeutigen Transportverlusts von einer bestätigten RPC-Ablehnung), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` und
`projectStarterOptions`.

### Request-only-Bootstrap-Deklarationen — `defineRequestOnly` {#define-request-only}

Wenn ein versiegeltes Bootstrap-Artefakt Anfragen auf einem verschobenen Port-Offset entgegennehmen muss,
während Hintergrundaufgaben mit Seiteneffekten bis zur expliziten Verifizierung zurückgestellt werden,
exportieren Sie seine Definition mit `defineRequestOnly(input, spec)` aus
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Es
filtert reine Hintergrundmodule ohne Listener-Ports oder exponierte Topologie heraus,
wendet `spec.portOffset` an und versiegelt Lifecycle-Hooks, sodass Metadaten-Leser und
gewöhnliche Prozessinhaber zurückgestellte Worker nicht versehentlich starten können.

## Anti-Patterns {#anti-patterns}

- **Aufruf zustandsverändernder Methoden über die öffentliche TCP-Ebene ohne
  RBAC.** Methoden auf Operator-Ebene ändern den Anwendungszustand — stellen Sie diese nur
  hinter einer ordnungsgemäßen Authentifizierung bereit.
- **Langlaufende Aufrufe über RPC.** Einige Methoden (Deployment, Backup-Wiederherstellung)
  können mehrere Minuten dauern — bevorzugen Sie Fire-and-Forget-Muster
  (Lauf starten; Status abfragen) gegenüber einem lange offen gehaltenen RPC.
- **Senden unauthentifizierter Telemetrie an den Daemon.** Verwaltete Worker halten Replikationseinträge in ihrer Outbox zurück. Überwachen Sie die Zustellung über den registrierten Node und seine Persistenzbelege.
- **Behandlung von `OmnitronSync` als öffentliche API.** Es handelt sich um interne
  Daemon-zu-Daemon-Kommunikation. Die Struktur kann sich zwischen Releases ohne
  Vorankündigung ändern.

## Release- und Audit-Services {#release-and-audit-services}

`OmnitronRelease` stellt `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` und
`deployments` bereit. Operatoren können `previewTests` verwenden, um eine Testauswahl für die
angeforderte Projektrevision zu prüfen, bevor ein Build gestartet wird; sowohl `projectCommit` als auch
`testBase` akzeptieren vollständige 40-stellige SHA-1- oder 64-stellige SHA-256-Git-OIDs in Kleinbuchstaben
und müssen dasselbe Objektformat verwenden. `prune` (nur für Admins) akzeptiert einen
optionalen `project`-Scope, schützt aktive Stack-Auswahlen (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker- oder
Consumer-Nachweise) zusammen mit dem Audit-Verlauf, lehnt veraltetes `apply: true` ab und erfordert
vor dem Löschen von Artefakten den 64-stelligen hexadezimalen `review`-Digest, der von der Vorschau zurückgegeben wird.
Im standardmäßigen privaten Release-Speicher des Controllers (wenn `OMNITRON_RELEASES_DIR`
nicht gesetzt ist und keine Builds aktiv oder in der Warteschlange sind) ziehen bestätigte Anwendungs-Deployments zudem
automatisch nicht referenzierte, veraltete Anwendungsarchive zurück, während
Rollback-Ziele, `statics/`-Gateway-Pfade, Manifest-Identität und Vorbereitungslogs erhalten bleiben
(wobei Audit-Einträge `release.retention.archived` oder `release.retention.deferred`
protokolliert werden). Build-Ausführung und Artefaktzustand sind vom Deployment-Verlauf
getrennt. Siehe [Releases und Verifizierung](./releases.md) für den Workflow.

`OmnitronAudit` stellt `available` und `list` bereit, beide auf Administratoren beschränkt.
Prüfen Sie die Verfügbarkeit, bevor Sie ein leeres Ergebnis als Beweis dafür interpretieren, dass keine
Operation stattgefunden hat. Das Audit-Protokoll zeichnet auf, wer Control-Plane-Änderungen
angefordert hat und welche Ergebnisse diese hatten.

## Console-Verwaltung und SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Siehe [Console-Zugriff](./access.md) für Transaktionen, Audit und Widerruf.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Siehe [SSH-Workspace](./terminal.md) für Eigentümerschaft, Host-Verifizierung und begrenzte binäre I/O. Beide Services sind auf einem Master registriert; es handelt sich nicht um APIs zur Benutzerverwaltung von Anwendungen.

## Weitere Methoden von Daemon-Services {#additional-daemon-service-methods}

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


## File-Workspace-Services {#file-workspace-services}

| Datei | Service-ID | Methoden | Rollenbeschränkung |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | Admin + aktive menschliche Session / vertrauenswürdige lokale CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | Authentifizierte Mesh-Service-Identität |

`OmnitronFiles` ist die ausschließlich auf dem Master verfügbare Administrator-API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf validiert die menschliche Autorisierung erneut; Mutationen und Inhaltslesevorgänge erfordern eine Audit-Absicht.

`OmnitronFileNode` läuft auf jedem Node und stellt `invoke` (das typisierte v1-Dateiprotokoll für OS-Zugriff, privates Staging und dauerhafte Schreibbelege) sowie `confirmArchiveRetirement` (ausschließlich für Slaves bestimmte Empfängermeldung zur Verifizierung zurückgezogener Transfer-Archive nach bestätigter Release-Promotion) exklusiv für authentifizierte Control-Plane-Service-Peers (`service_role`) bereit. Es ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe [File-Workspace](./files.md).


Die empfängerseitigen Stop-, Resume-, Routing- und Handoff-Operationen in `OmnitronProject` akzeptieren nur eine authentifizierte Maschinen-Credential.
`stopStack` und `resumeInstalledStack` koordinieren sie im Auftrag eines Operators.
Nodes prüfen Eigentümerschaft und Zulassung, bevor ein Effekt angewendet wird. Ihre dauerhaften
Belege stehen dem Controller nach einer Transportunterbrechung zur Verfügung.

`OmnitronProject` koordiniert außerdem geprüfte additive PostgreSQL-Migrationen
über sechs Methoden (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) und delegiert Writer-Fencing
sowie dauerhafte Ergebnispersistenz an den unabhängigen lokalen
Unix-Socket-Service `OmnitronPreservedDataOwner` des Empfängers (`serveMigrationDataOwner`
aus `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` stellt zusätzlich
`markNotificationsRead` (und `inboxFor` auf `notifications`) zusammen mit
`OmnitronAlerts.markNotificationsRead` bereit, um private Posteingangs-Lesebestätigungen
über Netron (`daemon.inbox_changed`) zu synchronisieren. Container-Mutationen auf
`OmnitronInfra` akzeptieren `ManagedContainerTarget` (`expectedContainerId`), sodass eine
veraltete Aktion nicht auf einen neu erstellten Container wirken kann. Siehe
[Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der Service `OmnitronDaemon` + Auth-Modell
- [Architektur](./architecture.md) — wo diese Services laufen
- [CLI](./cli.md) — die meisten Befehle entsprechen direkt einer Methode hier
- [Console](./console.md) — die Web-App verwendet dieselben Services
