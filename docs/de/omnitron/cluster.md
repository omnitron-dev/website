---
sidebar_position: 9
id: "de/omnitron/cluster"
slug: "/de/docs/omnitron/cluster"
title: "Cluster + Flotte"
description: "Multi-Node-Omnitron — Leader Election, Zustandsreplikation und Flottenbetrieb."
locale: "de"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# Cluster + Flotte {#cluster-fleet}

Wenn Sie Omnitron auf mehr als einem Node betreiben, koordinieren zwei Subsysteme
diese Nodes: **Cluster** (Leader Election, Konsistenz der Control Plane)
und **Fleet** (Node-Inventar, nodeübergreifende Abfragen).

Diese Seite behandelt beide Konzepte. Betreiber eines einzelnen Nodes können diesen Abschnitt überspringen – nichts
davon wird ausgeführt, solange nicht `cluster.enabled: true` gesetzt ist oder Fleet-Nodes
registriert wurden.

Verifiziert anhand von `apps/omnitron/src/cluster/` und
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Eine visuelle Einführung in Owner, Guardian, Node-Topologie und die Begrifflichkeiten der Console
finden Sie im [Architekturleitfaden](./architecture.md).

## Zwei Rollen, zwei Ebenen {#two-roles-two-layers}

| Ebene | Konzept | Service-ID |
| ----- | ------- | ---------- |
| Cluster | Leader / Follower innerhalb einer kleinen Gruppe von Daemons | `OmnitronCluster` |
| Fleet | Node-Inventar, nodeübergreifende Fleet-Operationen | `OmnitronFleet`, `OmnitronNodes` |
| State-Sync | Batch-Replikation von Daemon zu Daemon | `OmnitronSync` |

Ein Daemon mit `role: master` bildet die Control Plane. Ein Daemon mit
`role: slave` läuft autonom und synchronisiert sich über `OmnitronSync` zurück zum
Master. Die optionale Cluster-Koordination beobachtet den aktuellen Datenbank-Lease-Inhaber über
`OmnitronCluster`; sie überträgt jedoch nicht automatisch die Anwendungs-Ownership.

## Wann Sie was verwenden {#when-to-use-what}

| Setup | Einsatz |
| ----- | ------- |
| Einzelner Rechner, keine Hochverfügbarkeit erforderlich | Keines von beiden – Standard `role: master`, kein Cluster |
| Mehrere Rechner, kein Leader-Konzept (jeder Daemon eigenständig) | Fleet – Nodes registrieren und übergreifend abfragen |
| Mehrere Controller, die eine gemeinsame Autoritätsbeobachtung benötigen | Optionale PostgreSQL-Lease-Koordination; externe Effekte erfordern weiterhin Empfänger-Fencing |
| Multi-Region mit autonomen Edge-Nodes, die zu einem zentralen Master synchronisieren | Fleet + Master-Slave-Rollenmuster (kein Cluster erforderlich) |

## PostgreSQL-autoritative Koordination {#postgresql-authoritative-coordination}

`LeaderElection` verwendet nun den optionalen Provider
`@omnitron-dev/titan-database/coordination`. Eine Zeile in
`titan_database_leases` speichert die Controller-Identität, eine neue Incarnation für
jede Prozesslebensdauer, eine dauerhafte Dezimal-Epoche sowie den von PostgreSQL gemessenen Ablaufzeitpunkt.
Die Migration `016_cluster_lease` erstellt diese Tabelle über die Migrationsfassade von Omnitron.
Der Provider legt beim Start keine Tabellen selbst an.

Dies ersetzt die frühere Peer-Election-Implementierung. `requestVote` und
`leaderHeartbeat` sind keine RPC-Methoden mehr. Ein Remote-Aufrufer kann sich weder selbst
als Leader ankündigen noch einen Term ändern oder Wahlen unterdrücken. Alle verbleibenden Cluster-RPC-Methoden
erfordern eine authentifizierte Autorität.

Erwerb und Verlängerung werden synchron festgeschrieben. Bewerber serialisieren sich über
dieselbe Datenbankzeile; beim Freigeben eines Leases bleibt die Epoche erhalten, statt gelöscht zu werden.
Ein neuer Inhaber erhält eine höhere Epoche. Eine abgelaufene Zuteilung kann nicht verlängert werden, und ein früherer
Inhaber kann den Lease seines Nachfolgers nicht freigeben. Dezimalzeichenketten bewahren Epochen oberhalb
des sicheren Integer-Bereichs von JavaScript.

