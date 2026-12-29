---
sidebar_position: 9
id: "de/omnitron/cluster"
slug: "/de/docs/omnitron/cluster"
title: "Cluster + Flotte"
description: "Multi-Node-Omnitron — Leader-Election, Statusreplikation, Flottenoperationen."
locale: "de"
canonicalId: "omnitron/cluster"
canonicalSha256: "1fd88246587d1191"
---

# Cluster + Flotte {#cluster-fleet}

Wenn Sie Omnitron auf mehr als einem Node betreiben, übernehmen zwei Subsysteme
die Koordination: **Cluster** (Leader-Election, Control-Plane-Konsistenz) und
**Flotte** (Node-Inventar, node-übergreifende Abfragen).

Diese Seite behandelt beide Subsysteme. Betreiber von Einzel-Node-Setups können
diesen Abschnitt überspringen — nichts davon läuft, ohne dass
`cluster.enabled: true` gesetzt ist oder Flotten-Nodes registriert wurden.

Verifiziert gegen `apps/omnitron/src/cluster/` und
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Eine visuelle Einführung in Owner, Guardian, Node-Topologie und die
Console-Terminologie finden Sie im [Architekturleitfaden](./architecture.md).

## Zwei Rollen, zwei Schichten {#two-roles-two-layers}

| Schicht | Konzept | Service-ID |
| ------- | ------- | ---------- |
| Cluster | Leader / Follower innerhalb einer kleinen Gruppe von Daemons | `OmnitronCluster` |
| Flotte | Node-Inventar, node-übergreifende Flottenoperationen | `OmnitronFleet`, `OmnitronNodes` |
| Statussynchronisierung | Batch-Replikation von Daemon zu Daemon | `OmnitronSync` |

Ein Daemon in `role: master` bildet die Control Plane. Ein Daemon in
`role: slave` läuft autonom und synchronisiert sich über `OmnitronSync` zurück
zum Master. Die optionale Cluster-Koordination beobachtet den aktuellen
Datenbank-Lease-Inhaber über `OmnitronCluster`; sie überträgt nicht automatisch
die Anwendungs-Ownership.

## Wann was verwenden {#when-to-use-what}

| Setup | Einsatz |
| ----- | ------- |
| Einzelne Maschine, kein HA erforderlich | Keines von beiden — Standard `role: master`, kein Cluster |
| Mehrere Maschinen, kein Leader-Konzept (jeder Daemon unabhängig) | Flotte — Nodes registrieren, über alle hinweg abfragen |
| Mehrere Controller mit gemeinsamer Autoritätsbeobachtung | Optionale PostgreSQL-Lease-Koordination; externe Effekte erfordern weiterhin Empfänger-Fencing |
| Multi-Region mit autonomen Edge-Instanzen, die auf einen zentralen Master synchronisieren | Flotte + Master-Slave-Rollenmuster (kein Cluster erforderlich) |

## PostgreSQL-autoritative Koordination {#postgresql-authoritative-coordination}

`LeaderElection` verwendet nun den optionalen Provider
`@omnitron-dev/titan-database/coordination`. Eine Zeile in
`titan_database_leases` erfasst die Controller-Identität, eine neue Inkarnation
für jede Prozesslebensdauer, eine persistente Dezimal-Epoche sowie die von
PostgreSQL gemessene Ablaufzeit. Die Migration `016_cluster_lease` legt diese
Tabelle über die Migrations-Fassade von Omnitron an. Der Provider erstellt beim
Start keine Tabellen.

Dies ersetzt die frühere Peer-Election-Implementierung. `requestVote` und
`leaderHeartbeat` sind keine RPC-Methoden mehr. Ein Remote-Aufrufer kann sich
weder selbst zum Leader erklären noch einen Term ändern oder Wahlen
unterdrücken. Alle verbleibenden Cluster-RPC-Methoden erfordern eine
authentifizierte Autorität.

Erwerb und Verlängerung werden synchron committet. Bewerber serialisieren sich
über dieselbe Datenbankzeile; beim Freigeben eines Leases bleibt die Epoche
erhalten, anstatt gelöscht zu werden. Ein neuer Eigentümer erhält eine höhere
Epoche. Eine abgelaufene Zuteilung kann nicht verlängert werden, und ein alter
Eigentümer kann das Lease seines Nachfolgers nicht freigeben. Dezimal-Strings
bewahren Epochen jenseits des sicheren Integer-Bereichs von JavaScript.

