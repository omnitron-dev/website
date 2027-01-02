---
sidebar_position: 9
id: "de/omnitron/cluster"
slug: "/de/docs/omnitron/cluster"
title: "Cluster und Fleet"
description: "Omnitron auf mehreren Nodes – Leader-Election, Zustandsreplikation und Fleet-Operationen."
locale: "de"
canonicalId: "omnitron/cluster"
canonicalSha256: "c206b30444f4423f"
---

# Cluster und Fleet {#cluster-fleet}

Wenn Sie Omnitron auf mehr als einem Node betreiben, übernehmen zwei Subsysteme die Koordination: **Cluster** (Leader-Election, Konsistenz der Control-Plane) und **Fleet** (Node-Inventar, node-übergreifende Abfragen).

Diese Seite behandelt beide Subsysteme. Betreiber von Einzel-Nodes können diesen Abschnitt überspringen – ohne `cluster.enabled: true` oder registrierte Fleet-Nodes wird nichts davon ausgeführt.

Verifiziert anhand von `apps/omnitron/src/cluster/` und `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Eine visuelle Einführung in Owner, Guardian, Node-Topologie und die Console-Terminologie finden Sie zunächst im [Architekturleitfaden](./architecture.md).

## Zwei Rollen, zwei Ebenen {#two-roles-two-layers}

| Ebene | Konzept | Service-ID |
| ----- | ------- | ---------- |
| Cluster | Leader / Follower innerhalb einer kleinen Gruppe von Daemons | `OmnitronCluster` |
| Fleet | Node-Inventar, node-übergreifende Fleet-Operationen | `OmnitronFleet`, `OmnitronNodes` |
| State-Sync | Batch-Replikation von Daemon zu Daemon | `OmnitronSync` |

Ein Daemon mit `role: master` bildet die Control-Plane. Ein Daemon mit `role: slave` läuft autonom und synchronisiert sich über `OmnitronSync` zurück zum Master. Die optionale Cluster-Koordination beobachtet den aktuellen Datenbank-Lease-Inhaber über `OmnitronCluster`; sie überträgt die Anwendungs-Ownership nicht automatisch.

## Wann welche Funktion nutzen {#when-to-use-what}

| Setup | Einsatz |
| ----- | --- |
| Einzelne Maschine, keine Hochverfügbarkeit (HA) erforderlich | Keines von beiden – Standard `role: master`, kein Cluster |
| Mehrere Maschinen, kein Leader-Konzept (jeder Daemon unabhängig) | Fleet – Nodes registrieren, node-übergreifend abfragen |
| Mehrere Controller, die eine gemeinsame Autoritätsbeobachtung benötigen | Optionale PostgreSQL-Lease-Koordination; externe Effekte erfordern weiterhin Recipient-Fencing |
| Multi-Region mit autonomen Edge-Instanzen, die mit einem zentralen Master synchronisieren | Fleet + Master-Slave-Rollenmuster (kein Cluster nötig) |

## PostgreSQL-autoritative Koordination {#postgresql-authoritative-coordination}

`LeaderElection` verwendet nun den optionalen Provider `@omnitron-dev/titan-database/coordination`. Eine Zeile in `titan_database_leases` erfasst die Controller-Identität, eine neue Inkarnation für jede Prozesslebensdauer, eine dauerhafte Dezimal-Epoche sowie die von PostgreSQL gemessene Ablaufzeit. Die Migration `016_cluster_lease` erstellt diese Tabelle über die Migrationsfassade von Omnitron. Der Provider erstellt beim Start keine Tabellen.

Dies ersetzt die frühere Peer-Election-Implementierung. `requestVote` und `leaderHeartbeat` sind keine RPC-Methoden mehr. Ein Remote-Aufrufer kann sich nicht selbst zum Leader erklären, keinen Term ändern und keine Wahlen unterdrücken. Alle verbleibenden Cluster-RPC-Methoden erfordern eine authentifizierte Autorität.

Erwerb und Verlängerung werden synchron per Commit bestätigt. Bewerber serialisieren sich über dieselbe Datenbankzeile; beim Freigeben eines Lease bleibt die Epoche erhalten, anstatt gelöscht zu werden. Ein neuer Owner erhält eine höhere Epoche. Eine abgelaufene Zuteilung kann nicht verlängert werden, und ein alter Owner kann das Lease seines Nachfolgers nicht freigeben. Dezimal-Strings bewahren Epochen auch oberhalb des sicheren Integer-Bereichs von JavaScript.

PostgreSQL stellt [konfliktsensitives Einfügen](https://www.postgresql.org/docs/current/sql-insert.html), [Zeilensperren (Row Locking)](https://www.postgresql.org/docs/current/explicit-locking.html) und [die Datenbankuhr](https://www.postgresql.org/docs/current/functions-datetime.html) bereit. Alle Bewerber müssen dieselbe beschreibbare Datenbank nutzen. Deren Recovery-/Failover-Richtlinie muss per Commit bestätigte Epochen erhalten. Es handelt sich um datenbankgestützte Koordination, nicht um ein eigenständiges Raft-Quorum oder ein repliziertes Omnitron-Befehlsprotokoll.

### Autorität und Effekt-Fencing {#authority-and-effect-fencing}

Ein Worker lässt das Stoppen eines verwalteten Stacks erst zu, nachdem er die Ed25519-Signatur des Controllers überprüft und das aktuelle Lease auf dem beschreibbaren PostgreSQL-Primary gelesen hat. Der signierte Plan bindet den registrierten Cluster und Node, das Quellprojekt und den Stack, die Owner-Revision, die Anwendungsgenerationen, unveränderliche Container-IDs und die Ablaufzeit. Der Worker merkt sich die höchste akzeptierte Epoche in seinem dauerhaften Zustand. Zwischen dem Herunterfahren der Anwendung, der Stilllegung der Infrastruktur und dem Entfernen der Container prüft er die Autorität erneut. Ein verlorenes Lease kann zu einem teilweisen Stopp führen. Prüfen Sie das Ergebnis pro Node und holen Sie einen neuen Plan vom aktuellen Leader ein, bevor Sie fortfahren. Vor einem Übergang zugelassene Vorgänge können noch abgeschlossen werden. Ein nicht erreichbarer Node bleibt unbestätigt.

Verwenden Sie `PostgresLeaseStore.withLease` für Effekte innerhalb derselben PostgreSQL-Transaktion. Das Empfängerprotokoll unterstützt `stack.stop` und `stack.resume-installed`. Die Wiederherstellung bindet den letzten Node-Stopp, die Anwendungsgenerationen, das beibehaltene Release, die Startkonfiguration und das Placement an eine neue signierte Operation. Jeder Node prüft das aktive Lease vor dem Öffnen seines Owners und vor dem Auslösen jedes Starts. Ein bereits zugelassener Start darf über einen Führungswechsel hinweg abgeschlossen werden. Spätere Starts erfordern aktuelle Autorität. Ein Wiederherstellungsplan hat ein fünfminütiges Zulassungsfenster. Neue Deployments und die Bereitstellung von Infrastruktur benötigen separate Empfänger-Adapter. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications). Ein zustandsbehaftetes Failover erfordert zusätzlich ein vom Datendienst erzwungenes Fence. Siehe die [Auslieferungs-Gates](./release-readiness.md).

Der Controller begrenzt die lokale Aktualität bereits **vor** seiner Datenbankanfrage anhand monotoner Zeit und eines Wall-Clock-Ablaufschutzes für den Host-Ruhezustand (und prüft `NodeLease.authorizeRenewal`, bevor er ein Lease verlängert). Eine verzögerte Antwort kann keine neue volle Lebensdauer beginnen. Ein Datenbankausfall, eine verlorene Verlängerung oder eine abgelaufene Bestätigung macht den Controller zum Follower. Ausstehende Anfragen können ihn nach einem Shutdown oder einem vom Operator angeforderten Step-Down nicht wiederbeleben.

### Controller oder Worker registrieren {#enroll-a-controller-or-worker}

Wenden Sie die Omnitron-Migration `016_cluster_lease` auf die gemeinsame Autoritätsdatenbank an. Konfigurieren Sie die Umgebung des Daemon-Dienstes mit `OMNITRON_CLUSTER_DATABASE_URL`. Gewähren Sie Controllern `SELECT`, `INSERT` und `UPDATE` auf `titan_database_leases`. Worker benötigen nur `SELECT`. Remote-Verbindungen erfordern `sslmode=verify-full`. Verwenden Sie eine Datenbank-Failover-Richtlinie, die bestätigte Lease-Schreibvorgänge bewahrt.

Setzen Sie die folgenden Felder in der privaten `$OMNITRON_HOME/config.json` der Instanz. Verwenden Sie dieselbe Cluster-ID für alle Teilnehmer sowie eine eindeutige, stabile Empfänger-ID pro Installation. Fixieren Sie die passende `nodeId` jedes Ziels in seiner Stack-Topologie. Die Adresse eines Nodes kann sich unabhängig von der Identität ändern, die eine Zuweisung angenommen hat.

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

Die beiden Timing-Felder sind optional. Jedes Lease muss mindestens drei Heartbeat-Intervalle abdecken. Controller benötigen für die Wahl außerdem eine lokale Fleet-Identität. Die dauerhafte Registrierung eines Workers lehnt beim Neustart eine fehlende Konfiguration oder eine abweichende Identität ab. Gewöhnliche Fleets mit einem einzelnen Controller können den standardmäßig deaktivierten Modus verwenden.

## RPC-Dienst `OmnitronCluster` {#omnitroncluster-rpc-service}

| Methode | Auth | Wirkung |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin oder Control-Plane-Dienst | Koordination, Autoritätsgrund, Epoche, beobachteter Leader und Aktualität des Lease |
| `stepDown()` | administrator | Lokal herabstufen, diese Epoche freigeben und ein Lease-Intervall warten, bevor erneut konkurriert wird |
| `isLeader()` | viewer/operator/admin oder Control-Plane-Dienst | Ob dieser Controller derzeit über eine bestätigte aktuelle Zuteilung verfügt |

```bash
omnitron cluster status
omnitron cluster step-down
```

Der Status umfasst `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` sowie die von diesem Backend unterstützten Empfängeroperationen in `fencedOperations`. Verwenden Sie `omnitron --json cluster status` in der Automatisierung. `participant` unterscheidet zwischen Controller, registriertem Worker und eigenständigem Daemon. Worker melden ihre registrierte Identität. Ein Legacy-Peer ohne Diagnosedienst liefert einen unbekannten Teilnahmestatus und einen CLI-Exit-Code ungleich null. Der Recovery-Preflight prüft die Fähigkeiten des Prozess-Owners und beibehaltene Nachweise separat. `term` ist ein Dezimal-Epochen-String oder `null`, wenn keine Autorität beobachtet wurde. Eine abgelaufene Beobachtung hat keine `leaderId`. Das frühere Feld `votedFor` wurde entfernt. Die CLI meldet dieselbe Autorität und dieselben Gründe, die auch an die Node-Diagnose der Console zurückgegeben werden.

Wenn eine Lease-Freigabe nicht bestätigt werden kann, meldet der Step-Down einen Fehler; der lokale Controller bleibt herabgestuft und das Datenbank-Lease läuft regulär ab. Er behauptet niemals, dass bereits ein anderer Controller übernommen hat. Das Herunterfahren des Prozesses macht zudem ausstehende Erwerbs-/Verlängerungsergebnisse ungültig, bevor die Autorität freigegeben wird.

### Upgrade-Grenze {#upgrade-boundary}

Bereiten Sie die additive Schemaerweiterung vor und bewahren Sie ein verifiziertes Rollback-Artefakt auf, bevor Sie ein Backend ersetzen. Bei bestehenden Master-/Slave-Prozessen muss die Cluster-Koordination nicht aktiviert sein. Mischen Sie in einer aktivierten Control-Plane keine Legacy-Peer-Election-Controller mit Lease-Controllern: Deaktivieren Sie die Legacy-Election auf allen Teilnehmern, bevor Sie den neuen Koordinationsmodus zulassen. Diese Änderung allein überträgt weder laufende Workloads noch weist sie ein zustandsbehaftetes Failover als sicher nach.

## Konfigurationssynchronisation – `ConfigSyncService` {#config-sync--configsyncservice}

Der Daemon erstellt einen Konfigurations-Hash-Tracker, wenn der Cluster-Start auf einem Controller erfolgreich ist. Der Tracker stellt Hilfsfunktionen zum Vergleichen und Synchronisieren bereit. Eine automatische Verteilung von Ecosystem-Dateien zwischen Controllern ist nicht in den Daemon-Start integriert. Stellen Sie geprüfte Deklarationen auf jedem Controller unabhängig bereit.

## RPC-Dienst `OmnitronFleet` – Node-Inventar {#omnitronfleet-rpc-service--node-inventory}

Abgegrenzt von Clustern: Eine Fleet ist eine beliebige Menge registrierter Nodes; sie benötigt keine Leader-Election.

| Methode | Auth | Wirkung |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Alle registrierten Fleet-Nodes |
| `getNode({nodeId})` | viewer | Ein einzelner Node anhand seiner ID |
| `getSummary()` | viewer | Aggregierter Zustand, Zählerstände |
| `registerNode(registration)` | operator | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | operator | Entfernen |
| `setRole({nodeId, role})` | operator | Hochstufen / Herabstufen |
| `drainNode({nodeId})` | operator | Eine Endpunkt-Placement-Sperre setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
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

`FleetSummary` meldet neben den Online-/Offline-Zählern auch `drainingNodes`. Durch das Draining wird eine Zulassungssperre auf genau diesem Endpunkt (`host` ohne Beachtung der Groß-/Kleinschreibung + `port`) gesetzt, sodass neue Placements ihn überspringen, während laufende Workloads online bleiben, bis sie explizit migriert oder gestoppt werden.

### Fleet-Liveness {#fleet-liveness}

Der Master-Scheduler aktualisiert seine eigene registrierte Zeile im konfigurierten Health-Check-Intervall. Remote-Zustand und -Konnektivität stammen aus Prüfungen gegen registrierte Nodes und authentifizierten Mesh-Beobachtungen. Ein Aufrufer kann die Liveness eines beliebigen Nodes nicht aktualisieren, indem er dessen ID angibt.

Der Schwellenwert der Fleet für die Offline-Erkennung wird durch `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (Standardwert `90_000 ms`) gesteuert.

