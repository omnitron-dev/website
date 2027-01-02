---
sidebar_position: 9
id: "de/omnitron/cluster"
slug: "/de/docs/omnitron/cluster"
title: "Cluster + Flotte"
description: "Multi-Node-Omnitron — Leader-Wahl, Zustandsreplikation, Flottenoperationen."
locale: "de"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# Cluster + Flotte {#cluster-fleet}

Wenn Sie Omnitron auf mehr als einem Node betreiben, übernehmen zwei Subsysteme
die Koordination: **Cluster** (Leader-Wahl, Control-Plane-Konsistenz) und
**Fleet** (Node-Inventar, node-übergreifende Abfragen).

Diese Seite behandelt beide Subsysteme. Betreiber von Einzel-Node-Systemen
können diesen Abschnitt überspringen — nichts davon wird ohne
`cluster.enabled: true` oder registrierte Fleet-Nodes ausgeführt.

Verifiziert anhand von `apps/omnitron/src/cluster/` und
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Eine visuelle Einführung zu Owner, Guardian, Node-Topologie und der
Console-Terminologie finden Sie im [Architektur-Leitfaden](./architecture.md).

## Zwei Rollen, zwei Ebenen {#two-roles-two-layers}

| Ebene | Konzept | Service-ID |
| ----- | ------- | ---------- |
| Cluster | Leader / Follower innerhalb einer kleinen Gruppe von Daemons | `OmnitronCluster` |
| Fleet | Node-Inventar, node-übergreifende Fleet-Operationen | `OmnitronFleet`, `OmnitronNodes` |
| State Sync | Daemon-zu-Daemon-Batch-Replikation | `OmnitronSync` |

Ein Daemon in `role: master` bildet die Control Plane. Ein Daemon in
`role: slave` läuft autonom und synchronisiert sich über
`OmnitronSync` zurück zum Master. Die optionale Cluster-Koordination beobachtet
den aktuellen Inhaber des Datenbank-Leases über `OmnitronCluster`; sie überträgt
nicht automatisch die Anwendungs-Ownership.

## Wann was verwenden {#when-to-use-what}

| Setup | Empfehlung |
| ----- | --- |
| Einzelner Rechner, keine Hochverfügbarkeit (HA) nötig | Keines von beiden — Standard `role: master`, kein Cluster |
| Mehrere Rechner, kein Leader-Konzept (jeder Daemon unabhängig) | Fleet — Nodes registrieren und übergreifend abfragen |
| Mehrere Controller mit gemeinsamer Autoritätsbeobachtung | Optionale PostgreSQL-Lease-Koordination; externe Effekte erfordern weiterhin Recipient-Fencing |
| Multi-Region mit autonomen Edge-Nodes, die zu einem zentralen Master synchronisieren | Fleet + Master-Slave-Rollenmuster (kein Cluster nötig) |

## PostgreSQL-autoritative Koordination {#postgresql-authoritative-coordination}

`LeaderElection` nutzt nun den optionalen Provider
`@omnitron-dev/titan-database/coordination`. Eine Zeile in
`titan_database_leases` speichert die Controller-Identität, eine frische Incarnation
für jede Prozesslebensdauer, eine persistente Dezimal-Epoche sowie die von
PostgreSQL gemessene Ablaufzeit. Die Migration `016_cluster_lease` erstellt diese
Tabelle über die Migrationsfassade von Omnitron. Der Provider legt beim Start keine
Tabellen an.

Dies ersetzt die frühere Peer-Election-Implementierung. `requestVote` und
`leaderHeartbeat` sind keine RPC-Methoden mehr. Ein entfernter Aufrufer kann sich
weder selbst zum Leader erklären noch einen Term ändern oder Wahlen unterdrücken.
Alle verbleibenden Cluster-RPC-Methoden erfordern eine authentifizierte Autorität.

Erwerb und Verlängerung (Renewal) werden synchron committet. Wettbewerber
serialisieren sich über dieselbe Datenbankzeile; beim Freigeben eines Leases
bleibt die Epoche erhalten, anstatt gelöscht zu werden. Ein neuer Owner erhält eine
höhere Epoche. Eine abgelaufene Zuteilung (Grant) kann nicht verlängert werden, und
ein alter Owner kann das Lease seines Nachfolgers nicht freigeben. Dezimal-Strings
bewahren Epochen auch oberhalb des sicheren Integer-Bereichs von JavaScript.

