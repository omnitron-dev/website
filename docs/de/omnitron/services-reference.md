---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Service-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service — Namen, Methoden, Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Service-Referenz {#services-reference}

Schlagen Sie die Service-ID und die Anzahl der öffentlichen Methoden für den [indizierten Quellcode](../reference/api-index.mdx) unten nach. Rollen, Transporteinschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um einen Flow-Transfer zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite erneut vom Stammverzeichnis des Website-Repositories aus und ersetzen Sie dabei den Beispielpfad
durch Ihren separat bezogenen Omni-Quellcode-Checkout:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Die Prüfung liest jede Service-Klasse und ihre eigenen `@Public`-Methoden aus dem Daemon sowie dem importierten Titan-Health-Service aus und vergleicht sie anschließend mit der Tabelle. Siehe die
[Anleitung zum Quellcode-Checkout](../community/contributing.md#work-on-the-documentation).

## Schnellübersicht {#quick-index}

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate (typisch) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | Lesezugriff auf der Control-Plane (Status); lokaler Unix-Admin (Steuerungsadresse und Console-Veröffentlichung) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | Viewer (effektive Berechtigungen) + Admin (Konten) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | Viewer (Lesen + eigene Lesebestätigungen) + Operator (Änderungen) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | Admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | gemischt (5 allowAnonymous; 2 authentifiziert) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | Viewer (Lesen) + Admin (Änderungen) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | Viewer (Verlauf) + Operator (Deploy/Rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | Viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | Viewer (Abonnieren, Abbestellen, Statistiken) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Lesezugriff für Viewer, Inventar & Platzierungssperren für Operator (`drainNode`/`resumeNode`), Offline-Release für Admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatoren erstellen Graph-Vorschauen und reichen Raumvorschläge ein. Administratoren verwalten Aktivierungen, Auslieferungen und Lesebestätigungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator bereitet vor, lädt ein, widerruft, liefert aus und prüft den Empfangsbeleg des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Transferzulassung für Peer-Probe und Empfangsbeleg. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | Viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventar- & Speicherbeobachtungen für Viewer, Containersteuerung für Operator, Speicherzulassung der Control-Plane, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | Admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | Viewer für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventar für Viewer, Bundle-Operationen für Operator, Reparatur, Übungen und Systemübergänge für Admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft ihre registrierte Identität, Signatur oder zeremoniespezifischen Nachweis. [Eigentümer-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Lesezugriffe und Prüfungen für Viewer, Start/Stopp für Operator, Verwaltung von Registrierungen, lokalen Gateway-Reloads, vorbereiteten Release-Migrationen, geprüften additiven PostgreSQL-Migrationen und des Empfängerprotokolls für Maschinen-Anmeldeinformationen für Administratoren |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventar für Viewer, Testvorschau, Logs, Build und Attestierung für Operator, Bereinigung und Überschreibungen für Admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanz-Administrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Raum-Aktionen für Operator, auf einen Turn begrenzte Werkzeuge und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | Admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lesezugriffe auf der Control-Plane, eingeschränkte Reparatur- und rein maschinelle Übungsoperationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | Viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | Viewer (Lesen); Operator/Admin (Ingestion) |

Die Cluster-Teilnahme wird auf Controllern, Workern und eigenständigen Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authentifizierte Lesezugriffe und Administrator-Step-Down |

Sowie der Kern-Supervisor:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt — siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metrik-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lesezugriffe für Viewer/Control-Plane (einschließlich `getStorageStatus`); `flush` für Operator/Control-Plane; `cleanup` und `evictApp` für Admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentliche Methoden `live` und `ready`, 5 detaillierte Methoden erfordern Lesezugriff auf der Control-Plane |

`OmnitronMetrics` erfordert eine Autorisierung für jede Methode. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon für eine nicht authentifizierte Verbindung freigibt. Eine beobachtete Freigabe wird als `auth.anonymous-surface` gemeldet.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden die PascalCase-Form `Omnitron<Subsystem>` ohne
Versionssuffix. `Health@1.0.0` bildet die Ausnahme und wird nicht
umbenannt: Die ID ist Netrons eigene versionierte Form, die von
`@omnitron-dev/titan-health` für jede Anwendung deklariert wird, die das
Modul importiert, sodass Omnitron sie nicht ändern kann. Fragen Sie sie inklusive Suffix
ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn ein `query_interface` fehlschlägt, protokolliert der Daemon die ihm bekannten IDs.
Diese Liste ist eine **Obermenge** dieser Seite: Verwaltete Anwendungen registrieren
ihre eigenen Services in derselben Netron-Registry. Eine Anwendung kann beispielsweise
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

Die CLI und die Webanwendung tun unter der Haube genau das. Typisierte Client-
Interfaces werden über den Subpath `@omnitron-dev/omnitron/dto/services`
veröffentlicht (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); andere Services können untypisiert
über `queryInterface(serviceId)` abgefragt werden.

## Übersicht nach Service {#per-service-summary}

Jeder Unterabschnitt listet die Methoden auf, die Sie direkt aufrufen können. Vollständige
Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts`
sowie in den dort importierten `src/shared/dto/`-Typen.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alarmregeln + Zustellung für vom Operator definierte Schwellenwerte (Metrik
überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Wirkung |
| ------ | ------ |
| `getRules()` | Alle Alarmregeln |
| `createRule(...)` | Eine neue Regel definieren |
| `updateRule({id, expectedRevision?, ...})` | Eine Regel patchen (optionales `expectedRevision` schützt vor gleichzeitigen Änderungen) |
| `deleteRule({id, expectedRevision?})` | Eine Regel entfernen (`AlertRuleTarget` mit optionalem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alarm-Events |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Als bestätigt markieren |
| `getActiveAlerts({limit?, inboxFor?})` | Aktuell aktive, ungelöste Alarme (`inboxFor` übergeben, um den benutzerspezifischen Lesestatus zu projizieren) |
| `markNotificationsRead({inboxFor, ids})` | Benutzerspezifische Lesebestätigungen für den Alarm-Posteingang speichern (`viewer`+) |
| `getSummary()` | Aggregierte Anzahlen (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Sitzungsverwaltung, JWT-Ausstellung.

| Methode | Wirkung |
| ------ | ------ |
| `signIn(credentials)` | Eine Sitzung starten; gibt JWT + Sitzungs-ID zurück |
| `validateToken({token})` | Ein JWT verifizieren; gibt Claims zurück |
| `validateSession({sessionId})` | Eine Sitzungs-ID verifizieren |
| `refreshSession({sessionId})` | Ablaufzeit der Sitzung erneuern |
| `signOut({sessionId})` | Sitzung beenden |
| `getActiveSessions()` | Eigene aktive Sitzungen des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Passwortänderung im Self-Service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` sind alle `allowAnonymous` (die Sitzungs-ID bzw. das Token ist der
Nachweis). `getActiveSessions` und `changePassword` sind
`@Public({ auth: true })` — jeder authentifizierte Aufrufer, der auf
seiner eigenen Identität arbeitet (nicht auf Admin beschränkt).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Datenbank-Backup, Wiederherstellung, Zeitplanung.

| Methode | Wirkung |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Einmaliges Backup einer einzelnen Datenbank |
| `createArtifactBackup({project, stack, kind, bucket?})` | Die `storage-objects` (expliziter Bucket) oder `tor-keys` eines Stacks sichern |
| `createAllBackups(...)` | Jede registrierte Datenbank sichern |
| `createFullBackup(...)` | Vollständiges Backup einschließlich des Nicht-Datenbank-Zustands |
| `listBackups({database?})` | Verfügbare Backups auflisten |
| `restoreBackup({backupId, operationId?})` | Aus einem Backup wiederherstellen |
| `deleteBackup({backupId})` | Eine Backup-Datei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan lesen |
| `listSchedules()` | Alle konfigurierten Zeitpläne |
| `getBackupStatus()` | Effektives Datenbank-Transferbudget, Zeitplan-Ergebnisse, nächste Läufe und Stack-Abdeckung |
| `removeSchedule({database})` | Einen Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Wiederherstellungsbelege, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Einen gespeicherten Operationsbeleg lesen, oder `null`, falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch der exakt geprüften Operationsrevision anfordern |
| `reconcileOperation({id, revision})` | Gespeicherte Ausführungsnachweise nach Verlust der Backend-Zuständigkeit prüfen; wiederholt den Effekt niemals |
| `acknowledgeUnknownBackup({id, revision, reason})` | Entscheidung eines Administrators erfassen, ein neues Backup zuzulassen, während das unbekannte Ergebnis und die Wiederherstellungseinschränkung erhalten bleiben; verfügbar ab 0.4.13 |

Wird über `omnitron backup`-Befehle gesteuert. Lesezugriffe (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern
`viewer`; jede Änderung erfordert `admin`.

Eine Operations-ID identifiziert einen einzelnen Versuch;
ihre Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie den neuesten Beleg
vor dem Abbruch oder Abgleich: Eine geänderte Revision wird abgelehnt. Ein Abbruch
kann `cancelling` oder `unknown` zurückgeben, solange der Abschluss unbestätigt ist, und macht
Datenbank-Schreibvorgänge, die bereits durch eine Wiederherstellung angewendet wurden, nicht rückgängig. Der Abgleich betrachtet die
aufgezeichnete Ausführungsressource; er kann keinen Erfolg aus einem fehlenden Prozess ableiten oder
eine unbestätigte Operation erneut ausführen. Die administrative Prüfung erfasst den authentifizierten Akteur
und die exakte Revision; sie zertifiziert kein Archiv und stoppt keinen Executor. Siehe
[Prüfung unbekannter Backups](./cli.md#backup-unknown-review) zur Online-/Offline-Zulassung
und zur Anforderung an eine kompatible Runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf ältere pro-App-Operationsdatensätze.

| Methode | Wirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Lehnt ab: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Lehnt vor jeder Mutation ab; wählen Sie das vorherige Release über den Stack-Workflow aus |
| `getHistory({app?, limit?})` | Aufbewahrte Legacy-Operationsdatensätze; Labels sind kein Artefaktbeleg |
| `listDeployableApps()` | Leere Liste: Es ist kein pro-App-Artefakt-Executor installiert |

Historische Strategie-Labels werden als protokollierte Anfragen aufbewahrt, nicht als Beleg für ein durchgeführtes Rollout.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH.

| Methode | Wirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker scannen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH scannen |
| `scanAll()` | Kombinierter Scan |

Wird von `omnitron discover` verwendet.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Web-App abonniert hier
Live-UI-Updates.

| Methode | Wirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das der aufrufenden Verbindung gehörende Abonnement beenden |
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

Node-übergreifende Fleet-Operationen: Nodes registrieren, leeren (Drain), Rollen festlegen.

| Methode | Wirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Nodes |
| `getNode({nodeId})` | Einen Node inspizieren |
| `getSummary()` | Aggregierter Zustand / Zähler |
| `registerNode(registration)` | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Einen Node hochstufen / herabstufen |
| `drainNode({nodeId})` | Eine Endpunkt-Platzierungssperre setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | Platzierungssperre aufheben, wenn der Node einen aktuellen Heartbeat (`<= 30s`) und eine passende `drainRevision` hat (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Platzierungssperre auf einem Offline-Node aufheben und ihn als offline markieren (`admin`) |

Lesezugriffe (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`;
Bestandsaktualisierungen und Platzierungssperren (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
erfordern `operator`; `releaseOfflineNode` erfordert `admin`. Der Scheduler protokolliert die lokale Liveness anhand seiner eigenen Registrierung.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes – führt HTTP-, TCP- und DB-Prüfungen bei Bedarf aus.

| Methode | Wirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Postgres / Redis / usw. prüfen |
| `checkAll()` | Vollständiger Plattform-Health-Bericht |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Provisioniertes Infrastruktur-Inventar, Container-Steuerung und host-eigener Ingress.

| Methode | Wirkung |
| ------ | ------ |
| `getState()` | Vollständiger Infrastrukturzustand (Container, Env, Netzwerke) |
| `listContainers()` | Alle verwalteten Container |
| `getConnectionInfo({service})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Service |
| `getContainerLogs({container, tail?})` | Die letzten Log-Einträge eines Containers abrufen |
| `startContainer({container, expectedContainerId?})` | Einen verwalteten Container starten (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Einen verwalteten Container stoppen (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Einen verwalteten Container entfernen (`ManagedContainerTarget`) |
| `reviewStack` | Bestehende Stack-Infrastruktur zur Aufbewahrung inspizieren, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Logs oder Zugangsdaten auszulesen |
| `selectGatewayModule` | Das geprüfte Lua-Modul auf einem beibehaltenen Gateway unter dem Empfänger-Stopp verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Eigentümerschaft konfigurieren oder konfigurierten/beobachteten Zustand lesen |
| `checkHostIngress` / `validateHostIngress` | Vorgeschlagene Änderung prüfen und Veröffentlichungseingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Einen Eigentümer wiederherstellen oder eine Übernahme anhand der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Eine unterbrochene Ingress-Veröffentlichung wiederherstellen |
| `observeStorage` / `storageActivity` | Lokale Speicherspielräume, Mount-Limits sowie aktive/pausierte Speicher-Batch-Reservierungen lesen (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Begrenzte Controller-Speicher-Batch-Tickets inspizieren, reservieren, einreichen und abrechnen (`CONTROL_PLANE_ROLES`) |

Viewer können Inventar und Logs lesen. Das Starten, Stoppen und Entfernen von Containern
erfordert einen Operator oder Administrator. Verbindungsdetails, Provisionierung,
Host-Inspektion und Gateway-Auswahl lassen Operatoren, Administratoren und authentifizierte
Maschinen zu. Ingress-Konfiguration, Übernahme-Rollback und Wiederherstellung erfordern `admin`
oder `service_role`. Ein Service-Credential gewährt nur die Methoden, die es zulassen.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes-Integration.

| Methode | Wirkung |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pods auflisten |
| `getPod({name, namespace?})` | Ein Pod |
| `deletePod({name, namespace?})` | Pod löschen |
| `getPodLogs({name, namespace?, tail?})` | Logs abrufen (Tail) |
| `listDeployments({namespace?})` | Deployments auflisten |
| `scaleDeployment({name, replicas, namespace?})` | Skalieren |
| `restartDeployment({name, namespace?})` | Rolling Restart |
| `listServices({namespace?})` | Services auflisten |
| `execInPod({pod, command, namespace?})` | Befehl im Pod ausführen |

Gesteuert über `omnitron k8s ...`. Jede Methode erfordert `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log-Abfrage und -Streaming.

| Methode | Wirkung |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logs filtern |
| `getLogStats()` | Log-Größe und Rotationsstatistiken pro App |
| `getIngestionStats()` | Aufgenommene / verworfene Gesamtwerte und Puffertiefe |
| `streamLogs({app?, level?, search?, tail?, since?})` | Letzte `tail`-Einträge, älteste zuerst (Standard 100) |
| `readLocalLaunchLogs({app, ...})` | Lokale stdout/stderr-Startdateien lesen (`service_role`) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der
Volltextfilter `search` und nicht `grep` heißt und `streamLogs` ein
Polling ist – es gibt eine Seite zurück, die zum aktuellen Zeitpunkt endet, und hält kein
Abonnement offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um eine registrierte Maschine zu prüfen, deren Health-Verlauf einzusehen oder ihre Software zu verwalten. Siehe [Linux-Auslieferung und -Wiederherstellung](./cluster.md#linux-system-delivery) für die Reihenfolge der Operationen.

| Methodenkategorie | Methoden |
| --------------- | ------- |
| Inventar | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Prüfungen | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Verlauf | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Sonstiges | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Entfernter Daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh und Telemetrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Historische Reparatur (Admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle-Operationen | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Alert-Zustellungsübung](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Passive Stage-Wiederherstellung | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Systemauslieferung und -aktivierung | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Verwaltetes Backend-Rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Umfasst die Uptime-Bar-Mechanik, mit der die Web-App
grüne/gelbe/rote Verfügbarkeitsbalken zeichnet.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Ab Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` sowie stabile, vom Aufrufer generierte Run-IDs einen gemeinsamen dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Service-Grenze erneut validiert. Mutationen müssen vor dem Wirksamwerden eine Audit-Absicht protokollieren.

| Methode | Wirkung |
| ------ | ------ |
| `createPipeline(definition)` | Eine Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen und dabei ihre ID und ihren Ausführungsverlauf beibehalten |
| `getPipeline({id})` | Eine Pipeline, ihre Revision und ihre Fähigkeit zur bedingten Aktualisierung lesen |
| `listPipelines()` | Alle registrierten Definitionen auflisten |
| `listWorkspace({project, stack?, limit?})` | Die Definitionen und historischen Ausführungszusammenfassungen für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Ziele und Ausführungen verwenden die bei der Zulassung protokollierten Ziele. |
| `deletePipeline({id})` | Eine Pipeline löschen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage dauerhaft speichern, ohne sie auszuführen |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder ihren bestehenden Beleg wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, abgeschlossene Arbeit bewahren und unsichere Effekte blockieren |
| `reconcileRun({runId})` | Entfernte Startbelege ohne Versand prüfen und Zielkonvergenz oder unbekanntes Ergebnis beibehalten |
| `executePipeline({runId, id, expectedRevision, params?})` | Über denselben stabilen Run-ID-Vertrag vorbereiten und starten |
| `cancelRun({runId})` | Abbruch anfordern und auf die eigene Ausführung warten |
| `getRunStatus({runId})` | Eine Ausführung mit begrenzter Ausgabe pro Schritt und Diagnosedaten |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; schließt Schrittausgabe und Parameter aus |
| `inspectPhysicalRestore({project, stack, ...})` | Eine physische PostgreSQL-Wiederherstellungsübung und ihre protokollierten Belege inspizieren |

Siehe [Xec-Automatisierung](./automation.md) für Ausführungsgrenzen, Revisionsprüfung, Abbruch und Fehlerwiederherstellung. Ein Schritt mit `kind: "release"` trägt ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Identität des Producer-Artefakts und paketrelativen kompilierten Einstiegspunkt. Der verifizierte residente Eigentümer liefert die ausführbare Datei. Pro-Versuch-Datensätze vom Typ `PipelineReleaseExecution` halten beobachtete Installations- und Eigentümerbelege getrennt von der gespeicherten Definition. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agenten-Code.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist nur für Administratoren verfügbar: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und persistiert den letzten erfolgreichen Snapshot. Es gibt `refreshed` sowie anwendungsbezogene `failures` zurück und behält bei einem Fehlschlag die vorherigen Metadaten bei. Die Viewer-Operationen `getTopology` und `getTopologyWorkspace` melden die Deklarationsquelle, den Erfassungszeitpunkt und Abdeckungswarnungen, ohne Bootstrap-Code zu importieren. Siehe [Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite Viewer-Operation. Sie vergleicht aufbewahrte Archiv-Hashes und Byte-Anzahlen mit dem Release-Katalog, meldet geänderte installierte Einstiegspunkte sowie Framework-Build-Metadaten und erstellt niemals Start-Quittungen. Das Gegenstück auf dem Node, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, akzeptiert kanonische Owner-Inventarschlüssel und lässt menschliche Leser sowie authentifizierte Cluster-Service-Identitäten zu. Beide sind schreibgeschützt, begrenzt und nicht im Status-Polling enthalten. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine Viewer-Operation. Sie gibt mit Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und explizit nicht verifizierte Abdeckung zurück, ohne Provisionierung durchzuführen oder Anwendungs-Bootstraps zu importieren. Importierte Konfigurationsnamen werden auf denselben Runtime-Scope wie Start aufgelöst; der Bericht behält die öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine laufende Inspektion. Siehe [Bereitschaft vor dem Start](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Account-Operationen, Infrastruktur-Eigentümerschaft und Lifecycle-Quittungen pro Node bereit.

| Methodenkategorie | Methoden |
| --------------- | ------- |
| Projekte | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Projekt-Apps und Topologie | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Ziel-Workspace | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Stack-Inventar | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Lebenszyklus | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Infrastruktur-Eigentümerschaft | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Host-Konfiguration | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Stack-Accounts | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Stop und Wiederaufnahme auf Empfängerseite | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing und Handoff auf Empfängerseite | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Platzierung | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release-Vorbereitung | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` und `migrateRelease` (nur für Administratoren) prüfen und führen vorbereitete lokale Release-Migrationen gegen beibehaltene PostgreSQL-Bindings mit programmbezogenen Ledgern aus (von `reviewStackMigrations`/`migrateStack`/`getStackMigration` abgelehnt). `dispatchReviewedRelease` (nur für Administratoren) bindet Einmal-Controller-Versuchszähler für ein fortsetzbares Release-Dispatching, und `checkRelease`/`deployReviewedRelease` akzeptieren `applicationChange` (`{ add }` oder `{ returnOf }`) unter `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` ist nur für Administratoren verfügbar. Ohne `review` erstellt es eine Vorschau für einen lokalen Working-Tree-Gateway-Reload für eine einzelne `lua/*.lua`-Änderung zwischen zwei unterschiedlichen 40-stelligen Git-Commits gegen den eingehängten Checkout und den beibehaltenen Container (`operation: 'reload'` oder `'adopt'`). Die Übergabe von `retainedStop` (die kleingeschriebene v4-UUID des aktuell abgeschlossenen `--keep-infrastructure`-Stops auf einem deaktivierten lokalen Stack) prüft ein kaltes Checkout-Gateway, ohne Anwendungen zu starten (`savedStart: null`, `launch: 'separate-review-required'`). Die Übergabe des zurückgegebenen 64-stelligen SHA-256-`review`-Digests wendet genau diesen Übergang an und protokolliert im Audit `project.infrastructure.reload-gateway` (einschließlich `retainedStop`, falls vorhanden), ohne lokale Pfade, Dateiinhalte oder Worker-Beobachtungen aufzuzeichnen.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide nur für Administratoren) koordinieren eine geprüfte Wiederherstellung nach einem abgelehnten direkten Gateway-Upload. `reviewGatewayPreparation` verifiziert beide installierten Anwendungsbäume, den direkten Selektor, die aktive Generation und den Ablehnungsnachweis unter einem Host-Lease und gibt `{ gatewayReview }` zurück. Die Übergabe von `gatewayReview` an `retryPublishedApplications` führt einen einzigen rein statischen Wiederholungsversuch durch, ohne Anwendungen neu zu installieren, den Selektor zu ändern oder das Gateway neu zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort und behält dabei den Projektnamen, den Registrierungsverlauf, die Einstellungen für aktivierte Stacks sowie den Workspace-Namespace bei. Der Basisname des Verzeichnisses stellt keine Umbenennungsanfrage dar. Stoppen Sie laufende oder startende Stacks, bevor Sie ein Projekt in ein anderes Release-Verzeichnis verschieben. Die Konfiguration wird beim nächsten Start aus dem neuen Pfad neu geladen. Ein abgelehnter Pfad lässt die Registrierung unverändert. Verwenden Sie für Updates ein unveränderliches Release-Verzeichnis; ein veränderlicher `current`-Symlink kann andernfalls dazu führen, dass Prozessdefinitionen und installierte Paketidentitäten voneinander abweichen.

Rollen: Alle Leseoperationen (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern `viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`; Projekt-CRUD (`addProject`, `updateProject`, `removeProject`) sowie Stack-CRUD (`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) erfordern ebenfalls `admin`. Sie persistieren die Zielabsicht, nicht die ausführbare Deployment-Konfiguration. Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und `stopStack({ project, stack, review?, keepInfrastructure? })` teilen sich denselben strikten booleschen Modus. Wenn er weggelassen wird oder `false` ist, werden die Container des Stacks nach dem Stoppen der Anwendungen entfernt; `true` behält sie und ihre Eigentümerschaft bei. Strings, Zahlen und `null` sind ungültig. Der Modus ist Teil des Review-Digests, des Node-Plans und des signierten Cluster-Permits; ein Wechsel macht das Review ungültig. Eine bestätigte Aufbewahrungsquittung zeichnet `keepInfrastructure: true`, `keptContainers` und eine leere `removedContainers`-Liste auf. Das öffentliche Feld `stopOperation.keepInfrastructure` überträgt den gewählten Modus über Seiten- und Backend-Neuladevorgänge hinweg. Die Aufbewahrung erhält die Release-Auswahl, deaktiviert jedoch den automatischen Anwendungsstart – genau wie ein vollständiger Stop. Sie fügt weder einen reinen Administrator-Ausführungspfad hinzu noch gewährt sie einem Viewer Berechtigungen für Mutationen.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Verschlüsseltes Secret-CRUD.

| Methode | Wirkung |
| ------ | ------ |
| `get({key})` | Eines entschlüsseln und lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte verborgen) |
| `generate({key, bytes?, encoding?})` | Ein zufälliges Secret generieren und speichern, ohne dessen Klartext zurückzugeben |
| `copy({from, to})` | Ein Secret zwischen Vault-Schlüsseln kopieren, ohne dessen Klartext offenzulegen |

Immer durch die Rolle `admin` geschützt.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisation (Service-zu-Service, im Cluster-Modus verwendet).

| Methode | Wirkung |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Sync-Daten abrufen |
| `issueAlertDrill()` | Einen markierten Test-Vorfall auf dem Worker für den authentifizierten Controller in die Warteschlange stellen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket lesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Sync-Status |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; Admin- oder Service-Identität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen Payload-gebundene Datenbankbelege ausgleichen (nur Service-Identität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` kann einen geleerten Batch bestätigen oder historische Nachweise ausgleichen. Administratoren prüfen und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Die Prüfung ist die Standardeinstellung. Übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Console-Leserollen sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktionsreplikation nutzt die authentifizierte Mesh-Verbindung des Masters, um `drainBuffer`-Batches von jedem Slave abzurufen. Der Master übernimmt einen Batch, bevor er `ackDrained` aufruft; ausstehende Einträge bleiben für einen erneuten Versuch verfügbar, bis sie bestätigt werden. Abgelehnte Einträge bleiben ausstehend. Dauerhaft verworfene Einträge werden als Fehler protokolliert und explizit bestätigt.

Prüfen Sie bei der Diagnose der Replikation ausstehende Einträge, die letzte Bestätigung, die Erreichbarkeit des Nodes und Mesh-Logs. Ein nicht verfügbarer Messwert ist unbekannt und kein leerer Rückstau.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Wirkung |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | Host-CPU, Speicher, Mounts, externe Schnittstellen, Container und laufender Daemon. Ein frischer Lesevorgang wartet auf eine gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist; übergeben Sie `{ fresh: true, section: 'disks' }` für einen schlanken `DiskSnapshot`. |

Die Webapp verwendet dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Methode | Rolle | Wirkung |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Relay-Statistiken für autorisierte Leser und Maschinen-Peers auf dem Master |
| `previewReset({ scope })` | `admin` | Vorschau der betroffenen Tabellengrößen (`TelemetryResetPreview`) anzeigen und eine einmalig verwendbare Review-UUID mit 2 Minuten Gültigkeit ausstellen |
| `resetHistory({ scope, review })` | `admin` | Gebundene Review prüfen, die ausgewählte(n) Tabelle(n) leeren (Truncate) und den Audit-Beleg `telemetry.reset` in einer einzigen Transaktion festschreiben (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Das festgeschriebene `TelemetryResetResult` (oder `null`) nach einer verloren gegangenen Bestätigungsantwort nachschlagen |

Worker verwenden das authentifizierte `OmnitronSync`-Protokoll für die Log- und
Metrikreplikation; ein Controller bestätigt festgeschriebene Daten (siehe
[Replikationsnachweise](./cluster.md)).

Die Reset-Operationen erfordern einen PostgreSQL-Controller mit aktiviertem
Audit-Speicher (Worker/Slaves und reine SQLite-Daemons lehnen sie ab). Jede Review
ist an die `userId`, `sessionId` und den `scope` (`'metrics' | 'logs' | 'both'`)
des Aufrufers sowie an die Datenbank-/Tabellenidentität (`oid` und
`pg_relation_filenode`) gebunden, läuft nach 120 Sekunden ab und wird vor Beginn
der Datenbankausführung verbraucht.

Gemeinsame DTOs und Runtime-Type-Guards werden aus
`@omnitron-dev/omnitron/dto/services` exportiert: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` und `isTelemetryResetResult`.
Siehe [`omnitron telemetry reset`](./cli.md#telemetry-reset) und
[Telemetrieverlauf zurücksetzen](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und eigenständige Daemons melden ihre Teilnahme. Ein eingebundener Controller meldet zusätzlich seinen PostgreSQL-Lease.

| Methode | Wirkung |
| --- | --- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Lease-Aktualität, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokal herabstufen und die Epoche dieses Controllers freigeben |
| `isLeader()` | Ob dieser Node einen bestätigten, aktuellen Lease hält |

Alle Lesezugriffe erfordern Viewer-/Operator-/Admin-Rechte oder eine
Control-Plane-Service-Identität. Ein Step-down erfordert einen Administrator. Die
früheren anonymen Vote- und Heartbeat-Methoden wurden entfernt. Eine
Lease-Beobachtung stellt keinen Fence für entfernte Effekte dar; siehe
[Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Verteilte Trace-Erfassung + -Abfrage.

| Methode | Wirkung |
| ------ | ------ |
| `ingestSpan(span)` | Einen einzelnen Span senden |
| `ingestBatch({spans})` | Mehrere Spans senden |
| `getTrace({traceId})` | Ein einzelner Trace |
| `queryTraces(filter)` | Nach Service / Operation / Dauer / Tags / Zeitraum filtern |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Zusammenfassung der Auth-Rollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigung |
| ----------- | ---------------------------------- | --------------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Schreibgeschützte Inspektion |
| `operator`  | `operator`, `admin`                | Lifecycle + Skalierung |
| `admin`     | nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Herunterfahren, Secrets, Rollenänderungen |
| anonym      | jeder mit Socket-Zugriff           | `ping` und öffentliche Sign-in-/Session-Endpunkte |

Methoden desselben Services können unterschiedliche Rollen erfordern:
- `OmnitronAuth.signIn` ist anonym;
  `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten Aufrufer
  (`@Public({ auth: true })`), arbeitet auf der eigenen Identität des Aufrufers
  — und ist nicht auf Admins beschränkt.
- `OmnitronProject.listProjects` erfordert Viewer;
  `OmnitronProject.startStack` erfordert Operator; `OmnitronProject.deleteStack`
  erfordert Admin.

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

Derselbe Code funktioniert auch gegen einen entfernten Daemon, indem Sie die URL
austauschen (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` exportiert
außerdem gemeinsame Control-Plane-Hilfsfunktionen wie `isLostRpcAcknowledgement`
(unterscheidet mehrdeutigen Transportverlust von einer bestätigten RPC-Ablehnung),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`,
`runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` und
`projectStarterOptions`.

### Request-only-Bootstrap-Deklarationen — `defineRequestOnly` {#define-request-only}

Wenn ein versiegeltes Bootstrap-Artefakt Anfragen auf einem verschobenen
Port-Offset annehmen muss, während Hintergrundaufgaben mit Seiteneffekten bis
zur expliziten Verifizierung zurückgestellt werden, exportieren Sie dessen
Definition mit `defineRequestOnly(input, spec)` aus `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Dies filtert reine
Hintergrundmodule ohne Listener-Ports oder exponierte Topologie heraus, wendet
`spec.portOffset` an und versiegelt Lifecycle-Hooks, sodass Metadaten-Reader
und gewöhnliche Prozessbesitzer keine zurückgestellten Worker versehentlich
starten können.

## Anti-Patterns {#anti-patterns}

- **Mutierende Methoden über die öffentliche TCP-Plane ohne
  RBAC aufrufen.** Methoden auf Operator-Ebene ändern den Anwendungszustand —
  exponieren Sie diese nur hinter einer ordnungsgemäßen Authentifizierung.
- **Langlaufende Aufrufe über RPC.** Einige Methoden (Deployment,
  Backup-Wiederherstellung) können mehrere Minuten laufen — bevorzugen Sie
  Fire-and-Forget-Muster (Ausführung starten; Status abfragen) gegenüber einem
  lange gehaltenen RPC.
- **Unauthentifizierte Telemetrie an den Daemon senden.** Verwaltete Worker behalten Replikationseinträge in ihrer Outbox. Überwachen Sie die Zustellung über den registrierten Node und seine Persistenzbelege.
- **`OmnitronSync` als öffentliche API behandeln.** Es handelt sich um interne
  Daemon-zu-Daemon-Infrastruktur. Die Struktur kann sich zwischen Releases ohne
  Vorankündigung ändern.

## Release- und Audit-Services {#release-and-audit-services}

`OmnitronRelease` stellt `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` und
`deployments` bereit. Operatoren können `previewTests` verwenden, um eine
Testauswahl für die angeforderte Projektrevision zu prüfen, bevor ein Build
gestartet wird. `prune` (nur für Admins) akzeptiert einen optionalen `project`-Scope,
schützt aktive Stack-Auswahlen (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` sowie Worker- oder
Consumer-Nachweise) zusammen mit dem Audit-Verlauf, lehnt das veraltete
`apply: true` ab und erfordert vor dem Löschen von Artefakten den 64-stelligen
Hex-Digest `review`, der von seiner Vorschau zurückgegeben wird. Build-Ausführung
und Artefaktzustand sind vom Deployment-Verlauf getrennt. Siehe
[Releases und Verifizierung](./releases.md) für den Workflow.

`OmnitronAudit` stellt `available` und `list` bereit, die beide auf
Administratoren beschränkt sind. Prüfen Sie die Verfügbarkeit, bevor Sie ein
leeres Ergebnis als Beleg dafür interpretieren, dass keine Operation stattgefunden
hat. Der Audit-Trail protokolliert, wer Control-Plane-Änderungen angefordert hat,
sowie deren Ergebnisse.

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
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Datei-Workspace-Services {#file-workspace-services}

| Datei | Service-ID | Methoden | Rollenbeschränkung |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | Admin + aktive menschliche Session / vertrauenswürdige lokale CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | authentifizierte Mesh-Service-Identität |

`OmnitronFiles` ist die Master-only-Administrator-API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf validiert die menschliche Autorität erneut; Mutationen und Inhaltslesevorgänge erfordern einen Audit-Intent.

`OmnitronFileNode.invoke` läuft auf jedem Node und akzeptiert das typisierte v1-Dateiprotokoll nur für authentifizierte Control-Plane-Service-Peers. Es implementiert OS-Zugriff, privates Staging und dauerhafte Schreibbelege. Es ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe [Datei-Workspace](./files.md).


Die Stop-, Resume-, Routing- und Handoff-Operationen auf Empfängerseite in `OmnitronProject` akzeptieren nur ein authentifiziertes Maschinen-Credential.
`stopStack` und `resumeInstalledStack` koordinieren sie im Auftrag eines Operators.
Nodes prüfen Eigentümerschaft und Zulassung, bevor sie einen Effekt anwenden. Ihre
dauerhaften Belege stehen dem Controller nach einer Transportunterbrechung zur
Verfügung.

`OmnitronProject` koordiniert außerdem geprüfte additive PostgreSQL-Migrationen
über sechs Methoden (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) und delegiert dabei
Writer-Fencing und dauerhafte Ergebnispersistenz an den unabhängigen lokalen
Unix-Socket-Service `OmnitronPreservedDataOwner` des Empfängers
(`serveMigrationDataOwner` aus `@omnitron-dev/omnitron/recovery-review`).
`OmnitronFlows` stellt zusätzlich `markNotificationsRead` (und `inboxFor` für
`notifications`) neben `OmnitronAlerts.markNotificationsRead` bereit, um private
Posteingangs-Lesebestätigungen über Netron zu synchronisieren
(`daemon.inbox_changed`). Container-Mutationen auf `OmnitronInfra` akzeptieren
`ManagedContainerTarget` (`expectedContainerId`), sodass eine veraltete Aktion
nicht auf einen neu erstellten Container wirken kann. Siehe
[Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der Service `OmnitronDaemon` + Auth-Modell
- [Architektur](./architecture.md) — wo diese Services laufen
- [CLI](./cli.md) — die meisten Befehle bilden direkt eine Methode hier ab
- [Console](./console.md) — die Webanwendung nutzt dieselben Services