## `OmnitronNodes` – erweiterte Node-Verwaltung {#omnitronnodes--extended-node-management}

Der Fleet-Dienst hält das Live-Register; `OmnitronNodes` verwaltet das **registrierte Inventar** (deklarierte Nodes, SSH-Zugangsdaten, Zustandshistorie). Beide überschneiden sich, erfüllen jedoch unterschiedliche Zwecke.

Wichtige Methodenkategorien:

- **Inventar**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **Konnektivität**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **Verlauf**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Prüfkonfiguration**: `getCheckConfig`, `setCheckConfig` (Ping-/SSH-/Omnitron-Timeouts).

### Uptime-Balken {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` gibt den historischen Zustand aufgeteilt in Zeitsegmente (Buckets) zurück. Die Webapp nutzt dies für die grün/gelb/roten Verfügbarkeitsbalken.

| Parameter | Standardwert (RPC-Methode) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 Min. pro Bucket) |

Jeder Bucket meldet die Ping-/Omnitron-Uptime als Wert im Bereich `0.0–1.0`. (Der Health-Monitor-Worker des Daemons hält ein längeres Aufbewahrungsfenster vor – `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` –, doch diese Werte steuern die Speicherung der Prüfungen und nicht das Standard-Zeitfenster dieser Methode.)

