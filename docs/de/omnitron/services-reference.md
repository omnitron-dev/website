---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Service-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service — Namen, Methoden, Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "b36b1d8b8dd81c21"
---

# Service-Referenz {#services-reference}

Nachfolgend können Sie die Service-ID und die Anzahl der öffentlichen Methoden für den [indexierten Quellcode](../reference/api-index.mdx) nachschlagen. Rollen, Transportbeschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um eine Flow-Übertragung zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite erneut vom Root-Verzeichnis des Website-Repositorys aus und ersetzen Sie dabei den Beispielpfad
durch Ihren separat bezogenen Omni-Quellcode-Checkout:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Die Prüfung liest jede Service-Klasse und ihre eigenen `@Public`-Methoden aus dem Daemon sowie dem importierten Titan-Health-Service aus und vergleicht sie anschließend mit der Tabelle. Siehe die
[Anleitung zum Quellcode-Checkout](../community/contributing.md#work-on-the-documentation).

## Schnellübersicht {#quick-index}

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate (typisch) |
| ----- | ------------------- | -------- | --------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | Control-Plane-Lesezugriff (Status); lokaler Unix-Admin (Steuerungsadresse und Console-Veröffentlichung) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (effektive Berechtigungen) + admin (Konten) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (Lesen) + operator (Ändern) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | gemischt (5 allowAnonymous; 2 authentifiziert) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (Lesen) + admin (Ändern) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (Verlauf) + operator (Deployment/Rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (Abonnieren, Abbestellen, Statistiken) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Lesezugriffe für Viewer und Bestandsänderungen durch Operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operatoren zeigen Graphen in der Vorschau an und reichen Raumvorschläge ein. Administratoren verwalten Aktivierungen und Auslieferungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator bereitet vor, lädt ein, widerruft, liefert aus und prüft die Empfangsbestätigung des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Übertragungszulassung für Peer-Probe und Empfangsbestätigung. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventar für Viewer, Container-Steuerung für Operatoren, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventar für Viewer, Bundle-Operationen für Operatoren, Reparatur, Übungen (Drills) und Systemübergänge für Admins |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft die registrierte Identität, Signatur oder den zeremoniespezifischen Nachweis. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Lesezugriffe und Prüfungen für Viewer, Starten/Stoppen für Operatoren, Verwaltung von Registrierungen, lokalen Gateway-Reloads und dem Empfängerprotokoll für Maschinen-Anmeldeinformationen für Administratoren |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventar für Viewer, Testvorschau, Logs, Build und Attestierung für Operatoren, Bereinigung (Pruning) und Überschreibungen (Overrides) für Admins |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanz-Administrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Raum-Aktionen für Operatoren, Turn-bezogene Tools und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Control-Plane-Lesezugriffe, eingeschränkte Reparatur- und rein maschinelle Drill-Operationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Authentifizierte Relay-Statistiken |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (Lesen); operator/admin (Ingestion) |

Die Cluster-Beteiligung wird auf Controllern, Workern und eigenständigen Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate |
| ----- | ------------------- | -------- | ----------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authentifizierte Lesezugriffe und Herabstufung (Step-down) durch Administratoren |

Sowie der Kern-Supervisor:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ----- | ---------- | -------- | ----------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt — siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metrik-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ----- | ---------- | -------- | ----------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer-/Control-Plane-Lesezugriffe (einschließlich `getStorageStatus`); Operator-/Control-Plane `flush`; Admin `cleanup` und `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentliches `live` und `ready`, 5 detaillierte Methoden erfordern Control-Plane-Lesezugriff |

`OmnitronMetrics` erfordert für jede Methode eine Autorisierung. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon für eine nicht authentifizierte Verbindung bereitstellt. Beobachtete Freigaben werden als `auth.anonymous-surface` gemeldet.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden die PascalCase-Form `Omnitron<Subsystem>` ohne
Versions-Suffix. `Health@1.0.0` bildet die Ausnahme und wird nicht
umbenannt: Die ID entspricht Netrons eigener versionierter Form, die von
`@omnitron-dev/titan-health` für jede Anwendung deklariert wird, die das
Modul importiert, sodass Omnitron sie nicht ändern kann. Fragen Sie sie einschließlich
des Suffixes ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn ein `query_interface`-Aufruf fehlschlägt, protokolliert der Daemon die ihm bekannten IDs.
Diese Liste ist eine **Obermenge** dieser Seite: Verwaltete Anwendungen registrieren
ihre eigenen Services in derselben Netron-Registry. Eine Anwendung kann
`TransformWorker` neben den eigenen Services des Daemons registrieren.
Ein Name in dieser Liste ist kein Beleg für einen Daemon-Service, und sein Fehlen
auf dieser Seite ist kein Hinweis auf eine Lücke.

Fragen Sie Services über Netrons Standard-Schnittstellenmechanismus ab:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Die CLI und die Webapp tun unter der Haube genau dasselbe. Typisierte Client-
Schnittstellen werden über den Subpfad `@omnitron-dev/omnitron/dto/services`
veröffentlicht (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); andere Services können
untypisiert über `queryInterface(serviceId)` abgefragt werden.

## Übersicht nach Service {#per-service-summary}

Jeder Unterabschnitt listet die Methoden auf, die Sie direkt aufrufen können. Die vollständigen
Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts`
sowie in den dort importierten `src/shared/dto/`-Typen.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alarmregeln und Zustellung für von Operatoren definierte Schwellenwerte (Metrik
überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Wirkung |
| ------- | ------- |
| `getRules()` | Alle Alarmregeln |
| `createRule(...)` | Neue Regel definieren |
| `updateRule({id, updates})` | Regel aktualisieren (patchen) |
| `deleteRule({id})` | Regel entfernen |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alarmereignisse |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Als bestätigt markieren |
| `getActiveAlerts()` | Aktuell aktive, ungelöste Alarme |
| `getSummary()` | Aggregierte Anzahlen (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Sitzungsverwaltung, JWT-Ausstellung.

| Methode | Wirkung |
| ------- | ------- |
| `signIn(credentials)` | Sitzung starten; gibt JWT und Sitzungs-ID zurück |
| `validateToken({token})` | JWT überprüfen; gibt Claims zurück |
| `validateSession({sessionId})` | Sitzungs-ID überprüfen |
| `refreshSession({sessionId})` | Sitzungsablauf erneuern |
| `signOut({sessionId})` | Sitzung beenden |
| `getActiveSessions()` | Eigene aktive Sitzungen des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Passwortänderung im Self-Service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` sind alle `allowAnonymous` (die Sitzungs-ID bzw. das Token dient als
Anmeldeinformation). `getActiveSessions` und `changePassword` sind
`@Public({ auth: true })` — jeder authentifizierte Aufrufer arbeitet dabei mit
seiner eigenen Identität (nicht auf Admins beschränkt).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Datenbank-Backup, Wiederherstellung, Zeitplanung.

| Methode | Wirkung |
| ------- | ------- |
| `createBackup({database, compress?, operationId?})` | Einmaliges Backup einer Datenbank |
| `createArtifactBackup({project, stack, kind, bucket?})` | `storage-objects` (expliziter Bucket) oder `tor-keys` eines Stacks sichern |
| `createAllBackups(...)` | Jede registrierte Datenbank sichern |
| `createFullBackup(...)` | Vollständiges Backup einschließlich Nicht-Datenbank-Status |
| `listBackups({database?})` | Verfügbare Backups auflisten |
| `restoreBackup({backupId, operationId?})` | Aus einem Backup wiederherstellen |
| `deleteBackup({backupId})` | Eine Backup-Datei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan lesen |
| `listSchedules()` | Alle konfigurierten Zeitpläne |
| `getBackupStatus()` | Effektives Datenbank-Transferbudget, Zeitplanergebnisse, nächste Ausführungen und Stack-Abdeckung |
| `removeSchedule({database})` | Einen Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Wiederherstellungsbelege, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Aufbewahrten Operationsbeleg lesen, oder `null` falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch genau der geprüften Operationsrevision anfordern |
| `reconcileOperation({id, revision})` | Aufbewahrte Ausführungsnachweise prüfen, nachdem die Backend-Zuständigkeit verloren ging; den Effekt niemals erneut abspielen |
| `acknowledgeUnknownBackup({id, revision, reason})` | Entscheidung eines Administrators protokollieren, ein neues Backup zuzulassen und dabei das unbekannte Ergebnis sowie die Wiederherstellungsbeschränkung beizubehalten; verfügbar ab 0.4.13 |

Gesteuert über `omnitron backup`-Befehle. Lesezugriffe (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern
`viewer`; jede Änderung erfordert `admin`.

Eine Operations-ID identifiziert einen einzelnen Versuch;
ihre Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie vor einem Abbruch
oder Abgleich den neuesten Beleg: Eine geänderte Revision wird abgelehnt. Ein Abbruch
kann `cancelling` oder `unknown` zurückgeben, solange der Abschluss unbestätigt ist, und macht
Datenbank-Schreibvorgänge, die bereits durch eine Wiederherstellung angewendet wurden, nicht rückgängig. Der Abgleich (Reconciliation) beobachtet die
aufgezeichnete Ausführungsressource; er kann nicht aus einem fehlenden Prozess auf Erfolg schließen oder
eine unbestätigte Operation erneut ausführen. Die administrative Prüfung zeichnet den authentifizierten Akteur
und die genaue Revision auf; sie zertifiziert kein Archiv und stoppt keinen Executor. Siehe
[Prüfung unbekannter Backups](./cli.md#backup-unknown-review) für die Online-/Offline-Zulassung
und die Anforderung an eine kompatible Runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf veraltete Vorgangsdatensätze pro App.

| Methode | Wirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Lehnt ab: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Lehnt vor jeder Änderung ab; wählen Sie das vorherige Release über den Stack-Workflow aus |
| `getHistory({app?, limit?})` | Beibehaltene Legacy-Vorgangsdatensätze; Labels sind kein Artefaktnachweis |
| `listDeployableApps()` | Leere Liste: Es ist kein Artefakt-Executor pro App installiert |

Historische Strategie-Labels werden als protokollierte Anfragen aufbewahrt, nicht als Nachweis für einen implementierten Rollout.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH.

| Methode | Wirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker scannen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH scannen |
| `scanAll()` | Kombinierter Scan |

Wird von `omnitron discover` verwendet.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Webapp abonniert hier für
Live-UI-Updates.

| Methode | Wirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Einen Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das Abonnement der aufrufenden Verbindung beenden |
| `getStats()` | Anzahl der Abonnenten |

Alle drei Methoden lassen `viewer` zu. Die Veröffentlichung erfolgt intern im Daemon.

Typisierte Channel-Konstanten und Event-Payloads werden aus
`@omnitron-dev/omnitron/dto/events` exportiert (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS`, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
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

Knotenübergreifende Fleet-Operationen: Nodes registrieren, leeren (Drain), Rollen festlegen.

| Methode | Wirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Nodes |
| `getNode({nodeId})` | Einen Node inspizieren |
| `getSummary()` | Aggregierte Integrität / Anzahlen |
| `registerNode(registration)` | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Einen Node hoch- oder herabstufen |
| `drainNode({nodeId})` | Workloads von einem Node abziehen (Drain) |

Lesezugriffe (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`;
Änderungen (`registerNode`, `removeNode`, `setRole`, `drainNode`)
erfordern `operator`. Der Scheduler protokolliert die lokale Liveness anhand seiner eigenen Registrierung.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes – führt HTTP- / TCP- / DB-Prüfungen bei Bedarf aus.

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Postgres / Redis / usw. prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventar bereitgestellter Infrastruktur, Container-Steuerung und Host-seitiger Ingress.

| Methode | Wirkung |
| ------ | ------ |
| `getState()` | Vollständiger Infrastrukturzustand (Container, Env, Netzwerke) |
| `listContainers()` | Alle verwalteten Container |
| `getConnectionInfo({service})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Dienst |
| `getContainerLogs({container, tail?})` | Die letzten Logs eines Containers abrufen |
| `startContainer({container})` | Einen verwalteten Container starten |
| `stopContainer({container})` | Einen verwalteten Container stoppen |
| `removeContainer({container})` | Einen verwalteten Container entfernen |
| `reviewStack` | Eine bestehende Stack-Infrastruktur zur Beibehaltung inspizieren, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Logs oder Zugangsdaten auszulesen |
| `selectGatewayModule` | Das geprüfte Lua-Modul auf einem beibehaltenen Gateway unter dem Empfänger-Stopp verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Eigentümerschaft konfigurieren oder konfigurierten/beobachteten Zustand lesen |
| `checkHostIngress` / `validateHostIngress` | Die vorgeschlagene Änderung inspizieren und Publikationseingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Den Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Einen Eigentümer wiederherstellen oder eine Übernahme anhand der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Eine unterbrochene Ingress-Veröffentlichung wiederherstellen |

Viewer können Inventar und Logs lesen. Das Starten, Stoppen und Entfernen von Containern
erfordert einen Operator oder Administrator. Verbindungsdetails, Bereitstellung, Host-
Inspektion und Gateway-Auswahl lassen Operatoren, Administratoren und authentifizierte
Maschinen zu. Ingress-Konfiguration, Rollback von Übernahmen und Wiederherstellung erfordern `admin`
oder `service_role`. Eine Service-Berechtigung gewährt nur die Methoden, die sie zulassen.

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

Gesteuert über `omnitron k8s ...`. Jede Methode erfordert `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log-Abfrage + Streaming.

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logs filtern |
| `getLogStats()` | Log-Größe + Rotationsstatistiken pro App |
| `getIngestionStats()` | Erfasste / verworfene Gesamtwerte und Puffertiefe |
| `streamLogs({app?, level?, search?, tail?, since?})` | Letzte `tail`-Einträge, älteste zuerst (Standard 100) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der
Volltextfilter `search` und nicht `grep` ist und `streamLogs` ein
Poll ist – es gibt eine Seite zurück, die jetzt endet, und hält kein
Abonnement offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um eine registrierte Maschine zu prüfen, deren Health-Verlauf zu inspizieren oder deren Software zu verwalten. Siehe [Linux-Auslieferung und Wiederherstellung](./cluster.md#linux-system-delivery) für die Reihenfolge der Operationen.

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
| [Alert-Zustellungsübung](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Passive Stage-Wiederherstellung | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Systemauslieferung und -aktivierung | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Verwalteter Backend-Rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Enthält die Uptime-Bar-Logik, mit der die Webapp
grüne/gelbe/rote Verfügbarkeitsbalken zeichnet.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Seit Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` und stabile vom Aufrufer generierte Run-IDs einen einzigen dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Service-Grenze erneut validiert. Mutationen müssen vor dem Wirksamwerden eine Audit-Absicht (Audit-Intent) protokollieren.

| Methode | Wirkung |
| ------ | ------ |
| `createPipeline(definition)` | Eine Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen und dabei ihre ID sowie den Ausführungsverlauf beibehalten |
| `getPipeline({id})` | Eine Pipeline, ihre Revision und die Fähigkeit zur bedingten Aktualisierung auslesen |
| `listPipelines()` | Alle registrierten Definitionen auflisten |
| `listWorkspace({project, stack?, limit?})` | Die Definitionen und Zusammenfassungen historischer Ausführungen für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Ziele und Ausführungen verwenden die bei der Zulassung protokollierten Ziele. |
| `deletePipeline({id})` | Eine Pipeline löschen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage ohne Ausführung persistieren |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder ihre vorhandene Quittung wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, dabei abgeschlossene Arbeit bewahren und unsichere Effekte blockieren |
| `reconcileRun({runId})` | Remote-Startquittungen ohne Dispatch inspizieren und dabei Zielkonvergenz oder unbekanntes Ergebnis beibehalten |
| `executePipeline({runId, id, expectedRevision, params?})` | Über denselben Vertrag für stabile Run-IDs vorbereiten und starten |
| `cancelRun({runId})` | Abbruch anfordern und auf die eigene Ausführung warten |
| `getRunStatus({runId})` | Eine Ausführung mit begrenzter Ausgabe pro Schritt und Diagnosen |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; schließt Schrittausgabe und Parameter aus |

Siehe [Xec-Automatisierung](./automation.md) für Ausführungsgrenzen, Revisionsprüfung, Abbruch und Fehlerbehebung. Ein `kind: "release"`-Schritt trägt ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Producer-Artefaktidentität und paketrelativer kompilierter Einstiegspunkt. Der verifizierte residente Eigentümer stellt die ausführbare Datei bereit. `PipelineReleaseExecution`-Datensätze pro Versuch halten beobachtete Installations- und Eigentümernachweise getrennt von der gespeicherten Definition. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agenten-Code.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist ausschließlich Administratoren vorbehalten: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und persistiert den letzten erfolgreichen Snapshot. Es gibt `refreshed` sowie anwendungsspezifische `failures` zurück und behält im Fehlerfall die vorherigen Metadaten bei. Die Viewer-Methoden `getTopology` und `getTopologyWorkspace` melden die Deklarationsquelle, den Erfassungszeitpunkt und Abdeckungswarnungen, ohne Bootstrap-Code zu importieren. Siehe [Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite Viewer-Operation. Sie vergleicht aufbewahrte Archiv-Hashes und Byte-Anzahlen mit dem Release-Katalog, meldet geänderte installierte Einstiegspunkte sowie Framework-Build-Metadaten und erstellt niemals Start-Belege. Ihr Node-Gegenstück, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, akzeptiert kanonische Owner-Inventarschlüssel und lässt neben menschlichen Lesern auch authentifizierte Cluster-Service-Identitäten zu. Beide Operationen sind schreibgeschützt, begrenzt und nicht Teil des Status-Pollings. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine Viewer-Operation. Sie liefert mit Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und explizit nicht verifizierte Abdeckungen, ohne Anwendungs-Bootstraps bereitzustellen oder zu importieren. Importierte Konfigurationsnamen werden in denselben Runtime-Scope aufgelöst wie beim Start; der Bericht behält die öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine laufende Inspektion. Siehe [Bereitschaftsprüfung vor dem Start](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Account-Operationen, Infrastruktur-Ownership und Lebenszyklus-Belege pro Node bereit.

| Methodenkategorie | Methoden |
| --------------- | ------- |
| Projekte | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Projekt-Apps und Topologie | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Ziel-Workspace | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Stack-Inventar | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Lebenszyklus | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Infrastruktur-Ownership | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Host-Konfiguration | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Stack-Accounts | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Empfänger-Stopp und -Fortsetzung | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Empfänger-Routing und -Übergabe | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Platzierung | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release-Vorbereitung | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` ist ausschließlich Administratoren vorbehalten. Ohne `review` erstellt es eine Vorschau eines lokalen Working-Tree-Gateway-Reloads für eine einzelne `lua/*.lua`-Änderung zwischen zwei unterschiedlichen 40-stelligen Git-Commits gegenüber dem gemounteten Checkout und dem beibehaltenen Container (`operation: 'reload'` oder `'adopt'`). Die Übergabe des zurückgegebenen 64-stelligen SHA-256-`review`-Digests wendet genau diesen Übergang an und protokolliert im Audit-Log `project.infrastructure.reload-gateway`, ohne lokale Pfade, Dateiinhalte oder Worker-Beobachtungen aufzuzeichnen.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide ausschließlich für Administratoren) koordinieren eine geprüfte Wiederherstellung nach einem abgelehnten direkten Gateway-Upload. `reviewGatewayPreparation` verifiziert beide installierten Anwendungsbäume, den direkten Selektor, die aktive Serving-Generation sowie die Ablehnungsnachweise unter einem Host-Lease und gibt `{ gatewayReview }` zurück. Die Übergabe von `gatewayReview` an `retryPublishedApplications` führt einen einzelnen rein statischen Wiederholungsversuch durch, ohne Anwendungen neu zu installieren, den Selektor zu ändern oder das Gateway neu zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort, während der Projektname, der Registrierungsverlauf, die Einstellungen aktivierter Stacks und der Workspace-Namespace erhalten bleiben. Der Basisname des Verzeichnisses stellt keine Umbenennungsanfrage dar. Stoppen Sie laufende oder startende Stacks, bevor Sie ein Projekt in ein anderes Release-Verzeichnis verschieben. Die Konfiguration wird beim nächsten Start vom neuen Pfad neu geladen. Ein abgelehnter Pfad lässt die Registrierung unverändert. Verwenden Sie für Updates ein unveränderliches Release-Verzeichnis; ein veränderlicher `current`-Symlink kann andernfalls dazu führen, dass Prozessdefinitionen und installierte Paketidentitäten voneinander abweichen.

Rollen: Alle Lesevorgänge (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern `viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`; Projekt-CRUD (`addProject`, `updateProject`, `removeProject`) und Stack-CRUD (`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) erfordern ebenfalls `admin`. Sie persistieren den Zielzustand, keine ausführbare Deployment-Konfiguration. Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und `stopStack({ project, stack, review?, keepInfrastructure? })` verwenden denselben strikten booleschen Modus. Wird er weggelassen oder auf `false` gesetzt, werden die Container des Stacks nach dem Stoppen der Anwendungen entfernt; `true` behält sie sowie deren Ownership bei. Strings, Zahlen und `null` sind ungültig. Der Modus ist Bestandteil des Review-Digests, des Node-Plans und des signierten Cluster-Permits; ein Wechsel macht das Review ungültig. Ein bestätigter Beibehaltungsbeleg erfasst `keepInfrastructure: true`, `keptContainers` und eine leere `removedContainers`-Liste. Das öffentliche Feld `stopOperation.keepInfrastructure` überträgt den gewählten Modus über Seiten- und Backend-Neuladevorgänge hinweg. Die Beibehaltung bewahrt die Release-Auswahl, deaktiviert jedoch – genau wie ein vollständiger Stopp – den automatischen Anwendungsstart. Sie fügt weder einen reinen Administrator-Ausführungspfad hinzu, noch gewährt sie einem Viewer Berechtigungen für Mutationen.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD für verschlüsselte Secrets.

| Methode | Wirkung |
| ------ | ------ |
| `get({key})` | Entschlüsseln und ein Secret lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte verborgen) |

Immer durch die Rolle `admin` geschützt.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisation (Service-zu-Service, im Cluster-Modus verwendet).

| Methode | Wirkung |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Sync-Daten abrufen |
| `issueAlertDrill()` | Einen markierten Test-Vorfall auf dem Worker für den authentifizierten Controller einreihen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket auslesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Synchronisationsstatus |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; Admin- oder Service-Identität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen Payload-gebundene Datenbankbelege abschließen (nur Service-Identität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` kann einen abgerufenen Batch bestätigen oder historische Nachweise abschließen. Administratoren prüfen und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Die Inspektion ist der Standardmodus. Übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Console-Leserollen sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktionsreplikation nutzt die authentifizierte Mesh-Verbindung des Masters, um `drainBuffer`-Batches von jedem Slave abzurufen. Der Master übernimmt einen Batch, bevor er `ackDrained` aufruft; ausstehende Einträge bleiben bis zur Bestätigung für erneute Versuche verfügbar. Abgelehnte Einträge bleiben ausstehend. Dauerhaft verworfene Einträge werden als Fehler protokolliert und explizit bestätigt.

Prüfen Sie bei der Diagnose der Replikation ausstehende Einträge, die letzte Bestätigung, die Node-Erreichbarkeit und die Mesh-Logs. Ein nicht verfügbarer Messwert bedeutet unbekannt, nicht einen leeren Rückstand.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Wirkung |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | Host-CPU, Speicher, Mounts, externe Schnittstellen, Container und laufender Daemon. Ein frischer Lesevorgang wartet auf eine einzelne gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist. |

Die Webapp verwendet dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` gibt Relay-Statistiken an autorisierte Leser und Maschinen-Peers auf dem Master zurück. Worker nutzen das authentifizierte `OmnitronSync`-Protokoll für die Log- und Metrikreplikation. Ein Controller bestätigt übernommene Daten. Siehe [Replikationsnachweise](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und eigenständige Daemons melden ihre Teilnahme. Ein registrierter Controller meldet zusätzlich seinen PostgreSQL-Lease.

| Methode | Wirkung |
| --- | --- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Lease-Aktualität, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokal herabstufen und die Epoche dieses Controllers freigeben |
| `isLeader()` | Ob dieser Node einen bestätigten aktuellen Lease hält |

Alle Lesevorgänge erfordern viewer/operator/admin oder eine Control-Plane-Service-Identität. Die Herabstufung erfordert einen Administrator. Die früheren anonymen Vote- und Heartbeat-Methoden wurden entfernt. Eine Lease-Beobachtung stellt keine Schranke für Remote-Auswirkungen dar; siehe [Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Erfassung und Abfrage verteilter Traces.

| Methode | Wirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einen einzelnen Span übermitteln |
| `ingestBatch({spans})` | Mehrere übermitteln |
| `getTrace({traceId})` | Einen Trace abrufen |
| `queryTraces(filter)` | Nach Service / Dauer / Status / Zeitraum filtern |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Zusammenfassung der Authentifizierungsrollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigung |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Schreibgeschützte Inspektion |
| `operator`  | `operator`, `admin`                | Lebenszyklus + Skalierung |
| `admin`     | nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Herunterfahren, Secrets, Rollenänderungen |
| anonym      | jeder mit Socket-Zugriff           | `ping` und öffentliche Anmelde-/Sitzungs-Endpunkte |

Methoden desselben Service können sich in der Rolle unterscheiden:
- `OmnitronAuth.signIn` ist anonym; `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten Aufrufer (`@Public({ auth: true })`) und arbeitet auf der eigenen Identität des Aufrufers – nicht auf Administratoren beschränkt.
- `OmnitronProject.listProjects` erfordert Viewer; `OmnitronProject.startStack` erfordert Operator; `OmnitronProject.deleteStack` erfordert Admin.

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

Wenn ein versiegeltes Bootstrap-Artefakt Anfragen auf einem verschobenen Port-Offset
entgegennehmen muss, während Hintergrundaufgaben mit Seiteneffekten bis zur expliziten
Verifizierung zurückgestellt werden, exportieren Sie dessen Definition mit `defineRequestOnly(input, spec)` aus
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Dies
filtert reine Hintergrundmodule ohne Listener-Ports oder exponierte Topologie heraus,
wendet `spec.portOffset` an und versiegelt Lifecycle-Hooks, sodass Metadaten-Reader und
gewöhnliche Prozesseigentümer zurückgestellte Worker nicht versehentlich starten können.

## Anti-Patterns {#anti-patterns}

- **Aufrufen mutierender Methoden über die öffentliche TCP-Ebene ohne
  RBAC.** Methoden auf Operator-Ebene ändern den App-Zustand — stellen Sie diese
  nur hinter einer geeigneten Authentifizierung bereit.
- **Langlaufende Aufrufe über RPC.** Einige Methoden (Deployment, Backup-Wiederherstellung)
  können Minuten dauern — bevorzugen Sie Fire-and-Forget-Muster
  (Ausführung starten; Status abfragen) gegenüber einem lange offen gehaltenen RPC.
- **Senden unauthentifizierter Telemetrie an den Daemon.** Verwaltete Worker behalten Replikationseinträge in ihrer Outbox. Überwachen Sie die Zustellung über den registrierten Node und dessen Persistenzquittungen.
- **Behandeln von `OmnitronSync` als öffentliche API.** Es handelt sich um interne
  Daemon-zu-Daemon-Kommunikation. Die Struktur kann sich zwischen Releases ohne
  Vorankündigung ändern.

## Release- und Audit-Services {#release-and-audit-services}

`OmnitronRelease` bietet `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` und
`deployments`. Operatoren können `previewTests` verwenden, um eine Testauswahl für die
angeforderte Projekt-Revision vor dem Start eines Builds zu prüfen. Build-Ausführung und Artefaktzustand sind von der
Deployment-Historie getrennt. Den Workflow finden Sie unter [Releases und Verifizierung](./releases.md).

`OmnitronAudit` stellt `available` und `list` bereit, die beide auf Administratoren beschränkt sind.
Prüfen Sie die Verfügbarkeit, bevor Sie ein leeres Ergebnis als Beleg dafür interpretieren, dass keine
Operation stattgefunden hat. Das Audit-Protokoll zeichnet auf, wer Änderungen an der Control Plane
angefordert hat und welches Ergebnis diese hatten.

## Console-Verwaltung und SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Informationen zu Transaktionen, Audit und Widerruf finden Sie unter [Console-Zugriff](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Informationen zu Eigentümerschaft, Host-Verifizierung und begrenztem binärem I/O finden Sie unter [SSH-Workspace](./terminal.md). Beide Services sind auf einem Master registriert; es handelt sich nicht um APIs zur Benutzerverwaltung von Anwendungen.


## Datei-Workspace-Services {#file-workspace-services}

| Datei | Service-ID | Methoden | Rollenbeschränkung |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | Authentifizierte Mesh-Service-Identität |

`OmnitronFiles` ist die reine Master-Administrator-API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf validiert die menschliche Autorisierung erneut; Mutationen und Lesezugriffe auf Inhalte erfordern eine Audit-Absicht (Audit Intent).

`OmnitronFileNode.invoke` läuft auf jedem Node und akzeptiert das typisierte v1-Dateiprotokoll ausschließlich für authentifizierte Control-Plane-Service-Peers. Es implementiert OS-Zugriff, privates Staging und dauerhafte Schreibquittungen. Es ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe [Datei-Workspace](./files.md).


Die empfängerseitigen Stopp-, Fortsetzungs-, Routing- und Übergabeoperationen in `OmnitronProject` akzeptieren ausschließlich authentifizierte Maschinen-Anmeldeinformationen.
`stopStack` und `resumeInstalledStack` koordinieren diese im Auftrag eines Operators.
Nodes prüfen Eigentümerschaft und Zulassung, bevor sie einen Effekt anwenden. Ihre dauerhaften
Quittungen stehen dem Controller nach einer Transportunterbrechung zur Verfügung.

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der Service `OmnitronDaemon` + Authentifizierungsmodell
- [Architektur](./architecture.md) — wo diese Services ausgeführt werden
- [CLI](./cli.md) — die meisten Befehle bilden direkt auf eine Methode hier ab
- [Console](./console.md) — die Webapp verwendet dieselben Services
