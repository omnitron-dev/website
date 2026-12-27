---
sidebar_position: 9
id: "de/omnitron/cluster"
slug: "/de/docs/omnitron/cluster"
title: "Cluster + Flotte"
description: "Multi-Node-Omnitron — Leader-Election, Zustandsreplikation, Flottenoperationen."
locale: "de"
canonicalId: "omnitron/cluster"
canonicalSha256: "9cab86cc1b6deed2"
---

# Cluster + Flotte {#cluster-fleet}

Wenn Sie Omnitron auf mehr als einem Node betreiben, koordinieren zwei Subsysteme
diese Nodes: **Cluster** (Leader-Election, Control-Plane-Konsistenz) und
**Fleet** (Node-Inventar, node-übergreifende Abfragen).

Diese Seite behandelt beide Subsysteme. Betreiber eines einzelnen Nodes können
sie überspringen — nichts davon läuft, solange weder `cluster.enabled: true`
gesetzt ist noch Fleet-Nodes registriert sind.

Verifiziert anhand von `apps/omnitron/src/cluster/` und
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Eine visuelle Einführung in die Terminologie rund um Owner, Guardian,
Node-Topologie und Console finden Sie im [Architekturleitfaden](./architecture.md).

## Zwei Rollen, zwei Ebenen {#two-roles-two-layers}

| Ebene | Konzept | Service-ID |
| ----- | ------- | ---------- |
| Cluster | Leader / Follower innerhalb einer kleinen Gruppe von Daemons | `OmnitronCluster` |
| Fleet | Node-Inventar, node-übergreifende Fleet-Operationen | `OmnitronFleet`, `OmnitronNodes` |
| State-Sync | Daemon-zu-Daemon-Batch-Replikation | `OmnitronSync` |

Ein Daemon mit `role: master` bildet die Control-Plane. Ein Daemon mit
`role: slave` läuft autonom und synchronisiert sich über `OmnitronSync`
zurück zum Master. Die optionale Cluster-Koordination beobachtet den aktuellen
Inhaber des Datenbank-Lease über `OmnitronCluster`; sie überträgt die
Anwendungs-Eigentümerschaft nicht automatisch.

## Wann was verwenden {#when-to-use-what}

| Setup | Einsatz |
| ----- | ------- |
| Einzelne Maschine, kein HA erforderlich | Keines von beiden — standardmäßig `role: master`, kein Cluster |
| Mehrere Maschinen, kein Leader-Konzept (jeder Daemon unabhängig) | Fleet — Nodes registrieren, über alle hinweg abfragen |
| Mehrere Controller mit gemeinsamem Autoritätsnachweis | Optionale PostgreSQL-Lease-Koordination; externe Effekte erfordern weiterhin empfängerseitiges Fencing |
| Multi-Region mit autonomen Edge-Nodes, die mit einem zentralen Master synchronisieren | Fleet + Master-Slave-Rollenmuster (kein Cluster erforderlich) |

## PostgreSQL-autoritative Koordination {#postgresql-authoritative-coordination}

`LeaderElection` verwendet nun den optionalen Provider
`@omnitron-dev/titan-database/coordination`. Eine Zeile in
`titan_database_leases` speichert die Controller-Identität, eine neue Inkarnation
für jede Prozesslebensdauer, eine persistente Dezimal-Epoche sowie den von
PostgreSQL gemessenen Ablaufzeitpunkt. Die Migration `016_cluster_lease` legt
diese Tabelle über die Migrationsfassade von Omnitron an. Der Provider erstellt
beim Start keine Tabellen.

Dies ersetzt die frühere Peer-Election-Implementierung. `requestVote` und
`leaderHeartbeat` sind keine RPC-Methoden mehr. Ein entfernter Aufrufer kann
sich nicht mehr selbst zum Leader erklären, einen Term ändern oder Wahlen
unterdrücken. Alle verbleibenden Cluster-RPC-Methoden erfordern eine
authentifizierte Autorität.

Übernahme und Verlängerung werden synchron committet. Wettbewerber serialisieren
sich über dieselbe Datenbankzeile; beim Freigeben eines Lease bleibt die Epoche
erhalten, anstatt gelöscht zu werden. Ein neuer Inhaber erhält eine höhere Epoche.
Eine abgelaufene Zuteilung kann nicht verlängert werden, und ein früherer Inhaber
kann das Lease seines Nachfolgers nicht freigeben. Dezimal-Strings bewahren
Epochen oberhalb des sicheren Ganzzahlbereichs von JavaScript.

