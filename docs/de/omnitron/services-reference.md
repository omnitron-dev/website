---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Service-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service — Namen, Methoden, Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# Service-Referenz {#services-reference}

Unten finden Sie die Service-ID und die Anzahl der öffentlichen Methoden für den [indexierten Quellcode](../reference/api-index.mdx). Rollen, Transportbeschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um eine Flow-Übertragung zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite erneut vom Stammverzeichnis des Website-Repositorys aus und ersetzen Sie dabei den Beispielpfad
durch Ihren separat bezogenen Omni-Quellcode-Checkout:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Die Prüfung liest jede Service-Klasse und ihre eigenen `@Public`-Methoden aus dem Daemon sowie dem importierten Titan-Health-Service aus und vergleicht sie anschließend mit der Tabelle. Siehe die
[Anleitung zum Quellcode-Checkout](../community/contributing.md#work-on-the-documentation).

## Schnellübersicht {#quick-index}

| Datei | Service-ID (Netron) | Methoden | Rollenfreigabe (typisch) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | Control-Plane-Lesezugriff (Status); lokaler Unix-Admin (Steuerungsadresse und Console-Veröffentlichung) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | Viewer (effektive Berechtigungen) + Admin (Konten) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | Viewer (Lesen + eigene Lesebestätigungen) + Operator (Änderungen) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | Admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | gemischt (5 allowAnonymous; 2 authentifiziert) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | Viewer (Lesen) + Admin (Änderungen) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | Viewer (Verlauf) + Operator (Deploy/Rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | Viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | Viewer (Abonnieren, Abbestellen, Statistiken) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lesezugriffe für Viewer, Inventar- und Platzierungssperren für Operator (`drainNode`/`resumeNode`), Offline-Freigabe für Admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatoren zeigen Graphen in der Vorschau an und reichen Raumvorschläge ein. Administratoren verwalten Aktivierungen, Auslieferungen und Lesebestätigungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Der Administrator bereitet vor, lädt ein, widerruft, liefert aus und prüft die Empfangsbestätigung des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Übertragungszulassung für Peer-Probe und Empfangsbestätigung. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | Viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventar- & Storage-Beobachtungen für Viewer, Container-Steuerung für Operator, Control-Plane-Storage-Zulassung, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | Admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | Viewer für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Viewer-Inventar, Bundle-Operationen für Operator, Admin-Reparatur, Drills, Systemübergänge und Aktualisierungen von Linux-User-Manager-Paaren |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft ihre registrierte Identität, Signatur oder zeremoniespezifischen Nachweis. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lesezugriffe und Stopp-Prüfungen für Viewer; Lifecycle, Start-Prüfungen und Release-Prüfungen für Operator; der Administrator verwaltet Registrierungen, Host-/Migrations-/Platzierungsprüfungen, lokale Gateway-Reloads, vorbereitete Release-Migrationen, geprüfte additive PostgreSQL-Migrationen und das Empfängerprotokoll für Maschinen-Zugangsdaten |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer-Inventar, Testvorschau, Logs, Build und Attestierung für Operator, Bereinigung und Überschreibungen für Admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanz-Administrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Raumaktionen für Operator, Turn-gebundene Tools und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | Admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Control-Plane-Lesezugriffe, eingeschränkte Reparatur- und rein maschinelle Drill-Operationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | Viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | Viewer (Lesen); Operator/Admin (Erfassung) |

Die Cluster-Teilnahme wird auf Controllern, Workern und eigenständigen Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollenfreigabe |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authentifizierte Lesezugriffe und Administrator-Step-down |

Sowie der Kern-Supervisor:

| Datei | Service-ID | Methoden | Rollenfreigabe |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt — siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metrik-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollenfreigabe |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lesezugriffe für Viewer/Control-Plane (einschließlich `getStorageStatus`); `flush` für Operator/Control-Plane; `cleanup` und `evictApp` für Admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentliches `live` und `ready`, 5 detaillierte Methoden erfordern Control-Plane-Lesezugriff |

`OmnitronMetrics` erfordert für jede Methode eine Autorisierung. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon für eine nicht authentifizierte Verbindung freigibt. Eine festgestellte Freigabe wird als `auth.anonymous-surface` gemeldet.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden die PascalCase-Form `Omnitron<Subsystem>` ohne
Versionssuffix. `Health@1.0.0` bildet die Ausnahme und wird nicht
umbenannt: Die ID ist Netrons eigene versionierte Form, die von
`@omnitron-dev/titan-health` für jede Anwendung deklariert wird, die das
Modul importiert, sodass Omnitron sie nicht ändern kann. Fragen Sie sie mit dem
enthaltenen Suffix ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn ein `query_interface`-Aufruf fehlschlägt, protokolliert der Daemon die vorhandenen IDs.
Diese Liste ist eine **Obermenge** dieser Seite: Verwaltete Anwendungen registrieren
ihre eigenen Services in derselben Netron-Registry. Eine Anwendung kann
`TransformWorker` neben den eigenen Services des Daemons registrieren.
Ein Name in dieser Liste ist kein Beleg für einen Daemon-Service, und sein Fehlen
auf dieser Seite ist kein Beleg für eine Lücke.

Fragen Sie Services über den Standard-Schnittstellenmechanismus von Netron ab:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Die CLI und die Webanwendung tun unter der Haube genau dies. Typisierte Client-
Schnittstellen für die Daemon-Services werden über
`@omnitron-dev/omnitron/dto/services` veröffentlicht (darunter `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
und weitere); private interne Daemon-/Guardian-IPC-Services auf dedizierten lokalen
Unix-Sockets (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) werden nicht auf dem öffentlichen Daemon-Bus bereitgestellt.

## Übersicht nach Dienst {#per-service-summary}

Jeder Unterabschnitt führt die Methoden auf, die Sie direkt aufrufen können. Vollständige Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts` sowie in den dort importierten `src/shared/dto/`-Typen.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alarmregeln und Zustellung für betreiberdefinierte Schwellenwerte (Metrik überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Wirkung |
| ------ | ------ |
| `getRules()` | Alle Alarmregeln |
| `createRule(...)` | Neue Regel definieren |
| `updateRule({id, expectedRevision?, ...})` | Regel aktualisieren (optionales `expectedRevision` schützt vor gleichzeitigen Änderungen) |
| `deleteRule({id, expectedRevision?})` | Regel entfernen (`AlertRuleTarget` mit optionalem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alarmereignisse |
| `acknowledgeAlert({alertId})` | Als bestätigt markieren (die bestätigende Person wird aus der authentifizierten Sitzung abgeleitet) |
| `getActiveAlerts({limit?, inboxFor?})` | Aktuell aktive, ungelöste Alarme (`inboxFor` übergeben, um den benutzerspezifischen Lesestatus zu projizieren) |
| `markNotificationsRead({inboxFor, ids})` | Benutzerspezifische Lesebestätigungen für den Alarmeingang persistieren (`viewer`+) |
| `getSummary()` | Aggregierte Zählwerte (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Sitzungsverwaltung, JWT-Ausstellung.

| Methode | Wirkung |
| ------ | ------ |
| `signIn(credentials)` | Sitzung starten; gibt JWT + Sitzungs-ID zurück |
| `validateToken({token})` | JWT prüfen; gibt Claims zurück |
| `validateSession({sessionId})` | Sitzungs-ID prüfen |
| `refreshSession({sessionId})` | Ablaufzeit der Sitzung verlängern |
| `signOut({sessionId})` | Sitzung beenden |
| `getActiveSessions()` | Eigene aktive Sitzungen des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Self-Service-Passwortänderung |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` sind alle `allowAnonymous` (die Sitzungs-ID bzw. das Token dient als
Anmeldeinformation). `getActiveSessions` und `changePassword` sind
`@Public({ auth: true })` — jeder authentifizierte Aufrufer arbeitet dabei
auf seiner eigenen Identität (keine Admin-Beschränkung).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Datenbank-Backup, Wiederherstellung, Zeitplanung.

| Methode | Wirkung |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Einmaliges Backup einer einzelnen Datenbank |
| `createArtifactBackup({project, stack, kind, bucket?})` | Sichert `storage-objects` (expliziter Bucket) oder `tor-keys` eines Stacks |
| `createAllBackups(...)` | Jede registrierte Datenbank sichern |
| `createFullBackup(...)` | Vollständiges Backup einschließlich Nicht-Datenbank-Zustand |
| `listBackups({database?})` | Verfügbare Backups auflisten |
| `restoreBackup({backupId, operationId?})` | Aus einem Backup wiederherstellen |
| `deleteBackup({backupId})` | Backupdatei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan abrufen |
| `listSchedules()` | Alle konfigurierten Zeitpläne |
| `getBackupStatus()` | Effektives Datenbank-Transferbudget, Zeitplanergebnisse, nächste Läufe und Stack-Abdeckung |
| `removeSchedule({database})` | Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Wiederherstellungsbelege, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Aufbewahrten Vorgangsbeleg lesen oder `null`, falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch der exakt geprüften Vorgangsrevision anfordern |
| `reconcileOperation({id, revision})` | Aufbewahrte Ausführungsnachweise prüfen, nachdem die Backend-Eigentümerschaft verloren gegangen ist; wiederholt die Operation niemals |
| `acknowledgeUnknownBackup({id, revision, reason})` | Entscheidung eines Administrators protokollieren, ein neues Backup zuzulassen, während das unbekannte Ergebnis und die Wiederherstellungseinschränkung erhalten bleiben; verfügbar ab 0.4.13 |

Gesteuert durch `omnitron backup`-Befehle. Lesezugriffe (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern
`viewer`; jede Mutation erfordert `admin`.

Eine Vorgangs-ID identifiziert genau einen Versuch;
ihre Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie vor einem
Abbruch oder einer Bereinigung stets den neuesten Beleg: Eine geänderte Revision wird abgelehnt. Ein Abbruch
kann `cancelling` oder `unknown` zurückgeben, solange der Abschluss nicht bestätigt ist, und macht
bereits durch eine Wiederherstellung angewendete Datenbankschreibvorgänge nicht rückgängig. Die Bereinigung beobachtet die
aufgezeichnete Ausführungsressource; sie kann aus einem fehlenden Prozess keinen Erfolg ableiten und
keine unbestätigte Operation erneut ausführen. Die administrative Prüfung protokolliert den authentifizierten Akteur
und die exakte Revision; sie zertifiziert weder ein Archiv noch stoppt sie einen Executor. Informationen zur
Online-/Offline-Zulassung sowie zur Anforderung an eine kompatible Runtime finden Sie unter
[Prüfung unbekannter Backups](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf veraltete pro-App-Vorgangsdatensätze.

| Methode | Wirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Lehnt ab: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Lehnt vor jeder Mutation ab; wählen Sie das vorherige Release über den Stack-Workflow aus |
| `getHistory({app?, limit?})` | Aufbewahrte veraltete Vorgangsdatensätze; Labels sind kein Artefaktnachweis |
| `listDeployableApps()` | Leere Liste: Es ist kein pro-App-Artefakt-Executor installiert |

Historische Strategie-Labels werden als aufgezeichnete Anforderungen aufbewahrt, nicht als Nachweis eines implementierten Rollouts.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH.

| Methode | Wirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker durchsuchen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH durchsuchen |
| `scanAll()` | Kombinierter Scan |

Verwendet von `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Webapp abonniert hier
Live-UI-Aktualisierungen.

| Methode | Wirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das Abonnement der aufrufenden Verbindung beenden |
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

Knotenübergreifende Fleet-Operationen: Knoten registrieren, entleeren (Drain), Rollen festlegen.

| Methode | Wirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Knoten |
| `getNode({nodeId})` | Einen Knoten inspizieren |
| `getSummary()` | Aggregierter Zustand / Zählwerte |
| `registerNode(registration)` | Knoten zur Fleet hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Knoten hochstufen / herabstufen |
| `drainNode({nodeId})` | Platzierungssperre für Endpunkte setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | Platzierungssperre aufheben, wenn der Knoten einen aktuellen Heartbeat (`<= 30s`) und eine übereinstimmende `drainRevision` aufweist (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Platzierungssperre auf einem Offline-Knoten aufheben und ihn als offline markieren (`admin`) |

Lesezugriffe (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`;
Bestandsaktualisierungen und Platzierungssperren (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
erfordern `operator`; `releaseOfflineNode` erfordert `admin`. Der Scheduler protokolliert die lokale Liveness anhand seiner eigenen Registrierung.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes — führt bei Bedarf HTTP- / TCP- / DB-Prüfungen aus.

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Postgres / Redis / usw. prüfen |
| `checkAll()` | Vollständiger Plattform-Zustandsbericht |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Bereitgestellter Infrastrukturbestand, Container-Steuerung und hosteigener Ingress.

| Methode | Wirkung |
| ------ | ------ |
| `getState()` | Vollständiger Infrastrukturzustand (Container, Env, Netzwerke) |
| `listContainers({owner?}?)` | Alle verwalteten Container (optionaler `owner`-Filter) |
| `getConnectionInfo({service, project?, stack?})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Dienst |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Protokolle eines Containers verfolgen |
| `startContainer({container, expectedContainerId?})` | Verwalteten Container starten (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Verwalteten Container stoppen (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Verwalteten Container entfernen (`ManagedContainerTarget`) |
| `reviewStack` | Bestehende Stack-Infrastruktur zur Aufbewahrung inspizieren, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Protokolle oder Zugangsdaten zu lesen |
| `selectGatewayModule` | Das geprüfte Lua-Modul auf einem beibehaltenen Gateway unter dem Empfänger-Stopp verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Eigentümerschaft konfigurieren oder konfigurierten/beobachteten Zustand auslesen |
| `checkHostIngress` / `validateHostIngress` | Vorgeschlagene Änderung inspizieren und Veröffentlichungseingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Eigentümer wiederherstellen oder eine Übernahme anhand der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Eine unterbrochene Ingress-Veröffentlichung wiederherstellen |
| `observeStorage` / `storageActivity` | Lokale Speichermargen, Mount-Limits (`readyDecline?`) und aktive/pausierte Speicher-Batch-Reservierungen auslesen (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Begrenzte Controller-Speicher-Batch-Tickets inspizieren, reservieren, einreichen und abrechnen (`CONTROL_PLANE_ROLES`); unterstützt `observedSettlement: true`, `jobVersion`- / `withdrawalDigest`-Bindung (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), frisches `settleStorage({ ticket, outcome, snapshot?, recovery? })` nach dem Schreiben sowie nicht beanspruchte Rücknahme über `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Viewer können den Bestand und Protokolle lesen. Das Starten, Stoppen und Entfernen von Containern
erfordert einen Operator oder Administrator. Verbindungsdetails, Bereitstellung, Host-Inspektion
und Gateway-Auswahl lassen Operatoren, Administratoren und authentifizierte Maschinen zu.
Ingress-Konfiguration, Rücknahme einer Übernahme und Wiederherstellung erfordern `admin`
oder `service_role`. Ein Dienst-Credential gewährt nur die Methoden, die es zulassen.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes-Integration.

| Methode | Wirkung |
| ------- | ------- |
| `listPods({namespace?, labelSelector?})` | Pods auflisten |
| `getPod({name, namespace?})` | Einen Pod abrufen |
| `deletePod({name, namespace?})` | Pod löschen |
| `getPodLogs({name, namespace?, tail?})` | Logs am Ende auslesen (Tail) |
| `listDeployments({namespace?})` | Deployments auflisten |
| `scaleDeployment({name, replicas, namespace?})` | Skalieren |
| `restartDeployment({name, namespace?})` | Rolling Restart |
| `listServices({namespace?})` | Services auflisten |
| `execInPod({pod, command, namespace?})` | Befehl im Pod ausführen |

Wird über `omnitron k8s ...` gesteuert. Jede Methode erfordert `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log-Abfrage + Streaming.

| Methode | Wirkung |
| ------- | ------- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logs filtern |
| `getLogStats()` | Loggröße pro App + Rotationsstatistiken |
| `getIngestionStats()` | Aufgenommene / verworfene Gesamtwerte und Puffertiefe |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Letzte `tail`-Einträge, älteste zuerst (Standard: 100) |
| `readLocalLaunchLogs({handles, ...})` | Empfängerlokale `logs`-Datenbankzeilen (`nodeId IS NULL`) für bestätigte Handles und Startfenster seitenweise abrufen (`service_role`) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der
Volltextfilter `search` und nicht `grep` heißt und dass `streamLogs` ein
Polling-Aufruf ist — er gibt eine Seite bis zum aktuellen Zeitpunkt zurück und hält keine
Subscription offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um einen registrierten Rechner zu prüfen, dessen Health-Verlauf einzusehen oder seine Software zu verwalten. Siehe [Linux-Auslieferung und -Wiederherstellung](./cluster.md#linux-system-delivery) für die Reihenfolge der Operationen.

| Methodenkategorie | Methoden |
| ----------------- | -------- |
| Inventar | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Prüfungen | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Verlauf | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Sonstiges | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Entfernter Daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh und Telemetrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Historische Reparatur (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle-Operationen | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Alert-Zustellungsübung](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Passive Stage-Wiederherstellung | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Systemauslieferung und -aktivierung | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| User-Manager-Paar-Updates (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Verwaltetes Backend-Rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (stellt `preflightSelectionRevision` auf `KernelRolloutTarget` bereit) |

Enthält die Uptime-Bar-Mechanik, die die Webapp zum Zeichnen
grüner/gelber/roter Verfügbarkeitsbalken verwendet.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Ab Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` und stabile, vom Aufrufer generierte Run-IDs denselben dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Service-Grenze erneut validiert. Mutationen müssen vor dem Wirksamwerden eine Audit-Absicht erfassen.

| Methode | Wirkung |
| ------- | ------- |
| `createPipeline(definition)` | Eine Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen, wobei ID und Ausführungsverlauf erhalten bleiben |
| `getPipeline({id, workspace?})` | Eine Pipeline, ihre Revision und ihre Fähigkeit zur bedingten Aktualisierung auslesen |
| `listPipelines(query?)` | Registrierte Definitionen auflisten (optionale Paginierungs-/Filterabfrage) |
| `listWorkspace({project, stack?, limit?})` | Die Definitionen und historischen Ausführungszusammenfassungen für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Targets und Ausführungen verwenden die bei der Zulassung aufgezeichneten Targets. |
| `deletePipeline({id})` | Eine Pipeline verwerfen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage persistieren, ohne sie auszuführen |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder ihren vorhandenen Beleg wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, dabei abgeschlossene Arbeit bewahren und unsichere Effekte blockieren |
| `reconcileRun({runId})` | Entfernte Startbelege ohne Dispatch prüfen und dabei die Zielkonvergenz oder ein unbekanntes Ergebnis beibehalten |
| `executePipeline({runId, id, expectedRevision, params?})` | Über denselben Vertrag mit stabiler Run-ID vorbereiten und starten |
| `cancelRun({runId})` | Abbruch anfordern und auf die zugehörige Ausführung warten |
| `getRunStatus({runId})` | Eine Ausführung mit begrenzter Ausgabe pro Schritt und Diagnosedaten |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; schließt Schrittausgabe und Parameter aus |
| `inspectPhysicalRestore({project, stack, ...})` | Eine physische PostgreSQL-Restore-Übung und die aufgezeichneten Nachweise prüfen |

Siehe [Xec-Automatisierung](./automation.md) zu Ausführungsgrenzen, Revisionsprüfung, Abbruch und Fehlerwiederherstellung. Ein Schritt vom Typ `kind: "release"` trägt ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Identität des Producer-Artifacts und paketrelativer kompilierter Einstiegspunkt. Der verifizierte residente Owner stellt die ausführbare Datei bereit. Pro Versuch erfasste `PipelineReleaseExecution`-Einträge halten beobachtete Installations- und Owner-Nachweise von der gespeicherten Definition getrennt. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agent-Code.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist ausschließlich für Administratoren vorgesehen: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und persistiert den letzten erfolgreichen Snapshot. Es gibt `refreshed` und anwendungsspezifische `failures` zurück und behält bei einem Fehlschlag die vorherigen Metadaten bei. Die Viewer-Methoden `getTopology` und `getTopologyWorkspace` melden Deklarationsquelle, Erfassungszeitpunkt und Abdeckungswarnungen, ohne Bootstrap-Code zu importieren. Siehe [Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite Viewer-Operation. Sie vergleicht aufbewahrte Archiv-Hashes und Byte-Zahlen mit dem Release-Katalog, meldet geänderte installierte Einstiegspunkte sowie Framework-Build-Metadaten und erstellt niemals Start-Belege. Ihr Node-Gegenstück `OmnitronDaemon.inspectInstalledArtifacts({ names })` akzeptiert kanonische Owner-Inventarschlüssel und lässt menschliche Leser sowie authentifizierte Cluster-Service-Identitäten zu. Beide sind schreibgeschützt, begrenzt und werden beim Status-Polling nicht ausgeführt. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine Viewer-Operation. Sie liefert mit Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und explizit nicht verifizierte Abdeckung, ohne Anwendungs-Bootstraps bereitzustellen oder zu importieren. Importierte Konfigurationsnamen werden auf denselben Runtime-Scope wie Start aufgelöst; der Bericht behält die öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine laufende Inspektion. Siehe [Bereitschaft vor dem Start](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Account-Operationen, Infrastruktur-Ownership und Lebenszyklus-Belege pro Node bereit.

| Methodenkategorie | Methoden |
| ----------------- | -------- |
| Projekte | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Projekt-Apps und Topologie | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Ziel-Workspace | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Stack-Inventar | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Lebenszyklus | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Infrastruktur-Ownership | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Host-Konfiguration | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Stack-Accounts | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Empfänger-Stopp und -Wiederaufnahme | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Empfänger-Routing und -Übergabe | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Platzierung | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release-Vorbereitung | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` und `migrateRelease` (nur für Administratoren) prüfen und führen vorbereitete lokale Release-Migrationen gegen beibehaltene PostgreSQL-Bindings mit programmspezifischen Ledgern aus (von `reviewStackMigrations`/`migrateStack`/`getStackMigration` abgelehnt). `dispatchReviewedRelease` (nur für Administratoren) bindet einmalig verwendbare Controller-Versuchszähler für eine fortsetzbare Release-Auslieferung, `checkRelease`/`deployReviewedRelease` akzeptieren `applicationChange` (`{ add }` oder `{ returnOf }`) unter `infrastructure: 'preserve'`, und `stackMaintenance` unterstützt zusätzlich geprüfte Benutzerpaar-Wartungsaktionen `'review' | 'hold' | 'verify' | 'release'` mit `userHold` (wobei `UserMaintenanceReceipt` und `holdReview` zurückgegeben werden).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` ist nur für Administratoren vorgesehen. Ohne `review` erstellt es eine Vorschau für einen lokalen Working-Tree-Gateway-Reload für eine einzelne `lua/*.lua`-Änderung zwischen zwei verschiedenen 40-stelligen Git-Commits gegen den eingehängten Checkout und den beibehaltenen Container (`operation: 'reload'` oder `'adopt'`). Die Übergabe von `retainedStop` (die kleingeschriebene v4-UUID des aktuell abgeschlossenen `--keep-infrastructure`-Stopps auf einem deaktivierten lokalen Stack) prüft ein kaltes Checkout-Gateway, ohne Anwendungen zu starten (`savedStart: null`, `launch: 'separate-review-required'`). Die Übergabe des zurückgegebenen 64-stelligen SHA-256-`review`-Digests wendet genau diesen Übergang an und auditiert `project.infrastructure.reload-gateway` (einschließlich `retainedStop`, sofern vorhanden), ohne lokale Pfade, Dateiinhalte oder Worker-Beobachtungen aufzuzeichnen.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide nur für Administratoren) koordinieren eine geprüfte Wiederherstellung nach einem abgelehnten direkten Gateway-Upload. `reviewGatewayPreparation` verifiziert beide installierten Anwendungsbäume, den direkten Selektor, die aktuelle Serving-Generation und den Ablehnungsnachweis unter einem Host-Lease und gibt `{ gatewayReview }` zurück. Die Übergabe von `gatewayReview` an `retryPublishedApplications` führt einen einzigen rein statischen Wiederholungsversuch durch, ohne Anwendungen neu zu installieren, den Selektor zu ändern oder das Gateway neu zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort und behält dabei den Projektnamen, den Registrierungsverlauf, die Einstellungen aktivierter Stacks sowie den Workspace-Namespace bei. Der Basisname des Verzeichnisses stellt keine Umbenennungsanfrage dar. Stoppen Sie laufende oder startende Stacks, bevor Sie ein Projekt in ein anderes Release-Verzeichnis verschieben. Die Konfiguration wird beim nächsten Start aus dem neuen Pfad neu geladen. Ein abgelehnter Pfad lässt die Registrierung unverändert. Verwenden Sie für Updates ein unveränderliches Release-Verzeichnis; ein veränderlicher `current`-Symlink kann andernfalls dazu führen, dass Prozessdefinitionen und installierte Paketidentitäten voneinander abweichen.

Rollen: Alle Leseoperationen (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern `viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`; Projekt-CRUD (`addProject`, `updateProject`, `removeProject`) und Stack-CRUD (`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) erfordern ebenfalls `admin`. Sie persistieren die Zielabsicht, keine ausführbare Deployment-Konfiguration. Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und `stopStack({ project, stack, review?, keepInfrastructure? })` teilen denselben strikten booleschen Modus. Wird er weggelassen oder auf `false` gesetzt, werden die Container des Stacks nach dem Stoppen der Anwendungen entfernt; `true` behält sie sowie deren Eigentümerschaft bei. Zeichenketten, Zahlen und `null` sind ungültig. Der Modus ist Bestandteil des Review-Digests, des Node-Plans und der signierten Cluster-Genehmigung; ein Wechsel macht die Prüfung ungültig. Ein bestätigter Aufbewahrungsbeleg verzeichnet `keepInfrastructure: true`, `keptContainers` sowie eine leere Liste `removedContainers`. Das öffentliche Feld `stopOperation.keepInfrastructure` überträgt den gewählten Modus über Seiten- und Backend-Neuladevorgänge hinweg. Die Aufbewahrung erhält die Release-Auswahl, deaktiviert jedoch — genau wie ein vollständiger Stopp — den automatischen Anwendungsstart. Sie fügt keinen ausschließlich Administratoren vorbehaltenen Ausführungspfad hinzu und gewährt einem Viewer keine Berechtigung für Mutationen.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Verschlüsseltes Secret-CRUD.

| Methode | Auswirkung |
| ------- | ---------- |
| `get({key})` | Entschlüsseln und ein einzelnes Secret lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte ausgeblendet) |
| `generate({key, bytes?, encoding?})` | Ein zufälliges Secret generieren und speichern, ohne seinen Klartext zurückzugeben |
| `copy({from, to})` | Ein Secret zwischen Vault-Schlüsseln kopieren, ohne seinen Klartext offenzulegen |

Immer durch die Rolle `admin` geschützt.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisation (Service-zu-Service, im Cluster-Modus verwendet).

| Methode | Auswirkung |
| ------- | ---------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Synchronisationsdaten abrufen |
| `issueAlertDrill()` | Einen markierten Testvorfall auf dem Worker für den authentifizierten Controller in die Warteschlange stellen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket lesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids, receipt?})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Synchronisationszustand |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; Administrator- oder Service-Identität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen Payload-gebundene Datenbank-Beweise abgleichen (nur Service-Identität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` kann einen geleerten Batch bestätigen oder historische Nachweise abschließen. Administratoren prüfen und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Die Inspektion ist der Standard. Übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Console-Leserollen sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktionsreplikation nutzt die authentifizierte Mesh-Verbindung des Masters, um `drainBuffer`-Batches von jedem Slave abzurufen. Der Master verarbeitet einen Batch, bevor er `ackDrained` aufruft; ausstehende Einträge bleiben bis zur Bestätigung für einen erneuten Versuch verfügbar. Abgelehnte Einträge bleiben ausstehend. Dauerhaft verworfene Einträge werden als Fehler protokolliert und explizit bestätigt.

Prüfen Sie bei der Diagnose der Replikation ausstehende Einträge, die letzte Bestätigung, die Erreichbarkeit des Nodes und die Mesh-Protokolle. Ein nicht verfügbarer Messwert ist unbekannt, kein leerer Rückstand.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Auswirkung |
| ------- | ---------- |
| `getSnapshot({ fresh?, section? }?)` | Host-CPU, Arbeitsspeicher, Mounts, externe Schnittstellen, Container und laufender Daemon. Ein frischer Lesevorgang wartet auf eine gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist; übergeben Sie `{ fresh: true, section: 'disks' }` für einen schlanken `DiskSnapshot`. |

Die Webanwendung nutzt dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Methode | Rolle | Wirkung |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Relay-Statistiken für autorisierte Leser und Maschinen-Peers auf dem Master |
| `previewReset({ scope })` | `admin` | Vorschau der betroffenen Tabellengrößen (`TelemetryResetPreview`) und Ausstellung einer einmalig verwendbaren Review-UUID, die 2 Minuten gültig ist |
| `resetHistory({ scope, review })` | `admin` | Überprüfen der gebundenen Review, Leeren (Truncate) der ausgewählten Tabelle(n) und Festschreiben des `telemetry.reset`-Audit-Belegs in einer Transaktion (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Nachschlagen des festgeschriebenen `TelemetryResetResult` (oder `null`) nach einer verloren gegangenen Bestätigungsantwort |

Worker verwenden das authentifizierte `OmnitronSync`-Protokoll für die Log- und
Metrik-Replikation; ein Controller bestätigt festgeschriebene Daten (siehe
[Replikationsnachweis](./cluster.md)).

Die Reset-Operationen erfordern einen PostgreSQL-Controller mit aktiviertem
Audit-Speicher (Worker/Slaves und reine SQLite-Daemons lehnen sie ab). Jede Review
ist an die `userId`, `sessionId`, den `scope` (`'metrics' | 'logs' | 'both'`) sowie die
Datenbank-/Tabellenidentität (`oid` und `pg_relation_filenode`) des Aufrufers gebunden,
läuft nach 120 Sekunden ab und wird verbraucht, bevor die Datenbankausführung beginnt.

Gemeinsame DTOs und Runtime-Type-Guards werden aus
`@omnitron-dev/omnitron/dto/services` exportiert: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` und `isTelemetryResetResult`.
Siehe [`omnitron telemetry reset`](./cli.md#telemetry-reset) und
[Telemetrie-Verlauf zurücksetzen](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und eigenständige Daemons melden ihre Teilnahme. Ein registrierter Controller meldet zusätzlich seinen PostgreSQL-Lease.

| Methode | Wirkung |
| --- | --- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Lease-Aktualität, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokal herabstufen und die Epoche dieses Controllers freigeben |
| `isLeader()` | Ob dieser Knoten einen bestätigten aktuellen Lease hält |

Alle Lesezugriffe erfordern Viewer/Operator/Admin oder eine Control-Plane-Dienstidentität.
Ein Step-down erfordert einen Administrator. Die früheren
anonymen Vote- und Heartbeat-Methoden wurden entfernt. Eine Lease-Beobachtung stellt
kein Fencing für Remote-Effekte dar; siehe [Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Erfassung und Abfrage verteilter Traces.

| Methode | Wirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einen einzelnen Span senden |
| `ingestBatch({spans})` | Mehrere Spans senden |
| `getTrace({traceId})` | Einen Trace abrufen |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeitraum filtern |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Zusammenfassung der Auth-Rollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigung |
| ----------- | ---------------------------------- | --------------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Nur-Lese-Inspektion |
| `operator`  | `operator`, `admin`                | Lebenszyklus + Skalierung |
| `admin`     | nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Shutdown, Secrets, Rollenänderungen |
| anonym      | jeder mit Socket-Zugriff           | `ping` und öffentliche Sign-in-/Session-Endpunkte |

Methoden desselben Dienstes können unterschiedliche Rollen erfordern:
- `OmnitronAuth.signIn` ist anonym;
  `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten Aufrufer
  (`@Public({ auth: true })`) und arbeitet mit der eigenen Identität des Aufrufers
  — ohne Admin-Beschränkung.
- `OmnitronProject.listProjects` erfordert Viewer;
  `OmnitronProject.startStack` erfordert Operator; `OmnitronProject.deleteStack`
  erfordert Admin.

## Einen Dienst aus Ihrem Code abfragen {#querying-a-service-from-your-code}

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

Derselbe Code funktioniert auch gegen einen Remote-Daemon, indem Sie die URL austauschen
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exportiert zudem gemeinsame
Control-Plane-Hilfsfunktionen, darunter `isLostRpcAcknowledgement` (zur Unterscheidung
eines mehrdeutigen Transportverlusts von einer bestätigten RPC-Ablehnung), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` und
`projectStarterOptions`.

### Request-only-Bootstrap-Deklarationen — `defineRequestOnly` {#define-request-only}

Wenn ein versiegeltes Bootstrap-Artefakt Anfragen auf einem verschobenen Port-Offset
entgegennehmen muss, während Hintergrundaufgaben mit Nebeneffekten bis zur expliziten
Verifizierung zurückgestellt werden, exportieren Sie dessen Definition mit
`defineRequestOnly(input, spec)` aus `@omnitron-dev/omnitron` (`RequestOnlyDefinition`,
`RequestOnlySpec`). Es filtert reine Hintergrundmodule ohne Listener-Ports oder exponierte
Topologie heraus, wendet `spec.portOffset` an und versiegelt Lifecycle-Hooks, sodass
Metadaten-Reader und gewöhnliche Prozessbesitzer zurückgestellte Worker nicht versehentlich
starten können.

## Anti-Patterns {#anti-patterns}

- **Aufrufen mutierender Methoden über die öffentliche TCP-Ebene ohne
  RBAC.** Methoden auf Operator-Ebene ändern den App-Zustand — stellen Sie diese nur
  hinter einer ordnungsgemäßen Authentifizierung bereit.
- **Langlaufende Aufrufe über RPC.** Einige Methoden (Deployment,
  Backup-Wiederherstellung) können Minuten dauern — bevorzugen Sie Fire-and-Forget-Muster
  (Lauf starten; Status abfragen) gegenüber einem lange gehaltenen RPC.
- **Senden nicht authentifizierter Telemetrie an den Daemon.** Verwaltete Worker behalten Replikationseinträge in ihrer Outbox. Überwachen Sie die Zustellung über den registrierten Knoten und dessen Persistenz-Belege.
- **Behandlung von `OmnitronSync` als öffentliche API.** Es handelt sich um interne
  Daemon-zu-Daemon-Kommunikation. Die Struktur kann sich zwischen Releases ohne
  Vorankündigung ändern.

## Release- und Audit-Dienste {#release-and-audit-services}

`OmnitronRelease` bietet `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` und
`deployments`. Operatoren können `previewTests` verwenden, um eine Testauswahl für die
angeforderte Projektrevision zu prüfen, bevor ein Build gestartet wird. `prune` (nur für Admins)
akzeptiert einen optionalen `project`-Scope, schützt aktive Stack-Auswahlen (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker- oder
Consumer-Nachweise) zusammen mit dem Audit-Verlauf, lehnt veraltetes `apply: true` ab und erfordert
vor dem Löschen von Artefakten den von der Vorschau zurückgegebenen 64-stelligen Hex-`review`-Digest.
Im standardmäßigen privaten Release-Store des Controllers (wenn `OMNITRON_RELEASES_DIR` nicht
gesetzt ist und keine Builds aktiv sind oder in der Warteschlange stehen) ziehen bestätigte
Anwendungs-Deployments außerdem automatisch nicht referenzierte, veraltete Anwendungsarchive ein,
während Rollback-Ziele, `statics/`-Gateway-Pfade, die Manifest-Identität und Vorbereitungslogs
erhalten bleiben (wobei die Audit-Einträge `release.retention.archived` oder
`release.retention.deferred` aufgezeichnet werden). Build-Ausführung und Artefakt-Zustand sind
vom Deployment-Verlauf getrennt. Den Ablauf finden Sie unter [Releases und Verifizierung](./releases.md).

`OmnitronAudit` stellt `available` und `list` bereit, beide auf Administratoren beschränkt.
Prüfen Sie die Verfügbarkeit, bevor Sie ein leeres Ergebnis als Beweis dafür werten, dass keine
Operation stattgefunden hat. Der Audit-Trail protokolliert, wer Control-Plane-Änderungen
angefordert hat, sowie deren Ergebnisse.

## Console-Administration und SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Siehe [Console-Zugriff](./access.md) für Transaktionen, Audit und Widerruf.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Siehe [SSH-Workspace](./terminal.md) für Eigentümerschaft, Host-Verifizierung und begrenzte binäre E/A. Beide Dienste sind auf einem Master registriert; sie sind keine APIs zur Benutzerverwaltung von Anwendungen.

## Weitere Methoden der Daemon-Dienste {#additional-daemon-service-methods}

| Dienst | Öffentliche Methoden |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Datei-Workspace-Dienste {#file-workspace-services}

| Datei | Dienst-ID | Methoden | Rollenbeschränkung |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | Admin + aktive menschliche Session / vertrauenswürdige lokale CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | authentifizierte Mesh-Dienstidentität |

`OmnitronFiles` ist die ausschließlich auf dem Master verfügbare Administrator-API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf validiert die menschliche Autorität erneut; Mutationen und Inhaltslesevorgänge erfordern eine Audit-Absicht.

`OmnitronFileNode.invoke` läuft auf jedem Knoten und akzeptiert das typisierte Datei-Protokoll v1 nur für authentifizierte Control-Plane-Dienst-Peers. Es implementiert den Betriebssystemzugriff, privates Staging und dauerhafte Schreibbelege. Es ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe [Datei-Workspace](./files.md).


Die Stop-, Fortsetzungs-, Routing- und Übergabeoperationen beim Empfänger in `OmnitronProject` akzeptieren nur eine authentifizierte Maschinen-Credential.
`stopStack` und `resumeInstalledStack` koordinieren diese im Namen eines Operators.
Knoten überprüfen Eigentümerschaft und Zulassung, bevor sie eine Änderung anwenden. Ihre dauerhaften
Belege stehen dem Controller nach einer Transportunterbrechung zur Verfügung.

`OmnitronProject` koordiniert außerdem überprüfte additive PostgreSQL-Migrationen
über sechs Methoden (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) und delegiert dabei Writer-Fencing
sowie die dauerhafte Persistierung von Ergebnissen an den unabhängigen lokalen
Unix-Socket-Dienst `OmnitronPreservedDataOwner` des Empfängers (`serveMigrationDataOwner`
aus `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` stellt zusätzlich
`markNotificationsRead` (und `inboxFor` auf `notifications`) neben
`OmnitronAlerts.markNotificationsRead` bereit, um private Posteingangs-Lesebestätigungen
über Netron (`daemon.inbox_changed`) zu synchronisieren. Container-Mutationen auf
`OmnitronInfra` akzeptieren `ManagedContainerTarget` (`expectedContainerId`), sodass eine
veraltete Aktion nicht auf einen neu erstellten Container wirken kann. Siehe
[Überprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der Dienst `OmnitronDaemon` + Auth-Modell
- [Architektur](./architecture.md) — wo diese Dienste laufen
- [CLI](./cli.md) — die meisten Befehle entsprechen direkt einer Methode hier
- [Console](./console.md) — die Web-App verwendet dieselben Dienste