PostgreSQL stellt [konfliktbewusstes Einfügen](https://www.postgresql.org/docs/current/sql-insert.html),
[Zeilensperren](https://www.postgresql.org/docs/current/explicit-locking.html) und
[die Datenbankuhr](https://www.postgresql.org/docs/current/functions-datetime.html) bereit.
Alle Bewerber müssen dieselbe beschreibbare Datenbank nutzen. Deren Recovery-/Failover-Richtlinie
muss festgeschriebene Epochen bewahren. Hierbei handelt es sich um eine datenbankgestützte Koordination, nicht um ein
eigenständiges Raft-Quorum oder ein repliziertes Omnitron-Befehlsprotokoll.

### Autorität und Effekt-Fencing {#authority-and-effect-fencing}

Ein Worker lässt einen verwalteten Stack-Stopp erst zu, nachdem er die Ed25519-Signatur
des Controllers verifiziert und den aktuellen Lease auf dem beschreibbaren PostgreSQL-Primary gelesen hat. Der
signierte Plan bindet den registrierten Cluster und Node, Quellprojekt und -Stack, Owner-Revision,
Anwendungsgenerationen, unveränderliche Container-IDs und den Ablaufzeitpunkt. Der Worker
merkt sich die höchste akzeptierte Epoche in seinem dauerhaften Zustand. Er prüft die Autorität
zwischen dem Herunterfahren der Anwendung, der Stilllegung der Infrastruktur und dem Entfernen der Container erneut.
Ein verlorener Lease kann zu einem teilweisen Stopp führen. Prüfen Sie das Ergebnis je Node und holen Sie einen neuen
Plan vom aktuellen Leader ein, bevor Sie fortfahren. Vor einem Übergang zugelassene Arbeit darf
beendet werden. Ein nicht erreichbarer Node bleibt unbestätigt.

Verwenden Sie `PostgresLeaseStore.withLease` für Effekte innerhalb derselben PostgreSQL-Transaktion.
Das Empfängerprotokoll unterstützt `stack.stop` und `stack.resume-installed`.
Die Wiederherstellung bindet den letzten Node-Stopp, die Anwendungsgenerationen, das beibehaltene Release, die
Startkonfiguration und das Placement an eine neue signierte Operation. Jeder Node prüft den aktiven
Lease, bevor er seinen Owner öffnet und bevor er jeden einzelnen Start anstößt. Ein bereits zugelassener
Start darf über einen Führungswechsel hinweg abgeschlossen werden. Spätere Starts erfordern aktuelle
Autorität. Ein Wiederherstellungsplan hat ein Zulassungsfenster von fünf Minuten. Neue Deployments und die Infrastruktur-Provisionierung benötigen separate
Empfängeradapter. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications). Ein zustandsbehaftetes Failover benötigt zusätzlich
ein vom Datendienst durchgesetztes Fencing. Siehe die [Auslieferungs-Gates](./release-readiness.md).

Der Controller begrenzt die lokale Aktualität bereits **vor** seiner Datenbankanfrage anhand
monotoner Zeit sowie einer Wanduhr-Ablaufsicherung für den Host-Ruhezustand (und prüft
`NodeLease.authorizeRenewal`, bevor ein Lease verlängert wird). Eine verzögerte Antwort
kann keine neue vollständige Lebensdauer starten. Ein Datenbankausfall, eine verpasste Verlängerung oder eine abgelaufene
Bestätigung stuft den Controller zum Follower herab. Ausstehende Anfragen können ihn nach einem
Herunterfahren oder einem vom Operator angeforderten Step-down nicht wiederbeleben.

### Controller oder Worker registrieren {#enroll-a-controller-or-worker}

Wenden Sie die Omnitron-Migration `016_cluster_lease` auf die gemeinsame Autoritätsdatenbank an.
Konfigurieren Sie die Service-Umgebung des Daemons mit `OMNITRON_CLUSTER_DATABASE_URL`.
Geben Sie Controllern `SELECT`, `INSERT` und `UPDATE` auf `titan_database_leases`.
Worker benötigen nur `SELECT`. Remoteverbindungen erfordern `sslmode=verify-full`.
Verwenden Sie eine Datenbank-Failover-Richtlinie, die bestätigte Lease-Schreibvorgänge bewahrt.

Setzen Sie die folgenden Felder in der privaten Datei `$OMNITRON_HOME/config.json` der Instanz.
Verwenden Sie über alle Teilnehmer hinweg dieselbe Cluster-ID und pro Installation eine eindeutige, stabile
Empfänger-ID. Fixieren Sie die passende `nodeId` jedes Ziels in seiner Stack-Topologie. Die Adresse
eines Nodes kann sich unabhängig von der Identität ändern, die eine Zuteilung akzeptiert hat.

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
abdecken. Controller benötigen für die Wahl außerdem eine lokale Fleet-Identität. Die dauerhafte
Registrierung eines Workers weist beim Neustart eine fehlende Konfiguration oder eine abweichende Identität zurück.
Normale Fleets mit nur einem Controller können den standardmäßig deaktivierten Modus verwenden.

## `OmnitronCluster`-RPC-Service {#omnitroncluster-rpc-service}

| Methode | Auth | Wirkung |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin oder Control-Plane-Service | Koordination, Autoritätsgrund, Epoche, beobachteter Leader und Lease-Aktualität |
| `stepDown()` | administrator | Lokal herabstufen, diese Epoche freigeben und ein Lease-Intervall warten, bevor erneut konkurriert wird |
| `isLeader()` | viewer/operator/admin oder Control-Plane-Service | Ob dieser Controller aktuell über eine bestätigte, gültige Zuteilung verfügt |

```bash
omnitron cluster status
omnitron cluster step-down
```

Der Status umfasst `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` sowie
die von diesem Backend unterstützten Empfängeroperationen in `fencedOperations`.
Verwenden Sie in der Automatisierung `omnitron --json cluster status`. `participant` unterscheidet
zwischen Controller, registriertem Worker und eigenständigem Daemon. Worker melden ihre registrierte
Identität. Ein Legacy-Peer ohne den Diagnose-Service liefert eine unbekannte Teilnahme
und einen CLI-Exit-Code ungleich null. Der Recovery-Preflight prüft die Fähigkeiten des Prozess-Owners
und aufbewahrte Nachweise getrennt.
`term` ist eine Dezimal-Epochen-Zeichenkette oder `null`, wenn keine Autorität beobachtet wurde.
Eine abgelaufene Beobachtung hat keine `leaderId`. Das frühere Feld `votedFor` wurde entfernt.
Die CLI meldet dieselbe Autorität und dieselben Gründe, die auch an die Node-Diagnose der Console zurückgegeben werden.

Kann eine Lease-Freigabe nicht bestätigt werden, meldet das Step-down einen Fehler; der lokale
Controller bleibt herabgestuft und der Datenbank-Lease läuft regulär ab. Er behauptet niemals,
dass bereits ein anderer Controller übernommen hat. Das Herunterfahren des Prozesses macht zudem
ausstehende Erwerbs-/Verlängerungsergebnisse ungültig, bevor die Autorität freigegeben wird.

### Upgrade-Grenze {#upgrade-boundary}

Bereiten Sie die additive Schemaerweiterung vor und bewahren Sie ein verifiziertes Rollback-Artefakt auf,
bevor Sie ein Backend ersetzen. Bestehende Master-/Slave-Prozesse benötigen keine aktivierte
Cluster-Koordination. Mischen Sie keine Legacy-Peer-Election-Controller und Lease-Controller
in einer aktivierten Control Plane: Deaktivieren Sie die Legacy-Wahl auf allen
Teilnehmern, bevor Sie den neuen Koordinationsmodus zulassen. Diese Änderung allein
überträgt weder laufende Workloads noch beweist sie, dass ein zustandsbehaftetes Failover sicher ist.

## Konfigurationssynchronisierung — `ConfigSyncService` {#config-sync--configsyncservice}

Der Daemon erstellt einen Konfigurations-Hash-Tracker, wenn der Cluster-Start auf einem Controller erfolgreich ist.
Der Tracker stellt Hilfsfunktionen für Vergleich und Synchronisierung bereit. Eine automatische Verteilung
von Ecosystem-Dateien zwischen Controllern ist nicht in den Daemon-Start verdrahtet. Stellen Sie
geprüfte Deklarationen auf jedem Controller unabhängig bereit.

## `OmnitronFleet`-RPC-Service — Node-Inventar {#omnitronfleet-rpc-service--node-inventory}

Von Clustern zu unterscheiden: Eine Fleet ist eine beliebige Menge registrierter Nodes;
sie benötigt keine Leader Election.

| Methode | Auth | Wirkung |
| ------ | ---- | ------- |
| `listNodes()` | viewer | Alle registrierten Fleet-Nodes |
| `getNode({nodeId})` | viewer | Ein einzelner Node anhand seiner ID |
| `getSummary()` | viewer | Aggregierter Zustand, Zählerstände |
| `registerNode(registration)` | operator | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | operator | Entfernen |
| `setRole({nodeId, role})` | operator | Hochstufen / herabstufen |
| `drainNode({nodeId})` | operator | Eine Endpoint-Placement-Sperre setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | operator | Die Placement-Sperre aufheben, wenn der Node-Heartbeat aktuell ist (`<= 30s`) und `drainRevision` übereinstimmt |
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

`FleetSummary` meldet neben den Online-/Offline-Zählern auch `drainingNodes`. Das Draining setzt eine Zulassungssperre auf exakt diesen Endpoint (`host` ohne Beachtung der Groß-/Kleinschreibung + `port`), sodass neue Placements ihn überspringen, während laufende Workloads online bleiben, bis sie explizit migriert oder gestoppt werden.

### Fleet-Liveness {#fleet-liveness}

Der Master-Scheduler aktualisiert seinen eigenen registrierten Eintrag im konfigurierten Health-Check-Intervall. Remote-Zustand und Konnektivität stammen aus Prüfungen gegen registrierte Nodes und authentifizierten Mesh-Beobachtungen. Ein Aufrufer kann die Liveness eines beliebigen Nodes nicht einfach durch Angabe seiner ID aktualisieren.

Der Schwellenwert für die Offline-Erkennung der Fleet wird durch
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
gesteuert (Standardwert `90_000 ms`).

## `OmnitronNodes` — erweiterte Node-Verwaltung {#omnitronnodes--extended-node-management}

Der Fleet-Service verwaltet die Live-Registry; `OmnitronNodes` hält
das **registrierte Inventar** (deklarierte Nodes, SSH-Zugangsdaten,
Health-Verlauf). Sie überschneiden sich, dienen aber unterschiedlichen Zwecken.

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
- **Linux-Rollout & -Registrierung (Admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` zusammen mit Auslieferungs-,
  Vorschau-, Übergangs- und Benutzerpaar-Operationen (insgesamt 56 öffentliche Methoden).

### Uptime-Balken {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` gibt den
historischen Zustand unterteilt in Zeitsegmente zurück. Die Webanwendung nutzt
dies für die grün/gelb/roten Verfügbarkeitsbalken.

| Parameter | Standardwert (RPC-Methode) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 Min. pro Segment) |

Jedes Segment meldet die Ping-/Omnitron-Uptime als Anteilswert von `0.0–1.0`.
(Der Health-Monitor-Worker des Daemons hält ein längeres
Aufbewahrungsfenster vor — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — diese steuern jedoch die Speicherung der Prüfungen, nicht die
Standard-Fensterung dieser Methode.)

## Zustandssynchronisation — Service `OmnitronSync` {#state-sync--omnitronsync-service}

Der Master-Slave-Replikationsmechanismus. Slaves erfassen lokal Metriken, Logs, Traces und Alarmereignisse. Der Master ruft alle 15 Sekunden Batches über die authentifizierte Netron-Verbindung ab, verarbeitet sie und bestätigt anschließend die akzeptierten, doppelten oder explizit verworfenen IDs. Fehlgeschlagene Einträge bleiben ausstehend.

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?})` | Slave-seitig: ausstehende Daten abrufen, ohne auf die periodische Synchronisation zu warten |
| `ackDrained({ids, receipt?})` | IDs atomar freigeben und ihr Ergebnis als festgeschrieben, verworfen oder nicht verifiziert erfassen |
| `getSyncStatus()` | Gemessene Queue-Größe in Bytes/Alter, dauerhafte Empfangsbestätigungshistorie, lückenloser Fortschritt und erfasste Verluste |

Für vorgehaltene Verlaufsdaten verwenden Sie `readUnverifiedMetrics` und `acknowledgeReconciliation`
über den [Controller-Abgleich](#reconcile-historical-metric-receipts).
Die rein maschinellen Methoden `issueAlertDrill` und `inspectAlertDrill` stellen die
Worker-Seite des [Alarmzustellungs-Drills](./observability.md#alert-drill) bereit.

### Verbindungszugangsdaten {#connection-credentials}

Für registrierte Nodes öffnet der Controller immer einen Xec-SSH-Tunnel zum Daemon und übergibt sein Bearer-Token ausschließlich an den numerischen Loopback-Listener. Ein erreichbarer öffentlicher TCP-Port allein erlaubt nur eine Liveness-Prüfung. Der integrierte Mesh-Dialer stellt für jeden Node ein fünf Minuten gültiges `service_role`-Zugangsmerkmal aus. Er erneuert dieses Zugangsmerkmal auf demselben Netron-Peer 30 Sekunden vor Ablauf und führt dabei gleichzeitige Aufrufe und Heartbeat-Lesevorgänge zusammen. Der SSH-Tunnel und laufende Operationen bleiben bestehen. Der Node prüft die signierte Identität und deren Ablaufzeitpunkt bei jedem Aufruf unabhängig.

Die Erneuerung der Zugangsdaten hat eine Frist von zehn Sekunden. Ein Fehlschlag verhindert das Absenden der wartenden Operation und stellt die Verbindung mit einem neuen Zugangsmerkmal wieder her; eine Anwendungs-Mutation wird dabei nicht erneut ausgeführt. Eine abgelehnte Signatur löscht das zwischengespeicherte Signiergeheimnis des Nodes, während ein Transport-Timeout nicht fälschlicherweise behauptet, das Geheimnis sei ungültig. Der Mesh-Status legt `credentialExpiresAt`, `credentialRefreshedAt` und `lastCredentialError` offen, ohne Zugangsdatenmaterial preiszugeben. CLI und Console unterscheiden eine abgelaufene Identität von einer intakten authentifizierten Verbindung.

Aktualisieren Sie den Master vor den Nodes, wenn Sie den Token-Ablauf pro Aufruf einführen: Ältere Master können die Identität eines zugelassenen Peers nicht erneuern. Ein benutzerdefinierter Dialer kann `refreshCredential` und `expiresAt` bereitstellen; nicht erneuerbare Zugangsdaten erfordern nach Ablauf eine neue Verbindung. Eine einfache unauthentifizierte Verbindung kann die Erreichbarkeit prüfen, aber nicht replizieren.

Die Mesh-Authentifizierung erfordert, dass der entfernte Daemon einen `service_role`-Principal mit begrenzter Gültigkeitsdauer bestätigt. Ein Ping weist lediglich die Erreichbarkeit nach. Das Auslesen einer Release-Version für die Zulassung, das Abfragen einer Outbox und das Absetzen von Befehlen erfordern allesamt den authentifizierten Peer. Wenn mehrere registrierte Node-IDs auf dieselbe Daemon-Adresse verweisen, bleibt diese Adresse für die Steuerung nicht verfügbar, bis die Registrierung eindeutig ist.

Stack-Deployments verwenden denselben registrierten Daemon-Host, Port und dieselbe optionale Node-ID wie das Mesh. Ein Fehler in der Registry oder im Trust-Store stoppt das Deployment vor dem SSH-Versand.

Vergleichen Sie beim SSH-Bootstrap den beobachteten Host-Fingerprint mit einer unabhängig als vertrauenswürdig bestätigten Kopie, bevor Sie ihn freigeben. Die Automatisierung verwendet den registrierten Pin für exakt diesen Host, SSH-Port und Benutzer. Ohne einen Pin erfordert Xec einen vorhandenen passenden Eintrag in der `known_hosts`-Datei des Controller-Kontos. Eine neue Maschine benötigt eine explizite Vertrauensentscheidung, bevor sie Zugangsdaten erhalten kann. [Host-Schlüssel prüfen und freigeben.](./terminal.md#verify-the-host-before-connecting)

### Synchronisationskonfiguration — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Ausgelegt für **Eventual-Consistency**-Replikation:
- Slaves puffern aktivierte Datenkategorien lokal in SQLite WAL mit `synchronous=FULL`. Das konfigurierte Byte-Budget kann die ältesten noch nicht zugestellten Einträge verdrängen; diese Verluste werden protokolliert.
- Der Abruf durch den Master wird nach einer authentifizierten Wiederverbindung fortgesetzt; fehlgeschlagene Einträge bleiben gepuffert.
- Verbindungswiederholungen nutzen exponentielles Backoff; Anwendungsprozesse laufen unabhängig weiter.
- Idempotente Batches — sicher wiederholbar.
- Konfliktlösung: Bei Konfigurationen gewinnt der Zeitstempel des Masters; Slave-Daten sind Append-only.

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

Wenn der Master offline ist, laufen Slave-Anwendungen unabhängig weiter. Die Replikation hält Daten bis zum konfigurierten Pufferbudget vor. Sobald der Master wieder erreichbar ist, fließen ausstehende Daten bei den nachfolgenden Durchläufen ab; der Status bewahrt zudem den Nachweis über eventuelle Verluste.

### Verbindung, Rückstand und Zustellung getrennt auslesen {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` und die Node-Details in der Console verwenden dieselbe Interpretation
über den browser-sicheren Einstiegspunkt `@omnitron-dev/omnitron/sync-reading`:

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

