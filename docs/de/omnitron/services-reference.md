---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Service-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service – Namen, Methoden, Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# Service-Referenz {#services-reference}

Schlagen Sie die Service-ID und die Anzahl der öffentlichen Methoden für den [indexierten Quellcode](../reference/api-index.mdx) weiter unten nach. Rollen, Transportbeschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um eine Flow-Übertragung zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite erneut vom Root-Verzeichnis des Website-Repositorys aus und ersetzen Sie dabei den Beispielpfad
durch Ihren separat bezogenen Omni-Quellcode-Checkout:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Die Prüfung liest jede Service-Klasse und ihre eigenen `@Public`-Methoden aus dem Daemon und dem importierten Titan-Health-Service aus und vergleicht sie anschließend mit der Tabelle. Siehe die
[Anleitung zum Quellcode-Checkout](../community/contributing.md#work-on-the-documentation).

## Schnellübersicht {#quick-index}

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate (typisch) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | Control-Plane-Lesezugriff (Status); lokaler Unix-Admin (Kontrolladresse und Console-Veröffentlichung) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (effektive Berechtigungen) + admin (Konten) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + interaktive Benutzersitzung / vertrauenswürdige lokale CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (Lesen + eigene Lesebestätigungen) + operator (Ändern) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | gemischt (5 allowAnonymous; 2 authentifiziert) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (Lesen) + admin (Ändern) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (Verlauf) + operator (Deploy/Rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (Abonnieren, Abbestellen, Statistiken) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer-Lesezugriff, Operator-Inventar & Placement-Sperren (`drainNode`/`resumeNode`), Admin-Offline-Freigabe |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatoren zeigen eine Vorschau von Graphen an und reichen Raumvorschläge ein. Administratoren verwalten Aktivierungen, Zustellungen und Lesebestätigungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator bereitet vor, lädt ein, widerruft, stellt zu und prüft die Empfangsbestätigung des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Übertragungszulassung für Peer-Probe und Empfangsbestätigung. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer-Inventar & Speicherbeobachtungen, Operator-Container-Steuerung, Control-Plane-Speicherzulassung, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Viewer-Inventar, Operator-Bundle-Operationen, Admin-Reparatur, Übungen und Systemübergänge |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft ihre registrierte Identität, Signatur oder zeremoniespezifischen Nachweis. [Eigentümer-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + interaktive Benutzersitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer liest und prüft, Operator startet/stoppt, Administrator verwaltet Registrierungen, lokale Gateway-Neuladevorgänge, vorbereitete Release-Migrationen, geprüfte additive PostgreSQL-Migrationen und das Empfängerprotokoll für Maschinen-Zugangsdaten |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer-Inventar, Operator-Testvorschau, Logs, Build und Attestierung, Admin-Bereinigung und Überschreibungen |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanz-Administrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator-Raumaktionen, zugbezogene Tools und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Control-Plane-Lesezugriffe, eingeschränkte Reparatur- und rein maschinelle Übungsoperationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (Lesen); operator/admin (Ingestion) |

Die Cluster-Teilnahme wird auf Controllern, Workern und eigenständigen Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authentifizierte Lesezugriffe und Administrator-Step-down |

Sowie der Core-Supervisor:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt — siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metriken-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer-/Control-Plane-Lesezugriffe (einschließlich `getStorageStatus`); Operator/Control-Plane `flush`; Admin `cleanup` und `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentliches `live` und `ready`, 5 detaillierte Methoden erfordern Control-Plane-Lesezugriff |

`OmnitronMetrics` erfordert für jede Methode eine Autorisierung. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon für eine nicht authentifizierte Verbindung freigibt. Die beobachtete Freigabe wird als `auth.anonymous-surface` gemeldet.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden das PascalCase-Schema `Omnitron<Subsystem>` ohne
Versionssuffix. `Health@1.0.0` bildet die Ausnahme und wird nicht
umbenannt: Die ID ist Netrons eigene versionierte Form, die von
`@omnitron-dev/titan-health` für jede Anwendung deklariert wird, die das
Modul importiert, sodass sie nicht von Omnitron geändert werden kann. Fragen Sie sie inklusive Suffix
ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn ein `query_interface`-Aufruf fehlschlägt, protokolliert der Daemon die ihm bekannten IDs.
Diese Liste ist eine **Obermenge** dieser Seite: Verwaltete Anwendungen registrieren
ihre eigenen Services in derselben Netron-Registry. Eine Anwendung kann
`TransformWorker` neben den eigenen Services des Daemons registrieren.
Ein Name in dieser Liste ist kein Beleg für einen Daemon-Service, und sein Fehlen
auf dieser Seite ist kein Beleg für eine Lücke.

Fragen Sie Services über den Standard-Interface-Mechanismus von Netron ab:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Die CLI und die Web-App tun genau das unter der Haube. Typisierte Client-
Interfaces werden über den Subpath `@omnitron-dev/omnitron/dto/services`
veröffentlicht (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); andere Services können
untypisiert über `queryInterface(serviceId)` abgefragt werden.

## Übersicht nach Service {#per-service-summary}

Jeder Unterabschnitt führt die Methoden auf, die Sie direkt aufrufen können. Vollständige
Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts`
und in den dort importierten `src/shared/dto/`-Typen.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alert-Regeln + Zustellung für von Operatoren definierte Schwellenwerte (Metrik
überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Wirkung |
| ------ | ------ |
| `getRules()` | Alle Alert-Regeln |
| `createRule(...)` | Neue Regel definieren |
| `updateRule({id, expectedRevision?, ...})` | Regel aktualisieren (optionales `expectedRevision` schützt vor gleichzeitigen Bearbeitungen) |
| `deleteRule({id, expectedRevision?})` | Regel entfernen (`AlertRuleTarget` mit optionalem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alert-Ereignisse |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Als bestätigt markieren |
| `getActiveAlerts({limit?, inboxFor?})` | Aktuell aktive, ungelöste Alerts (`inboxFor` übergeben, um den benutzerspezifischen Lesestatus zu projizieren) |
| `markNotificationsRead({inboxFor, ids})` | Benutzerspezifische Lesebestätigungen für das Alert-Postfach speichern (`viewer`+) |
| `getSummary()` | Aggregierte Zählerstände (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Sitzungsverwaltung, JWT-Ausstellung.

| Methode | Wirkung |
| ------ | ------ |
| `signIn(credentials)` | Sitzung beginnen; gibt JWT + Sitzungs-ID zurück |
| `validateToken({token})` | JWT verifizieren; gibt Claims zurück |
| `validateSession({sessionId})` | Sitzungs-ID verifizieren |
| `refreshSession({sessionId})` | Sitzungsablauf verlängern |
| `signOut({sessionId})` | Sitzung beenden |
| `getActiveSessions()` | Eigene aktive Sitzungen des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Passwortänderung im Self-Service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` sind alle `allowAnonymous` (die Sitzungs-ID bzw. das Token dient als
Zugangsdatum). `getActiveSessions` und `changePassword` sind
`@Public({ auth: true })` — jeder authentifizierte Aufrufer arbeitet auf
seiner eigenen Identität (kein Admin-Gate).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Datenbank-Backup, Wiederherstellung, Zeitplanung.

| Methode | Wirkung |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Einmaliges Backup einer einzelnen Datenbank |
| `createArtifactBackup({project, stack, kind, bucket?})` | `storage-objects` (expliziter Bucket) oder `tor-keys` eines Stacks erfassen |
| `createAllBackups(...)` | Jede registrierte Datenbank sichern |
| `createFullBackup(...)` | Vollständiges Backup einschließlich Zustand außerhalb der Datenbank |
| `listBackups({database?})` | Verfügbare Backups auflisten |
| `restoreBackup({backupId, operationId?})` | Aus einem Backup wiederherstellen |
| `deleteBackup({backupId})` | Eine Backup-Datei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan lesen |
| `listSchedules()` | Alle konfigurierten Zeitpläne |
| `getBackupStatus()` | Effektives Datenbank-Transferbudget, Zeitplan-Ergebnisse, nächste Läufe und Stack-Abdeckung |
| `removeSchedule({database})` | Einen Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Wiederherstellungs-Quittungen, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Eine gespeicherte Operations-Quittung lesen oder `null`, falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch der exakt geprüften Operations-Revision anfordern |
| `reconcileOperation({id, revision})` | Gespeicherte Ausführungsnachweise prüfen, nachdem die Backend-Eigentümerschaft verloren gegangen ist; den Effekt niemals erneut ausführen |
| `acknowledgeUnknownBackup({id, revision, reason})` | Entscheidung eines Administrators protokollieren, ein neues Backup zuzulassen, während das unbekannte Ergebnis und die Wiederherstellungsbeschränkung erhalten bleiben; verfügbar ab 0.4.13 |

Gesteuert durch `omnitron backup`-Befehle. Lesezugriffe (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern
`viewer`; jede Änderung erfordert `admin`.

Eine Operations-ID identifiziert einen einzelnen Versuch;
ihre Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie die aktuelle Quittung
vor dem Abbruch oder Abgleich: Eine geänderte Revision wird abgelehnt. Ein Abbruch
kann `cancelling` oder `unknown` zurückgeben, solange der Abschluss unbestätigt ist, und macht
bereits durch eine Wiederherstellung angewendete Datenbankschreibvorgänge nicht rückgängig. Der Abgleich beobachtet die
aufgezeichnete Ausführungsressource; er kann aus einem fehlenden Prozess keinen Erfolg ableiten oder
eine unbestätigte Operation erneut ausführen. Die administrative Prüfung protokolliert den authentifizierten Akteur
und die exakte Revision; sie zertifiziert kein Archiv und stoppt keinen Executor. Siehe
[Prüfung unbekannter Backups](./cli.md#backup-unknown-review) zur Online-/Offline-Zulassung
und zur Anforderung an eine kompatible Runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf ältere Operationsdatensätze pro App.

| Methode | Wirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Lehnt ab: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Lehnt vor jeder Mutation ab; wählen Sie das vorherige Release über den Stack-Workflow aus |
| `getHistory({app?, limit?})` | Aufbewahrte ältere Operationsdatensätze; Labels sind kein Artefaktnachweis |
| `listDeployableApps()` | Leere Liste: Es ist kein App-spezifischer Artefakt-Executor installiert |

Historische Strategie-Labels werden als aufgezeichnete Anfragen aufbewahrt, nicht als Nachweis eines durchgeführten Rollouts.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH.

| Methode | Wirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker scannen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH scannen |
| `scanAll()` | Kombinierter Scan |

Wird von `omnitron discover` verwendet.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Webapp abonniert diesen für
Live-UI-Aktualisierungen.

| Methode | Wirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das Abonnement der aufrufenden Verbindung beenden |
| `getStats()` | Anzahl der Abonnenten |

Alle drei Methoden lassen Viewer zu. Die Veröffentlichung erfolgt intern im Daemon.

Typisierte Channel-Konstanten und Event-Payloads werden aus
`@omnitron-dev/omnitron/dto/events` exportiert (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — einschließlich `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, sowie die Typen `DaemonEvent<T>` und `EventChannel`):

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

Node-übergreifende Fleet-Operationen: Nodes registrieren, Drain durchführen, Rollen festlegen.

| Methode | Wirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Nodes |
| `getNode({nodeId})` | Einen Node inspizieren |
| `getSummary()` | Aggregierter Zustand / Anzahlen |
| `registerNode(registration)` | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Einen Node herauf- / herabstufen |
| `drainNode({nodeId})` | Eine Endpoint-Placement-Sperre setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | Eine Placement-Sperre aufheben, wenn der Node einen aktuellen Heartbeat (`<= 30s`) und eine übereinstimmende `drainRevision` hat (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Eine Placement-Sperre auf einem Offline-Node aufheben und ihn als offline markieren (`admin`) |

Lesezugriffe (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`;
Bestandsaktualisierungen und Placement-Sperren (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
erfordern `operator`; `releaseOfflineNode` erfordert `admin`. Der Scheduler protokolliert die lokale Liveness anhand seiner eigenen Registrierung.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes — führt HTTP- / TCP- / DB-Prüfungen bei Bedarf aus.

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Postgres / Redis / usw. prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Bereitgestellter Infrastrukturbestand, Container-Steuerung und hostverwalteter Ingress.

| Methode | Wirkung |
| ------ | ------ |
| `getState()` | Vollständiger Infrastrukturzustand (Container, Env, Netzwerke) |
| `listContainers()` | Alle verwalteten Container |
| `getConnectionInfo({service})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Dienst |
| `getContainerLogs({container, tail?})` | Die letzten Logs eines Containers abrufen |
| `startContainer({container, expectedContainerId?})` | Einen verwalteten Container starten (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Einen verwalteten Container stoppen (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Einen verwalteten Container entfernen (`ManagedContainerTarget`) |
| `reviewStack` | Eine bestehende Stack-Infrastruktur zur Beibehaltung prüfen, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Logs oder Zugangsdaten zu lesen |
| `selectGatewayModule` | Das geprüfte Lua-Modul auf einem beibehaltenen Gateway während des Empfänger-Stopps verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Eigentümerschaft konfigurieren oder konfigurierten/beobachteten Zustand lesen |
| `checkHostIngress` / `validateHostIngress` | Die vorgeschlagene Änderung prüfen und Veröffentlichungseingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Den Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Einen Eigentümer wiederherstellen oder eine Übernahme anhand der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Eine unterbrochene Ingress-Veröffentlichung wiederherstellen |
| `observeStorage` / `storageActivity` | Lokale Speichermargen, Mount-Limits und aktive/pausierte Storage-Batch-Reservierungen lesen (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Begrenzte Controller-Storage-Batch-Tickets inspizieren, reservieren, einreichen und abrechnen (`CONTROL_PLANE_ROLES`); unterstützt `observedSettlement: true` auf `StorageBatch`/`StorageReservation` sowie eine erneute Post-Write-Abrechnung über `settleStorage({ ticket, outcome, snapshot? })` |

Viewer können Bestand und Logs lesen. Das Starten, Stoppen und Entfernen von Containern
erfordert einen Operator oder Administrator. Verbindungsdetails, Provisionierung, Host-
Inspektion und Gateway-Auswahl lassen Operatoren, Administratoren und authentifizierte
Maschinen zu. Ingress-Konfiguration, Übernahme-Rollback und Wiederherstellung erfordern `admin`
oder `service_role`. Ein Service-Credential gewährt nur die Methoden, die es zulassen.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes-Integration.

| Methode | Wirkung |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pods auflisten |
| `getPod({name, namespace?})` | Ein Pod |
| `deletePod({name, namespace?})` | Pod löschen |
| `getPodLogs({name, namespace?, tail?})` | Letzte Logs abrufen |
| `listDeployments({namespace?})` | Deployments auflisten |
| `scaleDeployment({name, replicas, namespace?})` | Skalieren |
| `restartDeployment({name, namespace?})` | Rolling Restart |
| `listServices({namespace?})` | Services auflisten |
| `execInPod({pod, command, namespace?})` | Befehl im Pod ausführen |

Wird über `omnitron k8s ...` gesteuert. Jede Methode erfordert `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log-Abfrage + Streaming.

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logs filtern |
| `getLogStats()` | Log-Größe + Rotationsstatistiken pro App |
| `getIngestionStats()` | Aufgenommene / verworfene Gesamtwerte und Puffertiefe |
| `streamLogs({app?, level?, search?, tail?, since?})` | Letzte `tail`-Einträge, älteste zuerst (Standard 100) |
| `readLocalLaunchLogs({app, ...})` | Lokale stdout/stderr-Startdateien lesen (`service_role`) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der
Volltextfilter `search` und nicht `grep` ist und `streamLogs` ein
Poll ist — es gibt eine Seite zurück, die beim aktuellen Zeitpunkt endet, und hält kein
Abonnement offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um eine registrierte Maschine zu prüfen, deren Health-Verlauf zu inspizieren oder ihre Software zu verwalten. Siehe [Linux-Auslieferung und Wiederherstellung](./cluster.md#linux-system-delivery) für die Reihenfolge der Vorgänge.

| Methodenkategorie | Methoden |
| --------------- | ------- |
| Bestand | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Prüfungen | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Verlauf | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Sonstiges | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Remote-Daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh und Telemetrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Historische Reparatur (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle-Operationen | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Übung zur Alert-Zustellung](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Passive Stage-Wiederherstellung | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Systemauslieferung und -aktivierung | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Verwalteter Backend-Rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Enthält die Uptime-Bar-Mechanik, mit der die Webapp
grüne/gelbe/rote Verfügbarkeitsbalken zeichnet.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Ab Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` sowie stabile, vom Aufrufer erzeugte Run-IDs einen gemeinsamen dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Dienstgrenze erneut validiert. Mutationen müssen vor dem Wirksamwerden einen Audit-Intent aufzeichnen.

| Methode | Wirkung |
| ------ | ------ |
| `createPipeline(definition)` | Eine Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen, wobei ID und Run-Verlauf erhalten bleiben |
| `getPipeline({id})` | Eine Pipeline, ihre Revision und die Fähigkeit zur bedingten Aktualisierung lesen |
| `listPipelines()` | Alle registrierten Definitionen auflisten |
| `listWorkspace({project, stack?, limit?})` | Die Definitionen und historischen Run-Zusammenfassungen für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Ziele und Runs die bei der Zulassung aufgezeichneten Ziele. |
| `deletePipeline({id})` | Eine Pipeline löschen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage persistieren, ohne sie auszuführen |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder ihren vorhandenen Beleg wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, wobei abgeschlossene Arbeit erhalten bleibt und unsichere Effekte blockiert werden |
| `reconcileRun({runId})` | Remote-Startbelege ohne Dispatch inspizieren, wobei Zielkonvergenz oder ein unbekanntes Ergebnis beibehalten wird |
| `executePipeline({runId, id, expectedRevision, params?})` | Über denselben Vertrag mit stabiler Run-ID vorbereiten und starten |
| `cancelRun({runId})` | Abbruch anfordern und die eigene Ausführung abwarten |
| `getRunStatus({runId})` | Ein Run mit begrenzter Ausgabe pro Schritt und Diagnoseinformationen |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; schließt Schrittausgabe und Parameter aus |
| `inspectPhysicalRestore({project, stack, ...})` | Eine physische PostgreSQL-Wiederherstellungsübung und ihre aufgezeichneten Nachweise inspizieren |

Siehe [Xec-Automatisierung](./automation.md) für Ausführungsgrenzen, Revisionsprüfung, Abbruch und Fehlerbehebung. Ein Schritt vom Typ `kind: "release"` trägt ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Producer-Artefaktidentität und paketrelativen kompilierten Einstiegspunkt. Der verifizierte residente Eigentümer stellt die ausführbare Datei bereit. `PipelineReleaseExecution`-Datensätze pro Versuch halten beobachtete Installations- und Eigentümernachweise getrennt von der gespeicherten Definition. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agent-Code.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist ausschließlich Administratoren
vorbehalten: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und
persistiert den letzten erfolgreichen Snapshot. Es gibt `refreshed` und
anwendungsbezogene `failures` zurück und behält im Fehlerfall die vorherigen
Metadaten bei. Die Viewer-Operationen `getTopology` und `getTopologyWorkspace`
melden Deklarationsquelle, Erfassungszeitpunkt und Abdeckungswarnungen, ohne
Bootstrap-Code zu importieren. Siehe
[Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite Viewer-Operation. Sie vergleicht aufbewahrte Archiv-Hashes und Byte-Anzahlen mit dem Release-Katalog, meldet geänderte installierte Einstiegspunkte und Framework-Build-Metadaten und erstellt niemals Start-Quittungen (Launch Receipts). Ihr Node-Gegenstück, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, akzeptiert kanonische Owner-Inventarschlüssel und lässt sowohl menschliche Leser als auch authentifizierte Cluster-Dienstidentitäten zu. Beide sind schreibgeschützt, begrenzt und nicht Teil des Status-Pollings. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine Viewer-Operation. Sie liefert mit
Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und explizit
nicht verifizierte Abdeckung zurück, ohne Ressourcen bereitzustellen oder
Anwendungs-Bootstraps zu importieren. Importierte Konfigurationsnamen werden auf
denselben Runtime-Bereich aufgelöst wie beim Start; der Bericht behält die
öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine
laufende Inspektion. Siehe [Bereitschaft vor dem Start](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Konto-Operationen, Infrastruktur-Eigentümerschaft und Lifecycle-Quittungen pro Node bereit.

| Methodenkategorie | Methoden |
| --------------- | ------- |
| Projekte | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Projekt-Apps und Topologie | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Ziel-Workspace | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Stack-Inventar | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Lifecycle | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Infrastruktur-Eigentümerschaft | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Host-Konfiguration | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Stack-Konten | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Empfänger-Stopp und -Wiederaufnahme | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Empfänger-Routing und -Übergabe | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Platzierung | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release-Vorbereitung | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` und `migrateRelease` (nur für Administratoren) prüfen und führen vorbereitete lokale Release-Migrationen gegen beibehaltene PostgreSQL-Bindings mit programmbezogenen Ledgern aus (abgelehnt von `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (nur für Administratoren) bindet einmalig verwendbare Controller-Versuchszähler für eine fortsetzbare Release-Verteilung, und `checkRelease`/`deployReviewedRelease` akzeptieren `applicationChange` (`{ add }` oder `{ returnOf }`) unter `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
ist nur für Administratoren verfügbar. Ohne `review` erstellt es eine Vorschau
für einen lokalen Working-Tree-Gateway-Reload für eine einzelne `lua/*.lua`-Änderung
zwischen zwei verschiedenen 40-stelligen Git-Commits gegen den eingehängten
Checkout und den beibehaltenen Container (`operation: 'reload'` oder `'adopt'`).
Die Übergabe von `retainedStop` (der kleingeschriebenen v4-UUID des aktuell
abgeschlossenen `--keep-infrastructure`-Stopps auf einem deaktivierten lokalen
Stack) prüft ein kaltes Checkout-Gateway, ohne Anwendungen zu starten
(`savedStart: null`, `launch: 'separate-review-required'`). Die Übergabe des
zurückgegebenen 64-stelligen SHA-256-`review`-Digests wendet genau diesen
Übergang an und protokolliert im Audit `project.infrastructure.reload-gateway`
(einschließlich `retainedStop`, sofern vorhanden), ohne lokale Pfade, Dateiinhalte
oder Worker-Beobachtungen aufzuzeichnen.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide nur für
Administratoren) koordinieren eine geprüfte Wiederherstellung nach einem
abgelehnten direkten Gateway-Upload. `reviewGatewayPreparation` verifiziert beide
installierten Anwendungsbäume, den direkten Selektor, die ausliefernde
Generation (Serving Generation) sowie den Ablehnungsnachweis unter einem
Host-Lease und gibt `{ gatewayReview }` zurück. Die Übergabe von `gatewayReview`
an `retryPublishedApplications` führt einen einzelnen rein statischen
Wiederholungsversuch durch, ohne Anwendungen neu zu installieren, den Selektor
zu ändern oder das Gateway neu zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort, während
Projektname, Registrierungsverlauf, Einstellungen aktivierter Stacks und
Workspace-Namespace erhalten bleiben. Der Basisname des Verzeichnisses stellt
keine Umbenennungsanforderung dar. Stoppen Sie laufende oder startende Stacks,
bevor Sie ein Projekt in ein anderes Release-Verzeichnis verschieben. Die
Konfiguration wird beim nächsten Start vom neuen Pfad neu geladen. Ein abgelehnter
Pfad lässt die Registrierung unverändert. Verwenden Sie für Updates ein
unveränderliches Release-Verzeichnis; ein veränderlicher `current`-Symlink kann
andernfalls dazu führen, dass Prozessdefinitionen und installierte Paketidentitäten
nicht übereinstimmen.

Rollen: Alle Lesezugriffe (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern
`viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`; Projekt-CRUD
(`addProject`, `updateProject`, `removeProject`) und Stack-CRUD
(`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) setzen ebenfalls `admin` voraus. Sie persistieren
die Ziel-Intention, keine ausführbare Deployment-Konfiguration. Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und
`stopStack({ project, stack, review?, keepInfrastructure? })` teilen denselben
strikten booleschen Modus. Wird der Parameter weggelassen oder auf `false` gesetzt,
werden die Container des Stacks nach dem Stoppen der Anwendungen entfernt; `true`
behält sie sowie deren Eigentümerschaft bei. Strings, Zahlen und `null` sind
ungültig. Der Modus ist Bestandteil des Review-Digests, des Node-Plans und der
signierten Cluster-Genehmigung; ein Wechsel macht die Prüfung ungültig. Eine
bestätigte Beibehaltungsquittung erfasst `keepInfrastructure: true`,
`keptContainers` und eine leere Liste `removedContainers`. Das öffentliche Feld
`stopOperation.keepInfrastructure` überträgt den gewählten Modus über Seiten- und
Backend-Neuladevorgänge hinweg. Die Beibehaltung bewahrt die Release-Auswahl,
deaktiviert jedoch wie ein vollständiger Stopp den automatischen Anwendungsstart.
Sie fügt weder einen rein administrativen Ausführungspfad hinzu, noch gewährt sie
einem Viewer Schreibberechtigungen.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Verschlüsseltes Secret-CRUD.

| Methode | Wirkung |
| ------ | ------ |
| `get({key})` | Entschlüsseln und ein Secret lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte ausgeblendet) |
| `generate({key, bytes?, encoding?})` | Ein zufälliges Secret generieren und speichern, ohne dessen Klartext zurückzugeben |
| `copy({from, to})` | Ein Secret zwischen Vault-Schlüsseln kopieren, ohne dessen Klartext offenzulegen |

Immer durch die Rolle `admin` geschützt.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisation (Service-to-Service, verwendet im
Cluster-Modus).

| Methode | Wirkung |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Sync-Daten abrufen |
| `issueAlertDrill()` | Einen markierten Testvorfall auf dem Worker für den authentifizierten Controller in die Warteschlange stellen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket lesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Sync-Status |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; Admin- oder Service-Identität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen Payload-gebundene Datenbankbeweise abgleichen (nur Service-Identität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` kann einen geleerten Batch bestätigen oder historische Nachweise abschließen. Administratoren inspizieren und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Inspektion ist die Standardeinstellung. Übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Lese-Rollen der Console sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktionsreplikation nutzt die authentifizierte Mesh-Verbindung des Masters, um
`drainBuffer`-Batches von jedem Slave abzurufen. Der Master übernimmt einen Batch, bevor
er `ackDrained` aufruft; ausstehende Einträge bleiben für Wiederholungsversuche verfügbar,
bis sie bestätigt werden. Abgelehnte Einträge bleiben ausstehend. Dauerhaft verworfene
Einträge werden als Fehler protokolliert und explizit bestätigt.

Untersuchen Sie bei der Diagnose der Replikation ausstehende Einträge, die letzte
Bestätigung, die Erreichbarkeit des Nodes sowie die Mesh-Logs. Ein nicht verfügbarer
Messwert bedeutet einen unbekannten Zustand, keinen leeren Rückstau.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Wirkung |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | Host-CPU, Arbeitsspeicher, Mounts, externe Schnittstellen, Container und laufender Daemon. Ein frischer Lesevorgang wartet auf eine gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist; übergeben Sie `{ fresh: true, section: 'disks' }` für einen leichtgewichtigen `DiskSnapshot`. |

Die Webapp verwendet dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Methode | Rolle | Wirkung |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Relay-Statistiken für autorisierte Leser und Maschinen-Peers auf dem Master |
| `previewReset({ scope })` | `admin` | Vorschau auf die betroffenen Tabellengrößen (`TelemetryResetPreview`) und Ausstellung einer einmalig verwendbaren Prüf-UUID mit 2 Minuten Gültigkeit |
| `resetHistory({ scope, review })` | `admin` | Gebundene Prüfung verifizieren, die ausgewählte(n) Tabelle(n) leeren (`TRUNCATE`) und den `telemetry.reset`-Audit-Beleg in einer Transaktion festschreiben (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Nach einer verloren gegangenen Bestätigungsantwort das festgeschriebene `TelemetryResetResult` (oder `null`) nachschlagen |

Worker verwenden das authentifizierte `OmnitronSync`-Protokoll für die Log- und
Metrik-Replikation; ein Controller bestätigt festgeschriebene Daten (siehe
[Replikationsnachweise](./cluster.md)).

Die Zurücksetzungsoperationen erfordern einen PostgreSQL-Controller mit aktiviertem
Audit-Speicher (Worker/Slaves und reine SQLite-Daemons lehnen sie ab). Jede Prüfung
ist an die `userId`, `sessionId`, den `scope` (`'metrics' | 'logs' | 'both'`) sowie
die Datenbank-/Tabellenidentität (`oid` und `pg_relation_filenode`) des Aufrufers
gebunden, läuft nach 120 Sekunden ab und wird verbraucht, bevor die
Datenbankausführung beginnt.

Gemeinsame DTOs und Runtime-Type-Guards werden aus
`@omnitron-dev/omnitron/dto/services` exportiert: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` und `isTelemetryResetResult`.
Siehe [`omnitron telemetry reset`](./cli.md#telemetry-reset) und
[Telemetrie-Verlauf zurücksetzen](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und eigenständige Daemons melden ihre Teilnahme. Ein registrierter Controller meldet zusätzlich seine PostgreSQL-Lease.

| Methode | Wirkung |
| --- | --- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Lease-Aktualität, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokal herabstufen und die Epoche dieses Controllers freigeben |
| `isLeader()` | Ob dieser Node eine bestätigte, aktuelle Lease hält |

Alle Lesezugriffe erfordern viewer/operator/admin oder eine
Control-Plane-Dienstidentität. Ein Step-down erfordert einen Administrator. Die
früheren anonymen Vote- und Heartbeat-Methoden wurden entfernt. Eine Lease-Beobachtung
ist kein Fence für Remote-Effekte; siehe [Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Verteilte Trace-Erfassung und -Abfrage.

| Methode | Wirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einzelnen Span übermitteln |
| `ingestBatch({spans})` | Mehrere Spans übermitteln |
| `getTrace({traceId})` | Einen Trace abrufen |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeitraum filtern |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Zusammenfassung der Auth-Rollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigung |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Nur-Lese-Inspektion |
| `operator`  | `operator`, `admin`                | Lifecycle und Skalierung |
| `admin`     | nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Herunterfahren, Secrets, Rollenänderungen |
| anonym      | jeder mit Socket-Zugriff           | `ping` sowie öffentliche Anmelde-/Session-Endpunkte |

Methoden desselben Services können unterschiedliche Rollen erfordern:
- `OmnitronAuth.signIn` ist anonym;
  `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten
  Aufrufer (`@Public({ auth: true })`) und arbeitet auf der eigenen Identität
  des Aufrufers — nicht auf Admins beschränkt.
- `OmnitronProject.listProjects` erfordert viewer;
  `OmnitronProject.startStack` erfordert operator; `OmnitronProject.deleteStack`
  erfordert admin.

## Einen Service aus Ihrem Code heraus abfragen {#querying-a-service-from-your-code}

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

Derselbe Code funktioniert auch gegen einen Remote-Daemon, indem Sie die URL
austauschen (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exportiert
zudem gemeinsame Control-Plane-Hilfsfunktionen, darunter `isLostRpcAcknowledgement`
(zur Unterscheidung zwischen mehrdeutigem Transportverlust und bestätigter
RPC-Ablehnung), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`,
`readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`,
`isProjectStarterNeeds` und `projectStarterOptions`.

### Request-Only-Bootstrap-Deklarationen — `defineRequestOnly` {#define-request-only}

Wenn ein versiegeltes Bootstrap-Artefakt Requests auf einem verschobenen
Port-Offset annehmen muss, während Hintergrundaufgaben mit Seiteneffekten bis
zur expliziten Verifizierung zurückgestellt werden, exportieren Sie dessen
Definition mit `defineRequestOnly(input, spec)` aus `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Es filtert reine Hintergrundmodule
ohne Listener-Ports oder exponierte Topologie heraus, wendet `spec.portOffset`
an und versiegelt Lifecycle-Hooks, sodass Metadaten-Leser und gewöhnliche
Prozess-Eigentümer zurückgestellte Worker nicht versehentlich starten können.

## Anti-Patterns {#anti-patterns}

- **Aufrufen verändernder Methoden über die öffentliche TCP-Ebene ohne
  RBAC.** Methoden auf Operator-Ebene ändern den Anwendungszustand — exponieren
  Sie diese nur hinter einer ordnungsgemäßen Authentifizierung.
- **Lang laufende Aufrufe über RPC.** Einige Methoden (Deployment,
  Backup-Wiederherstellung) können Minuten dauern — bevorzugen Sie
  Fire-and-Forget-Muster (Lauf starten, Status abfragen) gegenüber einer lange
  gehaltenen RPC-Verbindung.
- **Senden unauthentifizierter Telemetrie an den Daemon.** Verwaltete Worker behalten Replikationseinträge in ihrer Outbox. Überwachen Sie die Zustellung über den registrierten Node und seine Persistenzbelege.
- **Behandlung von `OmnitronSync` als öffentliche API.** Es handelt sich um
  interne Daemon-zu-Daemon-Kommunikation. Die Struktur kann sich zwischen
  Releases ohne Ankündigung ändern.

## Release- und Audit-Services {#release-and-audit-services}

`OmnitronRelease` bietet `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` und
`deployments`. Operatoren können `previewTests` verwenden, um eine Testauswahl auf der
angeforderten Projektrevision zu prüfen, bevor ein Build gestartet wird. `prune` (nur für Admins) akzeptiert einen
optionalen `project`-Scope, schützt aktive Stack-Auswahlen (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker- oder
Consumer-Nachweise) zusammen mit dem Audit-Verlauf, lehnt veraltetes `apply: true` ab und erfordert
vor dem Löschen von Artefakten den von seiner Vorschau zurückgegebenen 64-stelligen Hex-`review`-Digest. Build-Ausführung und Artefaktzustand sind vom Deployment-Verlauf
getrennt. Siehe [Releases und Verifizierung](./releases.md) für den Workflow.

`OmnitronAudit` stellt `available` und `list` bereit, beide auf Administratoren
beschränkt. Prüfen Sie die Verfügbarkeit, bevor Sie ein leeres Ergebnis als Beweis
dafür interpretieren, dass keine Operation stattgefunden hat. Der Audit-Trail
protokolliert, wer Control-Plane-Änderungen angefordert hat und wie deren Ergebnisse ausfielen.

## Console-Administration und SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Siehe [Console-Zugriff](./access.md) für Transaktionen, Audit und Widerruf.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Siehe [SSH-Workspace](./terminal.md) für Eigentümerschaft, Host-Verifizierung und begrenztes binäres I/O. Beide Services sind auf einem Master registriert; es handelt sich nicht um APIs zur Verwaltung von Anwendungsbenutzern.

## Weitere Methoden der Daemon-Services {#additional-daemon-service-methods}

| Service | Öffentliche Methoden |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Datei-Workspace-Services {#file-workspace-services}

| Datei | Service-ID | Methoden | Rollenbeschränkung |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | Authentifizierte Mesh-Service-Identität |

`OmnitronFiles` ist die ausschließlich auf dem Master verfügbare Administrator-API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf revalidiert die menschliche Autorität; Mutationen und Inhaltslesevorgänge erfordern eine Audit-Absicht.

`OmnitronFileNode.invoke` läuft auf jedem Node und akzeptiert das typisierte v1-Dateiprotokoll nur für authentifizierte Control-Plane-Service-Peers. Es implementiert OS-Zugriff, privates Staging und dauerhafte Schreibbelege. Es ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe [Datei-Workspace](./files.md).


Die Empfängeroperationen zum Stoppen, Fortsetzen, Routing und Handoff in `OmnitronProject` akzeptieren ausschließlich authentifizierte Maschinen-Credentials.
`stopStack` und `resumeInstalledStack` koordinieren diese im Auftrag eines Operators.
Nodes prüfen Eigentümerschaft und Zulassung, bevor sie einen Effekt anwenden. Ihre
dauerhaften Belege stehen dem Controller nach einer Transportunterbrechung zur Verfügung.

`OmnitronProject` koordiniert außerdem geprüfte additive PostgreSQL-Migrationen
über sechs Methoden (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) und delegiert dabei
Writer-Fencing und dauerhafte Ergebnispersistenz an den unabhängigen lokalen
Unix-Socket-Service `OmnitronPreservedDataOwner` des Empfängers (`serveMigrationDataOwner`
aus `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` stellt zusätzlich
`markNotificationsRead` (und `inboxFor` auf `notifications`) neben
`OmnitronAlerts.markNotificationsRead` bereit, um private Posteingangs-Lesebestätigungen
über Netron (`daemon.inbox_changed`) zu synchronisieren. Container-Mutationen auf
`OmnitronInfra` akzeptieren `ManagedContainerTarget` (`expectedContainerId`), sodass eine
veraltete Aktion nicht auf einen neu erstellten Container einwirken kann. Siehe
[Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der `OmnitronDaemon`-Service + Auth-Modell
- [Architektur](./architecture.md) — wo diese Services laufen
- [CLI](./cli.md) — die meisten Befehle entsprechen direkt einer Methode hier
- [Console](./console.md) — die Web-App nutzt dieselben Services
