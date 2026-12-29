---
id: "de/omnitron/topology"
slug: "/de/docs/omnitron/topology"
title: "Topologie-Workspace"
description: "Physische Platzierungen und konfigurierte Verbindungen untersuchen, Zieländerungen prüfen und die Zielvorgabe von der Runtime-Ausführung getrennt halten."
locale: "de"
canonicalId: "omnitron/topology"
canonicalSha256: "6fdd89895a8a28f2"
---

# Topologie-Workspace {#topology-workspace}

Verwenden Sie **Topology**, um drei Fragen zu beantworten: Was ist deklariert, wo läuft es und welche Nachweise stützen jede Verbindung. Verwenden Sie **Workspace**, um eine Zielplatzierung für ein Projekt und einen Stack zu entwerfen und zu prüfen.

:::note{title="Ausführungsgrenze"}
Der Workspace speichert die Zielvorgabe (Target Intent). **Accept target** und `omnitron topology apply` ändern keine ausführbare Projektkonfiguration, starten oder stoppen keine Anwendungen, migrieren keine Daten und beeinflussen kein Auto-Resume. Ein reguläres Stack-Deployment verwendet weiterhin die konfigurierten Stacks des Projekts. Ein Ziel (Target) ist keine zugelassene Runtime-Migration.

Automatischer Node-Ersatz, ressourcenbewusstes Fleet-Scheduling und Datenbank-Failover sind im [Design der resilienten Control Plane](./resilient-control-plane.md) spezifiziert. Sie werden durch das Speichern eines Ziels nicht aktiviert.
:::

## Die Infrastrukturkarte lesen {#read-the-infrastructure-map}

Die globale Karte kombiniert das tatsächliche Prozess-/Container-Inventar dieses Daemons mit Remote-Stack-Beobachtungen über registrierte Projekte hinweg. Eine Projekt- oder Stack-Auswahl grenzt diese Ansicht ein. Replikat-Karten besitzen eine physische Node-Identität: Zwei Nodes, auf denen dieselbe Anwendung läuft, bleiben getrennte Platzierungen.

| Nachweis | Bedeutung |
| --- | --- |
| Prozessbeobachtung | Der besitzende Daemon hat mit diesem Prozess und seinem Zustand geantwortet |
| Container-Beobachtung | Die besitzende Runtime hat den Zustand und Health-Status dieses Containers zurückgegeben |
| Konfigurierter Endpunkt | Die Startkonfiguration der Anwendung benennt dieses Ziel |
| Deklarierte Abhängigkeit | Die Anwendung deklariert eine Startabhängigkeit |
| Unbekannte Beobachtung | Diese Quelle konnte nicht gelesen werden; Abwesenheit oder Ausfall wurde nicht nachgewiesen |

Aus der Konfiguration abgeleitete Verbindungen behaupten keinen Live-Datenverkehr. Ein Loopback-Endpunkt verbindet sich nur mit einem Dienst auf demselben physischen Node. Ein mehrdeutiger Endpunkt wird nicht willkürlich an die erstbeste passende Datenbank angehängt. Ein gestoppter Container ist nicht allein deshalb gesund (healthy), weil sein letzter Health-Check erfolgreich war.

Remote-Beobachtungen behalten Fehler pro Node und Beobachtungszeitpunkte bei. Ein nicht erreichbares Replikat löscht kein gesundes Replikat, wird nicht zu einem leeren Inventar und zählt nicht als bestätigt gestoppte Anwendung. Logische Anwendungszusammenfassungen können beeinträchtigt (degraded) sein, während der Node-Inspektor erklärt, welche Platzierung nicht gelesen werden konnte.

