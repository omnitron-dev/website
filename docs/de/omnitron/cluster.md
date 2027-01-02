---
sidebar_position: 9
id: "de/omnitron/cluster"
slug: "/de/docs/omnitron/cluster"
title: "Cluster + Flotte"
description: "Multi-Node-Omnitron – Leader-Wahl, Zustandsreplikation, Flottenoperationen."
locale: "de"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# Cluster + Flotte {#cluster-fleet}

Wenn Sie Omnitron auf mehr als einem Node betreiben, koordinieren zwei Subsysteme
diesen Verbund: **Cluster** (Leader-Wahl, Control-Plane-Konsistenz)
und **Flotte** (Node-Inventar, node-übergreifende Abfragen).

Diese Seite behandelt beide. Betreiber einzelner Nodes können diesen Abschnitt überspringen – nichts
davon wird ohne `cluster.enabled: true` oder registrierte
Flotten-Nodes ausgeführt.

Verifiziert gegen `apps/omnitron/src/cluster/` und
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Für eine visuelle Einführung in die Begriffe Owner, Guardian, Node-Topologie und Console
beginnen Sie mit [dem Architektur-Leitfaden](./architecture.md).

## Zwei Rollen, zwei Ebenen {#two-roles-two-layers}

| Ebene | Konzept | Service-ID |
| ----- | ------- | ---------- |
| Cluster | Leader / Follower innerhalb einer kleinen Gruppe von Daemons | `OmnitronCluster` |
| Flotte | Node-Inventar, node-übergreifende Flottenoperationen | `OmnitronFleet`, `OmnitronNodes` |
| State Sync | Daemon-zu-Daemon-Batch-Replikation | `OmnitronSync` |

Ein Daemon in `role: master` bildet die Control Plane. Ein Daemon in
`role: slave` läuft autonom und synchronisiert über `OmnitronSync` zurück zum Master.
Eine optionale Cluster-Koordination beobachtet den aktuellen Inhaber des Datenbank-Lease über
`OmnitronCluster`; sie überträgt die Anwendungs-Ownership nicht automatisch.

## Wann was verwenden {#when-to-use-what}

| Setup | Einsatz |
| ----- | --- |
| Einzelner Rechner, kein HA erforderlich | Keines von beiden – Standard `role: master`, kein Cluster |
| Mehrere Rechner, kein Leader-Konzept (jeder Daemon unabhängig) | Flotte – Nodes registrieren, über alle hinweg abfragen |
| Mehrere Controller, die eine gemeinsame Autoritätsbeobachtung benötigen | Optionale PostgreSQL-Lease-Koordination; externe Effekte erfordern weiterhin Empfänger-Fencing |
| Multi-Region mit autonomen Edges, die zu einem zentralen Master synchronisieren | Flotte + Master-Slave-Rollenmuster (kein Cluster erforderlich) |

## PostgreSQL-autoritative Koordination {#postgresql-authoritative-coordination}

`LeaderElection` verwendet nun den optionalen Provider
`@omnitron-dev/titan-database/coordination`. Eine Zeile in
`titan_database_leases` erfasst die Controller-Identität, eine neue Inkarnation für
jede Prozesslebensdauer, eine persistente Dezimal-Epoche sowie die von PostgreSQL gemessene Ablaufzeit.
Migration `016_cluster_lease` erstellt diese Tabelle über die Migrationsfassade von Omnitron.
Der Provider legt beim Start keine Tabellen an.

Dies ersetzt die frühere Peer-Election-Implementierung. `requestVote` und
`leaderHeartbeat` sind keine RPC-Methoden mehr. Ein Remote-Aufrufer kann sich nicht selbst
zum Leader ernennen, einen Term ändern oder Wahlen unterdrücken. Alle verbleibenden Cluster-RPC-Methoden
erfordern eine authentifizierte Autorität.

Erwerb und Verlängerung werden synchron festgeschrieben. Konkurrenten serialisieren über
dieselbe Datenbankzeile; beim Freigeben eines Lease bleibt die Epoche erhalten, anstatt gelöscht zu werden.
Ein neuer Eigentümer erhält eine höhere Epoche. Ein abgelaufener Grant kann nicht verlängerert werden, und ein alter
Eigentümer kann den Lease seines Nachfolgers nicht freigeben. Dezimal-Strings bewahren Epochen oberhalb des
sicheren Integer-Bereichs von JavaScript.

