---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Service-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service — Namen, Methoden, Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# Service-Referenz {#services-reference}

Unten finden Sie die Service-ID und die Anzahl der öffentlichen Methoden für den [indexierten Quellcode](../reference/api-index.mdx). Rollen, Transportbeschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um eine Flow-Übertragung zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite erneut vom Stammverzeichnis des Website-Repositorys aus und ersetzen Sie dabei den Beispielpfad
durch Ihren separat bezogenen Omni-Quellcode-Checkout:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Die Prüfung liest jede Service-Klasse und ihre eigenen `@Public`-Methoden aus dem Daemon und dem importierten Titan-Health-Service aus und vergleicht sie anschließend mit der Tabelle. Siehe die
[Anleitung zum Quellcode-Checkout](../community/contributing.md#work-on-the-documentation).

## Schnellübersicht {#quick-index}

| Datei | Service-ID (Netron) | Methoden | Rollenfreigabe (typisch) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | Control-Plane-Lesezugriff (Status); lokaler Unix-Admin (Control-Adresse und Console-Veröffentlichung) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | Viewer (effektive Berechtigungen) + Admin (Konten) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | Viewer (Lesen + eigene Lesebestätigungen) + Operator (Änderungen) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | Admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | gemischt (5 allowAnonymous; 2 authentifiziert) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | Viewer (Lesen) + Admin (Änderungen) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | Viewer (Verlauf) + Operator (Deployment/Rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | Viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | Viewer (Abonnieren, Abbestellen, Statistiken) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer-Lesezugriffe und Operator-Bestandsänderungen |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operators erstellen Graphen-Vorschauen und reichen Raumvorschläge ein. Administratoren verwalten Aktivierungen, Zustellungen und Lesebestätigungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator bereitet vor, lädt ein, widerruft, liefert aus und prüft die Empfangsbestätigung des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Transferzulassung für Peer-Probe und Empfangsbestätigung. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | Viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer-Bestand, Operator-Containersteuerung, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | Admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | Viewer für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer-Bestand, Operator-Bundle-Operationen, Admin-Reparaturen, Übungen und Systemübergänge |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft ihre registrierte Identität, Signatur oder zeremonienspezifischen Nachweis. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer liest und prüft, Operator startet/stoppt, Administrator verwaltet Registrierungen, lokale Gateway-Reloads, geprüfte additive PostgreSQL-Migrationen und das Empfängerprotokoll für Maschinen-Zugangsdaten |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer-Bestand, Operator-Testvorschau, Logs, Build und Attestierung, Admin-Bereinigung und Überschreibungen |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanz-Administrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator-Raumaktionen, turn-bezogene Tools und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | Admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Control-Plane-Lesezugriffe, eingeschränkte Reparatur- und rein maschinelle Übungsoperationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | Viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | Viewer (Lesen); Operator/Admin (Ingestion) |

Die Cluster-Teilnahme wird auf Controllern, Workern und eigenständigen Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollenfreigabe |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authentifizierte Lesezugriffe und Herabstufung durch den Administrator |

Sowie der Kern-Supervisor:

| Datei | Service-ID | Methoden | Rollenfreigabe |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt — siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metrik-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollenfreigabe |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer-/Control-Plane-Lesezugriffe (einschließlich `getStorageStatus`); Operator/Control-Plane `flush`; Admin `cleanup` und `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentliches `live` und `ready`, 5 Detailmethoden erfordern Control-Plane-Lesezugriff |

`OmnitronMetrics` erfordert für jede Methode eine Autorisierung. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon für eine nicht authentifizierte Verbindung freigibt. Eine beobachtete Freigabe wird als `auth.anonymous-surface` gemeldet.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden die PascalCase-Form `Omnitron<Subsystem>` ohne
Versionssuffix. `Health@1.0.0` bildet die Ausnahme und wird nicht
umbenannt: Die ID ist Netrons eigene versionierte Form, die von
`@omnitron-dev/titan-health` für jede Anwendung deklariert wird, die das
Modul importiert, sodass Omnitron sie nicht ändern kann. Fragen Sie sie
einschließlich des Suffixes ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn ein `query_interface` fehlschlägt, protokolliert der Daemon die ihm bekannten IDs.
Diese Liste ist eine **Obermenge** dieser Seite: Verwaltete Anwendungen registrieren
ihre eigenen Services in derselben Netron-Registry. Eine Anwendung kann
`TransformWorker` neben den eigenen Services des Daemons registrieren.
Ein Name in dieser Liste ist kein Nachweis für einen Daemon-Service, und sein Fehlen
auf dieser Seite ist kein Hinweis auf eine Lücke.

Fragen Sie Services über den Standard-Schnittstellenmechanismus von Netron ab:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Die CLI und die Webanwendung tun genau das unter der Haube. Typisierte Client-
Schnittstellen werden über den Subpfad `@omnitron-dev/omnitron/dto/services`
veröffentlicht (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); andere Services können
untypisiert über `queryInterface(serviceId)` abgefragt werden.

## Zusammenfassung nach Service {#per-service-summary}

Jeder Unterabschnitt führt die Methoden auf, die Sie direkt aufrufen können. Vollständige
Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts`
sowie in den dort importierten Typen unter `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alarmregeln + Zustellung für vom Operator definierte Schwellenwerte (Metrik
überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Wirkung |
| ------ | ------ |
| `getRules()` | Alle Alarmregeln |
| `createRule(...)` | Neue Regel definieren |
| `updateRule({id, expectedRevision?, ...})` | Regel aktualisieren (optionales `expectedRevision` schützt vor gleichzeitigen Bearbeitungen) |
| `deleteRule({id, expectedRevision?})` | Regel entfernen (`AlertRuleTarget` mit optionalem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alarmereignisse |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Als bestätigt markieren |
| `getActiveAlerts({limit?, inboxFor?})` | Derzeit aktive, ungelöste Alarme (`inboxFor` übergeben, um den Lesestatus pro Benutzer zu projizieren) |
| `markNotificationsRead({inboxFor, ids})` | Lesebestätigungen für den Alarm-Posteingang pro Benutzer speichern (`viewer`+) |
| `getSummary()` | Aggregierte Zählwerte (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Sitzungsverwaltung, JWT-Ausstellung.

| Methode | Wirkung |
| ------ | ------ |
| `signIn(credentials)` | Sitzung starten; gibt JWT + Sitzungs-ID zurück |
| `validateToken({token})` | JWT überprüfen; gibt Claims zurück |
| `validateSession({sessionId})` | Sitzungs-ID überprüfen |
| `refreshSession({sessionId})` | Sitzungsablauf verlängern |
| `signOut({sessionId})` | Sitzung beenden |
| `getActiveSessions()` | Eigene aktive Sitzungen des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Passwortänderung im Self-Service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` sind alle `allowAnonymous` (die Sitzungs-ID bzw. das Token dient als
Berechtigungsnachweis). `getActiveSessions` und `changePassword` sind
`@Public({ auth: true })` — jeder authentifizierte Aufrufer arbeitet dabei
auf seiner eigenen Identität (keine Admin-Freigabe erforderlich).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Datenbanksicherung, Wiederherstellung, Zeitplanung.

| Methode | Wirkung |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Einmaliges Backup einer Datenbank |
| `createArtifactBackup({project, stack, kind, bucket?})` | Sichert `storage-objects` (expliziter Bucket) oder `tor-keys` eines Stacks |
| `createAllBackups(...)` | Jede registrierte Datenbank sichern |
| `createFullBackup(...)` | Vollständiges Backup einschließlich Nicht-Datenbank-Zustand |
| `listBackups({database?})` | Verfügbare Backups auflisten |
| `restoreBackup({backupId, operationId?})` | Aus einem Backup wiederherstellen |
| `deleteBackup({backupId})` | Backup-Datei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan lesen |
| `listSchedules()` | Jeden konfigurierten Zeitplan auflisten |
| `getBackupStatus()` | Effektives Datenbank-Transferbudget, Zeitplanergebnisse, nächste Ausführungen und Stack-Abdeckung |
| `removeSchedule({database})` | Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Wiederherstellungsbelege, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Aufbewahrten Operationsbeleg lesen oder `null`, falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch genau der geprüften Operationsrevision anfordern |
| `reconcileOperation({id, revision})` | Aufbewahrte Ausführungsnachweise prüfen, nachdem die Backend-Zuständigkeit verloren ging; führt den Effekt niemals erneut aus |
| `acknowledgeUnknownBackup({id, revision, reason})` | Entscheidung eines Administrators protokollieren, ein neues Backup zuzulassen, während das unbekannte Ergebnis und die Wiederherstellungsbeschränkung erhalten bleiben; verfügbar ab 0.4.13 |

Gesteuert durch `omnitron backup`-Befehle. Lesezugriffe (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern
`viewer`; jede Änderung erfordert `admin`.

Eine Operations-ID identifiziert genau einen Versuch;
ihre Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie vor einem Abbruch
oder einem Abgleich den neuesten Beleg: Eine geänderte Revision wird abgelehnt. Ein Abbruch
kann `cancelling` oder `unknown` zurückgeben, solange der Abschluss unbestätigt ist, und macht
Datenbank-Schreibvorgänge, die bereits durch eine Wiederherstellung angewendet wurden, nicht rückgängig. Der Abgleich prüft die
aufgezeichnete Ausführungsressource; er kann keinen Erfolg aus einem fehlenden Prozess ableiten und
keine unbestätigte Operation erneut abspielen. Die administrative Prüfung protokolliert den authentifizierten Akteur
und die genaue Revision; sie zertifiziert kein Archiv und stoppt keinen Executor. Siehe
[Prüfung unbekannter Backups](./cli.md#backup-unknown-review) für die Online-/Offline-Zulassung
und die Anforderung an eine kompatible Runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf ältere Vorgangsdatensätze pro Anwendung.

| Methode | Auswirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Wird abgelehnt: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Wird vor jeder Änderung abgelehnt; wählen Sie das vorherige Release über den Stack-Workflow aus |
| `getHistory({app?, limit?})` | Beibehaltene ältere Vorgangsdatensätze; Labels sind kein Artefaktnachweis |
| `listDeployableApps()` | Leere Liste: Es ist kein Artefakt-Executor pro Anwendung installiert |

Historische Strategie-Labels werden als protokollierte Anfragen beibehalten und stellen keinen Nachweis eines implementierten Rollouts dar.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH hinweg.

| Methode | Auswirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker scannen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH scannen |
| `scanAll()` | Kombinierter Scan |

Wird von `omnitron discover` verwendet.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Webanwendung abonniert hierüber
Live-UI-Aktualisierungen.

| Methode | Auswirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Einen Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das Abonnement beenden, das der aufrufenden Verbindung gehört |
| `getStats()` | Anzahl der Abonnenten |

Alle drei Methoden lassen Viewer zu. Die Veröffentlichung erfolgt intern im Daemon.

Typisierte Kanal-Konstanten und Event-Payloads werden aus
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

Node-übergreifende Flottenoperationen: Nodes registrieren, leeren (Drain), Rollen festlegen.

| Methode | Auswirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Nodes |
| `getNode({nodeId})` | Einen Node inspizieren |
| `getSummary()` | Aggregierter Zustand / Zählerstände |
| `registerNode(registration)` | Einen Node zur Flotte hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Einen Node hochstufen / herabstufen |
| `drainNode({nodeId})` | Workloads von einem Node abziehen |

Lesezugriffe (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`;
Änderungen (`registerNode`, `removeNode`, `setRole`, `drainNode`)
erfordern `operator`. Der Scheduler protokolliert die lokale Liveness gegen seine eigene Registrierung.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes — führt bei Bedarf HTTP- / TCP- / DB-Prüfungen aus.

| Methode | Auswirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App prüfen |
| `checkApps()` | Alle Apps prüfen |
| `checkInfrastructure()` | Postgres / Redis / usw. prüfen |
| `checkAll()` | Vollständiger Health-Bericht der Plattform |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventar der provisionierten Infrastruktur, Container-Steuerung und host-eigener Ingress.

| Methode | Auswirkung |
| ------ | ------ |
| `getState()` | Vollständiger Infrastrukturzustand (Container, Env, Netzwerke) |
| `listContainers()` | Alle verwalteten Container |
| `getConnectionInfo({service})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Dienst |
| `getContainerLogs({container, tail?})` | Die letzten Logs eines Containers abrufen |
| `startContainer({container, expectedContainerId?})` | Einen verwalteten Container starten (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Einen verwalteten Container stoppen (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Einen verwalteten Container entfernen (`ManagedContainerTarget`) |
| `reviewStack` | Eine bestehende Stack-Infrastruktur zur Aufbewahrung prüfen, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Logs oder Zugangsdaten auszulesen |
| `selectGatewayModule` | Das geprüfte Lua-Modul auf einem beibehaltenen Gateway während des Empfänger-Stopps verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Eigentümerschaft konfigurieren oder konfigurierten/beobachteten Zustand auslesen |
| `checkHostIngress` / `validateHostIngress` | Die vorgeschlagene Änderung prüfen und Publikationseingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Den Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Einen Eigentümer wiederherstellen oder eine Übernahme anhand der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Eine unterbrochene Ingress-Veröffentlichung wiederherstellen |

Viewer können das Inventar und Logs lesen. Das Starten, Stoppen und Entfernen von Containern
erfordert einen Operator oder Administrator. Verbindungsdetails, Provisionierung, Host-Inspektion
und Gateway-Auswahl lassen Operatoren, Administratoren und authentifizierte
Maschinen zu. Ingress-Konfiguration, Rollback einer Übernahme und Wiederherstellung erfordern `admin`
oder `service_role`. Ein Dienst-Credential gewährt nur die Methoden, die es zulassen.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes-Integration.

| Methode | Auswirkung |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pods auflisten |
| `getPod({name, namespace?})` | Einen Pod abrufen |
| `deletePod({name, namespace?})` | Pod löschen |
| `getPodLogs({name, namespace?, tail?})` | Letzte Logs abrufen |
| `listDeployments({namespace?})` | Deployments auflisten |
| `scaleDeployment({name, replicas, namespace?})` | Skalieren |
| `restartDeployment({name, namespace?})` | Rolling Restart |
| `listServices({namespace?})` | Services auflisten |
| `execInPod({pod, command, namespace?})` | Befehl im Pod ausführen |

Gesteuert durch `omnitron k8s ...`. Jede Methode erfordert `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log-Abfrage + Streaming.

| Methode | Auswirkung |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logs filtern |
| `getLogStats()` | Log-Größen- und Rotationsstatistiken pro App |
| `getIngestionStats()` | Aufgenommene / verworfene Gesamtwerte und Puffertiefe |
| `streamLogs({app?, level?, search?, tail?, since?})` | Letzte `tail` Einträge, älteste zuerst (Standard 100) |
| `readLocalLaunchLogs({app, ...})` | Lokale stdout/stderr-Startdateien lesen (`service_role`) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der
Volltextfilter `search` heißt, nicht `grep`, und dass `streamLogs` ein
Polling ist — es gibt eine Seite zurück, die am aktuellen Zeitpunkt endet, und hält keine
Subscription offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um eine registrierte Maschine zu prüfen, deren Zustandsverlauf zu inspizieren oder deren Software zu verwalten. Die Reihenfolge der Vorgänge finden Sie unter [Linux-Bereitstellung und -Wiederherstellung](./cluster.md#linux-system-delivery).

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

Enthält die Uptime-Bar-Mechanik, welche die Webanwendung nutzt, um
grüne/gelbe/rote Verfügbarkeitsbalken zu zeichnen.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Ab Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` sowie stabile, vom Aufrufer generierte Run-IDs einen einheitlichen dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Dienstgrenze erneut validiert. Mutationen müssen vor dem Wirksamwerden eine Audit-Absicht protokollieren.

| Methode | Auswirkung |
| ------ | ------ |
| `createPipeline(definition)` | Eine Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen, wobei ID und Ausführungsverlauf erhalten bleiben |
| `getPipeline({id})` | Eine Pipeline, deren Revision und die Fähigkeit zur bedingten Aktualisierung auslesen |
| `listPipelines()` | Alle registrierten Definitionen auflisten |
| `listWorkspace({project, stack?, limit?})` | Die Definitionen und historischen Ausführungszusammenfassungen für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Ziele und Ausführungen verwenden die bei der Zulassung protokollierten Ziele. |
| `deletePipeline({id})` | Eine Pipeline entfernen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage persistieren, ohne sie auszuführen |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder ihren vorhandenen Beleg wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, abgeschlossene Arbeit bewahren und unsichere Effekte blockieren |
| `reconcileRun({runId})` | Remote-Startbelege ohne Dispatch inspizieren und dabei Zielkonvergenz oder unbekanntes Ergebnis festhalten |
| `executePipeline({runId, id, expectedRevision, params?})` | Über denselben stabilen Run-ID-Vertrag vorbereiten und starten |
| `cancelRun({runId})` | Abbruch anfordern und die eigene Ausführung abwarten |
| `getRunStatus({runId})` | Eine Ausführung mit begrenzter Ausgabe und Diagnose pro Schritt |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; schließt Schrittausgabe und Parameter aus |
| `inspectPhysicalRestore({project, stack, ...})` | Eine physische PostgreSQL-Wiederherstellungsübung und ihre protokollierten Nachweise inspizieren |

Siehe [Xec-Automatisierung](./automation.md) für Ausführungsgrenzen, Revisionsprüfung, Abbruch und Fehlerbehebung. Ein `kind: "release"`-Schritt trägt ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Producer-Artefakt-Identität und paketrelativen kompilierten Einstiegspunkt. Der verifizierte residente Eigentümer stellt die ausführbare Datei bereit. Pro Versuch gehaltene `PipelineReleaseExecution`-Datensätze trennen beobachtete Installations- und Eigentümernachweise von der gespeicherten Definition. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agent-Code.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist ausschließlich für Administratoren vorgesehen: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und persistiert den letzten erfolgreichen Snapshot. Es gibt `refreshed` sowie anwendungsbezogene `failures` zurück und behält bei einem Fehler die vorherigen Metadaten bei. Die Viewer-Operationen `getTopology` und `getTopologyWorkspace` melden Deklarationsquelle, Erfassungszeitpunkt und Abdeckungswarnungen, ohne Bootstrap-Code zu importieren. Siehe [Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite Viewer-Operation. Sie vergleicht gespeicherte Archiv-Hashes und Byte-Anzahlen mit dem Release-Katalog, meldet geänderte installierte Einstiegspunkte sowie Framework-Build-Metadaten und erstellt niemals Start-Quittungen (Launch Receipts). Ihr Node-Gegenstück `OmnitronDaemon.inspectInstalledArtifacts({ names })` akzeptiert kanonische Owner-Inventarschlüssel und lässt sowohl menschliche Leser als auch authentifizierte Cluster-Dienstidentitäten zu. Beide Operationen sind schreibgeschützt, begrenzt und nicht Teil des Status-Pollings. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine Viewer-Operation. Sie gibt mit Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und eine explizit nicht verifizierte Abdeckung zurück, ohne Provisionierung durchzuführen oder Anwendungs-Bootstraps zu importieren. Importierte Konfigurationsnamen werden auf denselben Runtime-Scope aufgelöst wie beim Start; der Bericht behält die öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine laufende Inspektion. Siehe [Einsatzbereitschaft vor dem Start](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Konto-Operationen, Infrastruktur-Eigentümerschaft und Knoten-spezifische Lifecycle-Quittungen bereit.

| Methodenkategorie | Methoden |
| ----------------- | -------- |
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
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
ist ausschließlich für Administratoren vorgesehen. Ohne `review` erstellt es eine
Vorschau eines lokalen Working-Tree-Gateway-Reloads für eine einzelne `lua/*.lua`-Änderung
zwischen zwei unterschiedlichen 40-stelligen Git-Commits gegen den eingehängten
Checkout und den beibehaltenen Container (`operation: 'reload'` oder `'adopt'`).
Durch Übergabe von `retainedStop` (der kleingeschriebenen v4-UUID des aktuell
abgeschlossenen `--keep-infrastructure`-Stopps auf einem deaktivierten lokalen Stack)
wird ein Cold-Checkout-Gateway geprüft, ohne Anwendungen zu starten (`savedStart: null`,
`launch: 'separate-review-required'`). Die Übergabe des zurückgegebenen 64-stelligen
SHA-256-`review`-Digests wendet exakt diesen Übergang an und protokolliert im Audit
`project.infrastructure.reload-gateway` (einschließlich `retainedStop`, sofern vorhanden),
ohne lokale Pfade, Dateiinhalte oder Worker-Beobachtungen aufzuzeichnen.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide nur für Administratoren)
koordinieren die geprüfte Wiederherstellung nach einem abgelehnten direkten Gateway-Upload.
`reviewGatewayPreparation` überprüft beide installierten Anwendungsbäume, den direkten
Selektor, die bereitgestellte Generation und die Ablehnungsnachweise unter einem Host-Lease
und gibt `{ gatewayReview }` zurück. Die Übergabe von `gatewayReview` an
`retryPublishedApplications` führt einen einzelnen rein statischen Wiederholungsversuch
durch, ohne Anwendungen neu zu installieren, den Selektor zu ändern oder das Gateway neu
zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort unter Beibehaltung
des Projektnamens, der Registrierungshistorie, der Einstellungen für aktivierte Stacks und
des Workspace-Namespace. Der Verzeichnis-Basename ist keine Umbenennungsanfrage. Stoppen Sie
laufende/startende Stacks, bevor Sie ein Projekt in ein anderes Release-Verzeichnis
verschieben. Die Konfiguration wird beim nächsten Start aus dem neuen Pfad neu geladen.
Ein abgelehnter Pfad lässt die Registrierung unverändert. Verwenden Sie für Updates ein
unveränderliches Release-Verzeichnis; ein veränderlicher `current`-Symlink kann andernfalls
dazu führen, dass Prozessdefinitionen und installierte Paketidentitäten voneinander abweichen.

Rollen: Alle Lesezugriffe (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern
`viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`; Projekt-CRUD
(`addProject`, `updateProject`, `removeProject`) sowie Stack-CRUD
(`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) erfordern ebenfalls `admin`. Sie persistieren die Ziel-Intention,
keine ausführbare Deployment-Konfiguration. Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und
`stopStack({ project, stack, review?, keepInfrastructure? })` teilen denselben strikten
booleschen Modus. Wird der Parameter weggelassen oder auf `false` gesetzt, werden die
Container des Stacks nach dem Stoppen der Anwendungen entfernt; `true` behält die
Container sowie deren Eigentümerschaft bei. Zeichenketten, Zahlen und `null` sind ungültig.
Der Modus ist Teil des Review-Digests, des Node-Plans und der signierten Cluster-Erlaubnis;
ein Wechsel macht das Review ungültig. Eine bestätigte Aufbewahrungsquittung verzeichnet
`keepInfrastructure: true`, `keptContainers` und eine leere `removedContainers`-Liste.
Das öffentliche Feld `stopOperation.keepInfrastructure` überträgt den gewählten Modus über
Seiten- und Backend-Neuladevorgänge hinweg. Die Beibehaltung bewahrt die Release-Auswahl,
deaktiviert jedoch wie ein vollständiger Stopp den automatischen Anwendungsstart. Sie fügt
weder einen reinen Administrator-Ausführungspfad hinzu noch gewährt sie einem Viewer
Berechtigungen für Mutationen.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Verschlüsseltes Secret-CRUD.

| Methode | Wirkung |
| ------- | ------- |
| `get({key})` | Entschlüsseln und eines lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte verborgen) |
| `generate({key, bytes?, encoding?})` | Ein zufälliges Secret generieren und speichern, ohne seinen Klartext zurückzugeben |
| `copy({from, to})` | Ein Secret zwischen Vault-Schlüsseln kopieren, ohne seinen Klartext offenzulegen |

Immer durch die Rolle `admin` geschützt.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisation (Service-to-Service, verwendet im
Cluster-Modus).

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Synchronisationsdaten abrufen |
| `issueAlertDrill()` | Einen markierten Testvorfall auf dem Worker für den authentifizierten Controller in die Warteschlange stellen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket lesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Synchronisationsstatus |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; Admin- oder Service-Identität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen Payload-gebundene Datenbankbeweise abgleichen (nur Service-Identität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` kann einen abgerufenen Batch bestätigen oder historische Nachweise abgleichen. Administratoren inspizieren und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Die Inspektion ist der Standard. Übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Console-Leserollen sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktionsreplikation nutzt die authentifizierte Mesh-Verbindung des Masters, um
`drainBuffer`-Batches von jedem Slave abzurufen. Der Master nimmt einen Batch auf, bevor er
`ackDrained` aufruft; ausstehende Einträge bleiben bis zur Bestätigung für erneute Versuche
verfügbar. Abgelehnte Einträge bleiben ausstehend. Dauerhaft verworfene Einträge werden als
Fehler protokolliert und explizit bestätigt.

Überprüfen Sie bei der Diagnose der Replikation ausstehende Einträge, die letzte
Bestätigung, die Node-Erreichbarkeit und die Mesh-Protokolle. Ein nicht verfügbarer
Messwert ist unbekannt und kein leerer Rückstand.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Wirkung |
| ------- | ------- |
| `getSnapshot({ fresh? }?)` | Host-CPU, Arbeitsspeicher, Mounts, externe Schnittstellen, Container und laufender Daemon. Ein frischer Lesevorgang wartet auf eine gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist. |

Die Webapp verwendet dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Methode | Rolle | Wirkung |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Relay-Statistiken für autorisierte Leser und Maschinen-Peers auf dem Master |
| `previewReset({ scope })` | `admin` | Vorschau der betroffenen Tabellengrößen (`TelemetryResetPreview`) und Ausstellung einer einmalig verwendbaren Review-UUID mit 2 Minuten Gültigkeit |
| `resetHistory({ scope, review })` | `admin` | Gebundene Review prüfen, die ausgewählte(n) Tabelle(n) leeren (`TRUNCATE`) und den `telemetry.reset`-Audit-Beleg in einer Transaktion festschreiben (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Den festgeschriebenen `TelemetryResetResult` (oder `null`) nach einer verloren gegangenen Bestätigungsantwort nachschlagen |

Worker nutzen das authentifizierte `OmnitronSync`-Protokoll für die Replikation von Logs und Metriken; ein Controller bestätigt festgeschriebene Daten (siehe
[Replikationsnachweise](./cluster.md)).

Die Zurücksetzungsoperationen erfordern einen PostgreSQL-Controller mit aktiviertem Audit-Speicher
(Worker/Slaves und reine SQLite-Daemons lehnen sie ab). Jede Review ist an
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) des Aufrufers sowie an die
Datenbank-/Tabellenidentität (`oid` und `pg_relation_filenode`) gebunden, läuft nach 120
Sekunden ab und wird vor Beginn der Datenbankausführung verbraucht.

Gemeinsame DTOs und Runtime-Type-Guards werden aus
`@omnitron-dev/omnitron/dto/services` exportiert: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` und `isTelemetryResetResult`.
Siehe [`omnitron telemetry reset`](./cli.md#telemetry-reset) und
[Telemetrieverlauf zurücksetzen](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und eigenständige Daemons melden ihre Teilnahme. Ein registrierter Controller meldet zusätzlich seine PostgreSQL-Lease.

| Methode | Wirkung |
| --- | --- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Lease-Aktualität, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokal herabstufen und die Epoche dieses Controllers freigeben |
| `isLeader()` | Ob dieser Node eine bestätigte frische Lease hält |

Alle Lesezugriffe erfordern viewer/operator/admin oder eine Control-Plane-Service-Identität.
Ein Step-down erfordert einen Administrator. Die früheren
anonymen Vote- und Heartbeat-Methoden wurden entfernt. Eine Lease-Beobachtung ist
kein Fence für Remote-Effekte; siehe [Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Verteilte Trace-Erfassung + -Abfrage.

| Methode | Wirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einen einzelnen Span übermitteln |
| `ingestBatch({spans})` | Mehrere Spans übermitteln |
| `getTrace({traceId})` | Einen Trace abrufen |
| `queryTraces(filter)` | Filtern nach Service / Operation / Dauer / Tags / Zeitraum |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Zusammenfassung der Authentifizierungsrollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigung |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Nur lesende Inspektion |
| `operator`  | `operator`, `admin`                | Lifecycle + Skalierung |
| `admin`     | nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Shutdown, Secrets, Rollenänderungen |
| anonym      | alle mit Socket-Zugriff            | `ping` sowie öffentliche Anmelde-/Session-Endpunkte |

Methoden desselben Services können sich in der Rolle unterscheiden:
- `OmnitronAuth.signIn` ist anonym;
  `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten Aufrufer
  (`@Public({ auth: true })`), arbeitet auf der eigenen Identität des Aufrufers
  — und ist nicht auf Admins beschränkt.
- `OmnitronProject.listProjects` ist `viewer`;
  `OmnitronProject.startStack` ist `operator`; `OmnitronProject.deleteStack`
  ist `admin`.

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

Derselbe Code funktioniert gegen einen Remote-Daemon durch Austauschen der URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exportiert außerdem gemeinsame
Control-Plane-Helfer, darunter `isLostRpcAcknowledgement` (zur Unterscheidung zwischen
mehrdeutigem Transportverlust und bestätigter RPC-Ablehnung), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` und
`projectStarterOptions`.

### Request-only-Bootstrap-Deklarationen — `defineRequestOnly` {#define-request-only}

Wenn ein versiegeltes Bootstrap-Artefakt Requests auf einem verschobenen Port-Offset
entgegennehmen muss, während Hintergrund-Tasks mit Seiteneffekten bis zur expliziten
Verifizierung zurückgestellt werden, exportieren Sie seine Definition mit `defineRequestOnly(input, spec)` aus
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Sie
filtert reine Hintergrund-Module ohne Listener-Ports oder exponierte Topologie heraus,
wendet `spec.portOffset` an und versiegelt Lifecycle-Hooks, sodass Metadaten-Leser und
reguläre Prozessbesitzer zurückgestellte Worker nicht versehentlich starten können.

## Anti-Patterns {#anti-patterns}

- **Aufrufen mutierender Methoden über die öffentliche TCP-Plane ohne
  RBAC.** Methoden auf Operator-Ebene ändern den Anwendungszustand — exponieren Sie sie nur
  hinter geeigneter Authentifizierung.
- **Langlaufende Aufrufe über RPC.** Einige Methoden (Deployment, Backup-Wiederherstellung)
  können mehrere Minuten dauern — bevorzugen Sie Fire-and-Forget-Muster
  (Lauf starten; Status pollen) gegenüber einem lange gehaltenen RPC.
- **Senden unauthentifizierter Telemetrie an den Daemon.** Verwaltete Worker behalten Replikationseinträge in ihrer Outbox. Überwachen Sie die Zustellung über den registrierten Node und seine Persistenzbelege.
- **Behandlung von `OmnitronSync` als öffentliche API.** Es handelt sich um
  Daemon-zu-Daemon-Infrastruktur. Das Format kann sich zwischen Releases ohne
  Ankündigung ändern.

## Release- und Audit-Services {#release-and-audit-services}

`OmnitronRelease` bietet `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` und
`deployments`. Operatoren können `previewTests` verwenden, um eine Testauswahl bei der
angeforderten Projektrevision zu prüfen, bevor ein Build gestartet wird. Build-Ausführung und Artefaktzustand sind von der Deployment-Historie getrennt. Siehe [Releases und Verifizierung](./releases.md) für den Ablauf.

`OmnitronAudit` stellt `available` und `list` bereit, die beide auf Administratoren beschränkt sind.
Prüfen Sie `available`, bevor Sie ein leeres Ergebnis als Beweis dafür interpretieren, dass keine
Operation stattgefunden hat. Der Audit-Trail protokolliert, wer Control-Plane-Änderungen
angefordert hat, sowie deren Ergebnisse.

## Console-Verwaltung und SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Siehe [Console-Zugriff](./access.md) für Transaktionen, Audit und Widerruf.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Siehe [SSH-Workspace](./terminal.md) für Eigentümerschaft, Host-Verifizierung und begrenztes binäres I/O. Beide Services sind auf einem Master registriert; es handelt sich nicht um Anwendungs-APIs für die Benutzerverwaltung.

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


## File-Workspace-Services {#file-workspace-services}

| Datei | Service-ID | Methoden | Rollenbeschränkung |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | Admin + aktive menschliche Session / vertrauenswürdige lokale CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | authentifizierte Mesh-Service-Identität |

`OmnitronFiles` ist die reine Master-Administrator-API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf validiert die menschliche Autorität erneut; Mutationen und Inhaltslesevorgänge erfordern eine Audit-Absicht.

`OmnitronFileNode.invoke` läuft auf jedem Node und akzeptiert das typisierte v1-Dateiprotokoll ausschließlich für authentifizierte Control-Plane-Service-Peers. Es implementiert OS-Zugriff, privates Staging und dauerhafte Schreibbelege. Es ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe [File-Workspace](./files.md).


Die Empfänger-Operationen für Stoppen, Fortsetzen, Routing und Übergabe in `OmnitronProject` akzeptieren nur einen authentifizierten Maschinen-Credential.
`stopStack` und `resumeInstalledStack` koordinieren diese im Auftrag eines Operators.
Nodes prüfen Eigentümerschaft und Zulassung, bevor sie einen Effekt anwenden. Ihre dauerhaften
Belege stehen dem Controller nach einer Transportunterbrechung zur Verfügung.

`OmnitronProject` koordiniert außerdem geprüfte additive PostgreSQL-Migrationen
über sechs Methoden (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) und delegiert Writer-Fencing
sowie dauerhafte Ergebnispersistenz an den unabhängigen lokalen
Unix-Socket-Service `OmnitronPreservedDataOwner` des Empfängers (`serveMigrationDataOwner`
aus `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` stellt zusätzlich
`markNotificationsRead` (und `inboxFor` bei `notifications`) neben
`OmnitronAlerts.markNotificationsRead` bereit, um private Posteingangs-Lesebestätigungen
über Netron (`daemon.inbox_changed`) zu synchronisieren. Container-Mutationen auf
`OmnitronInfra` akzeptieren `ManagedContainerTarget` (`expectedContainerId`), sodass eine
veraltete Aktion nicht auf einen neu erstellten Container wirken kann. Siehe
[Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der `OmnitronDaemon`-Service + Authentifizierungsmodell
- [Architektur](./architecture.md) — wo diese Services leben
- [CLI](./cli.md) — die meisten Befehle entsprechen direkt einer Methode hier
- [Console](./console.md) — die Webapp nutzt dieselben Services
