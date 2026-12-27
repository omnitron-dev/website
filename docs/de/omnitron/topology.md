---
id: "de/omnitron/topology"
slug: "/de/docs/omnitron/topology"
title: "Topology-Arbeitsbereich"
description: "Physische Platzierungen und konfigurierte Verbindungen untersuchen, Zieländerungen prüfen und die Zielvorgabe getrennt von der Runtime-Ausführung halten."
locale: "de"
canonicalId: "omnitron/topology"
canonicalSha256: "fcadca3a64a353dd"
---

# Topology-Arbeitsbereich {#topology-workspace}

Verwenden Sie **Topology**, um drei Fragen zu beantworten: was deklariert ist, wo es ausgeführt wird und welche Nachweise jede Verbindung stützen. Verwenden Sie **Arbeitsbereich**, um eine Zielplatzierung für ein Projekt und einen Stack zu entwerfen und zu prüfen.

:::note{title="Ausführungsgrenze"}
Der Arbeitsbereich speichert lediglich die Zielvorgabe. **Ziel akzeptieren** und `omnitron topology apply` ändern keine ausführbare Projektkonfiguration, starten oder stoppen keine Anwendungen, migrieren keine Daten und beeinflussen auch nicht das automatische Fortsetzen (Auto-Resume). Das reguläre Stack-Deployment verwendet weiterhin die konfigurierten Stacks des Projekts. Ein Ziel ist keine freigegebene Runtime-Migration.

Der automatische Austausch von Knoten, ressourcenbewusstes Fleet-Scheduling und Datenbank-Failover sind im [Design der resilienten Control-Plane](./resilient-control-plane.md) spezifiziert. Sie werden durch das Speichern eines Ziels nicht aktiviert.
:::

## Infrastrukturkarte lesen {#read-the-infrastructure-map}

Die globale Karte kombiniert das tatsächliche Prozess- und Container-Inventar dieses Daemons mit Remote-Stack-Beobachtungen über alle registrierten Projekte hinweg. Eine Projekt- oder Stack-Auswahl grenzt diese Ansicht ein. Replikat-Karten besitzen eine physische Knotenidentität: Zwei Knoten, auf denen dieselbe Anwendung ausgeführt wird, bleiben getrennte Platzierungen.

| Nachweis | Bedeutung |
| --- | --- |
| Prozessbeobachtung | Der besitzende Daemon hat mit diesem Prozess und seinem Zustand geantwortet |
| Containerbeobachtung | Die besitzende Runtime hat den Zustand und Gesundheitsstatus dieses Containers zurückgegeben |
| Konfigurierter Endpunkt | Die Startkonfiguration der Anwendung benennt dieses Ziel |
| Deklarierte Abhängigkeit | Die Anwendung deklariert eine Startabhängigkeit |
| Unbekannte Beobachtung | Diese Quelle konnte nicht gelesen werden; ein Fehlen oder Ausfall ist nicht nachgewiesen |

Aus der Konfiguration abgeleitete Verbindungen behaupten keinen Live-Datenverkehr. Ein Loopback-Endpunkt verbindet sich nur mit einem Dienst auf demselben physischen Knoten. Ein mehrdeutiger Endpunkt wird nicht willkürlich der ersten passenden Datenbank zugeordnet. Ein gestoppter Container ist nicht allein deshalb gesund, weil seine letzte Gesundheitsprüfung erfolgreich war.

Remote-Beobachtungen behalten Fehler und Beobachtungszeitpunkte pro Knoten bei. Ein nicht erreichbares Replikat löscht kein gesundes Replikat, wird nicht zu einem leeren Inventar und zählt nicht als nachweislich gestoppte Anwendung. Logische Anwendungszusammenfassungen können herabgestuft (degraded) sein, während der Knoten-Inspektor erklärt, welche Platzierung nicht gelesen werden konnte.

