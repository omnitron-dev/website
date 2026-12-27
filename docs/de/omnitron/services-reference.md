---
sidebar_position: 6
id: "de/omnitron/services-reference"
slug: "/de/docs/omnitron/services-reference"
title: "Services-Referenz"
description: "Jeder vom Daemon bereitgestellte RPC-Service – Namen, Methoden, Rollen."
locale: "de"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# Services-Referenz {#services-reference}

Schlagen Sie unten die Service-ID und die Anzahl der öffentlichen Methoden für den [indizierten Quellcode](../reference/api-index.mdx) nach. Rollen, Transportbeschränkungen und aktivierte Module bestimmen, welche Aufrufe ein Client ausführen kann. Ein lokaler Administrator und ein registrierter Peer verwenden unterschiedliche Services, um eine Flow-Übertragung zu prüfen. [Daemon-Authentifizierung](./daemon.md#auth-flow)

Überprüfen Sie diese Seite vom Stammverzeichnis des Website-Repositorys aus erneut und ersetzen Sie dabei den Beispielpfad
durch Ihren separat bezogenen Omni-Quellcode-Checkout:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Die Prüfung liest jede Service-Klasse und ihre eigenen `@Public`-Methoden aus dem Daemon sowie dem importierten Titan-Health-Service aus und gleicht sie anschließend mit der Tabelle ab. Siehe die
[Anleitung zum Quellcode-Checkout](../community/contributing.md#work-on-the-documentation).

## Kurzübersicht {#quick-index}

| Datei | Service-ID (Netron) | Methoden | Rollenfreigabe (typisch) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | Control-Plane-Lesezugriff (Status); lokaler Unix-Admin (Steuerungsadresse und Console-Veröffentlichung) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (effektive Berechtigungen) + admin (Konten) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktive Benutzersitzung / vertrauenswürdige lokale CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (Lesen) + operator (Ändern) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | gemischt (5 allowAnonymous; 2 authentifiziert) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (Lesen) + admin (Ändern) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (Verlauf) + operator (Deploy/Rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (Abonnieren, Abbestellen, Statistiken) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Lesezugriffe für Viewer und Bestandsänderungen für Operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operators zeigen Graph-Vorschauen an und reichen Raumvorschläge ein. Administratoren verwalten Aktivierungen und Auslieferungen. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator bereitet vor, lädt ein, widerruft, liefert aus und prüft die Empfangsbestätigung des empfangenden Controllers. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Registrierte Service-Identität und Übertragungszulassung für Peer-Probe und Empfangsbestätigung. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Bestandsansicht für Viewer, Container-Steuerung für Operator, eingeschränkte Host- und Gateway-Aktionen |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer für Log-Abfragen und Statistiken, `service_role` für `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Bestandsansicht für Viewer, Bundle-Operationen für Operator, Reparatur, Übungen und Systemübergänge für Admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Jede Operation prüft ihre registrierte Identität, Signatur oder den zeremoniespezifischen Nachweis. [Eigentümer-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktive Benutzersitzung / vertrauenswürdige lokale CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Lesezugriffe und Prüfungen für Viewer, Starten/Stoppen für Operator, Verwaltung von Registrierungen, lokalen Gateway-Neuladevorgängen und dem Empfängerprotokoll für Maschinen-Anmeldedaten durch Administratoren |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Bestandsansicht für Viewer, Testvorschau, Logs, Build und Attestierung für Operator, Bereinigung und Überschreibungen für Admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Instanzadministrator über den privaten lokalen Unix-Socket. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Raum-Aktionen für Operator, auf einen Turn beschränkte Tools und lokal verbundene Adapter. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Control-Plane-Lesezugriffe, eingeschränkte Reparatur- und rein maschinelle Übungsoperationen |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Authentifizierte Relay-Statistiken |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (Lesen); operator/admin (Erfassung) |

Die Cluster-Teilnahme wird auf Controllern, Workern und eigenständigen Daemons bereitgestellt:

| Datei | Service-ID (Netron) | Methoden | Rollenfreigabe |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | authentifizierte Lesezugriffe und Herabstufung durch Administratoren |

Hinzu kommt der Kern-Supervisor:

| Datei | Service-ID | Methoden | Rollenfreigabe |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | gemischt – siehe [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Der Daemon stellt seine rollengeschützte Metrik-Fassade bereit und importiert den Titan-Health-Service:

| Datei | Service-ID | Methoden | Rollenfreigabe |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Lesezugriffe für Viewer/Control-Plane (einschließlich `getStorageStatus`); `flush` für Operator/Control-Plane; `cleanup` und `evictApp` für Admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | öffentliches `live` und `ready`, 5 detaillierte Methoden erfordern Control-Plane-Lesezugriff |

`OmnitronMetrics` erfordert für jede Methode eine Autorisierung. Verwenden Sie `omnitron doctor`, um zu prüfen, welche Diagnosemethoden ein bestimmter Daemon für eine nicht authentifizierte Verbindung freigibt. Eine festgestellte Freigabe wird als `auth.anonymous-surface` gemeldet.

## Namenskonvention {#naming-convention}

Die meisten Service-IDs verwenden die PascalCase-Form `Omnitron<Subsystem>` ohne
Versionssuffix. `Health@1.0.0` bildet die Ausnahme und wird nicht
umbenannt: Die ID ist die eigene versionierte Form von Netron, die von
`@omnitron-dev/titan-health` für jede Anwendung deklariert wird, die das
Modul importiert – sie liegt also nicht im Änderungsbereich von Omnitron. Fragen Sie sie inklusive Suffix
ab.

## Was `availableServices` auflistet {#what-availableservices-lists}

Wenn ein `query_interface` fehlschlägt, protokolliert der Daemon die ihm bekannten IDs.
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

Die CLI und die Webanwendung tun genau das unter der Haube. Typisierte Client-
Schnittstellen werden über den Subpfad `@omnitron-dev/omnitron/dto/services`
veröffentlicht (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); andere Services können über
`queryInterface(serviceId)` untypisiert abgefragt werden.

## Zusammenfassung pro Service {#per-service-summary}

Jeder Unterabschnitt führt die Methoden auf, die Sie direkt aufrufen können. Vollständige
Parameter- und Rückgabetypen finden Sie in `src/services/<name>.rpc-service.ts`
und den dort importierten Typen unter `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Alarmregeln + Zustellung für vom Operator definierte Schwellenwerte (Metrik
überschreitet Wert, App ist N-mal abgestürzt usw.).

| Methode | Auswirkung |
| ------ | ------ |
| `getRules()` | Alle Alarmregeln |
| `createRule(...)` | Neue Regel definieren |
| `updateRule({id, updates})` | Regel aktualisieren |
| `deleteRule({id})` | Regel entfernen |
| `getEvents({ruleId?, status?, limit?})` | Ausgelöste Alarmereignisse |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Als bestätigt markieren |
| `getActiveAlerts()` | Derzeit aktive, ungelöste Alarme |
| `getSummary()` | Aggregierte Zählerstände (offen / bestätigt / behoben) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Benutzerauthentifizierung, Sitzungsverwaltung, JWT-Ausstellung.

| Methode | Auswirkung |
| ------ | ------ |
| `signIn(credentials)` | Sitzung beginnen; gibt JWT + Sitzungs-ID zurück |
| `validateToken({token})` | JWT überprüfen; gibt Claims zurück |
| `validateSession({sessionId})` | Sitzungs-ID überprüfen |
| `refreshSession({sessionId})` | Sitzungsablauf verlängern |
| `signOut({sessionId})` | Sitzung beenden |
| `getActiveSessions()` | Eigene aktive Sitzungen des Aufrufers auflisten |
| `changePassword({oldPassword, newPassword})` | Passwortänderung im Self-Service |

`signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` sind alle als `allowAnonymous` markiert (die Sitzungs-ID bzw. das Token dient als
Anmeldeinformation). `getActiveSessions` und `changePassword` sind
`@Public({ auth: true })` – jeder authentifizierte Aufrufer arbeitet dabei mit
seiner eigenen Identität (nicht auf Admins beschränkt).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Datenbanksicherung, Wiederherstellung, Zeitplanung.

| Methode | Auswirkung |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Einmaliges Backup einer einzelnen Datenbank |
| `createArtifactBackup({project, stack, kind, bucket?})` | Erfasst `storage-objects` (expliziter Bucket) oder `tor-keys` eines Stacks |
| `createAllBackups(...)` | Alle registrierten Datenbanken sichern |
| `createFullBackup(...)` | Vollständiges Backup einschließlich Zustand außerhalb von Datenbanken |
| `listBackups({database?})` | Verfügbare Backups auflisten |
| `restoreBackup({backupId, operationId?})` | Aus einem Backup wiederherstellen |
| `deleteBackup({backupId})` | Eine Backup-Datei löschen |
| `setSchedule({database, cron})` | Wiederkehrende Backups konfigurieren |
| `getSchedule({database})` | Aktuellen Zeitplan lesen |
| `listSchedules()` | Alle konfigurierten Zeitpläne |
| `getBackupStatus()` | Effektives Datenbank-Übertragungsbudget, Zeitplan-Ergebnisse, nächste Läufe und Stack-Abdeckung |
| `removeSchedule({database})` | Einen Zeitplan entfernen |
| `listOperations()` | Ausstehende Backup- und Wiederherstellungsbelege, einschließlich geprüfter unbekannter Backups |
| `getOperation({id})` | Einen aufbewahrten Operationsbeleg lesen, oder `null`, falls nicht vorhanden |
| `cancelOperation({id, revision})` | Abbruch genau der geprüften Operationsrevision anfordern |
| `reconcileOperation({id, revision})` | Aufbewahrte Ausführungsnachweise nach Verlust der Backend-Eigentümerschaft prüfen; den Effekt niemals erneut ausführen |
| `acknowledgeUnknownBackup({id, revision, reason})` | Entscheidung eines Administrators protokollieren, ein neues Backup zuzulassen, während das unbekannte Ergebnis und die Wiederherstellungseinschränkung erhalten bleiben; verfügbar ab 0.4.13 |

Gesteuert durch `omnitron backup`-Befehle. Lesezugriffe (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) erfordern
`viewer`; jede Änderung erfordert `admin`.

Eine Operations-ID identifiziert einen einzelnen Versuch;
ihre Wiederverwendung führt das Backup oder die Wiederherstellung nicht erneut aus. Lesen Sie vor dem Abbruch oder Abgleich
den neuesten Beleg: Eine geänderte Revision wird abgewiesen. Ein Abbruch
kann `cancelling` oder `unknown` zurückgeben, solange der Abschluss unbestätigt ist, und macht
Datenbank-Schreibvorgänge, die bereits durch eine Wiederherstellung angewendet wurden, nicht rückgängig. Der Abgleich beobachtet die
protokollierte Ausführungsressource; er kann weder aus einem fehlenden Prozess auf Erfolg schließen noch
eine unbestätigte Operation erneut ausführen. Die administrative Prüfung erfasst den authentifizierten Akteur
und die genaue Revision; sie zertifiziert kein Archiv und stoppt keinen Executor. Siehe
[Prüfung unbekannter Backups](./cli.md#backup-unknown-review) für Online-/Offline-Zulassung
und die Anforderung an eine kompatible Runtime.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Kompatibilitätszugriff auf ältere Vorgangsdatensätze pro App.

| Methode | Auswirkung |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Lehnt ab: Verwenden Sie den Release-/Stack-Deployment-Workflow |
| `rollback({app, deployedBy?})` | Lehnt vor jeder Mutation ab; wählen Sie das vorherige Release über den Stack-Workflow aus |
| `getHistory({app?, limit?})` | Aufbewahrte Legacy-Vorgangsdatensätze; Labels sind kein Artefaktnachweis |
| `listDeployableApps()` | Leere Liste: Es ist kein Artefakt-Executor pro App installiert |

Historische Strategie-Labels werden als protokollierte Anfragen aufbewahrt, nicht als Nachweis für einen implementierten Rollout.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Erkennung von durch Omnitron verwalteten Zielen über Docker und SSH.

| Methode | Auswirkung |
| ------ | ------ |
| `discoverContainers()` | Lokales Docker scannen |
| `discoverNodes({hosts})` | Angegebene Hosts per SSH scannen |
| `scanAll()` | Kombinierter Scan |

Wird von `omnitron discover` verwendet.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Prozessübergreifender Event-Bus über Netron. Die Webapp abonniert hier für
Live-UI-Aktualisierungen.

| Methode | Auswirkung |
| ------ | ------ |
| `subscribe({channels, ...})` | Einen Abonnenten registrieren; gibt `subscriberId` zurück |
| `unsubscribe()` | Das Abonnement der aufrufenden Verbindung beenden |
| `getStats()` | Anzahl der Abonnenten |

Alle drei Methoden lassen Viewer zu. Die Veröffentlichung erfolgt intern im Daemon.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Node-übergreifende Fleet-Operationen: Nodes registrieren, Workloads abziehen, Rollen festlegen.

| Methode | Auswirkung |
| ------ | ------ |
| `listNodes()` | Alle registrierten Nodes |
| `getNode({nodeId})` | Einen Node inspizieren |
| `getSummary()` | Aggregierter Zustand / Zählerstände |
| `registerNode(registration)` | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | Entfernen |
| `setRole({nodeId, role})` | Einen Node hochstufen / herabstufen |
| `drainNode({nodeId})` | Workloads von einem Node abziehen |

Lesezugriffe (`listNodes`, `getNode`, `getSummary`) erfordern `viewer`;
Mutationen (`registerNode`, `removeNode`, `setRole`, `drainNode`)
erfordern `operator`. Der Scheduler protokolliert die lokale Liveness gegen seine eigene Registrierung.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktive Health-Probes – führt bei Bedarf HTTP- / TCP- / DB-Prüfungen aus.

| Methode | Auswirkung |
| ------ | ------ |
| `checkApp({appName, port?})` | Eine App prüfen |
| `checkApps()` | Jede App prüfen |
| `checkInfrastructure()` | Postgres / Redis / usw. prüfen |
| `checkAll()` | Vollständiger Plattform-Zustandsbericht |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventar der provisionierten Infrastruktur, Container-Steuerung und host-eigener Ingress.

| Methode | Auswirkung |
| ------ | ------ |
| `getState()` | Vollständiger Infrastrukturzustand (Container, Umgebung, Netzwerke) |
| `listContainers()` | Alle verwalteten Container |
| `getConnectionInfo({service})` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Service |
| `getContainerLogs({container, tail?})` | Die letzten Logs eines Containers abrufen |
| `startContainer({container})` | Einen verwalteten Container starten |
| `stopContainer({container})` | Einen verwalteten Container stoppen |
| `removeContainer({container})` | Einen verwalteten Container entfernen |
| `reviewStack` | Eine bestehende Stack-Infrastruktur zur Beibehaltung prüfen, ohne sie abzugleichen |
| `provisionStack` / `inspectHostServices` | Infrastruktur auf dem ausführenden Host abgleichen oder inspizieren |
| `observeHostStartup` | Ausgewählte Host-Units abfragen, ohne Befehlszeilen, Logs oder Zugangsdaten zu lesen |
| `selectGatewayModule` | Das geprüfte Lua-Modul auf einem beibehaltenen Gateway während des Empfänger-Stopps verifizieren und auswählen |
| `configureHostIngress` / `getHostIngress` | Ingress-Eigentümerschaft konfigurieren oder konfigurierten/beobachteten Zustand lesen |
| `checkHostIngress` / `validateHostIngress` | Vorgeschlagene Änderung prüfen und Veröffentlichungseingaben validieren |
| `applyHostIngress` / `removeHostIngress` | Den Ingress eines Eigentümers mit Generationsprüfungen veröffentlichen oder entfernen |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Einen Eigentümer wiederherstellen oder eine Übernahme anhand der erwarteten Generation rückgängig machen |
| `recoverHostIngress` | Eine unterbrochene Ingress-Veröffentlichung wiederherstellen |

Viewer dürfen Inventar und Logs lesen. Das Starten, Stoppen und Entfernen von
Containern erfordert einen Operator oder Administrator. Verbindungsdetails, Provisionierung,
Host-Inspektion und Gateway-Auswahl lassen Operatoren, Administratoren und authentifizierte
Maschinen zu. Ingress-Konfiguration, Rollback von Übernahmen und Wiederherstellung erfordern `admin`
oder `service_role`. Ein Service-Credential gewährt nur die Methoden, die es zulassen.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes-Integration.

| Methode | Auswirkung |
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

Gesteuert durch `omnitron k8s ...`. Jede Methode erfordert `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log-Abfrage und -Streaming.

| Methode | Auswirkung |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logs filtern |
| `getLogStats()` | Log-Größe + Rotationsstatistiken pro App |
| `getIngestionStats()` | Aufgenommene / verworfene Gesamtwerte und Puffertiefe |
| `streamLogs({app?, level?, search?, tail?, since?})` | Letzte `tail`-Einträge, älteste zuerst (Standard: 100) |

`omnitron logs` ruft `queryLogs` oder `streamLogs` auf. Beachten Sie, dass der
Volltextfilter `search` und nicht `grep` heißt und dass `streamLogs` ein
Polling-Aufruf ist – er gibt eine Seite zurück, die beim aktuellen Zeitpunkt endet, und hält kein
Abonnement offen.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Verwenden Sie `OmnitronNodes`, um eine registrierte Maschine zu prüfen, deren Zustandshistorie einzusehen oder ihre Software zu verwalten. Siehe [Linux-Auslieferung und -Wiederherstellung](./cluster.md#linux-system-delivery) für die Reihenfolge der Operationen.

| Methodenkategorie | Methoden |
| --------------- | ------- |
| Inventar | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Prüfungen | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historie | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Sonstiges | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Entfernter Daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh und Telemetrie | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Historische Reparatur (Admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle-Operationen | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Übung zur Alarmzustellung](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Passive Stage-Wiederherstellung | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Systemauslieferung und -aktivierung | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Upgrades | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Verwaltetes Backend-Rollout | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Enthält die Uptime-Bar-Logik, mit der die Webapp
grüne/gelbe/rote Verfügbarkeitsbalken zeichnet.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec- und Shell-Automatisierung, gemeinsam genutzt von Console, CLI und lokalem MCP. Seit Omnitron 0.4.13 teilen sich `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` und stabile, vom Aufrufer generierte Run-IDs denselben dauerhaften Ausführungsvertrag. Alle Methoden erfordern `admin`; eine menschliche Sitzung wird an der Service-Grenze erneut validiert. Mutationen müssen vor dem Wirksamwerden eine Audit-Absicht protokollieren.

| Methode | Auswirkung |
| ------ | ------ |
| `createPipeline(definition)` | Eine Pipeline definieren |
| `updatePipeline({id, definition, expectedRevision})` | Die geprüfte Definition bedingt ersetzen und dabei ihre ID sowie Run-Historie beibehalten |
| `getPipeline({id})` | Eine Pipeline, ihre Revision und die Fähigkeit zur bedingten Aktualisierung lesen |
| `listPipelines()` | Alle registrierten Definitionen auflisten |
| `listWorkspace({project, stack?, limit?})` | Die Definitionen und historischen Run-Zusammenfassungen für den ausgewählten Workspace zurückgeben. Definitionen verwenden ihre aktuellen Ziele und Runs verwenden die bei der Zulassung protokollierten Ziele. |
| `deletePipeline({id})` | Eine Pipeline entfernen |
| `prepareRun({runId, id, expectedRevision, params?})` | Eine stabile Anfrage persistieren, ohne sie auszuführen |
| `startRun({runId, expectedDigest, params?})` | Die geprüfte Anfrage einmalig beanspruchen oder deren vorhandenen Beleg wiederherstellen |
| `resumeRun({runId, expectedDigest, params?})` | Den geprüften Checkpoint fortsetzen, abgeschlossene Arbeit bewahren und unsichere Effekte blockieren |
| `reconcileRun({runId})` | Entfernte Startbelege ohne Dispatch prüfen und Zielkonvergenz oder unbekanntes Ergebnis beibehalten |
| `executePipeline({runId, id, expectedRevision, params?})` | Vorbereiten und starten über denselben stabilen Run-ID-Vertrag |
| `cancelRun({runId})` | Abbruch anfordern und die eigene Ausführung abwarten |
| `getRunStatus({runId})` | Ein Run mit begrenzter Ausgabe pro Schritt und Diagnoseinformationen |
| `listRuns({pipelineId?, limit?})` | Begrenzte Verlaufszusammenfassungen; schließt Schrittausgabe und Parameter aus |

Siehe [Xec-Automatisierung](./automation.md) für Ausführungsgrenzen, Revisionsprüfung, Abbruch und Fehlerwiederherstellung. Ein Schritt mit `kind: "release"` trägt ein `PipelineReleaseTarget`: registriertes Projekt, Stack, App, Identität des Producer-Artefakts und paketrelativer kompilierter Einstiegspunkt. Der verifizierte residente Eigentümer stellt die ausführbare Datei bereit. `PipelineReleaseExecution`-Datensätze pro Versuch halten beobachtete Installations- und Eigentümernachweise getrennt von der gespeicherten Definition. Siehe [angepinnte Release-Schritte](./automation.md#execute-a-pinned-release). Ein Kindprozess ist keine Sandbox für nicht vertrauenswürdigen Agentencode.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` ist ausschließlich Administratoren vorbehalten: Es erfasst Bootstrap-Deklarationen in begrenzten Kindprozessen und speichert den letzten erfolgreichen Snapshot dauerhaft. Es gibt `refreshed` sowie anwendungsspezifische `failures` zurück und behält bei einem Fehlschlag die vorherigen Metadaten bei. Die Viewer-Methoden `getTopology` und `getTopologyWorkspace` melden Deklarationsquelle, Erfassungszeitpunkt und Abdeckungswarnungen, ohne Bootstrap-Code zu importieren. Siehe [Deklarationsabdeckung](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` ist eine explizite Viewer-Operation. Sie vergleicht aufbewahrte Archiv-Hashes und Byte-Anzahlen mit dem Release-Katalog, meldet geänderte installierte Einstiegspunkte sowie Framework-Build-Metadaten und erstellt niemals Start-Quittungen. Ihr Node-Gegenstück `OmnitronDaemon.inspectInstalledArtifacts({ names })` akzeptiert kanonische Owner-Inventarschlüssel und lässt neben menschlichen Lesern auch authentifizierte Cluster-Dienstidentitäten zu. Beide sind schreibgeschützt, begrenzt und nicht Teil des Status-Pollings. Siehe [Release-Nachweise](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` ist eine Viewer-Operation. Sie liefert mit Zeitstempeln versehene Voraussetzungsprüfungen, geplante Änderungen und explizit nicht verifizierte Abdeckungsbereiche, ohne Bereitstellungen vorzunehmen oder Anwendungs-Bootstraps zu importieren. Importierte Konfigurationsnamen werden auf denselben Runtime-Bereich aufgelöst wie beim Start; der Bericht behält die öffentlichen Projekt- und Stack-Namen bei. Gleichzeitige Leser teilen sich eine laufende Inspektion. Siehe [Startbereitschaft vor dem Start](./console.md#stacks).

Die Projekt- und Stack-Registry stellt Release-Prüfungen, Konto-Operationen, Infrastruktur-Eigentümerschaft und Lifecycle-Quittungen pro Node bereit.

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
| Empfänger-Routing und Übergabe | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Platzierung | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Release-Vorbereitung | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migration und Wiederherstellung | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Deployment | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
ist ausschließlich Administratoren vorbehalten. Ohne `review` erstellt es eine
Vorschau eines lokalen Gateway-Reloads aus dem Arbeitsverzeichnis für eine einzelne
`lua/*.lua`-Änderung zwischen zwei unterschiedlichen 40-stelligen Git-Commits
gegenüber dem eingehängten Checkout und dem beibehaltenen Container
(`operation: 'reload'` oder `'adopt'`). Die Übergabe des zurückgegebenen
64-stelligen SHA-256-`review`-Digests wendet genau diesen Übergang an und
protokolliert das Audit-Ereignis `project.infrastructure.reload-gateway`, ohne
lokale Pfade, Dateiinhalte oder Worker-Beobachtungen aufzuzeichnen.

`reviewGatewayPreparation` und `retryPublishedApplications` (beide ausschließlich
für Administratoren) koordinieren eine geprüfte Wiederherstellung nach einem
abgelehnten direkten Gateway-Upload. `reviewGatewayPreparation` verifiziert unter
einem Host-Lease beide installierten Anwendungsbäume, den direkten Selektor, die
ausliefernde Generation sowie den Ablehnungsnachweis und gibt `{ gatewayReview }`
zurück. Die Übergabe von `gatewayReview` an `retryPublishedApplications` führt
einen einzelnen rein statischen Wiederholungsversuch durch, ohne Anwendungen neu
zu installieren, den Selektor zu ändern oder das Gateway neu zu laden.

`updateProject({ name, path })` ändert den registrierten Speicherort unter
Beibehaltung des Projektnamens, der Registrierungshistorie, der Einstellungen für
aktivierte Stacks und des Workspace-Namespace. Der Basisname des Verzeichnisses
stellt keine Umbenennungsanfrage dar. Stoppen Sie laufende bzw. startende Stacks,
bevor Sie ein Projekt in ein anderes Release-Verzeichnis verschieben. Die
Konfiguration wird beim nächsten Start vom neuen Pfad neu geladen. Ein abgelehnter
Pfad lässt die Registrierung unverändert. Verwenden Sie für Updates ein
unveränderliches Release-Verzeichnis; ein veränderlicher `current`-Symlink kann
andernfalls dazu führen, dass Prozessdefinitionen und installierte
Paketidentitäten voneinander abweichen.

Rollen: Alle Lesezugriffe (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) erfordern
`viewer`; `startStack`, `stopStack` und `resumeInstalledStack` erfordern `operator`; Projekt-CRUD
(`addProject`, `updateProject`, `removeProject`) und Stack-CRUD
(`createStack`, `deleteStack`) erfordern `admin`. Ziel-Mutationen (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) erfordern ebenfalls `admin`. Sie speichern die
Ziel-Intention dauerhaft, nicht die ausführbare Deployment-Konfiguration. Siehe den [Workspace-Vertrag](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` und
`stopStack({ project, stack, review?, keepInfrastructure? })` teilen sich denselben
strikten booleschen Modus. Wird er weggelassen oder auf `false` gesetzt, werden die
Container des Stacks nach dem Stoppen der Anwendungen entfernt; `true` behält sie
sowie ihre Eigentümerschaft bei. Zeichenketten, Zahlen und `null` sind ungültig. Der
Modus ist Bestandteil des Review-Digests, des Node-Plans und der signierten
Cluster-Genehmigung; ein Wechsel macht das Review ungültig. Eine bestätigte
Beibehaltungsquittung verzeichnet `keepInfrastructure: true`, `keptContainers` und
eine leere `removedContainers`-Liste. Das öffentliche Feld
`stopOperation.keepInfrastructure` überträgt den gewählten Modus über Seiten- und
Backend-Neuladevorgänge hinweg. Die Beibehaltung bewahrt die Release-Auswahl,
deaktiviert jedoch wie ein vollständiger Stopp den automatischen Anwendungsstart.
Sie fügt keinen reinen Administrator-Ausführungspfad hinzu und gewährt einem Viewer
keine Berechtigung für Mutationen.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD für verschlüsselte Secrets.

| Methode | Wirkung |
| ------- | ------- |
| `get({key})` | Eines entschlüsseln und lesen |
| `set({key, value})` | Verschlüsseln und speichern |
| `delete({key})` | Entfernen |
| `list()` | Schlüssel auflisten (Werte verborgen) |

Stets durch die Rolle `admin` geschützt.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon-übergreifende Zustandssynchronisierung (Service-zu-Service, im Cluster-Modus
verwendet).

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Ausstehende Synchronisierungsdaten abrufen |
| `issueAlertDrill()` | Einen markierten Testvorfall auf dem Worker für den authentifizierten Controller in die Warteschlange stellen |
| `inspectAlertDrill(ticket)` | Worker-Nachweise für das ursprüngliche Ticket auslesen. Beide Drill-Methoden erfordern `service_role`. |
| `ackDrained({ids})` | Bestätigen, was der Aufrufer dauerhaft übernommen hat |
| `getSyncStatus()` | Aktueller Synchronisierungsstatus |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Eine begrenzte Seite aufbewahrter historischer Metriken lesen; Admin- oder Dienstidentität |
| `acknowledgeReconciliation({proofs})` | Aufbewahrte Nachweise gegen Payload-gebundene Datenbankbelege abgleichen (nur Dienstidentität) |

`drainBuffer` und `readUnverifiedMetrics` akzeptieren Administratoren und authentifizierte Maschinen. Nur `service_role` kann einen abgerufenen Batch bestätigen oder historische Nachweise abgleichen. Administratoren prüfen und reparieren Datensätze über `OmnitronNodes.reconcileNodeMetrics` auf dem Controller. Die Prüfung ist das Standardverhalten. Übergeben Sie `restore: true` für eine Reparatur. Der Controller bindet jeden Batch an seine authentifizierte Node-Verbindung. Alle Lese-Rollen der Console sowie die authentifizierte Maschine können `getSyncStatus` aufrufen.

Die Produktiv-Replikation nutzt die authentifizierte Mesh-Verbindung des Masters,
um `drainBuffer`-Batches von jedem Slave abzurufen. Der Master übernimmt einen
Batch, bevor er `ackDrained` aufruft; ausstehende Einträge bleiben für einen
erneuten Versuch verfügbar, bis sie bestätigt werden. Abgelehnte Einträge bleiben
ausstehend. Dauerhaft verworfene Einträge werden als Fehler protokolliert und
explizit bestätigt.

Prüfen Sie bei der Diagnose der Replikation ausstehende Einträge, die letzte
Bestätigung, die Erreichbarkeit der Nodes und die Mesh-Protokolle. Ein nicht
verfügbarer Messwert ist unbekannt und kein leerer Rückstand.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Host-Inventar.

| Methode | Wirkung |
| ------- | ------- |
| `getSnapshot({ fresh? }?)` | Host-CPU, Arbeitsspeicher, Mounts, externe Schnittstellen, Container und laufender Daemon. Ein frisches Auslesen wartet auf eine gemeinsame Erfassung, wenn der zwischengespeicherte Snapshot veraltet ist. |

Die Webapp nutzt dies für die Host-Info-Karte.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` gibt Relay-Statistiken an autorisierte Leser und Maschinen-Peers auf dem Master zurück. Worker verwenden das authentifizierte `OmnitronSync`-Protokoll für die Log- und Metrik-Replikation. Ein Controller bestätigt übertragene Daten. Siehe [Replikationsnachweise](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller, Worker und eigenständige Daemons melden ihre Teilnahme. Ein eingebundener Controller meldet zusätzlich seinen PostgreSQL-Lease.

| Methode | Wirkung |
| ------- | ------- |
| `getClusterState()` | Autorität, Grund, dauerhafte Epoche, Lease-Aktualität, beobachteter Leader und Peer-Anzahl |
| `stepDown()` | Lokal herabstufen und die Epoche dieses Controllers freigeben |
| `isLeader()` | Ob dieser Node einen bestätigten aktuellen Lease hält |

Alle Lesezugriffe erfordern Viewer/Operator/Admin oder eine
Control-Plane-Dienstidentität. Ein Step-down erfordert einen Administrator. Die
früheren anonymen Abstimmungs- und Heartbeat-Methoden wurden entfernt. Eine
Lease-Beobachtung stellt keinen Fence für Remote-Auswirkungen dar; siehe
[Cluster-Koordination](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Erfassung und Abfrage verteilter Traces.

| Methode | Wirkung |
| ------- | ------- |
| `ingestSpan(span)` | Einen einzelnen Span senden |
| `ingestBatch({spans})` | Mehrere senden |
| `getTrace({traceId})` | Ein Trace |
| `queryTraces(filter)` | Nach Service / Dauer / Status / Zeitraum filtern |
| `getServiceMap()` | Abgeleitete Service-Aufruf-Topologie |

## Zusammenfassung der Authentifizierungsrollen {#auth-role-recap}

| Rolle       | Mitglieder                         | Typische Berechtigung |
| ----------- | ---------------------------------- | --------------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Schreibgeschützte Inspektion |
| `operator`  | `operator`, `admin`                | Lifecycle + Skalierung |
| `admin`     | nur `admin`                        | Beliebige Ausführung, Automatisierung, SSH, Herunterfahren, Secrets, Rollenänderungen |
| anonym      | jeder mit Socket-Zugriff           | `ping` und öffentliche Anmelde-/Sitzungs-Endpunkte |

Methoden desselben Services können sich in der erforderlichen Rolle unterscheiden:
- `OmnitronAuth.signIn` ist anonym;
  `OmnitronAuth.getActiveSessions` erfordert einen beliebigen authentifizierten Aufrufer
  (`@Public({ auth: true })`) und arbeitet auf der eigenen Identität des Aufrufers
  — nicht auf Admin beschränkt.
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

Derselbe Code funktioniert auch gegen einen entfernten Daemon, indem Sie einfach die URL austauschen (`tcp://server:9700`).

## Anti-Patterns {#anti-patterns}

- **Aufruf von mutierenden Methoden über die öffentliche TCP-Ebene ohne RBAC.** Methoden auf Operator-Ebene ändern den Anwendungszustand — stellen Sie sie nur hinter einer geeigneten Authentifizierung bereit.
- **Langlaufende Aufrufe über RPC.** Einige Methoden (Deployment, Backup-Wiederherstellung) können mehrere Minuten dauern — bevorzugen Sie Fire-and-Forget-Muster (Ausführung starten, Status abfragen) gegenüber einer lange gehaltenen RPC-Verbindung.
- **Senden nicht authentifizierter Telemetrie an den Daemon.** Verwaltete Worker behalten Replikationseinträge in ihrer Outbox. Überwachen Sie die Zustellung über den registrierten Node und seine Persistenzbelege.
- **Behandlung von `OmnitronSync` als öffentliche API.** Es handelt sich um interne Daemon-zu-Daemon-Kommunikation. Die Struktur kann sich zwischen Releases ohne Ankündigung ändern.

## Release- und Audit-Services {#release-and-audit-services}

`OmnitronRelease` stellt `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` und
`deployments` bereit. Operatoren können `previewTests` verwenden, um eine Testauswahl für die
angeforderte Projektrevision zu prüfen, bevor ein Build gestartet wird. Build-Ausführung und Artefaktzustand sind von der Deployment-Historie getrennt. Den Workflow finden Sie unter [Releases und Verifizierung](./releases.md).

`OmnitronAudit` stellt `available` und `list` bereit, die beide auf Administratoren beschränkt sind.
Prüfen Sie die Verfügbarkeit, bevor Sie ein leeres Ergebnis als Beweis dafür interpretieren, dass kein
Vorgang stattgefunden hat. Das Audit-Protokoll zeichnet auf, wer Control-Plane-Änderungen angefordert hat und welche Ergebnisse diese hatten.

## Console-Administration und SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Informationen zu Transaktionen, Audit und Widerruf finden Sie unter [Console-Zugriff](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Informationen zu Eigentümerschaft, Host-Verifizierung und begrenzter binärer I/O finden Sie unter [SSH-Workspace](./terminal.md). Beide Services sind auf einem Master registriert; es handelt sich nicht um APIs zur Benutzerverwaltung von Anwendungen.


## Datei-Workspace-Services {#file-workspace-services}

| Datei | Service-ID | Methoden | Rollen-Gate |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | Admin + aktive menschliche Sitzung / vertrauenswürdige lokale CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | Authentifizierte Mesh-Service-Identität |

`OmnitronFiles` ist die reine Master-Administrator-API: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Jeder Aufruf überprüft die menschliche Berechtigung erneut; Mutationen und Inhaltslesevorgänge erfordern eine Audit-Absicht.

`OmnitronFileNode.invoke` läuft auf jedem Node und akzeptiert das typisierte v1-Dateiprotokoll ausschließlich für authentifizierte Control-Plane-Service-Peers. Es implementiert den OS-Zugriff, privates Staging und dauerhafte Schreibbelege. Es ist kein Browser- oder Anwendungs-RPC-Proxy. Siehe [Datei-Workspace](./files.md).


Die Empfänger-Operationen zum Stoppen, Fortsetzen, Routing und zur Übergabe in `OmnitronProject` akzeptieren nur eine authentifizierte Maschinen-Anmeldeinformation.
`stopStack` und `resumeInstalledStack` koordinieren diese im Auftrag eines Operators.
Nodes überprüfen Eigentümerschaft und Zulassung, bevor sie eine Änderung anwenden. Ihre dauerhaften
Belege stehen dem Controller nach einer Transportunterbrechung zur Verfügung.

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — der Service `OmnitronDaemon` + das Authentifizierungsmodell
- [Architektur](./architecture.md) — wo diese Services angesiedelt sind
- [CLI](./cli.md) — die meisten Befehle lassen sich direkt auf eine Methode hier abbilden
- [Console](./console.md) — die Web-App verwendet dieselben Services
