---
sidebar_position: 9
id: "de/omnitron/cluster"
slug: "/de/docs/omnitron/cluster"
title: "Cluster und Flotte"
description: "Multi-Node-Omnitron – Leader-Wahl, Zustandsreplikation und Flottenoperationen."
locale: "de"
canonicalId: "omnitron/cluster"
canonicalSha256: "791bfb0bd6b2294b"
---

# Cluster und Flotte {#cluster-fleet}

Wenn Sie Omnitron auf mehr als einem Node betreiben, koordinieren zwei
Subsysteme das Zusammenspiel: **Cluster** (Leader-Wahl,
Control-Plane-Konsistenz) und **Fleet** (Node-Inventar,
knotenübergreifende Abfragen).

Diese Seite behandelt beide Bereiche. Betreiber einzelner Nodes können
diesen Abschnitt überspringen – ohne `cluster.enabled: true` oder
registrierte Fleet-Nodes wird nichts davon ausgeführt.

Verifiziert gegen `apps/omnitron/src/cluster/` und
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Eine visuelle Einführung in Owner, Guardian, Node-Topologie und die
Begrifflichkeiten der Console finden Sie im [Architekturleitfaden](./architecture.md).

## Zwei Rollen, zwei Ebenen {#two-roles-two-layers}

| Ebene | Konzept | Service-ID |
| ----- | ------- | ---------- |
| Cluster | Leader / Follower innerhalb einer kleinen Gruppe von Daemons | `OmnitronCluster` |
| Fleet | Node-Inventar, knotenübergreifende Fleet-Operationen | `OmnitronFleet`, `OmnitronNodes` |
| State Sync | Daemon-zu-Daemon-Batch-Replikation | `OmnitronSync` |

Ein Daemon mit `role: master` bildet die Control Plane. Ein Daemon mit
`role: slave` läuft autonom und synchronisiert sich über `OmnitronSync`
zurück zum Master. Die optionale Cluster-Koordination beobachtet den
aktuellen Inhaber des Datenbank-Lease über `OmnitronCluster`; sie
überträgt die Anwendungs-Ownership nicht automatisch.

## Wann Sie was einsetzen {#when-to-use-what}

| Setup | Empfehlung |
| ----- | --- |
| Einzelne Maschine, kein HA erforderlich | Keines von beiden – Standard `role: master`, kein Cluster |
| Mehrere Maschinen, kein Leader-Konzept (jeder Daemon unabhängig) | Fleet – Nodes registrieren und knotenübergreifend abfragen |
| Mehrere Controller mit gemeinsamer Autoritätsbeobachtung | Optionale PostgreSQL-Lease-Koordination; externe Effekte erfordern weiterhin Recipient-Fencing |
| Multi-Region mit autonomen Edge-Instanzen, die zu einem zentralen Master synchronisieren | Fleet + Master-Slave-Rollenmuster (kein Cluster erforderlich) |

## PostgreSQL-autoritative Koordination {#postgresql-authoritative-coordination}

`LeaderElection` verwendet nun den optionalen Provider
`@omnitron-dev/titan-database/coordination`. Eine Zeile in
`titan_database_leases` erfasst die Controller-Identität, eine neue
Inkarnation pro Prozesslebensdauer, eine persistente dezimale Epoche sowie
den von PostgreSQL gemessenen Ablaufzeitpunkt. Migration `016_cluster_lease`
legt diese Tabelle über die Migrations-Fassade von Omnitron an. Der
Provider erstellt beim Start keine Tabellen.

Dies ersetzt die frühere Peer-Election-Implementierung. `requestVote` und
`leaderHeartbeat` sind keine RPC-Methoden mehr. Ein entfernter Aufrufer
kann sich nicht selbst zum Leader erklären, einen Term ändern oder Wahlen
unterdrücken. Alle verbleibenden Cluster-RPC-Methoden erfordern eine
authentifizierte Autorität.

Übernahme und Verlängerung werden synchron festgeschrieben (Commit).
Bewerber serialisieren über dieselbe Datenbankzeile; beim Freigeben eines
Lease bleibt die Epoche erhalten, anstatt gelöscht zu werden. Ein neuer
Inhaber erhält eine höhere Epoche. Eine abgelaufene Zuteilung lässt sich
nicht verlängern, und ein früherer Inhaber kann das Lease seines
Nachfolgers nicht freigeben. Dezimal-Strings bewahren Epochen auch oberhalb
des sicheren Integer-Bereichs von JavaScript.

