---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Service-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service – Namen, Methoden, Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# Service-Referenz {#services-reference}

Im Folgenden finden Sie die Service-ID und die Anzahl der öffentlichen Methoden für die [indizierte Quelle](../reference/api-index.mdx). Rollen, Transportbeschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um einen Flow-Transfer zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite erneut vom Stammverzeichnis des Website-Repositorys aus und ersetzen Sie dabei den Beispielpfad
durch Ihren separat bezogenen Omni-Quellcode-Checkout:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Die Prüfung liest jede Service-Klasse und ihre eigenen `@Public`-Methoden aus dem Daemon sowie dem importierten Titan-Health-Service aus und vergleicht sie anschließend mit der Tabelle. Siehe die
[Anleitung zum Auschecken des Quellcodes](../community/contributing.md#work-on-the-documentation).

## Schnellübersicht {#quick-index}

| Datei | Service-ID (Netron) | Methoden | Rollenfreigabe (typisch) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | Control-Plane-Lesezugriff (Status); lokaler Unix-Administrator (Steueradresse und Console-Veröffentlichung) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | `viewer` (effektive Berechtigungen) + `admin` (Konten) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | `admin` + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | `viewer` (Lesen + eigene Lesebestätigungen) + `operator` (Ändern) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | `admin` |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | gemischt (5 `allowAnonymous`; 2 authentifiziert) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | `viewer` (Lesen) + `admin` (Ändern) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | `viewer` (Verlauf) + `operator` (Deployment/Rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | `viewer` |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | `viewer` (`subscribe`, `unsubscribe`, `stats`) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Lesezugriffe für `viewer` und Bestandsänderungen für `operator` |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatoren erstellen Graphen-Vorschauen und reichen Room-Vorschläge ein. Administratoren verwalten Aktivierungen, Zustellungen und Lesebestätigungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator bereitet vor, lädt ein, widerruft, liefert aus und prüft die Empfangsbestätigung des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Transferzulassung für Peer-Probe und Empfangsbestätigung. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | `viewer` |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventar für `viewer`, Container-Steuerung für `operator`, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | `admin` |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | `viewer` für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventar für `viewer`, Bundle-Operationen für `operator`, Reparatur, Übungen und Systemübergänge für `admin` |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft ihre registrierte Identität, Signatur oder zeremoniespezifischen Nachweis. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | `admin` + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Lesezugriffe und Prüfungen für `viewer`, Starten/Stoppen für `operator`, Registrierungen, lokale Gateway-Reloads, geprüfte additive PostgreSQL-Migrationen und Protokoll für Maschinen-Zugangsdaten-Empfänger für `admin` |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventar für `viewer`, Testvorschau, Logs, Build und Attestierung für `operator`, Bereinigung und Überschreibungen für `admin` |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanzadministrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Room-Aktionen für `operator`, Turn-gebundene Tools und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | `admin` |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Control-Plane-Lesezugriffe, eingeschränkte Reparatur- und rein maschinelle Übungsoperationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | `viewer` |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | `viewer` (Lesen); `operator`/`admin` (Ingestion) |

Die Cluster-Teilnahme wird auf Controllern, Workern und Standalone-Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollenfreigabe |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authentifizierte Lesezugriffe und Administrator-Rücktritt |

Sowie der Kern-Supervisor:

| Datei | Service-ID | Methoden | Rollenfreigabe |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt — siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metrik-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollenfreigabe |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lesezugriffe für `viewer`/Control-Plane (einschließlich `getStorageStatus`); `flush` für `operator`/Control-Plane; `cleanup` und `evictApp` für `admin` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentlich `live` und `ready`, 5 detaillierte Methoden erfordern Lesezugriff auf die Control-Plane |

`OmnitronMetrics` erfordert für jede Methode eine Autorisierung. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon einer nicht authentifizierten Verbindung zur Verfügung stellt. Beobachtete Freigaben werden als `auth.anonymous-surface` gemeldet.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden die PascalCase-Form `Omnitron<Subsystem>` ohne
Versionssuffix. `Health@1.0.0` bildet die Ausnahme und wird nicht umbenannt:
Die ID ist Netrons eigene versionierte Form, die von
`@omnitron-dev/titan-health` für jede Anwendung deklariert wird, die das
Modul importiert – sie liegt daher nicht in der Hand von Omnitron. Fragen Sie den Service inklusive
Suffix ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn ein `query_interface`-Aufruf fehlschlägt, protokolliert der Daemon die vorhandenen IDs.
Diese Liste ist eine **Obermenge** dieser Seite: Verwaltete Anwendungen registrieren
ihre eigenen Services in derselben Netron-Registry. Eine Anwendung kann
beispielsweise `TransformWorker` neben den eigenen Services des Daemons registrieren.
Ein Name in dieser Liste ist kein Beleg für einen Daemon-Service, und sein Fehlen
auf dieser Seite ist kein Hinweis auf eine Lücke.

Fragen Sie Services über den Standard-Interface-Mechanismus von Netron ab:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Die CLI und die Webanwendung tun unter der Haube genau dasselbe. Typisierte Client-
Interfaces werden über den Subpath `@omnitron-dev/omnitron/dto/services`
veröffentlicht (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); andere Services können untypisiert
über `queryInterface(serviceId)` abgefragt werden.

## Übersicht nach Service {#per-service-summary}

Jeder Unterabschnitt führt die Methoden auf, die Sie direkt aufrufen können. Die vollständigen
Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts`
sowie in den dort importierten Typen unter `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alert-Regeln und -Zustellung für vom Operator definierte Schwellenwerte (Metrik
überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Wirkung |
| ------ | ------ |
| `getRules()` | Alle Alert-Regeln |
| `createRule(...)` | Eine neue Regel definieren |
| `updateRule({id, expectedRevision?, ...})` | Eine Regel patchen (optionales `expectedRevision` schützt vor gleichzeitigen Änderungen) |
| `deleteRule({id, expectedRevision?})` | Eine Regel entfernen (`AlertRuleTarget` mit optionalem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alert-Ereignisse |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Als bestätigt markieren |
| `getActiveAlerts({limit?, inboxFor?})` | Aktuell ausgelöste, ungelöste Alerts (`inboxFor` übergeben, um benutzerspezifischen Lesestatus zu projizieren) |
| `markNotificationsRead({inboxFor, ids})` | Benutzerspezifische Lesebestätigungen für die Alert-Inbox speichern (`viewer`+) |
| `getSummary()` | Aggregierte Zählwerte (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Sitzungsverwaltung, JWT-Ausstellung.

| Methode | Wirkung |
| ------ | ------ |
| `signIn(credentials)` | Sitzung starten; gibt JWT + Sitzungs-ID zurück |
| `validateToken({token})` | JWT verifizieren; gibt Claims zurück |
| `validateSession({sessionId})` | Sitzungs-ID verifizieren |
| `refreshSession({sessionId})` | Sitzungsablauf verlängern |
| `signOut({sessionId})` | Sitzung beenden |
| `getActiveSessions()` | Eigene aktive Sitzungen des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Passwortänderung im Self-Service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` sind allesamt `allowAnonymous` (die Sitzungs-ID bzw. das Token dient als
Zugangsdatum). `getActiveSessions` und `changePassword` sind
`@Public({ auth: true })` – jeder authentifizierte Aufrufer arbeitet dabei
auf seiner eigenen Identität (keine Admin-Freigabe erforderlich).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Datenbanksicherung, Wiederherstellung, Zeitplanung.

| Methode | Wirkung |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Einmaliges Backup einer Datenbank |
| `createArtifactBackup({project, stack, kind, bucket?})` | `storage-objects` (expliziter Bucket) oder `tor-keys` eines Stacks sichern |
| `createAllBackups(...)` | Jede registrierte Datenbank sichern |
| `createFullBackup(...)` | Vollständiges Backup einschließlich Nicht-Datenbank-Zustand |
| `listBackups({database?})` | Verfügbare Backups auflisten |
| `restoreBackup({backupId, operationId?})` | Aus einem Backup wiederherstellen |
| `deleteBackup({backupId})` | Eine Backup-Datei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan lesen |
| `listSchedules()` | Alle konfigurierten Zeitpläne |
| `getBackupStatus()` | Effektives Datenbank-Transferbudget, Zeitplan-Ergebnisse, nächste Läufe und Stack-Abdeckung |
| `removeSchedule({database})` | Einen Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Restore-Belege, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Einen gespeicherten Operationsbeleg lesen oder `null`, falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch der exakt geprüften Operationsrevision anfordern |
| `reconcileOperation({id, revision})` | Gespeicherte Ausführungsnachweise prüfen, nachdem die Backend-Zuständigkeit verloren ging; führt den Effekt niemals erneut aus |
| `acknowledgeUnknownBackup({id, revision, reason})` | Entscheidung eines Administrators protokollieren, ein neues Backup zuzulassen, während das unbekannte Ergebnis und die Wiederherstellungsbeschränkung erhalten bleiben; verfügbar ab 0.4.13 |

Gesteuert über `omnitron backup`-Befehle. Lesezugriffe (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern
`viewer`; jede Änderungsoperation erfordert `admin`.

Eine Operations-ID identifiziert genau einen Versuch;
eine Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie vor einem Abbruch
oder einem Abgleich (Reconciliation) den neuesten Beleg: Eine geänderte Revision wird abgelehnt. Ein Abbruch
kann `cancelling` oder `unknown` zurückgeben, solange der Abschluss nicht bestätigt ist, und macht
Datenbank-Schreibvorgänge, die durch eine Wiederherstellung bereits angewendet wurden, nicht rückgängig. Der Abgleich betrachtet die
protokollierte Ausführungsressource; er kann aus einem fehlenden Prozess keinen Erfolg ableiten oder
eine unbestätigte Operation erneut ausführen. Die administrative Prüfung protokolliert den authentifizierten Akteur
und die exakte Revision; sie zertifiziert kein Archiv und stoppt keinen Executor. Siehe
[Prüfung unbekannter Backups](./cli.md#backup-unknown-review) zur Online-/Offline-Zulassung
und zur Anforderung an eine kompatible Runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf veraltete Vorgangsdatensätze pro App.

| Methode | Wirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Lehnt ab: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Lehnt vor jeder Änderung ab; wählen Sie das vorherige Release über den Stack-Workflow aus |
| `getHistory({app?, limit?})` | Beibehaltene Legacy-Vorgangsdatensätze; Labels sind kein Artefaktnachweis |
| `listDeployableApps()` | Leere Liste: Es ist kein App-bezogener Artefakt-Executor installiert |

Historische Strategie-Labels bleiben als protokollierte Anfragen erhalten, stellen jedoch keinen Nachweis für ein tatsächlich durchgeführtes Rollout dar.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH.

| Methode | Wirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker scannen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH scannen |
| `scanAll()` | Kombinierter Scan |

Wird von `omnitron discover` verwendet.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Webapp abonniert hier
Live-UI-Updates.

| Methode | Wirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Einen Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das Abonnement der aufrufenden Verbindung beenden |
| `getStats()` | Anzahl der Abonnenten |

Alle drei Methoden lassen Viewer zu. Die Veröffentlichung erfolgt intern im Daemon.

Typisierte Channel-Konstanten und Event-Payloads werden aus
`@omnitron-dev/omnitron/dto/events` exportiert (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` – einschließlich `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` – `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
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

Knotenübergreifende Flottenoperationen: Nodes registrieren, entleeren (Drain), Rollen festlegen.

| Methode | Wirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Nodes |
| `getNode({nodeId})` | Einen einzelnen Node inspizieren |
| `getSummary()` | Aggregierter Zustand / Zählwerte |
| `registerNode(registration)` | Einen Node zur Flotte hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Einen Node hochstufen / herabstufen |
| `drainNode({nodeId})` | Workloads von einem Node abziehen |

Lesezugriffe (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`;
Änderungen (`registerNode`, `removeNode`, `setRole`, `drainNode`)
erfordern `operator`. Der Scheduler zeichnet die lokale Liveness anhand seiner eigenen Registrierung auf.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes – führt bei Bedarf HTTP- / TCP- / DB-Prüfungen aus.

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine einzelne App prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Postgres / Redis usw. prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventar der bereitgestellten Infrastruktur, Container-Steuerung und hosteigener Ingress.

| Methode | Wirkung |
| ------ | ------ |
| `getState()` | Vollständiger Infrastrukturzustand (Container, Umgebungsvariablen, Netzwerke) |
| `listContainers()` | Alle verwalteten Container |
| `getConnectionInfo({service})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Dienst |
| `getContainerLogs({container, tail?})` | Logs eines Containers fortlaufend abrufen (Tail) |
| `startContainer({container, expectedContainerId?})` | Einen verwalteten Container starten (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Einen verwalteten Container stoppen (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Einen verwalteten Container entfernen (`ManagedContainerTarget`) |
| `reviewStack` | Eine bestehende Stack-Infrastruktur zur Beibehaltung inspizieren, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Logs oder Zugangsdaten auszulesen |
| `selectGatewayModule` | Das geprüfte Lua-Modul auf einem beibehaltenen Gateway während des Empfängerstopps verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Eigentümerschaft konfigurieren oder konfigurierten/beobachteten Zustand auslesen |
| `checkHostIngress` / `validateHostIngress` | Die vorgeschlagene Änderung inspizieren und Publikationseingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Einen Eigentümer wiederherstellen oder eine Übernahme anhand der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Eine unterbrochene Ingress-Veröffentlichung wiederherstellen |

Viewer können Inventar und Logs lesen. Das Starten, Stoppen und Entfernen von Containern
erfordert die Rolle Operator oder Administrator. Verbindungsdetails, Bereitstellung,
Host-Inspektion und Gateway-Auswahl lassen Operatoren, Administratoren sowie authentifizierte
Maschinen zu. Ingress-Konfiguration, Rollback von Übernahmen und Wiederherstellung erfordern `admin`
oder `service_role`. Ein Service-Credential gewährt nur Zugriff auf die Methoden, die es ausdrücklich zulassen.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes-Integration.

| Methode | Wirkung |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pods auflisten |
| `getPod({name, namespace?})` | Einzelner Pod |
| `deletePod({name, namespace?})` | Pod löschen |
| `getPodLogs({name, namespace?, tail?})` | Logs abrufen (Tail) |
| `listDeployments({namespace?})` | Deployments auflisten |
| `scaleDeployment({name, replicas, namespace?})` | Skalieren |
| `restartDeployment({name, namespace?})` | Rolling Restart |
| `listServices({namespace?})` | Services auflisten |
| `execInPod({pod, command, namespace?})` | Befehl im Pod ausführen |

Wird über `omnitron k8s ...` gesteuert. Jede Methode erfordert `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log-Abfrage und -Streaming.

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logs filtern |
| `getLogStats()` | Log-Größe und Rotationsstatistiken pro App |
| `getIngestionStats()` | Gesamtzahl erfasster / verworfener Einträge und Puffertiefe |
| `streamLogs({app?, level?, search?, tail?, since?})` | Die letzten `tail`-Einträge, älteste zuerst (Standard 100) |
| `readLocalLaunchLogs({app, ...})` | Lokale stdout/stderr-Startdateien lesen (`service_role`) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der
Volltextfilter `search` und nicht `grep` heißt und dass `streamLogs` ein
Polling-Aufruf ist – er gibt eine Seite bis zum aktuellen Zeitpunkt zurück und hält
kein Abonnement offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um eine registrierte Maschine zu prüfen, deren Health-Verlauf einzusehen oder deren Software zu verwalten. Die Reihenfolge der Vorgänge finden Sie unter [Linux-Bereitstellung und -Wiederherstellung](./cluster.md#linux-system-delivery).

| Methodenkategorie | Methoden |
| --------------- | ------- |
| Inventar | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Prüfungen | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Verlauf | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Sonstiges | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Remote-Daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh und Telemetrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Historische Reparatur (Admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle-Operationen | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Übung zur Alarmzustellung](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Wiederherstellung passiver Stages | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Systembereitstellung und -aktivierung | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Verwaltetes Backend-Rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Enthält die Uptime-Bar-Logik, mit der die Webapp
grüne/gelbe/rote Verfügbarkeitsbalken zeichnet.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Ab Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` sowie stabile, vom Aufrufer generierte Run-IDs denselben dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Service-Grenze erneut validiert. Mutationen müssen vor dem Wirksamwerden eine Audit-Absicht protokollieren.

| Methode | Wirkung |
| ------ | ------ |
| `createPipeline(definition)` | Eine Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen und dabei ihre ID sowie den Ausführungsverlauf erhalten |
| `getPipeline({id})` | Eine Pipeline, ihre Revision und ihre Fähigkeit zur bedingten Aktualisierung auslesen |
| `listPipelines()` | Alle registrierten Definitionen auflisten |
| `listWorkspace({project, stack?, limit?})` | Die Definitionen und Zusammenfassungen historischer Ausführungen für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Ziele und Ausführungen verwenden die bei der Zulassung protokollierten Ziele. |
| `deletePipeline({id})` | Eine Pipeline löschen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage persistent speichern, ohne sie auszuführen |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder ihren vorhandenen Beleg wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, abgeschlossene Arbeit bewahren und unsichere Effekte blockieren |
| `reconcileRun({runId})` | Remote-Startbelege ohne Dispatch inspizieren und dabei Zielkonvergenz oder ein unbekanntes Ergebnis festhalten |
| `executePipeline({runId, id, expectedRevision, params?})` | Über denselben stabilen Run-ID-Vertrag vorbereiten und starten |
| `cancelRun({runId})` | Abbruch anfordern und auf die eigene Ausführung warten |
| `getRunStatus({runId})` | Eine Ausführung mit begrenzter Ausgabe pro Schritt und Diagnosedaten |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; schließt Schrittausgaben und Parameter aus |
| `inspectPhysicalRestore({project, stack, ...})` | Eine physische PostgreSQL-Wiederherstellungsprobe und deren protokollierte Nachweise inspizieren |

Siehe [Xec-Automatisierung](./automation.md) für Ausführungsgrenzen, Revisionsprüfung, Abbruch und Fehlerbehebung. Ein Schritt mit `kind: "release"` enthält ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Produzenten-Artefaktidentität und paketrelativen kompilierten Einstiegspunkt. Der verifizierte residente Eigentümer stellt die ausführbare Datei bereit. Pro Versuch gespeicherte `PipelineReleaseExecution`-Datensätze trennen beobachtete Installations- und Eigentümernachweise von der gespeicherten Definition. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agent-Code.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist Administratoren vorbehalten: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und speichert den letzten erfolgreichen Snapshot dauerhaft. Es gibt `refreshed` sowie `failures` pro Anwendung zurück und behält im Fehlerfall die vorherigen Metadaten bei. Die Viewer-Operationen `getTopology` und `getTopologyWorkspace` melden die Deklarationsquelle, den Erfassungszeitpunkt und Abdeckungswarnungen, ohne Bootstrap-Code zu importieren. Siehe [Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite Viewer-Operation. Sie vergleicht aufbewahrte Archiv-Hashes und Byte-Anzahlen mit dem Release-Katalog, meldet geänderte installierte Einstiegspunkte sowie Framework-Build-Metadaten und erstellt niemals Start-Quittungen (Launch Receipts). Ihr Node-Gegenstück `OmnitronDaemon.inspectInstalledArtifacts({ names })` akzeptiert kanonische Owner-Inventarschlüssel und lässt sowohl menschliche Leser als auch authentifizierte Cluster-Service-Identitäten zu. Beide Operationen sind schreibgeschützt, begrenzt und nicht Teil des Status-Pollings. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine Viewer-Operation. Sie gibt mit Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und explizit nicht verifizierte Abdeckungsbereiche zurück, ohne Provisionierung vorzunehmen oder Anwendungs-Bootstraps zu importieren. Importierte Konfigurationsnamen werden auf denselben Runtime-Scope aufgelöst wie beim Start; der Bericht behält die öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine laufende Inspektion. Siehe [Bereitschaft vor dem Start](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Kontooperationen, Infrastruktur-Ownership und Lebenszyklus-Quittungen pro Node bereit.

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
| Empfänger-Stopp und -Fortsetzung | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Empfänger-Routing und -Übergabe | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Platzierung | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release-Vorbereitung | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
ist Administratoren vorbehalten. Ohne `review` erstellt es eine Vorschau für einen
lokalen Working-Tree-Gateway-Reload für eine einzelne `lua/*.lua`-Änderung zwischen
zwei verschiedenen 40-stelligen Git-Commits gegenüber dem gemounteten Checkout und dem
beibehaltenen Container (`operation: 'reload'` oder `'adopt'`). Die Übergabe von
`retainedStop` (der kleingeschriebenen v4-UUID des aktuell abgeschlossenen
`--keep-infrastructure`-Stopps auf einem deaktivierten lokalen Stack) prüft ein kaltes
Checkout-Gateway, ohne Anwendungen zu starten (`savedStart: null`,
`launch: 'separate-review-required'`). Die Übergabe des zurückgegebenen 64-stelligen
SHA-256-`review`-Digests wendet genau diesen Übergang an und protokolliert im Audit
`project.infrastructure.reload-gateway` (einschließlich `retainedStop`, falls vorhanden),
ohne lokale Pfade, Dateiinhalte oder Worker-Beobachtungen aufzuzeichnen.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide nur für Administratoren)
koordinieren eine geprüfte Wiederherstellung nach einem abgelehnten direkten Gateway-Upload.
`reviewGatewayPreparation` überprüft unter einem Host-Lease beide installierten
Anwendungsbäume, den direkten Selektor, die aktive Serving-Generation sowie die
Ablehnungsnachweise und gibt `{ gatewayReview }` zurück. Wird `gatewayReview` an
`retryPublishedApplications` übergeben, erfolgt ein einzelner rein statischer
Wiederholungsversuch, ohne Anwendungen neu zu installieren, den Selektor zu ändern oder
das Gateway neu zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort und behält dabei
den Projektnamen, die Registrierungshistorie, die Einstellungen aktivierter Stacks und
den Workspace-Namespace bei. Der Verzeichnis-Basisname stellt keine
Umbenennungsanforderung dar. Stoppen Sie laufende oder startende Stacks, bevor Sie ein
Projekt in ein anderes Release-Verzeichnis verschieben. Die Konfiguration wird beim
nächsten Start aus dem neuen Pfad neu geladen. Ein abgelehnter Pfad lässt die
Registrierung unverändert. Verwenden Sie für Updates ein unveränderliches
Release-Verzeichnis; ein veränderlicher `current`-Symlink kann andernfalls dazu führen,
dass Prozessdefinitionen und installierte Paketidentitäten voneinander abweichen.

Rollen: Alle Lesezugriffe (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern
`viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`; Projekt-CRUD
(`addProject`, `updateProject`, `removeProject`) sowie Stack-CRUD
(`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) erfordern ebenfalls `admin`. Sie speichern die Zielabsicht
(Target Intent), keine ausführbare Deployment-Konfiguration. Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und
`stopStack({ project, stack, review?, keepInfrastructure? })` teilen denselben strikten
booleschen Modus. Wird der Parameter weggelassen oder auf `false` gesetzt, werden die
Container des Stacks nach dem Stoppen der Anwendungen entfernt; `true` behält sie samt
ihrer Ownership bei. Zeichenketten, Zahlen und `null` sind ungültig. Der Modus ist Teil
des Review-Digests, des Node-Plans und der signierten Cluster-Genehmigung (Permit); ein
Wechsel macht das Review ungültig. Eine bestätigte Aufbewahrungsquittung verzeichnet
`keepInfrastructure: true`, `keptContainers` und eine leere `removedContainers`-Liste.
Das öffentliche Feld `stopOperation.keepInfrastructure` überträgt den gewählten Modus
über Seiten- und Backend-Neuladevorgänge hinweg. Die Beibehaltung bewahrt die
Release-Auswahl, deaktiviert jedoch – genau wie ein vollständiger Stopp – den
automatischen Anwendungsstart. Sie fügt weder einen reinen Administrator-Ausführungspfad
hinzu, noch gewährt sie einem Viewer Berechtigungen für Änderungen.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Verschlüsseltes CRUD für Secrets.

| Methode | Wirkung |
| ------- | ------- |
| `get({key})` | Eines entschlüsseln und lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte ausgeblendet) |
| `generate({key, bytes?, encoding?})` | Ein zufälliges Secret generieren und speichern, ohne seinen Klartext zurückzugeben |
| `copy({from, to})` | Ein Secret zwischen Vault-Schlüsseln kopieren, ohne seinen Klartext offenzulegen |

Erfordert immer die Rolle `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisation (Service-to-Service, im Cluster-Modus verwendet).

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Synchronisationsdaten abrufen |
| `issueAlertDrill()` | Einen markierten Test-Vorfall auf dem Worker für den authentifizierten Controller in die Warteschlange stellen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket lesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Synchronisationsstatus |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; Admin- oder Service-Identität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen Payload-gebundene Datenbank-Proofs abgleichen (nur Service-Identität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` kann einen abgerufenen Batch bestätigen oder historische Nachweise abgleichen. Administratoren inspizieren und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Die Inspektion ist der Standard. Übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Console-Leserollen sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktionsreplikation nutzt die authentifizierte Mesh-Verbindung des Masters, um
`drainBuffer`-Batches von jedem Slave abzurufen. Der Master verarbeitet einen Batch
vollständig, bevor er `ackDrained` aufruft; ausstehende Einträge bleiben bis zur
Bestätigung für erneute Versuche verfügbar. Abgelehnte Einträge bleiben ausstehend.
Dauerhaft verworfene Einträge werden als Fehler protokolliert und explizit bestätigt.

Prüfen Sie bei der Diagnose der Replikation ausstehende Einträge, die letzte
Bestätigung, die Erreichbarkeit des Nodes und die Mesh-Logs. Ein nicht verfügbarer
Messwert bedeutet unbekannt, nicht ein leeres Backlog.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Wirkung |
| ------- | ------- |
| `getSnapshot({ fresh? }?)` | Host-CPU, Arbeitsspeicher, Mounts, externe Schnittstellen, Container und laufender Daemon. Ein frisches Lesen wartet auf eine gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist. |

Die Webapp verwendet dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Methode | Rolle | Auswirkung |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Relay-Statistiken für autorisierte lesende Clients und Maschinen-Peers auf dem Master |
| `previewReset({ scope })` | `admin` | Vorschau der betroffenen Tabellengrößen (`TelemetryResetPreview`) und Ausstellung einer einmalig verwendbaren Review-UUID mit 2 Minuten Gültigkeit |
| `resetHistory({ scope, review })` | `admin` | Verifizierung des gebundenen Reviews, Leeren der ausgewählten Tabelle(n) und Festschreiben der Audit-Quittung `telemetry.reset` in einer einzigen Transaktion (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Nachschlagen des festgeschriebenen `TelemetryResetResult` (oder `null`) nach einer verloren gegangenen Bestätigungsantwort |

Worker verwenden das authentifizierte `OmnitronSync`-Protokoll für die Replikation
von Logs und Metriken; ein Controller bestätigt festgeschriebene Daten (siehe
[Replikationsnachweise](./cluster.md)).

Die Zurücksetzungsoperationen erfordern einen PostgreSQL-Controller mit aktiviertem
Audit-Speicher (Worker/Slaves und reine SQLite-Daemons lehnen sie ab). Jedes Review
ist an `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) des Aufrufers
sowie an die Datenbank-/Tabellenidentität (`oid` und `pg_relation_filenode`) gebunden,
läuft nach 120 Sekunden ab und wird vor Beginn der Datenbankausführung verbraucht.

Gemeinsam genutzte DTOs und Runtime-Type-Guards werden aus
`@omnitron-dev/omnitron/dto/services` exportiert: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` und `isTelemetryResetResult`.
Siehe [`omnitron telemetry reset`](./cli.md#telemetry-reset) und
[Telemetrieverlauf zurücksetzen](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und eigenständige Daemons melden ihre Teilnahme. Ein registrierter Controller meldet zusätzlich seine PostgreSQL-Lease.

| Methode | Auswirkung |
| --- | --- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Aktualität der Lease, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokales Herabstufen und Freigeben der Epoche dieses Controllers |
| `isLeader()` | Ob dieser Node eine bestätigte frische Lease hält |

Alle Lesezugriffe erfordern Viewer/Operator/Admin oder eine Control-Plane-Dienstidentität.
Ein Step-down erfordert einen Administrator. Die früheren anonymen Vote- und
Heartbeat-Methoden wurden entfernt. Eine Lease-Beobachtung ist kein Schutzzaun (Fence)
für Remote-Auswirkungen; siehe [Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Aufnahme und Abfrage verteilter Traces.

| Methode | Auswirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einen einzelnen Span senden |
| `ingestBatch({spans})` | Mehrere Spans senden |
| `getTrace({traceId})` | Einen Trace abrufen |
| `queryTraces(filter)` | Nach Service / Dauer / Status / Zeitraum filtern |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Zusammenfassung der Auth-Rollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigung |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Nur lesende Inspektion |
| `operator`  | `operator`, `admin`                | Lebenszyklus + Skalierung |
| `admin`     | nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Herunterfahren, Secrets, Rollenänderungen |
| anonym      | jeder mit Socket-Zugriff           | `ping` und öffentliche Anmelde-/Sitzungs-Endpunkte |

Methoden desselben Service können unterschiedliche Rollen erfordern:
- `OmnitronAuth.signIn` ist anonym;
  `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten
  Aufrufer (`@Public({ auth: true })`) und arbeitet auf der eigenen Identität
  des Aufrufers — nicht auf Admins beschränkt.
- `OmnitronProject.listProjects` erfordert Viewer;
  `OmnitronProject.startStack` erfordert Operator; `OmnitronProject.deleteStack`
  erfordert Admin.

## Einen Service aus Ihrem Code abfragen {#querying-a-service-from-your-code}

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
austauschen (`tcp://server:9700`).

### Request-only-Bootstrap-Deklarationen — `defineRequestOnly` {#define-request-only}

Wenn ein versiegeltes Bootstrap-Artefakt Anfragen auf einem verschobenen
Port-Offset annehmen muss, während Hintergrundaufgaben mit Seiteneffekten bis
zur expliziten Verifizierung zurückgestellt werden, exportieren Sie seine
Definition mit `defineRequestOnly(input, spec)` aus `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Dies filtert reine Hintergrundmodule
ohne Listener-Ports oder exponierte Topologie heraus, wendet `spec.portOffset` an
und versiegelt Lebenszyklus-Hooks, sodass Metadaten-Reader und gewöhnliche
Prozess-Owner zurückgestellte Worker nicht versehentlich starten können.

## Anti-Patterns {#anti-patterns}

- **Aufruf mutierender Methoden über die öffentliche TCP-Ebene ohne
  RBAC.** Methoden auf Operator-Ebene verändern den Anwendungszustand —
  stellen Sie diese nur hinter einer ordnungsgemäßen Authentifizierung bereit.
- **Langlaufende Aufrufe über RPC.** Einige Methoden (Deployment,
  Backup-Wiederherstellung) können mehrere Minuten dauern — bevorzugen Sie
  Fire-and-Forget-Muster (Lauf starten; Status abfragen) gegenüber einem lange
  gehaltenen RPC.
- **Senden unauthentifizierter Telemetrie an den Daemon.** Verwaltete Worker behalten Replikationseinträge in ihrer Outbox. Überwachen Sie die Zustellung über den registrierten Node und seine Persistenzquittungen.
- **Behandlung von `OmnitronSync` als öffentliche API.** Dies ist interne
  Daemon-zu-Daemon-Infrastruktur. Das Format kann sich zwischen Releases ohne
  Vorankündigung ändern.

## Release- und Audit-Services {#release-and-audit-services}

`OmnitronRelease` stellt `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`
und `deployments` bereit. Operatoren können `previewTests` verwenden, um eine
Testauswahl bei der angeforderten Projektrevision vor dem Start eines Builds zu
prüfen. Die Build-Ausführung und der Artefaktzustand sind von der Deployment-Historie
getrennt. Siehe [Releases und Verifizierung](./releases.md) für den Ablauf.

`OmnitronAudit` stellt `available` und `list` bereit, beide sind auf
Administratoren beschränkt. Prüfen Sie die Verfügbarkeit, bevor Sie ein leeres
Ergebnis als Beweis dafür interpretieren, dass keine Operation stattgefunden hat.
Der Audit-Trail zeichnet auf, wer Control-Plane-Änderungen angefordert hat und
welche Ergebnisse diese hatten.

## Console-Verwaltung und SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Siehe [Console-Zugriff](./access.md) für Transaktionen, Audit und Widerruf.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Siehe [SSH-Workspace](./terminal.md) für Eigentümerschaft, Host-Verifizierung und begrenzte binäre I/O. Beide Services sind auf einem Master registriert; es handelt sich dabei nicht um APIs zur Verwaltung von Anwendungsbenutzern.

## Zusätzliche Daemon-Service-Methoden {#additional-daemon-service-methods}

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
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | authentifizierte Mesh-Dienstidentität |

`OmnitronFiles` ist die reine Master-Administrator-API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf revalidiert die menschliche Autorität; Mutationen und Inhaltslesevorgänge erfordern eine Audit-Absicht.

`OmnitronFileNode.invoke` läuft auf jedem Node und akzeptiert das typisierte v1-Dateiprotokoll ausschließlich für authentifizierte Control-Plane-Service-Peers. Es implementiert den OS-Zugriff, privates Staging und dauerhafte Schreibquittungen. Es ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe [Datei-Workspace](./files.md).


Die empfängerseitigen Stop-, Resume-, Routing- und Handoff-Operationen in `OmnitronProject` akzeptieren nur eine authentifizierte Maschinen-Anmeldeinformation.
`stopStack` und `resumeInstalledStack` koordinieren sie im Auftrag eines Operators.
Nodes verifizieren Eigentümerschaft und Zulassung, bevor sie eine Änderung anwenden.
Ihre dauerhaften Quittungen stehen dem Controller nach einer Transportunterbrechung zur Verfügung.

`OmnitronProject` koordiniert außerdem geprüfte additive PostgreSQL-Migrationen
über sechs Methoden (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) und delegiert dabei
Writer-Fencing sowie dauerhafte Ergebnispersistenz an den unabhängigen lokalen
Unix-Socket-Service `OmnitronPreservedDataOwner` des Empfängers (`serveMigrationDataOwner`
aus `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` stellt zusätzlich
`markNotificationsRead` (und `inboxFor` auf `notifications`) neben
`OmnitronAlerts.markNotificationsRead` bereit, um private Posteingangs-Lesebestätigungen
über Netron (`daemon.inbox_changed`) zu synchronisieren. Container-Mutationen auf
`OmnitronInfra` akzeptieren `ManagedContainerTarget` (`expectedContainerId`), sodass
eine veraltete Aktion nicht auf einen neu erstellten Container wirken kann. Siehe
[Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der Service `OmnitronDaemon` + Auth-Modell
- [Architektur](./architecture.md) — wo diese Services leben
- [CLI](./cli.md) — die meisten Befehle bilden direkt auf eine Methode hier ab
- [Console](./console.md) — die Web-App verwendet dieselben Services
