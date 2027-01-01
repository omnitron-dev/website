---
sidebar_position: 9
id: "de/omnitron/cluster"
slug: "/de/docs/omnitron/cluster"
title: "Cluster und Fleet"
description: "Multi-Node-Omnitron — Leader-Wahl, Zustandsreplikation und Fleet-Operationen."
locale: "de"
canonicalId: "omnitron/cluster"
canonicalSha256: "7015b3c2646ca7d8"
---

# Cluster und Fleet {#cluster-fleet}

Wenn Sie Omnitron auf mehr als einem Node betreiben, übernehmen zwei Subsysteme
die Koordination: **Cluster** (Leader-Election, Control-Plane-Konsistenz)
und **Fleet** (Node-Inventar, node-übergreifende Abfragen).

Diese Seite behandelt beide Subsysteme. Betreiber von Einzel-Nodes können diesen Abschnitt überspringen — nichts davon wird ohne `cluster.enabled: true` oder registrierte Fleet-Nodes ausgeführt.

Verifiziert gegen `apps/omnitron/src/cluster/` und
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Eine visuelle Einführung in Owner, Guardian, Node-Topologie und die Terminologie der Console finden Sie im [Architektur-Leitfaden](./architecture.md).

## Zwei Rollen, zwei Ebenen {#two-roles-two-layers}

| Ebene | Konzept | Service-ID |
| ----- | ------- | ---------- |
| Cluster | Leader / Follower innerhalb einer kleinen Gruppe von Daemons | `OmnitronCluster` |
| Fleet | Node-Inventar, node-übergreifende Fleet-Operationen | `OmnitronFleet`, `OmnitronNodes` |
| State-Sync | Batch-Replikation von Daemon zu Daemon | `OmnitronSync` |

Ein Daemon in `role: master` bildet die Control Plane. Ein Daemon in
`role: slave` läuft autonom und synchronisiert sich über `OmnitronSync` zurück
mit dem Master. Die optionale Cluster-Koordination beobachtet den aktuellen
Datenbank-Lease-Inhaber über `OmnitronCluster`; sie überträgt die Anwendungs-Ownership
nicht automatisch.

## Wann welche Option verwenden {#when-to-use-what}

| Setup | Empfohlene Option |
| ----- | ----------------- |
| Einzelner Rechner, keine Hochverfügbarkeit erforderlich | Keines von beiden — Standard `role: master`, kein Cluster |
| Mehrere Rechner, kein Leader-Konzept (jeder Daemon unabhängig) | Fleet — Nodes registrieren und node-übergreifend abfragen |
| Mehrere Controller mit gemeinsamer Autoritätsbeobachtung | Optionale PostgreSQL-Lease-Koordination; externe Effekte erfordern weiterhin Recipient-Fencing |
| Multi-Region mit autonomen Edge-Nodes, die mit einem zentralen Master synchronisieren | Fleet + Master-Slave-Rollenmuster (kein Cluster nötig) |

## PostgreSQL-autoritative Koordination {#postgresql-authoritative-coordination}

`LeaderElection` verwendet jetzt den optionalen Provider
`@omnitron-dev/titan-database/coordination`. Eine Zeile in
`titan_database_leases` speichert die Controller-Identität, eine neue Inkarnation für
jede Prozesslebensdauer, eine persistente Dezimal-Epoche sowie die von PostgreSQL gemessene Ablaufzeit.
Die Migration `016_cluster_lease` legt diese Tabelle über die Migrationsfassade von Omnitron an.
Der Provider erstellt beim Start keine Tabellen.

Dies ersetzt die frühere Peer-Election-Implementierung. `requestVote` und
`leaderHeartbeat` sind keine RPC-Methoden mehr. Ein Remote-Aufrufer kann sich nicht selbst
als Leader ausrufen, einen Term ändern oder Wahlen unterdrücken. Alle verbleibenden Cluster-RPC-Methoden
erfordern eine authentifizierte Autorität.

Erwerb und Verlängerung werden synchron committet. Wettbewerber serialisieren sich über
dieselbe Datenbankzeile; beim Freigeben eines Leases bleibt die Epoche erhalten, anstatt gelöscht zu werden.
Ein neuer Owner erhält eine höhere Epoche. Eine abgelaufene Zuteilung kann nicht verlängert werden, und ein alter
Owner kann das Lease seines Nachfolgers nicht freigeben. Dezimal-Strings bewahren Epochen auch oberhalb
des sicheren Integer-Bereichs von JavaScript.