PostgreSQL stellt [konfliktbewusstes Einfügen](https://www.postgresql.org/docs/current/sql-insert.html),
[Zeilensperren](https://www.postgresql.org/docs/current/explicit-locking.html) und
[die Datenbankuhr](https://www.postgresql.org/docs/current/functions-datetime.html)
bereit. Alle Bewerber müssen dieselbe beschreibbare Datenbank nutzen. Deren
Recovery-/Failover-Richtlinie muss committete Epochen bewahren. Hierbei handelt
es sich um eine datenbankgestützte Koordination, nicht um ein eigenständiges
Raft-Quorum oder ein repliziertes Omnitron-Befehlslog.

### Autorität und Effekt-Fencing {#authority-and-effect-fencing}

Ein Worker lässt den Stopp eines verwalteten Stacks erst zu, nachdem er die
Ed25519-Signatur des Controllers verifiziert und das aktuelle Lease auf dem
beschreibbaren PostgreSQL-Primary gelesen hat. Der signierte Plan bindet das
registrierte Cluster und den Node, das Quellprojekt und den Stack, die
Owner-Revision, die Anwendungsgenerationen, unveränderliche Container-IDs sowie
die Ablaufzeit. Der Worker merkt sich die höchste akzeptierte Epoche in seinem
persistenten Zustand. Er prüft die Autorität erneut zwischen dem Herunterfahren
der Anwendung, dem Zurückbauen der Infrastruktur und dem Entfernen der
Container. Ein verlorenes Lease kann zu einem teilweisen Stopp führen. Prüfen
Sie das Ergebnis pro Node und holen Sie einen neuen Plan vom aktuellen Leader
ein, bevor Sie fortfahren. Vor einem Übergang zugelassene Arbeit kann
abgeschlossen werden. Ein nicht erreichbarer Node bleibt unbestätigt.

Verwenden Sie `PostgresLeaseStore.withLease` für Effekte innerhalb derselben
PostgreSQL-Transaktion. Das Empfängerprotokoll unterstützt `stack.stop` und
`stack.resume-installed`. Die Wiederherstellung bindet den letzten Node-Stopp,
Anwendungsgenerationen, das beibehaltene Release, die Startkonfiguration und die
Platzierung an eine neue signierte Operation. Jeder Node prüft das aktive Lease,
bevor er seinen Owner öffnet und bevor er jeden einzelnen Start auslöst. Ein
bereits zugelassener Start darf über einen Führungswechsel hinweg abgeschlossen
werden. Spätere Starts erfordern die aktuelle Autorität. Ein Wiederherstellungsplan
hat ein Zulassungsfenster von fünf Minuten. Neue Deployments und die
Infrastrukturbereitstellung benötigen separate Empfänger-Adapter. Siehe
[Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).
Ein zustandsbehaftetes Failover erfordert zusätzlich ein vom Datendienst
durchgesetztes Fence. Siehe die [Auslieferungsgates](./release-readiness.md).

Der Controller begrenzt die lokale Aktualität bereits **vor** seiner
Datenbankanfrage mithilfe monotoner Zeit und einer Wall-Clock-Ablaufprüfung für
den Fall eines Host-Suspends. Eine verspätete Antwort kann keine neue volle
Lebensdauer starten. Ein Datenbankfehler, eine verpasste Verlängerung oder eine
abgelaufene Bestätigung stuft den Controller zum Follower herab. Ausstehende
Anfragen können ihn nach einem Herunterfahren oder einem vom Operator
angeforderten Step-down nicht wiederbeleben.

### Controller oder Worker registrieren {#enroll-a-controller-or-worker}

Wenden Sie die Omnitron-Migration `016_cluster_lease` auf die gemeinsame
Autoritätsdatenbank an. Konfigurieren Sie die Umgebung des Daemon-Dienstes mit
`OMNITRON_CLUSTER_DATABASE_URL`. Geben Sie Controllern `SELECT`, `INSERT` und
`UPDATE` auf `titan_database_leases`. Worker benötigen nur `SELECT`.
Remote-Verbindungen erfordern `sslmode=verify-full`. Verwenden Sie eine
Datenbank-Failover-Richtlinie, die bestätigte Lease-Schreibvorgänge bewahrt.

Setzen Sie die folgenden Felder in der privaten `$OMNITRON_HOME/config.json` der
Instanz. Verwenden Sie bei allen Teilnehmern dieselbe Cluster-ID und pro
Installation eine eindeutige, stabile Empfänger-ID. Fixieren Sie die passende
`nodeId` jedes Ziels in seiner Stack-Topologie. Die Adresse eines Nodes kann
sich unabhängig von der Identität ändern, die eine Zuweisung angenommen hat.

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

Die beiden Timing-Felder sind optional. Jedes Lease muss mindestens drei
Heartbeat-Intervalle abdecken. Controller benötigen für die Wahl außerdem eine
lokale Flotten-Identität. Die persistente Registrierung eines Workers lehnt eine
fehlende Konfiguration oder eine abweichende Identität beim Neustart ab. Gewöhnliche
Single-Controller-Flotten können den standardmäßigen deaktivierten Modus verwenden.

## `OmnitronCluster`-RPC-Service {#omnitroncluster-rpc-service}

| Methode | Authentifizierung | Effekt |
| --- | --- | --- |
| `getClusterState()` | Viewer/Operator/Admin oder Control-Plane-Service | Koordination, Autoritätsgrund, Epoche, beobachteter Leader und Lease-Aktualität |
| `stepDown()` | Administrator | Lokal herabstufen, diese Epoche freigeben und ein Lease-Intervall warten, bevor erneut konkurriert wird |
| `isLeader()` | Viewer/Operator/Admin oder Control-Plane-Service | Ob dieser Controller derzeit über eine bestätigte, aktuelle Zuteilung verfügt |

```bash
omnitron cluster status
omnitron cluster step-down
```

Der Status umfasst `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` sowie
die von diesem Backend unterstützten Empfängeroperationen in `fencedOperations`.
Verwenden Sie `omnitron --json cluster status` in der Automatisierung.
`participant` unterscheidet zwischen einem Controller, einem registrierten Worker
und einem eigenständigen Daemon. Worker melden ihre registrierte Identität. Ein
Legacy-Peer ohne Diagnostics-Service liefert eine unbekannte Teilnahme und einen
CLI-Exit-Status ungleich null. Der Recovery-Preflight prüft die Berechtigungen
des Prozess-Eigentümers und die aufbewahrten Nachweise separat.
`term` ist ein Dezimal-Epochen-String oder `null`, wenn keine Autorität
beobachtet wurde. Eine abgelaufene Beobachtung hat keine `leaderId`. Das frühere
Feld `votedFor` wurde entfernt. Die CLI meldet dieselbe Autorität und dieselben
Gründe, die auch an die Node-Diagnose der Console zurückgegeben werden.

Wenn eine Lease-Freigabe nicht bestätigt werden kann, meldet der Step-down einen
Fehler; der lokale Controller bleibt herabgestuft und das Datenbank-Lease läuft
regulär ab. Es wird niemals behauptet, dass bereits ein anderer Controller
übernommen hat. Ein Herunterfahren des Prozesses macht zudem ausstehende
Erwerbs-/Verlängerungsergebnisse ungültig, bevor die Autorität freigegeben wird.

### Upgrade-Grenze {#upgrade-boundary}

Bereiten Sie die additive Schemaerweiterung vor und bewahren Sie ein
verifiziertes Rollback-Artefakt auf, bevor Sie ein Backend ersetzen. Bestehende
Master/Slave-Prozesse müssen die Cluster-Koordination nicht aktiviert haben.
Mischen Sie in einer aktivierten Control Plane keine Legacy-Peer-Election-Controller
und Lease-Controller: Deaktivieren Sie die Legacy-Wahl auf allen Teilnehmern,
bevor Sie den neuen Koordinationsmodus zulassen. Diese Änderung allein überträgt
weder laufende Workloads noch beweist sie die Sicherheit eines zustandsbehafteten
Failovers.

## Konfigurationssynchronisierung — `ConfigSyncService` {#config-sync--configsyncservice}

Der Daemon erstellt einen Konfigurations-Hash-Tracker, sobald der Cluster-Start auf
einem Controller erfolgreich war. Der Tracker stellt Vergleichs- und
Synchronisierungshilfen bereit. Eine automatische Verteilung von Ecosystem-Dateien
zwischen Controllern ist nicht in den Daemon-Start integriert. Stellen Sie
geprüfte Deklarationen auf jedem Controller unabhängig bereit.

## `OmnitronFleet`-RPC-Service — Node-Inventar {#omnitronfleet-rpc-service--node-inventory}

Unabhängig von Clustern. Eine Flotte ist eine beliebige Menge registrierter Nodes;
sie benötigen keine Leader-Election.

| Methode | Authentifizierung | Effekt |
| ------ | ----------------- | ------ |
| `listNodes()` | Viewer | Alle registrierten Flotten-Nodes |
| `getNode({nodeId})` | Viewer | Ein einzelner Node anhand seiner ID |
| `getSummary()` | Viewer | Aggregierter Zustand, Zählerstände |
| `registerNode(registration)` | Operator | Einen Node zur Flotte hinzufügen |
| `removeNode({nodeId})` | Operator | Entfernen |
| `setRole({nodeId, role})` | Operator | Heraufstufen / herabstufen |
| `drainNode({nodeId})` | Operator | Workloads von diesem Node abziehen |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:            string;
  hostname:      string;
  address:       string;
  port:          number;
  role:          'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:        'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat: string | null;
  metadata:      Record<string, unknown> | null;
  apps?:         string[];
  createdAt:     string;
}
```

### Flotten-Liveness {#fleet-liveness}

Der Master-Scheduler aktualisiert seine eigene registrierte Zeile im
konfigurierten Health-Check-Intervall. Remote-Zustand und -Konnektivität stammen
aus Prüfungen gegen registrierte Nodes sowie aus authentifizierten
Mesh-Beobachtungen. Ein Aufrufer kann die Liveness eines beliebigen Nodes nicht
durch bloße Angabe seiner ID aktualisieren.

Der Schwellenwert für die Offline-Erkennung der Flotte wird über
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(Standard `90_000 ms`) gesteuert.

## `OmnitronNodes` — erweitertes Node-Management {#omnitronnodes--extended-node-management}

Der Flotten-Service hält die Live-Registry; `OmnitronNodes` hält das
**registrierte Inventar** (deklarierte Nodes, SSH-Zugangsdaten, Zustandshistorie).
Sie überschneiden sich, dienen aber unterschiedlichen Zwecken.

Wichtige Methodenkategorien:

- **Inventar**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Konnektivität**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Historie**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Prüfkonfiguration**: `getCheckConfig`, `setCheckConfig`
  (Ping-/SSH-/Omnitron-Timeouts).

### Uptime-Balken {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` liefert historische
Zustandsdaten, die in Zeitsegmente unterteilt sind. Die Webapp verwendet dies für
die grün/gelb/roten Verfügbarkeitsbalken.

| Parameter | Standard (RPC-Methode) |
| --------- | ---------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 Min. pro Bucket) |

Jeder Bucket meldet die Ping- / Omnitron-Uptime als Prozentwert im Bereich
`0.0–1.0`. (Der Health-Monitor-Worker des Daemons hält ein längeres
Aufbewahrungsfenster vor — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` —, doch diese Werte steuern die Speicherung der Prüfungen, nicht die
Standard-Fensterung dieser Methode.)

## Statussynchronisierung — `OmnitronSync`-Service {#state-sync--omnitronsync-service}

Der Master-Slave-Replikationsmechanismus. Slaves erfassen Metriken, Logs, Traces und Alert-Ereignisse lokal. Der Master ruft alle 15 Sekunden Batches über die authentifizierte Netron-Verbindung ab, verarbeitet sie und bestätigt anschließend die akzeptierten, doppelten oder explizit verworfenen IDs. Fehlgeschlagene Einträge bleiben ausstehend.

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?})` | Slave-seitig: ausstehende Daten abrufen, ohne auf die periodische Synchronisierung zu warten |
| `ackDrained({ids, receipt?})` | IDs atomar freigeben und ihr bestätigtes, verworfenes oder nicht verifiziertes Ergebnis erfassen |
| `getSyncStatus()` | Gemessene Warteschlangengröße/-alter, dauerhafte Quittungshistorie, lückenloser Fortschritt und erfasste Verluste |

Verwenden Sie für aufbewahrte Historie `readUnverifiedMetrics` und `acknowledgeReconciliation` über den [Abgleich durch den Controller](#reconcile-historical-metric-receipts). Die ausschließlich für Maschinen vorgesehenen Methoden `issueAlertDrill` und `inspectAlertDrill` stellen die Worker-Seite des [Alert-Zustellungstests](./observability.md#alert-drill) bereit.

### Zugangsdaten für Verbindungen {#connection-credentials}

Bei registrierten Nodes öffnet der Controller immer einen Xec-SSH-Tunnel zum Daemon und übermittelt sein Bearer-Token ausschließlich an den numerischen Loopback-Listener. Ein erreichbarer öffentlicher TCP-Port allein erlaubt lediglich einen Liveness-Probe. Der integrierte Mesh-Dialer stellt für jeden Node eine fünfminütige `service_role`-Berechtigung aus. Er erneuert diese Berechtigung auf demselben Netron-Peer 30 Sekunden vor Ablauf und führt dabei gleichzeitige Aufrufe sowie Heartbeat-Lesevorgänge zusammen. Der SSH-Tunnel und laufende Operationen bleiben bestehen. Der Node prüft die signierte Identität und deren Ablauf bei jedem Aufruf unabhängig.

Die Erneuerung der Zugangsdaten hat ein Zeitlimit von zehn Sekunden. Ein Fehlschlag verhindert den Versand der wartenden Operation und baut die Verbindung mit neuen Zugangsdaten neu auf; eine Anwendungsmutation wird dabei nicht erneut ausgeführt. Eine abgelehnte Signatur löscht das zwischengespeicherte Signiergeheimnis des Nodes, während ein Transport-Timeout nicht unterstellt, dass das Geheimnis falsch ist. Der Mesh-Status stellt `credentialExpiresAt`, `credentialRefreshedAt` und `lastCredentialError` bereit, ohne vertrauliche Anmeldedaten preiszugeben. CLI und Console unterscheiden eine abgelaufene Identität von einer intakten, authentifizierten Verbindung.

Aktualisieren Sie den Master vor den Nodes, wenn Sie den Token-Ablauf pro Aufruf einführen: Ältere Master können die Identität eines zugelassenen Peers nicht erneuern. Ein benutzerdefinierter Dialer kann `refreshCredential` und `expiresAt` bereitstellen; nicht erneuerbare Zugangsdaten erfordern nach Ablauf eine neue Verbindung. Eine einfache unauthentifizierte Verbindung kann Liveness prüfen, aber nicht replizieren.

Die Mesh-Authentifizierung erfordert, dass der Remote-Daemon einen `service_role`-Principal mit begrenzter Gültigkeitsdauer bestätigt. Ein Ping weist die Erreichbarkeit nach. Das Auslesen einer Release-Version für die Zulassung, das Abfragen einer Outbox und das Erteilen von Befehlen erfordern alle den authentifizierten Peer. Verweisen mehrere registrierte Node-IDs auf dieselbe Daemon-Adresse, bleibt diese Adresse für Steuerungsoperationen nicht verfügbar, bis die Registrierung eindeutig ist.

Stack-Deployments verwenden denselben registrierten Daemon-Host, denselben Port und dieselbe optionale Node-ID wie das Mesh. Ein Fehler in der Registry oder im Trust-Store stoppt das Deployment bereits vor dem SSH-Versand.

Vergleichen Sie beim SSH-Bootstrap den beobachteten Host-Fingerprint mit einer unabhängig vertrauenswürdigen Kopie, bevor Sie ihn freigeben. Die Automatisierung verwendet den registrierten Pin für genau diesen Host, SSH-Port und Benutzer. Ohne Pin verlangt Xec einen vorhandenen passenden Eintrag in der `known_hosts` des Controller-Kontos. Eine neue Maschine benötigt eine explizite Vertrauensentscheidung, bevor sie Zugangsdaten empfangen kann. [Host-Schlüssel prüfen und freigeben.](./terminal.md#verify-the-host-before-connecting)

### Sync-Konfiguration — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Ausgelegt für **Eventual-Consistency**-Replikation:
- Slaves puffern aktivierte Datenkategorien in lokalem SQLite-WAL mit `synchronous=FULL`. Das konfigurierte Byte-Budget kann die ältesten nicht zugestellten Einträge verdrängen; diese Verluste werden erfasst.
- Der Master-Pull wird nach einer authentifizierten Wiederverbindung fortgesetzt; fehlgeschlagene Einträge bleiben gepuffert.
- Wiederholte Verbindungsversuche nutzen exponentielles Backoff; Anwendungsprozesse laufen unabhängig weiter.
- Idempotente Batches — sicher wiederholbar.
- Konfliktlösung: Bei Konfigurationen gewinnt der Master-Zeitstempel; Slave-Daten sind Append-only.

### Sync-Ablauf {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

Wenn der Master offline ist, laufen Slave-Anwendungen unabhängig weiter. Die Replikation hält Daten bis zum konfigurierten Pufferbudget vor. Sobald der Master zurückkehrt, fließen ausstehende Daten bei nachfolgenden Durchläufen ab; der Status bewahrt zudem Nachweise über etwaige Verluste auf.

### Verbindung, Rückstau und Zustellung getrennt auslesen {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` und die Node-Details in der Console verwenden dieselbe Interpretation über den browser-sicheren Einstiegspunkt `@omnitron-dev/omnitron/sync-reading`:

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

Ein verbundener RPC-Kanal belegt die Erreichbarkeit, nicht die Replikation. Ein aktueller Status ist erforderlich, bevor der Master Fortschritt meldet. Eine leere Warteschlange gilt als geleert (`drained`); eine kürzliche Bestätigung bei einer noch jungen Warteschlange hält Schritt (`keeping up`). Alte ausstehende Daten holen auf (`catching up`), und eine Warteschlange ohne kürzliche Bestätigung liegt zurück (`behind`). Zeitspannen werden auf dem Quell-Node gemessen, sodass Abweichungen der Host-Uhren keine künstliche Verzögerung erzeugen.

Neue Nodes melden exakte UTF-8-Payload-Bytes. `bufferSize` deckt ausstehende Payloads ab; `retainedBufferSize` umfasst zusätzlich freigegebene Einträge, die auf ihre Aufbewahrungsfrist warten. Keiner der beiden Werte entspricht der Dateisystemgröße von SQLite, seinen Indizes oder dem WAL. Ein durch transaktionale Trigger gepflegtes Singleton zusammen mit indizierten Zugriffen liefert den Status, ohne bei jeder Abfrage die gesamte Warteschlange zu durchsuchen. Ältere Schemata verwenden einen gemessenen Fallback.

Das optionale `evidence`-Objekt überdauert einen Daemon-Austausch sowie die normale Aufbewahrung:

| Feld | Bedeutung |
| ---- | --------- |
| `epoch`, `since`, `firstTrackedId` | Umfang der aufgezeichneten Historie; für frühere Daten wird keine Garantie abgeleitet |
| `producedThrough` | Höchste in diesem Puffer lokal erzeugte Sequenznummer |
| `releasedThrough` | Lückenlose Sequenz, die nicht mehr aussteht; kann Verwürfe oder Verdrängungen enthalten |
| `committedThrough` | Lückenlose dauerhafte Payload-Quittungen ab `firstTrackedId`; endet bei einem ausstehenden, nicht verifizierten oder verlorenen Eintrag |
| `committedRows` | Einträge, die durch einen initialen Datenbank-Commit oder einen späteren payload-gebundenen Abgleich bestätigt wurden |
| `discardedRows` | Dauerhaft abgelehnte Einträge, die nach Erfassung der Ablehnung freigegeben wurden |
| `unverifiedRows` | Freigegebene Einträge ohne dauerhaften Payload-Nachweis |
| `evictedRows` | Nicht zugestellte Einträge, die durch lokale Pufferlimits entfernt wurden |
| `lastCommittedAt`, `lastLossAt` | Persistierte Zeitstempel für bestätigte Commits und bekannte Verluste |
| `reconciliation` | Nachträgliche `verifiedRows`, `restoredRows`, `lastReconciledAt` sowie Nachweisbereich (`master` oder `source`) |

Ein Wert von null für `unverifiedRows` deckt diese aufgezeichnete Epoche ab `firstTrackedId` ab. Ältere gepufferte Zeilen können `syncOutcome = NULL` aufweisen, weil ihr Empfänger aus einer Zeit vor der Quittungsbuchführung stammt. Dieses Fehlen belegt weder Persistenz noch Verlust; sie liegen außerhalb dieser Abgleichsgrenze und werden nicht stillschweigend zertifiziert.

Diese Sequenzfelder sind Strings, wodurch die Ganzzahlpräzision erhalten bleibt. Eine Grenze vor dem ersten erfassten Eintrag bedeutet, dass noch keine lückenlose Quittung nachgewiesen wurde. Zähler gelten für die angegebene Tracking-Epoche. Verluste bleiben selbst dann sichtbar, wenn sich die Warteschlange leert; ein Neustart oder ein Aufbewahrungslauf darf sie nicht löschen.

Der Master persistiert das Ergebnis jeder Quittung in derselben Transaktion wie die zugehörigen Daten. Eine verlorene Antwort und ein wiederholter Batch behalten dieses Ergebnis bei: Ein zuvor verworfener Eintrag wird niemals zu einem bestätigten Duplikat. Schlägt das Erfassen eines Verwurfs fehl, hält die Quelle diesen Eintrag weiterhin ausstehend. Ab der Migration `015_persistent_metrics` werden Metriken in derselben Transaktion über den PostgreSQL-Adapter von Titan geschrieben. Erfolgreiche Quittungen belegen daher, dass sowohl der Payload als auch sein Ledger-Eintrag festgeschrieben wurden. Der ursprüngliche Messzeitstempel und der authentifizierte Quell-Node bleiben erhalten.

Auf aktualisierten Slave-Daemons schreibt der SQLite-Adapter von Titan die Chart-Historie und die Replikations-Outbox in einer einzigen Transaktion. Ein fehlgeschlagener Outbox-Schreibvorgang setzt beide zurück; Wiederholungsversuche mit denselben Sample-IDs fügen keine Duplikate in die Warteschlange ein. Dies ersetzt das Polling-Watermark, bei dem verzögerte Samples übersprungen werden konnten. Die Chart-Aufbewahrung entfernt niemals nicht zugestellte Outbox-Einträge.

Historische `unverifiedRows` werden durch ein Upgrade nicht automatisch hochgestuft. Ein älteres In-Memory-Ziel hat möglicherweise Werte empfangen, ohne deren ursprüngliche Samples zu persistieren. Ältere Nodes können sofort neue dauerhafte Quittungen erhalten, benötigen jedoch ein eigenes Backend-Update, um die atomare lokale Outbox zu nutzen. Pufferlimits und Zähler für bekannte Verluste gelten weiterhin; siehe [Diagnose der Metrikpersistenz](./observability.md#metric-persistence-and-confirmation).

### Historische Metrikquittungen abgleichen {#reconcile-historical-metric-receipts}

Verwenden Sie `omnitron --json node reconcile <node>`, um aufbewahrte, freigegebene Metrikeinträge zu prüfen. Fügen Sie `--restore` hinzu, wenn die erkannte Historie repariert werden soll. Seiten sind durch Einträge und Bytes begrenzt, legen die Quell-Epoche/Grenze fest und geben einen Keyset-Cursor zurück. Die reguläre Erfassung und Replikation laufen unabhängig weiter.

Ein Sample stimmt nur dann überein, wenn Metrikname, Anwendung, Quell-Node, Labels, ursprünglicher Zeitstempel und Wert übereinstimmen. Neu abgetastete Charts sind keine exakten Quell-Samples. Die Wiederverwendung einer Identität mit abweichendem Inhalt lässt die Transaktion fehlschlagen. Fehlende Historie wird mit derselben stabilen Sample-Identität und demselben Titan-PostgreSQL-Adapter wie bei der regulären Erfassung wiederhergestellt. Das Wiederherstellen eines alten Datenpunkts ersetzt nicht den neuesten Gauge-Wert.

Das `sync_reconciliations`-Journal des Masters erfasst einen neuen `present`- oder `restored`-Nachweis, den Payload-Hash, die Sample-Identität, die Quell-Epoche, das ursprüngliche Ledger-Ergebnis, die Quittungs-ID sowie den Verifizierungszeitpunkt. Wiederhergestellte Samples, Nachweise und Summenzähler werden gemeinsam festgeschrieben. Der ursprüngliche `sync_ingested`-Anspruch bleibt erhalten: Eine heutige Reparatur beweist nicht, dass der Legacy-Empfänger die Daten bei der ursprünglichen Zustellung persistiert hat.

Auf der Quelle muss der Nachweis mit dem noch aufbewahrten unveränderlichen Payload und der Epoche übereinstimmen. Das zugehörige Journal, die Verringerung von `unverifiedRows` und die Erhöhung von `committedRows` werden in einer einzigen SQLite-WAL/FULL-Transaktion festgeschrieben. Die Bestätigung reserviert den SQLite-Writer vor dem Lesen des Quell-Snapshots, sodass eine gleichzeitige Live-Erfassung ein verzögertes Read-to-Write-Upgrade nicht ungültig machen kann. Die ursprünglichen Werte `syncOutcome` und `syncedAt` bleiben unverändert. Wiederholte Seiten und verlorene Antworten können einen Eintrag weder doppelt zählen noch doppelt wiederherstellen. Versuchen Sie nach einem Fehlschlag denselben Cursor erneut; ein Zurücksetzen der Warteschlange oder eine Datenbankwiederherstellung ist nicht erforderlich. Andere Kategorien, bereinigte Payloads, abgelehnte Einträge, widersprüchliche Inhalte sowie eine andere Epoche können über diesen Metrik-Wiederherstellungspfad nicht zertifiziert werden.

Das optionale Journal verfügt über eine eigene mit Prüfsummen versehene `sync_reconciliation_migrations`-Historie und nutzt den öffentlichen Omnitron-Migrations-Runner über Titan/Kysera. Es fügt zwei Tabellen hinzu und lässt die Kern-Registry unverändert. Ein geprüfter, mit demselben Code erstellter Worker kann einen älteren Node parallel zu seinem laufenden Daemon abgleichen, ohne die Eigentümerschaft der Anwendung oder Service-Units zu ändern. Pinnen und verifizieren Sie den Worker, verwenden Sie die vorhandenen nativen Abhängigkeiten des Nodes und testen Sie zunächst das erneute Öffnen seiner Datenbank mit der älteren Runtime. Die reguläre CLI nutzt RPC und installiert niemals implizit einen Worker.

Die Wiederherstellung respektiert `monitoring.metrics.historyMaxAge`; bereits festgeschriebene Daten, die nach Ablauf der Aufbewahrungsfrist fehlen, werden nicht stillschweigend wiederhergestellt. Ein Nachweis dokumentiert einen vergangenen Commit, nicht eine unbegrenzte Payload-Aufbewahrung oder die Verfügbarkeit von Replikaten/Backups. Nachweis-Journale speichern Hashes und Identitäten unabhängig von der Chart- und Warteschlangenaufbewahrung, ohne vollständige Payloads vorzuhalten. Solange noch eine ungeklärte historische Lücke oder ein erfasster Verlust besteht, verhält sich die lückenlose Grenze konservativ und kann an ihrer bisherigen Position verbleiben. Sie rückt über diese Unsicherheit erst dann hinaus, wenn alle Lücken geklärt sind und kein bekannter Verlust verbleibt. CLI und Console unterscheiden verifizierte/wiederhergestellte Zählerstände von ungeklärter Historie; ein nicht lesbares Nachweis-Journal bleibt ein expliziter Diagnosefehler.

### Historie vor Zustellungsnachweisen {#history-before-delivery-receipts}

Daten vor `firstTrackedId` verfügen über keinen ursprünglichen dauerhaften Zustellungsnachweis. Der reguläre Befehl `node reconcile` bleibt bewusst innerhalb der nachverfolgten Grenze. Eine separate Prüfung der aufbewahrten Historie kann feststellen, was aktuell vorhanden ist, ohne ursprüngliche Zusicherungen umzuschreiben oder diese Grenze rückwärts zu verschieben.

Gehen Sie bei der Wiederherstellung älterer Historie in dieser Reihenfolge vor:

1. Sichern Sie konsistente SQLite-Snapshots auf ihren Ursprungs-Nodes, bevor die Queue-Aufbewahrung weitere Belege entfernt. Inventarisieren Sie ältere Snapshots und PostgreSQL-Backups; schließen Sie Validierungsdatenbanken und synthetische Smoke-Test-Einträge aus.
2. Überprüfen Sie überlappende Quellidentitäten anhand ihres vollständigen Inhalts. Führen Sie wiederholte Snapshots über die ursprüngliche Buffer-Sequenz oder Log-UUID zusammen. Dokumentieren Sie Quelldatei-Hashes, exakte Zeitgrenzen, Zeilenanzahlen und eventuelle fehlende Sequenzbereiche.
3. Prüfen Sie begrenzte Pages gegen das Zielsystem. Eine Metrik muss mit ihrem ursprünglichen Namen, Wert, Zeitstempel und den normalisierten Labels übereinstimmen. Eine neu abgetastete Gauge ist keine ursprüngliche Messung. Alte SQLite-Logs bewahrten Millisekunden statt ihrer übertragenen Mikrosekundensequenz auf: Vergleichen Sie auf Ebene der aufbewahrten Präzision, einschließlich aller strukturierten Felder und der Anzahl gleicher Einträge.
4. Stellen Sie nur fehlende, berechtigte Einträge wieder her. `reconcileHistoryPage` nutzt den PostgreSQL-Transaktionsadapter von Titan; Payloads, Page-Nachweise und Fortschrittszähler werden gemeinsam mit dauerhaften PostgreSQL-Einstellungen festgeschrieben. Halten Sie den authentifizierten Transport, die native Runtime sowie die Speicher- und Page-Budgets im geprüften Wartungs-Worker explizit fest. Der Daemon installiert oder startet einen solchen niemals implizit.
5. Wiederholen Sie nach der Wiederherstellung einen schreibgeschützten Inhaltsvergleich. Bewahren Sie Snapshots und den Audit-Bericht auf, einschließlich aller ungelösten Bereiche oder Präzisionseinschränkungen.

Rohdateien können zusätzliche Ereignisse liefern, die in Datenbank-Snapshots fehlen. Bewahren Sie die Originaldateien auf ihrem Host auf, einschließlich eines festgelegten Byte-Bereichs für aktive Dateien. Importieren Sie nur Einträge mit einem vertrauenswürdigen absoluten Zeitstempel und eindeutiger Ereignisidentität. Prüfen Sie vor dem Einfügen sowohl den vollständigen strukturierten Inhalt als auch Zeitstempel und Nachricht des vorhandenen Ereignisses: Eine Metadaten-Abweichung ist ein expliziter ungelöster Fall, keine Berechtigung, ein Duplikat hinzuzufügen oder die alte Zeile zu überschreiben. Behalten Sie undatierte Zeilen und unvollständige mehrzeilige Einträge archiviert; eine physische Zeilenanzahl entspricht nicht der Anzahl verlorener Ereignisse.

Eine Zeit-/Nachrichtenkollision lässt sich nur mithilfe zusätzlicher Identitätsnachweise auflösen. Beispielsweise können zwei benachbarte Lifecycle-Einträge zur selben Millisekunde unterschiedliche `workerId`-Werte nennen. Vergleichen Sie die Originalzeilen, ihre Hashes und alle gespeicherten Felder, bevor Sie sie als zwei Ereignisse behandeln. Ein abweichender Metadatenwert allein belegt noch nicht, ob das Ereignis fehlt oder ob dasselbe Ereignis transformiert wurde.

Erfassen Sie eine geprüfte Wiederherstellung als neues `HistoryManifest` mit `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (aus `historyGapDigest`), `evidenceDigest` und einer prägnanten `explanation`. Die Referenz muss zu einer bereits verifizierten Quelle auf demselben Node und in derselben Kategorie passen, wobei die bekannte positive Lückenanzahl der erwarteten Anzahl der neuen Quelle entsprechen muss. Das ursprüngliche Manifest und die Page-Nachweise bleiben unverändert. Unbekannte Anzahlen, geänderte Fingerprints, konkurrierende Wiederherstellungen und abgelaufene Einträge können keine Lücke schließen. Erst die abschließende Transaktion mit jeder erwarteten Zeile und der korrekten Hash-Kette legt den separaten Wiederherstellungsnachweis offen. Hierbei handelt es sich um geprüfte Wartungsoperationen, nicht um ein neues RPC, das beliebige Auflösungs-Flags akzeptiert.

`sync_history_sources` speichert unveränderliche Manifeste und den Fortschritt; `sync_history_pages` speichert geordnete Page-Hashes und Commit-Ergebnisse. Ihre separate, prüfsummengesicherte Migrationshistorie verwendet den Omnitron/Titan/Kysera-Runner. Pages bilden eine Hash-Kette, deren abschließender Digest und Gesamtzeilenanzahl mit dem Quellmanifest übereinstimmen müssen. Bei einer verlorenen Antwort kann dieselbe Page erneut abgespielt werden; geänderte Daten, eine unterbrochene Kette oder eine widersprüchliche Identität lassen die Transaktion fehlschlagen. Ein teilweiser Import bleibt explizit partiell. Normale Erfassung, Live-Gauges, Quellzähler und Anwendungs-Ownership bleiben unberührt.

Prüfen Sie die Abdeckung mit `omnitron node check <node>` oder klappen Sie **Historie vor Nachweisen · Abdeckung und Lücken** in der Node-Diagnose der Console auf. Beide lesen dasselbe `history`-DTO: Quellzeitgrenzen, geprüfte/erwartete Zeilen, vorhandene/wiederhergestellte Anzahlen, Verifizierungszeitpunkt, aufbewahrte Zeitstempelpräzision und explizite Lücken. Eine wiederhergestellte Lücke zeigt ihre Erklärung, den Verifizierungszeitpunkt und die separate Quell-ID unter `resolved` an; ungelöste Lücken bleiben sichtbar. Ein verifizierter Quellbereich zertifiziert keine frühere Historie. Eine unbekannte Anzahl fehlender Zeilen bleibt unbekannt; eine leere Queue kann sie nicht auf null setzen.

Beachten Sie bei der Reparatur die konfigurierte Aufbewahrungsrichtlinie. Die Metrik-Wiederherstellung lehnt Punkte jenseits ihres Historienhorizonts ab. Fehlende Logs außerhalb des ausgewählten Log-Horizonts werden als `expiredRows` gezählt und verbleiben in den aufbewahrten Quellarchiven; sie werden nicht neu eingefügt, nur um sofort wieder bereinigt zu werden. Commit-Nachweise beschreiben ein Audit zu einem bestimmten Zeitpunkt, keine dauerhafte Aufbewahrung jeder Payload. Datenbank-Backups können vorhandene Log-UUIDs und ihren vollständigen Inhalt unabhängig belegen, ohne eine zweite Kopie in der Live-Tabelle anzulegen.

### Reproduzierbare native Node-Bundles {#reproducible-native-node-bundles}

Bereiten Sie native Daemon-Updates neben der laufenden Version vor. Ein Bundle, das eine `package-lock.json` enthält, wird mit `npm ci --omit=dev` installiert; der Installer lehnt jede Änderung an dieser Lock-Datei vor dem Veröffentlichen des Kandidatenverzeichnisses ab. Ältere Bundles ohne Lock-Datei behalten ihren Installationspfad bei, jedoch sind ihre transitiven Abhängigkeitsversionen nicht eingefroren. Fügen Sie bei der Vorbereitung eines wiederholbaren Fleet-Rollouts eine Lock-Datei bei und validieren Sie diese.

Installation und Aktivierung sind getrennt. Die Installation verifiziert den Archiv-Hash, installiert in ein frisches Geschwisterverzeichnis, führt dessen CLI aus und zeichnet den resultierenden Abhängigkeitsbaum auf. Bei der Wiederverwendung dieser Version wird deren vollständiger Installationsnachweis überprüft. Ein laufendes Release wird dabei nicht direkt im laufenden Verzeichnis repariert. Native Abhängigkeiten müssen für das Betriebssystem, die Architektur und die Node-Runtime des Zielsystems gebaut und getestet werden; eine unter macOS eingefrorene Runtime ist kein Linux-Bundle.

Ein Daemon, der weiterhin Anwendungsprozesse besitzt, benötigt für ein vollständiges Node-Update einen kontrollierten Neustart. Erfassen Sie zunächst das exakte Inventar laufender und gestoppter Anwendungen, die Projekt-Boot-Richtlinie, die aktuelle Framework-Version, die Service-Unit, den privaten Zustand sowie die Replikations-Queue. Jede Anwendung muss deklarieren, ob ihre Abhängigkeiten unabhängig sind, oder einen reversiblen Framework-Binding-Vertrag bereitstellen. Verifizieren Sie vor der Wartung sowohl das Kandidaten-Binding als auch die Wiederherstellung des vorherigen Bindings auf isolierten Kopien. Bewahren Sie Anwendungs-Releases, Zugangsdaten und Daten während eines Rollbacks auf; stellen Sie niemals eine alte Replikationsdatenbank über Einträge hinweg wieder her, die nach dem Backup gesammelt wurden.

Vor der Aktivierung liest Omnitron die auf der Festplatte liegenden Bootstrap-Deklarationen zuvor aktiver Anwendungen mit dem isolierten Reader des Kandidaten, der bedienenden Node-Executable, den Preload-Argumenten, dem Arbeitsverzeichnis und der privaten Umgebung. Ein fehlgeschlagener Lesevorgang lehnt den Übergang ab, bevor ein Prozess gestoppt oder eine Abhängigkeit neu gebunden wird; CLI und Console erhalten denselben Upgrade-Fehler. Die Umgebung verbleibt auf dem Node und wird weder in Inventar- noch in Wiederherstellungsnachweise geschrieben. Identische Bootstrap-Pfade werden einmalig geprüft, Offline-Anwendungen werden nicht importiert, und klassische Anwendungen bleiben durch ihre Binding- und Health-Verträge abgedeckt. Der Lesevorgang hat eine Gesamtfrist von zwei Minuten. Dies validiert den Loader gegenüber den aktuellen Anwendungs-Bindings; es ersetzt nicht das Testen der Kandidaten-Bindings auf isolierten Kopien.

Das Lesen einer Deklaration importiert nicht jedes Worker-Modul. Bevor Sie eine isolierte oder gepinnte Anwendungs-Runtime umschalten, verifizieren Sie deren vollständigen physischen npm-Abhängigkeitsgraphen sowie Paket-Hashes und native Addons. Eine als `process`, `buffer` oder `events` deklarierte Abhängigkeit ist ein npm-Paket, auch wenn Node ein Builtin mit demselben Namen besitzt; ein Manifest, das das Builtin unterschiebt, kann eine Hash-Prüfung bestehen und dennoch bei einem Import wie `process/` fehlschlagen. Bewahren Sie den Verifier und den Abhängigkeits-Snapshot jeder Registrierung zusammen mit ihren Artefakten auf und lehnen Sie unvollständige Snapshots vor dem Stoppen von Anwendungen ab.

Aktualisieren Sie jeweils einen Node nach dem anderen. Überprüfen Sie bei jeder zuvor laufenden Anwendung den Health-Status, die RPC-Authentifizierung und den Replikationsfortschritt, bevor Sie zum nächsten Node übergehen. Ein laufender Daemon allein erfüllt diese Prüfung nicht. Der [Backend-Übergabe-Workflow](./backend-handoff.md) wird erst nach einem separat vorbereiteten Übergang des residenten Besitzers verfügbar; ein reguläres Bundle-Upgrade ändert weder stillschweigend die Prozess-Ownership noch das Systemkonto.

### Rolling Upgrades und Datenbankaustausch {#rolling-upgrades-and-database-replacement}

Aktualisieren Sie den Master und die Nodes unabhängig voneinander. Neue Master fügen einen versionierten Nachweis mit `committedIds` und `discardedIds` an; alte Nodes ignorieren das zusätzliche Feld. Neue Nodes akzeptieren weiterhin alte Bestätigungen und zeichnen sie als unverifiziert auf. Ein Worker, der nur an einen benutzerdefinierten Empfänger pusht, muss authentifiziertes Pull unterstützen, bevor sein Controller aktualisiert wird. Prüfen Sie auf einen aktuellen Mesh-Status und einen neuen Nachweis, bevor Sie den Rollout fortsetzen.

Bestehende ausstehende IDs bleiben während der SQLite-Migration unverändert. Neu angefügte Einträge verwenden über die Leitung eine persistente zufällige Buffer-Epoche und -Sequenz. Eine neue lokale Datenbank kann daher im Master-Ledger nicht mit den IDs der vorherigen Datenbank kollidieren. Ein Nachweis aus einer anderen Epoche wird abgelehnt. Das Wiederherstellen eines Datenbank-Snapshots ist nicht gleichbedeutend mit dem Erstellen einer neuen Datenbank: Stellen Sie deren gesamten Zustand gemeinsam wieder her und koordinieren Sie das Replay mit dem Master. Kopieren Sie keine Tabellen und setzen Sie Sequenzen nicht manuell zurück.

SQLite-Nachweise nutzen den öffentlichen Omnitron-Migrations-Runner, gestützt durch Titan und Kysera. Schemaänderungen und Migrationshistorie werden gemeinsam festgeschrieben. Die Migration ist additiv und besitzt kein destruktives automatisches Rollback. Ältere Master können neue Node-Batches bestätigen, ihre Nachweise bleiben jedoch unverifiziert. Sobald ein Node beginnt, epochenqualifizierte IDs auszugeben, erfordert ein Downgrade seines Binaries einen expliziten Kompatibilitätsplan: Ein älterer Producer würde auf numerische IDs zurückfallen und könnte einen ausstehenden Eintrag unter einem anderen Ledger-Schlüssel erneut senden. Backend-Kompatibilitätsprüfungen decken sowohl die Master- als auch die lokalen Node-Migrationsregistrierungen ab. Die Master-Migration `014_replication_receipts` markiert historische Ergebnisse als unverifiziert, da frühere Verwerfungen nicht zuverlässig abgeleitet werden können. Das Deduplizierungs-Ledger besitzt ein Aufbewahrungsfenster; es ist kein unbegrenztes Exactly-once-Archiv.

## Ein Linux-Systemupdate bereitstellen {#linux-system-delivery}

Ein registrierter Linux-Host kann einen qualifizierten Operator und einen
Host-Plan empfangen, während seine aktuellen Dienste weiterlaufen. Behandeln
Sie Bereitstellung und Aktivierung als getrennte Freigaben. Verwenden Sie ein
Administratorkonto und bewahren Sie die ursprünglichen Inbox-IDs,
Manifest-Digests und Reviews für jeden Host auf.

| Phase | Befehl | Aufzubewahrende Nachweise |
| --- | --- | --- |
| Host identifizieren | `omnitron fleet rollout delivery-recipient <node>` | Angeheftete administrative Registrierung. Dies liest den Controller-Datensatz, ohne den Node zu kontaktieren. |
| Empfängerarchiv zulassen | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokales Katalog-Review des ursprünglichen Archivs und unabhängiger Qualifizierungsnachweis. |
| Empfänger binden | `omnitron fleet rollout import-receiver <binding>` | Lokale Inbox-ID und Manifest für den ausgewählten Empfänger. |
| Empfänger installieren | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` gibt einen Digest zurück. `install` und `inspect` erfordern diesen Digest und das ursprüngliche Manifest. Die Installation lässt die Runtime-Auswahl unverändert. |
| Operator oder Plan importieren | `omnitron fleet rollout delivery-import <binding>` | Eine separate lokale Inbox und ein eigenes Manifest für jede Bereitstellung. |
| Eingaben bereitstellen | `omnitron fleet rollout delivery <operation> <inboxId>` | Bewahren Sie den Empfänger-Digest aus `review` auf. Verwenden Sie ihn für `operator` oder `plan` sowie für spätere Aufrufe von `inbox-status` oder `inspect`. |
| Umschaltung prüfen | `omnitron fleet rollout system-transition prepare <inboxId>` | Verwenden Sie die **Plan**-Inbox, deren Manifest, das Empfänger-Review und die Revision der nativen Auswahl. Prüfen Sie vor der Freigabe die zurückgegebenen Stacks sowie die Anwendungs- und Container-Anzahlen. |

Dies sind Befehlsnamen. Verwenden Sie `--help` der angehefteten CLI für
erforderliche Eingaben. Nur `apply` der Transition kann die geprüfte
Umschaltung anfordern. Sowohl `apply` als auch `recover` erfordern zusätzlich
zum Empfänger-Digest in `--recipient-review` den ursprünglichen
Vorbereitungs-Digest in `--review`.

**Wenn eine Antwort verloren geht**, behalten Sie dieselbe Inbox bei.
Verwenden Sie bei einer Empfängerinstallation `receiver inspect`. Vergleichen
Sie bei einer passiven Bereitstellung `delivery inbox-status` mit
`delivery inspect`. Prüfen Sie bei einer Transition die ursprünglichen
Instanz- und Operator-Belege, bevor Sie eine Wiederherstellung in Betracht
ziehen. Das Senden einer weiteren apply-Anfrage kann eine bereits laufende
Umschaltung unterbrechen.

### Wo der Host übernimmt {#linux-host-operations}

Auf dem Empfänger prüft `omnitron service system-delivery` den registrierten
Endpunkt, das Konto und die physische Instanz, bevor Dateien empfangen werden.
`omnitron service system-transition` überwacht eine geprüfte
systemd-Paar-Transition. Ein hostseitiger Abgleich kann einen unterbrochenen
Vorgang untersuchen. Ein Vorwärts-Boot nach einem externen Austausch erfordert
einen separaten `review-forward`-Digest.
`omnitron service system-transition-worker` ist ein versteckter Worker, der von
der Transitions-Mechanik gestartet wird. Rufen Sie ihn nicht manuell auf.

Siehe den [Leitfaden für Host-Upgrades in 0.4.43](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)
für Qualifizierungseingaben, Zulassungsbedingungen und Wiederherstellungsverfahren.

## Multi-Region-Muster {#multi-region-patterns}

Verwenden Sie pro unabhängiger Region eine eigene Cluster-ID und eine eigene
Autoritätsdatenbank. Eine einzelne regionsübergreifende Control Plane
erfordert, dass jeder Teilnehmer innerhalb seines Lease-Budgets denselben
beschreibbaren Primary erreicht. Unabhängig verwaltete Nodes können das
Fleet-Inventar und die Replikation nutzen, ohne einem Cluster beizutreten.

## Verbindungsverlust und Datenbank-Failover {#connectivity-loss-and-database-failover}

Ein partitionierter Controller verliert seine nutzbare Autorität, wenn die
Verlängerung fehlschlägt oder die lokale Frist abläuft. Ein Worker, der den
autoritativen Primary nicht lesen kann, lehnt einen neuen Stopp-Effekt ab. Ein
lesbares Standby-System kann keinen Stopp autorisieren. Vergleichen Sie nach
einer Datenbankwiederherstellung die wiederhergestellte Lease-Historie mit den
von den Empfängern akzeptierten Epochen. Eine ältere Epoche oder eine
widersprüchliche Inkarnation in derselben Epoche erfordert einen Abgleich.
Behalten Sie die bestehenden Anwendungs-Owner bei und prüfen Sie die
Node-Belege, bevor Sie einen Teilvorgang erneut versuchen.

## Betrieb {#operations}

| Ziel | Befehl |
| ---- | ------- |
| Cluster-Status prüfen | `omnitron cluster status` |
| Aktuelle Leadership freigeben (Administrator) | `omnitron cluster step-down` |
| Node registrieren | `omnitron node add --name N --host H ...` |
| Alle Nodes prüfen | `omnitron node check` |
| Node entleeren (Drain) | `omnitron --json`, dann `OmnitronFleet.drainNode` (noch kein CLI-Kurzbefehl) |
| Konnektivität pro Node | `omnitron node check <id>` |
| Übung zur Alert-Zustellung | `omnitron node alert-drill <node> [--reconnect]` |
| Worker-Metriken abgleichen | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Fleet-Status | `omnitron fleet status` |
| Fleet-Zustand (Health) | `omnitron fleet health` |
| Fleet-Metriken | `omnitron fleet metrics` |

## Anti-Patterns {#anti-patterns}

- **Einen beobachteten Leader als Autorisierung für einen späteren Effekt behandeln.**
  Verlangen Sie bei der Datenbanktransaktion oder beim entfernten Empfänger eine
  aktuelle Epoche.
- **Unabhängige Datenbanken für Controller in einem Koordinations-Namespace.**
  Alle Anwärter müssen eine einzige beschreibbare Autorität verwenden, deren
  Wiederherstellung Epochen bewahrt.
- **Legacy-Peer-Voting mit PostgreSQL-Leases mischen.** Überführen Sie alle
  aktivierten Teilnehmer über einen geprüften Plan, bevor Sie koordinierte
  Arbeit zulassen.
- **Abgelaufene Lease-Zeilen löschen.** Dadurch werden Fencing-Epochen
  zurückgesetzt; geben Sie die Eigentümerschaft frei, ohne ihre Historie zu
  löschen.
- **Unbegrenzte Pool-/Lock-Wartezeiten.** Konfigurieren Sie endliche Fristen
  für die Pool-Belegung; Lease-Operationen begrenzen SQL-Anweisungen und
  Lock-Wartezeiten bereits.
- **`OmnitronSync` als Low-Latency-RPC behandeln.** Es handelt sich um
  Batch-Replikation mit einer nominalen Master-Pull-Kadenz von 15 s. Für eine
  Echtzeit-Koordination über Daemons hinweg verwenden Sie direktes RPC zum
  jeweiligen Dienst.
- **Die `data/daemon-state.db` eines Slaves bearbeiten und erwarten, dass sie propagiert wird.**
  Slaves sind der Master-Konfiguration nachgelagert. Änderungen werden bei der
  nächsten Synchronisierung überschrieben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md#cluster-subsystem) — wo sich das
  Cluster-Subsystem einfügt
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dienste-Referenz](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — Konfigurationsfelder für das
  Cluster