Ein verbundener RPC-Kanal beweist die Erreichbarkeit, nicht die Replikation. Bevor der Master Fortschritt meldet, ist ein aktueller Status erforderlich. Eine leere Queue gilt als abgearbeitet; eine kürzliche Bestätigung bei einer jungen Queue bedeutet, dass sie Schritt hält. Alte ausstehende Daten bedeuten, dass aufgeholt wird, und eine Queue ohne kürzliche Bestätigung liegt zurück. Zeitspannen werden auf dem Quell-Node gemessen, sodass Taktabweichungen zwischen Hosts keine künstliche Verzögerung erzeugen.

Neue Nodes melden exakte UTF-8-Payload-Bytes. `bufferSize` umfasst ausstehende Payloads; `retainedBufferSize` schließt außerdem freigegebene Einträge ein, die auf den Ablauf der Aufbewahrungsfrist warten. Keiner der beiden Werte entspricht der Dateisystemgröße von SQLite, seiner Indizes oder des WAL. Ein durch transaktionale Trigger gepflegtes Singleton in Kombination mit indexierten Zugriffen liefert den Status, ohne bei jeder Abfrage die gesamte Queue zu scannen. Legacy-Schemas verwenden einen gemessenen Fallback.

Das optionale `evidence`-Objekt überdauert einen Daemon-Austausch sowie die normale Aufbewahrungsbereinigung:

| Feld | Bedeutung |
| ---- | --------- |
| `epoch`, `since`, `firstTrackedId` | Geltungsbereich der erfassten Historie; für frühere Daten wird keine Garantie abgeleitet |
| `producedThrough` | Höchste in diesem Puffer lokal erzeugte Sequenznummer |
| `releasedThrough` | Lückenlose Sequenznummer, die nicht mehr aussteht; kann verworfene oder verdrängte Einträge einschließen |
| `committedThrough` | Lückenlose dauerhafte Payload-Empfangsbestätigungen ab `firstTrackedId`; endet an einem ausstehenden, nicht verifizierten oder verlorenen Eintrag |
| `committedRows` | Einträge, die durch einen initialen Datenbank-Commit oder einen späteren payload-gebundenen Abgleich bestätigt wurden |
| `discardedRows` | Dauerhaft abgelehnte Einträge, die nach Erfassung der Ablehnung freigegeben wurden |
| `unverifiedRows` | Freigegebene Einträge ohne dauerhaften Payload-Nachweis |
| `evictedRows` | Nicht zugestellte Einträge, die aufgrund lokaler Pufferlimits entfernt wurden |
| `lastCommittedAt`, `lastLossAt` | Persistierte Zeitstempel für bestätigte Commits und bekannte Verluste |
| `reconciliation` | Nachträgliche `verifiedRows`, `restoredRows`, `lastReconciledAt` sowie Nachweisbereich (`master` oder `source`) |

Ein `unverifiedRows`-Wert von null gilt für diese erfasste Epoche ab `firstTrackedId`.
Ältere gepufferte Zeilen können `syncOutcome = NULL` aufweisen, weil ihr Empfänger vor der
Einführung der Empfangsbestätigungsbuchhaltung betrieben wurde. Dieses Fehlen belegt weder
eine Persistierung noch einen Verlust; diese Einträge liegen außerhalb dieser Abgleichsgrenze
und werden nicht stillschweigend zertifiziert.

Diese Sequenzfelder sind Strings, um die Ganzzahlgenauigkeit zu bewahren. Liegt die Grenze
vor dem ersten erfassten Eintrag, wurde noch keine lückenlose Empfangsbestätigung nachgewiesen.
Zähler gelten für die angegebene Tracking-Epoche. Verluste bleiben selbst dann sichtbar, wenn
die Queue leer wird; ein Neustart oder ein Bereinigungslauf darf sie nicht löschen.

