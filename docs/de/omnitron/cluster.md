---
sidebar_position: 9
id: "de/omnitron/cluster"
slug: "/de/docs/omnitron/cluster"
title: "Cluster und Fleet"
description: "Omnitron auf mehreren Knoten — Leader-Wahl, Zustandsreplikation und Fleet-Operationen."
locale: "de"
canonicalId: "omnitron/cluster"
canonicalSha256: "77271699e9f22892"
---

# Cluster und Fleet {#cluster-fleet}

Wenn Sie Omnitron auf mehr als einem Knoten betreiben, koordinieren zwei Subsysteme diese Knoten: **Cluster** (Leader-Wahl, Control-Plane-Konsistenz) und **Fleet** (Knotenbestand, knotenübergreifende Abfragen).

Diese Seite behandelt beide Subsysteme. Betreiber von Einzelknoten können diesen Abschnitt überspringen — nichts davon wird ohne `cluster.enabled: true` oder registrierte Fleet-Knoten ausgeführt.

Verifiziert gegen `apps/omnitron/src/cluster/` und
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Eine visuelle Einführung in die Begriffe Owner, Guardian, Knotentopologie und Console finden Sie im [Architektur-Leitfaden](./architecture.md).

## Zwei Rollen, zwei Ebenen {#two-roles-two-layers}

| Ebene | Konzept | Service-ID |
| ----- | ------- | ---------- |
| Cluster | Leader / Follower innerhalb einer kleinen Gruppe von Daemons | `OmnitronCluster` |
| Fleet | Knotenbestand, knotenübergreifende Fleet-Operationen | `OmnitronFleet`, `OmnitronNodes` |
| Zustandssynchronisation | Daemon-zu-Daemon-Batch-Replikation | `OmnitronSync` |

Ein Daemon in `role: master` bildet die Control Plane. Ein Daemon in
`role: slave` läuft autonom und synchronisiert über `OmnitronSync` zurück an den Master. Die optionale Cluster-Koordination beobachtet den aktuellen Datenbank-Lease-Inhaber über `OmnitronCluster`; sie überträgt die Anwendungs-Eigentümerschaft nicht automatisch.

## Wann Sie was verwenden sollten {#when-to-use-what}

| Setup | Empfehlung |
| ----- | --- |
| Einzelne Maschine, keine Hochverfügbarkeit (HA) nötig | Keines von beiden — Standard `role: master`, kein Cluster |
| Mehrere Maschinen, kein Leader-Konzept (jeder Daemon unabhängig) | Fleet — Knoten registrieren, knotenübergreifend abfragen |
| Mehrere Controller, die eine gemeinsame Autoritätsbeobachtung benötigen | Optionale PostgreSQL-Lease-Koordination; externe Effekte erfordern weiterhin Empfänger-Fencing |
| Multi-Region mit autonomen Edge-Knoten, die mit einem zentralen Master synchronisieren | Fleet + Master-Slave-Rollenmuster (kein Cluster erforderlich) |

## PostgreSQL-autoritative Koordination {#postgresql-authoritative-coordination}

`LeaderElection` verwendet jetzt den optionalen Provider
`@omnitron-dev/titan-database/coordination`. Eine Zeile in
`titan_database_leases` erfasst die Controller-Identität, eine frische Inkarnation für jede Prozesslebensdauer, eine dauerhafte dezimale Epoche sowie die von PostgreSQL gemessene Ablaufzeit.
Die Migration `016_cluster_lease` erstellt diese Tabelle über die Migrationsfassade von Omnitron.
Der Provider legt beim Start keine Tabellen an.

Dies ersetzt die frühere Peer-Election-Implementierung. `requestVote` und
`leaderHeartbeat` sind keine RPC-Methoden mehr. Ein entfernter Aufrufer kann sich nicht selbst zum Leader erklären, keinen Term ändern und keine Wahlen unterdrücken. Alle verbleibenden Cluster-RPC-Methoden erfordern eine authentifizierte Autorität.

Erwerb und Verlängerung werden synchron festgeschrieben (Commit). Konkurrierende Instanzen serialisieren über dieselbe Datenbankzeile; beim Freigeben eines Lease bleibt die Epoche erhalten, anstatt gelöscht zu werden.
Ein neuer Eigentümer erhält eine höhere Epoche. Eine abgelaufene Zuteilung kann nicht verlängert werden, und ein alter Eigentümer kann den Lease seines Nachfolgers nicht freigeben. Dezimalzeichenketten erhalten Epochen auch oberhalb des sicheren Integer-Bereichs von JavaScript.