PostgreSQL stellt [konfliktbewusstes Einfügen](https://www.postgresql.org/docs/current/sql-insert.html),
[Row Locking](https://www.postgresql.org/docs/current/explicit-locking.html) und
[die Datenbankuhr](https://www.postgresql.org/docs/current/functions-datetime.html) bereit.
Alle Wettbewerber müssen dieselbe beschreibbare Datenbank verwenden. Deren
Recovery-/Failover-Richtlinie muss committete Epochen bewahren. Hierbei handelt es
sich um datenbankgestützte Koordination, nicht um ein unabhängiges Raft-Quorum oder
ein repliziertes Omnitron-Befehlslog.

### Autorität und Effect Fencing {#authority-and-effect-fencing}

Ein Worker lässt einen verwalteten Stack-Stopp erst zu, nachdem er die
Ed25519-Signatur des Controllers verifiziert und das aktuelle Lease auf dem
beschreibbaren PostgreSQL-Primary gelesen hat. Der signierte Plan bindet das
registrierte Cluster und den Node, das Quellprojekt und den Stack, die
Owner-Revision, Anwendungsgenerationen, unveränderliche Container-IDs sowie die
Ablaufzeit. Der Worker merkt sich die höchste akzeptierte Epoche in seinem
persistenten Zustand. Zwischen dem Herunterfahren der Anwendung, der Stilllegung
der Infrastruktur und dem Entfernen der Container prüft er die Autorität erneut.
Ein verlorenes Lease kann zu einem teilweisen Stopp führen. Prüfen Sie das Ergebnis
pro Node und holen Sie vor dem Fortfahren einen neuen Plan vom aktuellen Leader ein.
Arbeiten, die vor einer Übergabe zugelassen wurden, können noch abgeschlossen werden.
Ein nicht erreichbarer Node bleibt unbestätigt.

Verwenden Sie `PostgresLeaseStore.withLease` für Effekte innerhalb derselben
PostgreSQL-Transaktion. Das Recipient-Protokoll unterstützt `stack.stop` und
`stack.resume-installed`. Die Wiederherstellung (Recovery) bindet den letzten
Node-Stopp, die Anwendungsgenerationen, das beibehaltene Release, die
Startkonfiguration und die Platzierung an eine neue signierte Operation. Jeder Node
prüft das aktive Lease, bevor er seinen Owner öffnet und bevor er jeden Start
ausführt. Ein bereits zugelassener Start darf über einen Führungswechsel hinweg
abgeschlossen werden. Spätere Starts erfordern aktuelle Autorität. Ein Recovery-Plan
hat ein fünfminütiges Zulassungsfenster. Neue Deployments und
Infrastruktur-Provisioning benötigen separate Recipient-Adapter. Siehe
[Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications). Ein
zustandsbehafteter Failover erfordert zusätzlich ein durch den Datendienst
durchgesetztes Fence. Siehe die [Delivery Gates](./release-readiness.md).

Der Controller begrenzt die lokale Aktualität bereits **vor** seiner
Datenbankanfrage mittels monotoner Zeit und einer Wall-Clock-Ablaufsicherung für
Host-Suspension (und prüft `NodeLease.authorizeRenewal`, bevor er ein Lease
verlängert). Eine verzögerte Antwort kann keine neue volle Lebensdauer starten. Ein
Datenbankfehler, eine fehlgeschlagene Verlängerung oder eine abgelaufene Bestätigung
macht den Controller zum Follower. Ausstehende Anfragen können ihn nach einem
Herunterfahren oder einem vom Operator angeforderten Step-Down nicht wiederbeleben.

### Controller oder Worker registrieren {#enroll-a-controller-or-worker}

Wenden Sie die Omnitron-Migration `016_cluster_lease` auf die gemeinsame
Autoritätsdatenbank an. Konfigurieren Sie die Service-Umgebung des Daemons mit
`OMNITRON_CLUSTER_DATABASE_URL`. Geben Sie Controllern `SELECT`, `INSERT` und
`UPDATE` auf `titan_database_leases`. Worker benötigen nur `SELECT`. Entfernte
Verbindungen erfordern `sslmode=verify-full`. Verwenden Sie eine
Datenbank-Failover-Richtlinie, die bestätigte Lease-Schreibvorgänge bewahrt.

Setzen Sie die folgenden Felder in der privaten `$OMNITRON_HOME/config.json` der
Instanz. Verwenden Sie bei allen Teilnehmern dieselbe Cluster-ID und pro
Installation eine eindeutige, stabile Recipient-ID. Verankern Sie die passende
`nodeId` jedes Ziels in seiner Stack-Topologie. Die Adresse eines Nodes kann sich
unabhängig von der Identität ändern, die eine Zuweisung angenommen hat.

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
lokale Fleet-Identität. Die persistente Registrierung eines Workers lehnt beim
Neustart eine fehlende Konfiguration oder eine abweichende Identität ab. Gewöhnliche
Flotten mit einem einzigen Controller können den deaktivierten Standardmodus nutzen.

## `OmnitronCluster`-RPC-Service {#omnitroncluster-rpc-service}

| Methode | Auth | Wirkung |
| --- | --- | --- |
| `getClusterState()` | Viewer/Operator/Admin oder Control-Plane-Service | Koordination, Autoritätsgrund, Epoche, beobachteter Leader und Lease-Aktualität |
| `stepDown()` | Administrator | Lokal herabstufen, diese Epoche freigeben und ein Lease-Intervall warten, bevor erneut konkurriert wird |
| `isLeader()` | Viewer/Operator/Admin oder Control-Plane-Service | Ob dieser Controller aktuell über eine bestätigte, frische Zuteilung (Grant) verfügt |

```bash
omnitron cluster status
omnitron cluster step-down
```

Der Status umfasst `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` sowie
die von diesem Backend unterstützten Recipient-Operationen in `fencedOperations`.
Verwenden Sie `omnitron --json cluster status` in der Automatisierung.
`participant` unterscheidet zwischen Controller, registriertem Worker und
eigenständigem Daemon. Worker melden ihre registrierte Identität. Ein Legacy-Peer
ohne den Diagnose-Service liefert einen unbekannten Teilnahmestatus und einen
CLI-Exit-Code ungleich null. Der Recovery-Preflight prüft die Capabilities des
Prozess-Owners und die aufbewahrten Nachweise separat. `term` ist ein
Dezimal-Epochen-String oder `null`, wenn keine Autorität beobachtet wurde. Eine
abgelaufene Beobachtung hat keine `leaderId`. Das frühere Feld `votedFor` wurde
entfernt. Die CLI meldet dieselbe Autorität und dieselben Gründe, die auch an die
Node-Diagnose der Console zurückgegeben werden.

Kann eine Lease-Freigabe nicht bestätigt werden, meldet der Step-Down einen Fehler;
der lokale Controller bleibt herabgestuft und das Datenbank-Lease läuft regulär ab.
Es wird niemals behauptet, dass bereits ein anderer Controller übernommen hat. Das
Herunterfahren des Prozesses macht zudem ausstehende
Erwerbs-/Verlängerungsergebnisse ungültig, bevor die Autorität freigegeben wird.

### Upgrade-Grenze {#upgrade-boundary}

Bereiten Sie die additive Schemaerweiterung vor und bewahren Sie ein verifiziertes
Rollback-Artefakt auf, bevor Sie ein Backend ersetzen. Bestehende
Master-/Slave-Prozesse benötigen keine aktivierte Cluster-Koordination. Mischen Sie
in einer aktivierten Control Plane keine Legacy-Peer-Election-Controller mit
Lease-Controllern: Deaktivieren Sie die Legacy-Wahl auf allen Teilnehmern, bevor Sie
den neuen Koordinationsmodus zulassen. Diese Änderung allein überträgt weder laufende
Workloads noch beweist sie, dass ein zustandsbehafteter Failover sicher ist.

## Konfigurationssynchronisation — `ConfigSyncService` {#config-sync--configsyncservice}

Der Daemon erstellt einen Konfigurations-Hash-Tracker, wenn der Cluster-Start auf
einem Controller erfolgreich ist. Der Tracker stellt Vergleichs- und
Synchronisationshelfer bereit. Eine automatische Verteilung von Ecosystem-Dateien
zwischen Controllern ist beim Daemon-Start nicht verdrahtet. Stellen Sie geprüfte
Deklarationen auf jedem Controller unabhängig bereit.

## `OmnitronFleet`-RPC-Service — Node-Inventar {#omnitronfleet-rpc-service--node-inventory}

Getrennt von Clustern zu betrachten. Eine Fleet ist eine beliebige Menge
registrierter Nodes; sie benötigt keine Leader-Wahl.

| Methode | Auth | Wirkung |
| ------ | ---- | ------ |
| `listNodes()` | Viewer | Alle registrierten Fleet-Nodes |
| `getNode({nodeId})` | Viewer | Einen einzelnen Node anhand der ID |
| `getSummary()` | Viewer | Aggregierter Gesundheitszustand, Zähler |
| `registerNode(registration)` | Operator | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | Operator | Entfernen |
| `setRole({nodeId, role})` | Operator | Hochstufen / Herabstufen |
| `drainNode({nodeId})` | Operator | Eine Endpoint-Platzierungssperre setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | Operator | Die Platzierungssperre aufheben, wenn der Node-Heartbeat aktuell ist (`<= 30s`) und `drainRevision` übereinstimmt |
| `releaseOfflineNode({nodeId, drainRevision})` | Admin | Die Platzierungssperre auf einem Offline-Node aufheben und ihn als offline markieren |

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

`FleetSummary` meldet neben den Online-/Offline-Zählern auch `drainingNodes`. Das Draining setzt eine Zulassungssperre auf genau diesen Endpoint (`host` ohne Berücksichtigung der Groß-/Kleinschreibung + `port`), sodass neue Platzierungen ihn überspringen, während laufende Workloads online bleiben, bis sie explizit migriert oder gestoppt werden.

### Fleet-Liveness {#fleet-liveness}

Der Master-Scheduler aktualisiert seine eigene registrierte Zeile im konfigurierten Health-Check-Intervall. Der Gesundheitszustand und die Konnektivität entfernter Nodes stammen aus Prüfungen gegen registrierte Nodes sowie authentifizierten Mesh-Beobachtungen. Ein Aufrufer kann die Liveness eines beliebigen Nodes nicht einfach durch Angabe dessen ID aktualisieren.

Der Schwellenwert für die Offline-Erkennung der Fleet wird durch
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` gesteuert
(Standard: `90_000 ms`).

## `OmnitronNodes` — erweiterte Node-Verwaltung {#omnitronnodes--extended-node-management}

Der Fleet-Service hält die Live-Registry; `OmnitronNodes` hält
das **registrierte Inventar** (deklarierte Nodes, SSH-Zugangsdaten,
Gesundheitshistorie). Beide überschneiden sich, erfüllen aber unterschiedliche Zwecke.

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
- **Linux-Rollout & -Registrierung (Admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` sowie Delivery-,
  Preview-, Transition- und User-Pair-Operationen (insgesamt 56 öffentliche Methoden).

### Uptime-Balken {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` gibt den historischen
Gesundheitszustand aufgeteilt in Zeitsegmente (Buckets) zurück. Die Webapp nutzt
dies für die grün/gelb/roten Verfügbarkeitsbalken.

| Parameter | Standardwert (RPC-Methode) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 Min. pro Bucket) |

Jeder Bucket meldet die Ping-/Omnitron-Uptime als Anteil von `0.0–1.0`.
(Der Health-Monitor-Worker des Daemons führt ein längeres Aufbewahrungsfenster —
`retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — doch diese Werte steuern die
Speicherung der Prüfungen und nicht die Standard-Fensterung dieser Methode.)

## Zustandssynchronisierung — Service `OmnitronSync` {#state-sync--omnitronsync-service}

Der Master-Slave-Replikationsmechanismus. Slaves erfassen lokal Metriken, Logs, Traces und Alarmereignisse. Der Master ruft alle 15 Sekunden Batches über die authentifizierte Netron-Verbindung ab, verarbeitet sie und bestätigt anschließend die akzeptierten, doppelten oder explizit verworfenen IDs. Fehlgeschlagene Einträge bleiben ausstehend.

| Methode | Wirkung |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave-seitig: Ausstehende Daten abrufen, ohne auf die periodische Synchronisierung zu warten |
| `ackDrained({ids, receipt?})` | IDs atomar freigeben und ihr Ergebnis als festgeschrieben, verworfen oder nicht verifiziert protokollieren |
| `getSyncStatus()` | Gemessene Queue-Bytes und -Alter, dauerhafte Quittungshistorie, lückenloser Fortschritt und protokollierte Verluste |

Für vorgehaltene Verlaufsdaten verwenden Sie `readUnverifiedMetrics` und `acknowledgeReconciliation` über den [Abgleich durch den Controller](#reconcile-historical-metric-receipts). Die rein maschinellen Methoden `issueAlertDrill` und `inspectAlertDrill` stellen die Worker-Seite des [Alarmzustellungs-Drills](./observability.md#alert-drill) bereit.

### Verbindungs-Credentials {#connection-credentials}

Für registrierte Knoten öffnet der Controller immer einen Xec-SSH-Tunnel zum Daemon und übermittelt sein Bearer-Token ausschließlich an den numerischen Loopback-Listener. Ein erreichbarer öffentlicher TCP-Port allein erlaubt lediglich eine Liveness-Probe. Der integrierte Mesh-Dialer stellt für jeden Knoten ein fünfminütiges `service_role`-Credential aus. Er erneuert dieses Credential auf demselben Netron-Peer 30 Sekunden vor Ablauf und führt dabei gleichzeitige Aufrufe und Heartbeat-Lesevorgänge zusammen. Der SSH-Tunnel und laufende Operationen bleiben bestehen. Der Knoten prüft die signierte Identität und deren Ablaufzeit bei jedem Aufruf eigenständig.

Die Credential-Erneuerung hat ein Zeitlimit von zehn Sekunden. Ein Fehlschlag verhindert den Versand der wartenden Operation und baut die Verbindung mit einem neuen Credential erneut auf; eine Anwendungsmutation wird dabei nicht wiederholt. Eine abgelehnte Signatur löscht das zwischengespeicherte Signatur-Secret des Knotens, während ein Transport-Timeout nicht unterstellt, dass das Secret falsch ist. Der Mesh-Status stellt `credentialExpiresAt`, `credentialRefreshedAt` und `lastCredentialError` bereit, ohne Credential-Material preiszugeben. CLI und Console unterscheiden eine abgelaufene Identität von einer intakten, authentifizierten Verbindung.

Aktualisieren Sie den Master vor den Knoten, wenn Sie den Token-Ablauf pro Aufruf einführen: Ältere Master können die Identität eines zugelassenen Peers nicht erneuern. Ein benutzerdefinierter Dialer kann `refreshCredential` und `expiresAt` bereitstellen; nicht erneuerbare Credentials erfordern nach Ablauf eine neue Verbindung. Eine einfache, nicht authentifizierte Verbindung kann die Erreichbarkeit (Liveness) prüfen, aber nicht replizieren.

Die Mesh-Authentifizierung erfordert, dass der entfernte Daemon einen `service_role`-Principal mit begrenzter Gültigkeitsdauer bestätigt. Ein Ping weist lediglich die Erreichbarkeit nach. Das Auslesen einer Release-Version für die Zulassung, das Abfragen einer Outbox und das Absetzen von Befehlen erfordern allesamt den authentifizierten Peer. Wenn mehrere registrierte Knoten-IDs auf dieselbe Daemon-Adresse verweisen, bleibt diese Adresse für die Steuerung gesperrt, bis die Registrierung eindeutig ist.

Stack-Deployments verwenden denselben registrierten Daemon-Host, denselben Port und dieselbe optionale Knoten-ID wie das Mesh. Ein Fehler in der Registry oder im Trust-Store stoppt das Deployment noch vor dem SSH-Versand.

Vergleichen Sie beim SSH-Bootstrap den beobachteten Host-Fingerprint mit einer unabhängig als vertrauenswürdig bestätigten Kopie, bevor Sie ihn freigeben. Die Automatisierung verwendet den registrierten Pin für exakt diesen Host, SSH-Port und Benutzer. Ohne einen Pin erfordert Xec einen vorhandenen passenden Eintrag in der `known_hosts` des Controller-Kontos. Eine neue Maschine benötigt eine explizite Vertrauensentscheidung, bevor sie Credentials erhalten kann. [Host-Schlüssel prüfen und freigeben.](./terminal.md#verify-the-host-before-connecting)

### Sync-Konfiguration — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Ausgelegt für eine **eventually consistent** Replikation:
- Slaves puffern aktivierte Datenkategorien lokal im SQLite-WAL mit `synchronous=FULL`. Das konfigurierte Byte-Budget kann die ältesten noch nicht zugestellten Einträge verdrängen; diese Verluste werden protokolliert.
- Der Pull durch den Master wird nach einer authentifizierten Wiederverbindung fortgesetzt; fehlgeschlagene Einträge bleiben gepuffert.
- Verbindungswiederholungen nutzen exponentielles Backoff; Anwendungsprozesse laufen unabhängig weiter.
- Idempotente Batches — sicher wiederholbar.
- Konfliktlösung: Bei Konfigurationen gewinnt der Zeitstempel des Masters; Slave-Daten sind Append-only.

### Synchronisierungsablauf {#sync-flow}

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

Wenn der Master offline ist, laufen Slave-Anwendungen unabhängig weiter. Die Replikation hält Daten bis zum konfigurierten Pufferbudget vor. Sobald der Master zurückkehrt, werden ausstehende Daten in den nachfolgenden Durchläufen abgerufen; der Status bewahrt zudem den Nachweis über etwaige Verluste.

### Verbindung, Rückstau und Zustellung getrennt auslesen {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` und die Knotendetails in der Console verwenden dieselbe Interpretation über den browser-sicheren Einstiegspunkt `@omnitron-dev/omnitron/sync-reading`:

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

Ein verbundener RPC-Kanal weist die Erreichbarkeit nach, nicht die Replikation. Bevor der Master einen Fortschritt meldet, ist ein aktueller Status erforderlich. Eine leere Queue gilt als geleert (drained); eine kürzliche Bestätigung bei einer jungen Queue bedeutet, dass sie Schritt hält (keeping up). Ältere ausstehende Daten bedeuten, dass aufgeholt wird (catching up), und eine Queue ohne kürzliche Bestätigung liegt zurück (behind). Zeitspannen werden auf dem Quellknoten gemessen, sodass Uhrzeitabweichungen zwischen Hosts keine künstliche Verzögerung erzeugen.

Neue Knoten melden exakte UTF-8-Payload-Bytes. `bufferSize` umfasst ausstehende Payloads; `retainedBufferSize` schließt zusätzlich freigegebene Einträge ein, die auf ihre Aufbewahrungsfrist warten. Keiner der beiden Werte entspricht der Dateisystemgröße von SQLite, seinen Indizes oder dem WAL. Ein durch transaktionale Trigger gepflegtes Singleton in Verbindung mit indexierten Suchvorgängen liefert den Status, ohne bei jedem Abruf die gesamte Queue scannen zu müssen. Ältere Schemas nutzen einen gemessenen Fallback.

Das optionale `evidence`-Objekt übersteht sowohl einen Austausch des Daemons als auch die reguläre Aufbewahrungsbereinigung (Retention):

| Feld | Bedeutung |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Geltungsbereich der protokollierten Historie; für frühere Daten wird keine Garantie abgeleitet |
| `producedThrough` | Höchste lokal in diesem Puffer erzeugte Sequenznummer |
| `releasedThrough` | Lückenlose Sequenznummer, die nicht mehr aussteht; kann Verwürfe oder Verdrängungen einschließen |
| `committedThrough` | Lückenlose dauerhafte Payload-Quittungen ab `firstTrackedId`; endet bei einem ausstehenden, nicht verifizierten oder verlorenen Eintrag |
| `committedRows` | Einträge, die durch einen initialen Datenbank-Commit oder einen späteren Payload-gebundenen Abgleich bestätigt wurden |
| `discardedRows` | Dauerhaft abgelehnte Einträge, die nach Protokollierung der Ablehnung freigegeben wurden |
| `unverifiedRows` | Freigegebene Einträge ohne dauerhaften Payload-Nachweis |
| `evictedRows` | Nicht zugestellte Einträge, die aufgrund lokaler Pufferlimits entfernt wurden |
| `lastCommittedAt`, `lastLossAt` | Persistierte Zeitstempel für bestätigte Commits und bekannte Verluste |
| `reconciliation` | Nachträgliche `verifiedRows`, `restoredRows`, `lastReconciledAt` und Nachweisbereich (`master` oder `source`) |

Ein `unverifiedRows`-Zähler von null deckt diese protokollierte Epoche ab `firstTrackedId` ab. Ältere gepufferte Zeilen können `syncOutcome = NULL` aufweisen, weil ihr Empfänger aus einer Zeit vor der Quittungsbuchhaltung stammt. Dieses Fehlen belegt weder eine Persistierung noch einen Verlust; sie liegen außerhalb dieser Abgleichsgrenze (Reconciliation Frontier) und werden nicht stillschweigend zertifiziert.

Diese Sequenzfelder sind Strings, um die Ganzzahlpräzision zu erhalten. Liegt die Grenze vor dem ersten verfolgten Eintrag, bedeutet dies, dass noch keine lückenlose Quittung nachgewiesen wurde. Zähler gelten jeweils für die angegebene Tracking-Epoche. Verluste bleiben selbst dann sichtbar, wenn die Queue leer wird; ein Neustart oder ein Retention-Durchlauf darf sie nicht löschen.

Der Master persistiert das Ergebnis jeder Quittung in derselben Transaktion wie deren Daten. Eine verlorene Antwort und ein wiederholter Batch behalten dieses Ergebnis bei: Ein früherer Verwurf wird niemals zu einem festgeschriebenen Duplikat. Schlägt das Protokollieren eines Verwurfs fehl, belässt die Quelle diesen Eintrag als ausstehend. Ab Migration `015_persistent_metrics` werden Metriken in derselben Transaktion über den PostgreSQL-Adapter von Titan geschrieben. Erfolgreiche Quittungen belegen daher sowohl das Festschreiben des Payloads als auch des zugehörigen Ledger-Eintrags. Der ursprüngliche Messzeitstempel und der authentifizierte Quellknoten bleiben erhalten.

Auf aktualisierten Slave-Daemons schreibt der SQLite-Adapter von Titan den Diagrammverlauf und die Replikations-Outbox in einer einzigen Transaktion. Ein fehlgeschlagener Outbox-Schreibvorgang macht beides rückgängig; Wiederholungsversuche mit denselben Sample-IDs stellen keine Duplikate in die Queue. Dies ersetzt das Polling-Watermark, das verzögerte Samples überspringen konnte. Die Aufbewahrungsbereinigung von Diagrammdaten entfernt niemals noch nicht zugestellte Outbox-Einträge.

Historische `unverifiedRows` werden durch ein Upgrade nicht automatisch hochgestuft. Ein älteres In-Memory-Ziel hat möglicherweise Werte empfangen, ohne deren ursprüngliche Samples zu persistieren. Ältere Knoten können sofort neue dauerhafte Quittungen empfangen, benötigen jedoch ein eigenes Backend-Update, um die atomare lokale Outbox zu erhalten. Pufferlimits und Zähler für bekannte Verluste gelten weiterhin; siehe [Diagnose der Metrik-Persistenz](./observability.md#metric-persistence-and-confirmation).

### Historische Metrikquittungen abgleichen {#reconcile-historical-metric-receipts}

Verwenden Sie `omnitron --json node reconcile <node>`, um vorgehaltene, freigegebene Metrikeinträge zu prüfen. Fügen Sie `--restore` hinzu, wenn die identifizierte Historie repariert werden soll. Seiten sind durch Eintragsanzahl und Bytes begrenzt, fixieren die Quellepoche/Grenze und geben einen Keyset-Cursor zurück. Die reguläre Erfassung und Replikation laufen unabhängig weiter.

Ein Sample stimmt nur dann überein, wenn Metrikname, Anwendung, Quellknoten, Labels, ursprünglicher Zeitstempel und Wert übereinstimmen. Neu abgetastete (resampled) Diagramme sind keine exakten Quellsamples. Die Wiederverwendung einer Identität mit abweichendem Inhalt lässt die Transaktion fehlschlagen. Fehlende Verlaufsdaten werden mit derselben stabilen Sample-Identität und demselben Titan-PostgreSQL-Adapter wie bei der regulären Erfassung wiederhergestellt. Das Wiederherstellen eines alten Datenpunkts ersetzt nicht den aktuellen Gauge-Wert.

Das Journal `sync_reconciliations` des Masters protokolliert einen neuen `present`- oder `restored`-Nachweis, den Payload-Hash, die Sample-Identität, die Quellepoche, das ursprüngliche Ledger-Ergebnis, die Quittungs-ID und den Verifizierungszeitpunkt. Wiederhergestellte Samples, Nachweise und Summenzähler werden gemeinsam festgeschrieben. Die ursprüngliche `sync_ingested`-Angabe bleibt erhalten: Eine heutige Reparatur beweist nicht, dass der frühere Empfänger die Daten bereits bei der ursprünglichen Zustellung festgeschrieben hat.

Auf der Quelle muss der Nachweis mit dem noch vorgehaltenen, unveränderlichen Payload und der Epoche übereinstimmen. Ihr Journal, die Verringerung von `unverifiedRows` und die Erhöhung von `committedRows` werden in einer einzigen SQLite-WAL/FULL-Transaktion festgeschrieben. Die Bestätigung reserviert den SQLite-Writer vor dem Lesen des Quell-Snapshots, sodass eine gleichzeitige Live-Erfassung ein verzögertes Read-to-Write-Upgrade nicht ungültig machen kann. Die ursprünglichen Werte `syncOutcome` und `syncedAt` bleiben unverändert. Wiederholte Seiten und verlorene Antworten können einen Eintrag weder doppelt zählen noch doppelt wiederherstellen. Versuchen Sie denselben Cursor nach einem Fehler erneut; ein Zurücksetzen der Queue oder eine Datenbankwiederherstellung ist nicht erforderlich. Andere Kategorien, bereinigte Payloads, abgelehnte Einträge, widersprüchliche Inhalte und eine andere Epoche können über diesen Pfad zur Metrikwiederherstellung nicht zertifiziert werden.

Das optionale Journal verfügt über eine eigene, mit Prüfsummen gesicherte `sync_reconciliation_migrations`-Historie, die den öffentlichen Migrations-Runner von Omnitron über Titan/Kysera nutzt. Es fügt zwei Tabellen hinzu und lässt die Kern-Registry unverändert. Ein geprüfter Worker, der mit demselben Code erstellt wurde, kann einen älteren Knoten parallel zu dessen laufendem Daemon abgleichen, ohne die Eigentümerschaft der Anwendung oder Service-Units zu ändern. Pinnen und verifizieren Sie den Worker, verwenden Sie die vorhandenen nativen Abhängigkeiten des Knotens und testen Sie zuerst das erneute Öffnen seiner Datenbank mit der älteren Runtime. Die reguläre CLI nutzt RPC und installiert niemals implizit einen Worker.

Die Wiederherstellung respektiert `monitoring.metrics.historyMaxAge`; bereits festgeschriebene Daten, die nach Ablauf der Aufbewahrungsfrist fehlen, werden nicht stillschweigend wiederhergestellt. Ein Nachweis dokumentiert einen vergangenen Commit, nicht eine unbegrenzte Payload-Aufbewahrung oder die Verfügbarkeit von Replikaten bzw. Backups. Nachweisjournale speichern Hashes und Identitäten unabhängig von der Diagramm- und Queue-Aufbewahrung, ohne vollständige Payloads vorzuhalten. Solange eine ungelöste historische Lücke oder ein protokollierter Verlust besteht, bleibt die lückenlose Grenze konservativ und kann an ihrer bisherigen Position verharren. Sie rückt über diese Unsicherheit erst dann hinaus, wenn alle Lücken geklärt sind und kein bekannter Verlust mehr besteht. CLI und Console unterscheiden verifizierte/wiederhergestellte Zählerstände von einer ungeklärten Historie; ein unlesbares Nachweisjournal bleibt ein expliziter Diagnosefehler.

### Historie vor Zustellungsbelegen {#history-before-delivery-receipts}

Daten vor `firstTrackedId` verfügen über keinen ursprünglichen dauerhaften Zustellungsnachweis. Der reguläre Befehl `node reconcile` bleibt bewusst innerhalb der nachverfolgten Grenze. Ein separates Audit der aufbewahrten Historie kann feststellen, was aktuell vorhanden ist, ohne die ursprünglichen Zusicherungen umzuschreiben oder diese Grenze nach hinten zu verschieben.

Gehen Sie bei der Wiederherstellung älterer Historien in dieser Reihenfolge vor:

1. Sichern Sie konsistente SQLite-Snapshots auf ihren Ursprungsknoten, bevor die Queue-Retention weitere Nachweise entfernt. Inventarisieren Sie ältere Snapshots und PostgreSQL-Backups; schließen Sie Validierungsdatenbanken sowie synthetische Smoke-Test-Datensätze aus.
2. Überprüfen Sie überlappende Quellidentitäten anhand ihres vollständigen Inhalts. Führen Sie wiederholte Snapshots über die ursprüngliche Buffer-Sequenz oder Log-UUID zusammen. Dokumentieren Sie Quelldatei-Hashes, exakte Zeitgrenzen, Zeilenanzahlen und eventuelle fehlende Sequenzbereiche.
3. Prüfen Sie abgegrenzte Seiten gegen das Zielsystem. Eine Metrik muss mit ihrem ursprünglichen Namen, Wert, Zeitstempel und normalisierten Labels übereinstimmen. Ein neu abgetasteter Gauge ist kein ursprünglicher Messwert. Alte SQLite-Logs haben Millisekunden statt ihrer übertragenen Mikrosekundensequenz gespeichert: Vergleichen Sie auf Ebene der aufbewahrten Präzision, einschließlich aller strukturierten Felder und der Anzahl gleicher Datensätze.
4. Stellen Sie nur fehlende berechtigte Datensätze wieder her. `reconcileHistoryPage` verwendet den PostgreSQL-Transaktionsadapter von Titan; Payloads, Seitennachweise und Fortschrittszähler werden gemeinsam mit dauerhaften PostgreSQL-Einstellungen per Commit festgeschrieben. Halten Sie den authentifizierten Transport, die native Runtime und die Speicher-/Seitenbudgets im geprüften Maintenance-Worker explizit. Der Daemon installiert oder startet niemals implizit einen solchen Worker.
5. Wiederholen Sie nach der Wiederherstellung einen schreibgeschützten Inhaltsvergleich. Bewahren Sie die Snapshots und den Auditbericht auf, einschließlich etwaiger ungelöster Bereiche oder Präzisionseinschränkungen.

Rohdateien können zusätzliche Events liefern, die in Datenbank-Snapshots fehlen. Bewahren Sie die Originaldateien auf ihrem Host auf, einschließlich eines festgelegten Bytebereichs bei aktiven Dateien. Importieren Sie nur Datensätze mit einem vertrauenswürdigen absoluten Zeitstempel und eindeutiger Event-Identität. Prüfen Sie vor dem Einfügen sowohl den vollständigen strukturierten Inhalt als auch Zeitstempel und Nachricht des vorhandenen Events: Eine Abweichung bei den Metadaten ist ein expliziter ungelöster Fall und keine Erlaubnis, ein Duplikat anzulegen oder die alte Zeile zu überschreiben. Archivieren Sie undatierte Zeilen und unvollständige mehrzeilige Datensätze; die Anzahl physischer Zeilen entspricht nicht der Anzahl verlorener Events.

Eine Zeit-/Nachrichtenkollision lässt sich nur mithilfe zusätzlicher Identitätsnachweise auflösen. Beispielsweise können zwei benachbarte Lifecycle-Datensätze innerhalb derselben Millisekunde unterschiedliche `workerId`-Werte angeben. Vergleichen Sie die Originalzeilen, ihre Hashes und alle gespeicherten Felder, bevor Sie sie als zwei getrennte Events behandeln. Ein abweichender Metadatenwert allein beweist nicht, ob ein Event fehlt oder ob dasselbe Event transformiert wurde.

Erfassen Sie eine geprüfte Wiederherstellung als neues `HistoryManifest` mit `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (aus `historyGapDigest`), `evidenceDigest` und einer prägnanten `explanation`. Die Referenz muss zu einer bereits verifizierten Quelle auf demselben Knoten und in derselben Kategorie passen, mit einer bekannten positiven Lückenanzahl, die der erwarteten Anzahl der neuen Quelle entspricht. Das ursprüngliche Manifest und die Seitennachweise bleiben unverändert. Unbekannte Anzahlen, geänderte Fingerprints, konkurrierende Wiederherstellungen und abgelaufene Datensätze können keine Lücke schließen. Erst die abschließende Transaktion mit jeder erwarteten Zeile und der korrekten Hash-Kette legt den separaten Wiederherstellungsnachweis offen. Es handelt sich hierbei um geprüfte Wartungsvorgänge und nicht um einen neuen RPC, der beliebige Auflösungs-Flags akzeptiert.

`sync_history_sources` speichert unveränderliche Manifeste und den Fortschritt; `sync_history_pages` speichert geordnete Seiten-Hashes und Commit-Ergebnisse. Ihre separate, mit Prüfsummen versehene Migrationshistorie nutzt den Omnitron/Titan/Kysera-Runner. Die Seiten bilden eine Hash-Kette, deren abschließender Digest und Gesamtzeilenzahl mit dem Quellmanifest übereinstimmen müssen. Bei einer verlorenen Antwort kann dieselbe Seite erneut eingespielt werden; geänderte Daten, eine unterbrochene Kette oder eine widersprüchliche Identität lassen die Transaktion fehlschlagen. Ein Teilimport bleibt explizit partiell. Die reguläre Ingestion, Live-Gauges, Quellzähler und die Anwendungs-Ownership bleiben davon unberührt.

Prüfen Sie die Abdeckung mit `omnitron node check <node>` oder klappen Sie in der Knoten-Diagnose der Console **History before receipts · coverage and gaps** auf. Beide lesen dasselbe `history`-DTO: Zeitgrenzen der Quelle, geprüfte/erwartete Zeilen, vorhandene/wiederhergestellte Anzahlen, Verifizierungszeitpunkt, aufbewahrte Zeitstempelpräzision und explizite Lücken. Eine wiederhergestellte Lücke zeigt ihre Erklärung, den Verifizierungszeitpunkt und die separate Quell-ID unter `resolved` an; ungelöste Lücken bleiben sichtbar. Ein verifizierter Quellbereich zertifiziert keine frühere Historie. Eine unbekannte Anzahl fehlender Zeilen bleibt unbekannt; eine leere Queue kann sie nicht zu null machen.

Beachten Sie während der Reparatur die konfigurierte Retention-Policy. Die Metrik-Wiederherstellung lehnt Punkte außerhalb ihres Historienhorizonts ab. Fehlende Logs außerhalb des gewählten Log-Horizonts werden als `expiredRows` gezählt und verbleiben in den aufbewahrten Quellarchiven; sie werden nicht erneut eingefügt, nur um sofort wieder bereinigt zu werden. Commit-Nachweise beschreiben ein Audit zu einem bestimmten Zeitpunkt, keine dauerhafte Aufbewahrung jeder Payload. Datenbank-Backups können vorhandene Log-UUIDs und deren vollständigen Inhalt unabhängig belegen, ohne eine zweite Kopie in der Live-Tabelle anzulegen.

### Reproduzierbare native Node-Bundles {#reproducible-native-node-bundles}

Bereiten Sie native Daemon-Updates parallel zur laufenden Version vor. Ein Bundle, das eine `package-lock.json` enthält, wird mit `npm ci --omit=dev` installiert; der Installer lehnt jede Änderung an diesem Lock vor der Veröffentlichung des Kandidatenverzeichnisses ab. Ältere Bundles ohne Lock behalten ihren Installationspfad bei, jedoch sind die Versionen ihrer transitiven Abhängigkeiten nicht eingefroren. Fügen Sie bei der Vorbereitung eines wiederholbaren Fleet-Rollouts ein Lock hinzu und validieren Sie es.

Installation und Aktivierung erfolgen getrennt. Die Installation prüft den Archiv-Hash, installiert in ein neues Geschwisterverzeichnis, führt die CLI aus und protokolliert den resultierenden Abhängigkeitsbaum. Bei Wiederverwendung dieser Version wird der vollständige Installationsbeleg überprüft. Ein laufendes Release wird dabei nicht direkt vor Ort repariert. Native Abhängigkeiten müssen für das Betriebssystem, die Architektur und die Node-Runtime des Zielsystems erstellt und getestet werden; eine eingefrorene macOS-Runtime ist kein Linux-Bundle.

Ein Daemon, der weiterhin Anwendungsprozesse besitzt, benötigt für ein vollständiges Knoten-Update einen kontrollierten Neustart. Erfassen Sie zuerst das exakte Inventar laufender und gestoppter Anwendungen, die Projekt-Boot-Policy, die aktuelle Framework-Version, die Service-Unit, den privaten Zustand sowie die Replikations-Queue. Jede Anwendung muss deklarieren, ob ihre Abhängigkeiten eigenständig sind, oder einen reversiblen Framework-Binding-Vertrag bereitstellen. Verifizieren Sie vor der Wartung sowohl das Kandidaten-Binding als auch die Wiederherstellung des vorherigen Bindings anhand isolierter Kopien. Bewahren Sie Anwendungs-Releases, Zugangsdaten und Daten während eines Rollbacks auf; stellen Sie niemals eine alte Replikationsdatenbank über Einträge hinweg wieder her, die nach dem Backup erfasst wurden.

Vor der Aktivierung liest Omnitron die auf dem Datenträger gespeicherten Bootstrap-Deklarationen zuvor aktiver Anwendungen mit dem isolierten Reader des Kandidaten, der ausführenden Node-Binärdatei, den Preload-Argumenten, dem Arbeitsverzeichnis und der privaten Umgebung aus. Ein fehlgeschlagener Lesevorgang lehnt den Übergang ab, bevor ein Prozess gestoppt oder eine Abhängigkeit neu gebunden wird; CLI und Console erhalten denselben Upgrade-Fehler. Die Umgebung verbleibt auf dem Knoten und wird nicht in Inventar- oder Wiederherstellungsbelege geschrieben. Identische Bootstrap-Pfade werden einmalig geprüft, Offline-Anwendungen werden nicht importiert, und klassische Anwendungen bleiben durch ihre Binding- und Health-Verträge abgedeckt. Für den Lesevorgang gilt ein Gesamtzeitlimit von zwei Minuten. Dies validiert den Loader gegen die aktuellen Anwendungs-Bindings, ersetzt jedoch nicht das Testen der Kandidaten-Bindings auf isolierten Kopien.

Ein Auslesen der Deklaration importiert nicht jedes Worker-Modul. Prüfen Sie vor dem Umschalten einer isolierten oder gepinnten Anwendungs-Runtime deren vollständigen physischen npm-Abhängigkeitsgraphen sowie Paket-Hashes und native Addons. Eine als `process`, `buffer` oder `events` deklarierte Abhängigkeit ist ein npm-Paket, auch wenn Node über ein Builtin mit demselben Namen verfügt; ein Manifest, das das Builtin einsetzt, kann eine Hash-Prüfung bestehen, aber bei einem Import wie `process/` fehlschlagen. Bewahren Sie den Verifier und den Abhängigkeits-Snapshot jeder Registrierung zusammen mit ihren Artefakten auf und weisen Sie unvollständige Snapshots zurück, bevor Anwendungen gestoppt werden.

Aktualisieren Sie jeweils nur einen Knoten auf einmal. Verifizieren Sie die Health-Prüfung, die RPC-Authentifizierung und den Replikationsfortschritt jeder zuvor laufenden Anwendung, bevor Sie zum nächsten Knoten übergehen. Ein laufender Daemon allein genügt für diese Prüfung nicht. Der [Backend-Handoff-Workflow](./backend-handoff.md) steht erst nach einem separat vorbereiteten Übergang des residenten Owners zur Verfügung; ein reguläres Bundle-Upgrade ändert weder die Prozess-Ownership noch das Systemkonto stillschweigend.

### Rolling Upgrades und Datenbankaustausch {#rolling-upgrades-and-database-replacement}

Aktualisieren Sie den Master und die Knoten unabhängig voneinander. Neue Master hängen einen versionierten Beleg mit `committedIds` und `discardedIds` an; alte Knoten ignorieren das zusätzliche Feld. Neue Knoten akzeptieren weiterhin alte Bestätigungen und erfassen sie als nicht verifiziert. Ein Worker, der ausschließlich an einen benutzerdefinierten Empfänger pusht, muss vor dem Upgrade seines Controllers authentifiziertes Pull unterstützen. Prüfen Sie vor dem Fortsetzen des Rollouts auf einen aktuellen Mesh-Status und einen neuen Beleg.

Bestehende ausstehende IDs bleiben während der SQLite-Migration unverändert. Neu angehängte Einträge verwenden bei der Übertragung eine persistente zufällige Buffer-Epoche und Sequenz. Eine neue lokale Datenbank kann daher im Master-Ledger nicht mit den IDs der vorherigen Datenbank kollidieren. Ein Beleg aus einer anderen Epoche wird abgelehnt. Das Wiederherstellen eines Datenbank-Snapshots ist nicht gleichbedeutend mit dem Anlegen einer neuen Datenbank: Stellen Sie den gesamten Zustand gemeinsam wieder her und stimmen Sie das Replay mit dem Master ab. Kopieren Sie keine Tabellen und setzen Sie Sequenzen nicht manuell zurück.

SQLite-Nachweise verwenden den öffentlichen Migrations-Runner von Omnitron auf Basis von Titan und Kysera. Schemaänderungen und Migrationshistorie werden gemeinsam per Commit festgeschrieben. Die Migration ist additiv und besitzt keinen destruktiven automatischen Rollback. Ältere Master können neue Knoten-Batches bestätigen, ihre Belege bleiben jedoch nicht verifiziert. Sobald ein Knoten epochenqualifizierte IDs ausgibt, erfordert ein Downgrade seines Binaries einen expliziten Kompatibilitätsplan: Ein älterer Producer würde zu numerischen IDs zurückkehren und könnte einen ausstehenden Eintrag unter einem anderen Ledger-Schlüssel erneut senden. Backend-Kompatibilitätsprüfungen decken sowohl Master- als auch lokale Knoten-Migrationsregister ab. Die Master-Migration `014_replication_receipts` markiert historische Ergebnisse als nicht verifiziert, da frühere Verwerfungen nicht zuverlässig abgeleitet werden können. Das Deduplizierungs-Ledger besitzt ein Aufbewahrungsfenster; es ist kein unbegrenztes Exactly-once-Archiv.

## Linux-Systemupdate ausliefern {#linux-system-delivery}

Ein registrierter Linux-Host kann einen qualifizierten Operator und einen Host-Plan erhalten, während seine aktuellen Dienste weiterlaufen. Behandeln Sie Auslieferung und Aktivierung als getrennte Freigaben. Verwenden Sie ein Administratorkonto und bewahren Sie die ursprünglichen Inbox-IDs, Manifest-Digests und Reviews für jeden Host auf.

| Phase | Befehl | Aufzubewahrende Nachweise |
| --- | --- | --- |
| Host identifizieren | `omnitron fleet rollout delivery-recipient <node>` | Gepinnte administrative Registrierung. Dies liest den Controller-Datensatz, ohne den Node zu kontaktieren. |
| Receiver-Archiv zulassen | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokales Katalog-Review des Originalarchivs und unabhängiger Qualifikationsnachweis. |
| Receiver binden | `omnitron fleet rollout import-receiver <binding>` | Lokale Inbox-ID und Manifest für den ausgewählten Empfänger. |
| Receiver installieren | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` gibt einen Digest zurück. `install` und `inspect` erfordern diesen Digest und das Original-Manifest. Volume-Budgets vor der Übertragung und nach dem Entpacken reservieren `runtimeReserveBytes` (1/64 der Kapazität, 1–8 GiB) zuzüglich Archiv, Verifier, Quelle, Kopie und Rundung auf `/root` und `/root/.omnitron-maintenance/runtime/releases` (sofern vollständige Volume-Messwerte vorliegen, fügen Defizit-Ablehnungen exakte Byte-Fehlbeträge pro Rolle an). Bestätigte Reserve-Ablehnungen vor dem Kopieren protokollieren `runtime-copy-refused` (`copy-refused.json`, Audit `refused-before-copy`); ein leerer Slot mit unbekanntem Ergebnis protokolliert `passive-receiver-vacancy` (`replayAuthorized: false`). Verwenden Sie `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` mit einem unabhängigen installierten Inspector, um einen unaufgelösten passiven Receiver abzuschließen, ohne die ursprüngliche Installation erneut abzuspielen. Das Ausmustern eines passiven Receiver-Uploads protokolliert eine dauerhafte `upload-retired.json`-Empfangsbestätigung, sodass ein nachfolgendes Katalog-Staging `verify-tree` nur auf ausgemusterten Slots ausführt, bevor auf die reguläre Katalogübertragung zurückgegriffen wird. Die Installation lässt die Runtime-Auswahl unverändert. |
| Operator oder Plan importieren | `omnitron fleet rollout delivery-import <binding>` | Eine separate lokale Inbox und ein separates Manifest für jede Auslieferung. |
| Eingaben ausliefern | `omnitron fleet rollout delivery <operation> <inboxId>` | Bewahren Sie den Empfänger-Digest aus `review` auf. Verwenden Sie ihn für `operator` oder `plan` sowie für spätere `inbox-status`- oder `inspect`-Aufrufe. Das Kernel-Katalog-Staging (`stageCatalogRuntime`) verwendet das aufbewahrte `runtime.tgz` eines verifizierten passiven Receivers über stdin wieder, ohne identische Bytes erneut hochzuladen. |
| Wechsel prüfen | `omnitron fleet rollout system-transition prepare <inboxId>` | Verwenden Sie die **Plan**-Inbox, ihr Manifest, das Empfänger-Review und die native Auswahl-Revision. Prüfen Sie vor der Freigabe die zurückgegebenen Stacks sowie die Anwendungs- und Container-Anzahlen. |
| Direkten Wechsel beobachten, versiegeln oder revalidieren | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` validiert aufbewahrte Runtime-Vorschauen und den gespeicherten Rollback-Boot (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` liefert bei einem Fehler eine begrenzte `refusal-<hostReview>-<uuid>.json`-Diagnose, ohne `prepare` zu wiederholen; `observe-external --review <sha256>` gleicht eine unabhängig abgeschlossene Direktinstallation auf einem noch nicht versuchten Schema-5-Plan mithilfe des akzeptierten `runtime update status --journal`-Quittungs-Digests des Hosts ab; `system-seal` (oder `xec update seal-deploy`) versiegelt eine unbestätigte direkte Vorbereitung über einen unabhängigen verifizierten Operator, ohne einen Austausch zu starten; `system-revalidate` (oder `xec update revalidate-deploy`) erneuert eine versiegelte Preserved-Stack-Startauswahl einmalig über einen unabhängigen Erneuerungs-Operator mit dauerhaften Attempt-/Ack-/Verification-Einträgen (`node.system-transition.revalidate.<op>`). |
| Linux-User-Manager-Paar | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Schreibgeschütztes Enrollment (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), Bereitstellen eines qualifizierten User-Manager-Operator-Archivs (`xec host-operator --user-pair`), Beobachten und Ausliefern eines `userDeploymentPolicy`-Schema-1-Plans sowie Ausführen oder Beobachten des freigegebenen residenten User-Pair-Befehls (`xec update deploy <policy>` mit `kind: 'user'`). |

Dies sind Befehlsnamen. Verwenden Sie `--help` der gepinnten CLI für die erforderlichen Eingaben.
Nur `apply` der Transition kann den geprüften Wechsel anfordern. Sowohl `apply`
als auch `recover` erfordern zusätzlich zum Empfänger-Digest in `--recipient-review`
den ursprünglichen Vorbereitungs-Digest in `--review`.

#### Leeren Linux-Host als residenten Slave in Betrieb nehmen {#commission-empty-linux-slave}

Für einen neuen Linux-Host ohne bislang installierte Omnitron-systemd-Dienste (sowohl der
System- als auch der User-systemd-Manager melden `omnitron-owner.service` und
`omnitron-daemon.service` als nicht vorhanden) nehmen Sie das gestoppte Unit-Paar in drei
getrennten Schritten in Betrieb:

1. Prüfen und schreiben Sie unter dem dedizierten Nicht-Root-Dienstkonto (mit `OMNITRON_HOME`
   gleich dessen `~/.omnitron`) ausschließlich die residente Slave-Richtlinie
   (`config.json` mit `executionHost.enabled: true`, nachverfolgt durch
   `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check`, gefolgt von
   `omnitron --json service initialize-system-slave <review>`.
2. Bereiten Sie unter demselben dedizierten Konto die System-Units mit
   `omnitron service install --scope system --prepare` vor und veröffentlichen Sie anschließend
   den ersten privaten Supervisionsdatensatz (`supervision.json` und `execution/`, nachverfolgt
   durch `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check`, gefolgt von
   `omnitron --json service publish-initial-system-plan <review>`.
3. Prüfen, installieren oder beobachten Sie als Host-Administrator (`root`, unter Verwendung
   einer unabhängigen verifizierten Runtime in einer sauberen Umgebung mit `HOME=/root` und
   ohne `OMNITRON_HOME`, `NODE_OPTIONS` oder `NODE_PATH`) das gestoppte `/etc/systemd/system`-
   Unit-Paar (wobei Marker unter `/var/lib/omnitron-system-pair` geschrieben werden und bei
   `partial` mit Exit-Code `1` beendet wird):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Für den unbeaufsichtigten direkten Kalt-Austausch A→C aller drei Rollen unter Linux-systemd
(einschließlich systemd 249 unter Verwendung literaler `systemd-run`-Argumente) verwenden Sie
`xec update deploy <policy>` oder `xec update host-auto <policy>`, wenn Kandidat C
`directPairRestartProtocol: 1` ankündigt (qualifiziert auf Node `22.23.4` oder `24.10.0`
mit zwei aufeinanderfolgenden nativen Build-Receipts `[A, C]`, inklusive Probelauf eines
automatischen Rollbacks nach 3 fehlerhaften Checks über mindestens 30s). `xec update deploy`
persistiert `acceptedUnits` (SHA-256-Fingerabdrücke der Owner-/Guardian-Units) in
`operation.json` für das nächste Policy-Enrollment, unterstützt `releaseTrees` in der Richtlinie
zur Verifizierung genehmigter Anwendungsbaum-Verschiebungen vor dem Staging, bei der Abnahme
sowie beim Rollback und bereinigt nach dauerhafter Abnahme ausschließlich verifizierte doppelte
Inbox-`runtime.tgz`-Dateien (während reguläre Nachfolge-Receiver-Installationen mit
`receiverRetentionProtocol: 1` nur das doppelte `source/` und `runtime.tgz` des vorherigen
Uploads unter einem Lease ausmustern, sofern ausreichend RPC-Budget verbleibt – niemals bei
`inspect` – und der Controller nach bestätigten Linux-Kaltupdates im System- oder User-Scope
automatisch aufeinanderfolgende akzeptierte Rollout-Kanten ableitet und ein separates
Aufbewahrungs-Lease auslöst — `service system-transition retire --retention <hex>` oder
`service user-pair-retention --request <hex>` —, wobei alle vier lokalen SQLite-Stores,
aktive Prozesse sowie Current-/Rollback-/Bootstrap-Artefakte überprüft werden, bevor die
abgelöste Runtime ausgehängt, entfernt und unter `node.runtime.retention` auditiert wird).
Prüfen Sie vor dem Übertragen großer Artefakte die belegte Host-Festplattennutzung mit
`pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(erzeugt eine schreibgeschützte Pipeline, die den SSH-Pin prüft, bevor begrenztes GNU `du`
mit Idle-Priorität bzw. bei `--tree capacity` die `df`-Kapazität/-Inodes für `/` und `/home`
ausgeführt wird). Bei Linux-User-Manager-Hosts (`kind: 'user'`) prüfen Sie den registrierten
Host schreibgeschützt mit `omnitron --json fleet rollout user-enrollment <file>`, registrieren
das verifizierte Operator-Archiv unter `$OMNITRON_HOME/user-pair-operators/<review>` mit
`xec host-operator <commit> ... --user-pair [--native-archive <file>]` und führen
`xec update deploy <policy>` für das Single-Review-Backend-Staging, das
Release-/Empfänger-gepinnte Gateway-Hold/Verify/Release
(`omnitron stack maintenance --user-hold <hex>`), die residente User-Pair-Übergabe
(`verifyManagedBoot`) sowie die nachgelagerte Ausmusterung höchstens einer unveröffentlichten
`.install-<token>`-Kopie eines zuvor ausgemusterten abgestürzten Installers aus. Verwenden Sie
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`, um
Archiv-Downloads anhand einer geprüften `NATIVE.json` von Reader-Locks zu trennen oder eine
private verifizierte GitHub-Actions-ZIP wiederzuverwenden,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`,
um eine unbestätigte direkte Vorbereitung ohne erneute Ausführung zu versiegeln,
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`,
um eine versiegelte Preserved-Stack-Startauswahl einmalig über einen unabhängigen
Erneuerungs-Operator zu erneuern,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`,
um einen veralteten `pending: 'prepare'`-Eintrag im lokalen Journal nach einer akzeptierten
Direktinstallation oder verifizierten historischen Verschiebung (niemals bei einem unsicheren
Apply) auszumustern, sowie `xec host-client`, um einen `0700`-Launcher zu erzeugen, der über
`runuser` Root-Rechte für die ausgewählte CLI des Dienstkontos abgibt.

**Falls eine Antwort verloren geht**, behalten Sie dieselbe Inbox bei. Verwenden Sie bei einer Receiver-Installation
`receiver inspect`. Vergleichen Sie bei einer passiven Zustellung `delivery inbox-status`
mit `delivery inspect`. Prüfen Sie bei einer Transition `system-transition status` /
`observe` sowie die ursprünglichen Instanz- und
Operator-Quittungen, bevor Sie eine Wiederherstellung in Betracht ziehen. Das Senden einer weiteren Apply-Anfrage
kann eine bereits laufende Umschaltung unterbrechen.

### Wo der Host übernimmt {#linux-host-operations}

Auf dem Empfänger prüft `omnitron service system-delivery` den registrierten
Endpunkt, das Konto und die physische Instanz, bevor Dateien entgegengenommen werden;
`omnitron service receiver-completion` und `omnitron service receiver-retention`
übernehmen den passiven Abschluss des Receivers sowie die Bereinigung vorheriger Uploads;
`omnitron service system-preview` liest unter dem Dienstkonto sowohl aufbewahrte Runtime-Vorschauen
als auch gespeicherte Rollback-Boot-Prüfungen; und
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` mit `--retention <hex>`) überwacht eine geprüfte
systemd-Pair-Transition (wobei das versteckte `omnitron service system-seal`
unbestätigte direkte Vorbereitungen versiegelt und das versteckte `omnitron service system-revalidate`
eine versiegelte Startauswahl eines erhaltenen Stacks einmalig erneuert). Für die Inbetriebnahme
eines leeren Hosts führt das dedizierte Konto `initialize-system-slave` und
`publish-initial-system-plan` aus, und der Root-Administrator führt
`system-pair-initial` aus. Auf Linux-Hosts mit User-Manager übernehmen
`omnitron service user-enrollment` (schreibgeschützt), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
der versteckte Worker `omnitron service user-pair-maintenance` und der versteckte
Worker `omnitron service user-pair-retention` die schreibgeschützte Registrierung,
die Lease-basierte Operator-Platzierung, die Plan-Bindung, Gateway-Holds, die einmalige Ausführung und
die Ausmusterung abgelöster Runtimes. Eine hostseitige Abstimmung (Reconciliation) kann einen unterbrochenen Vorgang untersuchen.
Ein Forward-Boot nach einem externen Austausch erfordert einen separaten `review-forward`-Digest.
`omnitron service system-transition-worker` ist ein versteckter Worker,
der von der Transitions-Maschinerie gestartet wird. Rufen Sie ihn nicht manuell auf.

Informationen zu Qualifizierungseingaben, Zulassungsbedingungen, Replikat-Kapazitätsrichtlinien und Wiederherstellungsverfahren finden Sie im [Host-Upgrade-Leitfaden für 0.4.49](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md),
im [Leitfaden zum Receiver-Abschluss](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md),
im [Deployment-Leitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md) sowie
im [Leitfaden zur Cluster-Kapazität](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md).

### Cluster-Kapazität und rollierende Zulassung {#cluster-capacity-and-rolling-admission}

Deklarieren Sie optional `capacity` (`StackCapacity`) für einen Stack in `omnitron.config.ts`, um
die erforderlichen Replikate (`serving + reserveNodes` aus Spitzenverbindungen,
Spitzenanfragen pro Sekunde und Headroom) sowie optionale Mindest-Hostkosten zu berechnen. Rollierende Cluster-Deployments
pausieren automatisch, wenn weniger als `required - 1` andere bereite Hosts
(mit Beobachtungen, die `<= 30s` alt sind) verbleiben, priorisieren den Migrations-Owner gefolgt von
bestätigt leeren oder gestoppten Slots und legen die stackweite Redis-Datenbankzuweisung vor
der Einzel-Node-Auswahl fest. Prüfen und stagen Sie Erweiterungen mit
`omnitron topology capacity <project> <stack> [--draft]`.

## Multi-Region-Muster {#multi-region-patterns}

Verwenden Sie pro unabhängiger Region eine eigene Cluster-ID und Authority-Datenbank. Eine
einzelne regionsübergreifende Control Plane erfordert, dass jeder Teilnehmer denselben
beschreibbaren Primary innerhalb seines Lease-Budgets erreicht. Unabhängig verwaltete Nodes können
Fleet-Inventar und -Replikation nutzen, ohne einem Cluster beizutreten.

## Verbindungsverlust und Datenbank-Failover {#connectivity-loss-and-database-failover}

Ein partitionierter Controller verliert seine nutzbare Autorität, wenn die Verlängerung fehlschlägt oder die
lokale Frist abläuft. Ein Worker, der den autoritativen Primary nicht lesen kann,
verweigert einen neuen Stopp-Effekt. Ein lesbares Standby kann keinen Stopp autorisieren.
Vergleichen Sie nach einer Datenbankwiederherstellung den wiederhergestellten Lease-Verlauf mit den von den Empfängern
akzeptierten Epochen. Eine ältere Epoche oder eine widersprüchliche Inkarnation in derselben
Epoche erfordert eine Abstimmung (Reconciliation). Behalten Sie die bestehenden Anwendungs-Owner bei und prüfen Sie
die Node-Quittungen, bevor Sie einen Teilvorgang erneut versuchen.

## Betrieb {#operations}

| Ziel | Befehl |
| ---- | ------- |
| Cluster-Status prüfen | `omnitron cluster status` |
| Aktuelle Leadership freigeben (Administrator) | `omnitron cluster step-down` |
| Node registrieren | `omnitron node add --name N --host H ...` |
| Alle Nodes prüfen | `omnitron node check` |
| Fleet-Mitglieder & Holds auflisten | `omnitron fleet list` |
| Platzierungs-Hold setzen (Drain) | `omnitron fleet drain <member-id> [--apply]` |
| Entleertes Mitglied fortsetzen | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Entleertes Offline-Mitglied freigeben (Admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Konnektivität pro Node | `omnitron node check <id>` |
| Übung zur Alarmzustellung | `omnitron node alert-drill <node> [--reconnect]` |
| Worker-Metriken abgleichen | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Fleet-Status | `omnitron fleet status` |
| Fleet-Zustand (Health) | `omnitron fleet health` |
| Fleet-Metriken | `omnitron fleet metrics` |

## Anti-Patterns {#anti-patterns}

- **Einen beobachteten Leader als Autorisierung für einen späteren Effekt behandeln.** Verlangen Sie
  bei der Datenbanktransaktion oder beim entfernten Empfänger eine aktuelle Epoche.
- **Unabhängige Datenbanken für Controller in einem Koordinations-Namespace.** Alle
  Anwärter müssen eine einzige beschreibbare Authority verwenden, deren Wiederherstellung die Epochen erhält.
- **Legacy-Peer-Voting mit PostgreSQL-Leases mischen.** Überführen Sie alle aktivierten
  Teilnehmer über einen geprüften Plan, bevor Sie koordinierte Aufgaben zulassen.
- **Abgelaufene Lease-Zeilen löschen.** Dadurch werden Fencing-Epochen zurückgesetzt; geben Sie die Eigentümerschaft frei,
  ohne ihren Verlauf zu löschen.
- **Unbegrenzte Pool-/Lock-Wartezeiten.** Konfigurieren Sie endliche Fristen für die Pool-Akquisition;
  Lease-Operationen begrenzen SQL-Anweisungen und Lock-Wartezeiten bereits.
- **`OmnitronSync` als RPC mit niedriger Latenz behandeln.** Es handelt sich um eine Batch-Replikation
  mit einer nominalen Master-Pull-Kadenz von 15 s. Verwenden Sie für eine daemonübergreifende
  Echtzeit-Koordination direktes RPC an den jeweiligen Service.
- **`data/daemon-state.db` eines Slaves bearbeiten und erwarten, dass sich dies verbreitet.**
  Slaves sind der Master-Konfiguration nachgelagert. Änderungen werden bei der nächsten
  Synchronisation überschrieben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md#cluster-subsystem) — wo der
  Cluster eingeordnet ist
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Services-Referenz](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — Cluster-Konfigurationsfelder