Der Master persistiert das Ergebnis jeder Empfangsbestätigung in derselben Transaktion wie deren Daten.
Eine verlorene Antwort und ein wiederholter Batch behalten dieses Ergebnis bei: Ein zuvor verworfener Eintrag
wird niemals zu einem festgeschriebenen Duplikat. Schlägt das Erfassen einer Ablehnung fehl, belässt die Quelle
diesen Eintrag im Status „ausstehend“. Ab Migration `015_persistent_metrics` werden Metriken in derselben
Transaktion über den PostgreSQL-Adapter von Titan geschrieben. Erfolgreiche Empfangsbestätigungen
belegen daher, dass sowohl der Payload als auch sein Ledger-Eintrag festgeschrieben wurden. Der
ursprüngliche Messzeitpunkt und der authentifizierte Quell-Node bleiben erhalten.

Auf aktualisierten Slave-Daemons schreibt der SQLite-Adapter von Titan die Chart-Historie und die
Replikations-Outbox in einer einzigen Transaktion. Ein fehlgeschlagener Schreibvorgang in die Outbox
macht beides rückgängig; Wiederholungsversuche mit denselben Sample-IDs reihen keine Duplikate ein.
Dies ersetzt das Polling-Watermark, bei dem verzögerte Samples übersprungen werden konnten. Die
Aufbewahrungsbereinigung der Charts entfernt niemals unzugestellte Outbox-Einträge.

