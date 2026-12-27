---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Service-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service — Namen, Methoden und Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "9f3f638794cce52e"
---

# Service-Referenz {#services-reference}

Schlagen Sie unten die Service-ID und die Anzahl der öffentlichen Methoden für den [indexierten Quellcode](../reference/api-index.mdx) nach. Rollen, Transportbeschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um einen Flow-Transfer zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite erneut vom Root-Verzeichnis des Website-Repositorys aus und ersetzen Sie den Beispielpfad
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
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Lesezugriffe für Viewer und Bestandsänderungen durch Operatoren |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatoren erstellen eine Vorschau von Graphen und reichen Raumvorschläge ein. Administratoren verwalten Aktivierungen, Auslieferungen und Lesebestätigungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Der Administrator bereitet vor, lädt ein, widerruft, liefert aus und prüft den Empfangsnachweis des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Transfer-Zulassung für Peer-Probe und Empfangsbestätigung. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | Viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventar für Viewer, Container-Steuerung für Operatoren, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | Admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | Viewer für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventar für Viewer, Bundle-Operationen für Operatoren, Reparatur, Übungen und Systemübergänge für Admins |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft ihre registrierte Identität, Signatur oder einen zeremoniespezifischen Nachweis. [Eigentümer-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Lesezugriffe und Prüfungen für Viewer, Start/Stopp für Operatoren; der Administrator verwaltet Registrierungen, lokale Gateway-Reloads, geprüfte additive PostgreSQL-Migrationen und das Empfängerprotokoll für Maschinen-Anmeldeinformationen |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventar für Viewer, Testvorschau, Logs, Build und Attestierung für Operatoren, Bereinigung und Überschreibungen für Admins |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanzadministrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Raum-Aktionen für Operatoren, auf Turns begrenzte Tools und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | Admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Lesezugriffe auf der Control-Plane, eingeschränkte Reparatur- und rein maschinelle Übungsoperationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | Viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Authentifizierte Relay-Statistiken |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | Viewer (Lesen); Operator/Admin (Erfassung) |

Die Cluster-Teilnahme wird auf Controllern, Workern und eigenständigen Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollen-Gate |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | Authentifizierte Lesezugriffe und Zurücktreten des Administrators |

Sowie der Kern-Supervisor:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt — siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metrik-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollen-Gate |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lesezugriffe für Viewer/Control-Plane (einschließlich `getStorageStatus`); `flush` für Operator/Control-Plane; `cleanup` und `evictApp` für Admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentliches `live` und `ready`, 5 detaillierte Methoden erfordern Lesezugriff auf der Control-Plane |

`OmnitronMetrics` erfordert für jede Methode eine Autorisierung. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon einer nicht authentifizierten Verbindung zur Verfügung stellt. Das Ergebnis wird als `auth.anonymous-surface` gemeldet.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden das PascalCase-Format `Omnitron<Subsystem>` ohne
Versionssuffix. `Health@1.0.0` bildet die Ausnahme und wird nicht
umbenannt: Diese ID ist die eigene versionierte Form von Netron, deklariert von
`@omnitron-dev/titan-health` für jede Anwendung, die das Modul
importiert, und kann daher nicht von Omnitron geändert werden. Fragen Sie sie einschließlich
des Suffixes ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn ein `query_interface` fehlschlägt, protokolliert der Daemon die tatsächlich vorhandenen IDs.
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

Die CLI und die Webanwendung tun unter der Haube genau das. Typisierte Client-Interfaces
werden über den Subpath `@omnitron-dev/omnitron/dto/services`
veröffentlicht (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); andere Services können untypisiert
über `queryInterface(serviceId)` abgefragt werden.

## Zusammenfassung pro Service {#per-service-summary}

Jeder Unterabschnitt führt die Methoden auf, die Sie direkt aufrufen können. Vollständige
Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts`
und den dort importierten Typen unter `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alert-Regeln und Benachrichtigungszustellung für von Operatoren definierte Schwellenwerte (Metrik
überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Wirkung |
| ------ | ------ |
| `getRules()` | Alle Alert-Regeln |
| `createRule(...)` | Eine neue Regel definieren |
| `updateRule({id, expectedRevision?, ...})` | Eine Regel aktualisieren (optionales `expectedRevision` schützt vor gleichzeitigen Änderungen) |
| `deleteRule({id, expectedRevision?})` | Eine Regel entfernen (`AlertRuleTarget` mit optionalem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alert-Ereignisse |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Als bestätigt markieren |
| `getActiveAlerts({limit?, inboxFor?})` | Derzeit aktive, ungelöste Alerts (übergeben Sie `inboxFor`, um den benutzerspezifischen Lesestatus abzubilden) |
| `markNotificationsRead({inboxFor, ids})` | Benutzerspezifische Lesebestätigungen für den Alert-Posteingang speichern (`viewer`+) |
| `getSummary()` | Aggregierte Anzahlen (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Sitzungsverwaltung, JWT-Ausstellung.

| Methode | Wirkung |
| ------ | ------ |
| `signIn(credentials)` | Eine Sitzung starten; gibt JWT + Sitzungs-ID zurück |
| `validateToken({token})` | Ein JWT überprüfen; gibt Claims zurück |
| `validateSession({sessionId})` | Eine Sitzungs-ID überprüfen |
| `refreshSession({sessionId})` | Ablaufzeit der Sitzung verlängern |
| `signOut({sessionId})` | Sitzung beenden |
| `getActiveSessions()` | Eigene aktive Sitzungen des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Eigenständige Passwortänderung (Self-Service) |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` sind alle `allowAnonymous` (die Sitzungs-ID bzw. das Token dient als
Anmeldeinformation). `getActiveSessions` und `changePassword` sind
`@Public({ auth: true })` — jeder authentifizierte Aufrufer kann sie für seine
eigene Identität verwenden (nicht auf Admins beschränkt).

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
| `deleteBackup({backupId})` | Eine Backup-Datei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan auslesen |
| `listSchedules()` | Alle konfigurierten Zeitpläne |
| `getBackupStatus()` | Effektives Datenbank-Transferbudget, Zeitplan-Ergebnisse, nächste Ausführungen und Stack-Abdeckung |
| `removeSchedule({database})` | Einen Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Wiederherstellungsbelege, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Einen gespeicherten Operationsbeleg lesen oder `null`, falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch genau der geprüften Operationsrevision anfordern |
| `reconcileOperation({id, revision})` | Gespeicherte Ausführungsnachweise prüfen, nachdem die Backend-Zuständigkeit verloren ging; führt die Operation niemals erneut aus |
| `acknowledgeUnknownBackup({id, revision, reason})` | Entscheidung eines Administrators protokollieren, ein neues Backup zuzulassen, während das unbekannte Ergebnis und die Wiederherstellungseinschränkung erhalten bleiben; verfügbar ab 0.4.13 |

Gesteuert durch `omnitron backup`-Befehle. Lesezugriffe (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern
`viewer`; jede ändernde Operation erfordert `admin`.

Eine Operations-ID identifiziert einen einzelnen Versuch;
ihre Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie vor einem Abbruch oder Abgleich den neuesten Beleg:
Eine geänderte Revision wird abgewiesen. Ein Abbruch kann `cancelling` oder `unknown` zurückgeben,
solange der Abschluss unbestätigt ist, und macht bereits durch eine Wiederherstellung angewendete
Datenbankschreibvorgänge nicht rückgängig. Der Abgleich beobachtet die aufgezeichnete Ausführungsressource;
er kann aus einem fehlenden Prozess keinen Erfolg ableiten und eine unbestätigte Operation nicht erneut abspielen.
Die administrative Prüfung zeichnet den authentifizierten Akteur und die genaue Revision auf;
sie zertifiziert kein Archiv und stoppt keinen Executor. Siehe
[Prüfung unbekannter Backups](./cli.md#backup-unknown-review) für Online-/Offline-Zulassung
und die Anforderung an eine kompatible Runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf veraltete Vorgangsdatensätze pro App.

| Methode | Wirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Lehnt ab: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Lehnt vor jeder Änderung ab; wählen Sie das vorherige Release über den Stack-Workflow aus |
| `getHistory({app?, limit?})` | Beibehaltene veraltete Vorgangsdatensätze; Labels sind kein Artefaktnachweis |
| `listDeployableApps()` | Leere Liste: Es ist kein Artefakt-Executor pro App installiert |

Historische Strategie-Labels werden als aufgezeichnete Anfragen beibehalten, nicht als Nachweis für ein implementiertes Rollout.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH.

| Methode | Wirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker scannen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH scannen |
| `scanAll()` | Kombinierter Scan |

Wird von `omnitron discover` verwendet.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Webanwendung abonniert hier
Live-UI-Aktualisierungen.

| Methode | Wirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Einen Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das Abonnement der aufrufenden Verbindung beenden |
| `getStats()` | Anzahl der Abonnenten |

Alle drei Methoden lassen `viewer` zu. Die Veröffentlichung erfolgt intern im Daemon.

Typisierte Channel-Konstanten und Event-Payloads werden aus
`@omnitron-dev/omnitron/dto/events` exportiert (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` – einschließlich `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` – `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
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

Knotenübergreifende Fleet-Vorgänge: Knoten registrieren, entleeren (Drain), Rollen festlegen.

| Methode | Wirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Knoten |
| `getNode({nodeId})` | Einen Knoten inspizieren |
| `getSummary()` | Aggregierter Zustand / Zählwerte |
| `registerNode(registration)` | Einen Knoten zur Fleet hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Einen Knoten herauf- oder herabstufen |
| `drainNode({nodeId})` | Workloads von einem Knoten abziehen |

Lesevorgänge (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`;
Änderungen (`registerNode`, `removeNode`, `setRole`, `drainNode`)
erfordern `operator`. Der Scheduler protokolliert die lokale Liveness gegen seine eigene Registrierung.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes – führt HTTP- / TCP- / DB-Prüfungen bei Bedarf aus.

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
| `listContainers()` | Alle verwalteten Container |
| `getConnectionInfo({service})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Dienst |
| `getContainerLogs({container, tail?})` | Logs eines Containers fortlaufend abrufen |
| `startContainer({container})` | Einen verwalteten Container starten |
| `stopContainer({container})` | Einen verwalteten Container stoppen |
| `removeContainer({container})` | Einen verwalteten Container entfernen |
| `reviewStack` | Eine bestehende Stack-Infrastruktur zur Beibehaltung inspizieren, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Logs oder Zugangsdaten auszulesen |
| `selectGatewayModule` | Das geprüfte Lua-Modul auf einem beibehaltenen Gateway unter dem Empfänger-Stopp verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Eigentümerschaft konfigurieren oder konfigurierten/beobachteten Zustand auslesen |
| `checkHostIngress` / `validateHostIngress` | Die vorgeschlagene Änderung inspizieren und Publikationseingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Den Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Einen Eigentümer wiederherstellen oder eine Übernahme mithilfe der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Eine unterbrochene Ingress-Veröffentlichung wiederherstellen |

`viewer` können den Bestand und Logs lesen. Das Starten, Stoppen und Entfernen von Containern
erfordert einen `operator` oder Administrator. Verbindungsdetails, Provisionierung, Host-Inspektion
und Gateway-Auswahl lassen `operator`, Administratoren und authentifizierte
Maschinen zu. Ingress-Konfiguration, Rollback von Übernahmen und Wiederherstellung erfordern `admin`
oder `service_role`. Ein Dienst-Credential gewährt nur die Methoden, die es zulassen.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes-Integration.

| Methode | Wirkung |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pods auflisten |
| `getPod({name, namespace?})` | Ein Pod |
| `deletePod({name, namespace?})` | Pod löschen |
| `getPodLogs({name, namespace?, tail?})` | Logs abrufen |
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
| `streamLogs({app?, level?, search?, tail?, since?})` | Letzte `tail` Einträge, älteste zuerst (Standard 100) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der
Volltextfilter `search` und nicht `grep` heißt und `streamLogs` ein
Polling-Aufruf ist – es gibt eine Seite zurück, die beim aktuellen Zeitpunkt endet, und hält kein
Abonnement offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um eine registrierte Maschine zu prüfen, deren Gesundheitsverlauf zu inspizieren oder deren Software zu verwalten. Siehe [Linux-Auslieferung und -Wiederherstellung](./cluster.md#linux-system-delivery) für die Reihenfolge der Vorgänge.

| Methodenkategorie | Methoden |
| --------------- | ------- |
| Inventar | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Prüfungen | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Verlauf | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Sonstiges | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Entfernter Daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh und Telemetrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Historische Reparatur (Admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle-Vorgänge | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Alarmzustellungsübung](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Passive Stage-Wiederherstellung | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Systemauslieferung und -aktivierung | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Verwalteter Backend-Rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Enthält die Uptime-Bar-Logik, mit der die Webanwendung
grüne/gelbe/rote Verfügbarkeitsbalken zeichnet.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Seit Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` sowie stabile, vom Aufrufer generierte Run-IDs denselben dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Service-Grenze erneut validiert. Mutationen müssen vor dem Wirksamwerden eine Audit-Absicht protokollieren.

| Methode | Wirkung |
| ------ | ------ |
| `createPipeline(definition)` | Eine Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen, wobei ID und Ausführungsverlauf erhalten bleiben |
| `getPipeline({id})` | Eine Pipeline, ihre Revision und die Fähigkeit zur bedingten Aktualisierung auslesen |
| `listPipelines()` | Alle registrierten Definitionen auflisten |
| `listWorkspace({project, stack?, limit?})` | Die Definitionen und historischen Ausführungszusammenfassungen für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Ziele und Ausführungen verwenden die bei der Zulassung aufgezeichneten Ziele. |
| `deletePipeline({id})` | Eine Pipeline löschen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage persistieren, ohne sie auszuführen |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder deren vorhandenen Beleg wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, wobei abgeschlossene Arbeit erhalten bleibt und unsichere Effekte blockiert werden |
| `reconcileRun({runId})` | Entfernte Startbelege ohne Dispatch inspizieren und Zielkonvergenz oder unbekanntes Ergebnis beibehalten |
| `executePipeline({runId, id, expectedRevision, params?})` | Über denselben Vertrag mit stabiler Run-ID vorbereiten und starten |
| `cancelRun({runId})` | Abbruch anfordern und auf die eigene Ausführung warten |
| `getRunStatus({runId})` | Eine Ausführung mit begrenzter Ausgabe pro Schritt und Diagnoseinformationen |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; schließt Schrittausgabe und Parameter aus |

Siehe [Xec-Automatisierung](./automation.md) für Ausführungslimits, Revisionsprüfung, Abbruch und Fehlerbehebung. Ein `kind: "release"`-Schritt trägt ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Produzenten-Artefaktidentität und paketrelativer kompilierter Einstiegspunkt. Der verifizierte residente Eigentümer stellt die ausführbare Datei bereit. Pro Versuch gehaltene `PipelineReleaseExecution`-Datensätze trennen beobachtete Installations- und Eigentümernachweise von der gespeicherten Definition. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agent-Code.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist ausschließlich für Administratoren verfügbar: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und persistiert den letzten erfolgreichen Snapshot. Es gibt `refreshed` sowie anwendungsbezogene `failures` zurück und behält im Fehlerfall die vorherigen Metadaten bei. Die Viewer-Methoden `getTopology` und `getTopologyWorkspace` melden Deklarationsquelle, Erfassungszeitpunkt und Abdeckungswarnungen, ohne Bootstrap-Code zu importieren. Siehe [Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite Viewer-Operation. Sie vergleicht aufbewahrte Archiv-Hashes und Byte-Anzahlen mit dem Release-Katalog, meldet geänderte installierte Einstiegspunkte sowie Framework-Build-Metadaten und erstellt niemals Start-Quittungen. Ihr Node-Gegenstück, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, akzeptiert kanonische Owner-Inventarschlüssel und lässt neben menschlichen Lesern auch authentifizierte Cluster-Dienstidentitäten zu. Beide sind schreibgeschützt, begrenzt und nicht Teil des Status-Pollings. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine Viewer-Operation. Sie gibt mit Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und explizit nicht verifizierte Abdeckung zurück, ohne Anwendungs-Bootstraps bereitzustellen oder zu importieren. Importierte Konfigurationsnamen werden auf denselben Runtime-Scope wie beim Start aufgelöst; der Bericht behält die öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine laufende Inspektion. Siehe [Startbereitschaft prüfen](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Kontooperationen, Infrastruktur-Eigentümerschaft sowie Lifecycle-Quittungen pro Node bereit.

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
| Empfänger-Routing und -Handoff | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Platzierung | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release-Vorbereitung | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
ist ausschließlich für Administratoren verfügbar. Ohne `review` erstellt es eine Vorschau für ein lokales Working-Tree-Gateway-Reload einer einzelnen `lua/*.lua`-Änderung zwischen zwei unterschiedlichen 40-stelligen Git-Commits gegen den eingehängten Checkout und den beibehaltenen Container (`operation: 'reload'` oder `'adopt'`). Die Übergabe des zurückgegebenen 64-stelligen SHA-256-`review`-Digests wendet genau diesen Übergang an und auditiert `project.infrastructure.reload-gateway`, ohne lokale Pfade, Dateiinhalte oder Worker-Beobachtungen zu protokollieren.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide ausschließlich für Administratoren) koordinieren eine geprüfte Wiederherstellung nach einem abgelehnten direkten Gateway-Upload. `reviewGatewayPreparation` verifiziert unter einem Host-Lease beide installierten Anwendungsbäume, den direkten Selektor, die aktive Serving-Generation und die Ablehnungsnachweise und gibt `{ gatewayReview }` zurück. Die Übergabe von `gatewayReview` an `retryPublishedApplications` führt einen einzelnen rein statischen Wiederholungsversuch durch, ohne Anwendungen neu zu installieren, den Selektor zu ändern oder das Gateway neu zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort und behält dabei den Projektnamen, den Registrierungsverlauf, die Einstellungen aktivierter Stacks sowie den Workspace-Namespace bei. Der Basisname des Verzeichnisses stellt keine Umbenennungsanfrage dar. Stoppen Sie laufende oder startende Stacks, bevor Sie ein Projekt in ein anderes Release-Verzeichnis verschieben. Die Konfiguration wird beim nächsten Start aus dem neuen Pfad neu geladen. Ein abgelehnter Pfad lässt die Registrierung unverändert. Verwenden Sie für Updates ein unveränderliches Release-Verzeichnis; ein veränderlicher `current`-Symlink kann andernfalls dazu führen, dass Prozessdefinitionen und installierte Paketidentitäten voneinander abweichen.

Rollen: Alle Lesezugriffe (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern
`viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`; Projekt-CRUD
(`addProject`, `updateProject`, `removeProject`) und Stack-CRUD
(`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) erfordern ebenfalls `admin`. Sie persistieren die Ziel-Intention, keine ausführbare Deployment-Konfiguration. Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und
`stopStack({ project, stack, review?, keepInfrastructure? })` teilen denselben strikten booleschen Modus. Wird er weggelassen oder auf `false` gesetzt, werden die Container des Stacks nach dem Stoppen der Anwendungen entfernt; `true` behält sie samt ihrer Eigentümerschaft bei. Strings, Zahlen und `null` sind ungültig. Der Modus ist Teil des Review-Digests, des Node-Plans und der signierten Cluster-Genehmigung; ein Wechsel macht die Prüfung ungültig. Eine bestätigte Aufbewahrungsquittung verzeichnet `keepInfrastructure: true`, `keptContainers` sowie eine leere `removedContainers`-Liste. Das öffentliche Feld `stopOperation.keepInfrastructure` transportiert den gewählten Modus über Seiten- und Backend-Neuladevorgänge hinweg. Die Aufbewahrung erhält die Release-Auswahl, deaktiviert jedoch genau wie ein vollständiger Stopp den automatischen Anwendungsstart. Sie fügt keinen reinen Administrator-Ausführungspfad hinzu und gewährt einem Viewer keine Berechtigung für Mutationen.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Verschlüsseltes Secret-CRUD.

| Methode | Wirkung |
| ------- | ------- |
| `get({key})` | Ein Secret entschlüsseln und lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte verborgen) |

Immer durch die Rolle `admin` geschützt.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisation (Service-zu-Service, im Cluster-Modus verwendet).

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Sync-Daten abrufen |
| `issueAlertDrill()` | Markierten Testvorfall auf dem Worker für den authentifizierten Controller in die Warteschlange stellen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket auslesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Sync-Zustand |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; Admin- oder Dienstidentität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen Payload-gebundene Datenbanknachweise abschließen (nur Dienstidentität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` kann einen abgerufenen Batch bestätigen oder historische Nachweise abschließen. Administratoren inspizieren und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Die Inspektion ist der Standard. Übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Lese-Rollen der Console sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktionsreplikation nutzt die authentifizierte Mesh-Verbindung des Masters, um `drainBuffer`-Batches von jedem Slave abzurufen. Der Master übernimmt einen Batch, bevor er `ackDrained` aufruft; ausstehende Einträge bleiben für Wiederholungsversuche verfügbar, bis sie bestätigt werden. Abgelehnte Einträge bleiben ausstehend. Dauerhaft verworfene Einträge werden als Fehler protokolliert und explizit bestätigt.

Prüfen Sie bei der Replikationsdiagnose ausstehende Einträge, die letzte Bestätigung, die Erreichbarkeit der Nodes sowie die Mesh-Logs. Ein nicht verfügbarer Messwert bedeutet unbekannt, nicht einen leeren Rückstau.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Wirkung |
| ------- | ------- |
| `getSnapshot({ fresh? }?)` | CPU, Arbeitsspeicher, Mounts, externe Schnittstellen, Container und laufender Daemon des Hosts. Ein frischer Lesevorgang wartet auf eine gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist. |

Die Webapp nutzt dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` gibt Relay-Statistiken an autorisierte Leser und Maschinen-Peers auf dem Master zurück. Worker verwenden das authentifizierte `OmnitronSync`-Protokoll für die Log- und Metrik-Replikation. Ein Controller bestätigt festgeschriebene Daten. Siehe [Replikationsnachweise](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und eigenständige Daemons melden ihre Teilnahme. Ein registrierter Controller meldet zusätzlich sein PostgreSQL-Lease.

| Methode | Wirkung |
| --- | --- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Lease-Aktualität, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokal herabstufen und die Epoche dieses Controllers freigeben |
| `isLeader()` | Ob dieser Node ein bestätigtes aktuelles Lease hält |

Alle Lesezugriffe erfordern Viewer/Operator/Admin oder eine Control-Plane-Dienstidentität.
Ein Step-Down erfordert einen Administrator. Die früheren anonymen Vote- und Heartbeat-Methoden wurden entfernt. Eine Lease-Beobachtung stellt keinen Fence für entfernte Effekte dar; siehe [Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Erfassung und Abfrage verteilter Traces.

| Methode | Wirkung |
| ------- | ------- |
| `ingestSpan(span)` | Einen einzelnen Span übermitteln |
| `ingestBatch({spans})` | Mehrere Spans übermitteln |
| `getTrace({traceId})` | Einen Trace abrufen |
| `queryTraces(filter)` | Nach Service / Dauer / Status / Zeitraum filtern |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Zusammenfassung der Auth-Rollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigung |
| ----------- | ---------------------------------- | --------------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Schreibgeschützte Inspektion |
| `operator`  | `operator`, `admin`                | Lifecycle + Skalierung |
| `admin`     | nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Shutdown, Secrets, Rollenänderungen |
| anonym      | jeder mit Socket-Zugriff           | `ping` sowie öffentliche Anmelde-/Sitzungs-Endpunkte |

Methoden desselben Service können unterschiedliche Rollen erfordern:
- `OmnitronAuth.signIn` ist anonym;
  `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten Aufrufer
  (`@Public({ auth: true })`) und arbeitet auf der eigenen Identität des Aufrufers
  — nicht auf Administratoren beschränkt.
- `OmnitronProject.listProjects` erfordert `viewer`;
  `OmnitronProject.startStack` erfordert `operator`; `OmnitronProject.deleteStack`
  erfordert `admin`.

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
austauschen (`tcp://server:9700`).

### Request-only-Bootstrap-Deklarationen – `defineRequestOnly` {#define-request-only}

Wenn ein versiegeltes Bootstrap-Artefakt Anfragen auf einem verschobenen
Port-Offset annehmen muss, während Hintergrundaufgaben mit Seiteneffekten bis
zur expliziten Verifizierung zurückgestellt werden, exportieren Sie dessen
Definition mit `defineRequestOnly(input, spec)` aus `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Dies filtert reine
Hintergrundmodule ohne Listener-Ports oder exponierte Topologie heraus, wendet
`spec.portOffset` an und versiegelt Lifecycle-Hooks, sodass Metadaten-Reader und
gewöhnliche Prozessbesitzer zurückgestellte Worker nicht versehentlich starten
können.

## Anti-Patterns {#anti-patterns}

- **Aufruf mutierender Methoden über die öffentliche TCP-Ebene ohne RBAC.**
  Methoden auf Operator-Ebene ändern den App-Zustand – stellen Sie sie nur
  hinter einer ordnungsgemäßen Authentifizierung bereit.
- **Langlaufende Aufrufe über RPC.** Einige Methoden (Deploy,
  Backup-Wiederherstellung) können Minuten dauern – bevorzugen Sie
  Fire-and-Forget-Muster (Lauf starten; Status abfragen) gegenüber einem lange
  offen gehaltenen RPC.
- **Senden nicht authentifizierter Telemetrie an den Daemon.** Verwaltete
  Worker behalten Replikationseinträge in ihrer Outbox. Überwachen Sie die
  Zustellung über den registrierten Node und seine Persistenzquittungen.
- **Behandlung von `OmnitronSync` als öffentliche API.** Es handelt sich um
  interne Daemon-zu-Daemon-Kommunikation. Die Struktur kann sich zwischen
  Releases ohne Vorankündigung ändern.

## Release- und Audit-Services {#release-and-audit-services}

`OmnitronRelease` bietet `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`,
`attestOnNode` und `deployments`. Operatoren können `previewTests` verwenden, um
eine Testauswahl bei der angeforderten Projektrevision zu prüfen, bevor ein
Build gestartet wird. Build-Ausführung und Artefaktzustand sind von der
Deployment-Historie getrennt. Siehe [Releases und Verifizierung](./releases.md)
für den Workflow.

`OmnitronAudit` stellt `available` und `list` bereit, beide sind auf
Administratoren beschränkt. Prüfen Sie die Verfügbarkeit, bevor Sie ein leeres
Ergebnis als Beweis dafür interpretieren, dass kein Vorgang stattgefunden hat.
Das Audit-Protokoll zeichnet auf, wer Control-Plane-Änderungen angefordert hat
und welche Ergebnisse diese hatten.

## Console-Verwaltung und SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`,
`revokeSessions`. Siehe [Console-Zugriff](./access.md) für Transaktionen, Audit
und Widerruf.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`,
`read`, `write`, `resize`, `close`. Siehe [SSH-Workspace](./terminal.md) für
Eigentümerschaft, Host-Verifizierung und begrenzte binäre I/O. Beide Services
sind auf einem Master registriert; sie sind keine Benutzerverwaltungs-APIs für
Anwendungen.


## Datei-Workspace-Services {#file-workspace-services}

| Datei | Service-ID | Methoden | Rollenfreigabe |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | authentifizierte Mesh-Service-Identität |

`OmnitronFiles` ist die reine Master-Administrator-API: `roots`,
`archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`,
`rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`,
`uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`,
`transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf revalidiert
die menschliche Autorität; Mutationen und Inhaltslesevorgänge erfordern einen
Audit-Intent.

`OmnitronFileNode.invoke` läuft auf jedem Node und akzeptiert das typisierte
v1-Dateiprotokoll nur für authentifizierte Control-Plane-Service-Peers. Es
implementiert OS-Zugriff, privates Staging und dauerhafte Schreibquittungen. Es
ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe
[Datei-Workspace](./files.md).


Die Empfänger-Operationen zum Stoppen, Fortsetzen, Routing und Handoff in
`OmnitronProject` akzeptieren nur eine authentifizierte Maschinen-Credential.
`stopStack` und `resumeInstalledStack` koordinieren sie im Auftrag eines
Operators. Nodes prüfen Eigentümerschaft und Zulassung, bevor sie eine Wirkung
anwenden. Ihre dauerhaften Quittungen stehen dem Controller nach einer
Transportunterbrechung zur Verfügung.

`OmnitronProject` koordiniert zudem geprüfte additive PostgreSQL-Migrationen
über sechs Methoden (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) und delegiert dabei
Writer-Fencing sowie die dauerhafte Ergebnispersistenz an den unabhängigen
lokalen Unix-Socket-Service `OmnitronPreservedDataOwner` des Empfängers
(`serveMigrationDataOwner` aus `@omnitron-dev/omnitron/recovery-review`).
`OmnitronFlows` stellt zusätzlich `markNotificationsRead` (und `inboxFor` unter
`notifications`) neben `OmnitronAlerts.markNotificationsRead` bereit, um private
Posteingangs-Lesebestätigungen über Netron (`daemon.inbox_changed`) zu
synchronisieren. Container-Mutationen auf `OmnitronInfra` akzeptieren
`ManagedContainerTarget` (`expectedContainerId`), sodass eine veraltete Aktion
nicht auf einen neu erstellten Container einwirken kann. Siehe
[Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der `OmnitronDaemon`-Service + das Auth-Modell
- [Architektur](./architecture.md) — wo diese Services leben
- [CLI](./cli.md) — die meisten Befehle lassen sich hier direkt einer Methode zuordnen
- [Console](./console.md) — die Web-App nutzt dieselben Services