PostgreSQL stellt [konfliktbewusstes Einfügen](https://www.postgresql.org/docs/current/sql-insert.html),
[Zeilensperren](https://www.postgresql.org/docs/current/explicit-locking.html) und
[die Datenbankuhr](https://www.postgresql.org/docs/current/functions-datetime.html) bereit.
Alle Wettbewerber müssen dieselbe beschreibbare Datenbank verwenden. Ihre Recovery-/Failover-Richtlinie
muss committete Epochen bewahren. Hierbei handelt es sich um datenbankgestützte Koordination, nicht um ein
eigenständiges Raft-Quorum oder ein repliziertes Omnitron-Befehlsprotokoll.

### Autorität und Effect-Fencing {#authority-and-effect-fencing}

Ein Worker lässt einen verwalteten Stack-Stopp erst zu, nachdem er die Ed25519-Signatur des Controllers
geprüft und das aktuelle Lease auf dem beschreibbaren PostgreSQL-Primary gelesen hat. Der
signierte Plan bindet das registrierte Cluster und den Node, das Quellprojekt und den Stack, die Owner-Revision,
die Anwendungsgenerationen, unveränderliche Container-IDs sowie das Ablaufdatum. Der Worker
speichert die höchste akzeptierte Epoche in seinem persistenten Zustand. Zwischen dem Herunterfahren
der Anwendung, dem Abbau der Infrastruktur und dem Entfernen der Container prüft er die Autorität
erneut. Ein verlorenes Lease kann zu einem teilweisen Stopp führen. Prüfen Sie das Ergebnis pro Node und
holen Sie vor dem Fortfahren einen neuen Plan vom aktuellen Leader ein. Bereits vor einem Wechsel
zugelassene Aufgaben dürfen noch abgeschlossen werden. Ein nicht erreichbarer Node bleibt unbestätigt.

Verwenden Sie `PostgresLeaseStore.withLease` für Effekte innerhalb derselben PostgreSQL-Transaktion.
Das Recipient-Protokoll unterstützt `stack.stop` und `stack.resume-installed`.
Die Wiederherstellung bindet den letzten Node-Stopp, die Anwendungsgenerationen, das beibehaltene Release, die Startkonfiguration
und das Placement an eine neue signierte Operation. Jeder Node prüft das aktive Lease, bevor er seinen Owner öffnet
und bevor er jeden Start auslöst. Ein bereits zugelassener Start darf über einen Führungswechsel hinweg abgeschlossen werden.
Spätere Starts erfordern aktuelle Autorität. Ein Wiederherstellungsplan hat ein Zulassungsfenster von fünf Minuten. Neue Deployments und die Infrastruktur-Provisionierung erfordern separate Recipient-Adapter. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications). Zustandsbehaftetes Failover erfordert zusätzlich ein vom Datendienst durchgesetztes Fencing. Siehe die [Delivery-Gates](./release-readiness.md).

Der Controller begrenzt die lokale Aktualität bereits **vor** seiner Datenbankanfrage anhand
monotoner Zeit und einer Wall-Clock-Ablaufprüfung für den Ruhezustand des Hosts. Eine verzögerte Antwort
kann keine neue volle Laufzeit starten. Ein Datenbankfehler, eine fehlgeschlagene Verlängerung oder eine abgelaufene
Bestätigung macht den Controller zum Follower. Ausstehende Anfragen können ihn nach einem Herunterfahren
oder einem vom Operator angeforderten Step-down nicht wiederbeleben.

### Controller oder Worker registrieren {#enroll-a-controller-or-worker}

Wenden Sie die Omnitron-Migration `016_cluster_lease` auf die gemeinsame Autoritätsdatenbank an.
Konfigurieren Sie die Umgebung des Daemon-Dienstes mit `OMNITRON_CLUSTER_DATABASE_URL`.
Gewähren Sie Controllern `SELECT`, `INSERT` und `UPDATE` auf `titan_database_leases`.
Worker benötigen nur `SELECT`. Remote-Verbindungen erfordern `sslmode=verify-full`.
Verwenden Sie eine Datenbank-Failover-Richtlinie, die bestätigte Lease-Schreibvorgänge bewahrt.

Setzen Sie die folgenden Felder in der privaten `$OMNITRON_HOME/config.json` der Instanz.
Verwenden Sie bei allen Teilnehmern dieselbe Cluster-ID und pro Installation eine eindeutige, stabile Recipient-ID.
Fixieren Sie die passende `nodeId` jedes Ziels in seiner Stack-Topologie. Die Adresse eines Nodes
kann sich unabhängig von der Identität ändern, die eine Zuweisung angenommen hat.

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

Die beiden Timing-Felder sind optional. Jedes Lease muss mindestens drei Heartbeat-Intervalle
abdecken. Controller benötigen für die Wahl außerdem eine lokale Fleet-Identität. Die persistente
Registrierung eines Workers lehnt beim Neustart eine fehlende Konfiguration oder eine abweichende Identität ab.
Gewöhnliche Fleets mit einem einzelnen Controller können den standardmäßig deaktivierten Modus verwenden.

## RPC-Dienst `OmnitronCluster` {#omnitroncluster-rpc-service}

| Methode | Auth | Wirkung |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin oder Control-Plane-Dienst | Koordination, Autoritätsgrund, Epoche, beobachteter Leader und Lease-Aktualität |
| `stepDown()` | Administrator | Lokal herabstufen, diese Epoche freigeben und ein Lease-Intervall warten, bevor erneut konkurriert wird |
| `isLeader()` | viewer/operator/admin oder Control-Plane-Dienst | Ob dieser Controller derzeit eine bestätigte, frische Zuteilung besitzt |

```bash
omnitron cluster status
omnitron cluster step-down
```

Der Status enthält `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` sowie
die von diesem Backend unterstützten Recipient-Operationen in `fencedOperations`.
Verwenden Sie `omnitron --json cluster status` in der Automatisierung. `participant` unterscheidet zwischen
Controller, registriertem Worker und eigenständigem Daemon. Worker melden ihre registrierte
Identität. Ein Legacy-Peer ohne Diagnostics-Dienst liefert einen unbekannten Teilnahmestatus
und einen CLI-Exit-Code ungleich null. Der Recovery-Preflight prüft die Capabilities des Prozess-Owners
und beibehaltene Nachweise separat.
`term` ist ein Dezimal-Epochen-String oder `null`, wenn keine Autorität beobachtet wurde.
Eine abgelaufene Beobachtung hat keine `leaderId`. Das frühere Feld `votedFor` wurde entfernt.
Die CLI meldet dieselbe Autorität und dieselben Gründe, die auch an die Node-Diagnose der Console zurückgegeben werden.

Wenn eine Lease-Freigabe nicht bestätigt werden kann, meldet der Step-down einen Fehler; der lokale
Controller bleibt herabgestuft und das Datenbank-Lease läuft regulär ab. Er behauptet niemals,
dass bereits ein anderer Controller übernommen hat. Das Herunterfahren des Prozesses macht zudem
ausstehende Erwerbs-/Verlängerungsergebnisse ungültig, bevor die Autorität freigegeben wird.

### Upgrade-Grenze {#upgrade-boundary}

Bereiten Sie die additive Schema-Erweiterung vor und bewahren Sie ein verifiziertes Rollback-Artefakt auf,
bevor Sie ein Backend ersetzen. Für bestehende Master/Slave-Prozesse muss die Cluster-Koordination
nicht aktiviert sein. Mischen Sie in einer aktivierten Control Plane keine Legacy-Peer-Election-Controller
mit Lease-Controllern: Deaktivieren Sie die Legacy-Election auf allen Teilnehmern,
bevor Sie den neuen Koordinationsmodus zulassen. Diese Änderung allein überträgt weder
laufende Workloads noch weist sie die Sicherheit eines zustandsbehafteten Failovers nach.

## Konfigurationssynchronisation — `ConfigSyncService` {#config-sync--configsyncservice}

Der Daemon erstellt einen Konfigurations-Hash-Tracker, wenn der Cluster-Start auf einem Controller erfolgreich ist.
Der Tracker stellt Hilfsfunktionen für den Vergleich und die Synchronisation bereit. Eine automatische Verteilung
von Ecosystem-Dateien zwischen Controllern ist beim Daemon-Start nicht verdrahtet. Stellen Sie
geprüfte Deklarationen auf jedem Controller unabhängig bereit.

## RPC-Dienst `OmnitronFleet` — Node-Inventar {#omnitronfleet-rpc-service--node-inventory}

Unabhängig von Clustern: Eine Fleet ist eine beliebige Menge registrierter Nodes;
sie benötigt keine Leader-Election.

| Methode | Auth | Wirkung |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Alle registrierten Fleet-Nodes |
| `getNode({nodeId})` | viewer | Ein Node anhand der ID |
| `getSummary()` | viewer | Aggregierter Zustand, Zähler |
| `registerNode(registration)` | operator | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | operator | Entfernen |
| `setRole({nodeId, role})` | operator | Hochstufen / herabstufen |
| `drainNode({nodeId})` | operator | Endpunkt-Placement-Sperre setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | operator | Placement-Sperre aufheben, wenn der Node-Heartbeat aktuell ist (`<= 30s`) und `drainRevision` übereinstimmt |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Placement-Sperre auf einem Offline-Node aufheben und ihn als offline markieren |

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

`FleetSummary` meldet neben den Online-/Offline-Zählern auch `drainingNodes`. Das Draining setzt eine Zulassungssperre auf genau diesen Endpunkt (`host` ohne Berücksichtigung der Groß-/Kleinschreibung + `port`), sodass neue Placements ihn überspringen, während laufende Workloads online bleiben, bis sie explizit migriert oder gestoppt werden.

### Fleet-Liveness {#fleet-liveness}

Der Master-Scheduler aktualisiert seine eigene registrierte Zeile im konfigurierten Health-Check-Intervall. Der Zustand und die Konnektivität entfernter Nodes stammen aus Prüfungen gegen registrierte Nodes und authentifizierten Mesh-Beobachtungen. Ein Aufrufer kann die Liveness eines beliebigen Nodes nicht aktualisieren, indem er dessen ID angibt.

Der Schwellenwert für die Offline-Erkennung der Fleet wird durch
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` bestimmt
(Standard: `90_000 ms`).

## `OmnitronNodes` — erweiterte Node-Verwaltung {#omnitronnodes--extended-node-management}

Der Fleet-Dienst hält das Live-Verzeichnis vor; `OmnitronNodes` verwaltet
das **registrierte Inventar** (deklarierte Nodes, SSH-Zugangsdaten,
Zustandshistorie). Beide überschneiden sich, dienen jedoch unterschiedlichen Zwecken.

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

### Uptime-Balken {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` gibt den
historischen Zustand aufgeteilt in Zeitsegmente zurück. Die Web-App nutzt
dies für die grün/gelb/roten Verfügbarkeitsbalken.

| Parameter | Standardwert (RPC-Methode) |
| --------- | -------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 Min. pro Segment) |

Jedes Segment meldet die Ping-/Omnitron-Uptime als Prozentwert von `0.0–1.0`.
(Der Health-Monitor-Worker des Daemons speichert einen längeren
Aufbewahrungszeitraum — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — aber diese steuern die Speicherung der Prüfungen, nicht die
Standard-Zeitfensterung dieser Methode.)

## Zustandssynchronisation — `OmnitronSync`-Service {#state-sync--omnitronsync-service}

Der Master-Slave-Replikationsmechanismus. Slaves erfassen Metriken, Logs, Traces und Alert-Ereignisse lokal. Der Master ruft alle 15 Sekunden Batches über die authentifizierte Netron-Verbindung ab, verarbeitet sie und quittiert anschließend die akzeptierten, doppelten oder explizit verworfenen IDs. Fehlgeschlagene Einträge bleiben ausstehend.

| Methode | Auswirkung |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave-seitig: ausstehende Daten abrufen, ohne auf die periodische Synchronisation zu warten |
| `ackDrained({ids, receipt?})` | IDs atomar freigeben und ihr festgeschriebenes, verworfenes oder unverifiziertes Ergebnis protokollieren |
| `getSyncStatus()` | Gemessene Queue-Bytes und -Alter, dauerhafter Quittungsverlauf, fortlaufender Fortschritt und protokollierte Verluste |

Verwenden Sie für aufbewahrte Verlaufsdaten `readUnverifiedMetrics` und `acknowledgeReconciliation` über den [Controller-Abgleich](#reconcile-historical-metric-receipts). Die rein maschineninternen Methoden `issueAlertDrill` und `inspectAlertDrill` stellen die Worker-Seite für den [Test der Alert-Zustellung](./observability.md#alert-drill) bereit.

### Verbindungsanmeldedaten {#connection-credentials}

Bei registrierten Nodes öffnet der Controller immer einen Xec-SSH-Tunnel zum Daemon und übergibt sein Bearer-Token ausschließlich an den numerischen Loopback-Listener. Ein erreichbarer öffentlicher TCP-Port allein erlaubt nur einen Liveness-Probe. Der integrierte Mesh-Dialer stellt für jeden Node ein fünf Minuten gültiges `service_role`-Credential aus. Er erneuert dieses Credential auf demselben Netron-Peer 30 Sekunden vor Ablauf und fasst dabei gleichzeitige Aufrufe und Heartbeat-Lesevorgänge zusammen. Der SSH-Tunnel und laufende Operationen bleiben bestehen. Der Node prüft die signierte Identität und deren Ablaufzeit bei jedem Aufruf unabhängig.

Für die Credential-Erneuerung gilt ein Zeitlimit von zehn Sekunden. Ein Fehlschlag verhindert den Versand der wartenden Operation und baut die Verbindung mit einem neuen Credential wieder auf; eine Anwendungs-Mutation wird dabei nicht wiederholt. Eine abgelehnte Signatur löscht das zwischengespeicherte Node-Signiergeheimnis, während ein Transport-Timeout das Geheimnis nicht als ungültig einstuft. Der Mesh-Status stellt `credentialExpiresAt`, `credentialRefreshedAt` und `lastCredentialError` ohne Anmeldedaten-Material bereit. CLI und Console unterscheiden eine abgelaufene Identität von einer intakten, authentifizierten Verbindung.

Aktualisieren Sie den Master vor den Nodes, wenn Sie den Ablauf von Tokens pro Aufruf einführen: Ältere Master können die Identität eines zugelassenen Peers nicht erneuern. Ein benutzerdefinierter Dialer kann `refreshCredential` und `expiresAt` bereitstellen; nicht erneuerbare Credentials erfordern nach Ablauf eine neue Verbindung. Eine einfache unauthentifizierte Verbindung kann Liveness prüfen, aber nicht replizieren.

Die Mesh-Authentifizierung erfordert, dass der entfernte Daemon einen `service_role`-Principal mit endlicher Gültigkeitsdauer bestätigt. Ein Ping weist lediglich die Erreichbarkeit nach. Das Auslesen einer Release-Version für die Zulassung, das Abfragen einer Outbox und das Absetzen von Befehlen erfordern alle den authentifizierten Peer. Wenn mehrere registrierte Node-IDs auf dieselbe Daemon-Adresse verweisen, bleibt diese Adresse für die Steuerung nicht verfügbar, bis die Registrierung eindeutig ist.

Stack-Deployments verwenden denselben registrierten Daemon-Host, denselben Port und dieselbe optionale Node-ID wie das Mesh. Ein Fehler in der Registry oder im Trust-Store stoppt das Deployment noch vor dem SSH-Versand.

Vergleichen Sie beim SSH-Bootstrap den beobachteten Host-Fingerprint mit einer unabhängig vertrauenswürdigen Kopie, bevor Sie ihn freigeben. Die Automatisierung nutzt den registrierten Pin für exakt diesen Host, SSH-Port und Benutzer. Ohne Pin verlangt Xec einen bereits passenden Eintrag in der `known_hosts`-Datei des Controller-Kontos. Eine neue Maschine benötigt eine explizite Vertrauensentscheidung, bevor sie Credentials empfangen kann. [Host-Schlüssel prüfen und freigeben.](./terminal.md#verify-the-host-before-connecting)

### Synchronisationskonfiguration — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Konzipiert für **Eventual-Consistency**-Replikation:
- Slaves puffern aktivierte Datenkategorien lokal im SQLite-WAL mit `synchronous=FULL`. Das konfigurierte Byte-Budget kann die ältesten nicht zugestellten Einträge verdrängen; diese Verluste werden protokolliert.
- Der Master-Pull wird nach einer authentifizierten Wiederverbindung fortgesetzt; fehlgeschlagene Einträge bleiben gepuffert.
- Verbindungswiederholungen nutzen exponentiellen Backoff; Anwendungsprozesse laufen unabhängig weiter.
- Idempotente Batches — sicher wiederholbar.
- Konfliktlösung: Bei der Konfiguration gewinnt der Master-Zeitstempel; Slave-Daten sind Append-only.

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

Wenn der Master offline ist, laufen Slave-Anwendungen unabhängig weiter. Die Replikation speichert Daten bis zum konfigurierten Pufferbudget. Kehrt der Master zurück, werden ausstehende Daten bei den nächsten Durchläufen abgerufen; der Status bewahrt zudem Nachweise über etwaige Verluste auf.

### Verbindung, Rückstand und Zustellung getrennt auslesen {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` und die Node-Details in der Console nutzen dieselbe Auswertung über den browser-sicheren Einstiegspunkt `@omnitron-dev/omnitron/sync-reading`:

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

Ein verbundener RPC-Kanal beweist Erreichbarkeit, nicht Replikation. Bevor der Master Fortschritt meldet, ist ein aktueller Status erforderlich. Eine leere Queue gilt als geleert; eine kürzliche Quittierung bei einer jungen Queue bedeutet, dass der Abgleich Schritt hält. Alte ausstehende Daten bedeuten, dass aufgeholt wird, und eine Queue ohne kürzliche Quittierung bedeutet Rückstand. Zeitspannen werden auf dem Quell-Node gemessen, sodass Uhrzeitabweichungen zwischen Hosts keine künstliche Verzögerung erzeugen.

Neue Nodes melden exakte UTF-8-Payload-Bytes. `bufferSize` deckt ausstehende Payloads ab; `retainedBufferSize` umfasst zusätzlich freigegebene Einträge, die auf den Ablauf der Aufbewahrungsfrist warten. Keiner der beiden Werte entspricht der Dateisystemgröße von SQLite, dessen Indizes oder dem WAL. Ein durch transaktionale Trigger gepflegtes Singleton in Kombination mit indizierten Suchzugriffen liefert den Status, ohne bei jeder Abfrage die gesamte Queue zu durchsuchen. Ältere Schemata verwenden einen gemessenen Fallback.

Das optionale `evidence`-Objekt überdauert einen Daemon-Austausch sowie die reguläre Aufbewahrungsbereinigung:

| Feld | Bedeutung |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Geltungsbereich des protokollierten Verlaufs; für frühere Daten wird keine Garantie abgeleitet |
| `producedThrough` | Höchste in diesem Puffer lokal erzeugte Sequenz |
| `releasedThrough` | Zusammenhängende Sequenz, die nicht mehr aussteht; kann Verwürfe oder Verdrängungen enthalten |
| `committedThrough` | Zusammenhängende dauerhafte Payload-Quittungen ab `firstTrackedId`; endet an einem ausstehenden, unverifizierten oder verlorenen Eintrag |
| `committedRows` | Einträge, die durch ein ursprüngliches Datenbank-Commit oder einen späteren Payload-gebundenen Abgleich bestätigt wurden |
| `discardedRows` | Dauerhaft abgelehnte Einträge, die nach Protokollierung der Ablehnung freigegeben wurden |
| `unverifiedRows` | Freigegebene Einträge ohne dauerhaften Payload-Nachweis |
| `evictedRows` | Nicht zugestellte Einträge, die aufgrund lokaler Pufferlimits entfernt wurden |
| `lastCommittedAt`, `lastLossAt` | Persistierte Zeitstempel für bestätigte Commits und bekannte Verluste |
| `reconciliation` | Spätere `verifiedRows`, `restoredRows`, `lastReconciledAt` sowie Nachweisbereich (`master` oder `source`) |

Ein `unverifiedRows`-Zähler von null deckt diese protokollierte Epoche ab `firstTrackedId` ab. Ältere gepufferte Zeilen können `syncOutcome = NULL` aufweisen, weil ihr Empfänger vor der Einführung der Quittungsbuchhaltung lief. Dieses Fehlen belegt weder eine Persistierung noch einen Verlust; sie liegen außerhalb dieser Abgleichgrenze und werden nicht stillschweigend zertifiziert.

Diese Sequenzfelder sind Zeichenketten, um die Ganzzahlgenauigkeit zu bewahren. Eine Grenze vor dem ersten nachverfolgten Eintrag bedeutet, dass noch keine zusammenhängende Quittung nachgewiesen wurde. Zähler gelten für die angegebene Nachverfolgungsepoche. Verluste bleiben sichtbar, selbst wenn sich die Queue leert; ein Neustart oder ein Aufbewahrungsdurchlauf darf sie nicht löschen.

Der Master persistiert das Ergebnis jeder Quittung in derselben Transaktion wie die zugehörigen Daten. Bei einer verlorenen Antwort und einem wiederholten Batch bleibt dieses Ergebnis erhalten: Ein zuvor verworfener Eintrag wird niemals zu einem bestätigten Duplikat. Schlägt das Protokollieren einer Ablehnung fehl, hält die Quelle diesen Eintrag weiterhin ausstehend. Ab der Migration `015_persistent_metrics` werden Metriken in derselben Transaktion über den PostgreSQL-Adapter von Titan geschrieben. Erfolgreiche Quittungen beweisen daher, dass sowohl der Payload als auch der zugehörige Journal-Eintrag festgeschrieben wurden. Der ursprüngliche Messzeitstempel und der authentifizierte Quell-Node bleiben erhalten.

Auf aktualisierten Slave-Daemons schreibt der SQLite-Adapter von Titan den Diagrammverlauf und die Replikations-Outbox in einer einzigen Transaktion. Ein fehlgeschlagener Schreibvorgang in die Outbox setzt beide zurück; Wiederholungen mit denselben Sample-IDs reihen keine Duplikate ein. Dies ersetzt den Polling-Watermark, der verzögerte Samples überspringen konnte. Die Aufbewahrungsbereinigung von Diagrammen entfernt niemals nicht zugestellte Outbox-Einträge.

Historische `unverifiedRows` werden durch ein Upgrade nicht automatisch hochgestuft. Ein älteres In-Memory-Ziel hat möglicherweise Werte empfangen, ohne die ursprünglichen Samples zu persistieren. Ältere Nodes können zwar sofort neue dauerhafte Quittungen erhalten, benötigen jedoch ein eigenes Backend-Update, um die atomare lokale Outbox zu nutzen. Pufferlimits und Zähler für bekannte Verluste gelten weiterhin; siehe [Diagnose der Metrikpersistenz](./observability.md#metric-persistence-and-confirmation).

### Historische Metrikquittungen abgleichen {#reconcile-historical-metric-receipts}

Verwenden Sie `omnitron --json node reconcile <node>`, um aufbewahrte, freigegebene Metrikeinträge zu prüfen. Fügen Sie `--restore` hinzu, wenn der erkannte Verlauf gezielt wiederhergestellt werden soll. Seiten sind nach Einträgen und Bytes begrenzt, fixieren die Quellepoche und -grenze und liefern einen Keyset-Cursor zurück. Die normale Erfassung und Replikation laufen unabhängig weiter.

Ein Sample stimmt nur überein, wenn Metrikname, Anwendung, Quell-Node, Labels, ursprünglicher Zeitstempel und Wert übereinstimmen. Neu abgetastete Diagramme sind keine exakten Quellsamples. Die Wiederverwendung einer Identität mit abweichendem Inhalt lässt die Transaktion fehlschlagen. Fehlende Verlaufsdaten werden mit derselben stabilen Sample-Identität und demselben Titan-PostgreSQL-Adapter wie bei der regulären Erfassung wiederhergestellt. Das Wiederherstellen eines älteren Messpunkts überschreibt nicht den neuesten Gauge-Wert.

Das `sync_reconciliations`-Journal des Masters protokolliert einen neuen `present`- oder `restored`-Nachweis, den Payload-Hash, die Sample-Identität, die Quellepoche, das ursprüngliche Journal-Ergebnis, die Quittungs-ID und den Verifizierungszeitpunkt. Wiederhergestellte Samples, Nachweise und zusammenfassende Zähler werden gemeinsam festgeschrieben. Die ursprüngliche `sync_ingested`-Angabe bleibt erhalten: Eine heutige Reparatur beweist nicht, dass der frühere Empfänger die Daten bei der ursprünglichen Zustellung festgeschrieben hat.

Auf der Quelle muss der Nachweis zum noch aufbewahrten, unveränderlichen Payload und zur Epoche passen. Das Journal, das Dekrementieren von `unverifiedRows` und das Erhöhen von `committedRows` werden in einer einzigen SQLite-WAL/FULL-Transaktion festgeschrieben. Die Quittierung reserviert den SQLite-Writer vor dem Lesen des Quell-Snapshots, sodass eine gleichzeitige Live-Erfassung ein verzögertes Read-to-Write-Upgrade nicht ungültig machen kann. Die ursprünglichen Werte von `syncOutcome` und `syncedAt` bleiben unverändert. Wiederholte Seiten und verlorene Antworten können keinen Eintrag doppelt zählen oder wiederherstellen. Wiederholen Sie nach einem Fehler denselben Cursor; weder ein Queue-Reset noch eine Datenbankwiederherstellung ist nötig. Andere Kategorien, bereinigte Payloads, abgelehnte Einträge, widersprüchliche Inhalte und andere Epochen können über diesen Metrik-Wiederherstellungspfad nicht zertifiziert werden.

Das optionale Journal verfügt über einen eigenen prüfsummengesicherten `sync_reconciliation_migrations`-Verlauf und nutzt den öffentlichen Omnitron-Migrations-Runner über Titan/Kysera. Es fügt zwei Tabellen hinzu und lässt die Kern-Registry unverändert. Ein geprüfter Worker, der aus demselben Code erstellt wurde, kann einen älteren Node parallel zu dessen laufendem Daemon abgleichen, ohne Anwendungs-Ownership oder Service-Units zu ändern. Pinnen und verifizieren Sie den Worker, verwenden Sie die vorhandenen nativen Abhängigkeiten des Nodes und testen Sie zunächst das erneute Öffnen der Datenbank mit der älteren Runtime. Die reguläre CLI nutzt RPC und installiert niemals implizit einen Worker.

Die Wiederherstellung berücksichtigt `monitoring.metrics.historyMaxAge`; bereits festgeschriebene Daten, die nach Ablauf der Aufbewahrungsfrist fehlen, werden nicht stillschweigend wiederhergestellt. Ein Nachweis dokumentiert ein früheres Commit, nicht eine unbegrenzte Payload-Aufbewahrung oder die Verfügbarkeit von Replikaten/Backups. Nachweis-Journale speichern Hashes und Identitäten unabhängig von der Diagramm- und Queue-Aufbewahrung, ohne vollständige Payloads vorzuhalten. Solange noch eine ungeklärte historische Lücke oder ein protokollierter Verlust besteht, bleibt die zusammenhängende Grenze konservativ und kann auf ihrem bisherigen Stand verharren. Sie rückt erst dann über diese Unsicherheit hinaus vor, wenn alle Lücken geschlossen sind und kein bekannter Verlust mehr vorliegt. CLI und Console unterscheiden verifizierte/wiederhergestellte Zählwerte von ungeklärtem Verlauf; ein unlesbares Nachweis-Journal bleibt ein expliziter Diagnosefehler.

### Historie vor Zustellquittungen {#history-before-delivery-receipts}

Daten vor `firstTrackedId` verfügen über keinen ursprünglichen dauerhaften Zustellnachweis. Der reguläre Befehl `node reconcile` bleibt bewusst innerhalb der nachverfolgten Grenze. Ein separates Audit der aufbewahrten Historie kann feststellen, was aktuell vorhanden ist, ohne die ursprünglichen Zusicherungen umzuschreiben oder diese Grenze nach hinten zu verschieben.

Gehen Sie bei der Wiederherstellung älterer Historie in dieser Reihenfolge vor:

1. Sichern Sie konsistente SQLite-Snapshots auf ihren Ursprungs-Nodes, bevor die Warteschlangen-Aufbewahrung weitere Nachweise entfernt. Inventarisieren Sie ältere Snapshots und PostgreSQL-Backups; schließen Sie Validierungsdatenbanken und synthetische Smoke-Test-Datensätze aus.
2. Überprüfen Sie überlappende Quellidentitäten anhand ihres vollständigen Inhalts. Führen Sie wiederholte Snapshots anhand der ursprünglichen Puffersequenz oder Log-UUID zusammen. Dokumentieren Sie Quelldatei-Hashes, exakte Zeitgrenzen, Zeilenanzahlen sowie etwaige fehlende Sequenzbereiche.
3. Prüfen Sie begrenzte Seiten gegen das Ziel. Eine Metrik muss mit ihrem ursprünglichen Namen, Wert, Zeitstempel und den normalisierten Labels übereinstimmen. Ein neu abgetastetes Gauge ist kein ursprünglicher Messwert. Alte SQLite-Logs speicherten Millisekunden statt ihrer übertragenen Mikrosekundensequenz: Vergleichen Sie auf Ebene der aufbewahrten Präzision, einschließlich aller strukturierten Felder und der Anzahl identischer Datensätze.
4. Stellen Sie nur fehlende berechtigte Datensätze wieder her. `reconcileHistoryPage` verwendet den PostgreSQL-Transaktionsadapter von Titan; Payloads, Seitennachweise und Fortschrittszähler werden gemeinsam mit dauerhaften PostgreSQL-Einstellungen committet. Halten Sie den authentifizierten Transport, die native Runtime sowie die Speicher- und Seitenbudgets im geprüften Wartungs-Worker explizit. Der Daemon installiert oder startet niemals implizit einen solchen Worker.
5. Wiederholen Sie nach der Wiederherstellung einen schreibgeschützten Inhaltsvergleich. Bewahren Sie Snapshots und den Audit-Bericht auf, einschließlich aller ungelösten Bereichs- oder Präzisionseinschränkungen.

Rohdateien können zusätzliche Events liefern, die in Datenbank-Snapshots fehlen. Bewahren Sie die Originaldateien auf ihrem Host auf, einschließlich eines festen Byte-Bereichs für aktive Dateien. Importieren Sie nur Datensätze mit einem vertrauenswürdigen absoluten Zeitstempel und eindeutiger Event-Identität. Prüfen Sie vor dem Einfügen sowohl den vollständigen strukturierten Inhalt als auch Zeitstempel und Nachricht des vorhandenen Events: Eine Abweichung bei den Metadaten ist ein explizit ungelöster Fall und keine Erlaubnis, ein Duplikat hinzuzufügen oder die alte Zeile zu überschreiben. Halten Sie undatierte Zeilen und unvollständige mehrzeilige Datensätze archiviert; die Anzahl physischer Zeilen entspricht nicht der Anzahl verlorener Events.

Eine Zeit-/Nachrichtenkollision lässt sich nur mithilfe zusätzlicher Identitätsnachweise auflösen. Beispielsweise können zwei benachbarte Lifecycle-Datensätze in derselben Millisekunde unterschiedliche `workerId`-Werte nennen. Vergleichen Sie die Originalzeilen, ihre Hashes und alle gespeicherten Felder, bevor Sie sie als zwei getrennte Events behandeln. Ein abweichender Metadatenwert allein beweist noch nicht, ob das Event fehlt oder ob dasselbe Event transformiert wurde.

Erfassen Sie eine geprüfte Wiederherstellung als neues `HistoryManifest` mit `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (aus `historyGapDigest`), `evidenceDigest` und einer prägnanten `explanation`. Die Referenz muss auf eine bereits verifizierte Quelle auf demselben Node und derselben Kategorie verweisen, mit einer bekannten positiven Lückenanzahl, die der erwarteten Anzahl der neuen Quelle entspricht. Das ursprüngliche Manifest und die Seitennachweise bleiben unverändert. Unbekannte Anzahlen, geänderte Fingerprints, konkurrierende Wiederherstellungen und abgelaufene Datensätze können eine Lücke nicht schließen. Erst die abschließende Transaktion mit jeder erwarteten Zeile und der korrekten Hash-Kette legt den separaten Wiederherstellungsnachweis offen. Dabei handelt es sich um geprüfte Wartungsoperationen und nicht um ein neues RPC, das beliebige Auflösungs-Flags akzeptiert.

`sync_history_sources` speichert unveränderliche Manifeste und den Fortschritt; `sync_history_pages` speichert geordnete Seiten-Hashes und Commit-Ergebnisse. Ihre separate, prüfsummengesicherte Migrationshistorie nutzt den Omnitron/Titan/Kysera-Runner. Seiten bilden eine Hash-Kette, deren abschließender Digest und Gesamtzeilenzahl mit dem Quellmanifest übereinstimmen müssen. Bei einer verlorenen Antwort kann dieselbe Seite erneut eingespielt werden; geänderte Daten, eine unterbrochene Kette oder eine widersprüchliche Identität lassen die Transaktion fehlschlagen. Ein Teilimport bleibt explizit unvollständig. Normale Erfassung, Live-Gauges, Quellzähler und Application-Ownership bleiben davon unberührt.

Prüfen Sie die Abdeckung mit `omnitron node check <node>` oder klappen Sie **Historie vor Quittungen · Abdeckung und Lücken** in der Node-Diagnose der Console auf. Beide lesen dasselbe `history`-DTO: Zeitgrenzen der Quelle, geprüfte/erwartete Zeilen, vorhandene/wiederhergestellte Anzahlen, Verifizierungszeitpunkt, aufbewahrte Zeitstempel-Präzision und explizite Lücken. Eine wiederhergestellte Lücke zeigt ihre Erklärung, den Verifizierungszeitpunkt und die separate Quell-ID unter `resolved` an; ungelöste Lücken bleiben sichtbar. Ein verifizierter Quellbereich zertifiziert keine frühere Historie. Eine unbekannte Anzahl fehlender Zeilen bleibt unbekannt; eine leere Warteschlange kann sie nicht in null umwandeln.

Beachten Sie während der Reparatur die konfigurierte Aufbewahrungsrichtlinie. Die Metrik-Wiederherstellung lehnt Punkte außerhalb ihres Historienhorizonts ab. Fehlende Logs außerhalb des gewählten Log-Horizonts werden als `expiredRows` gezählt und verbleiben in den gesicherten Quellarchiven; sie werden nicht erneut eingefügt, nur um sofort wieder bereinigt zu werden. Commit-Nachweise dokumentieren ein Audit zu einem bestimmten Zeitpunkt, keine dauerhafte Aufbewahrung jeder Payload. Datenbank-Backups können vorhandene Log-UUIDs und deren vollständigen Inhalt unabhängig belegen, ohne eine zweite Kopie in der Live-Tabelle anzulegen.

### Reproduzierbare native Node-Bundles {#reproducible-native-node-bundles}

Bereiten Sie native Daemon-Updates parallel zur laufenden Version vor. Ein Bundle, das `package-lock.json` enthält, wird mit `npm ci --omit=dev` installiert; der Installer lehnt jede Änderung an diesem Lock ab, bevor das Kandidatenverzeichnis veröffentlicht wird. Ältere Bundles ohne Lock behalten ihren Installationspfad bei, jedoch sind die Versionen ihrer transitiven Abhängigkeiten nicht eingefroren. Fügen Sie bei der Vorbereitung eines reproduzierbaren Fleet-Rollouts ein Lock bei und validieren Sie es.

Installation und Aktivierung sind getrennt. Die Installation überprüft den Archiv-Hash, installiert in ein neues Parallelverzeichnis, führt die zugehörige CLI aus und protokolliert den resultierenden Abhängigkeitsbaum. Bei der Wiederverwendung dieser Version wird ihre vollständige Installationsquittung überprüft. Ein laufendes Release wird dabei nicht an Ort und Stelle repariert. Native Abhängigkeiten müssen gegen das Betriebssystem, die Architektur und die Node-Runtime des Ziels gebaut und getestet werden; eine unter macOS eingefrorene Runtime ist kein Linux-Bundle.

Ein Daemon, der noch Anwendungsprozesse besitzt, benötigt für ein vollständiges Node-Update einen kontrollierten Neustart. Erfassen Sie zuvor exakt das Inventar der laufenden und gestoppten Anwendungen, die Boot-Richtlinie des Projekts, die aktuelle Framework-Version, die Service-Unit, den privaten Zustand sowie die Replikationswarteschlange. Jede Anwendung muss deklarieren, ob ihre Abhängigkeiten unabhängig sind, oder einen reversiblen Framework-Binding-Vertrag bereitstellen. Prüfen Sie vor der Wartung sowohl das Kandidaten-Binding als auch die Wiederherstellung des vorherigen Bindings an isolierten Kopien. Bewahren Sie Anwendungs-Releases, Zugangsdaten und Daten während eines Rollbacks auf; stellen Sie niemals eine alte Replikationsdatenbank über Einträge hinweg wieder her, die nach dem Backup gesammelt wurden.

Vor der Aktivierung liest Omnitron die auf der Festplatte abgelegten Bootstrap-Deklarationen zuvor online gewesener Anwendungen mit dem isolierten Reader des Kandidaten, der ausführenden Node-Binärdatei, den Preload-Argumenten, dem Arbeitsverzeichnis und der privaten Umgebung aus. Ein fehlgeschlagener Lesevorgang lehnt den Übergang ab, bevor ein Prozess gestoppt oder eine Abhängigkeit neu gebunden wird; CLI und Console erhalten denselben Upgrade-Fehler. Die Umgebung verbleibt auf dem Node und wird weder in Inventar- noch in Wiederherstellungsquittungen geschrieben. Identische Bootstrap-Pfade werden einmalig geprüft, Offline-Anwendungen werden nicht importiert, und klassische Anwendungen bleiben durch ihre Binding- und Health-Verträge abgedeckt. Für das Auslesen gilt ein Gesamtzeitlimit von zwei Minuten. Dies validiert den Loader gegen die aktuellen Anwendungs-Bindings; es ersetzt nicht das Testen der Kandidaten-Bindings auf isolierten Kopien.

Das Auslesen einer Deklaration importiert nicht jedes Worker-Modul. Bevor Sie eine isolierte oder gepinnte Anwendungs-Runtime umschalten, überprüfen Sie ihren vollständigen physischen npm-Abhängigkeitsgraphen sowie die Paket-Hashes und nativen Add-ons. Eine als `process`, `buffer` oder `events` deklarierte Abhängigkeit ist ein npm-Paket, auch wenn Node ein gleichnamiges Built-in besitzt; ein Manifest, das das Built-in substituiert, kann eine Hash-Prüfung bestehen und dennoch bei einem Import wie `process/` fehlschlagen. Bewahren Sie den Verifier und den Abhängigkeits-Snapshot jeder Registrierung zusammen mit ihren Artefakten auf und lehnen Sie unvollständige Snapshots ab, bevor Sie Anwendungen stoppen.

Aktualisieren Sie jeweils nur einen Node. Verifizieren Sie Health, RPC-Authentifizierung und Replikationsfortschritt jeder zuvor laufenden Anwendung, bevor Sie zum nächsten Node übergehen. Ein laufender Daemon allein erfüllt diese Prüfung nicht. Der [Backend-Handoff-Workflow](./backend-handoff.md) steht erst nach einem separat vorbereiteten Resident-Owner-Übergang zur Verfügung; ein normales Bundle-Upgrade ändert weder stillschweigend die Prozessinhaberschaft noch das Systemkonto.

### Rolling Upgrades und Datenbankaustausch {#rolling-upgrades-and-database-replacement}

Aktualisieren Sie Master und Nodes unabhängig voneinander. Neue Master fügen eine versionierte Quittung mit `committedIds` und `discardedIds` an; alte Nodes ignorieren das zusätzliche Feld. Neue Nodes akzeptieren weiterhin alte Bestätigungen und protokollieren sie als unverifiziert. Ein Worker, der nur an einen benutzerdefinierten Empfänger pusht, muss vor dem Upgrade seines Controllers authentifiziertes Pull unterstützen. Prüfen Sie vor dem Fortsetzen des Rollouts auf einen aktuellen Mesh-Status und eine neue Quittung.

Bestehende ausstehende IDs bleiben während der SQLite-Migration unverändert. Neu angehängte Einträge verwenden auf der Leitung eine persistente zufällige Puffer-Epoche und Sequenz. Eine neue lokale Datenbank kann daher im Master-Ledger nicht mit den IDs der vorherigen Datenbank kollidieren. Eine Quittung aus einer anderen Epoche wird abgelehnt. Das Wiederherstellen eines Datenbank-Snapshots entspricht nicht dem Erstellen einer neuen Datenbank: Stellen Sie den gesamten Zustand gemeinsam wieder her und koordinieren Sie das Replay mit dem Master. Kopieren Sie keine Tabellen und setzen Sie Sequenzen nicht manuell zurück.

SQLite-Nachweise verwenden den öffentlichen Omnitron-Migrations-Runner auf Basis von Titan und Kysera. Schemaänderungen und Migrationshistorie werden gemeinsam committet. Die Migration ist additiv und besitzt keinen destruktiven automatischen Rollback. Ältere Master können neue Node-Batches bestätigen, ihre Quittungen bleiben jedoch unverifiziert. Sobald ein Node epochenqualifizierte IDs ausgibt, erfordert ein Downgrade seines Binarys einen expliziten Kompatibilitätsplan: Ein älterer Producer würde zu numerischen IDs zurückkehren und könnte einen ausstehenden Eintrag unter einem anderen Ledger-Schlüssel erneut senden. Backend-Kompatibilitätsprüfungen decken sowohl die Migrations-Registries des Masters als auch die der lokalen Nodes ab. Die Master-Migration `014_replication_receipts` markiert historische Ergebnisse als unverifiziert, da frühere Verwerfungen nicht zuverlässig abgeleitet werden können. Das Deduplizierungs-Ledger besitzt ein Aufbewahrungsfenster; es ist kein unbegrenztes Exactly-once-Archiv.

## Linux-Systemupdate ausliefern {#linux-system-delivery}

Ein registrierter Linux-Host kann einen qualifizierten Operator und einen Host-Plan empfangen, während seine aktuellen Dienste weiterlaufen. Behandeln Sie Auslieferung und Aktivierung als getrennte Freigaben. Verwenden Sie ein Administratorkonto und bewahren Sie die ursprünglichen Inbox-IDs, Manifest-Digests und Reviews für jeden Host auf.

| Phase | Befehl | Aufzubewahrende Nachweise |
| --- | --- | --- |
| Host identifizieren | `omnitron fleet rollout delivery-recipient <node>` | Gepinnte administrative Registrierung. Dies liest den Controller-Datensatz, ohne den Node zu kontaktieren. |
| Empfängerarchiv zulassen | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokale Katalogprüfung des ursprünglichen Archivs und unabhängiger Qualifikationsnachweis. |
| Empfänger binden | `omnitron fleet rollout import-receiver <binding>` | Lokale Inbox-ID und Manifest für den ausgewählten Empfänger. |
| Empfänger installieren | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` gibt einen Digest zurück. `install` und `inspect` erfordern diesen Digest und das ursprüngliche Manifest. Die Installation lässt die Runtime-Auswahl unverändert. |
| Operator oder Plan importieren | `omnitron fleet rollout delivery-import <binding>` | Eine separate lokale Inbox und ein separates Manifest für jede Auslieferung. |
| Eingaben ausliefern | `omnitron fleet rollout delivery <operation> <inboxId>` | Bewahren Sie den Empfänger-Digest aus `review` auf. Verwenden Sie ihn für `operator` oder `plan` sowie für spätere Aufrufe von `inbox-status` oder `inspect`. |
| Umstellung prüfen | `omnitron fleet rollout system-transition prepare <inboxId>` | Verwenden Sie die **Plan**-Inbox, ihr Manifest, das Empfänger-Review und die Revision der nativen Auswahl. Überprüfen Sie die zurückgegebenen Stacks sowie die Anzahl der Anwendungen und Container vor der Freigabe. |
| Direkte Umstellung beobachten | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Überprüfen Sie aufbewahrte Runtime-Vorschauen oder setzen Sie die Beobachtung nach einem SSH- oder Controller-Verlust fort, ohne Workloads zu stoppen oder `apply` erneut auszuführen. |

Dies sind Befehlsnamen. Verwenden Sie `--help` der gepinnten CLI für die erforderlichen Eingaben. Nur `apply` des Übergangs kann die geprüfte Umstellung anfordern. Sowohl `apply` als auch `recover` erfordern zusätzlich zum Empfänger-Digest in `--recipient-review` den ursprünglichen Vorbereitungs-Digest in `--review`.

Für den unbeaufsichtigten direkten Kalt-Austausch A→C aller drei Rollen unter Linux systemd (einschließlich systemd 249, unter Verwendung literaler `systemd-run`-Argumente) verwenden Sie `xec update deploy <policy>` oder `xec update host-auto <policy>`, wenn Kandidat C `directPairRestartProtocol: 1` ankündigt (qualifiziert auf Node `22.23.4` oder `24.10.0` mit zwei aufeinanderfolgenden nativen Build-Belegen `[A, C]`, wobei ein automatisches Rollback nach 3 fehlgeschlagenen Integritätsprüfungen über mindestens 30s erprobt wird). Verwenden Sie `xec host-client`, um einen `0700`-Launcher zu erzeugen, der für die ausgewählte CLI des Dienstkontos Root-Rechte per `runuser` abgibt.

**Wenn eine Antwort verloren geht**, behalten Sie dieselbe Inbox bei. Verwenden Sie bei einer Empfängerinstallation `receiver inspect`. Vergleichen Sie bei einer passiven Auslieferung `delivery inbox-status` mit `delivery inspect`. Prüfen Sie bei einem Übergang `system-transition status` / `observe` sowie die ursprünglichen Instanz- und Operator-Belege, bevor Sie eine Wiederherstellung in Betracht ziehen. Das Senden einer weiteren `apply`-Anfrage kann eine bereits laufende Umstellung unterbrechen.

### Wo der Host übernimmt {#linux-host-operations}

Auf dem Empfänger prüft `omnitron service system-delivery` den registrierten Endpunkt, das Konto und die physische Instanz, bevor Dateien empfangen werden. `omnitron service system-preview` liest beide aufbewahrten Runtime-Vorschauen unter dem Dienstkonto, und `omnitron service system-transition` (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`) überwacht einen geprüften systemd-Paarübergang. Der hostseitige Abgleich (Reconciliation) kann einen unterbrochenen Vorgang untersuchen. Ein Vorwärts-Boot nach einem externen Austausch erfordert einen separaten `review-forward`-Digest. `omnitron service system-transition-worker` ist ein versteckter Worker, der von der Übergangsmechanik gestartet wird. Rufen Sie ihn nicht manuell auf.

Siehe den [Host-Upgrade-Leitfaden für 0.4.45](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md), den [Deployment-Leitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/DEPLOYMENT.md) und den [Cluster-Kapazitätsleitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/CLUSTER-CAPACITY.md) für Qualifikationseingaben, Zulassungsbedingungen, Replikat-Kapazitätsrichtlinien und Wiederherstellungsverfahren.

### Cluster-Kapazität und rollierende Zulassung {#cluster-capacity-and-rolling-admission}

Deklarieren Sie optional `capacity` (`StackCapacity`) für einen Stack in `omnitron.config.ts`, um die erforderlichen Replikate (`serving + reserveNodes` aus maximalen Verbindungen, maximalen Anfragen pro Sekunde und Headroom) sowie optionale minimale Host-Kosten zu berechnen. Rollierende Cluster-Deployments pausieren automatisch, wenn weniger als `required - 1` andere bereite Hosts (mit Beobachtungen, die `<= 30s` alt sind) verbleiben, priorisieren den Migrations-Owner gefolgt von bestätigten leeren oder gestoppten Slots und legen die stackweite Redis-Datenbankzuweisung vor der Auswahl pro Node fest. Prüfen und bereiten Sie Ergänzungen mit `omnitron topology capacity <project> <stack> [--draft]` vor.

## Multi-Region-Muster {#multi-region-patterns}

Verwenden Sie pro unabhängiger Region eine eigene Cluster-ID und Autoritätsdatenbank. Eine einzelne regionsübergreifende Control Plane erfordert, dass jeder Teilnehmer denselben beschreibbaren Primary innerhalb seines Lease-Budgets erreicht. Unabhängig verwaltete Nodes können Fleet-Inventar und -Replikation nutzen, ohne einem Cluster beizutreten.

## Verbindungsverlust und Datenbank-Failover {#connectivity-loss-and-database-failover}

Ein partitionierter Controller verliert seine nutzbare Autorität, wenn die Verlängerung fehlschlägt oder die lokale Frist abläuft. Ein Worker, der den autoritativen Primary nicht lesen kann, verweigert einen neuen Stopp-Effekt. Ein lesbares Standby-System kann keinen Stopp autorisieren. Vergleichen Sie nach einer Datenbankwiederherstellung die wiederhergestellte Lease-Historie mit den von den Empfängern akzeptierten Epochen. Eine ältere Epoche oder eine widersprüchliche Inkarnation in derselben Epoche erfordert einen Abgleich (Reconciliation). Behalten Sie die bestehenden Anwendungs-Owner bei und prüfen Sie die Node-Belege, bevor Sie eine teilweise ausgeführte Operation erneut versuchen.

## Betrieb {#operations}

| Ziel | Befehl |
| ---- | ------- |
| Cluster-Status prüfen | `omnitron cluster status` |
| Aktuelle Leadership abgeben (Administrator) | `omnitron cluster step-down` |
| Node registrieren | `omnitron node add --name N --host H ...` |
| Alle Nodes prüfen | `omnitron node check` |
| Fleet-Mitglieder und Sperren auflisten | `omnitron fleet list` |
| Platzierungssperre setzen (Drain) | `omnitron fleet drain <member-id> [--apply]` |
| Gedraintes Mitglied fortsetzen | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Offline-gedraintes Mitglied freigeben (Admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Konnektivität pro Node prüfen | `omnitron node check <id>` |
| Test der Alarmzustellung | `omnitron node alert-drill <node> [--reconnect]` |
| Worker-Metriken abgleichen | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Fleet-Status | `omnitron fleet status` |
| Fleet-Zustand | `omnitron fleet health` |
| Fleet-Metriken | `omnitron fleet metrics` |

## Anti-Patterns {#anti-patterns}

- **Einen beobachteten Leader als Autorisierung für einen späteren Effekt behandeln.** Verlangen Sie eine aktuelle Epoche bei der Datenbanktransaktion oder beim entfernten Empfänger.
- **Unabhängige Datenbanken für Controller in einem Koordinations-Namespace.** Alle Anwärter müssen eine einzige beschreibbare Autorität verwenden, deren Wiederherstellung Epochen bewahrt.
- **Legacy-Peer-Abstimmung mit PostgreSQL-Leases mischen.** Überführen Sie alle aktivierten Teilnehmer über einen geprüften Plan, bevor Sie koordinierte Arbeit zulassen.
- **Abgelaufene Lease-Zeilen löschen.** Dies setzt Fencing-Epochen zurück; geben Sie die Eigentümerschaft frei, ohne ihre Historie zu löschen.
- **Unbegrenzte Pool-/Lock-Wartezeiten.** Konfigurieren Sie endliche Fristen für den Pool-Erwerb; Lease-Operationen begrenzen SQL-Anweisungen und Lock-Wartezeiten bereits.
- **`OmnitronSync` als RPC mit niedriger Latenz behandeln.** Es handelt sich um Batch-Replikation mit einer nominalen Master-Pull-Kadenz von 15 s. Verwenden Sie für die daemonübergreifende Echtzeit-Koordination direktes RPC zum jeweiligen Dienst.
- **Die Datei `data/daemon-state.db` eines Slaves bearbeiten und eine Weitergabe erwarten.** Slaves sind der Master-Konfiguration nachgelagert. Änderungen werden bei der nächsten Synchronisierung überschrieben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md#cluster-subsystem) — wo sich Cluster einfügt
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referenz der Dienste](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — Cluster-Konfigurationsfelder