PostgreSQL stellt [konfliktbewusstes Einfügen](https://www.postgresql.org/docs/current/sql-insert.html),
[Zeilensperren (Row Locking)](https://www.postgresql.org/docs/current/explicit-locking.html) und
[die Datenbankuhr](https://www.postgresql.org/docs/current/functions-datetime.html) bereit.
Alle Konkurrenten müssen dieselbe beschreibbare Datenbank verwenden. Deren Recovery-/Failover-Richtlinie
muss festgeschriebene Epochen bewahren. Hierbei handelt es sich um datenbankgestützte Koordination, nicht um ein
eigenständiges Raft-Quorum oder ein repliziertes Omnitron-Befehlslog.

### Autorität und Effekt-Fencing {#authority-and-effect-fencing}

Ein Worker lässt einen verwalteten Stack-Stopp erst zu, nachdem er die Ed25519-Signatur des Controllers
geprüft und den aktuellen Lease auf dem beschreibbaren PostgreSQL-Primary ausgelesen hat. Der
signierte Plan bindet den registrierten Cluster und Node, das Quellprojekt und den Stack, die
Owner-Revision, Anwendungsgenerationen, unveränderliche Container-IDs sowie die Ablaufzeit. Der Worker
speichert die höchste akzeptierte Epoche in seinem persistenten Zustand. Er prüft die Autorität
zwischen dem Herunterfahren der Anwendung, der Stilllegung der Infrastruktur und dem Entfernen der Container erneut.
Ein verlorener Lease kann einen unvollständigen Stopp hinterlassen. Prüfen Sie das Ergebnis pro Node und holen Sie vor dem Fortfahren einen neuen
Plan vom aktuellen Leader ein. Vor einem Wechsel zugelassene Arbeiten können
abgeschlossen werden. Ein nicht erreichbarer Node bleibt unbestätigt.

Verwenden Sie `PostgresLeaseStore.withLease` für Effekte innerhalb derselben PostgreSQL-Transaktion.
Das Empfängerprotokoll unterstützt `stack.stop` und `stack.resume-installed`.
Die Wiederherstellung (Recovery) bindet den letzten Node-Stopp, Anwendungsgenerationen, das beibehaltene Release, die
Startkonfiguration und das Placement an eine neue signierte Operation. Jeder Node prüft den aktiven
Lease, bevor er seinen Owner öffnet und bevor er jeden Start ausführt. Ein bereits zugelassener Start
kann über einen Führungswechsel hinweg abgeschlossen werden. Spätere Starts erfordern aktuelle
Autorität. Ein Recovery-Plan hat ein fünfminütiges Zulassungsfenster. Neue Deployments und die Infrastruktur-Bereitstellung erfordern separate Empfänger-Adapter.
Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications). Zustandsbehaftetes Failover
erfordert zusätzlich einen vom Datendienst erzwungenen Fence. Siehe die [Auslieferungs-Gates](./release-readiness.md).

Der Controller begrenzt die lokale Aktualität bereits **vor** seiner Datenbankabfrage mithilfe
monotoner Zeit und einer Wall-Clock-Ablaufsicherung gegen Host-Suspendierung (und prüft
`NodeLease.authorizeRenewal`, bevor ein Lease verlängert wird). Eine verzögerte Antwort
kann keine neue volle Lebensdauer beginnen. Datenbankfehler, verpasste Verlängerung oder abgelaufene
Bestätigung machen den Controller zum Follower. Ausstehende Anfragen können ihn nach einem Herunterfahren
oder einem vom Operator angeforderten Step-down nicht wiederbeleben.

### Controller oder Worker registrieren {#enroll-a-controller-or-worker}

Wenden Sie die Omnitron-Migration `016_cluster_lease` auf die gemeinsame Autoritätsdatenbank an.
Konfigurieren Sie die Daemon-Service-Umgebung mit `OMNITRON_CLUSTER_DATABASE_URL`.
Geben Sie Controllern `SELECT`, `INSERT` und `UPDATE` auf `titan_database_leases`.
Worker benötigen nur `SELECT`. Remote-Verbindungen erfordern `sslmode=verify-full`.
Verwenden Sie eine Datenbank-Failover-Richtlinie, die bestätigte Lease-Schreibvorgänge bewahrt.

Setzen Sie die folgenden Felder in der privaten `$OMNITRON_HOME/config.json` der Instanz.
Verwenden Sie dieselbe Cluster-ID für alle Teilnehmer und eine eindeutige, stabile Empfänger-ID pro
Installation. Pinnen Sie die passende `nodeId` jedes Ziels in dessen Stack-Topologie. Die Adresse
eines Nodes kann sich unabhängig von der Identität ändern, die eine Zuweisung akzeptiert hat.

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

Die beiden Timing-Felder sind optional. Jeder Lease muss mindestens drei Heartbeat-Intervalle
abdecken. Controller benötigen für die Wahl außerdem eine lokale Flottenidentität. Die dauerhafte
Registrierung (Enrollment) eines Workers lehnt eine fehlende Konfiguration oder eine abweichende Identität beim Neustart ab.
Gewöhnliche Flotten mit nur einem Controller können den standardmäßig deaktivierten Modus verwenden.

## `OmnitronCluster` RPC-Service {#omnitroncluster-rpc-service}

| Methode | Auth | Effekt |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin oder Control-Plane-Service | Koordination, Autoritätsgrund, Epoche, beobachteter Leader und Lease-Aktualität |
| `stepDown()` | administrator | Lokal herabstufen, diese Epoche freigeben und ein Lease-Intervall warten, bevor erneut kandidiert wird |
| `isLeader()` | viewer/operator/admin oder Control-Plane-Service | Ob dieser Controller aktuell über einen bestätigten, frischen Grant verfügt |

```bash
omnitron cluster status
omnitron cluster step-down
```

Der Status enthält `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` sowie
die von diesem Backend unterstützten Empfängeroperationen in `fencedOperations`.
Verwenden Sie `omnitron --json cluster status` in der Automatisierung. `participant` unterscheidet zwischen
Controller, registriertem Worker und Standalone-Daemon. Worker melden ihre registrierte
Identität. Ein Legacy-Peer ohne den Diagnose-Service liefert unbekannte Teilnahme
und einen Exit-Status ungleich null in der CLI. Der Recovery-Preflight prüft die Fähigkeiten des Prozess-Owners
und gespeicherte Nachweise getrennt.
`term` ist ein Dezimal-Epochen-String oder `null`, wenn keine Autorität beobachtet wurde.
Eine abgelaufene Beobachtung hat keine `leaderId`. Das frühere Feld `votedFor` wurde entfernt.
Die CLI meldet dieselbe Autorität und dieselben Gründe, die auch an die Node-Diagnose der Console zurückgegeben werden.

Wenn eine Lease-Freigabe nicht bestätigt werden kann, meldet der Step-down einen Fehler; der lokale
Controller bleibt herabgestuft und der Datenbank-Lease läuft regulär ab. Er behauptet niemals,
dass ein anderer Controller bereits übernommen hat. Das Herunterfahren des Prozesses
invalidiert zudem ausstehende Erwerbs-/Verlängerungsergebnisse, bevor Autorität freigegeben wird.

### Upgrade-Grenze {#upgrade-boundary}

Bereiten Sie die additive Schemaerweiterung vor und bewahren Sie ein verifiziertes Rollback-Artefakt auf,
bevor Sie ein Backend ersetzen. Bestehende Master-/Slave-Prozesse müssen die Cluster-Koordination
nicht aktiviert haben. Mischen Sie keine Legacy-Peer-Election-Controller und Lease-Controller
in einer aktivierten Control Plane: Deaktivieren Sie die Legacy-Wahl auf allen
Teilnehmern, bevor Sie den neuen Koordinationsmodus zulassen. Diese Änderung allein
überträgt weder laufende Workloads noch beweist sie ein sicheres zustandsbehaftetes Failover.

## Config-Sync — `ConfigSyncService` {#config-sync--configsyncservice}

Der Daemon erstellt beim erfolgreichen Cluster-Start auf einem Controller einen Konfigurations-Hash-Tracker.
Der Tracker stellt Vergleichs- und Synchronisationshilfen bereit. Eine automatische Verteilung
von Ecosystem-Dateien zwischen Controllern ist nicht in den Daemon-Start verdrahtet. Stellen Sie
geprüfte Deklarationen auf jedem Controller unabhängig bereit.

## `OmnitronFleet` RPC-Service — Node-Inventar {#omnitronfleet-rpc-service--node-inventory}

Getrennt von Clustern zu betrachten. Eine Flotte ist eine beliebige Menge registrierter Nodes;
sie benötigen keine Leader-Wahl.

| Methode | Auth | Effekt |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Alle registrierten Flotten-Nodes |
| `getNode({nodeId})` | viewer | Ein Node anhand seiner ID |
| `getSummary()` | viewer | Aggregierte Gesundheit, Zähler |
| `registerNode(registration)` | operator | Einen Node zur Flotte hinzufügen |
| `removeNode({nodeId})` | operator | Entfernen |
| `setRole({nodeId, role})` | operator | Hochstufen / herabstufen (Promote / Demote) |
| `drainNode({nodeId})` | operator | Eine Endpunkt-Placement-Sperre setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | operator | Die Placement-Sperre aufheben, wenn der Node-Heartbeat frisch ist (`<= 30s`) und `drainRevision` übereinstimmt |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Die Placement-Sperre auf einem Offline-Node aufheben und ihn als offline markieren |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` meldet neben Online-/Offline-Zählern auch `drainingNodes`. Beim Draining wird eine Zulassungssperre auf genau diesem Endpunkt (`host` ohne Beachtung der Groß-/Kleinschreibung + `port`) gesetzt, sodass neue Placements ihn überspringen, während laufende Workloads online bleiben, bis sie explizit migriert oder gestoppt werden.

### Flotten-Liveness {#fleet-liveness}

Der Master-Scheduler aktualisiert seine eigene registrierte Zeile im konfigurierten Health-Check-Intervall. Remote-Gesundheit und -Konnektivität stammen aus Prüfungen gegen registrierte Nodes und authentifizierten Mesh-Beobachtungen. Ein Aufrufer kann die Liveness eines beliebigen Nodes nicht aktualisieren, indem er dessen ID angibt.

Der Schwellenwert für die Offline-Erkennung der Flotte wird durch
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(Standard `90_000 ms`) gesteuert.

## `OmnitronNodes` — erweiterte Node-Verwaltung {#omnitronnodes--extended-node-management}

Der Flotten-Service hält das Live-Verzeichnis; `OmnitronNodes` hält
das **registrierte Inventar** (deklarierte Nodes, SSH-Zugangsdaten,
Gesundheitsverlauf). Beide überschneiden sich, dienen jedoch unterschiedlichen Zwecken.

Wichtige Methodenkategorien:

- **Inventar**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Konnektivität**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Verlauf**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Prüfkonfiguration**: `getCheckConfig`, `setCheckConfig`
  (Ping-/SSH-/Omnitron-Timeouts).
- **Linux-Rollout & Registrierung (Admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` zusammen mit Auslieferungs-,
  Vorschau-, Übergangs- und Benutzerpaar-Operationen (insgesamt 56 öffentliche Methoden).

### Uptime-Balken {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` gibt den
historischen Gesundheitszustand in Zeitsegmente unterteilt zurück. Die Webapp verwendet
dies für die grün/gelb/roten Verfügbarkeitsbalken.

| Parameter | Standard (RPC-Methode) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 Min. pro Bucket) |

Jeder Bucket meldet die Ping-/Omnitron-Uptime als Prozentsatz von `0.0–1.0`.
(Der Health-Monitor-Worker des Daemons bewahrt ein längeres
Aufbewahrungsfenster — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — aber diese steuern die Speicherung der Prüfungen, nicht das
Standardfenster dieser Methode.)

## Zustandssynchronisation — `OmnitronSync`-Service {#state-sync--omnitronsync-service}

Der Master-Slave-Replikationsmechanismus. Slaves erfassen Metriken, Logs, Traces und Alarmereignisse lokal. Der Master ruft alle 15 Sekunden Batches über die authentifizierte Netron-Verbindung ab, übernimmt sie (Ingest) und bestätigt anschließend die akzeptierten, doppelten oder explizit verworfenen IDs. Fehlgeschlagene Einträge bleiben ausstehend.

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?})` | Auf Slave-Seite: Ausstehende Daten abrufen, ohne auf die periodische Synchronisation zu warten |
| `ackDrained({ids, receipt?})` | IDs atomar freigeben und ihr Ergebnis als bestätigt, verworfen oder nicht verifiziert protokollieren |
| `getSyncStatus()` | Gemessene Queue-Größe in Bytes / Alter, dauerhafte Bestätigungshistorie, zusammenhängender Fortschritt und protokollierte Verluste |

Für aufbewahrte Verlaufsdaten verwenden Sie `readUnverifiedMetrics` und `acknowledgeReconciliation` über den [Controller-Abgleich](#reconcile-historical-metric-receipts). Die rein maschineninternen Methoden `issueAlertDrill` und `inspectAlertDrill` stellen die Worker-Seite der [Übung zur Alarmzustellung](./observability.md#alert-drill) bereit.

### Verbindungszugangsdaten {#connection-credentials}

Für registrierte Nodes öffnet der Controller stets einen Xec-SSH-Tunnel zum Daemon und übermittelt sein Bearer-Token ausschließlich an den numerischen Loopback-Listener. Ein erreichbarer öffentlicher TCP-Port allein erlaubt lediglich einen Liveness-Probe. Der integrierte Mesh-Dialer stellt für jeden Node ein fünf Minuten gültiges `service_role`-Credential aus. Er erneuert dieses Credential auf demselben Netron-Peer 30 Sekunden vor Ablauf und führt dabei gleichzeitige Aufrufe sowie Heartbeat-Lesevorgänge zusammen. Der SSH-Tunnel und laufende Operationen bleiben dabei bestehen. Der Node prüft die signierte Identität und deren Ablaufzeit bei jedem Aufruf unabhängig.

Die Erneuerung des Credentials hat eine Frist von zehn Sekunden. Ein Fehlschlag verhindert den Versand der wartenden Operation und stellt die Verbindung mit einem neuen Credential wieder her; eine Anwendungsmutation wird dabei nicht erneut abgespielt. Eine abgelehnte Signatur löscht das zwischengespeicherte Signatur-Secret des Nodes, während ein Transport-Timeout nicht unterstellt, dass das Secret falsch ist. Der Mesh-Status stellt `credentialExpiresAt`, `credentialRefreshedAt` und `lastCredentialError` ohne Credential-Material bereit. CLI und Console unterscheiden eine abgelaufene Identität von einer intakten, authentifizierten Verbindung.

Aktualisieren Sie den Master vor den Nodes, wenn Sie eine Token-Ablaufzeit pro Aufruf einführen: Ältere Master können die Identität eines zugelassenen Peers nicht erneuern. Ein benutzerdefinierter Dialer kann `refreshCredential` und `expiresAt` bereitstellen; nicht erneuerbare Credentials erfordern nach Ablauf eine neue Verbindung. Eine einfache unauthentifizierte Verbindung kann die Erreichbarkeit (Liveness) prüfen, aber nicht replizieren.

Die Mesh-Authentifizierung setzt voraus, dass der Remote-Daemon einen `service_role`-Principal mit begrenzter Gültigkeitsdauer bestätigt. Ein Ping weist die Erreichbarkeit nach. Das Auslesen einer Release-Version für die Zulassung (Admission), das Abfragen einer Outbox und das Erteilen von Befehlen erfordern alle den authentifizierten Peer. Zeigen mehrere registrierte Node-IDs auf dieselbe Daemon-Adresse, bleibt diese Adresse für die Steuerung nicht verfügbar, bis die Registrierung eindeutig ist.

Stack-Deployments verwenden denselben registrierten Daemon-Host, denselben Port und dieselbe optionale Node-ID wie das Mesh. Ein Fehler in der Registry oder im Trust-Store stoppt das Deployment vor dem SSH-Versand.

Vergleichen Sie beim SSH-Bootstrap den beobachteten Host-Fingerabdruck vor der Freigabe mit einer unabhängig als vertrauenswürdig bestätigten Kopie. Die Automatisierung nutzt den registrierten Pin genau für den jeweiligen Host, SSH-Port und Benutzer. Ohne Pin verlangt Xec einen bereits vorhandenen passenden Eintrag in der `known_hosts`-Datei des Controller-Kontos. Eine neue Maschine benötigt eine explizite Vertrauensentscheidung, bevor sie Credentials empfangen kann. [Host-Schlüssel prüfen und freigeben.](./terminal.md#verify-the-host-before-connecting)

### Synchronisationskonfiguration — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Ausgelegt für **Eventual Consistency** bei der Replikation:
- Slaves puffern aktivierte Datenkategorien lokal in SQLite WAL mit `synchronous=FULL`. Das konfigurierte Byte-Budget kann die ältesten noch nicht zugestellten Einträge verdrängen; diese Verluste werden protokolliert.
- Der Pull durch den Master wird nach einer authentifizierten Wiederverbindung fortgesetzt; fehlgeschlagene Einträge bleiben gepuffert.
- Wiederholte Verbindungsversuche nutzen exponentielles Backoff; Anwendungsprozesse laufen unabhängig weiter.
- Idempotente Batches — gefahrlos wiederholbar.
- Konfliktlösung: Bei der Konfiguration gewinnt der Zeitstempel des Masters; Slave-Daten sind Append-only.

### Synchronisationsablauf {#sync-flow}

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

Wenn der Master offline ist, laufen die Slave-Anwendungen unabhängig weiter. Die Replikation bewahrt Daten bis zum konfigurierten Puffer-Budget auf. Sobald der Master zurückkehrt, fließen ausstehende Daten bei den nächsten Durchläufen ab; der Status bewahrt zudem Nachweise über etwaige Verluste.

### Verbindung, Rückstand und Zustellung getrennt auslesen {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` und die Node-Details in der Console nutzen dieselbe Interpretation über den browser-sicheren Einstiegspunkt `@omnitron-dev/omnitron/sync-reading`:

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