Das Ziehen im Graphen ändert nur das Layout der Ansicht. Suche, Graph-/Listenansicht, der Verbindungs-Inspektor und die [Tastaturnavigation](./console.md#topology) bleiben verfügbar, ohne dass Deployment-Vorgaben bearbeitet werden.

## Isolation von Anwendungsdiensten {#application-service-isolation}

Die Prozesstopologie ist der lokale RPC-Graph innerhalb eines Anwendungsstarts. Jede Anwendung, die `topology.expose` oder `topology.access` deklariert, erhält ihren eigenen nativen Netron-Kontext und einen privaten Unix-Listener, der dem residenten Prozess-Owner gehört. Der Management-Namespace des Backends ist davon getrennt.

Zwei Projekte, Stacks oder Instanzen können denselben Dienstnamen und dieselbe Version bereitstellen, ohne sich einen Provider zu teilen. Beispielsweise können sowohl `sample/dev/quotes` als auch `sample/test/quotes` `CollectorWorker` bereitstellen; jeder Consumer löst den Worker seiner eigenen Anwendung über `createToken('topology:CollectorWorker')` auf. Eine Umbenennung von Diensten oder eine zusätzliche Namespace-Konfiguration ist nicht erforderlich.

Innerhalb einer Anwendung hat jede Kombination aus Dienstname und Version genau einen deklarierten Provider. Ein zweiter Provider führt zu einem Startfehler; Omnitron ersetzt niemals stillschweigend einen anderen Provider. Pool-Proxys behalten das PM-Load-Balancing bei, und Singleton-Proxys lösen nach einem Neustart den aktuellen Kindprozess auf, ohne die Dienstdefinitionen der Consumer zu ersetzen.

Für Pools und Einzelprozesse gelten dieselben begrenzten Discovery-Prüfungen. Eine Anwendung bleibt im Zustand `starting`, bis ihre deklarierten Kindprozesse gestartet sind und die Provider-Veröffentlichung abgeschlossen ist; ein einzelner bereiter Kindprozess allein kann eine unvollständige Anwendung nicht als online melden. Fehlende aufrufbare Dienste, ungültige Metadaten und RPC-Fehler behalten den Anwendungs- und Providernamen im Startfehler bei. Die CLI-Inspektion und die Anwendungsdetails in der Console lesen denselben protokollierten Fehler. Ein fehlgeschlagener Start gibt die Ressourcen dieses Starts frei; eine unvollständige Bereinigung bleibt im Besitz des Owners und wiederholbar, anstatt als erfolgreicher Stopp gemeldet zu werden.

Das Stoppen oder Neuerstellen einer Anwendung schließt nur deren Listener und Provider. Ein Backend-Handoff bewahrt diese vom Owner gehaltenen Kontexte. Bestehende versiegelte Anwendungs-SDKs verwenden weiterhin ihren Bootstrap-Vertrag und die `topology.access`-API. Ein älterer Owner muss aktualisiert werden, um diese Isolation zu erhalten; die Fähigkeit wird als `applicationTopology@1` gemeldet, und ein Owner-Upgrade erfordert einen geplanten Anwendungsneustart.

Absichtliche Verbindungen zu den öffentlichen Diensten einer anderen Anwendung nutzen einen expliziten Netron-Endpunkt. Ein bloßes Sibling-Lookup fällt niemals auf eine andere Anwendung oder auf den Management-Socket zurück. Unix-Verzeichnisse verwenden `0700` und Sockets `0600`; dies trennt Routing-Namespaces, während Betriebssystemkonten und Container für die Isolation zwischen einander nicht vertrauenden Workloads sorgen.

## Deklarationsabdeckung {#declaration-coverage}

Öffnen Sie **Deklarationen** für das ausgewählte Projekt, um die von der Karte verwendeten Bootstrap-Metadaten zu aktualisieren. Diese administrative Aktion liest jedes eindeutige Bootstrap in einem separaten Prozess und übernimmt dessen `requires`- und `omnitronConfig`-Deklarationen in den SQLite-Speicher des Daemons. Dabei werden keine Anwendungs-Lifecycle-Hooks aufgerufen und kein Stack gestartet. Da Importe vertrauenswürdigen Projektcode ausführen können, ist das Aktualisieren eine explizite Admin-Operation, während normale Lesezugriffe (Viewer) niemals Bootstrap-Code importieren.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
omnitron --json project topology sample --stack prod
```

Das Lesefenster ist auf 30 Sekunden pro Bootstrap und 90 Sekunden für das gesamte Projekt begrenzt. Eine fehlgeschlagene oder nicht gelesene Deklaration behält ihren vorherigen Snapshot und eine sichtbare Abdeckungswarnung bei; die CLI beendet sich bei Teilergebnissen mit einem Exit-Code ungleich null. Aktualisieren Sie die Deklarationen nach dem Neuerstellen von Anwendungen oder nach Änderungen an ihren Abhängigkeiten. Ein HTTP-Timeout ist kein Abbruch: Laden Sie die Karte neu, um die übernommene Abdeckung zu prüfen, bevor Sie es erneut versuchen.

Klappen Sie **Deklarationen verfügbar** unterhalb der Symbolleiste auf, um Quelle und Erfassungszeitpunkt jeder Anwendung zu prüfen. Der JSON-Graph und `topology show` stellen dieselbe Abdeckung bereit:

| Quelle | Bedeutung |
| --- | --- |
| `entry` | Kein Bootstrap; Abhängigkeiten stammen aus dem konfigurierten Anwendungseinstieg |
| `launch` | Deklaration, die beim Laden dieser Anwendung vom Execution-Owner erfasst wurde |
| `snapshot` | Persistierte Deklaration aus einer expliziten Aktualisierung oder Stack-Vorbereitung |
| `memory` | Kompatibilitäts-Metadaten, die nur in einem früheren Prozess-Cache/Checkpoint verfügbar sind |
| `missing` | Bootstrap-Deklarationen nicht verfügbar; explizite Konfiguration allein reicht für eine vollständige Abdeckung nicht aus |

Ein neuer Owner übernimmt Launch-Deklarationen über Backend-Handoffs hinweg. Persistierte Snapshots überstehen auch einen Kaltstart des Backends. Der Graph meldet eine geänderte oder fehlende erfasste Bootstrap-Datei, ohne sie auszuführen. Ihr Hash deckt die ausgewählte Quell- bzw. kompilierte Bootstrap-Datei ab, **nicht den gesamten importierten Abhängigkeitsbaum**. Ein Snapshot ist weder ein kontinuierlicher Code-Watcher noch ein Beweis für aktive Verbindungen. Fehler, Quelle und Erfassungszeitpunkt bleiben sichtbar, anstatt aus einer unbekannten Abhängigkeit eine nicht vorhandene zu machen. Private Deklarationsdatensätze verbleiben im Daemon-Speicher; Viewer-Antworten enthalten bereinigte Endpunktidentitäten, Abhängigkeitsnachweise und Abdeckungsdaten, niemals Umgebungswerte oder Zugangsdaten.

## Ziel entwerfen {#design-a-target}

1. Wählen Sie ein Projekt und einen Stack aus und öffnen Sie dann **Arbeitsbereich**.
2. Wählen Sie unter **Platzierung** die aktivierten Projektanwendungen aus und weisen Sie sie den registrierten Fleet-Knoten zu. Ein lokales Ziel hat keine Remote-Knoten, ein Remote-Ziel hat genau einen und ein Cluster-Ziel hat einen oder mehrere.
3. Prüfen Sie **Verbindungen**. Dienst-Runtimes stammen aus denselben Regeln für Infrastrukturnormalisierung und -bindung wie beim Provisioning. Unbekannte Zustandsbehaftung (Statefulness) bleibt unverifiziert; das Diagramm erteilt keine Berechtigung zum Verschieben einer Datenbank.
4. Klicken Sie auf **Entwurf speichern** oder drücken Sie Strg/Command+S. Das Speichern ist gegen gleichzeitige Bearbeitungen aus einer anderen Console- oder CLI-Sitzung geschützt.
5. Wählen Sie **Plan prüfen**, um Hinzufügungen, Entfernungen, Vorher-/Nachher-Knotenmetadaten und blockierende Probleme zu überprüfen. Ein Plan ist an die aktuelle Konfiguration sowie die Entwurfsrevision gebunden und läuft nach zehn Minuten ab.
6. **Ziel akzeptieren** speichert genau diese Plan-ID. Die Deployment- und Neustartkonfiguration bleibt dabei unverändert. Exportieren Sie das portable Ziel über **JSON exportieren**.

Viewer und Operatoren können den Arbeitsbereich einsehen. Änderungen erfordern derzeit die Administratorrolle. Der Server setzt dieselbe Berechtigungsprüfung für Console und CLI durch. Anwendungsdefinitionen, Umgebungswerte und SSH-Zugangsdaten werden weder im portablen Dokument noch in der Stack-Konfiguration für Viewer übertragen.

Bei einer gleichzeitigen Bearbeitung oder einer geänderten Projektkonfiguration laden Sie das gespeicherte Ziel neu oder wählen Sie **Änderungen rebasen**. Beim Rebase wird die neueste Basis geladen, während Ihre Änderungen lokal erhalten bleiben; speichern und prüfen Sie anschließend erneut. Ein widersprüchlicher Plan wird nicht stillschweigend zusammengeführt oder angewendet. Beim Schließen eines ungespeicherten Editors wird vor dem Verwerfen lokaler Änderungen nachgefragt. Schmale Fenster verwenden einen Dialog in voller Höhe, dessen Inhalt innerhalb seines Scrollbereichs bleibt.

## CLI-Parität {#cli-parity}

| Befehl | Ergebnis |
| --- | --- |
| `omnitron topology refresh` | Explizite Admin-Erfassung der Deklarationen ohne Workload-Neustart |
| `omnitron topology show` | Konfiguriertes Ziel, akzeptiertes Ziel und Beobachtungslücken |
| `omnitron topology export` | Portables JSON-Dokument |
| `omnitron topology draft` | Revisionsgeschütztes Speichern des Entwurfs |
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

Das reguläre `topology export` schreibt direkt ein portables Dokument. Mit `--json` enthält der Standard-CLI-Envelope dieses Dokument unter `data`; extrahieren Sie es vor dem Importieren.

Der JSON-Arbeitsbereich enthält `configured`, `desired`, `draft`, `plans`, `observed`, Dienst-/Abhängigkeitsnachweise sowie Auswahlmöglichkeiten registrierter Knoten. `configured` ist die aktuelle ausführbare Projektkonfiguration. `desired` ist das akzeptierte Ziel bzw. die konfigurierte Platzierung, wenn noch kein Ziel akzeptiert wurde. Nutzen Sie diese Unterscheidung in der Automatisierung.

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

Namen müssen aktivierte Anwendungen identifizieren. Unbekannte Felder, im Dokument eingebettete Zugangsdaten, doppelte Knoten/Apps, nicht zugewiesene Anwendungen und ungültige Abhängigkeiten werden abgelehnt. Ein Start-`dependsOn` bleibt lokal: Es wird nicht allein dadurch zu einer hostübergreifenden Bereitschaftsprüfung, dass sein Ziel an anderer Stelle platziert wird. Der `port` eines Knotens ist der Daemon-RPC-Port, kein Datenbank-, Redis- oder Gateway-Port.

## Dauerhaftigkeit und Grenzen {#durability-and-limits}

Entwürfe, akzeptierte Ziele und der zugehörige Akzeptierungsdatensatz verwenden den lokalen SQLite-Speicher des Daemons. Revisionsvergleich und Akzeptierung teilen sich eine Immediate-Transaktion mit FULL-WAL-Dauerhaftigkeit. Dies ist lokale Dauerhaftigkeit, kein Multi-Controller-Konsens und keine Garantie gegen den Ausfall der Maschine oder ihres Datenträgers. Sichern Sie den Daemon-Zustand als Teil der Control-Plane-Wiederherstellung.

Das Fenster der letzten Pläne umfasst zwanzig Pläne. Das Wiederholen eines noch vorgehaltenen akzeptierten Plans liefert sein vorheriges Ergebnis zurück; eine verdrängte Plan-ID wird abgelehnt und niemals erneut ausgeführt. Ein veralteter, abgelaufener oder ungültiger nicht akzeptierter Plan kann das Ziel nicht ändern. Das PostgreSQL-Audit ist ein zusätzlicher durchsuchbarer Datensatz; es ist nicht die maßgebliche Instanz dafür, ob eine lokale Akzeptierung festgeschrieben (committed) wurde.

Der aktuelle Executor unterstützt knotenspezifische Anwendungs-Teilmengen über die bestehende Stack-Konfiguration. Eine explizite `nodes[].apps`-Liste hat Vorrang vor Rollenlabels; eine leere Liste weist keine Anwendungsprozesse zu. Wird sie weggelassen, behalten Cluster-Knoten mit der Rolle `database` oder `cache` ihren Standardwert „nur Infrastruktur“ bei; andere Platzierungen behalten den Standardwert für alle Anwendungen bei. Planer, Observer und Executor teilen sich diese Regeln. Infrastrukturdeklarationen werden weiterhin pro deklariertem Knoten bereitgestellt. Dies ist **keine** selektive Dienstplatzierung, keine Replikation bestehender Datenbanken und keine automatische Verschiebung ihrer Volumes.

Das Ändern des Rollenlabels eines Knotens erstellt keinen Datenbank-Cluster. Das Ersetzen eines Hosts in einem Ziel autorisiert nicht zur Übernahme einer Writer-Identität. Solche Operationen erfordern die Ressourcen-, Ausführungs-, Fencing- und Datenwiederherstellungs-Verträge aus dem Control-Plane-Design.