## Zustandssynchronisierung — `OmnitronSync`-Service {#state-sync--omnitronsync-service}

Der Master-Slave-Replikationsmechanismus. Slaves erfassen lokal Metriken, Logs, Traces und Alert-Ereignisse. Der Master ruft alle 15 Sekunden Batches über die authentifizierte Netron-Verbindung ab, verarbeitet sie und quittiert anschließend die akzeptierten, doppelten oder explizit verworfenen IDs. Fehlgeschlagene Einträge bleiben ausstehend.

| Methode | Wirkung |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave-seitig: Ausstehende Daten abrufen, ohne auf die periodische Synchronisierung zu warten |
| `ackDrained({ids, receipt?})` | IDs atomar freigeben und ihr Ergebnis als festgeschrieben, verworfen oder nicht verifiziert protokollieren |
| `getSyncStatus()` | Gemessene Queue-Bytes und -Alter, dauerhafte Quittungshistorie, lückenloser Fortschritt und protokollierte Verluste |

Verwenden Sie für aufbewahrte Verlaufsdaten `readUnverifiedMetrics` und `acknowledgeReconciliation` über den [Controller-Abgleich](#reconcile-historical-metric-receipts). Die rein maschinellen Methoden `issueAlertDrill` und `inspectAlertDrill` stellen die Worker-Seite der [Alert-Zustellübung](./observability.md#alert-drill) bereit.

### Verbindungs-Credentials {#connection-credentials}

Bei registrierten Nodes öffnet der Controller stets einen Xec-SSH-Tunnel zum Daemon und präsentiert sein Bearer-Token ausschließlich dem numerischen Loopback-Listener. Ein erreichbarer öffentlicher TCP-Port allein erlaubt nur einen Liveness-Probe. Der integrierte Mesh-Dialer stellt für jeden Node ein fünfminütiges `service_role`-Credential aus. Er erneuert dieses Credential auf demselben Netron-Peer 30 Sekunden vor Ablauf und führt dabei gleichzeitige Aufrufe und Heartbeat-Lesevorgänge zusammen. Der SSH-Tunnel und laufende Operationen bleiben bestehen. Der Node prüft bei jedem Aufruf eigenständig die signierte Identität und deren Ablaufzeitpunkt.

Die Credential-Erneuerung hat ein Zeitlimit von zehn Sekunden. Ein Fehlschlag verhindert das Absenden der wartenden Operation und baut die Verbindung mit einem neuen Credential wieder auf; eine Anwendungs-Mutation wird dabei nicht erneut ausgeführt. Eine abgelehnte Signatur löscht das zwischengespeicherte Signatur-Secret des Nodes, während ein Transport-Timeout nicht unterstellt, dass das Secret falsch ist. Der Mesh-Status gibt `credentialExpiresAt`, `credentialRefreshedAt` und `lastCredentialError` aus, jedoch ohne Credential-Material. CLI und Console unterscheiden eine abgelaufene Identität von einer intakten, authentifizierten Verbindung.

Aktualisieren Sie bei der Einführung einer Token-Ablaufzeit pro Aufruf zuerst den Master vor den Nodes: Ältere Master können die Identität eines zugelassenen Peers nicht erneuern. Ein benutzerdefinierter Dialer kann `refreshCredential` und `expiresAt` bereitstellen; nicht erneuerbare Credentials erfordern nach Ablauf eine neue Verbindung. Eine einfache, nicht authentifizierte Verbindung kann zwar die Erreichbarkeit (Liveness) prüfen, aber nicht replizieren.

Die Mesh-Authentifizierung erfordert, dass der entfernte Daemon einen `service_role`-Principal mit begrenzter Gültigkeitsdauer bestätigt. Ein Ping weist lediglich die Erreichbarkeit nach. Das Auslesen einer Release-Version für die Zulassung, das Abfragen einer Outbox und das Erteilen von Befehlen erfordern alle den authentifizierten Peer. Wenn mehrere registrierte Node-IDs auf dieselbe Daemon-Adresse verweisen, bleibt diese Adresse für die Steuerung nicht verfügbar, bis die Registrierung eindeutig ist.

Stack-Deployments verwenden denselben registrierten Daemon-Host, Port und optional dieselbe Node-ID wie das Mesh. Ein Fehler in der Registry oder im Trust-Store stoppt das Deployment noch vor dem SSH-Versand.

Vergleichen Sie beim SSH-Bootstrap den beobachteten Host-Fingerprint mit einer unabhängig vertrauenswürdigen Kopie, bevor Sie ihn freigeben. Die Automatisierung verwendet den registrierten Pin für genau diesen Host, SSH-Port und Benutzer. Ohne Pin verlangt Xec einen bereits vorhandenen passenden Eintrag in der `known_hosts`-Datei des Controller-Kontos. Ein neuer Rechner benötigt eine explizite Vertrauensentscheidung, bevor er Credentials erhalten kann. [Host-Schlüssel prüfen und freigeben.](./terminal.md#verify-the-host-before-connecting)

### Sync-Konfiguration — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Ausgelegt für eine **Eventually-Consistent**-Replikation:
- Slaves puffern aktivierte Datenkategorien in einer lokalen SQLite-WAL mit `synchronous=FULL`. Das konfigurierte Byte-Budget kann die ältesten unzugestellten Einträge verdrängen; diese Verluste werden protokolliert.
- Der Pull des Masters wird nach einer authentifizierten Wiederverbindung fortgesetzt; fehlgeschlagene Einträge bleiben gepuffert.
- Verbindungswiederholungen nutzen Exponential Backoff; Anwendungsprozesse laufen unabhängig weiter.
- Idempotente Batches — Wiederholungen sind sicher.
- Konfliktlösung: Bei der Konfiguration gewinnt der Zeitstempel des Masters; Slave-Daten sind Append-only.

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

Ist der Master offline, laufen die Slave-Anwendungen unabhängig weiter. Die Replikation hält Daten bis zum konfigurierten Pufferbudget vor. Sobald der Master zurückkehrt, fließen ausstehende Daten bei den nachfolgenden Durchläufen ab; der Status bewahrt zudem Nachweise über etwaige Verluste.

### Verbindung, Rückstau und Zustellung getrennt auslesen {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` und die Node-Details in der Console nutzen über den browser-sicheren Einstiegspunkt `@omnitron-dev/omnitron/sync-reading` dieselbe Interpretation:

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

Ein verbundener RPC-Kanal belegt die Erreichbarkeit, nicht die Replikation. Bevor der Master einen Fortschritt meldet, ist ein aktueller Status erforderlich. Eine leere Warteschlange gilt als geleert; eine kürzliche Quittung bei einer jungen Warteschlange hält Schritt. Alte ausstehende Daten holen auf, und eine Warteschlange ohne kürzliche Quittung liegt zurück. Zeitspannen werden auf dem Quell-Node gemessen, sodass eine Abweichung der Host-Uhren keine künstliche Verzögerung erzeugt.

Neue Nodes melden exakte UTF-8-Payload-Bytes. `bufferSize` umfasst ausstehende Payloads; `retainedBufferSize` schließt zusätzlich freigegebene Einträge ein, die auf ihre Aufbewahrungsfrist warten. Keiner der beiden Werte entspricht der Dateisystemgröße von SQLite, dessen Indizes oder der WAL. Ein durch transaktionale Trigger gepflegtes Singleton liefert zusammen mit indizierten Suchzugriffen den Status, ohne bei jedem Abruf die gesamte Warteschlange zu scannen. Legacy-Schemas nutzen einen gemessenen Fallback.

Das optionale `evidence`-Objekt überdauert sowohl einen Daemon-Austausch als auch die reguläre Aufbewahrung:

| Feld | Bedeutung |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Geltungsbereich des protokollierten Verlaufs; für frühere Daten wird keine Garantie abgeleitet |
| `producedThrough` | Höchste in diesem Puffer lokal erzeugte Sequenz |
| `releasedThrough` | Lückenlose Sequenz, die nicht mehr aussteht; kann verworfene oder verdrängte Einträge umfassen |
| `committedThrough` | Lückenlose dauerhafte Payload-Quittungen ab `firstTrackedId`; stoppt bei einem ausstehenden, nicht verifizierten oder verlorenen Eintrag |
| `committedRows` | Einträge, die durch ein initiales Datenbank-Commit oder einen späteren Payload-gebundenen Abgleich bestätigt wurden |
| `discardedRows` | Dauerhaft abgelehnte Einträge, die nach Protokollierung der Ablehnung freigegeben wurden |
| `unverifiedRows` | Freigegebene Einträge ohne dauerhaften Payload-Nachweis |
| `evictedRows` | Unzugestellte Einträge, die aufgrund lokaler Pufferbegrenzungen entfernt wurden |
| `lastCommittedAt`, `lastLossAt` | Persistierte Zeitstempel für bestätigte Commits und bekannte Verluste |
| `reconciliation` | Nachträgliche `verifiedRows`, `restoredRows`, `lastReconciledAt` und Nachweisumfang (`master` oder `source`) |

Ein Wert von null für `unverifiedRows` deckt diese protokollierte Epoche ab `firstTrackedId` ab. Ältere gepufferte Zeilen können `syncOutcome = NULL` aufweisen, weil ihr Empfänger aus einer Zeit vor der Quittungsbuchführung stammt. Dieses Fehlen belegt weder eine Persistierung noch einen Verlust; sie liegen außerhalb dieser Abgleichsgrenze und werden nicht stillschweigend zertifiziert.

Diese Sequenzfelder sind Strings, um die Ganzzahlgenauigkeit zu bewahren. Eine Grenze vor dem ersten verfolgten Eintrag bedeutet, dass noch keine lückenlose Quittung nachgewiesen wurde. Zähler gelten für die angegebene Tracking-Epoche. Verluste bleiben selbst dann sichtbar, wenn die Warteschlange leer wird; ein Neustart oder ein Aufbewahrungsdurchlauf darf sie nicht löschen.

Der Master persistiert das Ergebnis jeder Quittung in derselben Transaktion wie ihre Daten. Bei einer verlorenen Antwort und einem wiederholten Batch bleibt dieses Ergebnis erhalten: Eine frühere Ablehnung wird niemals zu einem festgeschriebenen Duplikat. Schlägt das Protokollieren einer Ablehnung fehl, belässt die Quelle diesen Eintrag im Status ausstehend. Ab Migration `015_persistent_metrics` werden Metriken in derselben Transaktion über den PostgreSQL-Adapter von Titan geschrieben. Erfolgreiche Quittungen weisen somit nach, dass sowohl die Payload als auch ihr Ledger-Eintrag festgeschrieben wurden. Der ursprüngliche Messzeitstempel und der authentifizierte Quell-Node bleiben erhalten.

Auf aktualisierten Slave-Daemons schreibt der SQLite-Adapter von Titan die Chart-Historie und die Replikations-Outbox in einer einzigen Transaktion. Ein fehlgeschlagener Outbox-Schreibvorgang macht beides rückgängig; Wiederholungsversuche mit denselben Sample-IDs stellen keine Duplikate in die Warteschlange. Dies ersetzt das Polling-Watermark, das verzögerte Samples überspringen konnte. Die Chart-Aufbewahrung entfernt niemals unzugestellte Outbox-Einträge.

Historische `unverifiedRows` werden durch ein Upgrade nicht automatisch hochgestuft. Ein älteres In-Memory-Ziel hat möglicherweise Werte empfangen, ohne deren ursprüngliche Samples zu persistieren. Ältere Nodes können sofort neue dauerhafte Quittungen erhalten, benötigen jedoch ein eigenes Backend-Update, um die atomare lokale Outbox zu nutzen. Pufferbegrenzungen und Zähler für bekannte Verluste gelten weiterhin; siehe [Diagnose der Metrik-Persistenz](./observability.md#metric-persistence-and-confirmation).

### Historische Metrik-Quittungen abgleichen {#reconcile-historical-metric-receipts}

Verwenden Sie `omnitron --json node reconcile <node>`, um aufbewahrte, freigegebene Metrik-Einträge zu prüfen. Fügen Sie `--restore` hinzu, wenn die identifizierte Historie repariert werden soll. Seiten sind durch Einträge und Bytes begrenzt, fixieren die Quell-Epoche bzw. -Grenze und liefern einen Keyset-Cursor zurück. Die reguläre Erfassung und Replikation laufen unabhängig weiter.

Ein Sample stimmt nur dann überein, wenn Metrikname, Anwendung, Quell-Node, Labels, ursprünglicher Zeitstempel und Wert übereinstimmen. Neu abgetastete (resampled) Charts sind keine exakten Quell-Samples. Die Wiederverwendung einer Identität mit abweichendem Inhalt lässt die Transaktion fehlschlagen. Fehlende Verlaufsdaten werden mit derselben stabilen Sample-Identität und demselben Titan-PostgreSQL-Adapter wie bei der regulären Erfassung wiederhergestellt. Das Wiederherstellen eines älteren Messpunkts ersetzt nicht den neuesten Gauge-Wert.

Das `sync_reconciliations`-Journal des Masters protokolliert einen neuen `present`- oder `restored`-Nachweis, den Payload-Hash, die Sample-Identität, die Quell-Epoche, das ursprüngliche Ledger-Ergebnis, die Quittungs-ID und den Verifizierungszeitpunkt. Wiederhergestellte Samples, Nachweise und Summenzähler werden gemeinsam festgeschrieben. Die ursprüngliche `sync_ingested`-Aussage bleibt erhalten: Eine heutige Reparatur beweist nicht, dass der Legacy-Empfänger die Daten bei der ursprünglichen Zustellung festgeschrieben hat.

Auf der Quelle muss der Nachweis mit der weiterhin aufbewahrten, unveränderlichen Payload und der Epoche übereinstimmen. Ihr Journal, die Verringerung von `unverifiedRows` und die Erhöhung von `committedRows` werden in einer einzigen SQLite-WAL/FULL-Transaktion festgeschrieben. Die Quittierung reserviert den SQLite-Writer vor dem Lesen des Quell-Snapshots, sodass eine gleichzeitige Live-Erfassung ein verzögertes Read-to-Write-Upgrade nicht ungültig machen kann. Ursprüngliche Werte für `syncOutcome` und `syncedAt` bleiben unverändert. Wiederholte Seiten und verlorene Antworten können einen Eintrag weder doppelt zählen noch doppelt wiederherstellen. Wiederholen Sie nach einem Fehler denselben Cursor; ein Zurücksetzen der Warteschlange oder eine Datenbank-Wiederherstellung ist nicht erforderlich. Andere Kategorien, bereinigte Payloads, abgelehnte Einträge, widersprüchliche Inhalte und eine andere Epoche können über diesen Metrik-Wiederherstellungspfad nicht zertifiziert werden.

Das optionale Journal verfügt über eine eigene, mit Prüfsummen versehene `sync_reconciliation_migrations`-Historie und nutzt den öffentlichen Omnitron-Migrations-Runner über Titan/Kysera. Es fügt zwei Tabellen hinzu und lässt die Core-Registry unverändert. Ein geprüfter Worker, der mit demselben Code erstellt wurde, kann einen älteren Node parallel zu dessen laufendem Daemon abgleichen, ohne Anwendungsbesitzverhältnisse oder Service-Units zu ändern. Pinnen und verifizieren Sie den Worker, verwenden Sie die vorhandenen nativen Abhängigkeiten des Nodes und testen Sie zunächst das erneute Öffnen seiner Datenbank mit der älteren Runtime. Die reguläre CLI verwendet RPC und installiert niemals implizit einen Worker.

Die Wiederherstellung berücksichtigt `monitoring.metrics.historyMaxAge`; bereits festgeschriebene Daten, die nach Ablauf der Aufbewahrungsfrist fehlen, werden nicht stillschweigend wiederbelebt. Ein Nachweis dokumentiert ein vergangenes Commit, keine unbegrenzte Payload-Aufbewahrung oder Replikat-/Backup-Verfügbarkeit. Nachweisjournale bewahren Hashes und Identitäten unabhängig von der Chart- und Warteschlangen-Aufbewahrung auf, jedoch ohne vollständige Payloads. Solange eine ungelöste historische Lücke oder ein protokollierter Verlust besteht, bleibt die lückenlose Grenze konservativ und kann an ihrer bisherigen Marke verharren. Sie rückt erst dann über diese Unsicherheit hinaus vor, wenn alle Lücken geklärt sind und kein bekannter Verlust mehr besteht. CLI und Console unterscheiden verifizierte bzw. wiederhergestellte Zählerstände von ungelöster Historie; ein unlesbares Nachweisjournal bleibt ein expliziter Diagnosefehler.

### Historie vor Zustellungsbestätigungen {#history-before-delivery-receipts}

Daten vor `firstTrackedId` verfügen über keinen ursprünglichen dauerhaften Zustellungsnachweis. Der reguläre Befehl `node reconcile` bleibt bewusst innerhalb der nachverfolgten Grenze. Ein separates Audit der aufbewahrten Historie kann feststellen, was aktuell vorhanden ist, ohne die ursprünglichen Zusicherungen umzuschreiben oder diese Grenze zurückzuverschieben.

Gehen Sie bei der Wiederherstellung älterer Historie in dieser Reihenfolge vor:

1. Sichern Sie konsistente SQLite-Snapshots auf ihren Ursprungsknoten, bevor die
   Queue-Aufbewahrungsrichtlinie weitere Nachweise entfernt. Inventarisieren Sie
   ältere Snapshots und PostgreSQL-Backups; schließen Sie Validierungsdatenbanken
   und synthetische Smoke-Test-Datensätze aus.
2. Überprüfen Sie überlappende Quellidentitäten anhand ihres vollständigen Inhalts.
   Führen Sie wiederholte Snapshots anhand der ursprünglichen Puffersequenz oder
   Log-UUID zusammen. Dokumentieren Sie Quelldatei-Hashes, exakte Zeitgrenzen,
   Zeilenanzahlen und alle fehlenden Sequenzbereiche.
3. Vergleichen Sie begrenzte Seiten mit dem Zielsystem. Eine Metrik muss in ihrem
   ursprünglichen Namen, Wert, Zeitstempel und ihren normalisierten Labels
   übereinstimmen. Ein neu abgetastetes Gauge ist kein ursprünglicher Messwert.
   Alte SQLite-Logs haben Millisekunden statt ihrer übertragenen
   Mikrosekunden-Sequenz gespeichert: Vergleichen Sie auf Ebene der aufbewahrten
   Präzision, einschließlich aller strukturierten Felder und der Anzahl gleicher
   Datensätze.
4. Stellen Sie nur fehlende, berechtigte Datensätze wieder her.
   `reconcileHistoryPage` verwendet den PostgreSQL-Transaktionsadapter von Titan;
   Nutzdaten, Seitennachweise und Fortschrittszähler werden zusammen mit
   dauerhaften PostgreSQL-Einstellungen per Commit festgeschrieben. Halten Sie
   den authentifizierten Transport, die native Runtime sowie die Speicher- und
   Seitenbudgets im geprüften Wartungs-Worker explizit. Der Daemon installiert
   oder führt einen solchen niemals implizit aus.
5. Wiederholen Sie nach der Wiederherstellung einen schreibgeschützten
   Inhaltsvergleich. Bewahren Sie Snapshots und den Audit-Bericht auf,
   einschließlich aller ungelösten Bereiche oder Präzisionseinschränkungen.

Rohdateien können zusätzliche Ereignisse liefern, die in Datenbank-Snapshots
fehlen. Bewahren Sie die Originaldateien auf ihrem Host auf, einschließlich eines
festgelegten Byte-Bereichs für aktive Dateien. Importieren Sie nur Datensätze mit
einem vertrauenswürdigen absoluten Zeitstempel und einer eindeutigen
Ereignisidentität. Prüfen Sie vor dem Einfügen sowohl den vollständigen
strukturierten Inhalt als auch Zeitstempel und Nachricht des vorhandenen
Ereignisses: Eine Abweichung bei den Metadaten ist ein expliziter ungelöster Fall
und keine Erlaubnis, ein Duplikat hinzuzufügen oder die alte Zeile zu
überschreiben. Behalten Sie undatierte Zeilen und unvollständige mehrzeilige
Datensätze archiviert; die Anzahl physischer Zeilen entspricht nicht der Anzahl
verlorener Ereignisse.

Eine Zeit-/Nachrichtenkollision lässt sich nur mit zusätzlichen
Identitätsnachweisen auflösen. Beispielsweise können zwei benachbarte
Lifecycle-Datensätze in derselben Millisekunde unterschiedliche `workerId`-Werte
nennen. Vergleichen Sie die Originalzeilen, deren Hashes und alle gespeicherten
Felder, bevor Sie sie als zwei getrennte Ereignisse behandeln. Ein abweichender
Metadatenwert allein belegt noch nicht, ob das Ereignis fehlt oder ob dasselbe
Ereignis transformiert wurde.

Erfassen Sie eine geprüfte Wiederherstellung als neues `HistoryManifest` mit
`resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (aus `historyGapDigest`),
`evidenceDigest` und einer prägnanten `explanation`. Die Referenz muss zu einer
bereits verifizierten Quelle auf demselben Knoten und in derselben Kategorie
passen, mit einer bekannten positiven Lückenanzahl, die der erwarteten Anzahl der
neuen Quelle entspricht. Das ursprüngliche Manifest und die Seitennachweise
bleiben unverändert. Unbekannte Anzahlen, geänderte Fingerprints, konkurrierende
Wiederherstellungen und abgelaufene Datensätze können eine Lücke nicht schließen.
Erst die abschließende Transaktion mit jeder erwarteten Zeile und der korrekten
Hash-Kette legt den separaten Wiederherstellungsnachweis offen. Dabei handelt es
sich um geprüfte Wartungsvorgänge, nicht um ein neues RPC, das beliebige
Auflösungs-Flags akzeptiert.

`sync_history_sources` speichert unveränderliche Manifeste und den Fortschritt;
`sync_history_pages` speichert geordnete Seiten-Hashes und Commit-Ergebnisse. Ihre
separate, mit Prüfsummen versehene Migrationshistorie verwendet den
Omnitron/Titan/Kysera-Runner. Seiten bilden eine Hash-Kette, deren
abschließender Digest und Gesamtzeilenanzahl mit dem Quellmanifest übereinstimmen
müssen. Eine verloren gegangene Antwort darf dieselbe Seite erneut abspielen;
geänderte Daten, eine unterbrochene Kette oder eine widersprüchliche Identität
lassen die Transaktion fehlschlagen. Ein Teilimport bleibt explizit
unvollständig. Reguläre Datenerfassung, Live-Gauges, Quellzähler und die
Anwendungszuordnung bleiben davon unberührt.

Prüfen Sie die Abdeckung mit `omnitron node check <node>` oder klappen Sie
**Historie vor Zustellungsbestätigungen · Abdeckung und Lücken** in der
Knotendiagnose der Console auf. Beide lesen dasselbe `history`-DTO:
Quellzeitgrenzen, geprüfte/erwartete Zeilen, vorhandene/wiederhergestellte
Anzahlen, Verifizierungszeitpunkt, aufbewahrte Zeitstempelpräzision und
explizite Lücken. Eine wiederhergestellte Lücke zeigt ihre Erklärung, den
Verifizierungszeitpunkt und eine separate Quell-ID unter `resolved` an;
ungelöste Lücken bleiben sichtbar. Ein verifizierter Quellbereich zertifiziert
keine frühere Historie. Eine unbekannte Anzahl fehlender Zeilen bleibt unbekannt;
eine leere Queue kann daraus keine Null machen.

Beachten Sie während der Reparatur die konfigurierte Aufbewahrungsrichtlinie.
Die Metrik-Wiederherstellung lehnt Punkte außerhalb ihres Historienhorizonts ab.
Fehlende Logs außerhalb des gewählten Log-Horizonts werden als `expiredRows`
gezählt und verbleiben in den aufbewahrten Quellarchiven; sie werden nicht
erneut eingefügt, nur um sofort wieder bereinigt zu werden. Commit-Nachweise
dokumentieren ein Audit zu einem bestimmten Zeitpunkt, keine dauerhafte
Aufbewahrung aller Nutzdaten. Datenbank-Backups können vorhandene Log-UUIDs und
deren vollständigen Inhalt unabhängig belegen, ohne eine zweite Kopie in der
Live-Tabelle anzulegen.

### Reproduzierbare native Node-Bundles {#reproducible-native-node-bundles}

Bereiten Sie native Daemon-Updates parallel zur laufenden Version vor. Ein Bundle, das eine `package-lock.json` enthält, wird mit `npm ci --omit=dev` installiert; der Installer lehnt jede Änderung an dieser Lock-Datei ab, bevor das Kandidatenverzeichnis veröffentlicht wird. Ältere Bundles ohne Lock-Datei behalten ihren Installationspfad bei, jedoch sind ihre transitiven Abhängigkeitsversionen nicht eingefroren. Fügen Sie bei der Vorbereitung eines wiederholbaren Fleet-Rollouts eine Lock-Datei bei und validieren Sie diese.

Installation und Aktivierung sind getrennt. Die Installation verifiziert den Archiv-Hash, installiert in ein neues Parallelverzeichnis, führt dessen CLI aus und protokolliert den resultierenden Abhängigkeitsbaum. Bei der Wiederverwendung dieser Version wird ihr vollständiger Installationsnachweis verifiziert. Ein laufendes Release wird dabei nicht an Ort und Stelle repariert. Native Abhängigkeiten müssen für das Betriebssystem, die Architektur und die Node-Runtime des Zielsystems gebaut und getestet werden; eine unter macOS eingefrorene Runtime ist kein Linux-Bundle.

Ein Daemon, der noch Anwendungsprozesse besitzt, benötigt für ein vollständiges Knoten-Update einen kontrollierten Neustart. Erfassen Sie zunächst das genaue Inventar laufender und gestoppter Anwendungen, die Projekt-Boot-Richtlinie, die aktuelle Framework-Version, die Service-Unit, den privaten Zustand und die Replikations-Queue. Jede Anwendung muss deklarieren, ob ihre Abhängigkeiten unabhängig sind, oder einen reversiblen Framework-Binding-Vertrag bereitstellen. Verifizieren Sie vor der Wartung sowohl das Kandidaten-Binding als auch die Wiederherstellung des vorherigen Bindings anhand isolierter Kopien. Bewahren Sie Anwendungs-Releases, Zugangsdaten und Daten während eines Rollbacks auf; stellen Sie niemals eine alte Replikationsdatenbank über Einträge wieder her, die nach dem Backup erfasst wurden.

Vor der Aktivierung liest Omnitron die auf der Festplatte liegenden Bootstrap-Deklarationen zuvor aktiver Anwendungen mithilfe des isolierten Readers des Kandidaten, der ausführenden Node-Binärdatei, der Preload-Argumente, des Arbeitsverzeichnisses und der privaten Umgebung. Ein fehlgeschlagener Lesevorgang lehnt den Übergang ab, bevor ein Prozess gestoppt oder eine Abhängigkeit neu gebunden wird; CLI und Console erhalten denselben Upgrade-Fehler. Die Umgebung verbleibt auf dem Knoten und wird nicht in Inventar- oder Wiederherstellungsnachweise geschrieben. Identische Bootstrap-Pfade werden einmalig geprüft, Offline-Anwendungen werden nicht importiert und klassische Anwendungen bleiben durch ihre Binding- und Health-Verträge abgedeckt. Für den Lesevorgang gilt eine Gesamtfrist von zwei Minuten. Dies validiert den Loader gegen die aktuellen Anwendungs-Bindings; es ersetzt nicht das Testen der Kandidaten-Bindings auf isolierten Kopien.

Ein Lesevorgang der Deklaration importiert nicht jedes Worker-Modul. Bevor Sie eine isolierte oder angeheftete Anwendungs-Runtime umschalten, verifizieren Sie ihren vollständigen physischen npm-Abhängigkeitsgraphen sowie Paket-Hashes und native Addons. Eine als `process`, `buffer` oder `events` deklarierte Abhängigkeit ist ein npm-Paket, obwohl Node ein gleichnamiges Builtin besitzt; ein Manifest, das das Builtin einsetzt, kann eine Hash-Prüfung bestehen und dennoch bei einem Import wie `process/` fehlschlagen. Bewahren Sie den Verifier und den Abhängigkeits-Snapshot jeder Registrierung zusammen mit ihren Artefakten auf und weisen Sie unvollständige Snapshots zurück, bevor Sie Anwendungen stoppen.

Aktualisieren Sie jeweils nur einen Knoten gleichzeitig. Verifizieren Sie den Zustand, die RPC-Authentifizierung und den Replikationsfortschritt jeder zuvor laufenden Anwendung, bevor Sie zum nächsten Knoten übergehen. Ein laufender Daemon allein erfüllt diese Prüfung nicht. Der [Workflow zur Backend-Übergabe](./backend-handoff.md) steht erst nach einem separat vorbereiteten Übergang zu einem residenten Eigentümer zur Verfügung; ein reguläres Bundle-Upgrade ändert weder stillschweigend die Prozesseigentümerschaft noch das Systemkonto.

### Rolling Upgrades und Datenbankaustausch {#rolling-upgrades-and-database-replacement}

Aktualisieren Sie den Master und die Knoten unabhängig voneinander. Neue Master hängen
eine versionierte Quittung mit `committedIds` und `discardedIds` an; alte Knoten
ignorieren das zusätzliche Feld. Neue Knoten akzeptieren weiterhin alte
Bestätigungen und protokollieren diese als unverifiziert. Ein Worker, der nur an
einen benutzerdefinierten Empfänger pusht, muss vor dem Upgrade seines Controllers
authentifiziertes Pull unterstützen. Prüfen Sie vor dem Fortsetzen des Rollouts,
ob ein aktueller Mesh-Status und eine neue Quittung vorliegen.

Vorhandene ausstehende IDs bleiben während der SQLite-Migration unverändert. Neu
angehängte Einträge verwenden über das Netzwerk eine persistente zufällige
Puffer-Epoche und -Sequenz. Eine neue lokale Datenbank kann daher im Master-Ledger
nicht mit den IDs der vorherigen Datenbank kollidieren. Eine Quittung aus einer
anderen Epoche wird abgelehnt. Das Wiederherstellen eines Datenbank-Snapshots ist
nicht gleichbedeutend mit dem Erstellen einer neuen Datenbank: Stellen Sie den
gesamten Zustand zusammen wieder her und koordinieren Sie das Replay mit dem
Master. Kopieren Sie keine Tabellen und setzen Sie Sequenzen nicht manuell zurück.

Die SQLite-Nachweisführung verwendet den öffentlichen Omnitron-Migrations-Runner
auf Basis von Titan und Kysera. Schemaänderungen und Migrationshistorie werden
gemeinsam per Commit festgeschrieben. Die Migration ist additiv und besitzt kein
destruktives automatisches Rollback. Ältere Master können neue Knoten-Batches
bestätigen, ihre Quittungen bleiben jedoch unverifiziert. Sobald ein Knoten
epochenqualifizierte IDs ausgibt, erfordert ein Downgrade seines Binärprogramms
einen expliziten Kompatibilitätsplan: Ein älterer Producer würde zu numerischen
IDs zurückkehren und könnte einen ausstehenden Eintrag unter einem anderen
Ledger-Schlüssel erneut senden. Backend-Kompatibilitätsprüfungen decken sowohl die
Migrations-Registries des Masters als auch der lokalen Knoten ab. Die
Master-Migration `014_replication_receipts` markiert historische Ergebnisse als
unverifiziert, da frühere Verwerfungen nicht zuverlässig abgeleitet werden können.
Das Deduplizierungs-Ledger verfügt über ein Aufbewahrungsfenster; es ist kein
unbegrenztes Exactly-Once-Archiv.

## Linux-Systemupdate ausliefern {#linux-system-delivery}

Ein registrierter Linux-Host kann einen qualifizierten Operator und einen
Host-Plan empfangen, während seine aktuellen Dienste weiterlaufen. Behandeln
Sie Auslieferung und Aktivierung als getrennte Freigaben. Verwenden Sie ein
Administratorkonto und bewahren Sie die ursprünglichen Inbox-IDs,
Manifest-Digests und Reviews für jeden Host auf.

| Phase | Befehl | Aufzubewahrender Nachweis |
| --- | --- | --- |
| Host identifizieren | `omnitron fleet rollout delivery-recipient <node>` | Gepinnte administrative Registrierung. Dies liest den Controller-Datensatz, ohne den Node zu kontaktieren. |
| Receiver-Archiv zulassen | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokale Katalogprüfung des ursprünglichen Archivs und unabhängiger Qualifikationsnachweis. |
| Receiver binden | `omnitron fleet rollout import-receiver <binding>` | Lokale Inbox-ID und Manifest für den ausgewählten Empfänger. |
| Receiver installieren | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` gibt einen Digest zurück. `install` und `inspect` erfordern diesen Digest und das ursprüngliche Manifest. Die Installation lässt die Runtime-Auswahl unverändert. |
| Operator oder Plan importieren | `omnitron fleet rollout delivery-import <binding>` | Eine separate lokale Inbox und ein eigenes Manifest für jede Auslieferung. |
| Eingaben ausliefern | `omnitron fleet rollout delivery <operation> <inboxId>` | Bewahren Sie den Empfänger-Digest aus `review` auf. Verwenden Sie ihn für `operator` oder `plan` sowie für späteres `inbox-status` oder `inspect`. |
| Umstellung prüfen | `omnitron fleet rollout system-transition prepare <inboxId>` | Verwenden Sie die **plan**-Inbox, deren Manifest, das Empfänger-Review und die native Auswahl-Revision. Prüfen Sie vor der Freigabe die zurückgegebenen Stacks sowie die Anwendungs- und Container-Anzahlen. |
| Direkte Umstellung beobachten | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` | Aufbewahrte Runtime-Vorschauen inspizieren, die Beobachtung nach einem SSH-/Controller-Verlust fortsetzen oder eine unabhängig abgeschlossene direkte Installation auf einem unversuchten Schema-5-Plan abgleichen (`observe-external --review <sha256>` unter Verwendung des vom Host akzeptierten `runtime update status --journal`-Receipt-Digests), ohne Workloads zu stoppen oder `apply` erneut abzuspielen. |
| Linux-User-Manager-Paar | `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Ein qualifiziertes User-Manager-Operator-Archiv platzieren (`xec host-operator --user-pair`), einen `userDeploymentPolicy`-Schema-1-Plan beobachten und ausliefern sowie den freigegebenen residenten User-Pair-Befehl ausführen oder beobachten (`xec update deploy <policy>` mit `kind: 'user'`). |

Dies sind Befehlsnamen. Verwenden Sie `--help` der gepinnten CLI für
erforderliche Eingaben. Nur das `apply` der Transition kann die geprüfte
Umstellung anfordern. Sowohl `apply` als auch `recover` erfordern zusätzlich zum
Empfänger-Digest in `--recipient-review` den ursprünglichen Vorbereitungs-Digest
in `--review`.

Für eine unbeaufsichtigte direkte Kalt-Ersetzung (A→C) aller drei Rollen unter
Linux systemd (einschließlich systemd 249, mit wörtlichen
`systemd-run`-Argumenten) verwenden Sie `xec update deploy <policy>` oder
`xec update host-auto <policy>`, wenn Kandidat C
`directPairRestartProtocol: 1` ankündigt (qualifiziert auf Node `22.23.4` oder
`24.10.0` mit zwei aufeinanderfolgenden nativen Build-Receipts `[A, C]`, wobei
ein automatisches Rollback nach 3 fehlerhaften Prüfungen über mindestens 30s
erprobt wird). Bei Linux-User-Manager-Hosts (`kind: 'user'`) registriert
`xec host-operator <commit> ... --user-pair` das verifizierte
User-Manager-Operator-Archiv unter `$OMNITRON_HOME/user-pair-operators/<review>`,
und `xec update deploy <policy>` steuert das Single-Review-Backend-Staging, das
Gateway-Hold/Verify/Release (`omnitron stack maintenance --user-hold <hex>`)
sowie das residente User-Pair-Handoff (wobei `verifyManagedBoot` installierte
Receipts, ausführbare Dateien, Infrastruktur und Release-Bäume über residente
Neustarts hinweg erneut nachweist). Verwenden Sie
`xec update fetch <commit> ... --baseline-catalog <file>`, um Archiv-Downloads
von Reader-Locks gegen eine geprüfte `NATIVE.json` zu trennen,
`xec update supersede-deploy <node-id> <request-id> --accepted <file>`, um einen
veralteten `pending: 'prepare'`-Eintrag im lokalen Journal nach einer
akzeptierten direkten Installation zurückzuziehen (niemals bei einem unsicheren
Apply), und `xec host-client`, um einen `0700`-Launcher zu generieren, der Root
über `runuser` für die ausgewählte CLI des Dienstkontos abgibt.

**Falls eine Antwort verloren geht**, behalten Sie dieselbe Inbox bei. Verwenden
Sie für eine Receiver-Installation `receiver inspect`. Vergleichen Sie bei
passiver Auslieferung `delivery inbox-status` mit `delivery inspect`. Prüfen
Sie bei einer Transition `system-transition status` / `observe` sowie die
ursprünglichen Instanz- und Operator-Receipts, bevor Sie eine
Wiederherstellung (Recovery) in Betracht ziehen. Das Senden einer weiteren
Apply-Anfrage kann eine bereits laufende Umstellung unterbrechen.

### Wo der Host übernimmt {#linux-host-operations}

Auf dem Empfänger prüft `omnitron service system-delivery` den registrierten
Endpunkt, das Konto und die physische Instanz, bevor Dateien entgegengenommen
werden. `omnitron service system-preview` liest beide aufbewahrten
Runtime-Vorschauen unter dem Dienstkonto, und
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) überwacht eine geprüfte systemd-Pair-Transition. Auf
Linux-User-Manager-Hosts übernehmen `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`)
sowie der versteckte Worker `omnitron service user-pair-maintenance` die
zeitlich begrenzte (leased) Operator-Platzierung, Planbindung, Gateway-Holds und
die einmalige Ausführung. Eine hostseitige Abgleichung (Reconciliation) kann eine
unterbrochene Operation inspizieren. Ein Forward-Boot nach einer externen
Ersetzung erfordert einen separaten `review-forward`-Digest.
`omnitron service system-transition-worker` ist ein versteckter Worker, der von
der Transitions-Maschinerie gestartet wird. Rufen Sie ihn nicht manuell auf.

Informationen zu Qualifikationseingaben, Zulassungsbedingungen, Richtlinien zur
Replikat-Kapazität und Wiederherstellungsverfahren finden Sie im
[Host-Upgrade-Leitfaden für 0.4.47](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md),
im [Deployment-Leitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/DEPLOYMENT.md)
und im [Leitfaden zur Cluster-Kapazität](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/CLUSTER-CAPACITY.md).

### Cluster-Kapazität und rollierende Zulassung {#cluster-capacity-and-rolling-admission}

Deklarieren Sie optional `capacity` (`StackCapacity`) für einen Stack in
`omnitron.config.ts`, um die erforderlichen Replikate
(`serving + reserveNodes` aus Spitzenverbindungen, Spitzenanfragen pro Sekunde
und Headroom) sowie optionale minimale Host-Kosten zu berechnen. Rollierende
Cluster-Deployments pausieren automatisch, wenn weniger als `required - 1`
andere bereite Hosts (mit Beobachtungen, die `<= 30s` alt sind) verbleiben,
priorisieren den Migrations-Eigentümer gefolgt von bestätigt leeren oder
gestoppten Slots und pinnen die stackweite Redis-Datenbankzuweisung vor der
Auswahl pro Node. Inspizieren und stagen Sie Ergänzungen mit
`omnitron topology capacity <project> <stack> [--draft]`.

## Multi-Region-Muster {#multi-region-patterns}

Verwenden Sie pro unabhängiger Region eine eigene Cluster-ID und
Authority-Datenbank. Eine einzelne regionsübergreifende Control Plane setzt
voraus, dass jeder Teilnehmer denselben beschreibbaren Primary innerhalb seines
Lease-Budgets erreichen kann. Unabhängig verwaltete Nodes können Fleet-Inventar
und Replikation nutzen, ohne einem Cluster beizutreten.

## Verbindungsverlust und Datenbank-Failover {#connectivity-loss-and-database-failover}

Ein partitionierter Controller verliert seine nutzbare Autorität, wenn die
Verlängerung fehlschlägt oder die lokale Frist abläuft. Ein Worker, der den
autoritativen Primary nicht lesen kann, lehnt einen neuen Stopp-Effekt ab. Ein
lesbares Standby kann keinen Stopp autorisieren. Vergleichen Sie nach einer
Datenbankwiederherstellung die wiederhergestellte Lease-Historie mit den von den
Empfängern akzeptierten Epochen. Eine ältere Epoche oder eine widersprüchliche
Inkarnation in derselben Epoche erfordert eine Abgleichung (Reconciliation).
Behalten Sie die bestehenden Anwendungs-Eigentümer bei und prüfen Sie die
Node-Receipts, bevor Sie eine unvollständige Operation erneut versuchen.

## Betrieb {#operations}

| Ziel | Befehl |
| ---- | ------- |
| Cluster-Status prüfen | `omnitron cluster status` |
| Aktuelle Führung abgeben (Administrator) | `omnitron cluster step-down` |
| Einen Node registrieren | `omnitron node add --name N --host H ...` |
| Alle Nodes prüfen | `omnitron node check` |
| Fleet-Mitglieder & Holds auflisten | `omnitron fleet list` |
| Platzierungs-Hold setzen (Drain) | `omnitron fleet drain <member-id> [--apply]` |
| Gedraintes Mitglied fortsetzen | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Offline-gedraintes Mitglied freigeben (Admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Konnektivität pro Node | `omnitron node check <id>` |
| Alarm-Zustellübung | `omnitron node alert-drill <node> [--reconnect]` |
| Worker-Metriken abgleichen | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Fleet-Status | `omnitron fleet status` |
| Fleet-Zustand (Health) | `omnitron fleet health` |
| Fleet-Metriken | `omnitron fleet metrics` |

## Anti-Patterns {#anti-patterns}

- **Einen beobachteten Leader als Autorisierung für einen späteren Effekt behandeln.**
  Verlangen Sie eine aktuelle Epoche bei der Datenbanktransaktion oder am
  entfernten Empfänger.
- **Unabhängige Datenbanken für Controller in einem Koordinations-Namespace.**
  Alle Bewerber müssen eine einzige beschreibbare Authority verwenden, deren
  Wiederherstellung Epochen bewahrt.
- **Legacy-Peer-Voting mit PostgreSQL-Leases mischen.** Überführen Sie alle
  aktivierten Teilnehmer über einen geprüften Plan, bevor koordinierte Arbeit
  zugelassen wird.
- **Abgelaufene Lease-Zeilen löschen.** Dies setzt Fencing-Epochen zurück; geben
  Sie die Eigentümerschaft frei, ohne deren Historie zu löschen.
- **Unbegrenzte Pool-/Lock-Wartezeiten.** Konfigurieren Sie endliche Fristen für
  die Pool-Akquise; Lease-Operationen begrenzen SQL-Anweisungen und
  Lock-Wartezeiten bereits.
- **`OmnitronSync` als Low-Latency-RPC behandeln.** Es handelt sich um
  Batch-Replikation mit einer nominalen Master-Pull-Kadenz von 15 s. Verwenden
  Sie für die Echtzeit-Koordination über Daemons hinweg direktes RPC an den
  jeweiligen Dienst.
- **`data/daemon-state.db` eines Slaves bearbeiten und erwarten, dass sich die Änderung ausbreitet.**
  Slaves sind der Master-Konfiguration nachgelagert. Änderungen werden bei der
  nächsten Synchronisation überschrieben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md#cluster-subsystem) — wo sich der Cluster
  einfügt
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dienste-Referenz](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — Konfigurationsfelder des Clusters