Ein verbundener RPC-Kanal belegt Erreichbarkeit, nicht Replikation. Ein aktueller Status ist erforderlich, bevor der Master Fortschritt meldet. Eine leere Queue gilt als geleert (drained); eine kürzliche Bestätigung mit einer jungen Queue hält Schritt (keeping up). Ältere ausstehende Daten holen auf (catching up), und eine Queue ohne kürzliche Bestätigung liegt zurück (behind). Zeitspannen werden auf dem Quell-Node gemessen, sodass eine Abweichung der Host-Uhren keine künstliche Verzögerung erzeugt.

Neue Nodes melden exakte UTF-8-Payload-Bytes. `bufferSize` umfasst ausstehende Payloads; `retainedBufferSize` schließt zusätzlich freigegebene Einträge ein, die auf die Aufbewahrungsbereinigung warten. Keiner der beiden Werte entspricht der Dateisystemgröße von SQLite, seinen Indizes oder dem WAL. Ein durch transaktionale Trigger gepflegtes Singleton zusammen mit indizierten Zugriffen liefert den Status, ohne bei jeder Abfrage die gesamte Queue zu durchsuchen. Ältere Schemata verwenden einen gemessenen Fallback.

Das optionale Objekt `evidence` überdauert einen Daemon-Austausch sowie die reguläre Aufbewahrung:

