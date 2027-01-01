---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Service-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service — Namen, Methoden und Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# Service-Referenz {#services-reference}

Die Service-ID und die Anzahl der öffentlichen Methoden für den [indexierten Quellcode](../reference/api-index.mdx) finden Sie unten. Rollen, Transportbeschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um einen Flow-Transfer zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite vom Stammverzeichnis des Website-Repositories aus erneut, und ersetzen Sie dabei den Beispielpfad durch Ihren separat bezogenen Omni-Quellcode-Checkout:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Die Prüfung liest jede Service-Klasse und ihre eigenen `@Public`-Methoden aus dem Daemon sowie dem importierten Titan-Health-Service aus und vergleicht sie anschließend mit der Tabelle. Siehe die [Anleitung zum Quellcode-Checkout](../community/contributing.md#work-on-the-documentation).

## Schnellübersicht {#quick-index}

| Datei | Service-ID (Netron) | Methoden | Rollenberechtigung (typisch) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | Control-Plane-Lesezugriff (Status); lokaler Unix-Admin (Control-Adresse und Console-Veröffentlichung) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | Viewer (effektive Berechtigungen) + Admin (Konten) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | Viewer (Lesen + eigene Lesebestätigungen) + Operator (Änderungen) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | Admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | gemischt (5 allowAnonymous; 2 authentifiziert) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | Viewer (Lesen) + Admin (Änderungen) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | Viewer (Verlauf) + Operator (Deploy/Rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | Viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | Viewer (Abonnieren, Abbestellen, Statistiken) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lesezugriffe für Viewer, Inventar- & Platzierungssperren (`drainNode`/`resumeNode`) für Operator, Offline-Freigabe für Admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatoren erstellen Vorschauen von Graphen und reichen Raum-Vorschläge ein. Administratoren verwalten Aktivierungen, Auslieferungen und Lesebestätigungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Der Administrator bereitet vor, lädt ein, widerruft, liefert aus und prüft die Empfangsbestätigung des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Transfer-Zulassung für Peer-Probe und Empfangsbestätigung. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | Viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventar- & Speicherbeobachtungen für Viewer, Container-Steuerung für Operator, Control-Plane-Speicherzulassung, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | Admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | Viewer für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventar für Viewer, Bundle-Operationen für Operator, Reparaturen, Übungen und Systemübergänge für Admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft ihre registrierte Identität, Signatur oder einen zeremonienspezifischen Nachweis. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lesezugriffe und Stop-Reviews für Viewer; Lebenszyklus, Start-Reviews und Release-Prüfungen für Operator; der Administrator verwaltet Registrierungen, Host-/Migrations-/Platzierungs-Reviews, lokale Gateway-Reloads, vorbereitete Release-Migrationen, geprüfte additive PostgreSQL-Migrationen und das Empfängerprotokoll für Maschinen-Zugangsdaten |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventar für Viewer, Testvorschau, Logs, Build und Attestierung für Operator, Bereinigung und Overrides für Admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanz-Administrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Raum-Aktionen für Operator, Turn-bezogene Tools und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | Admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lesezugriffe auf die Control-Plane, eingeschränkte Reparatur- und rein maschinelle Übungsoperationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | Viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | Viewer (Lesen); Operator/Admin (Ingestion) |

Die Cluster-Teilnahme wird auf Controllern, Workern und eigenständigen Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollenberechtigung |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authentifizierte Lesezugriffe und Administrator-Step-down |

Hinzu kommt der Kern-Supervisor:

| Datei | Service-ID | Methoden | Rollenberechtigung |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt — siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metriken-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollenberechtigung |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lesezugriffe für Viewer/Control-Plane (einschließlich `getStorageStatus`); `flush` für Operator/Control-Plane; `cleanup` und `evictApp` für Admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentlich `live` und `ready`, 5 detaillierte Methoden erfordern Lesezugriff auf die Control-Plane |

`OmnitronMetrics` erfordert für jede Methode eine Autorisierung. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon für eine nicht authentifizierte Verbindung freigibt. Die beobachtete Freigabe wird als `auth.anonymous-surface` gemeldet.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden das PascalCase-Schema `Omnitron<Subsystem>` ohne Versionssuffix. `Health@1.0.0` ist die Ausnahme und wird nicht umbenannt: Die ID ist Netrons eigene versionierte Form, die von `@omnitron-dev/titan-health` für jede Anwendung deklariert wird, die das Modul importiert, sodass Omnitron sie nicht ändern kann. Fragen Sie sie daher inklusive Suffix ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn eine `query_interface`-Anfrage fehlschlägt, protokolliert der Daemon die IDs, über die er verfügt. Diese Liste ist eine **Obermenge** dieser Seite: Verwaltete Anwendungen registrieren ihre eigenen Services in derselben Netron-Registry. Eine Anwendung kann `TransformWorker` neben den eigenen Services des Daemons registrieren. Ein Name in dieser Liste ist kein Beleg für einen Daemon-Service, und sein Fehlen auf dieser Seite ist kein Hinweis auf eine Lücke.

Fragen Sie Services über den Standard-Interface-Mechanismus von Netron ab:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Genau dies tun auch die CLI und die Webanwendung unter der Haube. Typisierte Client-Interfaces für die Daemon-Services werden über `@omnitron-dev/omnitron/dto/services` veröffentlicht (einschließlich `IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService` und weiterer); private interne Daemon-/Guardian-IPC-Services auf dedizierten lokalen Unix-Sockets (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) werden nicht auf dem öffentlichen Daemon-Bus bereitgestellt.

## Übersicht pro Service {#per-service-summary}

Jeder Unterabschnitt führt die Methoden auf, die Sie direkt aufrufen können. Die vollständigen
Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts`
und in den dort importierten `src/shared/dto/`-Typen.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alarmregeln und Benachrichtigungszustellung für vom Operator definierte Schwellenwerte (Metrik
überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Wirkung |
| ------ | ------ |
| `getRules()` | Alle Alarmregeln |
| `createRule(...)` | Neue Regel definieren |
| `updateRule({id, expectedRevision?, ...})` | Regel aktualisieren (optionales `expectedRevision` schützt vor gleichzeitigen Änderungen) |
| `deleteRule({id, expectedRevision?})` | Regel entfernen (`AlertRuleTarget` mit optionalem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alarm-Events |
| `acknowledgeAlert({alertId})` | Als bestätigt markieren (der Bestätigende wird aus der authentifizierten Sitzung abgeleitet) |
| `getActiveAlerts({limit?, inboxFor?})` | Derzeit aktive, ungelöste Alarme (`inboxFor` übergeben, um den benutzerspezifischen Lesestatus zu projizieren) |
| `markNotificationsRead({inboxFor, ids})` | Benutzerspezifische Lesebestätigungen für den Alarm-Posteingang speichern (`viewer`+) |
| `getSummary()` | Aggregierte Zählerstände (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Sitzungsverwaltung, JWT-Ausstellung.

| Methode | Wirkung |
| ------ | ------ |
| `signIn(credentials)` | Sitzung starten; gibt JWT + Sitzungs-ID zurück |
| `validateToken({token})` | JWT überprüfen; gibt Claims zurück |
| `validateSession({sessionId})` | Sitzungs-ID überprüfen |
| `refreshSession({sessionId})` | Ablaufzeit der Sitzung verlängern |
| `signOut({sessionId})` | Sitzung beenden |
| `getActiveSessions()` | Eigene aktive Sitzungen des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Passwortänderung im Self-Service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` sind alle `allowAnonymous` (die Sitzungs-ID bzw. das Token dient als
Anmeldeinformation). `getActiveSessions` und `changePassword` sind
`@Public({ auth: true })` — jeder authentifizierte Aufrufer kann auf
seiner eigenen Identität operieren (nicht auf Administratoren beschränkt).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Datenbank-Backup, Wiederherstellung, Zeitplanung.

| Methode | Wirkung |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Einmaliges Backup einer einzelnen Datenbank |
| `createArtifactBackup({project, stack, kind, bucket?})` | `storage-objects` (expliziter Bucket) oder `tor-keys` eines Stacks sichern |
| `createAllBackups(...)` | Alle registrierten Datenbanken sichern |
| `createFullBackup(...)` | Vollständiges Backup einschließlich Nicht-Datenbank-Zustand |
| `listBackups({database?})` | Verfügbare Backups auflisten |
| `restoreBackup({backupId, operationId?})` | Aus einem Backup wiederherstellen |
| `deleteBackup({backupId})` | Backup-Datei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan lesen |
| `listSchedules()` | Alle konfigurierten Zeitpläne |
| `getBackupStatus()` | Effektives Datenbank-Transferbudget, Zeitplanergebnisse, nächste Läufe und Stack-Abdeckung |
| `removeSchedule({database})` | Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Wiederherstellungsbelege, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Aufbewahrten Operationsbeleg lesen, oder `null`, falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch genau der geprüften Operationsrevision anfordern |
| `reconcileOperation({id, revision})` | Aufbewahrte Ausführungsnachweise prüfen, nachdem die Backend-Eigentümerschaft verloren ging; die Wirkung wird niemals erneut ausgeführt |
| `acknowledgeUnknownBackup({id, revision, reason})` | Entscheidung eines Administrators protokollieren, ein neues Backup zuzulassen, während das unbekannte Ergebnis und die Wiederherstellungsbeschränkung erhalten bleiben; verfügbar ab 0.4.13 |

Gesteuert über `omnitron backup`-Befehle. Lesezugriffe (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern mindestens
`viewer`; jede Mutation erfordert `admin`.

Eine Operations-ID identifiziert genau einen Versuch;
ihre Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie vor dem Abbruch
oder Abgleich den neuesten Beleg: Eine geänderte Revision wird abgelehnt. Ein Abbruch
kann `cancelling` oder `unknown` zurückgeben, solange der Abschluss nicht bestätigt ist, und macht
Datenbankschreibvorgänge, die bereits durch eine Wiederherstellung angewendet wurden, nicht rückgängig. Der Abgleich beobachtet die
protokollierte Ausführungsressource; er kann aus einem fehlenden Prozess keinen Erfolg ableiten oder
eine unbestätigte Operation erneut ausführen. Die administrative Überprüfung protokolliert den authentifizierten Akteur
und die genaue Revision; sie zertifiziert kein Archiv und stoppt keinen Executor. Siehe
[Überprüfung unbekannter Backups](./cli.md#backup-unknown-review) für die Online-/Offline-Zulassung
und die Anforderung an eine kompatible Runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf ältere Operationsdatensätze pro App.

| Methode | Wirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Lehnt ab: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Lehnt vor jeder Mutation ab; wählen Sie das vorherige Release über den Stack-Workflow |
| `getHistory({app?, limit?})` | Aufbewahrte ältere Operationsdatensätze; Labels sind kein Artefaktnachweis |
| `listDeployableApps()` | Leere Liste: Es ist kein Artefakt-Executor pro App installiert |

Historische Strategie-Labels werden als protokollierte Anfragen aufbewahrt, nicht als Nachweis eines durchgeführten Rollouts.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH.

| Methode | Wirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker durchsuchen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH scannen |
| `scanAll()` | Kombinierter Scan |

Wird von `omnitron discover` verwendet.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Webanwendung abonniert hier
Live-UI-Aktualisierungen.

| Methode | Wirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das zur aufrufenden Verbindung gehörende Abonnement beenden |
| `getStats()` | Anzahl der Abonnenten |

Alle drei Methoden lassen Betrachter (`viewer`) zu. Die Veröffentlichung erfolgt intern im Daemon.

Typisierte Kanalkonstanten und Event-Payloads werden aus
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

Knotenübergreifende Flottenoperationen: Knoten registrieren, entleeren (Drain), Rollen festlegen.

| Methode | Wirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Knoten |
| `getNode({nodeId})` | Einen Knoten inspizieren |
| `getSummary()` | Aggregierter Zustand / Zählerstände |
| `registerNode(registration)` | Knoten zur Flotte hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Knoten hochstufen / herabstufen |
| `drainNode({nodeId})` | Eine Endpunkt-Platzierungssperre setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | Platzierungssperre aufheben, wenn der Knoten einen aktuellen Heartbeat (`<= 30s`) und eine übereinstimmende `drainRevision` hat (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Platzierungssperre auf einem Offline-Knoten aufheben und ihn als offline markieren (`admin`) |

Lesezugriffe (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`;
Bestandsaktualisierungen und Platzierungssperren (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
erfordern `operator`; `releaseOfflineNode` erfordert `admin`. Der Scheduler protokolliert die lokale Liveness anhand seiner eigenen Registrierung.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes — führt bei Bedarf HTTP- / TCP- / DB-Prüfungen durch.

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App prüfen |
| `checkApps()` | Alle Apps prüfen |
| `checkInfrastructure()` | Postgres / Redis usw. prüfen |
| `checkAll()` | Vollständiger Plattform-Zustandsbericht |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Bestand der bereitgestellten Infrastruktur, Container-Steuerung und host-verwalteter Ingress.

| Methode | Wirkung |
| ------ | ------ |
| `getState()` | Vollständiger Infrastrukturzustand (Container, Umgebung, Netzwerke) |
| `listContainers({owner?}?)` | Alle verwalteten Container (optionaler `owner`-Filter) |
| `getConnectionInfo({service, project?, stack?})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Service |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Aktuelle Logs eines Containers abrufen |
| `startContainer({container, expectedContainerId?})` | Verwalteten Container starten (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Verwalteten Container stoppen (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Verwalteten Container entfernen (`ManagedContainerTarget`) |
| `reviewStack` | Bestehende Stack-Infrastruktur zur Aufbewahrung inspizieren, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Logs oder Zugangsdaten zu lesen |
| `selectGatewayModule` | Geprüftes Lua-Modul auf einem beibehaltenen Gateway unter dem Empfänger-Stopp verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Eigentümerschaft konfigurieren oder konfigurierten/beobachteten Zustand lesen |
| `checkHostIngress` / `validateHostIngress` | Vorgeschlagene Änderung inspizieren und Publikationseingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Eigentümer wiederherstellen oder eine Übernahme anhand der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Unterbrochene Ingress-Publikation wiederherstellen |
| `observeStorage` / `storageActivity` | Lokale Speicherreserven, Mount-Limits sowie aktive/pausierte Speicher-Batch-Reservierungen lesen (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Begrenzte Controller-Speicher-Batch-Tickets inspizieren, reservieren, einreichen und abrechnen (`CONTROL_PLANE_ROLES`); unterstützt `observedSettlement: true` auf `StorageBatch`/`StorageReservation` und erneute Abrechnung nach dem Schreiben über `settleStorage({ ticket, outcome, snapshot? })` |

Betrachter (`viewer`) können Bestand und Logs lesen. Das Starten, Stoppen und Entfernen von Containern
erfordert einen Operator oder Administrator. Verbindungsdetails, Provisionierung, Host-Inspektion
und Gateway-Auswahl lassen Operatoren, Administratoren und authentifizierte
Maschinen zu. Ingress-Konfiguration, Übernahme-Rollback und Wiederherstellung erfordern `admin`
oder `service_role`. Ein Service-Credential gewährt nur Zugriff auf die Methoden, die es zulassen.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes-Integration.

| Methode | Wirkung |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pods auflisten |
| `getPod({name, namespace?})` | Ein einzelner Pod |
| `deletePod({name, namespace?})` | Pod löschen |
| `getPodLogs({name, namespace?, tail?})` | Aktuelle Logs abrufen (Tail) |
| `listDeployments({namespace?})` | Deployments auflisten |
| `scaleDeployment({name, replicas, namespace?})` | Skalieren |
| `restartDeployment({name, namespace?})` | Rollender Neustart |
| `listServices({namespace?})` | Services auflisten |
| `execInPod({pod, command, namespace?})` | Befehl im Pod ausführen |

Gesteuert über `omnitron k8s ...`. Jede Methode erfordert `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log-Abfrage und -Streaming.

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logs filtern |
| `getLogStats()` | Log-Größe und Rotationsstatistiken pro App |
| `getIngestionStats()` | Gesamtzahl erfasster / verworfener Einträge und Puffertiefe |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Die letzten `tail` Einträge, älteste zuerst (Standard: 100) |
| `readLocalLaunchLogs({app, ...})` | Lokale stdout/stderr-Startdateien lesen (`service_role`) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der
Volltextfilter `search` und nicht `grep` heißt und `streamLogs` ein
Polling-Aufruf ist — er gibt eine Seite bis zum aktuellen Zeitpunkt zurück und hält
keine Subscription offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um einen registrierten Rechner zu prüfen, seinen Integritätsverlauf einzusehen oder seine Software zu verwalten. Die Reihenfolge der Vorgänge finden Sie unter [Linux-Bereitstellung und -Wiederherstellung](./cluster.md#linux-system-delivery).

| Methodenkategorie | Methoden |
| --------------- | ------- |
| Inventar | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Prüfungen | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Verlauf | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Sonstiges | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Remote-Daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh und Telemetrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Verlaufsreparatur (Admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle-Operationen | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Alarmzustellungsübung](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Wiederherstellung passiver Stages | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Systembereitstellung und -aktivierung | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Verwalteter Backend-Rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Enthält die Uptime-Bar-Logik, mit der die Web-App grüne, gelbe und rote
Verfügbarkeitsbalken zeichnet.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Ab Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` sowie stabile, vom Aufrufer erzeugte Run-IDs einen gemeinsamen dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Service-Grenze erneut validiert. Mutationen müssen vor dem Wirksamwerden eine Audit-Absicht protokollieren.

| Methode | Wirkung |
| ------ | ------ |
| `createPipeline(definition)` | Eine Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen, wobei ID und Ausführungsverlauf erhalten bleiben |
| `getPipeline({id, workspace?})` | Eine Pipeline, ihre Revision und die Fähigkeit zur bedingten Aktualisierung auslesen |
| `listPipelines(query?)` | Registrierte Definitionen auflisten (optionale Paginierungs-/Filterabfrage) |
| `listWorkspace({project, stack?, limit?})` | Die Definitionen und historischen Ausführungszusammenfassungen für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Ziele und Ausführungen die bei der Zulassung aufgezeichneten Ziele. |
| `deletePipeline({id})` | Eine Pipeline löschen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage dauerhaft speichern, ohne sie auszuführen |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder ihren vorhandenen Beleg wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, wobei abgeschlossene Arbeit erhalten bleibt und unsichere Effekte blockiert werden |
| `reconcileRun({runId})` | Remote-Startbelege ohne Auslösung prüfen, wobei Zielkonvergenz oder unbekanntes Ergebnis beibehalten wird |
| `executePipeline({runId, id, expectedRevision, params?})` | Über denselben stabilen Run-ID-Vertrag vorbereiten und starten |
| `cancelRun({runId})` | Abbruch anfordern und auf die zugehörige Ausführung warten |
| `getRunStatus({runId})` | Eine Ausführung mit begrenzter Ausgabe pro Schritt und Diagnosedaten |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; ohne Schrittausgaben und Parameter |
| `inspectPhysicalRestore({project, stack, ...})` | Eine physische PostgreSQL-Wiederherstellungsprobe und deren aufgezeichnete Nachweise prüfen |

Informationen zu Ausführungsgrenzen, Revisionsprüfung, Abbruch und Fehlerbehebung finden Sie unter [Xec-Automatisierung](./automation.md). Ein Schritt vom Typ `kind: "release"` enthält ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Identität des erzeugenden Artefakts und paketrelativer kompilierter Einstiegspunkt. Der verifizierte residente Eigentümer stellt die ausführbare Datei bereit. Pro Versuch erstellte `PipelineReleaseExecution`-Datensätze trennen beobachtete Installations- und Eigentümernachweise von der gespeicherten Definition. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agenten-Code.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist nur für Administratoren verfügbar: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und persistiert den letzten erfolgreichen Snapshot. Es gibt `refreshed` sowie anwendungsbezogene `failures` zurück und behält im Fehlerfall die vorherigen Metadaten bei. Die Viewer-Operationen `getTopology` und `getTopologyWorkspace` melden Deklarationsquelle, Erfassungszeitpunkt und Abdeckungswarnungen, ohne Bootstrap-Code zu importieren. Siehe [Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite Viewer-Operation. Sie vergleicht aufbewahrte Archiv-Hashes und Byte-Anzahlen mit dem Release-Katalog, meldet modifizierte installierte Einstiegspunkte sowie Framework-Build-Metadaten und erstellt niemals Startquittungen (Launch Receipts). Ihr Node-Gegenstück, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, akzeptiert kanonische Owner-Inventarschlüssel und lässt sowohl menschliche Leser als auch authentifizierte Cluster-Service-Identitäten zu. Beide Operationen sind schreibgeschützt, begrenzt und nicht Teil des Status-Pollings. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine Viewer-Operation. Sie liefert mit Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und explizit nicht verifizierte Abdeckung zurück, ohne Provisionierung durchzuführen oder Anwendungs-Bootstraps zu importieren. Importierte Konfigurationsnamen werden auf denselben Runtime-Scope wie beim Start aufgelöst; der Bericht behält die öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine laufende Inspektion. Siehe [Bereitschaft vor dem Start](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Kontooperationen, Infrastruktur-Eigentümerschaft und Lifecycle-Quittungen pro Node bereit.

| Methodenkategorie | Methoden |
| ----------------- | -------- |
| Projekte | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Projekt-Apps und Topologie | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Ziel-Workspace | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Stack-Inventar | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Lebenszyklus | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Infrastruktur-Ownership | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Host-Konfiguration | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Stack-Konten | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Empfänger-Stopp und -Wiederaufnahme | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Empfänger-Routing und -Übergabe | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Platzierung | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release-Vorbereitung | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` und `migrateRelease` (nur für Administratoren) prüfen und führen vorbereitete lokale Release-Migrationen gegen beibehaltene PostgreSQL-Bindings mit Programmdurchlauf-Ledgern pro Programm aus (abgelehnt von `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (nur für Administratoren) bindet Einmal-Controller-Versuchszähler für eine wiederaufnehmbare Release-Verteilung, und `checkRelease`/`deployReviewedRelease` akzeptieren `applicationChange` (`{ add }` oder `{ returnOf }`) unter `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` ist nur für Administratoren verfügbar. Ohne `review` erstellt es eine Vorschau für einen lokalen Working-Tree-Gateway-Reload für eine einzelne `lua/*.lua`-Änderung zwischen zwei unterschiedlichen 40-stelligen Git-Commits gegenüber dem eingebundenen Checkout und dem beibehaltenen Container (`operation: 'reload'` oder `'adopt'`). Die Übergabe von `retainedStop` (der kleingeschriebenen v4-UUID des aktuell abgeschlossenen `--keep-infrastructure`-Stopps auf einem deaktivierten lokalen Stack) prüft ein kaltes Checkout-Gateway, ohne Anwendungen zu starten (`savedStart: null`, `launch: 'separate-review-required'`). Die Übergabe des zurückgegebenen 64-stelligen SHA-256-`review`-Digests wendet genau diesen Übergang an und protokolliert im Audit `project.infrastructure.reload-gateway` (einschließlich `retainedStop`, sofern vorhanden), ohne lokale Pfade, Dateiinhalte oder Worker-Beobachtungen aufzuzeichnen.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide nur für Administratoren) koordinieren eine geprüfte Wiederherstellung nach einem abgelehnten direkten Gateway-Upload. `reviewGatewayPreparation` verifiziert beide installierten Anwendungsbäume, den direkten Selektor, die aktive Generation (Serving Generation) sowie die Ablehnungsnachweise unter einem Host-Lease und gibt `{ gatewayReview }` zurück. Die Übergabe von `gatewayReview` an `retryPublishedApplications` führt einen einzelnen rein statischen Wiederholungsversuch durch, ohne Anwendungen neu zu installieren, den Selektor zu ändern oder das Gateway neu zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort und behält dabei den Projektnamen, die Registrierungshistorie, die Einstellungen für aktivierte Stacks und den Workspace-Namespace bei. Der Basisname des Verzeichnisses stellt keine Umbenennungsanfrage dar. Stoppen Sie laufende oder startende Stacks, bevor Sie ein Projekt in ein anderes Release-Verzeichnis verschieben. Die Konfiguration wird beim nächsten Start aus dem neuen Pfad neu geladen. Bei einem abgelehnten Pfad bleibt die Registrierung unverändert. Verwenden Sie für Updates ein unveränderliches Release-Verzeichnis; ein veränderlicher `current`-Symlink kann andernfalls dazu führen, dass Prozessdefinitionen und installierte Paketidentitäten voneinander abweichen.

Rollen: Alle Leseoperationen (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern `viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`; Projekt-CRUD (`addProject`, `updateProject`, `removeProject`) und Stack-CRUD (`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) erfordern ebenfalls `admin`. Sie persistieren die Zielabsicht, keine ausführbare Deployment-Konfiguration. Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und `stopStack({ project, stack, review?, keepInfrastructure? })` teilen denselben strikten booleschen Modus. Wird der Parameter weggelassen oder auf `false` gesetzt, werden die Container des Stacks nach dem Stoppen der Anwendungen entfernt; `true` behält sie sowie ihre Eigentümerschaft bei. Zeichenketten, Zahlen und `null` sind ungültig. Der Modus ist Teil des Review-Digests, des Node-Plans und der signierten Cluster-Genehmigung; ein Wechsel macht das Review ungültig. Eine bestätigte Aufbewahrungsquittung erfasst `keepInfrastructure: true`, `keptContainers` und eine leere `removedContainers`-Liste. Das öffentliche Feld `stopOperation.keepInfrastructure` trägt den gewählten Modus über Seiten- und Backend-Neuladevorgänge hinweg weiter. Die Aufbewahrung erhält die Release-Auswahl, deaktiviert jedoch wie ein vollständiger Stopp den automatischen Anwendungsstart. Sie fügt keinen reinen Administrator-Ausführungspfad hinzu und gewährt einem `viewer` keine Berechtigung für Mutationen.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Verschlüsseltes Secret-CRUD.

| Methode | Wirkung |
| ------- | ------- |
| `get({key})` | Entschlüsseln und ein Secret lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte verborgen) |
| `generate({key, bytes?, encoding?})` | Ein zufälliges Secret generieren und speichern, ohne dessen Klartext zurückzugeben |
| `copy({from, to})` | Ein Secret zwischen Vault-Schlüsseln kopieren, ohne dessen Klartext preiszugeben |

Immer durch die Rolle `admin` geschützt.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisierung (Service-zu-Service, im Cluster-Modus verwendet).

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Synchronisierungsdaten abrufen |
| `issueAlertDrill()` | Einen markierten Testvorfall auf dem Worker für den authentifizierten Controller in die Warteschlange stellen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket lesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids, receipt?})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Synchronisierungsstatus |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; Admin- oder Service-Identität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen payload-gebundene Datenbankbelege abgleichen (nur Service-Identität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` kann einen geleerten Batch bestätigen oder historische Nachweise abschließen. Administratoren prüfen und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Die Prüfung ist der Standardmodus. Übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Console-Leserollen sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktionsreplikation nutzt die authentifizierte Mesh-Verbindung des Masters, um `drainBuffer`-Batches von jedem Slave abzurufen. Der Master nimmt einen Batch auf, bevor er `ackDrained` aufruft; ausstehende Einträge bleiben bis zur Bestätigung für erneute Versuche verfügbar. Abgelehnte Einträge bleiben ausstehend. Dauerhaft verworfene Einträge werden als Fehler protokolliert und explizit bestätigt.

Prüfen Sie ausstehende Einträge, die letzte Bestätigung, die Erreichbarkeit der Nodes und die Mesh-Logs, wenn Sie Replikationsprobleme diagnostizieren. Ein nicht verfügbarer Messwert bedeutet unbekannt, nicht ein leerer Rückstau (Backlog).

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Wirkung |
| ------- | ------- |
| `getSnapshot({ fresh?, section? }?)` | Host-CPU, Arbeitsspeicher, Mounts, externe Schnittstellen, Container und laufender Daemon. Ein frischer Lesevorgang wartet auf eine gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist; übergeben Sie `{ fresh: true, section: 'disks' }` für einen leichtgewichtigen `DiskSnapshot`. |

Die Webapp verwendet dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Methode | Rolle | Wirkung |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Relay-Statistiken für autorisierte Leser und Maschinen-Peers auf dem Master |
| `previewReset({ scope })` | `admin` | Vorschau der betroffenen Tabellengrößen (`TelemetryResetPreview`) und Ausstellung einer einmalig verwendbaren Review-UUID, die 2 Minuten gültig ist |
| `resetHistory({ scope, review })` | `admin` | Überprüft das gebundene Review, leert (truncate) die ausgewählte(n) Tabelle(n) und schreibt den Audit-Beleg `telemetry.reset` in einer einzigen Transaktion (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Fragt das festgeschriebene `TelemetryResetResult` (oder `null`) nach einer verloren gegangenen Bestätigungsantwort ab |

Worker verwenden das authentifizierte `OmnitronSync`-Protokoll für die Log- und Metrikreplikation; ein Controller bestätigt festgeschriebene Daten (siehe [Replikationsnachweise](./cluster.md)).

Die Reset-Operationen erfordern einen PostgreSQL-Controller mit aktiviertem Audit-Speicher (Worker/Slaves und reine SQLite-Daemons lehnen sie ab). Jedes Review ist an `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) des Aufrufers sowie an die Datenbank-/Tabellenidentität (`oid` und `pg_relation_filenode`) gebunden, läuft nach 120 Sekunden ab und wird vor Beginn der Datenbankausführung verbraucht.

Geteilte DTOs und Runtime-Type-Guards werden aus `@omnitron-dev/omnitron/dto/services` exportiert: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` und `isTelemetryResetResult`. Siehe [`omnitron telemetry reset`](./cli.md#telemetry-reset) und [Telemetrie-Verlauf zurücksetzen](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und eigenständige Daemons melden ihre Teilnahme. Ein registrierter Controller meldet zusätzlich sein PostgreSQL-Lease.

| Methode | Wirkung |
| --- | --- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Lease-Aktualität, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokal herabstufen und die Epoche dieses Controllers freigeben |
| `isLeader()` | Ob dieser Node ein bestätigtes, aktuelles Lease hält |

Alle Lesezugriffe erfordern Viewer/Operator/Admin oder eine Control-Plane-Service-Identität. Ein Step-Down erfordert einen Administrator. Die früheren anonymen Vote- und Heartbeat-Methoden wurden entfernt. Eine Lease-Beobachtung stellt keinen Fence für entfernte Effekte dar; siehe [Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Erfassung und Abfrage verteilter Traces.

| Methode | Wirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einzelnen Span übermitteln |
| `ingestBatch({spans})` | Mehrere Spans übermitteln |
| `getTrace({traceId})` | Einen einzelnen Trace abrufen |
| `queryTraces(filter)` | Filtern nach Service / Operation / Dauer / Tags / Zeitraum |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Überblick zu Authentifizierungsrollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigung |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Schreibgeschützte Einsichtnahme |
| `operator`  | `operator`, `admin`                | Lebenszyklus + Skalierung |
| `admin`     | nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Herunterfahren, Secrets, Rollenänderungen |
| anonym      | jeder mit Socket-Zugriff           | `ping` und öffentliche Anmelde-/Sitzungs-Endpunkte |

Methoden desselben Services können sich in ihrer Rolle unterscheiden:
- `OmnitronAuth.signIn` ist anonym;
  `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten Aufrufer
  (`@Public({ auth: true })`) und arbeitet auf der eigenen Identität des Aufrufers
  — es ist nicht auf Administratoren beschränkt.
- `OmnitronProject.listProjects` ist für `viewer`;
  `OmnitronProject.startStack` für `operator`; `OmnitronProject.deleteStack`
  für `admin`.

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

Derselbe Code funktioniert auch gegen einen entfernten Daemon, indem die URL ausgetauscht wird (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exportiert außerdem geteilte Control-Plane-Hilfsfunktionen, darunter `isLostRpcAcknowledgement` (zur Unterscheidung eines mehrdeutigen Transportverlusts von einer bestätigten RPC-Ablehnung), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` und `projectStarterOptions`.

### Request-only-Bootstrap-Deklarationen — `defineRequestOnly` {#define-request-only}

Wenn ein versiegeltes Bootstrap-Artefakt Anfragen auf einem verschobenen Port-Offset entgegennehmen muss, während nebenwirkungsbehaftete Hintergrundaufgaben bis zur expliziten Verifizierung zurückgestellt werden, exportieren Sie dessen Definition mit `defineRequestOnly(input, spec)` aus `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Es filtert reine Hintergrundmodule ohne Listener-Ports oder exponierte Topologie heraus, wendet `spec.portOffset` an und versiegelt Lifecycle-Hooks, sodass Metadaten-Leser und gewöhnliche Prozessbesitzer zurückgestellte Worker nicht versehentlich starten können.

## Anti-Patterns {#anti-patterns}

- **Aufrufen mutierender Methoden über die öffentliche TCP-Ebene ohne RBAC.** Methoden auf Operator-Ebene ändern den Anwendungszustand — exponieren Sie diese nur hinter einer ordnungsgemäßen Authentifizierung.
- **Langlaufende Aufrufe über RPC.** Einige Methoden (Deployment, Backup-Wiederherstellung) können Minuten dauern — bevorzugen Sie Fire-and-Forget-Muster (Lauf starten; Status abfragen) gegenüber einem lange gehaltenen RPC.
- **Senden unauthentifizierter Telemetrie an den Daemon.** Verwaltete Worker behalten Replikationseinträge in ihrer Outbox. Überwachen Sie die Zustellung über den registrierten Node und seine Persistenzbelege.
- **Behandeln von `OmnitronSync` als öffentliche API.** Es handelt sich um interne Daemon-zu-Daemon-Infrastruktur. Die Struktur kann sich zwischen Releases ohne Vorankündigung ändern.

## Release- und Audit-Services {#release-and-audit-services}

`OmnitronRelease` stellt `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` und `deployments` bereit. Operatoren können `previewTests` verwenden, um eine Testauswahl für die angeforderte Projektrevision zu prüfen, bevor ein Build gestartet wird. `prune` (nur für Administratoren) akzeptiert einen optionalen `project`-Scope, schützt aktive Stack-Auswahlen (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker- oder Consumer-Nachweise) zusammen mit dem Audit-Verlauf, lehnt das veraltete `apply: true` ab und erfordert vor dem Löschen von Artefakten den 64-stelligen Hex-`review`-Digest, der von der Vorschau zurückgegeben wird. Build-Ausführung und Artefaktzustand sind vom Deployment-Verlauf getrennt. Den Ablauf finden Sie unter [Releases und Verifizierung](./releases.md).

`OmnitronAudit` stellt `available` und `list` bereit, die beide Administratoren vorbehalten sind. Prüfen Sie die Verfügbarkeit, bevor Sie ein leeres Ergebnis als Beweis dafür interpretieren, dass keine Operation stattgefunden hat. Der Audit-Trail zeichnet auf, wer Control-Plane-Änderungen angefordert hat, sowie deren Ergebnisse.

## Console-Verwaltung und SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Siehe [Console-Zugriff](./access.md) für Transaktionen, Audit und Widerruf.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Siehe [SSH-Workspace](./terminal.md) für Eigentümerschaft, Host-Verifizierung und begrenztes binäres I/O. Beide Services sind auf einem Master registriert; es handelt sich nicht um APIs zur Verwaltung von Anwendungsbenutzern.

## Zusätzliche Daemon-Service-Methoden {#additional-daemon-service-methods}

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | authentifizierte Mesh-Service-Identität |

`OmnitronFiles` ist die reine Master-Administrator-API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf validiert die menschliche Autorität erneut; Mutationen und Inhaltslesevorgänge erfordern eine Audit-Absicht.

`OmnitronFileNode.invoke` läuft auf jedem Node und akzeptiert das typisierte v1-Dateiprotokoll nur für authentifizierte Control-Plane-Service-Peers. Es implementiert Betriebssystemzugriff, privates Staging und dauerhafte Schreibbelege. Es ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe [File-Workspace](./files.md).


Die Empfängeroperationen für Stoppen, Fortsetzen, Routing und Übergabe in `OmnitronProject` akzeptieren nur ein authentifiziertes Maschinen-Credential. `stopStack` und `resumeInstalledStack` koordinieren sie im Namen eines Operators. Nodes prüfen Eigentümerschaft und Zulassung, bevor sie eine Wirkung anwenden. Ihre dauerhaften Belege stehen dem Controller nach einer Transportunterbrechung zur Verfügung.

`OmnitronProject` koordiniert außerdem überprüfte additive PostgreSQL-Migrationen über sechs Methoden (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) und delegiert dabei Writer-Fencing sowie dauerhafte Ergebnispersistenz an den unabhängigen lokalen Unix-Socket-Service `OmnitronPreservedDataOwner` des Empfängers (`serveMigrationDataOwner` aus `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` stellt zusätzlich `markNotificationsRead` (und `inboxFor` unter `notifications`) neben `OmnitronAlerts.markNotificationsRead` bereit, um private Posteingangs-Lesebestätigungen über Netron zu synchronisieren (`daemon.inbox_changed`). Container-Mutationen auf `OmnitronInfra` akzeptieren `ManagedContainerTarget` (`expectedContainerId`), sodass eine veraltete Aktion nicht auf einen neu erstellten Container wirken kann. Siehe [Überprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der `OmnitronDaemon`-Service + das Authentifizierungsmodell
- [Architektur](./architecture.md) — wo diese Services laufen
- [CLI](./cli.md) — die meisten Befehle entsprechen direkt einer Methode hier
- [Console](./console.md) — die Webapp nutzt dieselben Services