PostgreSQL stellt [konfliktbewusstes Einfügen](https://www.postgresql.org/docs/current/sql-insert.html),
[Zeilensperren](https://www.postgresql.org/docs/current/explicit-locking.html) und
[die Datenbankuhr](https://www.postgresql.org/docs/current/functions-datetime.html)
bereit. Alle Bewerber müssen dieselbe beschreibbare Datenbank verwenden.
Deren Recovery-/Failover-Richtlinie muss bestätigte Epochen erhalten.
Es handelt sich um datenbankgestützte Koordination, nicht um ein
eigenständiges Raft-Quorum oder ein repliziertes Omnitron-Befehlsprotokoll.

### Autorität und Effect-Fencing {#authority-and-effect-fencing}

Ein Worker lässt das Stoppen eines verwalteten Stacks erst zu, nachdem er
die Ed25519-Signatur des Controllers verifiziert und das aktuelle Lease auf
dem beschreibbaren PostgreSQL-Primary ausgelesen hat. Der signierte Plan
bindet den registrierten Cluster und Node, Quellprojekt und Stack, die
Owner-Revision, Anwendungsgenerationen, unveränderliche Container-IDs sowie
den Ablaufzeitpunkt. Der Worker merkt sich die höchste akzeptierte Epoche
in seinem persistenten Zustand. Zwischen dem Herunterfahren der Anwendung,
dem Abbau der Infrastruktur und dem Entfernen der Container prüft er die
Autorität erneut. Ein verlorenes Lease kann zu einem teilweisen Stopp
führen. Prüfen Sie das Ergebnis pro Node und holen Sie vor dem Fortfahren
einen neuen Plan vom aktuellen Leader ein. Bereits vor einem Transfer
zugelassene Arbeit kann noch abgeschlossen werden. Ein nicht erreichbarer
Node bleibt unbestätigt.

Verwenden Sie `PostgresLeaseStore.withLease` für Effekte innerhalb derselben
PostgreSQL-Transaktion. Das Empfängerprotokoll unterstützt `stack.stop` und
`stack.resume-installed`. Bei der Wiederherstellung werden der letzte
Node-Stopp, die Anwendungsgenerationen, das aufbewahrte Release, die
Startkonfiguration und das Placement an eine neue signierte Operation
gebunden. Jeder Node prüft das aktive Lease, bevor er seinen Owner öffnet
und bevor er jeden Start anstößt. Ein bereits zugelassener Start darf über
einen Leadership-Wechsel hinweg abgeschlossen werden. Spätere Starts
erfordern aktuelle Autorität. Ein Wiederherstellungsplan hat ein
Zulassungsfenster von fünf Minuten. Neue Deployments und die
Infrastruktur-Bereitstellung benötigen separate Empfänger-Adapter. Siehe
[Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).
Ein zustandsbehaftetes Failover erfordert zusätzlich eine vom Datendienst
durchgesetzte Schranke (Fence). Siehe die [Auslieferungskriterien](./release-readiness.md).

Der Controller begrenzt die lokale Aktualität bereits **vor** seiner
Datenbankanfrage mithilfe monotoner Zeit und einer Wall-Clock-Ablaufprüfung
für den Ruhezustand des Hosts. Eine verspätete Antwort kann keine neue volle
Lebensdauer starten. Ein Datenbankfehler, eine fehlgeschlagene Verlängerung
oder eine abgelaufene Bestätigung stuft den Controller zum Follower herab.
Ausstehende Anfragen können ihn nach einem Herunterfahren oder einem vom
Operator angeforderten Step-down nicht wiederbeleben.

### Controller oder Worker registrieren {#enroll-a-controller-or-worker}

Wenden Sie die Omnitron-Migration `016_cluster_lease` auf die gemeinsame
Autoritätsdatenbank an. Konfigurieren Sie die Umgebung des Daemon-Dienstes
mit `OMNITRON_CLUSTER_DATABASE_URL`. Gewähren Sie Controllern `SELECT`,
`INSERT` und `UPDATE` auf `titan_database_leases`. Worker benötigen nur
`SELECT`. Entfernte Verbindungen erfordern `sslmode=verify-full`. Verwenden
Sie eine Datenbank-Failover-Richtlinie, die bestätigte Lease-Schreibvorgänge
erhält.

Setzen Sie die folgenden Felder in der privaten Datei
`$OMNITRON_HOME/config.json` der Instanz. Verwenden Sie bei allen
Teilnehmern dieselbe Cluster-ID und pro Installation eine eindeutige,
stabile Empfänger-ID. Verankern Sie die passende `nodeId` jedes Ziels in
seiner Stack-Topologie. Die Adresse eines Nodes kann sich unabhängig von
der Identität ändern, die eine Zuweisung angenommen hat.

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
Heartbeat-Intervalle abdecken. Controller benötigen für die Wahl außerdem
eine lokale Fleet-Identität. Die persistente Registrierung eines Workers
lehnt eine fehlende Konfiguration oder eine abweichende Identität beim
Neustart ab. Gewöhnliche Fleets mit einem einzelnen Controller können den
standardmäßig deaktivierten Modus verwenden.

## RPC-Service `OmnitronCluster` {#omnitroncluster-rpc-service}

| Methode | Berechtigung | Auswirkung |
| --- | --- | --- |
| `getClusterState()` | Viewer/Operator/Admin oder Control-Plane-Service | Koordination, Autoritätsgrund, Epoche, beobachteter Leader und Lease-Aktualität |
| `stepDown()` | Administrator | Lokal herabstufen, diese Epoche freigeben und ein Lease-Intervall warten, bevor erneut konkurriert wird |
| `isLeader()` | Viewer/Operator/Admin oder Control-Plane-Service | Ob dieser Controller aktuell über eine bestätigte, frische Zuteilung verfügt |

```bash
omnitron cluster status
omnitron cluster step-down
```

Der Status umfasst `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'`
sowie die von diesem Backend unterstützten Empfängeroperationen in
`fencedOperations`. Verwenden Sie in der Automatisierung
`omnitron --json cluster status`. `participant` unterscheidet zwischen einem
Controller, einem registrierten Worker und einem eigenständigen Daemon.
Worker melden ihre registrierte Identität. Ein Legacy-Peer ohne den
Diagnose-Service liefert eine unbekannte Teilnahme sowie einen
CLI-Exit-Code ungleich null. Der Wiederherstellungs-Preflight prüft die
Fähigkeiten des Prozess-Owners und die aufbewahrten Nachweise separat.
`term` ist ein dezimaler Epochen-String oder `null`, wenn keine Autorität
beobachtet wurde. Eine abgelaufene Beobachtung hat keine `leaderId`. Das
frühere Feld `votedFor` wurde entfernt. Die CLI meldet dieselbe Autorität
und dieselben Gründe, die auch an die Node-Diagnose der Console zurückgegeben
werden.

Kann eine Lease-Freigabe nicht bestätigt werden, meldet das Step-down einen
Fehlschlag; der lokale Controller bleibt herabgestuft und das
Datenbank-Lease läuft regulär ab. Es wird niemals behauptet, dass bereits ein
anderer Controller übernommen hat. Das Herunterfahren des Prozesses macht
zudem ausstehende Übernahme-/Verlängerungsergebnisse ungültig, bevor die
Autorität freiggeben wird.

### Upgrade-Grenze {#upgrade-boundary}

Bereiten Sie die additive Schema-Erweiterung vor und bewahren Sie ein
verifiziertes Rollback-Artefakt auf, bevor Sie ein Backend ersetzen. Für
bestehende Master/Slave-Prozesse muss keine Cluster-Koordination aktiviert
werden. Mischen Sie in einer aktivierten Control Plane keine
Legacy-Peer-Election-Controller mit Lease-Controllern: Deaktivieren Sie die
Legacy-Wahl auf allen Teilnehmern, bevor Sie den neuen Koordinationsmodus
zulassen. Diese Änderung allein überträgt weder laufende Workloads noch
beweist sie die Sicherheit eines zustandsbehafteten Failovers.

## Konfigurationssynchronisation – `ConfigSyncService` {#config-sync--configsyncservice}

Der Daemon erstellt einen Tracker für Konfigurations-Hashes, sobald der
Cluster-Start auf einem Controller erfolgreich war. Der Tracker stellt
Vergleichs- und Synchronisationshilfen bereit. Eine automatische Verteilung
von Ökosystemdateien zwischen Controllern ist im Daemon-Start nicht
verdrahtet. Stellen Sie geprüfte Deklarationen auf jedem Controller
unabhängig bereit.

## RPC-Service `OmnitronFleet` – Node-Inventar {#omnitronfleet-rpc-service--node-inventory}

Von Clustern zu unterscheiden: Eine Fleet ist eine beliebige Menge
registrierter Nodes; diese benötigen keine Leader-Wahl.

| Methode | Berechtigung | Auswirkung |
| ------ | ---- | ------ |
| `listNodes()` | Viewer | Alle registrierten Fleet-Nodes |
| `getNode({nodeId})` | Viewer | Ein Node anhand seiner ID |
| `getSummary()` | Viewer | Aggregierter Zustand, Zählerstände |
| `registerNode(registration)` | Operator | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | Operator | Entfernen |
| `setRole({nodeId, role})` | Operator | Hochstufen / herabstufen |
| `drainNode({nodeId})` | Operator | Eine Placement-Sperre für den Endpunkt setzen (`{ success, drainRevision }`); laufende Prozesse bleiben aktiv |
| `resumeNode({nodeId, drainRevision})` | Operator | Die Placement-Sperre aufheben, sofern der Node-Heartbeat aktuell ist (`<= 30s`) und `drainRevision` übereinstimmt |
| `releaseOfflineNode({nodeId, drainRevision})` | Admin | Die Placement-Sperre auf einem Offline-Node aufheben und diesen als offline markieren |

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

`FleetSummary` meldet neben den Online-/Offline-Zahlen auch `drainingNodes`.
Beim Draining wird eine Zulassungssperre für genau diesen Endpunkt (`host`
ohne Berücksichtigung der Groß-/Kleinschreibung + `port`) gesetzt, sodass
neue Placements ihn überspringen, während laufende Workloads online bleiben,
bis sie explizit migriert oder gestoppt werden.

### Fleet-Liveness {#fleet-liveness}

Der Master-Scheduler aktualisiert seinen eigenen registrierten Eintrag im
konfigurierten Health-Check-Intervall. Zustand und Konnektivität entfernter
Nodes stammen aus Prüfungen gegen registrierte Nodes und authentifizierten
Mesh-Beobachtungen. Ein Aufrufer kann den Liveness-Status eines beliebigen
Nodes nicht durch bloße Angabe seiner ID aktualisieren.

Der Schwellenwert für die Offline-Erkennung der Fleet wird durch
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` gesteuert
(Standardwert `90_000 ms`).

## `OmnitronNodes` – erweitertes Node-Management {#omnitronnodes--extended-node-management}

Der Fleet-Service verwaltet die Live-Registry; `OmnitronNodes` verwaltet
das **registrierte Inventar** (deklarierte Nodes, SSH-Zugangsdaten,
Health-Verlauf). Beide überschneiden sich, erfüllen aber unterschiedliche
Zwecke.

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

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` gibt den historischen
Zustand in Zeitsegmente (Buckets) unterteilt zurück. Die Web-App nutzt
dies für die grün/gelb/roten Verfügbarkeitsbalken.

| Parameter | Standard (RPC-Methode) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 Min. pro Bucket) |

Jeder Bucket meldet die Ping-/Omnitron-Uptime als Anteil von `0.0–1.0`.
(Der Health-Monitor-Worker des Daemons bewahrt ein längeres
Aufbewahrungsfenster auf – `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` –, doch diese Werte steuern die Speicherung der Prüfungen und
nicht die Standardfensterung dieser Methode.)

## Zustandssynchronisation — `OmnitronSync`-Service {#state-sync--omnitronsync-service}

Der Master-Slave-Replikationsmechanismus. Slaves erfassen lokal
Metriken, Logs, Traces und Alert-Ereignisse. Der Master ruft alle 15 Sekunden Batches über die
authentifizierte Netron-Verbindung ab, verarbeitet sie und bestätigt anschließend
die akzeptierten, doppelten oder explizit verworfenen IDs. Fehlgeschlagene Einträge bleiben ausstehend.

| Methode | Wirkung |
| ------- | ------- |
| `drainBuffer({limit?})` | Slave-seitig: ausstehende Daten abrufen, ohne auf die periodische Synchronisation zu warten |
| `ackDrained({ids, receipt?})` | IDs atomar freigeben und ihr Ergebnis als festgeschrieben, verworfen oder nicht verifiziert protokollieren |
| `getSyncStatus()` | Gemessene Queue-Bytes/-Alter, dauerhafte Empfangsbestätigungshistorie, lückenloser Fortschritt und protokollierte Verluste |

Verwenden Sie für die aufbewahrte Historie `readUnverifiedMetrics` und `acknowledgeReconciliation`
über den [Controller-Abgleich](#reconcile-historical-metric-receipts).
Die rein maschinellen Methoden `issueAlertDrill` und `inspectAlertDrill` stellen die
Worker-Seite der [Alert-Zustellungsübung](./observability.md#alert-drill) bereit.

### Verbindungs-Credentials {#connection-credentials}

Für registrierte Nodes öffnet der Controller immer einen Xec-SSH-Tunnel zum Daemon und präsentiert sein Bearer-Token ausschließlich dem numerischen Loopback-Listener. Ein erreichbarer öffentlicher TCP-Port allein erlaubt lediglich einen Liveness-Probe. Der integrierte Mesh-Dialer stellt für jeden Node ein fünf Minuten gültiges `service_role`-Credential aus. Er erneuert dieses Credential auf demselben Netron-Peer 30 Sekunden vor Ablauf und führt dabei gleichzeitige Aufrufe sowie Heartbeat-Lesevorgänge zusammen. Der SSH-Tunnel und laufende Operationen bleiben dabei bestehen. Der Node prüft die signierte Identität und deren Ablaufzeitpunkt bei jedem Aufruf unabhängig.

Für die Credential-Erneuerung gilt ein Zeitlimit von zehn Sekunden. Ein Fehlschlag verhindert das Absenden der wartenden Operation und baut die Verbindung mit einem neuen Credential neu auf; eine Anwendungs-Mutation wird dabei nicht erneut abgespielt. Eine abgelehnte Signatur löscht das zwischengespeicherte Signatur-Secret des Nodes, während ein Transport-Timeout nicht unterstellt, dass das Secret falsch ist. Der Mesh-Status stellt `credentialExpiresAt`, `credentialRefreshedAt` und `lastCredentialError` ohne Credential-Material bereit. CLI und Console unterscheiden eine abgelaufene Identität von einer intakten, authentifizierten Verbindung.

Aktualisieren Sie den Master vor den Nodes, wenn Sie eine Token-Gültigkeit pro Aufruf einführen: Ältere Master können die Identität eines zugelassenen Peers nicht erneuern. Ein benutzerdefinierter Dialer kann `refreshCredential` und `expiresAt` bereitstellen; nicht erneuerbare Credentials erfordern nach Ablauf eine neue Verbindung. Eine einfache unauthentifizierte Verbindung kann die Erreichbarkeit (Liveness) prüfen, aber nicht replizieren.

Die Mesh-Authentifizierung erfordert, dass der Remote-Daemon einen `service_role`-Principal mit begrenzter Gültigkeitsdauer bestätigt. Ein Ping weist nur die Erreichbarkeit nach. Das Auslesen einer Release-Version für die Zulassung (Admission), das Abfragen einer Outbox und das Erteilen von Befehlen erfordern allesamt den authentifizierten Peer. Wenn mehrere registrierte Node-IDs auf dieselbe Daemon-Adresse verweisen, bleibt diese Adresse für die Steuerung nicht verfügbar, bis die Registrierung eindeutig ist.

Stack-Deployments verwenden denselben registrierten Daemon-Host, Port und dieselbe optionale Node-ID wie das Mesh. Ein Fehler in der Registry oder im Trust-Store stoppt das Deployment vor dem SSH-Versand.

Vergleichen Sie beim SSH-Bootstrap den beobachteten Host-Fingerprint mit einer unabhängig vertrauenswürdigen Kopie, bevor Sie ihn freigeben. Die Automatisierung verwendet den registrierten Pin für exakt diesen Host, SSH-Port und Benutzer. Ohne Pin erfordert Xec einen vorhandenen passenden Eintrag in der `known_hosts`-Datei des Controller-Kontos. Eine neue Maschine benötigt eine explizite Vertrauensentscheidung, bevor sie Credentials empfangen kann. [Host-Key prüfen und freigeben.](./terminal.md#verify-the-host-before-connecting)

### Sync-Konfiguration — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Konzipiert für eine **Eventual-Consistency**-Replikation:
- Slaves puffern aktivierte Datenkategorien lokal im SQLite-WAL mit `synchronous=FULL`. Das konfigurierte Byte-Budget kann die ältesten unzugestellten Einträge verdrängen; diese Verluste werden protokolliert.
- Der Master-Pull wird nach einer authentifizierten Wiederverbindung fortgesetzt; fehlgeschlagene Einträge bleiben gepuffert.
- Verbindungs-Retries verwenden exponentielles Backoff; Anwendungsprozesse laufen unabhängig weiter.
- Idempotente Batches — erneutes Ausführen ist sicher.
- Konfliktlösung: Bei Konfigurationen gewinnt der Zeitstempel des Masters; Slave-Daten sind Append-only.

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

Wenn der Master offline ist, laufen Slave-Anwendungen unabhängig weiter. Die Replikation
bewahrt Daten bis zum konfigurierten Puffer-Budget auf. Sobald der Master zurückkehrt,
fließen ausstehende Daten bei nachfolgenden Durchläufen ab; der Status bewahrt zudem Nachweise über etwaige Verluste auf.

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

Ein verbundener RPC-Kanal beweist die Erreichbarkeit, nicht aber die Replikation. Bevor der Master Fortschritt meldet, ist ein aktueller Status erforderlich. Eine leere Queue gilt als geleert (`drained`); eine kürzliche Bestätigung bei einer jungen Queue bedeutet, dass sie Schritt hält (`keeping up`). Alte ausstehende Daten bedeuten, dass aufgeholt wird (`catching up`), und eine Queue ohne kürzliche Bestätigung liegt zurück (`behind`). Zeitspannen werden auf dem Quell-Node gemessen, damit Taktabweichungen zwischen Hosts keine künstliche Verzögerung erzeugen.

Neue Nodes melden exakte UTF-8-Payload-Bytes. `bufferSize` umfasst ausstehende Payloads;
`retainedBufferSize` schließt außerdem freigegebene Einträge ein, die auf die Aufbewahrungsbereinigung warten. Keiner der beiden Werte entspricht der Dateisystemgröße von SQLite, seinen Indizes oder dem WAL. Ein durch transaktionale Trigger gepflegtes Singleton in Kombination mit indizierten Seeks liefert den Status, ohne bei jedem Poll die gesamte Queue zu scannen. Legacy-Schemas verwenden einen gemessenen Fallback.

Das optionale `evidence`-Objekt übersteht sowohl den Austausch des Daemons als auch die reguläre Aufbewahrungsbereinigung:

| Feld | Bedeutung |
| ---- | --------- |
| `epoch`, `since`, `firstTrackedId` | Geltungsbereich der aufgezeichneten Historie; für frühere Daten wird keine Garantie abgeleitet |
| `producedThrough` | Höchste lokal in diesem Puffer erzeugte Sequenz |
| `releasedThrough` | Lückenlose Sequenz, die nicht mehr aussteht; kann verworfene oder verdrängte Einträge einschließen |
| `committedThrough` | Lückenlose dauerhafte Payload-Bestätigungen ab `firstTrackedId`; stoppt bei einem ausstehenden, nicht verifizierten oder verlorenen Eintrag |
| `committedRows` | Einträge, die durch einen initialen Datenbank-Commit oder einen späteren Payload-gebundenen Abgleich bestätigt wurden |
| `discardedRows` | Dauerhaft abgelehnte Einträge, die nach Protokollierung der Ablehnung freigegeben wurden |
| `unverifiedRows` | Freigegebene Einträge ohne dauerhaften Payload-Nachweis |
| `evictedRows` | Unzugestellte Einträge, die aufgrund lokaler Pufferlimits entfernt wurden |
| `lastCommittedAt`, `lastLossAt` | Persistierte Zeitstempel für bestätigte Commits und bekannte Verluste |
| `reconciliation` | Nachträgliche `verifiedRows`, `restoredRows`, `lastReconciledAt` sowie Nachweisbereich (`master` oder `source`) |

Ein Wert von null für `unverifiedRows` deckt diese aufgezeichnete Epoche ab `firstTrackedId` ab.
Ältere gepufferte Zeilen können `syncOutcome = NULL` aufweisen, weil ihr Empfänger vor der
Einführung der Empfangsbestätigungsbuchführung lag. Dieses Fehlen belegt weder Persistenz noch Verlust;
sie liegen außerhalb dieser Abgleichsgrenze und werden nicht stillschweigend zertifiziert.

Diese Sequenzfelder sind Strings, um die Ganzzahlpräzision zu erhalten. Eine Grenze
vor dem ersten verfolgten Eintrag bedeutet, dass noch keine lückenlose Bestätigung nachgewiesen wurde.
Zähler gelten für die angegebene Tracking-Epoche. Verluste bleiben selbst dann sichtbar, wenn die
Queue leer wird; ein Neustart oder Bereinigungsdurchlauf darf sie nicht löschen.

Der Master persistiert das Ergebnis jeder Empfangsbestätigung in derselben Transaktion wie die zugehörigen Daten.
Eine verlorene Antwort und ein wiederholter Batch behalten dieses Ergebnis bei: Ein zuvor verworfener Eintrag wird niemals
zu einem festgeschriebenen Duplikat. Schlägt das Protokollieren einer Verwerfung fehl, hält die Quelle
diesen Eintrag weiterhin ausstehend. Ab Migration `015_persistent_metrics` werden Metriken
in derselben Transaktion über den PostgreSQL-Adapter von Titan geschrieben. Erfolgreiche
Bestätigungen beweisen daher, dass sowohl der Payload als auch sein Ledger-Eintrag festgeschrieben wurden. Der
ursprüngliche Messzeitstempel und der authentifizierte Quell-Node bleiben erhalten.

Auf aktualisierten Slave-Daemons schreibt der SQLite-Adapter von Titan die Diagramm-Historie und die
Replikations-Outbox in einer einzigen Transaktion. Ein fehlgeschlagener Outbox-Schreibvorgang macht beides rückgängig;
Wiederholungsversuche mit denselben Sample-IDs fügen keine Duplikate in die Queue ein. Dies ersetzt das
Polling-Watermark, das verzögerte Samples überspringen konnte. Die Diagramm-Aufbewahrung entfernt niemals
unzugestellte Outbox-Einträge.

Historische `unverifiedRows` werden durch ein Upgrade nicht automatisch hochgestuft. Ein älteres
In-Memory-Ziel hat möglicherweise Werte empfangen, ohne deren ursprüngliche
Samples zu persistieren. Ältere Nodes können sofort neue dauerhafte Bestätigungen erhalten, benötigen jedoch ihr
eigenes Backend-Update, um die atomare lokale Outbox zu nutzen. Pufferlimits und Zähler für bekannte Verluste
gelten weiterhin; siehe [Diagnose der Metrik-Persistenz](./observability.md#metric-persistence-and-confirmation).

### Historische Metrik-Bestätigungen abgleichen {#reconcile-historical-metric-receipts}

Verwenden Sie `omnitron --json node reconcile <node>`, um aufbewahrte, freigegebene Metrik-Einträge
zu prüfen. Fügen Sie `--restore` hinzu, wenn die identifizierte Historie wiederhergestellt werden soll.
Seiten sind durch Einträge und Bytes begrenzt, fixieren die Quell-Epoche bzw. -Grenze und geben
einen Keyset-Cursor zurück. Die reguläre Erfassung und Replikation laufen unabhängig weiter.

Ein Sample stimmt nur dann überein, wenn Metrikname, Anwendung, Quell-Node, Labels,
ursprünglicher Zeitstempel und Wert übereinstimmen. Neu abgetastete Diagramme sind keine exakten Quell-Samples.
Die Wiederverwendung einer Identität mit abweichendem Inhalt lässt die Transaktion fehlschlagen. Fehlende Historie
wird mit derselben stabilen Sample-Identität und demselben Titan-PostgreSQL-Adapter wiederhergestellt wie
bei der regulären Erfassung. Das Wiederherstellen eines alten Messpunkts überschreibt nicht den aktuellen Gauge-Wert.

Das `sync_reconciliations`-Journal des Masters protokolliert einen neuen `present`- oder `restored`-Nachweis,
den Payload-Hash, die Sample-Identität, die Quell-Epoche, das ursprüngliche Ledger-Ergebnis,
die Empfangsbestätigungs-ID und den Verifizierungszeitpunkt. Wiederhergestellte Samples, Nachweise und Summenzähler
werden gemeinsam festgeschrieben. Die ursprüngliche `sync_ingested`-Aussage bleibt erhalten: Eine heutige Reparatur
beweist nicht, dass der Legacy-Empfänger die Daten bei der ursprünglichen Zustellung festgeschrieben hat.

Auf der Quelle muss der Nachweis mit dem noch aufbewahrten unveränderlichen Payload und der Epoche übereinstimmen.
Das zugehörige Journal, die Verringerung von `unverifiedRows` und die Erhöhung von `committedRows`
werden in einer einzigen SQLite-WAL/FULL-Transaktion festgeschrieben. Die Bestätigung reserviert den
SQLite-Writer vor dem Lesen des Quell-Snapshots, sodass gleichzeitige Live-Erfassung ein verzögertes
Read-to-Write-Upgrade nicht ungültig machen kann. Die ursprünglichen Werte `syncOutcome` und `syncedAt`
bleiben unverändert. Wiederholte Seiten und verlorene Antworten können einen Eintrag nicht doppelt zählen oder
wiederherstellen. Wiederholen Sie bei einem Fehler denselben Cursor; ein Zurücksetzen der Queue oder eine Datenbankwiederherstellung ist
nicht erforderlich. Andere Kategorien, bereinigte Payloads, abgelehnte Einträge, widersprüchliche Inhalte
und eine andere Epoche können über diesen Metrik-Wiederherstellungspfad nicht zertifiziert werden.

Das optionale Journal verfügt über eine eigene, mit Prüfsummen gesicherte `sync_reconciliation_migrations`-Historie
und nutzt den öffentlichen Omnitron-Migrations-Runner über Titan/Kysera. Es fügt zwei Tabellen hinzu
und lässt die Kern-Registry unverändert. Ein geprüfter Worker, der mit demselben Code erstellt wurde, kann einen älteren
Node parallel zu seinem laufenden Daemon abgleichen, ohne Anwendungsbesitz oder Service-Units zu ändern.
Fixieren und verifizieren Sie den Worker, verwenden Sie die vorhandenen nativen Abhängigkeiten des Nodes und
testen Sie zunächst das erneute Öffnen der Datenbank mit der älteren Runtime. Die reguläre CLI verwendet RPC und installiert niemals implizit einen Worker.

Die Wiederherstellung beachtet `monitoring.metrics.historyMaxAge`; bereits festgeschriebene Daten, die nach der
Aufbewahrungsbereinigung fehlen, werden nicht stillschweigend wiederhergestellt. Ein Nachweis dokumentiert einen vergangenen Commit, nicht
eine unbegrenzte Payload-Aufbewahrung oder die Verfügbarkeit von Replikaten/Backups. Nachweis-Journale bewahren
Hashes und Identitäten unabhängig von der Diagramm- und Queue-Aufbewahrung auf, ohne vollständige
Payloads zu speichern. Solange eine ungeklärte historische Lücke oder ein protokollierter Verlust besteht, bleibt die
lückenlose Grenze konservativ und kann auf ihrem bisherigen Stand verharren. Sie rückt über diese Unsicherheit erst dann hinaus,
wenn alle Lücken geklärt sind und kein bekannter Verlust mehr vorliegt. CLI und Console unterscheiden verifizierte/wiederhergestellte Zählerstände
von ungeklärter Historie; ein unlesbares Nachweis-Journal bleibt ein expliziter Diagnosefehler.

### Verlauf vor Zustellungsbestätigungen {#history-before-delivery-receipts}

Daten vor `firstTrackedId` besitzen keinen ursprünglichen dauerhaften Zustellungsnachweis. Der normale Befehl `node reconcile` bleibt bewusst innerhalb der nachverfolgten Grenze. Ein separates Audit des aufbewahrten Verlaufs kann feststellen, was aktuell vorhanden ist, ohne die ursprünglichen Zusicherungen umzuschreiben oder diese Grenze rückwärts zu verschieben.

Gehen Sie bei der Wiederherstellung älterer Verlaufsdaten in dieser Reihenfolge vor:

1. Sichern Sie konsistente SQLite-Snapshots auf ihren Ursprungs-Nodes, bevor die Queue-Aufbewahrung weitere Belege entfernt. Inventarisieren Sie ältere Snapshots und PostgreSQL-Backups; schließen Sie Validierungsdatenbanken und synthetische Smoke-Test-Einträge aus.
2. Überprüfen Sie überlappende Quellidentitäten anhand ihres vollständigen Inhalts. Führen Sie wiederholte Snapshots anhand der ursprünglichen Buffer-Sequenz oder Log-UUID zusammen. Dokumentieren Sie Quelldatei-Hashes, exakte Zeitgrenzen, Zeilenanzahlen und alle fehlenden Sequenzbereiche.
3. Prüfen Sie eingegrenzte Seiten gegen das Zielsystem. Eine Metrik muss in ihrem ursprünglichen Namen, Wert, Zeitstempel und ihren normalisierten Labels übereinstimmen. Ein neu abgetasteter (resampled) Gauge ist keine ursprüngliche Messung. Alte SQLite-Logs speicherten Millisekunden statt ihrer übertragenen Mikrosekundensequenz: Vergleichen Sie auf Ebene der aufbewahrten Präzision, einschließlich aller strukturierten Felder und der Anzahl gleicher Datensätze.
4. Stellen Sie nur fehlende, berechtigte Datensätze wieder her. `reconcileHistoryPage` nutzt den PostgreSQL-Transaktionsadapter von Titan; Payloads, Seitennachweise und Fortschrittszähler werden zusammen mit dauerhaften PostgreSQL-Einstellungen committet. Halten Sie den authentifizierten Transport, die native Runtime sowie Speicher- und Seitenbudgets im geprüften Maintenance-Worker explizit fest. Der Daemon installiert oder führt niemals implizit einen solchen aus.
5. Wiederholen Sie nach der Wiederherstellung einen schreibgeschützten Inhaltsvergleich. Bewahren Sie Snapshots und den Audit-Bericht auf, einschließlich aller ungelösten Bereiche oder Präzisionseinschränkungen.

Rohdateien können zusätzliche Events liefern, die in Datenbank-Snapshots fehlen. Bewahren Sie die Originaldateien auf ihrem Host auf, einschließlich eines festen Byte-Bereichs für aktive Dateien. Importieren Sie nur Datensätze mit einem vertrauenswürdigen absoluten Zeitstempel und eindeutiger Event-Identität. Prüfen Sie vor dem Einfügen sowohl den vollständigen strukturierten Inhalt als auch Zeitstempel und Nachricht des vorhandenen Events: Eine Metadatenabweichung ist ein explizit ungelöster Fall und keine Berechtigung, ein Duplikat hinzuzufügen oder den alten Datensatz zu überschreiben. Archivieren Sie undatierte Zeilen sowie unvollständige mehrzeilige Datensätze; die Anzahl physischer Zeilen entspricht nicht der Anzahl verlorener Events.

Eine Zeit-/Nachrichtenkollision lässt sich nur mithilfe zusätzlicher Identitätsnachweise auflösen. Beispielsweise können zwei benachbarte Lifecycle-Datensätze unterschiedliche `workerId`-Werte in derselben Millisekunde angeben. Vergleichen Sie die Originalzeilen, ihre Hashes und alle gespeicherten Felder, bevor Sie sie als zwei getrennte Events behandeln. Ein abweichender Metadatenwert allein beweist nicht, ob das Event fehlt oder ob dasselbe Event transformiert wurde.

Erfassen Sie eine geprüfte Wiederherstellung als neues `HistoryManifest` mit `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (aus `historyGapDigest`), `evidenceDigest` und einer prägnanten `explanation`. Die Referenz muss zu einer bereits verifizierten Quelle auf demselben Node und in derselben Kategorie passen, mit einer bekannten positiven Lückenanzahl, die der erwarteten Anzahl der neuen Quelle entspricht. Das ursprüngliche Manifest und die Seitennachweise bleiben unverändert. Unbekannte Anzahlen, geänderte Fingerprints, konkurrierende Wiederherstellungen und abgelaufene Datensätze können keine Lücke schließen. Erst die abschließende Transaktion mit jeder erwarteten Zeile und der korrekten Hash-Kette legt den separaten Wiederherstellungsnachweis offen. Hierbei handelt es sich um geprüfte Wartungsvorgänge, nicht um einen neuen RPC, der beliebige Auflösungs-Flags akzeptiert.

`sync_history_sources` speichert unveränderliche Manifeste und den Fortschritt; `sync_history_pages` speichert geordnete Seiten-Hashes und Commit-Ergebnisse. Ihre separate, prüfsummengesicherte Migrationshistorie nutzt den Omnitron/Titan/Kysera-Runner. Seiten bilden eine Hash-Kette, deren abschließender Digest und Gesamtzeilenzahl mit dem Quellmanifest übereinstimmen müssen. Eine verloren gegangene Antwort kann dieselbe Seite erneut abspielen; geänderte Daten, eine unterbrochene Kette oder eine widersprüchliche Identität lassen die Transaktion fehlschlagen. Ein partieller Import bleibt explizit partiell. Normale Ingestion, Live-Gauges, Quellzähler und Application-Ownership bleiben davon unberührt.

Prüfen Sie die Abdeckung mit `omnitron node check <node>` oder klappen Sie **Verlauf vor Belegen · Abdeckung und Lücken** in der Node-Diagnose der Console auf. Beide lesen dasselbe `history`-DTO: Quellzeitgrenzen, geprüfte/erwartete Zeilen, vorhandene/wiederhergestellte Zählerstände, Verifizierungszeitpunkt, aufbewahrte Zeitstempelpräzision und explizite Lücken. Eine wiederhergestellte Lücke zeigt ihre Erklärung, den Verifizierungszeitpunkt und die separate Quell-ID unter `resolved` an; ungelöste Lücken bleiben sichtbar. Ein verifizierter Quellbereich zertifiziert keinen früheren Verlauf. Eine unbekannte Anzahl fehlender Zeilen bleibt unbekannt; eine leere Queue kann daraus keine Null machen.

Beachten Sie während der Reparatur die konfigurierte Aufbewahrungsrichtlinie (Retention Policy). Die Metrikwiederherstellung lehnt Punkte außerhalb ihres Verlaufshorizonts ab. Fehlende Logs außerhalb des gewählten Log-Horizonts werden als `expiredRows` gezählt und verbleiben in den aufbewahrten Quellarchiven; sie werden nicht neu eingefügt, nur um sofort wieder bereinigt zu werden. Commit-Nachweise beschreiben ein Audit zu einem bestimmten Zeitpunkt, nicht die dauerhafte Aufbewahrung jeder Payload. Datenbank-Backups können vorhandene Log-UUIDs und deren vollständigen Inhalt unabhängig belegen, ohne eine zweite Kopie in der Live-Tabelle anzulegen.

### Reproduzierbare native Node-Bundles {#reproducible-native-node-bundles}

Bereiten Sie native Daemon-Updates neben der laufenden Version vor. Ein Bundle, das `package-lock.json` enthält, wird mit `npm ci --omit=dev` installiert; der Installer lehnt jede Änderung an dieser Lock-Datei ab, bevor das Kandidatenverzeichnis veröffentlicht wird. Ältere Bundles ohne Lock-Datei behalten ihren Installationspfad bei, ihre transitiven Abhängigkeitsversionen sind jedoch nicht eingefroren. Fügen Sie eine Lock-Datei hinzu und validieren Sie diese, wenn Sie ein wiederholbares Fleet-Rollout vorbereiten.

Installation und Aktivierung sind getrennt. Die Installation verifiziert den Archiv-Hash, installiert in ein neues Geschwisterverzeichnis, führt dessen CLI aus und zeichnet den resultierenden Abhängigkeitsbaum auf. Bei erneuter Verwendung dieser Version wird der vollständige Installationsnachweis verifiziert. Ein laufendes Release wird dabei nicht direkt im laufenden Verzeichnis repariert. Native Abhängigkeiten müssen gegen das Betriebssystem, die Architektur und die Node-Runtime des Zielsystems gebaut und getestet werden; eine eingefrorene macOS-Runtime ist kein Linux-Bundle.

Ein Daemon, der noch Anwendungsprozesse besitzt, benötigt für ein vollständiges Node-Update einen kontrollierten Neustart. Erfassen Sie zunächst das exakte Inventar der laufenden und gestoppten Anwendungen, die Projekt-Boot-Policy, die aktuelle Framework-Version, die Service-Unit, den privaten Zustand sowie die Replikations-Queue. Jede Anwendung muss deklarieren, ob ihre Abhängigkeiten unabhängig sind, oder einen reversiblen Framework-Binding-Vertrag bereitstellen. Verifizieren Sie vor der Wartung sowohl das Kandidaten-Binding als auch die Wiederherstellung des vorherigen Bindings auf isolierten Kopien. Bewahren Sie Anwendungs-Releases, Zugangsdaten und Daten während eines Rollbacks auf; stellen Sie niemals eine alte Replikationsdatenbank über Einträgen wieder her, die nach dem Backup erfasst wurden.

Vor der Aktivierung liest Omnitron die auf dem Datenträger gespeicherten Bootstrap-Deklarationen zuvor aktiver Anwendungen mit dem isolierten Reader des Kandidaten, der ausführenden Node-Binärdatei, den Preload-Argumenten, dem Arbeitsverzeichnis und dem privaten Environment. Ein fehlgeschlagener Lesevorgang lehnt den Übergang ab, bevor ein Prozess gestoppt oder eine Abhängigkeit neu gebunden wird; CLI und Console erhalten denselben Upgrade-Fehler. Das Environment verbleibt auf dem Node und wird weder in das Inventar noch in Wiederherstellungsnachweise geschrieben. Identische Bootstrap-Pfade werden einmalig geprüft, Offline-Anwendungen werden nicht importiert und klassische Anwendungen bleiben durch ihre Binding- und Health-Verträge abgedeckt. Für den Lesevorgang gilt ein Gesamtzeitlimit von zwei Minuten. Dies validiert den Loader gegen die aktuellen Anwendungs-Bindings; es ersetzt nicht das Testen der Kandidaten-Bindings auf isolierten Kopien.

Ein Lesen der Deklaration importiert nicht jedes Worker-Modul. Bevor Sie eine isolierte oder gepinnte Anwendungs-Runtime umschalten, verifizieren Sie ihren vollständigen physischen npm-Abhängigkeitsgraphen sowie Paket-Hashes und native Addons. Eine als `process`, `buffer` oder `events` deklarierte Abhängigkeit ist ein npm-Paket, auch wenn Node ein Builtin mit demselben Namen besitzt; ein Manifest, das das Builtin substituiert, kann eine Hash-Prüfung bestehen und dennoch bei einem Import wie `process/` fehlschlagen. Bewahren Sie den Verifier und den Abhängigkeits-Snapshot jeder Registrierung bei deren Artefakten auf und lehnen Sie unvollständige Snapshots ab, bevor Sie Anwendungen stoppen.

Aktualisieren Sie jeweils einen Node nach dem anderen. Verifizieren Sie Health, RPC-Authentifizierung und Replikationsfortschritt jeder zuvor laufenden Anwendung, bevor Sie zum nächsten Node übergehen. Ein laufender Daemon allein erfüllt diese Prüfung nicht. Der [Backend-Handoff-Workflow](./backend-handoff.md) steht erst nach einem separat vorbereiteten Übergang des Resident-Owners zur Verfügung; ein normales Bundle-Upgrade ändert nicht stillschweigend die Prozessinhaberschaft oder das Systemkonto.

### Rolling Upgrades und Datenbankaustausch {#rolling-upgrades-and-database-replacement}

Aktualisieren Sie Master und Nodes unabhängig voneinander. Neue Master hängen eine versionierte Empfangsbestätigung mit `committedIds` und `discardedIds` an; alte Nodes ignorieren das zusätzliche Feld. Neue Nodes akzeptieren weiterhin alte Bestätigungen und erfassen sie als unverifiziert. Ein Worker, der nur an einen benutzerdefinierten Empfänger pusht, muss vor dem Upgrade seines Controllers authentifiziertes Pull unterstützen. Prüfen Sie auf einen aktuellen Mesh-Status und eine neue Empfangsbestätigung, bevor Sie das Rollout fortsetzen.

Bestehende ausstehende IDs bleiben während der SQLite-Migration unverändert. Neu angehängte Einträge verwenden auf der Leitung eine persistente zufällige Buffer-Epoche und Sequenz. Eine neue lokale Datenbank kann daher im Master-Ledger nicht mit den IDs der vorherigen Datenbank kollidieren. Eine Empfangsbestätigung aus einer anderen Epoche wird abgelehnt. Das Wiederherstellen eines Datenbank-Snapshots entspricht nicht dem Erstellen einer neuen Datenbank: Stellen Sie den gesamten Zustand gemeinsam wieder her und koordinieren Sie das Replay mit dem Master. Kopieren Sie keine Tabellen und setzen Sie Sequenzen nicht manuell zurück.

SQLite-Nachweise nutzen den öffentlichen Omnitron-Migrations-Runner, gestützt auf Titan und Kysera. Schemaänderungen und Migrationshistorie werden gemeinsam committet. Die Migration ist additiv und besitzt kein destruktives automatisches Rollback. Ältere Master können neue Node-Batches bestätigen, ihre Empfangsbestätigungen bleiben jedoch unverifiziert. Sobald ein Node beginnt, epochenqualifizierte IDs auszugeben, erfordert ein Downgrade seiner Binärdatei einen expliziten Kompatibilitätsplan: Ein älterer Producer würde wieder auf numerische IDs zurückfallen und könnte einen ausstehenden Eintrag unter einem anderen Ledger-Schlüssel erneut senden. Backend-Kompatibilitätsprüfungen decken sowohl die Migrations-Registries des Masters als auch des lokalen Nodes ab. Die Master-Migration `014_replication_receipts` markiert historische Ergebnisse als unverifiziert, da frühere Verwerfungen nicht zuverlässig abgeleitet werden können. Das Deduplizierungs-Ledger besitzt ein Aufbewahrungsfenster; es ist kein unbegrenztes Exactly-Once-Archiv.

## Ein Linux-Systemupdate ausliefern {#linux-system-delivery}

Ein registrierter Linux-Host kann einen qualifizierten Operator und einen Host-Plan
empfangen, während seine aktuellen Dienste weiterlaufen. Behandeln Sie Auslieferung und Aktivierung als
getrennte Freigaben. Verwenden Sie ein Administratorkonto und bewahren Sie die ursprünglichen
Inbox-IDs, Manifest-Digests und Reviews für jeden Host auf.

| Phase | Befehl | Aufzubewahrende Nachweise |
| --- | --- | --- |
| Host identifizieren | `omnitron fleet rollout delivery-recipient <node>` | Gepinnte administrative Registrierung. Dies liest den Controller-Datensatz, ohne den Node zu kontaktieren. |
| Empfängerarchiv zulassen | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokales Katalog-Review des Originalarchivs und unabhängiger Qualifikationsnachweis. |
| Empfänger binden | `omnitron fleet rollout import-receiver <binding>` | Lokale Inbox-ID und Manifest für den ausgewählten Empfänger. |
| Empfänger installieren | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` gibt einen Digest zurück. `install` und `inspect` erfordern diesen Digest und das ursprüngliche Manifest. Die Installation lässt die Runtime-Auswahl unverändert. |
| Operator oder Plan importieren | `omnitron fleet rollout delivery-import <binding>` | Eine separate lokale Inbox und ein separates Manifest für jede Auslieferung. |
| Eingaben ausliefern | `omnitron fleet rollout delivery <operation> <inboxId>` | Bewahren Sie den Empfänger-Digest aus `review` auf. Verwenden Sie ihn für `operator` oder `plan` sowie für spätere `inbox-status`- oder `inspect`-Aufrufe. |
| Umschaltung prüfen | `omnitron fleet rollout system-transition prepare <inboxId>` | Verwenden Sie die **Plan**-Inbox, ihr Manifest, das Empfänger-Review und die native Auswahlrevision. Prüfen Sie die zurückgegebenen Stacks sowie die Anwendungs- und Container-Anzahlen vor der Freigabe. |
| Direkte Umschaltung beobachten | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Prüfen Sie aufbewahrte Runtime-Vorschauen oder setzen Sie die Beobachtung nach einem SSH-/Controller-Verlust fort, ohne Workloads zu stoppen oder `apply` erneut auszuführen. |

Dies sind Befehlsnamen. Verwenden Sie `--help` der gepinnten CLI für erforderliche Eingaben.
Nur das `apply` des Übergangs kann die geprüfte Umschaltung anfordern. Sowohl `apply`
als auch `recover` erfordern den ursprünglichen Vorbereitungs-Digest in `--review`, zusätzlich
zum Empfänger-Digest in `--recipient-review`.

Für die unbeaufsichtigte direkte kalte A→C-Ersetzung aller drei Rollen unter Linux systemd
(einschließlich systemd 249, unter Verwendung literaler `systemd-run`-Argumente) verwenden Sie
`xec update deploy <policy>` oder `xec update host-auto <policy>`, wenn Kandidat C
`directPairRestartProtocol: 1` ankündigt (qualifiziert auf Node `22.23.4` oder `24.10.0`
mit zwei aufeinanderfolgenden nativen Build-Belegen `[A, C]`, inklusive Erprobung eines automatischen Rollbacks
nach 3 fehlerhaften Prüfungen über mindestens 30 s). Verwenden Sie `xec host-client`, um einen
`0700`-Launcher zu generieren, der Root-Rechte über `runuser` für die ausgewählte CLI des Dienstkontos abgibt.

**Wenn eine Antwort verloren geht**, behalten Sie dieselbe Inbox bei. Verwenden Sie bei einer Empfänger-Installation
`receiver inspect`. Vergleichen Sie bei passiver Auslieferung `delivery inbox-status`
mit `delivery inspect`. Prüfen Sie bei einem Übergang `system-transition status` /
`observe` sowie die ursprünglichen Instanz- und
Operator-Belege, bevor Sie eine Wiederherstellung in Betracht ziehen. Das Senden einer weiteren apply-Anfrage
kann eine bereits laufende Umschaltung unterbrechen.

### Wo der Host übernimmt {#linux-host-operations}

Auf dem Empfänger prüft `omnitron service system-delivery` den registrierten
Endpunkt, das Konto und die physische Instanz, bevor Dateien empfangen werden.
`omnitron service system-preview` liest beide aufbewahrten Runtime-Vorschauen unter dem
Dienstkonto, und `omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) überwacht einen geprüften systemd-Paar-Übergang. Die hostseitige Abstimmung kann eine unterbrochene Operation untersuchen.
Der Vorwärtsstart nach einer externen Ersetzung erfordert einen separaten `review-forward`-Digest.
`omnitron service system-transition-worker` ist ein versteckter Worker,
der von der Übergangsmaschinerie gestartet wird. Rufen Sie ihn nicht manuell auf.

Siehe den [Host-Upgrade-Leitfaden 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
den [Deployment-Leitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) und
den [Leitfaden zur Cluster-Kapazität](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)
für Qualifikationseingaben, Zulassungsbedingungen, Replikat-Kapazitätsrichtlinien und Wiederherstellungsverfahren.

### Cluster-Kapazität und rollierende Zulassung {#cluster-capacity-and-rolling-admission}

Deklarieren Sie optional `capacity` (`StackCapacity`) für einen Stack in `omnitron.config.ts`, um
erforderliche Replikate (`serving + reserveNodes` aus Spitzenverbindungen, maximalen
Anfragen pro Sekunde und Headroom) sowie optionale minimale Host-Kosten zu berechnen. Rollierende Cluster-Deployments
pausieren automatisch, wenn weniger als `required - 1` andere bereite Hosts
(mit Beobachtungen, die `<= 30s` alt sind) verbleiben, priorisieren den Migrationsinhaber gefolgt von
bestätigten leeren oder gestoppten Slots und fixieren die stackweite Redis-Datenbankzuweisung vor
der nodeweisen Auswahl. Prüfen und stellen Sie Ergänzungen bereit mit
`omnitron topology capacity <project> <stack> [--draft]`.

## Multi-Region-Muster {#multi-region-patterns}

Verwenden Sie eine eigene Cluster-ID und Autoritätsdatenbank pro unabhängiger Region. Eine
einzige regionsübergreifende Control Plane erfordert, dass jeder Teilnehmer denselben
beschreibbaren Primary innerhalb seines Lease-Budgets erreicht. Unabhängig verwaltete Nodes können
Flotteninventar und Replikation nutzen, ohne einem Cluster beizutreten.

## Verbindungsverlust und Datenbank-Failover {#connectivity-loss-and-database-failover}

Ein partitionierter Controller verliert seine nutzbare Autorität, wenn die Verlängerung fehlschlägt oder die
lokale Frist abläuft. Ein Worker, der den autoritativen Primary nicht lesen kann,
verweigert einen neuen Stopp-Effekt. Ein lesbarer Standby kann keinen Stopp autorisieren.
Vergleichen Sie nach einer Datenbankwiederherstellung die wiederhergestellte Lease-Historie mit den von den Empfängern
akzeptierten Epochen. Eine ältere Epoche oder eine widersprüchliche Inkarnation in derselben
Epoche erfordert eine Abstimmung. Behalten Sie die bestehenden Anwendungsinhaber bei und prüfen Sie
die Node-Belege, bevor Sie eine Teiloperation erneut versuchen.

## Betrieb {#operations}

| Ziel | Befehl |
| ---- | ------- |
| Cluster-Status prüfen | `omnitron cluster status` |
| Aktuelle Führung freigeben (Administrator) | `omnitron cluster step-down` |
| Node registrieren | `omnitron node add --name N --host H ...` |
| Alle Nodes prüfen | `omnitron node check` |
| Flottenmitglieder & Sperren auflisten | `omnitron fleet list` |
| Platzierungssperre setzen (Drain) | `omnitron fleet drain <member-id> [--apply]` |
| Entleertes Mitglied fortsetzen | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Offline entleertes Mitglied freigeben (Admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Konnektivität pro Node | `omnitron node check <id>` |
| Übung zur Alarmzustellung | `omnitron node alert-drill <node> [--reconnect]` |
| Worker-Metriken abgleichen | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Flottenstatus | `omnitron fleet status` |
| Flottenintegrität | `omnitron fleet health` |
| Flottenmetriken | `omnitron fleet metrics` |

## Anti-Patterns {#anti-patterns}

- **Einen beobachteten Leader als Autorisierung für einen späteren Effekt behandeln.** Erfordern Sie
  eine aktuelle Epoche bei der Datenbanktransaktion oder dem entfernten Empfänger.
- **Unabhängige Datenbanken für Controller in einem Koordinations-Namespace.** Alle
  Bewerber müssen eine einzige beschreibbare Autorität verwenden, deren Wiederherstellung Epochen bewahrt.
- **Vermischen von Legacy-Peer-Voting mit PostgreSQL-Leases.** Überführen Sie alle aktivierten
  Teilnehmer über einen geprüften Plan, bevor koordinierte Arbeit zugelassen wird.
- **Löschen abgelaufener Lease-Zeilen.** Dies setzt Fencing-Epochen zurück; geben Sie die Inhaberschaft frei,
  ohne deren Historie zu löschen.
- **Unbegrenzte Pool-/Lock-Wartezeiten.** Konfigurieren Sie endliche Fristen für die Pool-Akquisition;
  Lease-Operationen begrenzen bereits SQL-Anweisungen und Lock-Wartezeiten.
- **`OmnitronSync` als Low-Latency-RPC behandeln.** Es handelt sich um Batch-Replikation
  mit einer nominalen Master-Pull-Kadenz von 15 s. Für Echtzeit-Koordination
  über Daemons hinweg verwenden Sie direktes RPC zum jeweiligen
  Dienst.
- **Die `data/daemon-state.db` eines Slaves bearbeiten und erwarten, dass sich die Änderung verbreitet.**
  Slaves sind der Master-Konfiguration nachgelagert. Änderungen werden bei der
  nächsten Synchronisierung überschrieben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md#cluster-subsystem) — wie sich
  das Cluster einfügt
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dienste-Referenz](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — Cluster-Konfigurationsfelder