| Feld | Bedeutung |
| ---- | --------- |
| `epoch`, `since`, `firstTrackedId` | Geltungsbereich der protokollierten Historie; für frühere Daten wird keine Garantie abgeleitet |
| `producedThrough` | Höchste in diesem Puffer lokal erzeugte Sequenznummer |
| `releasedThrough` | Zusammenhängende Sequenz, die nicht mehr aussteht; kann Verwürfe oder Verdrängungen enthalten |
| `committedThrough` | Zusammenhängende dauerhafte Payload-Bestätigungen ab `firstTrackedId`; endet bei einem ausstehenden, nicht verifizierten oder verlorenen Eintrag |
| `committedRows` | Einträge, die durch einen initialen Datenbank-Commit oder einen späteren payload-gebundenen Abgleich bestätigt wurden |
| `discardedRows` | Dauerhaft abgelehnte Einträge, die nach Protokollierung der Ablehnung freigegeben wurden |
| `unverifiedRows` | Freigegebene Einträge ohne dauerhaften Payload-Nachweis |
| `evictedRows` | Nicht zugestellte Einträge, die aufgrund lokaler Pufferlimits entfernt wurden |
| `lastCommittedAt`, `lastLossAt` | Persistierte Zeitstempel für bestätigte Commits und bekannte Verluste |
| `reconciliation` | Spätere `verifiedRows`, `restoredRows`, `lastReconciledAt` und Nachweisumfang (`master` oder `source`) |

Ein `unverifiedRows`-Zähler von null deckt diese protokollierte Epoche ab `firstTrackedId` ab. Ältere gepufferte Zeilen können `syncOutcome = NULL` aufweisen, weil ihr Empfänger vor der Einführung der Bestätigungsbuchführung lag. Dieses Fehlen belegt weder Persistenz noch Verlust; sie liegen außerhalb dieser Abgleichgrenze und werden nicht stillschweigend zertifiziert.

Diese Sequenzfelder sind Strings, um die Ganzzahlpräzision zu erhalten. Liegt die Grenze vor dem ersten nachverfolgten Eintrag, wurde noch keine zusammenhängende Bestätigung nachgewiesen. Die Zähler gelten für die angegebene Tracking-Epoche. Verluste bleiben sichtbar, selbst wenn die Queue leer wird; ein Neustart oder ein Aufbewahrungsdurchlauf darf sie nicht löschen.

Der Master persistiert das Ergebnis jeder Bestätigung in derselben Transaktion wie die zugehörigen Daten. Eine verlorene Antwort und ein wiederholter Batch behalten dieses Ergebnis bei: Ein vorheriger Verwurf wird niemals zu einem bestätigten Duplikat. Schlägt das Protokollieren eines Verwurfs fehl, belässt die Quelle diesen Eintrag im Status ausstehend. Ab der Migration `015_persistent_metrics` werden Metriken in genau derselben Transaktion über den PostgreSQL-Adapter von Titan geschrieben. Erfolgreiche Bestätigungen belegen daher den Commit sowohl der Payload als auch des zugehörigen Ledger-Eintrags. Der ursprüngliche Messzeitstempel und der authentifizierte Quell-Node bleiben erhalten.

Auf aktualisierten Slave-Daemons schreibt der SQLite-Adapter von Titan die Diagrammhistorie und die Replikations-Outbox in einer einzigen Transaktion. Ein fehlgeschlagener Schreibvorgang in die Outbox macht beides rückgängig; Wiederholungen mit denselben Sample-IDs reihen keine Duplikate ein. Dies ersetzt das Polling-Watermark, das verspätete Samples überspringen konnte. Die Diagramm-Aufbewahrung entfernt niemals noch nicht zugestellte Outbox-Einträge.