Historische `unverifiedRows` werden durch ein Upgrade nicht automatisch hochgestuft. Ein älteres
In-Memory-Ziel hat möglicherweise Werte empfangen, ohne deren ursprüngliche Samples zu persistieren.
Ältere Nodes können sofort neue dauerhafte Empfangsbestätigungen erhalten, benötigen jedoch ein
eigenes Backend-Update, um die atomare lokale Outbox zu nutzen. Pufferlimits und Zähler für bekannte
Verluste gelten weiterhin; siehe [Diagnose der Metrik-Persistenz](./observability.md#metric-persistence-and-confirmation).

### Historische Metrik-Empfangsbestätigungen abgleichen {#reconcile-historical-metric-receipts}

Verwenden Sie `omnitron --json node reconcile <node>`, um vorgehaltene, freigegebene Metrikeinträge
zu prüfen. Fügen Sie `--restore` hinzu, wenn die erkannte Historie repariert werden soll.
Seiten sind durch Eintragsanzahl und Bytes begrenzt, fixieren die Quell-Epoche/Grenze und geben
einen Keyset-Cursor zurück. Die reguläre Erfassung und Replikation laufen unabhängig weiter.

Ein Sample stimmt nur dann überein, wenn Metrikname, Anwendung, Quell-Node, Labels,
ursprünglicher Zeitstempel und Wert übereinstimmen. Neu gesampelte Charts sind keine exakten Quell-Samples.
Die Wiederverwendung einer Identität mit abweichendem Inhalt lässt die Transaktion fehlschlagen. Fehlende Historie
wird über dieselbe stabile Sample-Identität und denselben Titan-PostgreSQL-Adapter wie bei der
regulären Erfassung wiederhergestellt. Das Wiederherstellen eines alten Messpunkts ersetzt nicht den neuesten Gauge-Wert.

Das Journal `sync_reconciliations` des Masters erfasst einen neuen Nachweis vom Typ `present` oder `restored`,
den Payload-Hash, die Sample-Identität, die Quell-Epoche, das ursprüngliche Ledger-Ergebnis,
die Empfangsbestätigungs-ID und den Verifizierungszeitpunkt. Wiederhergestellte Samples, Nachweise und Summenzähler
werden gemeinsam festgeschrieben. Die ursprüngliche Angabe `sync_ingested` bleibt erhalten: Eine heutige Reparatur
beweist nicht, dass der Legacy-Empfänger die Daten bereits bei der ursprünglichen Zustellung festgeschrieben hat.

Auf der Quelle muss der Nachweis mit dem noch vorgehaltenen unveränderlichen Payload und der Epoche übereinstimmen.
Ihr Journal, die Verringerung von `unverifiedRows` und die Erhöhung von `committedRows`
werden in einer einzigen SQLite-WAL/FULL-Transaktion festgeschrieben. Die Bestätigung reserviert den
SQLite-Writer vor dem Lesen des Quell-Snapshots, sodass eine gleichzeitige Live-Erfassung ein
verzögertes Read-to-Write-Upgrade nicht ungültig machen kann. Die ursprünglichen Werte `syncOutcome` und `syncedAt`
bleiben unverändert. Wiederholte Seiten und verlorene Antworten können einen Eintrag nicht doppelt zählen
oder wiederherstellen. Wiederholen Sie nach einem Fehlschlag einfach denselben Cursor; ein Zurücksetzen der Queue oder eine Datenbankwiederherstellung ist nicht
erforderlich. Andere Kategorien, bereinigte Payloads, abgelehnte Einträge, widersprüchliche Inhalte
und eine andere Epoche können über diesen Metrik-Wiederherstellungspfad nicht zertifiziert werden.

Das optionale Journal verfügt über eine eigene prüfsummengesicherte `sync_reconciliation_migrations`-Historie
und nutzt den öffentlichen Omnitron-Migrations-Runner über Titan/Kysera. Es fügt
zwei Tabellen hinzu und lässt die Kern-Registry unverändert. Ein geprüfter, mit demselben
Code gebauter Worker kann einen älteren Node parallel zu dessen laufendem Daemon abgleichen, ohne
die Anwendungseigentümerschaft oder Service-Units zu ändern. Pinnen und verifizieren Sie den Worker, verwenden Sie
die vorhandenen nativen Abhängigkeiten des Nodes und testen Sie zuerst das erneute Öffnen seiner Datenbank mit der
älteren Runtime. Die reguläre CLI nutzt RPC und installiert niemals implizit einen Worker.

Die Wiederherstellung respektiert `monitoring.metrics.historyMaxAge`; bereits festgeschriebene Daten, die nach Ablauf der Aufbewahrungsfrist
fehlen, werden nicht stillschweigend wiederhergestellt. Ein Nachweis dokumentiert einen vergangenen Commit, keine
unbegrenzte Payload-Aufbewahrung oder Replikat-/Backup-Verfügbarkeit. Nachweis-Journale bewahren
Hashes und Identitäten unabhängig von der Chart- und Queue-Aufbewahrung ohne vollständige
Payloads auf. Solange eine ungeklärte historische Lücke oder ein erfasster Verlust besteht, verhält sich die
lückenlose Grenze konservativ und kann auf ihrem bisherigen Stand verbleiben. Sie rückt
über diese Unsicherheit hinaus erst dann vor, wenn alle Lücken geklärt sind und kein bekannter Verlust
mehr besteht. CLI und Console unterscheiden verifizierte/wiederhergestellte Zählerstände von ungeklärter
Historie; ein unlesbares Nachweis-Journal bleibt ein expliziter Diagnosefehler.

### Historie vor Zustellungsquittungen {#history-before-delivery-receipts}

Daten vor `firstTrackedId` besitzen keinen ursprünglichen dauerhaften Zustellungsnachweis. Der reguläre Befehl `node reconcile` bleibt bewusst innerhalb der nachverfolgten Grenze. Ein separates Audit der aufbewahrten Historie kann feststellen, was aktuell vorhanden ist, ohne die ursprünglichen Zusicherungen umzuschreiben oder diese Grenze nach hinten zu verschieben.

Halten Sie bei der Wiederherstellung älterer Historie folgende Reihenfolge ein:

1. Sichern Sie konsistente SQLite-Snapshots auf ihren Ursprungsknoten, bevor die Queue-Aufbewahrung weitere Nachweise entfernt. Inventarisieren Sie ältere Snapshots und PostgreSQL-Backups; schließen Sie Validierungsdatenbanken und synthetische Smoke-Test-Datensätze aus.
2. Prüfen Sie überlappende Quellidentitäten anhand ihres vollständigen Inhalts. Führen Sie wiederholte Snapshots über die ursprüngliche Puffersequenz oder Log-UUID zusammen. Erfassen Sie Quelldatei-Hashes, exakte Zeitgrenzen, Zeilenanzahlen sowie alle fehlenden Sequenzbereiche.
3. Prüfen Sie begrenzte Seiten gegen das Ziel. Eine Metrik muss in ihrem ursprünglichen Namen, Wert, Zeitstempel und ihren normalisierten Labels übereinstimmen. Ein neu abgetasteter Gauge-Wert ist keine Originalmessung. Alte SQLite-Logs speicherten Millisekunden statt ihrer übertragenen Mikrosekunden-Sequenz: Vergleichen Sie mit der gespeicherten Präzision, einschließlich aller strukturierten Felder und der Anzahl gleicher Datensätze.
4. Stellen Sie nur fehlende, berechtigte Datensätze wieder her. `reconcileHistoryPage` nutzt den PostgreSQL-Transaktionsadapter von Titan; Payloads, Seitennachweise und Fortschrittszähler werden gemeinsam mit dauerhaften PostgreSQL-Einstellungen committet. Halten Sie den authentifizierten Transport, die native Runtime sowie Speicher- und Seitenbudgets im geprüften Wartungs-Worker explizit. Der Daemon installiert oder startet einen solchen niemals implizit.
5. Wiederholen Sie nach der Wiederherstellung einen schreibgeschützten Inhaltsvergleich. Bewahren Sie Snapshots und den Audit-Bericht auf, einschließlich aller ungelösten Bereichs- oder Präzisionseinschränkungen.

Rohdateien können zusätzliche Ereignisse liefern, die in Datenbank-Snapshots fehlen. Bewahren Sie die Originaldateien auf ihrem Host auf, einschließlich eines festen Bytebereichs für aktive Dateien. Importieren Sie nur Datensätze mit einem vertrauenswürdigen absoluten Zeitstempel und einer eindeutigen Ereignisidentität. Prüfen Sie vor dem Einfügen sowohl den vollständigen strukturierten Inhalt als auch Zeit und Meldung des vorhandenen Ereignisses: Eine Abweichung bei den Metadaten ist ein explizit ungelöster Fall und keine Erlaubnis, ein Duplikat hinzuzufügen oder die alte Zeile zu überschreiben. Archivieren Sie undatierte Zeilen und unvollständige mehrzeilige Datensätze; die Anzahl physischer Zeilen entspricht nicht der Anzahl verlorener Ereignisse.

Eine Zeit-/Meldungs-Kollision lässt sich nur mit zusätzlichen Identitätsnachweisen auflösen. Beispielsweise können zwei benachbarte Lifecycle-Datensätze innerhalb derselben Millisekunde unterschiedliche `workerId`-Werte nennen. Vergleichen Sie die Originalzeilen, ihre Hashes und alle gespeicherten Felder, bevor Sie sie als zwei separate Ereignisse behandeln. Ein abweichender Metadatenwert allein belegt weder, dass das Ereignis fehlt, noch, dass dasselbe Ereignis transformiert wurde.

Erfassen Sie eine geprüfte Wiederherstellung als neues `HistoryManifest` mit `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (aus `historyGapDigest`), `evidenceDigest` und einer prägnanten `explanation`. Die Referenz muss zu einer bereits verifizierten Quelle auf demselben Knoten und in derselben Kategorie passen, mit einer bekannten positiven Lückenanzahl, die der erwarteten Anzahl der neuen Quelle entspricht. Das ursprüngliche Manifest und die Seitennachweise bleiben unverändert. Unbekannte Anzahlen, geänderte Fingerprints, konkurrierende Wiederherstellungen und abgelaufene Datensätze können eine Lücke nicht schließen. Erst die abschließende Transaktion mit jeder erwarteten Zeile und der korrekten Hash-Kette legt den separaten Wiederherstellungsnachweis offen. Hierbei handelt es sich um geprüfte Wartungsoperationen, nicht um ein neues RPC, das beliebige Auflösungs-Flags akzeptiert.

`sync_history_sources` speichert unveränderliche Manifeste und den Fortschritt; `sync_history_pages` speichert geordnete Seiten-Hashes und Commit-Ergebnisse. Ihre separate, mit Prüfsummen versehene Migrationshistorie nutzt den Omnitron/Titan/Kysera-Runner. Seiten bilden eine Hash-Kette, deren abschließender Digest und Gesamtzeilenanzahl mit dem Quellmanifest übereinstimmen müssen. Bei einer verlorenen Antwort kann dieselbe Seite erneut abgespielt werden; geänderte Daten, eine unterbrochene Kette oder eine widersprüchliche Identität lassen die Transaktion fehlschlagen. Ein teilweiser Import bleibt explizit als teilweise gekennzeichnet. Reguläre Erfassung, Live-Gauges, Quellzähler und die Applikationseigentümerschaft bleiben unberührt.

Prüfen Sie die Abdeckung mit `omnitron node check <node>` oder klappen Sie in der Knotendiagnose der Console **Historie vor Quittungen · Abdeckung und Lücken** auf. Beide lesen dasselbe `history`-DTO: Quellzeitgrenzen, geprüfte/erwartete Zeilen, vorhandene/wiederhergestellte Anzahlen, Verifizierungszeitpunkt, gespeicherte Zeitstempelpräzision und explizite Lücken. Eine wiederhergestellte Lücke zeigt ihre Erklärung, den Verifizierungszeitpunkt und eine separate Quell-ID unter `resolved` an; ungelöste Lücken bleiben sichtbar. Ein verifizierter Quellbereich zertifiziert keine frühere Historie. Eine unbekannte Anzahl fehlender Zeilen bleibt unbekannt; eine leere Queue kann sie nicht zu null machen.

Beachten Sie während der Reparatur die konfigurierte Aufbewahrungsrichtlinie. Die Metrik-Wiederherstellung lehnt Punkte jenseits ihres Historienhorizonts ab. Fehlende Logs außerhalb des gewählten Log-Horizonts werden als `expiredRows` gezählt und verbleiben in den gesicherten Quellarchiven; sie werden nicht erneut eingefügt, nur um sofort wieder bereinigt zu werden. Commit-Nachweise beschreiben ein Audit zu einem bestimmten Zeitpunkt, nicht die dauerhafte Aufbewahrung jedes einzelnen Payloads. Datenbank-Backups können vorhandene Log-UUIDs und deren vollständigen Inhalt unabhängig nachweisen, ohne eine zweite Kopie in der Live-Tabelle anzulegen.

### Reproduzierbare native Node-Bundles {#reproducible-native-node-bundles}

Bereiten Sie native Daemon-Updates neben der laufenden Version vor. Ein Bundle, das `package-lock.json` enthält, wird mit `npm ci --omit=dev` installiert; der Installer lehnt jede Änderung an dieser Lock-Datei ab, bevor das Kandidatenverzeichnis veröffentlicht wird. Ältere Bundles ohne Lock-Datei behalten ihren Installationspfad bei, jedoch sind die Versionen ihrer transitiven Abhängigkeiten nicht eingefroren. Fügen Sie bei der Vorbereitung eines reproduzierbaren Fleet-Rollouts eine Lock-Datei bei und validieren Sie diese.

Installation und Aktivierung sind getrennt. Die Installation verifiziert den Archiv-Hash, installiert in ein neues Parallelverzeichnis, führt die zugehörige CLI aus und protokolliert den resultierenden Abhängigkeitsbaum. Bei der Wiederverwendung dieser Version wird deren vollständige Installationsquittung geprüft. Ein laufendes Release wird dabei nicht an Ort und Stelle repariert. Native Abhängigkeiten müssen für Betriebssystem, Architektur und Node-Runtime des Zielsystems gebaut und getestet werden; eine eingefrorene macOS-Runtime ist kein Linux-Bundle.

Ein Daemon, der noch Applikationsprozesse besitzt, benötigt für ein vollständiges Node-Update einen kontrollierten Neustart. Erfassen Sie zunächst das genaue Inventar der laufenden und gestoppten Applikationen, die Projekt-Boot-Richtlinie, die aktuelle Framework-Version, die Service-Unit, den privaten Zustand sowie die Replikations-Queue. Jede Applikation muss angeben, ob ihre Abhängigkeiten eigenständig sind, oder einen reversiblen Framework-Binding-Vertrag bereitstellen. Verifizieren Sie vor der Wartung auf isolierten Kopien sowohl das Kandidaten-Binding als auch die Wiederherstellung des vorherigen Bindings. Bewahren Sie Applikations-Releases, Zugangsdaten und Daten während eines Rollbacks auf; stellen Sie niemals eine alte Replikationsdatenbank über Einträge hinweg wieder her, die nach dem Backup gesammelt wurden.

Vor der Aktivierung liest Omnitron die auf dem Datenträger abgelegten Bootstrap-Deklarationen zuvor online gewesener Applikationen mit dem isolierten Reader des Kandidaten, der ausführenden Node-Binärdatei, den Preload-Argumenten, dem Arbeitsverzeichnis und der privaten Umgebung. Ein fehlgeschlagener Lesevorgang lehnt den Übergang ab, bevor ein Prozess gestoppt oder eine Abhängigkeit neu gebunden wird; CLI und Console erhalten denselben Upgrade-Fehler. Die Umgebung verbleibt auf dem Node und wird nicht in Inventar- oder Wiederherstellungsquittungen geschrieben. Identische Bootstrap-Pfade werden einmalig geprüft, Offline-Applikationen werden nicht importiert, und klassische Applikationen bleiben durch ihre Binding- und Health-Verträge abgedeckt. Der Lesevorgang hat ein Gesamtzeitlimit von zwei Minuten. Dies validiert den Loader gegen die aktuellen Applikations-Bindings; es ersetzt nicht das Testen der Kandidaten-Bindings auf isolierten Kopien.

Das Einlesen einer Deklaration importiert nicht jedes Worker-Modul. Prüfen Sie vor dem Umschalten einer isolierten oder gepinnten Applikations-Runtime deren vollständigen physischen npm-Abhängigkeitsgraphen sowie Paket-Hashes und native Addons. Eine als `process`, `buffer` oder `events` deklarierte Abhängigkeit ist ein npm-Paket, auch wenn Node ein gleichnamiges Builtin besitzt; ein Manifest, das das Builtin substituiert, kann eine Hash-Prüfung bestehen und dennoch bei einem Import wie `process/` fehlschlagen. Bewahren Sie den Verifier und den Abhängigkeits-Snapshot jeder Registrierung bei ihren Artefakten auf und lehnen Sie unvollständige Snapshots ab, bevor Sie Applikationen stoppen.

Aktualisieren Sie jeweils einen Node nach dem anderen. Prüfen Sie den Zustand, die RPC-Authentifizierung und den Replikationsfortschritt jeder zuvor laufenden Applikation, bevor Sie zum nächsten Node übergehen. Ein laufender Daemon allein erfüllt diese Prüfung nicht. Der [Backend-Handoff-Workflow](./backend-handoff.md) wird erst nach einem separat vorbereiteten Übergang auf einen residenten Eigentümer verfügbar; ein reguläres Bundle-Upgrade ändert weder stillschweigend die Prozesseigentümerschaft noch das Systemkonto.

### Rolling Upgrades und Datenbankaustausch {#rolling-upgrades-and-database-replacement}

Aktualisieren Sie den Master und die Nodes unabhängig voneinander. Neue Master fügen eine versionierte Quittung mit `committedIds` und `discardedIds` an; alte Nodes ignorieren das zusätzliche Feld. Neue Nodes akzeptieren weiterhin alte Bestätigungen und erfassen sie als unverifiziert. Ein Worker, der nur an einen benutzerdefinierten Empfänger pusht, muss vor dem Upgrade seines Controllers authentifiziertes Pull unterstützen. Prüfen Sie vor dem Fortsetzen des Rollouts, ob ein aktueller Mesh-Status und eine neue Quittung vorliegen.

Bestehende ausstehende IDs bleiben während der SQLite-Migration unverändert. Neu angehängte Einträge verwenden bei der Übertragung eine persistente zufällige Puffer-Epoche und Sequenz. Eine neue lokale Datenbank kann daher im Master-Ledger nicht mit den IDs der vorherigen Datenbank kollidieren. Eine Quittung aus einer anderen Epoche wird abgelehnt. Das Wiederherstellen eines Datenbank-Snapshots ist nicht gleichbedeutend mit dem Erstellen einer neuen Datenbank: Stellen Sie den gesamten Zustand gemeinsam wieder her und stimmen Sie das Replay mit dem Master ab. Kopieren Sie keine Tabellen und setzen Sie Sequenzen nicht manuell zurück.

SQLite-Nachweise nutzen den öffentlichen Omnitron-Migrations-Runner auf Basis von Titan und Kysera. Schemaänderungen und Migrationshistorie werden gemeinsam committet. Die Migration ist additiv und besitzt keinen destruktiven automatischen Rollback. Ältere Master können neue Node-Batches bestätigen, ihre Quittungen bleiben jedoch unverifiziert. Sobald ein Node beginnt, epochenqualifizierte IDs auszugeben, erfordert ein Downgrade seines Binaries einen expliziten Kompatibilitätsplan: Ein älterer Producer würde zu numerischen IDs zurückkehren und könnte einen ausstehenden Eintrag unter einem anderen Ledger-Schlüssel erneut senden. Backend-Kompatibilitätsprüfungen decken sowohl die Migrations-Registries des Masters als auch die der lokalen Nodes ab. Die Master-Migration `014_replication_receipts` markiert historische Ergebnisse als unverifiziert, da frühere Verwerfungen nicht zuverlässig abgeleitet werden können. Das Deduplizierungs-Ledger besitzt ein Aufbewahrungsfenster; es ist kein unbegrenztes Exactly-once-Archiv.

## Ein Linux-Systemupdate ausliefern {#linux-system-delivery}

Ein registrierter Linux-Host kann einen qualifizierten Operator und einen Host-Plan empfangen, während seine aktuellen Dienste weiterlaufen. Behandeln Sie Auslieferung und Aktivierung als getrennte Freigaben. Verwenden Sie ein Administratorkonto und bewahren Sie die ursprünglichen Postfach-IDs, Manifest-Digests und Reviews für jeden Host auf.

| Phase | Befehl | Aufzubewahrende Nachweise |
| --- | --- | --- |
| Host identifizieren | `omnitron fleet rollout delivery-recipient <node>` | Gepinnte administrative Registrierung. Dies liest den Controller-Datensatz, ohne den Node zu kontaktieren. |
| Receiver-Archiv zulassen | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokales Katalog-Review des ursprünglichen Archivs und unabhängiger Qualifizierungsnachweis. |
| Receiver binden | `omnitron fleet rollout import-receiver <binding>` | Lokale Postfach-ID und Manifest für den ausgewählten Empfänger. |
| Receiver installieren | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` gibt einen Digest zurück. `install` und `inspect` erfordern diesen Digest und das ursprüngliche Manifest. Volume-Budgets vor der Übertragung und nach dem Entpacken reservieren `runtimeReserveBytes` (1/64 der Kapazität, 1–8 GiB) zuzüglich Archiv, Verifier, Quelle, Kopie und Rundung auf `/root` und `/root/.omnitron-maintenance/runtime/releases` (sofern vollständige Volume-Messwerte vorliegen, hängen Defizit-Ablehnungen die exakten fehlenden Bytes pro Rolle an). Bestätigte Reserve-Ablehnungen vor dem Kopieren zeichnen `runtime-copy-refused` (`copy-refused.json`, Audit `refused-before-copy`) auf; ein leerer Slot mit unbekanntem Ergebnis zeichnet `passive-receiver-vacancy` (`replayAuthorized: false`) auf. Verwenden Sie `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` mit einem unabhängigen installierten Inspector, um einen ungeklärten passiven Receiver abzuschließen, ohne die ursprüngliche Installation erneut abzuspielen. Das Stilllegen eines passiven Receiver-Uploads zeichnet eine dauerhafte Quittung `upload-retired.json` auf, sodass nachfolgendes Katalog-Staging `verify-tree` nur auf stillgelegten Slots ausführt, bevor es auf die reguläre Katalogübertragung zurückfällt. Die Installation lässt die Runtime-Auswahl unverändert. |
| Operator oder Plan importieren | `omnitron fleet rollout delivery-import <binding>` | Ein separates lokales Postfach und Manifest für jede Auslieferung. |
| Eingaben ausliefern | `omnitron fleet rollout delivery <operation> <inboxId>` | Bewahren Sie den Empfänger-Digest aus `review` auf. Verwenden Sie ihn für `operator` oder `plan` sowie für spätere `inbox-status`- oder `inspect`-Aufrufe. Das Kernel-Katalog-Staging (`stageCatalogRuntime`) verwendet die beibehaltene `runtime.tgz` eines verifizierten passiven Receivers über stdin erneut, ohne identische Bytes erneut hochzuladen. |
| Wechsel prüfen | `omnitron fleet rollout system-transition prepare <inboxId>` | Verwenden Sie das **Plan**-Postfach, dessen Manifest, das Empfänger-Review und die native Auswahl-Revision. Prüfen Sie die zurückgegebenen Stacks sowie die Anwendungs- und Container-Anzahlen vor der Freigabe. |
| Direkten Wechsel beobachten, versiegeln oder neu validieren | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` validiert beibehaltene Runtime-Vorschauen und den gespeicherten Rollback-Boot (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` liefert im Fehlerfall eine einzelne begrenzte Diagnose `refusal-<hostReview>-<uuid>.json`, ohne prepare zu wiederholen; `observe-external --review <sha256>` gleicht eine unabhängig abgeschlossene direkte Installation auf einem noch nicht versuchten Schema-5-Plan anhand des vom Host akzeptierten Quittungs-Digests aus `runtime update status --journal` ab; `system-seal` (oder `xec update seal-deploy`) versiegelt eine unbestätigte direkte Vorbereitung über einen unabhängigen verifizierten Operator, ohne einen Austausch zu starten; `system-revalidate` (oder `xec update revalidate-deploy`) erneuert eine versiegelte Preserved-Stack-Startauswahl einmalig über einen unabhängigen Erneuerungs-Operator mit dauerhaften Versuchs-/Bestätigungs-/Verifizierungseinträgen (`node.system-transition.revalidate.<op>`). |
| Linux-User-Manager-Paar | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Schreibgeschützte Registrierung (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), Platzieren eines qualifizierten User-Manager-Operator-Archivs (`xec host-operator --user-pair`), Beobachten und Ausliefern eines `userDeploymentPolicy`-Schema-1-Plans sowie Ausführen oder Beobachten des freigegebenen residenten User-Pair-Befehls (`xec update deploy <policy>` mit `kind: 'user'`). |

Dies sind Befehlsnamen. Verwenden Sie `--help` der gepinnten CLI für die erforderlichen Eingaben. Nur `apply` des Übergangs kann den geprüften Wechsel anfordern. Sowohl `apply` als auch `recover` erfordern zusätzlich zum Empfänger-Digest in `--recipient-review` den ursprünglichen Vorbereitungs-Digest in `--review`.

### Einen leeren Linux-Host als residenten Slave in Betrieb nehmen {#commission-empty-linux-slave}

Für einen sauberen **Debian- oder Ubuntu-x86-64**-systemd-Host mit einem registrierten `root`-SSH-Endpunkt (gepinnter Host-Key und Basis-Lease-Werkzeuge `flock`, `timeout`, `sync` — kein Node, globales npm oder Projekt-Checkout erforderlich) können Sie die verifizierte Linux-x64-`v24.10.0`-Distribution einmalig auf dem Controller veröffentlichen und über [Console → Nodes](./console.md#nodes) installieren:

1. Qualifizieren und veröffentlichen Sie auf dem Controller (ausgeführt unter der Node-Version eines unabhängig verifizierten nativen SDK unter `$OMNITRON_HOME/runtime/releases/<readerArtifact>`, mit dem gepinnten `@xec-sh/linux-fs`-`0.13.10`-Tarball) genau dieses Release nach `$OMNITRON_HOME/initial-node-catalog/<artifact>` (`inventory.json` und `verify-tree` mit Modus `0600` in einem `0700`-Verzeichnis; gibt `activationAuthorized: false` zurück und kontaktiert niemals ein Ziel):

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. Öffnen Sie **Console → Nodes → Install Omnitron** auf dem registrierten Node und bestätigen Sie. Unter einer verlängerbaren Xec-Deployment-Lease prüft der Controller Betriebssystem/Architektur/systemd/Speicherreserve sowie die Abwesenheit früherer Omnitron-Units, installiert fehlende Basispakete über `apt-get`, erstellt das gesperrte Konto `omnitron` mit dem `0700`-Home-Verzeichnis `/var/lib/omnitron-node` und systemd-Linger, überträgt und verifiziert die Runtime über `bootstrapReceiver`, führt die unten stehende 3-stufige initiale System-Pair-Sequenz aus, bestätigt alle drei Rollen-PIDs (`ownerPid`, `guardianPid`, `backendPid`) sowie den Daemon-Zustand, registriert `/root/.omnitron/bin/node` und `config.json` für verwaltete Updates, aktiviert `omnitron-owner.service` und `omnitron-daemon.service` für den Neustart und bereinigt das temporäre Staging, während der Verifier erhalten bleibt.

Falls Rootless Docker bereits für das Dienstkonto läuft (`/run/user/<uid>/docker.sock`), pinnt die erste Systemvorbereitung dessen verifizierten `DOCKER_HOST` im privaten Supervisionsdatensatz; falls auf einem unberührten initialen Slave ohne Workloads überhaupt kein Docker installiert ist, meldet [`DockerHealthIndicator`](./observability.md#dockerhealthindicator) den Zustand `healthy` (`source: 'not-required'`), bis Docker oder ein Workload eingeführt wird.

Wenn Sie einen leeren Linux-Host manuell in Betrieb nehmen (wobei sowohl der System- als auch der Benutzer-systemd-Manager `omnitron-owner.service` und `omnitron-daemon.service` als nicht vorhanden melden), führen Sie die drei getrennten Schritte direkt aus:

1. Prüfen und schreiben Sie unter dem dedizierten Nicht-Root-Dienstkonto (mit `OMNITRON_HOME` gleich seinem `~/.omnitron`) ausschließlich die residente Slave-Richtlinie (`config.json` mit `executionHost.enabled: true`, verfolgt durch `runtime/initial-slave.json`): `omnitron --json service initialize-system-slave --check`, gefolgt von `omnitron --json service initialize-system-slave <review>`.
2. Bereiten Sie unter demselben dedizierten Konto die System-Units mit `omnitron service install --scope system --prepare` vor und veröffentlichen Sie anschließend den ersten privaten Supervisionsdatensatz (`supervision.json` und `execution/`, verfolgt durch `runtime/initial-supervision.json`): `omnitron --json service publish-initial-system-plan --check`, gefolgt von `omnitron --json service publish-initial-system-plan <review>`.
3. Als Host-Administrator (`root`, unter Verwendung einer unabhängigen verifizierten Runtime in einer sauberen Umgebung mit `HOME=/root` und ohne `OMNITRON_HOME`, `NODE_OPTIONS` oder `NODE_PATH`) prüfen, installieren oder beobachten Sie das gestoppte `/etc/systemd/system`-Unit-Paar (schreibt Markierungen unter `/var/lib/omnitron-system-pair` und beendet sich bei `partial` mit Exit-Code `1`): `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Für den unbeaufsichtigten direkten Kalt-Austausch A→C aller drei Rollen unter Linux-systemd (einschließlich systemd 249, unter Verwendung literaler `systemd-run`-Argumente) verwenden Sie `xec update deploy <policy>` oder `xec update host-auto <policy>`, wenn Kandidat C `directPairRestartProtocol: 1` ankündigt (qualifiziert auf Node `22.23.4` oder `24.10.0` mit zwei aufeinanderfolgenden nativen Build-Quittungen `[A, C]`, wobei ein automatisches Rollback nach 3 fehlerhaften Prüfungen über mindestens 30 s geprobt wird). `xec update deploy` persistiert `acceptedUnits` (SHA-256-Fingerprints der Owner-/Guardian-Units) in `operation.json` für die nächste Policy-Registrierung, unterstützt `releaseTrees` in der Policy zur Überprüfung genehmigter Anwendungsbaum-Verschiebungen vor dem Staging, bei der Abnahme und beim Rollback und bereinigt nach dauerhafter Abnahme nur verifizierte doppelte `runtime.tgz`-Dateien im Postfach (während reguläre Nachfolge-Receiver-Installationen mit `receiverRetentionProtocol: 1` unter einer Lease nur das doppelte `source/` und `runtime.tgz` des vorherigen Uploads stilllegen, sofern ausreichend RPC-Budget verbleibt – niemals bei `inspect` – und der Controller nach bestätigten Linux-Kalt-Updates im System- oder Benutzerbereich automatisch aufeinanderfolgende akzeptierte Rollout-Kanten ableitet und eine separate Aufbewahrungs-Lease versendet — `service system-transition retire --retention <hex>` oder `service user-pair-retention --request <hex>` —, die alle vier lokalen SQLite-Stores, aktiven Prozesse sowie aktuellen/Rollback-/Bootstrap-Artefakte verifiziert, bevor die abgelöste Runtime ausgehängt, entfernt und `node.runtime.retention` auditiert wird). Prüfen Sie vor der Übertragung großer Artefakte den belegten Speicherplatz auf dem Host mit `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` (erzeugt eine schreibgeschützte Pipeline, die den SSH-Pin prüft, bevor begrenztes GNU `du` mit Idle-Priorität oder mit `--tree capacity` die `df`-Kapazität/Inodes für `/` und `/home` ausgeführt wird). Bei Linux-User-Manager-Hosts (`kind: 'user'`) prüfen Sie den registrierten Host schreibgeschützt mit `omnitron --json fleet rollout user-enrollment <file>`, registrieren das verifizierte Operator-Archiv unter `$OMNITRON_HOME/user-pair-operators/<review>` mit `xec host-operator <commit> ... --user-pair [--native-archive <file>]` und führen `xec update deploy <policy>` aus für ein Single-Review-Backend-Staging, Release-/Empfänger-gepinntes Gateway-Hold/Verify/Release (`omnitron stack maintenance --user-hold <hex>`), die residente User-Pair-Übergabe (`verifyManagedBoot`) sowie die Stilllegung nach der Abnahme von höchstens einer unveröffentlichten `.install-<token>`-Kopie eines zuvor stillgelegten, nicht mehr aktiven Installers. Verwenden Sie `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`, um Archiv-Downloads von Reader-Locks gegen eine geprüfte `NATIVE.json` zu trennen oder ein privates verifiziertes GitHub-Actions-ZIP wiederzuverwenden, `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`, um eine unbestätigte direkte Vorbereitung zu versiegeln, ohne sie erneut abzuspielen, `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`, um eine versiegelte Preserved-Stack-Startauswahl einmalig über einen unabhängigen Erneuerungs-Operator zu erneuern, `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`, um einen veralteten `pending: 'prepare'`-Eintrag im lokalen Journal nach einer akzeptierten direkten Installation oder verifizierten historischen Verschiebung stillzulegen (niemals bei einem unsicheren Apply), und `xec host-client`, um einen `0700`-Launcher zu erzeugen, der über `runuser` die Root-Rechte für die ausgewählte CLI des Dienstkontos abgibt.

**Wenn eine Antwort verloren geht**, behalten Sie dasselbe Postfach bei. Verwenden Sie bei einer Receiver-Installation `receiver inspect`. Vergleichen Sie bei einer passiven Auslieferung `delivery inbox-status` mit `delivery inspect`. Prüfen Sie bei einem Übergang `system-transition status` / `observe` sowie die ursprünglichen Instanz- und Operator-Quittungen, bevor Sie eine Wiederherstellung in Betracht ziehen. Das Senden einer weiteren Apply-Anfrage kann einen bereits laufenden Wechsel unterbrechen.

### Wo der Host übernimmt {#linux-host-operations}

Auf dem Empfänger prüft `omnitron service system-delivery` den registrierten
Endpunkt, das Konto und die physische Instanz vor dem Empfang von Dateien;
`omnitron service receiver-completion` und `omnitron service receiver-retention`
übernehmen den passiven Empfängerabschluss und die Bereinigung früherer Uploads;
`omnitron service system-preview` liest sowohl beibehaltene Runtime-Vorschauen als auch gespeicherte
Rollback-Boot-Prüfungen unter dem Dienstkonto; und
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` mit `--retention <hex>`) überwacht einen geprüften
systemd-Paarübergang (wobei das versteckte `omnitron service system-seal`
unbestätigte direkte Vorbereitungen versiegelt und das versteckte `omnitron service system-revalidate`
eine versiegelte Startauswahl für erhaltene Stacks einmalig erneuert). Für die Inbetriebnahme leerer Hosts
führt das dedizierte Konto `initialize-system-slave` und
`publish-initial-system-plan` aus, und der Root-Administrator führt
`system-pair-initial` aus. Für Linux-User-Manager-Hosts übernehmen
`omnitron service user-enrollment` (schreibgeschützt), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
der versteckte Worker `omnitron service user-pair-maintenance` und der versteckte
Worker `omnitron service user-pair-retention` die schreibgeschützte Registrierung,
Lease-basierte Operator-Platzierung, Plan-Bindung, Gateway-Holds, einmalige Ausführung und
Ausmusterung abgelöster Runtimes. Ein hostseitiger Abgleich kann einen unterbrochenen Vorgang untersuchen.
Der Vorwärtsstart nach einem externen Austausch erfordert einen separaten `review-forward`-Digest.
`omnitron service system-transition-worker` ist ein versteckter Worker, der
von der Übergangsmaschinerie gestartet wird. Rufen Sie ihn nicht manuell auf.

Siehe den [Leitfaden für Host-Upgrades 0.4.51](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md),
den [Leitfaden zum Empfängerabschluss](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md),
den [Deployment-Leitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md) und
den [Leitfaden zur Cluster-Kapazität](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md)
für Qualifizierungseingaben, Zulassungsbedingungen, Replikat-Kapazitätsrichtlinien und Wiederherstellungsverfahren.

### Cluster-Kapazität und rollierende Zulassung {#cluster-capacity-and-rolling-admission}

Deklarieren Sie optional `capacity` (`StackCapacity`) für einen Stack in `omnitron.config.ts`, um
erforderliche Replikate (`serving + reserveNodes` aus Spitzenverbindungen, maximalen
Anfragen pro Sekunde und Headroom) sowie optionale minimale Host-Kosten zu berechnen. Rollierende Cluster-Deployments
pausieren automatisch, wenn weniger als `required - 1` andere bereite Hosts
(mit Beobachtungen `<= 30s` alt) verbleiben, priorisieren den Migrations-Eigentümer gefolgt von
bestätigten leeren oder gestoppten Slots und legen die stackweite Redis-Datenbankzuweisung vor
der knotenweisen Auswahl fest. Prüfen und bereiten Sie Erweiterungen mit
`omnitron topology capacity <project> <stack> [--draft]` vor.

## Multi-Region-Muster {#multi-region-patterns}

Verwenden Sie pro unabhängiger Region eine eigene Cluster-ID und Autoritätsdatenbank. Eine
einzelne regionsübergreifende Control Plane erfordert, dass jeder Teilnehmer denselben
beschreibbaren Primary innerhalb seines Lease-Budgets erreicht. Unabhängig verwaltete Knoten können
Fleet-Inventar und -Replikation nutzen, ohne einem Cluster beizutreten.

## Verbindungsverlust und Datenbank-Failover {#connectivity-loss-and-database-failover}

Ein partitionierter Controller verliert seine nutzbare Autorität, wenn die Verlängerung fehlschlägt oder die
lokale Frist abläuft. Ein Worker, der den autoritativen Primary nicht lesen kann,
lehnt einen neuen Stop-Effekt ab. Ein lesbares Standby kann keinen Stop autorisieren.
Vergleichen Sie nach einer Datenbankwiederherstellung die wiederhergestellte Lease-Historie mit den von
Empfängern akzeptierten Epochen. Eine ältere Epoche oder eine widersprüchliche Inkarnation in derselben
Epoche erfordert einen Abgleich. Behalten Sie die bestehenden Anwendungseigentümer bei und prüfen Sie
die Knotenquittungen, bevor Sie einen Teilvorgang erneut versuchen.

## Betrieb {#operations}

| Ziel | Befehl |
| ---- | ------ |
| Cluster-Status prüfen | `omnitron cluster status` |
| Aktuelle Führungsrolle abgeben (Administrator) | `omnitron cluster step-down` |
| Knoten registrieren | `omnitron node add --name N --host H ...` |
| Alle Knoten prüfen | `omnitron node check` |
| Fleet-Mitglieder & Holds auflisten | `omnitron fleet list` |
| Platzierungs-Hold setzen (Drain) | `omnitron fleet drain <member-id> [--apply]` |
| Gedraintes Mitglied fortsetzen | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Gedraintes Offline-Mitglied freigeben (Admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Konnektivität pro Knoten | `omnitron node check <id>` |
| Übung zur Alarmzustellung | `omnitron node alert-drill <node> [--reconnect]` |
| Worker-Metriken abgleichen | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Fleet-Status | `omnitron fleet status` |
| Fleet-Zustand | `omnitron fleet health` |
| Fleet-Metriken | `omnitron fleet metrics` |

## Anti-Patterns {#anti-patterns}

- **Einen beobachteten Leader als Autorisierung für einen späteren Effekt behandeln.** Verlangen Sie
  eine aktuelle Epoche bei der Datenbanktransaktion oder beim entfernten Empfänger.
- **Unabhängige Datenbanken für Controller in einem Koordinations-Namespace.** Alle
  Anwärter müssen eine einzige beschreibbare Autorität nutzen, deren Wiederherstellung Epochen erhält.
- **Legacy-Peer-Voting mit PostgreSQL-Leases mischen.** Überführen Sie alle aktivierten
  Teilnehmer über einen geprüften Plan, bevor Sie koordinierte Arbeit zulassen.
- **Abgelaufene Lease-Zeilen löschen.** Dies setzt Fencing-Epochen zurück; geben Sie die Eigentümerschaft frei,
  ohne deren Historie zu löschen.
- **Unbegrenzte Pool-/Lock-Wartezeiten.** Konfigurieren Sie endliche Fristen für die Pool-Akquisition;
  Lease-Operationen begrenzen SQL-Anweisungen und Lock-Wartezeiten bereits.
- **`OmnitronSync` als Low-Latency-RPC behandeln.** Es handelt sich um Batch-Replikation
  mit einer nominalen Master-Pull-Kadenz von 15 s. Für Echtzeit-Koordination
  über Daemons hinweg verwenden Sie direktes RPC an den jeweiligen
  Dienst.
- **Die `data/daemon-state.db` eines Slaves bearbeiten und eine Propagierung erwarten.**
  Slaves sind der Master-Konfiguration nachgelagert. Änderungen werden bei der
  nächsten Synchronisierung überschrieben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md#cluster-subsystem) — wo sich
  Cluster einfügt
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Services-Referenz](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — Cluster-Konfigurationsfelder