Das Ziehen im Graphen ändert nur das Ansichtslayout. Suche, Graph-/Listenansicht, der Verbindungsinspektor und die [Tastaturnavigation](./console.md#topology) bleiben verfügbar, ohne die Deployment-Vorgabe zu bearbeiten.

## Service-Isolation von Anwendungen {#application-service-isolation}

Die Prozesstopologie ist der lokale RPC-Graph innerhalb eines Anwendungsstarts. Jede Anwendung, die `topology.expose` oder `topology.access` deklariert, erhält ihren eigenen nativen Netron-Kontext und einen privaten Unix-Listener, der dem residenten Prozess-Owner gehört. Der Management-Namespace des Backends ist davon getrennt.

Zwei Projekte, Stacks oder Instanzen können denselben Servicenamen und dieselbe Version bereitstellen, ohne einen Provider zu teilen. Beispielsweise können `sample/dev/quotes` und `sample/test/quotes` beide `CollectorWorker` bereitstellen; jeder Consumer löst den Worker seiner eigenen Anwendung über `createToken('topology:CollectorWorker')` auf. Es sind weder Service-Umbenennungen noch zusätzliche Namespace-Konfigurationen erforderlich.

Innerhalb einer Anwendung gibt es für jeden Servicenamen bzw. jede Version genau einen deklarierten Provider. Ein zweiter Provider ist ein Startfehler; Omnitron ersetzt niemals stillschweigend einen anderen Provider. Pool-Proxys behalten das PM-Load-Balancing bei, und Singleton-Proxys lösen nach einem Neustart das aktuelle Child auf, ohne die Service-Definitionen der Consumer zu ersetzen.

Dieselben begrenzten Discovery-Prüfungen gelten für Pools und Einzelprozesse. Eine Anwendung bleibt im Zustand `starting`, bis ihre deklarierten Children gestartet sind und die Provider-Veröffentlichung abgeschlossen ist; ein einzelnes bereites Child kann eine unfertige Anwendung nicht online melden. Fehlende aufrufbare Services, ungültige Metadaten und RPC-Fehler behalten die Anwendungs- und Provider-Namen im Startfehler bei. Die CLI-Inspektion und die Anwendungsdetails in der Console lesen denselben aufgezeichneten Fehler. Ein fehlgeschlagener Start gibt die Ressourcen dieses Starts wieder frei; eine unvollständige Bereinigung bleibt im Besitz (owned) und wiederholbar, anstatt als erfolgreicher Stopp gemeldet zu werden.

Das Stoppen oder Neu-Erstellen einer Anwendung schließt nur deren Listener und Provider. Ein Backend-Handoff bewahrt diese vom Owner gehaltenen Kontexte. Bestehende versiegelte (sealed) Anwendungs-SDKs nutzen weiterhin ihren Bootstrap-Vertrag und ihre `topology.access`-API. Ein älterer Owner muss aktualisiert werden, um diese Isolation zu erhalten; die Fähigkeit wird als `applicationTopology@1` gemeldet, und ein Owner-Upgrade erfordert einen geplanten Anwendungsneustart.

Absichtliche Verbindungen zu den öffentlichen Services einer anderen Anwendung verwenden einen expliziten Netron-Endpunkt. Ein einfaches Sibling-Lookup fällt niemals auf eine andere Anwendung oder auf den Management-Socket zurück. Unix-Verzeichnisse verwenden `0700` und Sockets `0600`; dies trennt Routing-Namespaces, während Betriebssystem-Accounts und Container die Isolation zwischen gegenseitig nicht vertrauenswürdigen Workloads sicherstellen.

## Deklarationsabdeckung {#declaration-coverage}

Öffnen Sie **Declarations** für das ausgewählte Projekt, um die von der Karte verwendeten Bootstrap-Metadaten zu aktualisieren. Diese administrative Aktion liest jeden eindeutigen Bootstrap in einem separaten Prozess und schreibt seine `requires`- und `omnitronConfig`-Deklarationen in den SQLite-Speicher des Daemons. Sie ruft keine Anwendungs-Lifecycle-Hooks auf und startet keinen Stack. Importe können vertrauenswürdigen Projektcode ausführen: Das Aktualisieren ist eine explizite Admin-Operation, während normale Viewer-Lesezugriffe niemals Bootstrap-Code importieren.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

Das Lesefenster ist auf 30 Sekunden pro Bootstrap und 90 Sekunden projektweit begrenzt. Eine fehlgeschlagene oder ungelesene Deklaration behält ihren vorherigen Snapshot sowie eine sichtbare Abdeckungswarnung; die CLI beendet sich bei Teilergebnissen mit einem Exit-Code ungleich null. Aktualisieren Sie nach dem Neu-Erstellen von Anwendungen oder dem Ändern ihrer Abhängigkeiten. Ein HTTP-Timeout ist kein Abbruch: Laden Sie die Karte neu, um die festgeschriebene Abdeckung vor einem erneuten Versuch zu prüfen.

Klappen Sie **declarations available** unterhalb der Symbolleiste auf, um Quelle und Erfassungszeitpunkt jeder Anwendung zu prüfen. Der JSON-Graph und `topology show` liefern dieselbe Abdeckung:

| Quelle | Bedeutung |
| --- | --- |
| `entry` | Kein Bootstrap; Abhängigkeiten stammen aus dem konfigurierten Anwendungseintrag |
| `launch` | Deklaration, die vom Execution-Owner beim Laden dieser Anwendung erfasst wurde |
| `snapshot` | Persistierte Deklaration aus einer expliziten Aktualisierung oder Stack-Vorbereitung |
| `memory` | Kompatibilitäts-Metadaten, die nur in einem früheren Prozess-Cache/Checkpoint verfügbar sind |
| `missing` | Bootstrap-Deklarationen nicht verfügbar; explizite Konfiguration allein reicht für eine vollständige Abdeckung nicht aus |

Ein neuer Owner übernimmt Launch-Deklarationen über Backend-Handoffs hinweg. Persistierte Snapshots überleben auch einen kalten Backend-Neustart. Der Graph meldet eine geänderte oder fehlende erfasste Bootstrap-Datei, ohne sie auszuführen. Sein Hash deckt die ausgewählte Quell-/kompilierte Bootstrap-Datei ab, **nicht den gesamten importierten Abhängigkeitsbaum**. Ein Snapshot ist weder ein kontinuierlicher Code-Watcher noch ein Beweis für Live-Verbindungen. Fehler, Quelle und Erfassungszeitpunkt bleiben sichtbar, anstatt eine unbekannte Abhängigkeit in eine abwesende umzuwandeln. Private Deklarationsdatensätze verbleiben im Daemon-Speicher; Viewer-Antworten enthalten bereinigte Endpunkt-Identitäten, Abhängigkeitsnachweise und Abdeckung, niemals Umgebungswerte oder Zugangsdaten.

## Ein Ziel entwerfen {#design-a-target}

1. Wählen Sie ein Projekt und einen Stack aus und öffnen Sie dann **Workspace**.
2. Wählen Sie unter **Placement** die aktivierten Projektanwendungen aus und weisen Sie sie registrierten Fleet-Nodes zu. Ein lokales Ziel hat keine Remote-Nodes; ein Remote-Ziel hat einen; ein Cluster-Ziel hat einen oder mehrere.
3. Prüfen Sie **Connections**. Service-Runtimes stammen aus denselben Regeln zur Infrastrukturnormalisierung und -bindung wie das Provisioning. Unbekannte Zustandsbehaftung (Statefulness) bleibt unverifiziert; das Diagramm erteilt keine Berechtigung zum Verschieben einer Datenbank.
4. Klicken Sie auf **Save draft** oder drücken Sie Strg/Cmd+S. Das Speichern ist gegen gleichzeitige Bearbeitungen aus einer anderen Console- oder CLI-Sitzung geschützt.
5. Klicken Sie auf **Review plan**, um Ergänzungen, Entfernungen, Vorher-/Nachher-Node-Metadaten und blockierende Probleme zu prüfen. Ein Plan ist an die aktuelle Konfiguration und Entwurfsrevision gebunden und läuft nach zehn Minuten ab.
6. **Accept target** speichert genau diese Plan-ID. Deployment- und Neustart-Konfiguration bleiben unverändert. Exportieren Sie das portable Ziel über **Export JSON**.

Viewer und Operatoren können den Workspace einsehen. Änderungen daran erfordern derzeit die Administratorrolle. Der Server erzwingt dieselbe Prüfung für Console und CLI. Anwendungsdefinitionen, Umgebungswerte und SSH-Zugangsdaten werden weder im portablen Dokument noch in der Viewer-Stack-Konfiguration übertragen.

Bei einer gleichzeitigen Bearbeitung oder geänderten Projektkonfiguration laden Sie das gespeicherte Ziel neu oder wählen Sie **Rebase edits**. Rebase lädt die neueste Basis und behält Ihre Änderungen lokal bei; speichern und prüfen Sie anschließend erneut. Ein widersprüchlicher Plan wird dabei nicht stillschweigend zusammengeführt oder angewendet. Das Schließen eines ungespeicherten Editors fragt vor dem Verwerfen lokaler Änderungen nach. Schmale Fenster verwenden einen Dialog in voller Höhe, dessen Inhalt im Scrollbereich enthalten ist.

## CLI-Parität {#cli-parity}

| Befehl | Ergebnis |
| --- | --- |
| `omnitron topology refresh` | Explizite Admin-Deklarationserfassung ohne Workload-Neustart (übergeben Sie `--release <id>` mit einem exakten Stack, um ein vorbereitetes lokales Release zu inspizieren) |
| `omnitron topology show` | Konfiguriertes Ziel, akzeptiertes Ziel und Beobachtungslücken |
| `omnitron topology export` | Portables JSON-Dokument |
| `omnitron topology draft` | Revisionsgeschütztes Speichern eines Entwurfs |
| `omnitron topology plan` | Validierung und ablaufender Prüfplan |
| `omnitron topology apply` | Akzeptieren einer expliziten Ziel-Plan-ID; keine Runtime-Ausführung |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

Ein normales `topology export` schreibt direkt ein portables Dokument. Mit `--json` enthält der Standard-CLI-Envelope dieses Dokument in `data`; extrahieren Sie es vor dem Import.

Der JSON-Workspace enthält `configured`, `desired`, `draft`, `plans`, `observed`, Service-/Abhängigkeitsnachweise sowie Auswahlmöglichkeiten für registrierte Nodes. `configured` ist die aktuelle ausführbare Projektkonfiguration. `desired` ist das akzeptierte Ziel bzw. die konfigurierte Platzierung, wenn noch kein Ziel akzeptiert wurde. Nutzen Sie diese Unterscheidung in der Automatisierung.

Das portable v1-Dokument ist bewusst schlank gehalten:

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

Namen müssen aktivierte Anwendungen identifizieren. Unbekannte Felder, im Dokument eingebettete Zugangsdaten, doppelte Nodes/Apps, nicht zugewiesene Anwendungen und ungültige Abhängigkeiten werden abgelehnt. Ein Start-`dependsOn` bleibt lokal: Es kann nicht allein dadurch zu einer hostübergreifenden Readiness werden, dass sein Ziel an anderer Stelle platziert wird. Der Node-`port` ist der Daemon-RPC-Port, nicht ein Datenbank-, Redis- oder Gateway-Port.

## Dauerhaftigkeit und Grenzen {#durability-and-limits}

Entwürfe, akzeptierte Ziele und der zugehörige Akzeptanzdatensatz nutzen den lokalen SQLite-Speicher des Daemons. Revisionsvergleich und Akzeptanz teilen sich eine Immediate-Transaktion mit FULL-WAL-Dauerhaftigkeit. Dies ist lokale Dauerhaftigkeit, kein Multi-Controller-Konsens und keine Garantie gegen den Verlust der Maschine und ihres Datenträgers. Sichern Sie den Daemon-Zustand als Teil der Control-Plane-Wiederherstellung.

Das Fenster der letzten Pläne umfasst zwanzig Pläne. Das Wiederholen eines aufbewahrten akzeptierten Plans gibt dessen vorheriges Ergebnis zurück; eine verdrängte Plan-ID wird abgelehnt und niemals erneut ausgeführt. Ein veralteter, abgelaufener oder ungültiger nicht akzeptierter Plan kann das Ziel nicht ändern. Das PostgreSQL-Audit ist eine zusätzliche durchsuchbare Aufzeichnung; es ist nicht die maßgebliche Quelle dafür, ob die lokale Akzeptanz festgeschrieben wurde.

Der aktuelle Executor unterstützt Anwendungs-Subsets pro Node über die bestehende Stack-Konfiguration. Eine explizite `nodes[].apps`-Liste hat Vorrang vor Rollenlabels; eine leere Liste weist keine Anwendungsprozesse zu. Wenn sie weggelassen wird, behalten Cluster-Nodes mit der Rolle `database` oder `cache` ihren Infrastruktur-only-Standardwert bei; andere Platzierungen behalten den Standardwert für alle Anwendungen bei. Planner, Observer und Executor teilen sich diese Regeln. Infrastrukturdeklarationen werden weiterhin pro deklariertem Node bereitgestellt. Dies ist **keine** selektive Service-Platzierung, Replikation bestehender Datenbanken oder automatische Verschiebung ihrer Volumes.

Das Ändern des Rollenlabels eines Nodes erstellt keinen Datenbank-Cluster. Das Ersetzen eines Hosts in einem Ziel berechtigt nicht zur Übernahme einer Writer-Identität. Diese Operationen erfordern die Ressourcen-, Ausführungs-, Fencing- und Datenwiederherstellungsverträge aus dem Control-Plane-Design.