Historische `unverifiedRows` werden durch ein Upgrade nicht automatisch hochgestuft. Ein älteres In-Memory-Ziel hat möglicherweise Werte empfangen, ohne deren ursprüngliche Samples zu persistieren. Ältere Nodes können sofort neue dauerhafte Bestätigungen empfangen, benötigen jedoch ein eigenes Backend-Update, um die atomare lokale Outbox zu erhalten. Pufferlimits und Zähler bekannter Verluste gelten weiterhin; siehe [Diagnose der Metrik-Persistenz](./observability.md#metric-persistence-and-confirmation).

### Historische Metrik-Eingangsbestätigungen abgleichen {#reconcile-historical-metric-receipts}

Verwenden Sie `omnitron --json node reconcile <node>`, um aufbewahrte, freigegebene Metrikeinträge zu prüfen. Fügen Sie `--restore` hinzu, wenn eine Reparatur der identifizierten Historie beabsichtigt ist. Seiten sind nach Einträgen und Bytes begrenzt, legen die Quell-Epoche bzw. -Grenze fest und liefern einen Keyset-Cursor zurück. Die reguläre Erfassung und Replikation laufen unabhängig weiter.

Ein Sample stimmt nur dann überein, wenn Metrikname, Anwendung, Quell-Node, Labels, ursprünglicher Zeitstempel und Wert übereinstimmen. Neu abgetastete (resampled) Diagramme sind keine exakten Quell-Samples. Die Wiederverwendung einer Identität mit anderem Inhalt lässt die Transaktion fehlschlagen. Fehlende Historie wird mit derselben stabilen Sample-Identität und demselben Titan-PostgreSQL-Adapter wie beim regulären Ingest wiederhergestellt. Das Wiederherstellen eines alten Datenpunkts ersetzt nicht den neuesten Gauge-Wert.

Das Journal `sync_reconciliations` des Masters zeichnet einen neuen `present`- oder `restored`-Nachweis, den Payload-Hash, die Sample-Identität, die Quell-Epoche, das ursprüngliche Ledger-Ergebnis, die Bestätigungs-ID und den Verifizierungszeitpunkt auf. Wiederhergestellte Samples, Nachweise und Zusammenfassungszähler werden gemeinsam per Commit festgeschrieben. Die ursprüngliche `sync_ingested`-Angabe bleibt erhalten: Eine heutige Reparatur beweist nicht, dass der Legacy-Empfänger die Daten bei der ursprünglichen Zustellung persistiert hat.

Auf der Quelle muss der Nachweis mit der weiterhin aufbewahrten, unveränderlichen Payload und Epoche übereinstimmen. Ihr Journal, die Verringerung von `unverifiedRows` sowie die Erhöhung von `committedRows` werden in einer einzigen SQLite-WAL/FULL-Transaktion festgeschrieben. Die Bestätigung reserviert den SQLite-Writer vor dem Lesen des Quell-Snapshots, sodass ein gleichzeitiger Live-Ingest ein verzögertes Read-to-Write-Upgrade nicht ungültig machen kann. Die ursprünglichen Werte `syncOutcome` und `syncedAt` bleiben unverändert. Wiederholte Seiten und verlorene Antworten können einen Eintrag nicht doppelt zählen oder doppelt wiederherstellen. Wiederholen Sie nach einem Fehlschlag einfach denselben Cursor; ein Zurücksetzen der Queue oder eine Datenbankwiederherstellung ist nicht erforderlich. Andere Kategorien, bereinigte Payloads, abgelehnte Einträge, widersprüchliche Inhalte und eine andere Epoche können über diesen Pfad zur Metrikwiederherstellung nicht zertifiziert werden.

Das optionale Journal verfügt über eine eigene, prüfsummengesicherte Historie `sync_reconciliation_migrations`, die den öffentlichen Omnitron-Migrations-Runner über Titan/Kysera nutzt. Es fügt zwei Tabellen hinzu und lässt die Kern-Registry unverändert. Ein geprüfter Worker, der mit demselben Code gebaut wurde, kann einen älteren Node parallel zu dessen laufendem Daemon abgleichen, ohne Anwendungseigentümerschaften oder Service-Units zu ändern. Pinnen und verifizieren Sie den Worker, verwenden Sie die vorhandenen nativen Abhängigkeiten des Nodes und testen Sie zunächst das erneute Öffnen seiner Datenbank mit der älteren Runtime. Die reguläre CLI verwendet RPC und installiert niemals implizit einen Worker.

Die Wiederherstellung beachtet `monitoring.metrics.historyMaxAge`; bereits per Commit festgeschriebene Daten, die nach Ablauf der Aufbewahrungsfrist fehlen, werden nicht stillschweigend wiederhergestellt. Ein Nachweis dokumentiert einen vergangenen Commit, nicht jedoch eine unbegrenzte Aufbewahrung der Payload oder die Verfügbarkeit von Replikaten bzw. Backups. Nachweis-Journale bewahren Hashes und Identitäten unabhängig von der Diagramm- und Queue-Aufbewahrung ohne vollständige Payloads auf. Solange eine ungelöste historische Lücke oder ein protokollierter Verlust besteht, bleibt die zusammenhängende Grenze konservativ und kann auf ihrem bisherigen Stand verharren. Sie rückt erst dann über diese Unsicherheit hinaus vor, wenn alle Lücken geklärt sind und kein bekannter Verlust verbleibt. CLI und Console unterscheiden verifizierte/wiederhergestellte Zählwerte von ungelöster Historie; ein nicht lesbares Nachweis-Journal bleibt ein expliziter Diagnosefehler.

### Historie vor Zustellungsquittungen {#history-before-delivery-receipts}

Daten vor `firstTrackedId` besitzen keinen ursprünglichen dauerhaften Zustellungsnachweis. Der reguläre Befehl `node reconcile` bleibt bewusst innerhalb der nachverfolgten Grenze. Ein separates Audit der aufbewahrten Historie kann feststellen, was aktuell vorhanden ist, ohne die ursprünglichen Zusicherungen umzuschreiben oder diese Grenze zurückzuversetzen.

Halten Sie bei der Wiederherstellung älterer Historie diese Reihenfolge ein:

1. Sichern Sie konsistente SQLite-Snapshots auf ihren Ursprungs-Nodes, bevor die Queue-Aufbewahrung weitere Nachweise entfernt. Inventarisieren Sie ältere Snapshots und PostgreSQL-Backups; schließen Sie Validierungsdatenbanken und synthetische Smoke-Test-Datensätze aus.
2. Überprüfen Sie überlappende Quellidentitäten anhand ihres vollständigen Inhalts. Führen Sie wiederholte Snapshots anhand der ursprünglichen Buffer-Sequenz oder Log-UUID zusammen. Dokumentieren Sie Quelldatei-Hashes, exakte Zeitgrenzen, Zeilenanzahlen und alle fehlenden Sequenzbereiche.
3. Prüfen Sie begrenzte Pages gegen das Ziel. Eine Metrik muss mit ihrem ursprünglichen Namen, Wert, Zeitstempel und normalisierten Labels übereinstimmen. Ein neu abgetasteter Gauge-Wert ist keine Originalmessung. Alte SQLite-Logs bewahrten Millisekunden statt ihrer übertragenen Mikrosekunden-Sequenz auf: Vergleichen Sie mit der aufbewahrten Präzision, einschließlich aller strukturierten Felder und der Anzahl gleicher Datensätze.
4. Stellen Sie nur fehlende berechtigte Datensätze wieder her. `reconcileHistoryPage` nutzt den PostgreSQL-Transaktionsadapter von Titan; Payloads, Page-Nachweise und Fortschrittszähler werden gemeinsam mit dauerhaften PostgreSQL-Einstellungen committet. Halten Sie den authentifizierten Transport, die native Runtime und die Speicher-/Page-Budgets im geprüften Wartungs-Worker explizit. Der Daemon installiert oder startet einen solchen niemals implizit.
5. Wiederholen Sie nach der Wiederherstellung einen schreibgeschützten Inhaltsvergleich. Bewahren Sie die Snapshots und den Audit-Bericht auf, einschließlich aller ungelösten Bereichs- oder Präzisionseinschränkungen.

Rohdateien können zusätzliche Events liefern, die in Datenbank-Snapshots fehlen. Bewahren Sie die Originaldateien auf ihrem Host auf, einschließlich eines festgelegten Byte-Bereichs für aktive Dateien. Importieren Sie nur Datensätze mit einem vertrauenswürdigen absoluten Zeitstempel und eindeutiger Event-Identität. Prüfen Sie vor dem Einfügen sowohl den vollständigen strukturierten Inhalt als auch Zeit und Meldung des vorhandenen Events: Eine Metadaten-Abweichung ist ein expliziter ungelöster Fall und keine Erlaubnis, ein Duplikat hinzuzufügen oder die alte Zeile zu überschreiben. Halten Sie undatierte Zeilen und unvollständige mehrzeilige Datensätze archiviert; die Anzahl physischer Zeilen entspricht nicht der Anzahl verlorener Events.

Eine Zeit-/Meldungs-Kollision lässt sich nur mit zusätzlichen Identitätsnachweisen auflösen. Beispielsweise können zwei benachbarte Lifecycle-Datensätze in derselben Millisekunde unterschiedliche `workerId`-Werte nennen. Vergleichen Sie die Originalzeilen, ihre Hashes und alle gespeicherten Felder, bevor Sie sie als zwei Events behandeln. Ein abweichender Metadatenwert allein belegt noch nicht, ob das Event fehlt oder ob dasselbe Event transformiert wurde.

Erfassen Sie eine geprüfte Wiederherstellung als neues `HistoryManifest` mit `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (aus `historyGapDigest`), `evidenceDigest` und einer prägnanten `explanation`. Die Referenz muss zu einer bereits verifizierten Quelle auf demselben Node und in derselben Kategorie passen, mit einer bekannten positiven Lückenanzahl, die der erwarteten Anzahl der neuen Quelle entspricht. Das ursprüngliche Manifest und die Page-Nachweise bleiben unverändert. Unbekannte Anzahlen, geänderte Fingerprints, konkurrierende Wiederherstellungen und abgelaufene Datensätze können eine Lücke nicht schließen. Erst die abschließende Transaktion mit jeder erwarteten Zeile und der korrekten Hash-Kette legt den separaten Wiederherstellungsnachweis offen. Hierbei handelt es sich um geprüfte Wartungsoperationen und nicht um einen neuen RPC, der beliebige Auflösungs-Flags akzeptiert.

`sync_history_sources` speichert unveränderliche Manifeste und den Fortschritt; `sync_history_pages` speichert geordnete Page-Hashes und Commit-Ergebnisse. Ihre separate, mit Prüfsummen versehene Migrationshistorie verwendet den Omnitron/Titan/Kysera-Runner. Pages bilden eine Hash-Kette, deren abschließender Digest und Gesamtzeilenzahl mit dem Quellmanifest übereinstimmen müssen. Bei einer verlorenen Antwort kann dieselbe Page erneut abgespielt werden; geänderte Daten, eine unterbrochene Kette oder eine widersprüchliche Identität lassen die Transaktion fehlschlagen. Ein partieller Import bleibt explizit partiell. Reguläre Erfassung, Live-Gauges, Quellzähler und die Anwendungseigentümerschaft bleiben unberührt.

Prüfen Sie die Abdeckung mit `omnitron node check <node>` oder klappen Sie **Historie vor Quittungen · Abdeckung und Lücken** in der Node-Diagnose der Console auf. Beide lesen dasselbe `history`-DTO: Quellzeitgrenzen, geprüfte/erwartete Zeilen, vorhandene/wiederhergestellte Anzahlen, Verifizierungszeitpunkt, aufbewahrte Zeitstempelpräzision und explizite Lücken. Eine wiederhergestellte Lücke zeigt ihre Erklärung, ihren Verifizierungszeitpunkt und ihre separate Quell-ID unter `resolved`; ungelöste Lücken bleiben sichtbar. Ein verifizierter Quellbereich zertifiziert keine frühere Historie. Eine unbekannte Anzahl fehlender Zeilen bleibt unbekannt; eine leere Queue kann sie nicht auf null setzen.

Beachten Sie während der Reparatur die konfigurierte Aufbewahrungsrichtlinie. Die Metrik-Wiederherstellung lehnt Punkte jenseits ihres Historien-Horizonts ab. Fehlende Logs außerhalb des gewählten Log-Horizonts werden als `expiredRows` gezählt und verbleiben in den gesicherten Quellarchiven; sie werden nicht erneut eingefügt, nur um direkt wieder bereinigt zu werden. Commit-Nachweise beschreiben ein Audit zu einem bestimmten Zeitpunkt, keine dauerhafte Aufbewahrung jeder Payload. Datenbank-Backups können vorhandene Log-UUIDs und deren vollständigen Inhalt unabhängig belegen, ohne eine zweite Kopie in der Live-Tabelle anzulegen.

### Reproduzierbare native Node-Bundles {#reproducible-native-node-bundles}

Bereiten Sie native Daemon-Updates neben der laufenden Version vor. Ein Bundle, das `package-lock.json` enthält, wird mit `npm ci --omit=dev` installiert; der Installer lehnt jede Änderung an diesem Lockfile ab, bevor das Kandidatenverzeichnis veröffentlicht wird. Ältere Bundles ohne Lockfile behalten ihren Installationspfad bei, jedoch sind ihre transitiven Abhängigkeitsversionen nicht eingefroren. Fügen Sie bei der Vorbereitung eines reproduzierbaren Fleet-Rollouts ein Lockfile bei und validieren Sie es.

Installation und Aktivierung sind getrennt. Die Installation verifiziert den Archiv-Hash, installiert in ein frisches Geschwisterverzeichnis, führt die zugehörige CLI aus und protokolliert den resultierenden Abhängigkeitsbaum. Bei einer Wiederverwendung dieser Version wird deren vollständige Installationsquittung verifiziert. Ein laufendes Release wird dabei nicht direkt vor Ort repariert. Native Abhängigkeiten müssen gegen das Betriebssystem, die Architektur und die Node-Runtime des Ziels gebaut und getestet werden; eine eingefrorene macOS-Runtime ist kein Linux-Bundle.

Ein Daemon, der noch Anwendungsprozesse besitzt, benötigt für ein vollständiges Node-Update einen kontrollierten Neustart. Erfassen Sie zuvor das genaue Inventar laufender und gestoppter Anwendungen, die Projekt-Boot-Policy, die aktuelle Framework-Version, die Service-Unit, den privaten Zustand sowie die Replikations-Queue. Jede Anwendung muss deklarieren, ob ihre Abhängigkeiten eigenständig sind, oder einen reversiblen Framework-Binding-Vertrag bereitstellen. Verifizieren Sie vor der Wartung sowohl das Kandidaten-Binding als auch die Wiederherstellung des vorherigen Bindings auf isolierten Kopien. Bewahren Sie Anwendungs-Releases, Zugangsdaten und Daten während eines Rollbacks; spielen Sie niemals eine alte Replikationsdatenbank über Einträge ein, die nach dem Backup erfasst wurden.

Vor der Aktivierung liest Omnitron die auf dem Datenträger liegenden Bootstrap-Deklarationen zuvor aktiver Anwendungen mit dem isolierten Reader des Kandidaten, der ausführenden Node-Binärdatei, Preload-Argumenten, dem Arbeitsverzeichnis und der privaten Umgebung. Ein fehlgeschlagener Lesevorgang lehnt den Übergang ab, bevor irgendein Prozess gestoppt oder eine Abhängigkeit neu gebunden wird; CLI und Console erhalten denselben Upgrade-Fehler. Die Umgebung verbleibt auf dem Node und wird nicht in Inventar- oder Wiederherstellungsquittungen geschrieben. Identische Bootstrap-Pfade werden einmalig geprüft, Offline-Anwendungen werden nicht importiert, und klassische Anwendungen bleiben durch ihre Binding- und Health-Verträge abgedeckt. Für den Lesevorgang gilt eine Gesamtfrist von zwei Minuten. Dies validiert den Loader gegen die aktuellen Anwendungs-Bindings; es ersetzt nicht das Testen der Kandidaten-Bindings auf isolierten Kopien.

Ein Deklarations-Lesevorgang importiert nicht jedes Worker-Modul. Bevor Sie eine isolierte oder gepinnte Anwendungs-Runtime umschalten, verifizieren Sie ihren vollständigen physischen npm-Abhängigkeitsgraphen sowie Paket-Hashes und native Addons. Eine als `process`, `buffer` oder `events` deklarierte Abhängigkeit ist ein npm-Paket, auch wenn Node ein Builtin mit demselben Namen besitzt; ein Manifest, das das Builtin einsetzt, kann eine Hash-Prüfung bestehen, aber bei einem Import wie `process/` fehlschlagen. Bewahren Sie den Verifier und den Abhängigkeits-Snapshot jeder Registrierung zusammen mit ihren Artefakten auf und lehnen Sie unvollständige Snapshots ab, bevor Sie Anwendungen stoppen.

Aktualisieren Sie jeweils nur einen Node. Verifizieren Sie die Gesundheit, RPC-Authentifizierung und den Replikationsfortschritt jeder zuvor laufenden Anwendung, bevor Sie zum nächsten Node übergehen. Ein laufender Daemon allein genügt für diese Prüfung nicht. Der [Backend-Handoff-Workflow](./backend-handoff.md) steht erst nach einem separat vorbereiteten Übergang auf einen residenten Eigentümer zur Verfügung; ein normales Bundle-Upgrade ändert weder stillschweigend die Prozesseigentümerschaft noch das Systemkonto.

### Rolling-Upgrades und Datenbanktausch {#rolling-upgrades-and-database-replacement}

Aktualisieren Sie Master und Nodes unabhängig voneinander. Neue Master fügen eine versionierte Quittung mit `committedIds` und `discardedIds` bei; alte Nodes ignorieren das zusätzliche Feld. Neue Nodes akzeptieren weiterhin alte Bestätigungen und erfassen sie als unverifiziert. Ein Worker, der nur an einen benutzerdefinierten Empfänger pusht, muss vor dem Upgrade seines Controllers authentifiziertes Pull unterstützen. Prüfen Sie vor dem Fortsetzen des Rollouts, ob ein aktueller Mesh-Status und eine neue Quittung vorliegen.

Vorhandene ausstehende IDs bleiben während der SQLite-Migration unverändert. Neu angehängte Einträge verwenden auf der Leitung eine persistente zufällige Buffer-Epoche und Sequenz. Eine neue lokale Datenbank kann daher im Master-Ledger nicht mit den IDs der vorherigen Datenbank kollidieren. Eine Quittung aus einer anderen Epoche wird abgelehnt. Das Wiederherstellen eines Datenbank-Snapshots entspricht nicht dem Erstellen einer neuen Datenbank: Stellen Sie den gesamten Zustand zusammen wieder her und stimmen Sie das Replay mit dem Master ab. Kopieren Sie keine Tabellen und setzen Sie Sequenzen nicht manuell zurück.

SQLite-Nachweise nutzen den öffentlichen Omnitron-Migrations-Runner auf Basis von Titan und Kysera. Schemaänderungen und Migrationshistorie werden gemeinsam committet. Die Migration ist additiv und besitzt keinen destruktiven automatischen Rollback. Ältere Master können neue Node-Batches bestätigen, ihre Quittungen bleiben jedoch unverifiziert. Sobald ein Node beginnt, epochenqualifizierte IDs auszugeben, erfordert ein Downgrade seines Binaries einen expliziten Kompatibilitätsplan: Ein älterer Producer würde auf numerische IDs zurückfallen und könnte einen ausstehenden Eintrag unter einem anderen Ledger-Schlüssel erneut senden. Backend-Kompatibilitätsprüfungen decken sowohl die Master- als auch die lokalen Node-Migrationsregistries ab. Die Master-Migration `014_replication_receipts` markiert historische Ergebnisse als unverifiziert, da frühere Verwerfungen nicht zuverlässig abgeleitet werden können. Das Deduplizierungs-Ledger besitzt ein Aufbewahrungsfenster; es ist kein unbegrenztes Exactly-Once-Archiv.

## Ein Linux-Systemupdate ausliefern {#linux-system-delivery}

Ein registrierter Linux-Host kann einen qualifizierten Operator und einen Host-Plan
empfangen, während seine aktuellen Services weiterlaufen. Behandeln Sie Auslieferung
und Aktivierung als getrennte Freigaben. Verwenden Sie ein Administratorkonto und
bewahren Sie die ursprünglichen Inbox-IDs, Manifest-Digests und Reviews für jeden Host auf.

| Phase | Befehl | Aufzubewahrender Nachweis |
| --- | --- | --- |
| Host identifizieren | `omnitron fleet rollout delivery-recipient <node>` | Gepinnte administrative Registrierung. Dies liest den Controller-Datensatz, ohne den Node zu kontaktieren. |
| Receiver-Archiv zulassen | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokales Katalog-Review des ursprünglichen Archivs und unabhängiger Qualifizierungsnachweis. |
| Receiver binden | `omnitron fleet rollout import-receiver <binding>` | Lokale Inbox-ID und Manifest für den ausgewählten Empfänger. |
| Receiver installieren | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` gibt einen Digest zurück. `install` und `inspect` erfordern diesen Digest und das ursprüngliche Manifest. Volume-Budgets vor der Übertragung und nach dem Entpacken reservieren `runtimeReserveBytes` (1/64 der Kapazität, 1–8 GiB) zuzüglich Archiv, Verifier, Quelle, Kopie und Rundung auf `/root` und `/root/.omnitron-maintenance/runtime/releases`. Bestätigte Reserve-Ablehnungen vor dem Kopieren protokollieren `runtime-copy-refused` (`copy-refused.json`, Audit `refused-before-copy`); ein leerer Slot mit unbekanntem Ergebnis protokolliert `passive-receiver-vacancy` (`replayAuthorized: false`). Verwenden Sie `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` mit einem unabhängig installierten Inspector, um einen ungelösten passiven Receiver abzuschließen, ohne die ursprüngliche Installation erneut abzuspielen. Die Installation lässt die Runtime-Auswahl unverändert. |
| Operator oder Plan importieren | `omnitron fleet rollout delivery-import <binding>` | Eine separate lokale Inbox und ein separates Manifest für jede Auslieferung. |
| Eingaben ausliefern | `omnitron fleet rollout delivery <operation> <inboxId>` | Bewahren Sie den Empfänger-Digest aus `review` auf. Verwenden Sie ihn für `operator` oder `plan` sowie für spätere `inbox-status`- oder `inspect`-Aufrufe. Kernel-Catalog-Staging (`stageCatalogRuntime`) verwendet die aufbewahrte `runtime.tgz` eines verifizierten passiven Receivers über stdin erneut, ohne identische Bytes noch einmal hochzuladen. |
| Umschaltung prüfen | `omnitron fleet rollout system-transition prepare <inboxId>` | Verwenden Sie die **Plan**-Inbox, deren Manifest, das Empfänger-Review und die native Auswahlrevision. Prüfen Sie die zurückgegebenen Stacks sowie die Anwendungs- und Container-Anzahlen vor der Freigabe. |
| Direkte Umschaltung beobachten oder versiegeln | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview` validiert aufbewahrte Runtime-Previews und den gespeicherten Rollback-Boot (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` gibt im Fehlerfall eine einzelne begrenzte Diagnose `refusal-<hostReview>-<uuid>.json` aus, ohne `prepare` zu wiederholen; `observe-external --review <sha256>` gleicht eine unabhängig abgeschlossene direkte Installation auf einem noch nicht versuchten Schema-5-Plan anhand des akzeptierten `runtime update status --journal`-Quittungs-Digests des Hosts ab; `system-seal` (oder `xec update seal-deploy`) versiegelt eine unbestätigte direkte Vorbereitung über einen unabhängigen verifizierten Operator, ohne einen Austausch zu starten. |
| Linux-User-Manager-Paar | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Schreibgeschütztes Enrollment (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), Platzieren eines qualifizierten User-Manager-Operator-Archivs (`xec host-operator --user-pair`), Beobachten und Ausliefern eines `userDeploymentPolicy`-Schema-1-Plans sowie Ausführen oder Beobachten des freigegebenen residenten User-Pair-Befehls (`xec update deploy <policy>` mit `kind: 'user'`). |

Dies sind Befehlsnamen. Nutzen Sie `--help` der gepinnten CLI für die erforderlichen Eingaben.
Nur `apply` der Transition kann die geprüfte Umschaltung anfordern. Sowohl `apply`
als auch `recover` erfordern zusätzlich zum Empfänger-Digest in `--recipient-review`
den ursprünglichen Vorbereitungs-Digest in `--review`.

Für einen unbeaufsichtigten direkten kalten A→C-Austausch aller drei Rollen unter Linux systemd
(einschließlich systemd 249, mit literalen `systemd-run`-Argumenten) verwenden Sie
`xec update deploy <policy>` oder `xec update host-auto <policy>`, wenn Kandidat C
`directPairRestartProtocol: 1` ankündigt (qualifiziert unter Node `22.23.4` oder `24.10.0`
mit zwei aufeinanderfolgenden nativen Build-Quittungen `[A, C]`, wobei ein automatisches Rollback
nach 3 fehlerhaften Prüfungen über mindestens 30s erprobt wird). `xec update deploy` speichert
`acceptedUnits` (SHA-256-Fingerprints der Owner-/Guardian-Units) in `operation.json`
für das nächste Policy-Enrollment, unterstützt `releaseTrees` in der Policy zur Verifizierung
freigegebener Verlagerungen von Anwendungsbäumen vor dem Staging, bei der Abnahme und beim
Rollback und bereinigt nach dauerhafter Abnahme nur verifizierte doppelte `runtime.tgz`-Dateien
in der Inbox (während reguläre Nachfolge-Receiver-Installationen mit
`receiverRetentionProtocol: 1` nur das Duplikat von `source/` und `runtime.tgz` des vorherigen
Uploads unter Lease ausmustern, wenn ausreichend RPC-Budget verbleibt – niemals bei `inspect`).
Prüfen Sie vor der Übertragung großer Artefakte die zugewiesene Festplattenbelegung des Hosts
mit `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(erzeugt eine schreibgeschützte Pipeline, die den SSH-Pin prüft, bevor ein begrenztes
GNU `du` mit Idle-Priorität ausgeführt wird). Bei Linux-User-Manager-Hosts (`kind: 'user'`)
inspizieren Sie den registrierten Host schreibgeschützt mit `omnitron --json fleet rollout user-enrollment <file>`,
registrieren das verifizierte Operator-Archiv unter
`$OMNITRON_HOME/user-pair-operators/<review>` mit
`xec host-operator <commit> ... --user-pair` und führen
`xec update deploy <policy>` aus – für Single-Review-Backend-Staging,
Release-/Empfänger-gepinntes Gateway-Hold/Verify/Release
(`omnitron stack maintenance --user-hold <hex>`), residente User-Pair-Übergabe
(`verifyManagedBoot`) sowie das Ausmustern von höchstens einer unveröffentlichten
`.install-<token>`-Kopie eines zuvor ausgemusterten, nicht mehr aktiven Installers nach der Abnahme.
Verwenden Sie `xec update fetch <commit> ... --baseline-catalog <file>`, um Archiv-Downloads
von Reader-Locks gegen eine geprüfte `NATIVE.json` zu trennen,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`,
um eine unbestätigte direkte Vorbereitung zu versiegeln, ohne sie erneut abzuspielen,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`,
um einen veralteten `pending: 'prepare'`-Eintrag im lokalen Journal nach einer
akzeptierten direkten Installation oder einer verifizierten historischen Verlagerung auszumustern
(niemals bei einem unsicheren Apply), und `xec host-client`, um einen `0700`-Launcher zu erzeugen,
der Root-Rechte per `runuser` für die ausgewählte CLI des Service-Kontos abgibt.

**Wenn eine Antwort verloren geht**, behalten Sie dieselbe Inbox bei. Verwenden Sie bei einer
Receiver-Installation `receiver inspect`. Vergleichen Sie bei einer passiven Auslieferung
`delivery inbox-status` mit `delivery inspect`. Prüfen Sie bei einer Transition
`system-transition status` / `observe` sowie die ursprünglichen Instanz- und
Operator-Quittungen, bevor Sie ein Recovery in Betracht ziehen. Das Senden einer weiteren
Apply-Anfrage kann eine bereits laufende Umschaltung unterbrechen.

### Wo der Host übernimmt {#linux-host-operations}

Auf dem Empfänger prüft `omnitron service system-delivery` den registrierten
Endpunkt, das Konto und die physische Instanz, bevor Dateien empfangen werden;
`omnitron service receiver-completion` und `omnitron service receiver-retention`
übernehmen den Abschluss passiver Receiver und die Bereinigung vorheriger Uploads;
`omnitron service system-preview` liest sowohl aufbewahrte Runtime-Previews als auch
gespeicherte Rollback-Boot-Prüfungen unter dem Service-Konto; und
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) überwacht eine geprüfte systemd-Paar-Transition (wobei das versteckte
`omnitron service system-seal` unbestätigte direkte Vorbereitungen versiegelt). Bei
Linux-User-Manager-Hosts übernehmen `omnitron service user-enrollment` (schreibgeschützt),
`omnitron service user-operator`, `user-pair-prepare`, `user-pair-import`,
`user-pair` (`execute`, `observe`) sowie der versteckte Worker
`omnitron service user-pair-maintenance` das schreibgeschützte Enrollment,
die geleaste Operator-Platzierung, die Plan-Bindung, Gateway-Holds und die einmalige Ausführung.
Eine hostseitige Reconciliation kann eine unterbrochene Operation untersuchen.
Ein Forward-Boot nach einem externen Austausch erfordert einen separaten `review-forward`-Digest.
`omnitron service system-transition-worker` ist ein versteckter Worker,
der von der Transitions-Maschinerie gestartet wird. Rufen Sie ihn nicht manuell auf.

Weitere Informationen zu Qualifizierungseingaben, Zulassungsbedingungen, Replikat-Kapazitätsrichtlinien
und Recovery-Verfahren finden Sie im [Host-Upgrade-Leitfaden 0.4.48](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md),
im [Leitfaden zum Receiver-Abschluss](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md),
im [Deployment-Leitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md) und
im [Cluster-Kapazitäts-Leitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md).

### Cluster-Kapazität und rollierende Zulassung {#cluster-capacity-and-rolling-admission}

Deklarieren Sie optional `capacity` (`StackCapacity`) für einen Stack in `omnitron.config.ts`,
um die erforderlichen Replikate (`serving + reserveNodes` aus Spitzenverbindungen, maximalen
Anfragen pro Sekunde und Headroom) sowie optionale minimale Host-Kosten zu berechnen. Rollierende
Cluster-Deployments pausieren automatisch, wenn weniger als `required - 1` andere bereite Hosts
(mit Beobachtungen, die `<= 30s` alt sind) verbleiben, priorisieren den Migrations-Owner gefolgt von
bestätigten leeren oder gestoppten Slots und pinnen die stackweite Redis-Datenbankzuweisung vor
der Auswahl pro Node. Prüfen und stagen Sie Ergänzungen mit
`omnitron topology capacity <project> <stack> [--draft]`.

## Multi-Region-Muster {#multi-region-patterns}

Verwenden Sie pro unabhängiger Region eine eigene Cluster-ID und Authority-Datenbank. Eine
einzelne regionsübergreifende Control Plane setzt voraus, dass jeder Teilnehmer denselben
beschreibbaren Primary innerhalb seines Lease-Budgets erreichen kann. Unabhängig verwaltete Nodes
können Fleet-Inventar und -Replikation nutzen, ohne einem Cluster beizutreten.

## Verbindungsverlust und Datenbank-Failover {#connectivity-loss-and-database-failover}

Ein partitionierter Controller verliert seine nutzbare Autorität, wenn die Erneuerung fehlschlägt
oder die lokale Frist abläuft. Ein Worker, der den autoritativen Primary nicht lesen kann,
lehnt einen neuen Stop-Effekt ab. Ein lesbarer Standby kann keinen Stop autorisieren.
Vergleichen Sie nach einer Datenbankwiederherstellung den wiederhergestellten Lease-Verlauf mit
den von Empfängern akzeptierten Epochen. Eine ältere Epoche oder eine widersprüchliche Inkarnation
in derselben Epoche erfordert eine Reconciliation. Behalten Sie die bestehenden Anwendungs-Owner
bei und prüfen Sie die Node-Quittungen, bevor Sie eine unvollständige Operation erneut versuchen.

## Betrieb {#operations}

| Ziel | Befehl |
| ---- | ------- |
| Cluster-Status prüfen | `omnitron cluster status` |
| Aktuelle Leadership freigeben (Administrator) | `omnitron cluster step-down` |
| Einen Node registrieren | `omnitron node add --name N --host H ...` |
| Alle Nodes prüfen | `omnitron node check` |
| Fleet-Mitglieder & Holds auflisten | `omnitron fleet list` |
| Placement-Hold setzen (Drain) | `omnitron fleet drain <member-id> [--apply]` |
| Gedraintes Mitglied fortsetzen | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Ein offline gedraintes Mitglied freigeben (Admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Konnektivität pro Node | `omnitron node check <id>` |
| Test der Alarmzustellung | `omnitron node alert-drill <node> [--reconnect]` |
| Worker-Metriken abgleichen | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Fleet-Status | `omnitron fleet status` |
| Fleet-Zustand (Health) | `omnitron fleet health` |
| Fleet-Metriken | `omnitron fleet metrics` |

## Anti-Patterns {#anti-patterns}

- **Einen beobachteten Leader als Autorisierung für eine spätere Wirkung betrachten.** Verlangen
  Sie eine aktuelle Epoche bei der Datenbanktransaktion oder beim entfernten Empfänger.
- **Unabhängige Datenbanken für Controller in einem Koordinations-Namespace.** Alle
  Anwärter müssen eine einzige beschreibbare Autorität verwenden, deren Wiederherstellung Epochen beibehält.
- **Legacy-Peer-Voting mit PostgreSQL-Leases mischen.** Überführen Sie alle aktivierten
  Teilnehmer anhand eines geprüften Plans, bevor Sie koordinierte Arbeit zulassen.
- **Abgelaufene Lease-Zeilen löschen.** Dadurch werden Fencing-Epochen zurückgesetzt; geben Sie die Eigentümerschaft
  frei, ohne deren Historie zu löschen.
- **Unbegrenzte Pool-/Lock-Wartezeiten.** Konfigurieren Sie endliche Pool-Anforderungsfristen;
  Lease-Operationen begrenzen SQL-Anweisungen und Lock-Wartezeiten bereits.
- **`OmnitronSync` als RPC mit geringer Latenz behandeln.** Es handelt sich um Batch-Replikation
  mit einem nominellen Master-Pull-Intervall von 15 s. Verwenden Sie für die
  Daemon-übergreifende Echtzeit-Koordination direktes RPC zum jeweiligen
  Service.
- **`data/daemon-state.db` eines Slaves bearbeiten und eine Propagierung erwarten.**
  Slaves sind der Master-Konfiguration nachgelagert. Änderungen werden beim
  nächsten Sync überschrieben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md#cluster-subsystem) — wo sich
  der Cluster einfügt
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Service-Referenz](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — Cluster-Konfigurationsfelder