PostgreSQL stellt [konfliktsicheres Einfügen](https://www.postgresql.org/docs/current/sql-insert.html),
[Zeilensperren](https://www.postgresql.org/docs/current/explicit-locking.html) und
[die Datenbankuhr](https://www.postgresql.org/docs/current/functions-datetime.html) bereit.
Alle konkurrierenden Instanzen müssen dieselbe beschreibbare Datenbank verwenden. Deren Recovery-/Failover-Richtlinie muss bereits bestätigte (committed) Epochen bewahren. Hierbei handelt es sich um eine datenbankgestützte Koordination, nicht um ein unabhängiges Raft-Quorum oder ein repliziertes Omnitron-Befehlslog.

### Autorität und Effekt-Fencing {#authority-and-effect-fencing}

Ein Worker lässt einen verwalteten Stack-Stopp erst zu, nachdem er die Ed25519-Signatur des Controllers verifiziert und den aktuellen Lease auf dem beschreibbaren PostgreSQL-Primary gelesen hat. Der signierte Plan bindet das registrierte Cluster und den Knoten, Quellprojekt und -Stack, die Owner-Revision, die Anwendungsgenerationen, unveränderliche Container-IDs sowie die Ablaufzeit. Der Worker merkt sich die höchste akzeptierte Epoche in seinem dauerhaften Zustand. Er prüft die Autorität erneut zwischen dem Herunterfahren der Anwendung, der Außerbetriebnahme der Infrastruktur und dem Entfernen der Container.
Ein verlorener Lease kann zu einem teilweisen Stopp führen. Prüfen Sie das Ergebnis pro Knoten und holen Sie einen frischen Plan vom aktuellen Leader ein, bevor Sie fortfahren. Arbeiten, die vor einem Übergang zugelassen wurden, können noch abgeschlossen werden. Ein nicht erreichbarer Knoten bleibt unbestätigt.

Verwenden Sie `PostgresLeaseStore.withLease` für Effekte innerhalb derselben PostgreSQL-Transaktion.
Das Empfängerprotokoll unterstützt `stack.stop` und `stack.resume-installed`.
Die Wiederherstellung bindet den letzten Knotenstopp, die Anwendungsgenerationen, das beibehaltene Release, die Startkonfiguration und die Platzierung an eine neue signierte Operation. Jeder Knoten prüft den aktiven Lease, bevor er seinen Owner öffnet und bevor er jeden Start auslöst. Ein bereits zugelassener Start darf über einen Führungswechsel hinweg abgeschlossen werden. Spätere Starts erfordern aktuelle Autorität. Ein Wiederherstellungsplan besitzt ein fünfminütiges Zulassungsfenster. Neue Deployments und Infrastruktur-Provisionierung erfordern separate Empfängeradapter. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications). Zustandsbehaftetes Failover benötigt zusätzlich einen vom Datendienst erzwungenen Fence. Siehe die [Auslieferungs-Gates](./release-readiness.md).

Der Controller begrenzt die lokale Aktualität **vor** seiner Datenbankanfrage mithilfe monotoner Zeit und einer Wall-Clock-Ablaufprüfung für den Fall eines Host-Suspend. Eine verzögerte Antwort kann keine neue volle Lebensdauer beginnen. Datenbankfehler, eine verlorene Verlängerung oder eine abgelaufene Bestätigung machen den Controller zum Follower. Ausstehende Anfragen können ihn nach dem Herunterfahren oder einem vom Betreiber angeforderten Step-Down nicht wiederbeleben.

### Controller oder Worker registrieren {#enroll-a-controller-or-worker}

Wenden Sie die Omnitron-Migration `016_cluster_lease` auf die gemeinsame Autoritätsdatenbank an.
Konfigurieren Sie die Daemon-Service-Umgebung mit `OMNITRON_CLUSTER_DATABASE_URL`.
Gewähren Sie Controllern `SELECT`, `INSERT` und `UPDATE` auf `titan_database_leases`.
Worker benötigen nur `SELECT`. Entfernte Verbindungen erfordern `sslmode=verify-full`.
Verwenden Sie eine Datenbank-Failover-Richtlinie, die bestätigte Lease-Schreibvorgänge bewahrt.

Setzen Sie die folgenden Felder in der privaten `$OMNITRON_HOME/config.json` der Instanz.
Verwenden Sie dieselbe Cluster-ID für alle Teilnehmer und eine eindeutige, stabile Empfänger-ID pro Installation. Fixieren Sie die passende `nodeId` jedes Ziels in dessen Stack-Topologie. Die Adresse eines Knotens kann sich unabhängig von der Identität ändern, die eine Zuweisung akzeptiert hat.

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

Die beiden Timing-Felder sind optional. Jeder Lease muss mindestens drei Heartbeat-Intervalle abdecken. Controller benötigen für die Wahl außerdem eine lokale Fleet-Identität. Die dauerhafte Registrierung eines Workers lehnt beim Neustart eine fehlende Konfiguration oder eine abweichende Identität ab.
Gewöhnliche Single-Controller-Fleets können den standardmäßig deaktivierten Modus verwenden.

## `OmnitronCluster`-RPC-Service {#omnitroncluster-rpc-service}

| Methode | Auth | Wirkung |
| --- | --- | --- |
| `getClusterState()` | Viewer / Operator / Admin oder Control-Plane-Service | Koordination, Autoritätsgrund, Epoche, beobachteter Leader und Lease-Aktualität |
| `stepDown()` | Administrator | Lokal herabstufen, diese Epoche freigeben und ein Lease-Intervall warten, bevor erneut konkurriert wird |
| `isLeader()` | Viewer / Operator / Admin oder Control-Plane-Service | Ob dieser Controller derzeit über eine bestätigte frische Zuteilung verfügt |

```bash
omnitron cluster status
omnitron cluster step-down
```

Der Status umfasst `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` sowie die von diesem Backend unterstützten Empfängeroperationen in `fencedOperations`.
Verwenden Sie `omnitron --json cluster status` in der Automatisierung. `participant` unterscheidet zwischen Controller, registriertem Worker und eigenständigem Daemon. Worker melden ihre registrierte Identität. Ein Legacy-Peer ohne den Diagnosedienst liefert eine unbekannte Teilnahme und einen CLI-Exit-Status ungleich null. Die Wiederherstellungs-Vorprüfung (Preflight) prüft die Fähigkeiten des Prozess-Owners und die aufbewahrten Nachweise separat.
`term` ist eine dezimale Epochen-Zeichenkette oder `null`, wenn keine Autorität beobachtet wurde.
Eine abgelaufene Beobachtung hat keine `leaderId`. Das frühere Feld `votedFor` wurde entfernt.
Die CLI meldet dieselbe Autorität und dieselben Gründe, die auch an die Knotendiagnose der Console zurückgegeben werden.

Wenn eine Lease-Freigabe nicht bestätigt werden kann, meldet der Step-Down einen Fehler; der lokale Controller bleibt herabgestuft und der Datenbank-Lease läuft normal ab. Er behauptet niemals, dass bereits ein anderer Controller übernommen hat. Das Herunterfahren des Prozesses macht zudem ausstehende Erwerbs-/Verlängerungsergebnisse ungültig, bevor die Autorität freigegeben wird.

### Upgrade-Grenze {#upgrade-boundary}

Bereiten Sie die additive Schema-Erweiterung vor und bewahren Sie ein verifiziertes Rollback-Artefakt auf, bevor Sie ein Backend ersetzen. Bestehende Master-/Slave-Prozesse benötigen keine aktivierte Cluster-Koordination. Mischen Sie in einer aktivierten Control Plane keine Legacy-Peer-Election-Controller mit Lease-Controllern: Deaktivieren Sie die Legacy-Wahl auf allen Teilnehmern, bevor Sie den neuen Koordinationsmodus zulassen. Diese Änderung allein überträgt weder laufende Workloads noch beweist sie die Sicherheit eines zustandsbehafteten Failovers.

## Konfigurationssynchronisation — `ConfigSyncService` {#config-sync--configsyncservice}

Der Daemon erstellt beim erfolgreichen Cluster-Start auf einem Controller einen Konfigurations-Hash-Tracker.
Der Tracker stellt Vergleichs- und Synchronisationshelfer bereit. Eine automatische Verteilung von Ecosystem-Dateien zwischen Controllern ist beim Daemon-Start nicht verdrahtet. Stellen Sie geprüfte Deklarationen auf jedem Controller unabhängig bereit.

## `OmnitronFleet`-RPC-Service — Knotenbestand {#omnitronfleet-rpc-service--node-inventory}

Getrennt von Clustern zu betrachten. Eine Fleet ist eine beliebige Menge registrierter Knoten;
sie benötigen keine Leader-Wahl.

| Methode | Auth | Wirkung |
| ------ | ---- | ------ |
| `listNodes()` | Viewer | Alle registrierten Fleet-Knoten |
| `getNode({nodeId})` | Viewer | Ein Knoten anhand der ID |
| `getSummary()` | Viewer | Aggregierter Zustand, Zähler |
| `registerNode(registration)` | Operator | Einen Knoten zur Fleet hinzufügen |
| `removeNode({nodeId})` | Operator | Entfernen |
| `setRole({nodeId, role})` | Operator | Hochstufen / herabstufen |
| `drainNode({nodeId})` | Operator | Workloads von diesem Knoten abziehen (Drain) |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### Fleet-Liveness {#fleet-liveness}

Der Master-Scheduler aktualisiert seine eigene registrierte Zeile im konfigurierten Health-Check-Intervall. Der Zustand und die Konnektivität entfernter Knoten stammen aus Prüfungen gegen registrierte Knoten sowie authentifizierten Mesh-Beobachtungen. Ein Aufrufer kann die Liveness eines beliebigen Knotens nicht durch Übergabe seiner ID aktualisieren.

Der Schwellenwert für die Offline-Erkennung der Fleet wird über
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
gesteuert (Standardwert `90_000 ms`).

## `OmnitronNodes` — erweiterte Knotenverwaltung {#omnitronnodes--extended-node-management}

Der Fleet-Service hält die Live-Registry; `OmnitronNodes` hält den **registrierten Bestand** (deklarierte Knoten, SSH-Zugangsdaten, Zustandshistorie). Beide überschneiden sich, dienen jedoch unterschiedlichen Zwecken.

Wichtige Methodenkategorien:

- **Bestand**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Konnektivität**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Historie**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Prüfkonfiguration**: `getCheckConfig`, `setCheckConfig`
  (Ping-/SSH-/Omnitron-Timeouts).

### Uptime-Balken {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` liefert den historischen Zustand aufgeteilt in Zeitsegmente (Buckets). Die Web-App nutzt dies für die grün/gelb/roten Verfügbarkeitsbalken.

| Parameter | Standardwert (RPC-Methode) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 Min. pro Bucket) |

Jeder Bucket meldet die Ping-/Omnitron-Uptime als Prozentwert zwischen `0.0–1.0`. (Der Health-Monitor-Worker des Daemons behält ein längeres Aufbewahrungsfenster — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` —, aber diese Werte steuern die Prüfspeicherung und nicht die Standard-Fensterbildung dieser Methode.)

## Zustandssynchronisation — `OmnitronSync`-Service {#state-sync--omnitronsync-service}

Der Master-Slave-Replikationsmechanismus. Slaves erfassen lokal Metriken, Logs, Traces und Alert-Ereignisse. Der Master ruft alle 15 Sekunden Batches über die authentifizierte Netron-Verbindung ab, übernimmt sie und bestätigt anschließend die akzeptierten, doppelten oder explizit verworfenen IDs. Fehlgeschlagene Einträge bleiben ausstehend.

| Methode | Wirkung |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave-seitig: Ausstehende Daten abrufen, ohne auf den periodischen Sync zu warten |
| `ackDrained({ids, receipt?})` | IDs atomar freigeben und ihr Ergebnis als festgeschrieben (`committed`), verworfen (`discarded`) oder nicht verifiziert (`unverified`) protokollieren |
| `getSyncStatus()` | Gemessene Queue-Bytes/-Alter, dauerhafte Quittungshistorie, lückenloser Fortschritt und protokollierte Verluste |

Verwenden Sie für aufbewahrte Historien `readUnverifiedMetrics` und `acknowledgeReconciliation` über den [Controller-Abgleich](#reconcile-historical-metric-receipts). Die rein maschineninternen Methoden `issueAlertDrill` und `inspectAlertDrill` stellen die Worker-Seite des [Alert-Zustellungstests](./observability.md#alert-drill) bereit.

### Verbindungs-Anmeldedaten {#connection-credentials}

Bei registrierten Nodes öffnet der Controller immer einen Xec-SSH-Tunnel zum Daemon und übermittelt sein Bearer-Token ausschließlich an den numerischen Loopback-Listener. Ein erreichbarer öffentlicher TCP-Port allein erlaubt lediglich eine Liveness-Prüfung. Der integrierte Mesh-Dialer stellt für jeden Node ein fünf Minuten gültiges `service_role`-Credential aus. Er erneuert dieses Credential auf demselben Netron-Peer 30 Sekunden vor Ablauf und fasst dabei gleichzeitige Aufrufe sowie Heartbeat-Lesevorgänge zusammen. Der SSH-Tunnel und laufende Operationen bleiben bestehen. Der Node überprüft die signierte Identität und deren Ablaufzeit bei jedem Aufruf unabhängig.

Die Erneuerung von Credentials hat ein Zeitlimit von zehn Sekunden. Ein Fehlschlag verhindert das Absenden der wartenden Operation und baut die Verbindung mit einem neuen Credential neu auf; eine Anwendungs-Mutation wird dabei nicht erneut abgespielt. Eine abgelehnte Signatur löscht das zwischengespeicherte Signiergeheimnis des Nodes, während ein Transport-Timeout das Geheimnis nicht als falsch einstuft. Der Mesh-Status stellt `credentialExpiresAt`, `credentialRefreshedAt` und `lastCredentialError` ohne Credential-Material bereit. CLI und Console unterscheiden eine abgelaufene Identität von einer intakten authentifizierten Verbindung.

Aktualisieren Sie bei der Einführung einer Token-Ablaufzeit pro Aufruf den Master vor den Nodes: Ältere Master können die Identität eines zugelassenen Peers nicht erneuern. Ein benutzerdefinierter Dialer kann `refreshCredential` und `expiresAt` bereitstellen; nicht erneuerbare Credentials erfordern nach Ablauf eine neue Verbindung. Eine einfache unauthentifizierte Verbindung kann Liveness prüfen, aber nicht replizieren.

Die Mesh-Authentifizierung erfordert, dass der entfernte Daemon einen `service_role`-Principal mit begrenzter Gültigkeitsdauer bestätigt. Ein Ping weist lediglich die Erreichbarkeit nach. Das Auslesen einer Release-Version für die Zulassung, das Abfragen einer Outbox und das Erteilen von Befehlen erfordern alle den authentifizierten Peer. Zeigen mehrere registrierte Node-IDs auf dieselbe Daemon-Adresse, bleibt diese Adresse für die Steuerung nicht verfügbar, bis die Registrierung eindeutig ist.

Stack-Deployments verwenden denselben registrierten Daemon-Host, denselben Port und dieselbe optionale Node-ID wie das Mesh. Ein Fehler in der Registry oder im Trust-Store stoppt das Deployment vor dem SSH-Versand.

Vergleichen Sie beim SSH-Bootstrap den beobachteten Host-Fingerprint vor der Genehmigung mit einer unabhängig als vertrauenswürdig bestätigten Kopie. Die Automatisierung verwendet den registrierten Pin exakt für Host, SSH-Port und Benutzer. Ohne Pin erfordert Xec einen vorhandenen passenden Eintrag in der `known_hosts`-Datei des Controller-Kontos. Eine neue Maschine benötigt eine explizite Vertrauensentscheidung, bevor sie Credentials empfangen kann. [Host-Schlüssel prüfen und genehmigen.](./terminal.md#verify-the-host-before-connecting)

### Sync-Konfiguration — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Ausgelegt für **Eventual-Consistency**-Replikation:
- Slaves puffern aktivierte Datenkategorien im lokalen SQLite-WAL mit `synchronous=FULL`. Das konfigurierte Byte-Budget kann die ältesten unzugestellten Einträge verdrängen; diese Verluste werden protokolliert.
- Der Master-Pull wird nach einer authentifizierten Wiederverbindung fortgesetzt; fehlgeschlagene Einträge bleiben gepuffert.
- Wiederholungsversuche für Verbindungen nutzen exponentielles Backoff; Anwendungsprozesse laufen unabhängig weiter.
- Idempotente Batches — sicher wiederholbar.
- Konfliktlösung: Bei der Konfiguration gewinnt der Master-Zeitstempel; Slave-Daten sind Append-only.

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

Ist der Master offline, laufen Slave-Anwendungen unabhängig weiter. Die Replikation hält Daten bis zum konfigurierten Pufferbudget vor. Kehrt der Master zurück, werden ausstehende Daten in den nachfolgenden Durchläufen abgearbeitet; der Status bewahrt zudem Nachweise über jeden Verlust.

### Verbindung, Rückstand und Zustellung getrennt interpretieren {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` und die Node-Details der Console verwenden dieselbe Interpretation über den browserkompatiblen Einstiegspunkt `@omnitron-dev/omnitron/sync-reading`:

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

Ein verbundener RPC-Kanal beweist Erreichbarkeit, nicht Replikation. Ein aktueller Status ist erforderlich, bevor der Master Fortschritt meldet. Eine leere Queue gilt als abgearbeitet (`drained`); eine kürzliche Bestätigung bei einer jungen Queue bedeutet, dass sie Schritt hält (`keeping up`). Ältere ausstehende Daten bedeuten Aufholen (`catching up`), und eine Queue ohne kürzliche Bestätigung liegt zurück (`behind`). Zeitspannen werden auf dem Quell-Node gemessen, sodass Uhrzeitabweichungen zwischen Hosts keine künstliche Verzögerung erzeugen.

Neue Nodes melden exakte UTF-8-Payload-Bytes. `bufferSize` umfasst ausstehende Payloads; `retainedBufferSize` schließt zusätzlich freigegebene Einträge ein, die auf die Aufbewahrungsfrist warten. Keiner der beiden Werte entspricht der Dateisystemgröße von SQLite, seinen Indizes oder dem WAL. Ein durch transaktionale Trigger gepflegtes Singleton in Kombination mit indizierten Seeks liefert den Status, ohne bei jedem Poll die gesamte Queue zu scannen. Legacy-Schemas verwenden einen gemessenen Fallback.

Das optionale `evidence`-Objekt überdauert einen Daemon-Austausch sowie die reguläre Aufbewahrungsbereinigung:

| Feld | Bedeutung |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Geltungsbereich der aufgezeichneten Historie; für frühere Daten wird keine Garantie abgeleitet |
| `producedThrough` | Höchste lokale Sequenznummer, die in diesem Puffer erzeugt wurde |
| `releasedThrough` | Lückenlose Sequenznummer, die nicht mehr aussteht; kann Verwürfe oder Verdrängungen einschließen |
| `committedThrough` | Lückenlose dauerhafte Payload-Quittungen ab `firstTrackedId`; stoppt bei einem ausstehenden, nicht verifizierten oder verlorenen Eintrag |
| `committedRows` | Einträge, die durch einen initialen Datenbank-Commit oder einen späteren Payload-gebundenen Abgleich bestätigt wurden |
| `discardedRows` | Dauerhaft abgelehnte Einträge, die nach Protokollierung der Ablehnung freigegeben wurden |
| `unverifiedRows` | Freigegebene Einträge ohne dauerhaften Payload-Nachweis |
| `evictedRows` | Nicht zugestellte Einträge, die durch lokale Pufferlimits entfernt wurden |
| `lastCommittedAt`, `lastLossAt` | Persistierte Zeitstempel für bestätigte Commits und bekannte Verluste |
| `reconciliation` | Spätere `verifiedRows`, `restoredRows`, `lastReconciledAt` sowie Nachweisbereich (`master` oder `source`) |

Ein `unverifiedRows`-Wert von null deckt diese aufgezeichnete Epoche ab `firstTrackedId` ab. Ältere gepufferte Zeilen können `syncOutcome = NULL` aufweisen, weil ihr Empfänger vor Einführung der Quittungsbuchführung lag. Dieses Fehlen belegt weder Persistenz noch Verlust; sie liegen außerhalb dieser Abgleichsgrenze und werden nicht stillschweigend zertifiziert.

Diese Sequenzfelder sind Strings, wodurch die Ganzzahlpräzision erhalten bleibt. Eine Grenze vor dem ersten verfolgten Eintrag bedeutet, dass noch keine lückenlose Quittung nachgewiesen wurde. Zähler gelten für die angegebene Tracking-Epoche. Verluste bleiben auch dann sichtbar, wenn die Queue leer wird; ein Neustart oder ein Aufbewahrungsdurchlauf darf sie nicht löschen.

Der Master persistiert das Ergebnis jeder Quittung in derselben Transaktion wie die zugehörigen Daten. Eine verlorene Antwort und ein wiederholter Batch behalten dieses Ergebnis bei: Ein früherer Verwurf wird niemals zu einem festgeschriebenen Duplikat. Schlägt das Protokollieren eines Verwurfs fehl, belässt die Quelle diesen Eintrag als ausstehend. Beginnend mit Migration `015_persistent_metrics` werden Metriken in derselben Transaktion über den PostgreSQL-Adapter von Titan geschrieben. Erfolgreiche Quittungen belegen daher, dass sowohl der Payload als auch sein Ledger-Eintrag festgeschrieben wurden. Der ursprüngliche Messzeitstempel und der authentifizierte Quell-Node bleiben erhalten.

Auf aktualisierten Slave-Daemons schreibt der SQLite-Adapter von Titan die Chart-Historie und die Replikations-Outbox in einer einzigen Transaktion. Ein fehlgeschlagener Outbox-Schreibvorgang setzt beides zurück; Wiederholungen mit denselben Sample-IDs fügen keine Duplikate in die Warteschlange ein. Dies ersetzt den Polling-Wasserzeichen-Mechanismus, der verzögerte Samples überspringen konnte. Die Chart-Aufbewahrungsbereinigung entfernt niemals unzugestellte Outbox-Einträge.

Historische `unverifiedRows` werden durch ein Upgrade nicht automatisch hochgestuft. Ein älteres In-Memory-Ziel hat möglicherweise Werte empfangen, ohne deren ursprüngliche Samples zu persistieren. Ältere Nodes können sofort neue dauerhafte Quittungen erhalten, benötigen jedoch ihr eigenes Backend-Update, um die atomare lokale Outbox zu erhalten. Pufferlimits und Zähler für bekannte Verluste gelten weiterhin; siehe [Diagnose der Metrik-Persistenz](./observability.md#metric-persistence-and-confirmation).

### Historische Metrik-Quittungen abgleichen {#reconcile-historical-metric-receipts}

Verwenden Sie `omnitron --json node reconcile <node>`, um aufbewahrte, freigegebene Metrik-Einträge zu prüfen. Fügen Sie `--restore` hinzu, wenn die identifizierte Historie repariert werden soll. Seiten sind durch Einträge und Bytes begrenzt, fixieren die Quell-Epoche/-Grenze und geben einen Keyset-Cursor zurück. Normale Erfassung und Replikation laufen unabhängig weiter.

Ein Sample stimmt nur dann überein, wenn Metrikname, Anwendung, Quell-Node, Labels, ursprünglicher Zeitstempel und Wert übereinstimmen. Neu abgetastete Charts sind keine exakten Quell-Samples. Die Wiederverwendung einer Identität mit abweichendem Inhalt lässt die Transaktion fehlschlagen. Fehlende Historie wird mit derselben stabilen Sample-Identität und demselben Titan-PostgreSQL-Adapter wie bei der regulären Erfassung wiederhergestellt. Das Wiederherstellen eines alten Datenpunkts ersetzt nicht den neuesten Gauge-Wert.

Das `sync_reconciliations`-Journal des Masters zeichnet einen neuen `present`- oder `restored`-Nachweis, den Payload-Hash, die Sample-Identität, die Quell-Epoche, das ursprüngliche Ledger-Ergebnis, die Quittungs-ID und den Verifizierungszeitpunkt auf. Wiederhergestellte Samples, Nachweise und Summenzähler werden gemeinsam festgeschrieben. Die ursprüngliche `sync_ingested`-Aussage bleibt erhalten: Eine heutige Reparatur beweist nicht, dass der Legacy-Empfänger die Daten bei ihrer ursprünglichen Zustellung festgeschrieben hat.

Auf der Quelle muss der Nachweis zum noch aufbewahrten unveränderlichen Payload und zur Epoche passen. Ihr Journal, die Verringerung von `unverifiedRows` und die Erhöhung von `committedRows` werden in einer einzigen SQLite-WAL/FULL-Transaktion festgeschrieben. Die Bestätigung reserviert den SQLite-Writer vor dem Lesen des Quell-Snapshots, sodass gleichzeitige Live-Erfassung ein verzögertes Read-to-Write-Upgrade nicht ungültig machen kann. Die ursprünglichen Werte von `syncOutcome` und `syncedAt` bleiben unverändert. Wiederholte Seiten und verlorene Antworten können einen Eintrag nicht doppelt zählen oder wiederherstellen. Wiederholen Sie nach einem Fehler denselben Cursor; ein Zurücksetzen der Queue oder eine Datenbankwiederherstellung ist nicht erforderlich. Andere Kategorien, bereinigte Payloads, abgelehnte Einträge, widersprüchliche Inhalte sowie eine andere Epoche können über diesen Metrik-Wiederherstellungspfad nicht zertifiziert werden.

Das optionale Journal verfügt über eine eigene mit Prüfsummen versehene `sync_reconciliation_migrations`-Historie und nutzt den öffentlichen Omnitron-Migrations-Runner über Titan/Kysera. Es fügt zwei Tabellen hinzu und lässt die Core-Registry unverändert. Ein geprüfter Worker, der mit demselben Code erstellt wurde, kann einen älteren Node neben seinem laufenden Daemon abgleichen, ohne die Eigentümerschaft von Anwendungen oder Service-Units zu ändern. Pinnen und verifizieren Sie den Worker, verwenden Sie die vorhandenen nativen Abhängigkeiten des Nodes und testen Sie zunächst das erneute Öffnen seiner Datenbank mit der älteren Runtime. Die normale CLI verwendet RPC und installiert niemals implizit einen Worker.

Die Wiederherstellung berücksichtigt `monitoring.metrics.historyMaxAge`; bereits festgeschriebene Daten, die nach Ablauf der Aufbewahrungsfrist fehlen, werden nicht stillschweigend wiederhergestellt. Ein Nachweis dokumentiert einen vergangenen Commit, nicht jedoch eine unbegrenzte Payload-Aufbewahrung oder eine Replikat-/Backup-Verfügbarkeit. Nachweis-Journale bewahren Hashes und Identitäten unabhängig von der Chart- und Queue-Aufbewahrung ohne vollständige Payloads auf. Solange eine ungelöste historische Lücke oder ein protokollierter Verlust besteht, verhält sich die lückenlose Grenze konservativ und kann an ihrer bisherigen Markierung bleiben. Sie rückt erst dann über diese Unsicherheit hinaus vor, wenn alle Lücken geklärt sind und kein bekannter Verlust verbleibt. CLI und Console unterscheiden verifizierte/wiederhergestellte Zählwerte von ungelöster Historie; ein nicht lesbares Nachweis-Journal bleibt ein expliziter Diagnosefehler.

### Historie vor Zustellungsquittungen {#history-before-delivery-receipts}

Daten vor `firstTrackedId` besitzen keinen ursprünglichen dauerhaften Zustellungsnachweis. Der reguläre Befehl `node reconcile` bleibt bewusst innerhalb der nachverfolgten Grenze. Ein separates Audit der aufbewahrten Historie kann feststellen, was aktuell vorhanden ist, ohne die ursprünglichen Zusicherungen umzuschreiben oder diese Grenze rückwärts zu verschieben.

Gehen Sie bei der Wiederherstellung älterer Historien in dieser Reihenfolge vor:

1. Sichern Sie konsistente SQLite-Snapshots auf ihren Ursprungs-Nodes, bevor die Queue-Retention weitere Nachweise entfernt. Inventarisieren Sie ältere Snapshots und PostgreSQL-Backups; schließen Sie Validierungsdatenbanken sowie synthetische Smoke-Test-Einträge aus.
2. Überprüfen Sie überlappende Quellidentitäten anhand ihres vollständigen Inhalts. Führen Sie wiederholte Snapshots anhand der ursprünglichen Buffer-Sequenz oder Log-UUID zusammen. Protokollieren Sie Quelldatei-Hashes, exakte Zeitgrenzen, Zeilenanzahlen und alle fehlenden Sequenzbereiche.
3. Prüfen Sie begrenzte Pages gegen das Zielsystem. Eine Metrik muss mit ihrem ursprünglichen Namen, Wert, Zeitstempel und den normalisierten Labels übereinstimmen. Ein neu abgetasteter Gauge-Wert ist keine Originalmessung. Alte SQLite-Logs speicherten Millisekunden anstelle ihrer übertragenen Mikrosekunden-Sequenz: Vergleichen Sie auf Basis der gespeicherten Präzision, einschließlich aller strukturierten Felder und der Anzahl identischer Datensätze.
4. Stellen Sie nur fehlende, berechtigte Datensätze wieder her. `reconcileHistoryPage` verwendet den PostgreSQL-Transaktionsadapter von Titan; Payloads, Page-Nachweise und Fortschrittszähler werden gemeinsam mit dauerhaften PostgreSQL-Einstellungen committet. Halten Sie den authentifizierten Transport, die native Runtime sowie die Speicher- und Page-Budgets im geprüften Maintenance-Worker explizit fest. Der Daemon installiert oder führt einen solchen Worker niemals implizit aus.
5. Wiederholen Sie nach der Wiederherstellung einen schreibgeschützten Inhaltsvergleich. Bewahren Sie die Snapshots und den Audit-Bericht auf, einschließlich aller ungelösten Bereiche oder Präzisionseinschränkungen.

Rohdateien können zusätzliche Events liefern, die in Datenbank-Snapshots fehlen. Bewahren Sie die Originaldateien auf ihrem Host auf, einschließlich eines festgelegten Byte-Bereichs für aktive Dateien. Importieren Sie nur Datensätze mit einem vertrauenswürdigen absoluten Zeitstempel und einer eindeutigen Event-Identität. Prüfen Sie vor dem Einfügen sowohl den vollständigen strukturierten Inhalt als auch Zeitstempel und Nachricht des bestehenden Events: Eine Abweichung bei den Metadaten ist ein expliziter ungelöster Fall und keine Erlaubnis, ein Duplikat hinzuzufügen oder die alte Zeile zu überschreiben. Halten Sie undatierte Zeilen und unvollständige mehrzeilige Datensätze archiviert; die Anzahl physischer Zeilen entspricht nicht der Anzahl verlorener Events.

Eine Kollision von Zeit und Nachricht lässt sich nur mit zusätzlichen Identitätsnachweisen auflösen. Beispielsweise können zwei benachbarte Lifecycle-Einträge in derselben Millisekunde unterschiedliche `workerId`-Werte nennen. Vergleichen Sie die Originalzeilen, deren Hashes und alle gespeicherten Felder, bevor Sie sie als zwei separate Events behandeln. Ein abweichender Metadatenwert allein belegt noch nicht, ob das Event fehlt oder ob dasselbe Event transformiert wurde.

Erfassen Sie eine geprüfte Wiederherstellung als neues `HistoryManifest` mit `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (aus `historyGapDigest`), `evidenceDigest` und einer prägnanten `explanation`. Die Referenz muss zu einer bereits verifizierten Quelle auf demselben Node und derselben Kategorie passen, mit einer bekannten positiven Lückenanzahl, die der erwarteten Anzahl der neuen Quelle entspricht. Das ursprüngliche Manifest und die Page-Nachweise bleiben unverändert. Unbekannte Anzahlen, geänderte Fingerprints, konkurrierende Wiederherstellungen und abgelaufene Datensätze können eine Lücke nicht schließen. Erst die abschließende Transaktion mit jeder erwarteten Zeile und der korrekten Hash-Kette legt den separaten Wiederherstellungsnachweis offen. Dabei handelt es sich um geprüfte Wartungsvorgänge, nicht um einen neuen RPC, der beliebige Auflösungs-Flags akzeptiert.

`sync_history_sources` speichert unveränderliche Manifeste und den Fortschritt; `sync_history_pages` speichert geordnete Page-Hashes und Commit-Ergebnisse. Ihre separate, mit Prüfsummen versehene Migrationshistorie nutzt den Runner von Omnitron/Titan/Kysera. Pages bilden eine Hash-Kette, deren abschließender Digest und Gesamtzeilenzahl mit dem Quellmanifest übereinstimmen müssen. Bei einer verlorenen Antwort kann dieselbe Page erneut abgespielt werden; geänderte Daten, eine unterbrochene Kette oder eine widersprüchliche Identität lassen die Transaktion fehlschlagen. Ein Teilimport bleibt explizit partiell. Normale Erfassung (Ingestion), Live-Gauges, Quellzähler und die Anwendungs-Ownership bleiben davon unberührt.

Prüfen Sie die Abdeckung mit `omnitron node check <node>` oder klappen Sie **Historie vor Quittungen · Abdeckung und Lücken** in der Node-Diagnose der Console auf. Beide lesen dasselbe `history`-DTO: Quellzeitgrenzen, geprüfte/erwartete Zeilen, vorhandene/wiederhergestellte Anzahlen, Verifizierungszeitpunkt, beibehaltene Zeitstempel-Präzision und explizite Lücken. Eine wiederhergestellte Lücke zeigt unter `resolved` ihre Erklärung, ihren Verifizierungszeitpunkt und eine separate Quell-ID an; ungelöste Lücken bleiben sichtbar. Ein verifizierter Quellbereich zertifiziert keine frühere Historie. Eine unbekannte Anzahl fehlender Zeilen bleibt unbekannt; eine leere Queue macht daraus keine Null.

Beachten Sie während der Reparatur die konfigurierte Retention-Richtlinie. Die Metrik-Wiederherstellung lehnt Punkte jenseits ihres Historien-Horizonts ab. Fehlende Logs außerhalb des gewählten Log-Horizonts werden als `expiredRows` gezählt und verbleiben in den aufbewahrten Quellarchiven; sie werden nicht erneut eingefügt, nur um sofort wieder bereinigt zu werden. Commit-Nachweise beschreiben ein Audit zu einem bestimmten Zeitpunkt und keine dauerhafte Aufbewahrung jedes Payloads. Datenbank-Backups können vorhandene Log-UUIDs und ihren vollständigen Inhalt unabhängig belegen, ohne eine zweite Kopie in der Live-Tabelle anzulegen.

### Reproduzierbare native Node-Bundles {#reproducible-native-node-bundles}

Bereiten Sie native Daemon-Updates parallel zur laufenden Version vor. Ein Bundle, das `package-lock.json` enthält, wird mit `npm ci --omit=dev` installiert; das Installationsprogramm lehnt jede Änderung an diesem Lock ab, bevor das Kandidatenverzeichnis veröffentlicht wird. Ältere Bundles ohne Lock behalten ihren Installationspfad bei, jedoch sind ihre transitiven Abhängigkeitsversionen nicht eingefroren. Fügen Sie bei der Vorbereitung eines wiederholbaren Fleet-Rollouts einen Lock bei und validieren Sie ihn.

Installation und Aktivierung sind getrennt. Die Installation verifiziert den Archiv-Hash, installiert in ein frisches Geschwisterverzeichnis, führt die zugehörige CLI aus und protokolliert den resultierenden Abhängigkeitsbaum. Bei einer Wiederverwendung dieser Version wird die vollständige Installationsquittung überprüft. Ein laufendes Release wird dabei nicht an Ort und Stelle (in-place) repariert. Native Abhängigkeiten müssen gegen das Betriebssystem, die Architektur und die Node-Runtime des Zielsystems gebaut und getestet werden; eine eingefrorene macOS-Runtime ist kein Linux-Bundle.

Ein Daemon, der noch Anwendungsprozesse besitzt, benötigt für ein vollständiges Node-Update einen kontrollierten Neustart. Erfassen Sie zuerst das exakte Inventar laufender und gestoppter Anwendungen, die Projekt-Boot-Richtlinie, die aktuelle Framework-Version, die Service-Unit, den privaten Zustand und die Replikations-Queue. Jede Anwendung muss deklarieren, ob ihre Abhängigkeiten unabhängig sind, oder einen umkehrbaren Framework-Binding-Vertrag bereitstellen. Überprüfen Sie vor der Wartung sowohl das Kandidaten-Binding als auch die Wiederherstellung des vorherigen Bindings auf isolierten Kopien. Bewahren Sie bei einem Rollback Anwendungs-Releases, Zugangsdaten und Daten auf; stellen Sie niemals eine alte Replikationsdatenbank über Einträge wieder her, die nach dem Backup gesammelt wurden.

Vor der Aktivierung liest Omnitron die auf der Festplatte liegenden Bootstrap-Deklarationen zuvor aktiver Anwendungen mithilfe des isolierten Readers des Kandidaten, der ausführenden Node-Binärdatei, der Preload-Argumente, des Arbeitsverzeichnisses und der privaten Umgebung. Ein fehlgeschlagener Lesevorgang lehnt den Übergang ab, bevor irgendein Prozess gestoppt oder eine Abhängigkeit neu gebunden wird; CLI und Console erhalten denselben Upgrade-Fehler. Die Umgebung verbleibt auf dem Node und wird weder in Inventar- noch in Wiederherstellungsquittungen geschrieben. Identische Bootstrap-Pfade werden einmalig geprüft, Offline-Anwendungen werden nicht importiert, und klassische Anwendungen bleiben durch ihre Binding- und Health-Verträge abgedeckt. Der Lesevorgang hat ein Gesamtzeitlimit von zwei Minuten. Dies validiert den Loader gegen die aktuellen Anwendungs-Bindings; es ersetzt nicht das Testen der Kandidaten-Bindings auf isolierten Kopien.

Ein Lesen der Deklarationen importiert nicht jedes Worker-Modul. Überprüfen Sie vor dem Umschalten einer isolierten oder gepinnten Anwendungs-Runtime den vollständigen physischen npm-Abhängigkeitsgraphen sowie Paket-Hashes und native Addons. Eine als `process`, `buffer` oder `events` deklarierte Abhängigkeit ist ein npm-Paket, auch wenn Node ein gleichnamiges Built-in besitzt; ein Manifest, das stattdessen das Built-in einsetzt, kann eine Hash-Prüfung bestehen und dennoch bei einem Import wie `process/` fehlschlagen. Bewahren Sie den Verifier und den Abhängigkeits-Snapshot jeder Registrierung zusammen mit ihren Artefakten auf und lehnen Sie unvollständige Snapshots ab, bevor Anwendungen gestoppt werden.

Aktualisieren Sie jeweils einen Node nach dem anderen. Überprüfen Sie Health-Status, RPC-Authentifizierung und Replikationsfortschritt jeder zuvor laufenden Anwendung, bevor Sie zum nächsten Node übergehen. Ein laufender Daemon allein genügt dieser Prüfung nicht. Der [Backend-Handoff-Workflow](./backend-handoff.md) wird erst nach einem separat vorbereiteten Resident-Owner-Übergang verfügbar; ein normales Bundle-Upgrade ändert weder die Prozess-Ownership noch das Systemkonto stillschweigend.

### Rolling Upgrades und Datenbankaustausch {#rolling-upgrades-and-database-replacement}

Aktualisieren Sie den Master und die Nodes unabhängig voneinander. Neue Master fügen eine versionierte Quittung mit `committedIds` und `discardedIds` an; alte Nodes ignorieren das zusätzliche Feld. Neue Nodes akzeptieren weiterhin alte Bestätigungen und vermerken sie als unverifiziert. Ein Worker, der nur an einen benutzerdefinierten Empfänger pusht, muss authentifiziertes Pull unterstützen, bevor sein Controller aktualisiert wird. Prüfen Sie vor dem Fortsetzen des Rollouts auf einen aktuellen Mesh-Status und eine neue Quittung.

Bestehende ausstehende IDs bleiben während der SQLite-Migration unverändert. Neu angehängte Einträge verwenden auf der Leitung eine persistente zufällige Buffer-Epoche und -Sequenz. Eine neue lokale Datenbank kann daher im Master-Ledger nicht mit den IDs der vorherigen Datenbank kollidieren. Eine Quittung aus einer anderen Epoche wird abgelehnt. Das Wiederherstellen eines Datenbank-Snapshots ist nicht gleichbedeutend mit dem Erstellen einer neuen Datenbank: Stellen Sie ihren gesamten Zustand gemeinsam wieder her und koordinieren Sie das Replay mit dem Master. Kopieren Sie keine Tabellen und setzen Sie Sequenzen nicht manuell zurück.

SQLite-Nachweise nutzen den öffentlichen Omnitron-Migrations-Runner auf Basis von Titan und Kysera. Schemaänderungen und Migrationshistorie werden gemeinsam committet. Die Migration ist additiv und besitzt keinen destruktiven automatischen Rollback. Ältere Master können neue Node-Batches bestätigen, ihre Quittungen bleiben jedoch unverifiziert. Sobald ein Node damit begonnen hat, epochenqualifizierte IDs auszugeben, erfordert ein Downgrade seines Binaries einen expliziten Kompatibilitätsplan: Ein älterer Producer würde wieder auf numerische IDs zurückfallen und könnte einen ausstehenden Eintrag unter einem anderen Ledger-Schlüssel erneut senden. Backend-Kompatibilitätsprüfungen decken sowohl Master- als auch lokale Node-Migrationsregistries ab. Die Master-Migration `014_replication_receipts` markiert historische Ergebnisse als unverifiziert, da frühere Verwürfe nicht zuverlässig abgeleitet werden können. Das Deduplizierungs-Ledger besitzt ein Retention-Fenster; es ist kein unbegrenztes Exactly-Once-Archiv.

## Ein Linux-Systemupdate ausliefern {#linux-system-delivery}

Ein registrierter Linux-Host kann einen qualifizierten Operator und einen Host-Plan
empfangen, während seine aktuellen Dienste weiterlaufen. Behandeln Sie Auslieferung
und Aktivierung als getrennte Freigaben. Verwenden Sie ein Administratorkonto und
bewahren Sie die ursprünglichen Inbox-IDs, Manifest-Digests und Reviews für jeden Host auf.

| Phase | Befehl | Aufzubewahrende Nachweise |
| --- | --- | --- |
| Host identifizieren | `omnitron fleet rollout delivery-recipient <node>` | Gepinnte administrative Registrierung. Dies liest den Controller-Datensatz, ohne den Node zu kontaktieren. |
| Receiver-Archiv zulassen | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokales Katalog-Review des ursprünglichen Archivs und unabhängiger Qualifikationsnachweis. |
| Receiver binden | `omnitron fleet rollout import-receiver <binding>` | Lokale Inbox-ID und Manifest für den ausgewählten Empfänger. |
| Receiver installieren | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` gibt einen Digest zurück. `install` und `inspect` erfordern diesen Digest und das ursprüngliche Manifest. Die Installation lässt die Runtime-Auswahl unverändert. |
| Operator oder Plan importieren | `omnitron fleet rollout delivery-import <binding>` | Eine separate lokale Inbox und ein separates Manifest für jede Auslieferung. |
| Eingaben ausliefern | `omnitron fleet rollout delivery <operation> <inboxId>` | Bewahren Sie den Empfänger-Digest aus `review` auf. Verwenden Sie ihn für `operator` oder `plan` sowie für spätere `inbox-status`- oder `inspect`-Aufrufe. |
| Umstellung prüfen | `omnitron fleet rollout system-transition prepare <inboxId>` | Verwenden Sie die **Plan**-Inbox, deren Manifest, das Empfänger-Review und die native Auswahlrevision. Prüfen Sie vor der Freigabe die zurückgegebenen Stacks sowie die Anwendungs- und Container-Anzahlen. |

Dies sind Befehlsnamen. Verwenden Sie `--help` der gepinnten CLI für die
erforderlichen Eingaben. Nur `apply` des Übergangs kann die geprüfte Umstellung
anfordern. Sowohl `apply` als auch `recover` erfordern zusätzlich zum
Empfänger-Digest in `--recipient-review` den ursprünglichen Vorbereitungs-Digest in `--review`.

**Wenn eine Antwort verloren geht**, behalten Sie dieselbe Inbox bei. Verwenden Sie
bei einer Receiver-Installation `receiver inspect`. Vergleichen Sie bei einer passiven
Auslieferung `delivery inbox-status` mit `delivery inspect`. Prüfen Sie bei einem
Übergang die ursprünglichen Instanz- und Operator-Quittungen, bevor Sie eine
Wiederherstellung in Betracht ziehen. Das Senden einer weiteren Apply-Anfrage kann
eine bereits laufende Umstellung unterbrechen.

### Wo der Host übernimmt {#linux-host-operations}

Auf dem Empfänger prüft `omnitron service system-delivery` den registrierten
Endpunkt, das Konto und die physische Instanz, bevor Dateien empfangen werden.
`omnitron service system-transition` überwacht einen geprüften systemd-Paarübergang.
Eine hostseitige Abstimmung kann eine unterbrochene Operation untersuchen. Ein
Forward-Boot nach einem externen Austausch erfordert einen separaten
`review-forward`-Digest. `omnitron service system-transition-worker` ist ein
versteckter Worker, der von der Übergangsmechanik gestartet wird. Rufen Sie ihn
nicht manuell auf.

Informationen zu Qualifikationseingaben, Zulassungsbedingungen und
Wiederherstellungsverfahren finden Sie im [Host-Upgrade-Leitfaden für 0.4.42](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

## Multi-Region-Muster {#multi-region-patterns}

Verwenden Sie pro unabhängiger Region eine eigene Cluster-ID und
Authority-Datenbank. Eine einzelne regionsübergreifende Control Plane setzt voraus,
dass jeder Teilnehmer denselben beschreibbaren Primary innerhalb seines Lease-Budgets
erreichen kann. Unabhängig verwaltete Nodes können Fleet-Inventar und -Replikation
nutzen, ohne einem Cluster beizutreten.

## Verbindungsverlust und Datenbank-Failover {#connectivity-loss-and-database-failover}

Ein partitionierter Controller verliert seine nutzbare Autorität, wenn die
Verlängerung fehlschlägt oder die lokale Frist abläuft. Ein Worker, der den
autoritativen Primary nicht lesen kann, verweigert einen neuen Stopp-Effekt. Ein
lesbares Standby kann keinen Stopp autorisieren. Vergleichen Sie nach einer
Datenbankwiederherstellung die wiederhergestellte Lease-Historie mit den von den
Empfängern akzeptierten Epochen. Eine ältere Epoche oder eine widersprüchliche
Inkarnation in derselben Epoche erfordert eine Abstimmung. Behalten Sie die
bestehenden Anwendungs-Owner bei und prüfen Sie die Node-Quittungen, bevor Sie
eine unvollständige Operation erneut versuchen.

## Betrieb {#operations}

| Ziel | Befehl |
| ---- | ------- |
| Cluster-Status prüfen | `omnitron cluster status` |
| Aktuelle Leadership freigeben (Administrator) | `omnitron cluster step-down` |
| Node registrieren | `omnitron node add --name N --host H ...` |
| Alle Nodes prüfen | `omnitron node check` |
| Node leeren (Drain) | `omnitron --json`, danach `OmnitronFleet.drainNode` (noch kein CLI-Kurzbefehl) |
| Konnektivität pro Node | `omnitron node check <id>` |
| Fleet-Status | `omnitron fleet status` |
| Fleet-Zustand (Health) | `omnitron fleet health` |
| Fleet-Metriken | `omnitron fleet metrics` |

## Anti-Patterns {#anti-patterns}

- **Einen beobachteten Leader als Autorisierung für einen späteren Effekt behandeln.**
  Verlangen Sie eine aktuelle Epoche bei der Datenbanktransaktion oder beim entfernten Empfänger.
- **Unabhängige Datenbanken für Controller in einem Koordinations-Namespace.**
  Alle Anwärter müssen eine einzige beschreibbare Authority verwenden, deren Wiederherstellung Epochen bewahrt.
- **Legacy-Peer-Voting mit PostgreSQL-Leases mischen.** Überführen Sie alle
  aktivierten Teilnehmer über einen geprüften Plan, bevor Sie koordinierte Arbeit zulassen.
- **Abgelaufene Lease-Zeilen löschen.** Dadurch werden Fencing-Epochen zurückgesetzt;
  geben Sie die Ownership frei, ohne deren Historie zu löschen.
- **Unbegrenzte Pool-/Lock-Wartezeiten.** Konfigurieren Sie endliche Fristen für
  die Pool-Akquisition; Lease-Operationen begrenzen SQL-Anweisungen und Lock-Wartezeiten bereits.
- **`OmnitronSync` als Low-Latency-RPC behandeln.** Es handelt sich um
  Batch-Replikation mit einer nominalen Master-Pull-Kadenz von 15 s. Verwenden Sie
  für eine daemonübergreifende Echtzeit-Koordination direktes RPC an den jeweiligen Dienst.
- **Die `data/daemon-state.db` eines Slaves bearbeiten und eine Weitergabe erwarten.**
  Slaves sind der Master-Konfiguration nachgelagert. Änderungen werden bei der
  nächsten Synchronisierung überschrieben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md#cluster-subsystem) — wie sich der Cluster einfügt
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dienstereferenz](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — Konfigurationsfelder des Clusters