PostgreSQL stellt [konfliktbewusstes Einfügen](https://www.postgresql.org/docs/current/sql-insert.html),
[Zeilensperren (Row Locking)](https://www.postgresql.org/docs/current/explicit-locking.html) und
[die Datenbankuhr](https://www.postgresql.org/docs/current/functions-datetime.html) bereit.
Alle Wettbewerber müssen dieselbe beschreibbare Datenbank nutzen. Deren
Recovery-/Failover-Richtlinie muss committete Epochen erhalten. Es handelt sich
hierbei um datenbankgestützte Koordination, nicht um ein unabhängiges Raft-Quorum
oder ein repliziertes Omnitron-Befehlslog.

### Autorität und Effekt-Fencing {#authority-and-effect-fencing}

Ein Worker lässt einen verwalteten Stack-Stopp erst zu, nachdem er die
Ed25519-Signatur des Controllers verifiziert und das aktuelle Lease auf dem
beschreibbaren PostgreSQL-Primary ausgelesen hat. Der signierte Plan bindet das
registrierte Cluster und den Node, das Quellprojekt und den Stack, die
Owner-Revision, Anwendungsgenerationen, unveränderliche Container-IDs sowie den
Ablaufzeitpunkt. Der Worker speichert die höchste akzeptierte Epoche in seinem
persistenten Zustand. Zwischen dem Herunterfahren der Anwendungen, dem Rückbau der
Infrastruktur und dem Entfernen der Container prüft er die Autorität erneut. Ein
verlorenes Lease kann zu einem teilweisen Stopp führen. Prüfen Sie das Ergebnis
pro Node und holen Sie einen neuen Plan vom aktuellen Leader ein, bevor Sie
fortfahren. Vor einem Übergang zugelassene Arbeiten dürfen noch abgeschlossen
werden. Ein nicht erreichbarer Node bleibt unbestätigt.

Verwenden Sie `PostgresLeaseStore.withLease` für Effekte innerhalb derselben
PostgreSQL-Transaktion. Das Empfängerprotokoll unterstützt `stack.stop` und
`stack.resume-installed`. Die Wiederherstellung bindet den letzten Node-Stopp, die
Anwendungsgenerationen, das beibehaltene Release, die Startkonfiguration und die
Platzierung an eine neue signierte Operation. Jeder Node prüft das aktive Lease,
bevor er seinen Owner öffnet und bevor er jeden Start auslöst. Ein bereits
zugelassener Start darf über einen Führungswechsel hinweg abgeschlossen werden.
Spätere Starts erfordern aktuelle Autorität. Ein Wiederherstellungsplan hat ein
Zulassungsfenster von fünf Minuten. Neue Deployments und die Bereitstellung von
Infrastruktur benötigen separate Empfängeradapter. Siehe
[Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).
Ein zustandsbehafteter Failover erfordert zusätzlich ein vom Datendienst
durchgesetztes Fence. Siehe die [Auslieferungsgates](./release-readiness.md).

Der Controller begrenzt die lokale Aktualität bereits **vor** seiner
Datenbankanfrage anhand monotoner Zeit und einer Wall-Clock-Ablaufprüfung für
das Anhalten des Hosts. Eine verzögerte Antwort kann keine neue volle Lebensdauer
beginnen. Ein Datenbankausfall, eine verpasste Verlängerung oder eine abgelaufene
Bestätigung macht den Controller zum Follower. Ausstehende Anfragen können ihn
nach einem Herunterfahren oder einem vom Operator angeforderten Step-down nicht
wiederbeleben.

### Controller oder Worker registrieren {#enroll-a-controller-or-worker}

Wenden Sie die Omnitron-Migration `016_cluster_lease` auf die gemeinsame
Autoritätsdatenbank an. Konfigurieren Sie die Umgebung des Daemon-Dienstes mit
`OMNITRON_CLUSTER_DATABASE_URL`. Geben Sie Controllern `SELECT`, `INSERT` und
`UPDATE` auf `titan_database_leases`. Worker benötigen nur `SELECT`. Entfernte
Verbindungen erfordern `sslmode=verify-full`. Verwenden Sie eine
Datenbank-Failover-Richtlinie, die bestätigte Lease-Schreibvorgänge bewahrt.

Setzen Sie die folgenden Felder in der privaten Datei `$OMNITRON_HOME/config.json`
der Instanz. Verwenden Sie über alle Teilnehmer hinweg dieselbe Cluster-ID sowie
eine eindeutige, stabile Empfänger-ID pro Installation. Verankern Sie die passende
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

Die beiden Zeitfelder sind optional. Jedes Lease muss mindestens drei
Heartbeat-Intervalle abdecken. Controller benötigen zudem eine lokale
Fleet-Identität für die Wahl. Die persistente Registrierung eines Workers lehnt
beim Neustart eine fehlende Konfiguration oder eine abweichende Identität ab.
Gewöhnliche Fleets mit einem einzelnen Controller können den standardmäßig
deaktivierten Modus verwenden.

## `OmnitronCluster`-RPC-Service {#omnitroncluster-rpc-service}

| Methode | Auth | Wirkung |
| --- | --- | --- |
| `getClusterState()` | Viewer / Operator / Admin oder Control-Plane-Service | Koordination, Autoritätsgrund, Epoche, beobachteter Leader und Lease-Aktualität |
| `stepDown()` | Administrator | Lokal herabstufen, diese Epoche freigeben und ein Lease-Intervall warten, bevor erneut konkurriert wird |
| `isLeader()` | Viewer / Operator / Admin oder Control-Plane-Service | Ob dieser Controller derzeit über eine bestätigte aktuelle Zuteilung verfügt |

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
älterer Peer ohne den Diagnose-Service liefert eine unbekannte Teilnahme und
einen CLI-Exit-Status ungleich null. Der Wiederherstellungs-Preflight prüft die
Fähigkeiten des Prozess-Owners und die aufbewahrten Nachweise separat.
`term` ist ein Dezimal-Epochen-String oder `null`, wenn keine Autorität beobachtet
wurde. Eine abgelaufene Beobachtung hat keine `leaderId`. Das frühere Feld
`votedFor` wurde entfernt. Die CLI meldet dieselbe Autorität und dieselben
Gründe, die auch an die Node-Diagnose der Console zurückgegeben werden.

Kann eine Lease-Freigabe nicht bestätigt werden, meldet der Step-down einen
Fehler; der lokale Controller bleibt herabgestuft und das Datenbank-Lease läuft
regulär ab. Er behauptet niemals, dass bereits ein anderer Controller übernommen
hat. Das Herunterfahren des Prozesses macht zudem ausstehende Übernahme- und
Verlängerungsergebnisse ungültig, bevor die Autorität freigegeben wird.

### Upgrade-Grenze {#upgrade-boundary}

Bereiten Sie die additive Schemaerweiterung vor und bewahren Sie ein verifiziertes
Rollback-Artefakt auf, bevor Sie ein Backend ersetzen. Bestehende
Master-/Slave-Prozesse benötigen keine aktivierte Cluster-Koordination. Mischen
Sie in einer aktivierten Control-Plane keine älteren Peer-Election-Controller mit
Lease-Controllern: Deaktivieren Sie die ältere Wahl auf allen Teilnehmern, bevor
Sie den neuen Koordinationsmodus zulassen. Diese Änderung allein überträgt weder
laufende Workloads noch beweist sie die Sicherheit eines zustandsbehafteten
Failovers.

## Konfigurationsabgleich — `ConfigSyncService` {#config-sync--configsyncservice}

Der Daemon erstellt einen Konfigurations-Hash-Tracker, wenn der Cluster-Start auf
einem Controller erfolgreich ist. Der Tracker stellt Vergleichs- und
Synchronisationshelfer bereit. Eine automatische Verteilung von Ecosystem-Dateien
zwischen Controllern ist beim Daemon-Start nicht verdrahtet. Stellen Sie geprüfte
Deklarationen auf jedem Controller unabhängig bereit.

## `OmnitronFleet`-RPC-Service — Node-Inventar {#omnitronfleet-rpc-service--node-inventory}

Abgegrenzt von Clustern: Eine Fleet ist eine beliebige Menge registrierter Nodes;
sie benötigt keine Leader-Election.

| Methode | Auth | Wirkung |
| ------- | ---- | ------- |
| `listNodes()` | Viewer | Alle registrierten Fleet-Nodes |
| `getNode({nodeId})` | Viewer | Ein Node anhand seiner ID |
| `getSummary()` | Viewer | Aggregierter Zustand, Anzahlen |
| `registerNode(registration)` | Operator | Einen Node zur Fleet hinzufügen |
| `removeNode({nodeId})` | Operator | Entfernen |
| `setRole({nodeId, role})` | Operator | Hochstufen / Herabstufen |
| `drainNode({nodeId})` | Operator | Workloads von diesem Node abziehen (Drain) |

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

### Fleet-Lebenszeichen (Liveness) {#fleet-liveness}

Der Master-Scheduler aktualisiert seine eigene registrierte Zeile im
konfigurierten Health-Check-Intervall. Der Zustand und die Konnektivität
entfernter Nodes stammen aus Prüfungen gegen registrierte Nodes und
authentifizierten Mesh-Beobachtungen. Ein Aufrufer kann die Liveness eines
beliebigen Nodes nicht durch Angabe seiner ID aktualisieren.

Der Schwellenwert zur Offline-Erkennung der Fleet wird durch
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` gesteuert
(Standardwert `90_000 ms`).

## `OmnitronNodes` — erweitertes Node-Management {#omnitronnodes--extended-node-management}

Der Fleet-Service verwaltet die Live-Registry; `OmnitronNodes` verwaltet das
**registrierte Inventar** (deklarierte Nodes, SSH-Zugangsdaten,
Zustandshistorie). Beide überschneiden sich, dienen jedoch unterschiedlichen
Zwecken.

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

### Verfügbarkeitsbalken (Uptime Bars) {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` gibt den historischen Zustand
in Zeitsegmente (Buckets) aufgeteilt zurück. Die Webanwendung nutzt dies für die
grün/gelb/roten Verfügbarkeitsbalken.

| Parameter | Standardwert (RPC-Methode) |
| --------- | -------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 Min. pro Bucket) |

Jeder Bucket meldet die Ping-/Omnitron-Verfügbarkeit als Anteilswert von
`0.0–1.0`. (Der Health-Monitor-Worker des Daemons hält ein längeres
Aufbewahrungsfenster vor — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — diese Werte steuern jedoch die Speicherung der Prüfungen und nicht
das Standardfenster dieser Methode.)

## Zustandssynchronisation — `OmnitronSync`-Service {#state-sync--omnitronsync-service}

Der Master-Slave-Replikationsmechanismus. Slaves erfassen lokal Metriken, Logs, Traces und Alert-Ereignisse. Der Master ruft alle 15 Sekunden Batches über die authentifizierte Netron-Verbindung ab, übernimmt sie und bestätigt anschließend die akzeptierten, doppelten oder explizit verworfenen IDs. Fehlgeschlagene Einträge bleiben ausstehend.

| Methode | Wirkung |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave-seitig: ausstehende Daten abrufen, ohne auf die periodische Synchronisation zu warten |
| `ackDrained({ids, receipt?})` | IDs atomar freigeben und ihr Ergebnis als festgeschrieben, verworfen oder unbestätigt protokollieren |
| `getSyncStatus()` | Gemessene Queue-Bytes und -Alter, dauerhafte Empfangsbestätigungshistorie, lückenloser Fortschritt und protokollierte Verluste |

Für aufbewahrte Historiendaten verwenden Sie `readUnverifiedMetrics` und `acknowledgeReconciliation` über den [Controller-Abgleich](#reconcile-historical-metric-receipts).
Die ausschließlich maschinell genutzten Methoden `issueAlertDrill` und `inspectAlertDrill` stellen die Worker-Seite der [Übung zur Alert-Zustellung](./observability.md#alert-drill) bereit.

### Verbindungszugangsdaten {#connection-credentials}

Bei registrierten Nodes öffnet der Controller stets einen Xec-SSH-Tunnel zum Daemon und übermittelt sein Bearer-Token ausschließlich an den numerischen Loopback-Listener. Ein öffentlich erreichbarer TCP-Port allein erlaubt lediglich einen Liveness-Probe. Der integrierte Mesh-Dialer stellt für jeden Node ein fünf Minuten gültiges `service_role`-Credential aus. Er erneuert dieses Credential auf demselben Netron-Peer 30 Sekunden vor Ablauf und führt dabei gleichzeitige Aufrufe sowie Heartbeat-Lesevorgänge zusammen. Der SSH-Tunnel und laufende Operationen bleiben bestehen. Der Node prüft bei jedem Aufruf unabhängig die signierte Identität und deren Ablaufzeit.

Die Erneuerung von Zugangsdaten unterliegt einer Zehn-Sekunden-Frist. Ein Fehlschlag verhindert das Absenden der wartenden Operation und baut die Verbindung mit einem neuen Credential neu auf; eine Anwendungsmutation wird dadurch nicht erneut ausgeführt. Eine abgelehnte Signatur löscht das zwischengespeicherte Node-Signaturgeheimnis, während ein Transport-Timeout nicht unterstellt, dass das Geheimnis falsch ist. Der Mesh-Status legt `credentialExpiresAt`, `credentialRefreshedAt` und `lastCredentialError` offen, ohne Credential-Material preiszugeben. CLI und Console unterscheiden zwischen einer abgelaufenen Identität und einer gesunden authentifizierten Verbindung.

Aktualisieren Sie den Master vor den Nodes, wenn Sie Token-Ablaufzeiten pro Aufruf einführen: Ältere Master können die Identität eines zugelassenen Peers nicht erneuern. Ein benutzerdefinierter Dialer kann `refreshCredential` und `expiresAt` bereitstellen; nicht erneuerbare Credentials erfordern nach Ablauf eine neue Verbindung. Eine einfache unauthentifizierte Verbindung kann die Erreichbarkeit prüfen, aber nicht replizieren.

Die Mesh-Authentifizierung erfordert, dass der Remote-Daemon einen `service_role`-Principal mit begrenzter Gültigkeitsdauer bestätigt. Ein Ping weist die Erreichbarkeit nach. Das Auslesen einer Release-Version für die Zulassung, das Polling einer Outbox und das Erteilen von Befehlen erfordern alle den authentifizierten Peer. Mehrere registrierte Node-IDs, die auf dieselbe Daemon-Adresse verweisen, lassen diese Adresse für die Steuerung nicht verfügbar, bis die Registrierung eindeutig ist.

Stack-Deployments verwenden denselben registrierten Daemon-Host, Port und dieselbe optionale Node-ID wie das Mesh. Ein Fehler in der Registry oder im Trust-Store stoppt das Deployment noch vor dem SSH-Dispatch.

Vergleichen Sie beim SSH-Bootstrap den beobachteten Host-Fingerprint mit einer unabhängig als vertrauenswürdig bestätigten Kopie, bevor Sie ihn freigeben. Die Automatisierung verwendet den registrierten Pin exakt für diesen Host, SSH-Port und Benutzer. Ohne Pin verlangt Xec einen vorhandenen passenden Eintrag in der `known_hosts`-Datei des Controller-Kontos. Eine neue Maschine benötigt eine explizite Vertrauensentscheidung, bevor sie Zugangsdaten empfangen kann. [Host-Schlüssel prüfen und freigeben.](./terminal.md#verify-the-host-before-connecting)

### Synchronisationskonfiguration — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Ausgelegt für **Eventual Consistency** bei der Replikation:
- Slaves puffern aktivierte Datenkategorien lokal im SQLite-WAL mit `synchronous=FULL`. Das konfigurierte Byte-Budget kann die ältesten noch nicht zugestellten Einträge verdrängen; diese Verluste werden protokolliert.
- Der Master-Pull wird nach einer authentifizierten Wiederverbindung fortgesetzt; fehlgeschlagene Einträge verbleiben im Puffer.
- Verbindungs-Retries verwenden exponentielles Backoff; Anwendungsprozesse laufen unabhängig weiter.
- Idempotente Batches — sicher bei Wiederholungsversuchen.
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

Ist der Master offline, laufen Slave-Anwendungen unabhängig weiter. Die Replikation hält Daten bis zum konfigurierten Pufferbudget vor. Sobald der Master zurückkehrt, werden ausstehende Daten bei nachfolgenden Durchläufen geleert; der Status bewahrt zudem den Nachweis über eventuelle Verluste auf.

### Verbindung, Backlog und Zustellung getrennt auswerten {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` und die Node-Details in der Console nutzen dieselbe Interpretation.
Ein verbundener RPC-Kanal beweist die Erreichbarkeit, nicht die Replikation. Bevor der Master Fortschritt meldet, ist ein aktueller Status erforderlich. Eine leere Queue gilt als geleert; eine kürzliche Bestätigung bei einer noch jungen Queue bedeutet, dass sie Schritt hält. Ältere ausstehende Daten holen auf, und eine Queue ohne kürzliche Bestätigung liegt zurück. Zeitspannen werden auf dem Quell-Node gemessen, sodass eine Uhrzeitabweichung zwischen Hosts keinen künstlichen Rückstand erzeugt.

Neue Nodes melden exakte UTF-8-Payload-Bytes. `bufferSize` umfasst ausstehende Payloads; `retainedBufferSize` schließt zusätzlich freigegebene Einträge ein, die auf die Aufbewahrungsfrist warten. Keiner der beiden Werte entspricht der Dateisystemgröße von SQLite, seinen Indizes oder dem WAL. Ein durch transaktionale Trigger gepflegter Singleton plus indizierte Zugriffe liefert den Status, ohne bei jedem Poll die gesamte Queue zu scannen. Legacy-Schemas nutzen einen gemessenen Fallback.

Das optionale Objekt `evidence` überdauert einen Daemon-Austausch sowie die reguläre Aufbewahrung:

| Feld | Bedeutung |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Geltungsbereich der aufgezeichneten Historie; für frühere Daten wird keine Garantie abgeleitet |
| `producedThrough` | Höchste lokale Sequenznummer, die in diesem Puffer erzeugt wurde |
| `releasedThrough` | Lückenlose Sequenz, die nicht mehr aussteht; kann Verwürfe oder Verdrängungen einschließen |
| `committedThrough` | Lückenlose dauerhafte Payload-Empfangsbestätigungen ab `firstTrackedId`; stoppt bei einem ausstehenden, unbestätigten oder verlorenen Eintrag |
| `committedRows` | Einträge, die durch einen initialen Datenbank-Commit oder einen späteren Payload-gebundenen Abgleich bestätigt wurden |
| `discardedRows` | Dauerhaft abgelehnte Einträge, die nach Protokollierung der Ablehnung freigegeben wurden |
| `unverifiedRows` | Freigegebene Einträge ohne dauerhaften Payload-Nachweis |
| `evictedRows` | Nicht zugestellte Einträge, die durch lokale Pufferlimits entfernt wurden |
| `lastCommittedAt`, `lastLossAt` | Persistierte Zeitstempel für bestätigte Commits und bekannte Verluste |
| `reconciliation` | Nachträgliche `verifiedRows`, `restoredRows`, `lastReconciledAt` und Nachweisbereich (`master` oder `source`) |

Ein Wert von null bei `unverifiedRows` deckt diese aufgezeichnete Epoche ab `firstTrackedId` ab. Ältere gepufferte Zeilen können `syncOutcome = NULL` aufweisen, da ihr Empfänger aus der Zeit vor der Empfangsbestätigungs-Erfassung stammt. Dieses Fehlen belegt weder Persistenz noch Verlust; sie liegen außerhalb dieser Abgleichsgrenze und werden nicht stillschweigend zertifiziert.

Diese Sequenzfelder sind Strings, wodurch die Ganzzahlpräzision erhalten bleibt. Steht die Grenze vor dem ersten nachverfolgten Eintrag, ist noch keine lückenlose Empfangsbestätigung nachgewiesen. Zähler gelten für die angegebene Tracking-Epoche. Verluste bleiben sichtbar, selbst wenn die Queue leer wird; ein Neustart oder ein Retention-Durchlauf darf sie nicht löschen.

Der Master persistiert das Ergebnis jeder Empfangsbestätigung in derselben Transaktion wie die zugehörigen Daten. Bei einer verlorenen Antwort und einem wiederholten Batch bleibt dieses Ergebnis erhalten: Ein früherer Verwurf wird niemals zu einem festgeschriebenen Duplikat. Schlägt das Protokollieren eines Verwurfs fehl, belässt die Quelle diesen Eintrag als ausstehend. Beginnend mit Migration `015_persistent_metrics` werden Metriken in derselben Transaktion über den PostgreSQL-Adapter von Titan geschrieben. Erfolgreiche Empfangsbestätigungen belegen daher, dass sowohl der Payload als auch sein Ledger-Eintrag festgeschrieben wurden. Der ursprüngliche Messzeitstempel und der authentifizierte Quell-Node bleiben erhalten.

Auf aktualisierten Slave-Daemons schreibt der SQLite-Adapter von Titan Chart-Historie und Replikations-Outbox in einer einzigen Transaktion. Ein fehlgeschlagener Outbox-Schreibvorgang setzt beide zurück; Wiederholungsversuche mit denselben Sample-IDs stellen keine Duplikate in die Queue. Dies ersetzt das Polling-Watermark, das verzögerte Samples überspringen konnte. Die Chart-Retention entfernt niemals noch nicht zugestellte Outbox-Einträge.

Historische `unverifiedRows` werden durch ein Upgrade nicht automatisch hochgestuft. Ein älteres In-Memory-Ziel könnte Werte empfangen haben, ohne deren ursprüngliche Samples zu persistieren. Ältere Nodes können sofort neue dauerhafte Empfangsbestätigungen entgegennehmen, benötigen jedoch ihr eigenes Backend-Update, um die atomare lokale Outbox zu erhalten. Pufferlimits und Zähler für bekannte Verluste gelten weiterhin; siehe [Diagnose der Metrik-Persistenz](./observability.md#metric-persistence-and-confirmation).

### Historische Metrik-Empfangsbestätigungen abgleichen {#reconcile-historical-metric-receipts}

Verwenden Sie `omnitron --json node reconcile <node>`, um aufbewahrte, freigegebene Metrikeinträge zu prüfen. Fügen Sie `--restore` hinzu, wenn eine Reparatur der identifizierten Historie beabsichtigt ist. Seiten sind durch Einträge und Bytes begrenzt, legen Epoche/Grenze der Quelle fest und liefern einen Keyset-Cursor zurück. Normale Erfassung und Replikation laufen unabhängig weiter.

Ein Sample stimmt nur dann überein, wenn Metrikname, Anwendung, Quell-Node, Labels, ursprünglicher Zeitstempel und Wert übereinstimmen. Neu abgetastete Charts sind keine exakten Quell-Samples. Die Wiederverwendung einer Identität mit abweichendem Inhalt lässt die Transaktion fehlschlagen. Fehlende Historie wird mit derselben stabilen Sample-Identität und demselben Titan-PostgreSQL-Adapter wie bei der regulären Ingestion wiederhergestellt. Das Wiederherstellen eines alten Punktes ersetzt nicht den neuesten Gauge-Wert.

Das `sync_reconciliations`-Journal des Masters protokolliert einen neuen `present`- oder `restored`-Nachweis, Payload-Hash, Sample-Identität, Quell-Epoche, ursprüngliches Ledger-Ergebnis, Empfangsbestätigungs-ID und Verifizierungszeitpunkt. Wiederhergestellte Samples, Nachweise und Summenzähler werden gemeinsam festgeschrieben. Die ursprüngliche `sync_ingested`-Aussage bleibt erhalten: Eine heutige Reparatur beweist nicht, dass der Legacy-Empfänger die Daten bereits bei der ursprünglichen Zustellung festgeschrieben hat.

Auf der Quelle muss der Nachweis mit dem weiterhin aufbewahrten unveränderlichen Payload und der Epoche übereinstimmen. Das zugehörige Journal, die Verringerung von `unverifiedRows` und die Erhöhung von `committedRows` werden in einer einzigen SQLite-WAL/FULL-Transaktion festgeschrieben. Die Bestätigung reserviert den SQLite-Writer vor dem Lesen des Quell-Snapshots, sodass eine gleichzeitige Live-Ingestion ein verzögertes Upgrade von Lesen auf Schreiben nicht ungültig machen kann. Ursprüngliches `syncOutcome` und `syncedAt` bleiben unverändert. Wiederholte Seiten und verlorene Antworten können einen Eintrag nicht doppelt zählen oder wiederherstellen. Wiederholen Sie nach einem Fehler denselben Cursor; ein Zurücksetzen der Queue oder eine Datenbankwiederherstellung ist nicht erforderlich. Andere Kategorien, bereinigte Payloads, abgelehnte Einträge, widersprüchliche Inhalte und andere Epochen können über diesen Metrik-Wiederherstellungspfad nicht zertifiziert werden.

Das optionale Journal verfügt über eine eigene mit Prüfsummen versehene `sync_reconciliation_migrations`-Historie und nutzt den öffentlichen Omnitron-Migrations-Runner über Titan/Kysera. Es fügt zwei Tabellen hinzu und lässt die Kern-Registry unverändert. Ein geprüfter Worker, der mit demselben Code erstellt wurde, kann einen älteren Node neben seinem laufenden Daemon abgleichen, ohne Anwendungs-Eigentümerschaft oder Service-Units zu ändern. Pinnen und verifizieren Sie den Worker, verwenden Sie die vorhandenen nativen Abhängigkeiten des Nodes und testen Sie zunächst das erneute Öffnen der Datenbank mit der älteren Runtime. Die reguläre CLI nutzt RPC und installiert niemals implizit einen Worker.

Restore berücksichtigt `monitoring.metrics.historyMaxAge`; bereits festgeschriebene Daten, die nach Ablauf der Aufbewahrungsfrist fehlen, werden nicht stillschweigend wiederhergestellt. Ein Nachweis dokumentiert einen vergangenen Commit, nicht jedoch eine unbegrenzte Payload-Aufbewahrung oder Replica-/Backup-Verfügbarkeit. Nachweis-Journale bewahren Hashes und Identitäten unabhängig von der Chart- und Queue-Retention ohne vollständige Payloads auf. Solange eine ungeklärte historische Lücke oder ein protokollierter Verlust bestehen bleibt, verhält sich die lückenlose Grenze konservativ und kann an ihrer bisherigen Position verbleiben. Sie rückt erst über diese Unsicherheit hinaus vor, wenn alle Lücken geklärt sind und kein bekannter Verlust verbleibt. CLI und Console unterscheiden verifizierte/wiederhergestellte Zähler von ungeklärter Historie; ein unlesbares Nachweis-Journal bleibt ein expliziter Diagnosefehler.

### Historie vor Zustellbestätigungen {#history-before-delivery-receipts}

Daten vor `firstTrackedId` besitzen keinen ursprünglichen dauerhaften Zustellnachweis. Der reguläre Befehl `node reconcile` bleibt bewusst innerhalb der nachverfolgten Grenze. Ein separates Audit der aufbewahrten Historie kann feststellen, was derzeit vorhanden ist, ohne die ursprünglichen Aussagen umzuschreiben oder diese Grenze rückwärts zu verschieben.

Gehen Sie bei der Wiederherstellung älterer Historie in dieser Reihenfolge vor:

1. Sichern Sie konsistente SQLite-Snapshots auf ihren Ursprungsknoten, bevor die Aufbewahrungsrichtlinie der Warteschlange weitere Nachweise entfernt. Inventarisieren Sie ältere Snapshots und PostgreSQL-Backups; schließen Sie Validierungsdatenbanken und synthetische Smoke-Test-Einträge aus.
2. Überprüfen Sie überlappende Quellidentitäten anhand ihres vollständigen Inhalts. Führen Sie wiederholte Snapshots über die ursprüngliche Puffersequenz oder Log-UUID zusammen. Dokumentieren Sie die Hashes der Quelldateien, die exakten Zeitgrenzen, die Zeilenanzahlen sowie alle fehlenden Sequenzbereiche.
3. Vergleichen Sie begrenzte Seiten mit dem Zielsystem. Eine Metrik muss in ihrem ursprünglichen Namen, Wert, Zeitstempel und den normalisierten Labels übereinstimmen. Ein neu abgetasteter Gauge-Wert ist keine Originalmessung. Alte SQLite-Logs haben Millisekunden statt ihrer übertragenen Mikrosekundensequenz gespeichert: Vergleichen Sie auf Basis der aufbewahrten Genauigkeit, einschließlich aller strukturierten Felder und der Anzahl gleicher Datensätze.
4. Stellen Sie nur fehlende, berechtigte Datensätze wieder her. `reconcileHistoryPage` verwendet den PostgreSQL-Transaktionsadapter von Titan; Nutzdaten, Seitennachweise und Fortschrittszähler werden gemeinsam mit dauerhaften PostgreSQL-Einstellungen festgeschrieben. Halten Sie den authentifizierten Transport, die native Runtime sowie die Speicher- und Seitenbudgets im geprüften Wartungs-Worker explizit fest. Der Daemon installiert oder startet einen solchen Worker niemals implizit.
5. Wiederholen Sie nach der Wiederherstellung einen schreibgeschützten Inhaltsvergleich. Bewahren Sie die Snapshots und den Audit-Bericht auf, einschließlich aller ungelösten Bereiche oder Genauigkeitseinschränkungen.

Rohdateien können zusätzliche Ereignisse liefern, die in Datenbank-Snapshots fehlen. Bewahren Sie die Originaldateien auf ihrem Host auf, einschließlich eines festgelegten Bytebereichs für aktive Dateien. Importieren Sie nur Datensätze mit einem vertrauenswürdigen absoluten Zeitstempel und einer eindeutigen Ereignisidentität. Prüfen Sie vor dem Einfügen sowohl den vollständigen strukturierten Inhalt als auch Zeit und Nachricht des vorhandenen Ereignisses: Eine Abweichung bei den Metadaten ist ein explizit ungelöster Fall und keine Berechtigung, ein Duplikat hinzuzufügen oder die alte Zeile zu überschreiben. Halten Sie undatierte Zeilen und unvollständige mehrzeilige Datensätze archiviert; die Anzahl physischer Zeilen entspricht nicht der Anzahl verlorener Ereignisse.

Eine Kollision von Zeit und Nachricht lässt sich nur durch zusätzliche Identitätsnachweise auflösen. Beispielsweise können zwei benachbarte Lebenszyklus-Datensätze in derselben Millisekunde unterschiedliche `workerId`-Werte nennen. Vergleichen Sie die Originalzeilen, ihre Hashes und alle gespeicherten Felder, bevor Sie sie als zwei getrennte Ereignisse behandeln. Ein abweichender Metadatenwert allein beweist nicht, ob das Ereignis fehlt oder ob dasselbe Ereignis transformiert wurde.

Erfassen Sie eine geprüfte Wiederherstellung als neues `HistoryManifest` mit `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (aus `historyGapDigest`), `evidenceDigest` und einer prägnanten `explanation`. Die Referenz muss auf eine bereits verifizierte Quelle auf demselben Knoten und in derselben Kategorie verweisen, mit einer bekannten positiven Lückenanzahl, die der erwarteten Anzahl der neuen Quelle entspricht. Das ursprüngliche Manifest und die Seitennachweise bleiben unverändert. Unbekannte Anzahlen, veränderte Fingerprints, konkurrierende Wiederherstellungen und abgelaufene Datensätze können eine Lücke nicht schließen. Erst die abschließende Transaktion mit jeder erwarteten Zeile und der korrekten Hash-Kette legt den separaten Wiederherstellungsnachweis offen. Hierbei handelt es sich um geprüfte Wartungsoperationen, nicht um einen neuen RPC, der beliebige Auflösungs-Flags akzeptiert.

`sync_history_sources` speichert unveränderliche Manifeste und den Fortschritt; `sync_history_pages` speichert geordnete Seiten-Hashes und Commit-Ergebnisse. Ihre separate, prüfsummengesicherte Migrationshistorie verwendet den Omnitron/Titan/Kysera-Runner. Seiten bilden eine Hash-Kette, deren abschließender Digest und Gesamtzeilenanzahl mit dem Quellmanifest übereinstimmen müssen. Eine verloren gegangene Antwort kann dieselbe Seite erneut übertragen; geänderte Daten, eine unterbrochene Kette oder eine widersprüchliche Identität lassen die Transaktion fehlschlagen. Ein Teilimport bleibt explizit unvollständig. Die normale Erfassung, Live-Gauges, Quellenzähler und die Anwendungsverantwortlichkeit bleiben davon unberührt.

Prüfen Sie die Abdeckung mit `omnitron node check <node>` oder klappen Sie in der Knoten-Diagnose der Console den Bereich **Historie vor Zustellbestätigungen · Abdeckung und Lücken** auf. Beide lesen dasselbe `history`-DTO: Quellzeitgrenzen, geprüfte/erwartete Zeilen, vorhandene/wiederhergestellte Anzahlen, Verifizierungszeitpunkt, aufbewahrte Zeitstempelgenauigkeit und explizite Lücken. Eine wiederhergestellte Lücke zeigt ihre Erklärung, den Verifizierungszeitpunkt und eine separate Quell-ID unter `resolved` an; ungelöste Lücken bleiben sichtbar. Ein verifizierter Quellbereich zertifiziert keine frühere Historie. Eine unbekannte Anzahl fehlender Zeilen bleibt unbekannt; eine leere Warteschlange kann sie nicht auf null setzen.

Beachten Sie während der Reparatur die konfigurierte Aufbewahrungsrichtlinie. Die Metrik-Wiederherstellung lehnt Datenpunkte jenseits ihres Historienhorizonts ab. Fehlende Logs außerhalb des gewählten Log-Horizonts werden als `expiredRows` gezählt und verbleiben in den aufbewahrten Quellarchiven; sie werden nicht erneut eingefügt, nur um sofort wieder bereinigt zu werden. Commit-Nachweise beschreiben ein Audit zu einem bestimmten Zeitpunkt, keine dauerhafte Aufbewahrung jeder Nutzlast. Datenbank-Backups können vorhandene Log-UUIDs und ihren vollständigen Inhalt unabhängig belegen, ohne eine zweite Kopie in der Live-Tabelle anzulegen.

### Reproduzierbare native Node-Bundles {#reproducible-native-node-bundles}

Bereiten Sie native Daemon-Updates neben der laufenden Version vor. Ein Bundle, das eine `package-lock.json` enthält, wird mit `npm ci --omit=dev` installiert; der Installer lehnt jede Änderung an dieser Lock-Datei ab, bevor das Kandidatenverzeichnis veröffentlicht wird. Ältere Bundles ohne Lock-Datei behalten ihren Installationspfad bei, aber ihre transitiven Abhängigkeitsversionen sind nicht eingefroren. Fügen Sie bei der Vorbereitung eines reproduzierbaren Fleet-Rollouts eine Lock-Datei bei und validieren Sie sie.

Installation und Aktivierung erfolgen getrennt. Die Installation überprüft den Archiv-Hash, installiert in ein neues Parallelverzeichnis, führt dessen CLI aus und protokolliert den resultierenden Abhängigkeitsbaum. Bei der Wiederverwendung dieser Version wird ihr vollständiger Installationsnachweis überprüft. Ein laufendes Release wird dabei nicht vor Ort repariert. Native Abhängigkeiten müssen für das Betriebssystem, die Architektur und die Node-Runtime des Zielsystems gebaut und getestet werden; eine eingefrorene macOS-Runtime ist kein Linux-Bundle.

Ein Daemon, der noch Anwendungsprozesse besitzt, benötigt für ein vollständiges Node-Update einen kontrollierten Neustart. Erfassen Sie zuvor genau das Inventar der laufenden und gestoppten Anwendungen, die Projekt-Startrichtlinie, die aktuelle Framework-Version, die Service-Unit, den privaten Zustand und die Replikationswarteschlange. Jede Anwendung muss deklarieren, ob ihre Abhängigkeiten eigenständig sind, oder einen umkehrbaren Vertrag für die Framework-Bindung bereitstellen. Überprüfen Sie vor der Wartung sowohl die Kandidatenbindung als auch die Wiederherstellung der vorherigen Bindung an isolierten Kopien. Bewahren Sie bei einem Rollback Anwendungs-Releases, Zugangsdaten und Daten auf; spielen Sie niemals eine alte Replikationsdatenbank über Einträge ein, die nach dem Backup erfasst wurden.

Vor der Aktivierung liest Omnitron die auf der Festplatte liegenden Bootstrap-Deklarationen zuvor aktiver Anwendungen mit dem isolierten Reader des Kandidaten, der ausführenden Node-Binärdatei, den Preload-Argumenten, dem Arbeitsverzeichnis und der privaten Umgebung aus. Ein fehlgeschlagener Lesevorgang lehnt den Übergang ab, bevor ein Prozess gestoppt oder eine Abhängigkeit neu gebunden wird; CLI und Console erhalten denselben Upgrade-Fehler. Die Umgebung verbleibt auf dem Knoten und wird nicht in Inventar- oder Wiederherstellungsnachweise geschrieben. Identische Bootstrap-Pfade werden nur einmal geprüft, Offline-Anwendungen werden nicht importiert und klassische Anwendungen bleiben durch ihre Bindungs- und Health-Verträge abgedeckt. Für den Lesevorgang gilt eine Gesamtfrist von zwei Minuten. Dies validiert den Loader gegen die aktuellen Anwendungsbindungen; es ersetzt nicht das Testen der Kandidatenbindungen an isolierten Kopien.

Ein Lesen der Deklaration importiert nicht jedes Worker-Modul. Bevor Sie eine isolierte oder gepinnte Anwendungs-Runtime umschalten, überprüfen Sie ihren vollständigen physischen npm-Abhängigkeitsgraphen sowie Paket-Hashes und native Addons. Eine als `process`, `buffer` oder `events` deklarierte Abhängigkeit ist ein npm-Paket, auch wenn Node ein gleichnamiges Built-in besitzt; ein Manifest, das stattdessen das Built-in einsetzt, kann eine Hash-Prüfung bestehen und dennoch bei einem Import wie `process/` fehlschlagen. Bewahren Sie den Verifier und den Abhängigkeits-Snapshot jeder Registrierung zusammen mit ihren Artefakten auf und lehnen Sie unvollständige Snapshots ab, bevor Sie Anwendungen stoppen.

Aktualisieren Sie jeweils nur einen Knoten auf einmal. Überprüfen Sie den Zustand, die RPC-Authentifizierung und den Replikationsfortschritt jeder zuvor laufenden Anwendung, bevor Sie zum nächsten Knoten übergehen. Ein laufender Daemon allein erfüllt diese Prüfung nicht. Der [Workflow zur Backend-Übergabe](./backend-handoff.md) steht erst nach einem separat vorbereiteten Übergang des residenten Eigentümers zur Verfügung; ein normales Bundle-Upgrade ändert weder stillschweigend die Prozesseigentümerschaft noch das Systemkonto.

### Rolling-Upgrades und Datenbankaustausch {#rolling-upgrades-and-database-replacement}

Führen Sie das Upgrade von Master und Knoten unabhängig voneinander durch. Neue Master fügen einen versionierten Nachweis mit `committedIds` und `discardedIds` an; alte Knoten ignorieren das zusätzliche Feld. Neue Knoten akzeptieren weiterhin alte Bestätigungen und protokollieren sie als unverifiziert. Ein Worker, der nur an einen benutzerdefinierten Empfänger pusht, muss authentifiziertes Pull unterstützen, bevor sein Controller aktualisiert wird. Prüfen Sie auf einen aktuellen Mesh-Status und einen neuen Nachweis, bevor Sie den Rollout fortsetzen.

Bestehende ausstehende IDs bleiben während der SQLite-Migration unverändert. Neu angehängte Einträge verwenden über die Leitung eine persistente zufällige Puffer-Epoche und eine Sequenz. Eine neue lokale Datenbank kann daher im Master-Ledger nicht mit den IDs der vorherigen Datenbank kollidieren. Ein Nachweis aus einer anderen Epoche wird abgelehnt. Das Wiederherstellen eines Datenbank-Snapshots entspricht nicht dem Erstellen einer neuen Datenbank: Stellen Sie den gesamten Zustand geschlossen wieder her und stimmen Sie das Replay mit dem Master ab. Kopieren Sie keine Tabellen und setzen Sie Sequenzen nicht manuell zurück.

SQLite-Nachweise verwenden den öffentlichen Omnitron-Migrations-Runner auf Basis von Titan und Kysera. Schemaänderungen und Migrationshistorie werden gemeinsam festgeschrieben. Die Migration ist additiv und besitzt keinen destruktiven automatischen Rollback. Ältere Master können neue Knoten-Batches bestätigen, ihre Nachweise bleiben jedoch unverifiziert. Sobald ein Knoten beginnt, epochenqualifizierte IDs auszugeben, erfordert ein Downgrade seiner Binärdatei einen expliziten Kompatibilitätsplan: Ein älterer Producer würde wieder auf numerische IDs zurückfallen und könnte einen ausstehenden Eintrag unter einem anderen Ledger-Schlüssel erneut senden. Backend-Kompatibilitätsprüfungen decken sowohl die Migrationsregistries des Masters als auch der lokalen Knoten ab. Die Master-Migration `014_replication_receipts` markiert historische Ergebnisse als unverifiziert, da frühere Verwerfungen nicht zuverlässig abgeleitet werden können. Das Deduplizierungs-Ledger besitzt ein Aufbewahrungsfenster; es ist kein unbegrenztes Exactly-once-Archiv.

## Ein Linux-Systemupdate ausliefern {#linux-system-delivery}

Ein registrierter Linux-Host kann einen qualifizierten Operator und einen
Host-Plan empfangen, während seine aktuellen Services weiterlaufen. Behandeln
Sie Auslieferung und Aktivierung als getrennte Freigaben. Verwenden Sie ein
Administratorkonto und bewahren Sie die ursprünglichen Inbox-IDs,
Manifest-Digests und Reviews für jeden Host auf.

| Phase | Befehl | Aufzubewahrende Nachweise |
| --- | --- | --- |
| Host identifizieren | `omnitron fleet rollout delivery-recipient <node>` | Angepinnte administrative Registrierung. Dies liest den Controller-Datensatz, ohne den Node zu kontaktieren. |
| Empfänger-Archiv zulassen | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokales Katalog-Review des ursprünglichen Archivs und unabhängiger Qualifizierungsnachweis. |
| Empfänger binden | `omnitron fleet rollout import-receiver <binding>` | Lokale Inbox-ID und Manifest für den ausgewählten Empfänger. |
| Empfänger installieren | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` gibt einen Digest zurück. `install` und `inspect` erfordern diesen Digest und das ursprüngliche Manifest. Die Installation lässt die Runtime-Auswahl unverändert. |
| Operator oder Plan importieren | `omnitron fleet rollout delivery-import <binding>` | Eine separate lokale Inbox und ein separates Manifest für jede Auslieferung. |
| Eingaben ausliefern | `omnitron fleet rollout delivery <operation> <inboxId>` | Bewahren Sie den Empfänger-Digest aus `review` auf. Verwenden Sie ihn für `operator` oder `plan` sowie für spätere Aufrufe von `inbox-status` oder `inspect`. |
| Umschaltung prüfen | `omnitron fleet rollout system-transition prepare <inboxId>` | Verwenden Sie die **Plan**-Inbox, deren Manifest, das Empfänger-Review und die native Auswahlrevision. Prüfen Sie vor der Freigabe die zurückgegebenen Stacks sowie die Anzahl der Applikationen und Container. |

Dies sind Befehlsnamen. Verwenden Sie `--help` der angepinnten CLI für die
erforderlichen Eingaben. Nur das `apply` der Transition kann die geprüfte
Umschaltung anfordern. Sowohl `apply` als auch `recover` erfordern zusätzlich
zum Empfänger-Digest in `--recipient-review` den ursprünglichen
Vorbereitungs-Digest in `--review`.

**Wenn eine Antwort verloren geht**, behalten Sie dieselbe Inbox bei.
Verwenden Sie bei einer Empfängerinstallation `receiver inspect`. Vergleichen
Sie bei einer passiven Auslieferung `delivery inbox-status` mit
`delivery inspect`. Prüfen Sie bei einer Transition die ursprünglichen
Instanz- und Operator-Quittungen, bevor Sie eine Wiederherstellung in Betracht
ziehen. Das Senden einer weiteren Apply-Anfrage kann eine bereits laufende
Umschaltung unterbrechen.

### Wo der Host übernimmt {#linux-host-operations}

Auf dem Empfänger prüft `omnitron service system-delivery` den registrierten
Endpunkt, das Konto und die physische Instanz, bevor Dateien empfangen werden.
`omnitron service system-transition` überwacht eine geprüfte
systemd-Paar-Transition. Die hostseitige Abstimmung kann eine unterbrochene
Operation untersuchen. Ein Forward-Boot nach einem externen Austausch erfordert
einen separaten `review-forward`-Digest.
`omnitron service system-transition-worker` ist ein versteckter Worker, der von
der Transitions-Mechanik gestartet wird. Rufen Sie ihn nicht manuell auf.

Siehe den [Host-Upgrade-Leitfaden für 0.4.39](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md)
für Qualifizierungseingaben, Zulassungsbedingungen und Wiederherstellungsverfahren.

## Multi-Region-Muster {#multi-region-patterns}

Verwenden Sie pro unabhängiger Region eine eigene Cluster-ID und
Authority-Datenbank. Eine einzelne regionsübergreifende Control Plane erfordert,
dass jeder Teilnehmer innerhalb seines Lease-Budgets denselben beschreibbaren
Primary erreicht. Unabhängig verwaltete Nodes können Fleet-Inventar und
-Replikation nutzen, ohne einem Cluster beizutreten.

## Verbindungsverlust und Datenbank-Failover {#connectivity-loss-and-database-failover}

Ein partitionierter Controller verliert seine nutzbare Autorität, wenn die
Verlängerung fehlschlägt oder die lokale Frist abläuft. Ein Worker, der den
autoritativen Primary nicht lesen kann, verweigert einen neuen Stopp-Effekt.
Ein lesbarer Standby kann keinen Stopp autorisieren. Vergleichen Sie nach einer
Datenbankwiederherstellung die wiederhergestellte Lease-Historie mit den von
den Empfängern akzeptierten Epochen. Eine ältere Epoche oder eine
widersprüchliche Inkarnation in derselben Epoche erfordert einen Abgleich.
Behalten Sie die bestehenden Applikationseigentümer bei und prüfen Sie die
Node-Quittungen, bevor Sie eine unvollständige Operation erneut versuchen.

## Betrieb {#operations}

| Ziel | Befehl |
| ---- | ------ |
| Cluster-Status prüfen | `omnitron cluster status` |
| Aktuelle Leadership abgeben (Administrator) | `omnitron cluster step-down` |
| Node registrieren | `omnitron node add --name N --host H ...` |
| Alle Nodes prüfen | `omnitron node check` |
| Node entleeren (Drain) | `omnitron --json`, dann `OmnitronFleet.drainNode` (noch kein CLI-Kurzbefehl) |
| Konnektivität pro Node | `omnitron node check <id>` |
| Fleet-Status | `omnitron fleet status` |
| Fleet-Health | `omnitron fleet health` |
| Fleet-Metriken | `omnitron fleet metrics` |

## Anti-Patterns {#anti-patterns}

- **Einen beobachteten Leader als Autorisierung für einen späteren Effekt behandeln.**
  Verlangen Sie eine aktuelle Epoche bei der Datenbanktransaktion oder beim
  entfernten Empfänger.
- **Unabhängige Datenbanken für Controller in einem Koordinations-Namespace.**
  Alle Anwärter müssen dieselbe beschreibbare Authority verwenden, deren
  Wiederherstellung Epochen bewahrt.
- **Legacy-Peer-Voting mit PostgreSQL-Leases mischen.** Überführen Sie alle
  aktivierten Teilnehmer über einen geprüften Plan, bevor koordinierte Arbeit
  zugelassen wird.
- **Abgelaufene Lease-Zeilen löschen.** Dies setzt Fencing-Epochen zurück;
  geben Sie die Eigentümerschaft frei, ohne deren Historie zu löschen.
- **Unbegrenzte Pool-/Lock-Wartezeiten.** Konfigurieren Sie endliche Fristen
  für die Pool-Akquise; Lease-Operationen begrenzen bereits SQL-Anweisungen
  und Lock-Wartezeiten.
- **`OmnitronSync` als Low-Latency-RPC behandeln.** Es handelt sich um
  Batch-Replikation mit einer nominalen Pull-Kadenz des Masters von 15 s.
  Verwenden Sie für eine Daemon-übergreifende Echtzeitkoordination direktes RPC
  an den jeweiligen Service.
- **Die `state.json` eines Slaves bearbeiten und eine Weitergabe erwarten.**
  Slaves sind der Master-Konfiguration nachgelagert. Änderungen werden bei der
  nächsten Synchronisation überschrieben.

## Siehe auch {#see-also}

- [Architektur](./architecture.md#cluster-subsystem) — Einordnung des Clusters
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Services-Referenz](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — Cluster-Konfigurationsfelder
