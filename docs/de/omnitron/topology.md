---
id: "de/omnitron/topology"
slug: "/de/docs/omnitron/topology"
title: "Topologie-Arbeitsbereich"
description: "Prüfen Sie physische Platzierungen und konfigurierte Verbindungen, begutachten Sie Zieländerungen und trennen Sie die Zielvorgabe strikt von der Runtime-Ausführung."
locale: "de"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# Topologie-Arbeitsbereich {#topology-workspace}

Verwenden Sie **Topologie**, um drei Fragen zu beantworten: Was ist deklariert, wo läuft es
und welche Nachweise stützen jede Verbindung. Verwenden Sie den **Arbeitsbereich**, um eine
Zielplatzierung für ein Projekt und einen Stack zu entwerfen und zu prüfen.

:::note{title="Ausführungsgrenze"}
Der Arbeitsbereich speichert lediglich die Zielvorgabe (Target Intent). **Ziel übernehmen** und `omnitron topology apply`
ändern weder die ausführbare Projektkonfiguration noch starten oder stoppen sie Anwendungen, migrieren
Daten oder beeinflussen das automatische Fortsetzen (Auto-Resume). Das reguläre Stack-Deployment verwendet weiterhin die
konfigurierten Stacks des Projekts. Ein Ziel ist keine zugelassene Runtime-Migration.

Der automatische Node-Austausch, das ressourcenbewusste Fleet-Scheduling sowie Datenbank-Failover
sind im [Entwurf der resilienten Control Plane](./resilient-control-plane.md) spezifiziert.
Sie werden durch das Speichern eines Ziels nicht aktiviert.
:::

## Infrastrukturkarte lesen {#read-the-infrastructure-map}

Die globale Karte kombiniert das tatsächliche Prozess- und Container-Inventar dieses Daemons mit
Remote-Stack-Beobachtungen über alle registrierten Projekte hinweg. Eine Projekt- oder Stack-Auswahl
grenzt diese Ansicht ein. Replikat-Karten besitzen eine physische Node-Identität: Zwei Nodes, auf denen
dieselbe Anwendung läuft, bleiben getrennte Platzierungen.

| Nachweis | Bedeutung |
| --- | --- |
| Prozessbeobachtung | Der zuständige Daemon hat mit diesem Prozess und seinem Status geantwortet |
| Containerbeobachtung | Die zuständige Runtime hat den Status und Gesundheitszustand dieses Containers zurückgegeben |
| Konfigurierter Endpunkt | Die Startkonfiguration der Anwendung benennt dieses Ziel |
| Deklarierte Abhängigkeit | Die Anwendung deklariert eine Startabhängigkeit |
| Unbekannte Beobachtung | Diese Quelle konnte nicht gelesen werden; weder Abwesenheit noch Fehler sind belegt |

Aus der Konfiguration abgeleitete Verbindungen behaupten keinen Live-Traffic. Ein Loopback-Endpunkt
verbindet sich ausschließlich mit einem Dienst auf demselben physischen Node. Ein mehrdeutiger Endpunkt
wird nicht willkürlich der erstbesten passenden Datenbank zugeordnet. Ein gestoppter Container
gilt nicht allein deshalb als gesund, weil sein letzter Health-Check erfolgreich war.

Remote-Beobachtungen behalten Fehler und Beobachtungszeitpunkte pro Node bei. Eine nicht erreichbare
Replik löscht keine gesunde Replik, wird nicht zu einem leeren Inventar und zählt nicht als
bestätigt gestoppte Anwendung. Logische Anwendungszusammenfassungen können als beeinträchtigt („degraded“) angezeigt werden, während
der Node-Inspektor erklärt, welche Platzierung nicht gelesen werden konnte.

Das Ziehen im Graphen ändert ausschließlich das Layout der Ansicht. Suche, Graph-/Listenansicht, der
Verbindungsinspektor und die [Tastaturnavigation](./console.md#topology) bleiben verfügbar, ohne
die Deployment-Vorgabe zu bearbeiten.

## Isolation von Anwendungsdiensten {#application-service-isolation}

Die Prozesstopologie ist der lokale RPC-Graph innerhalb eines einzelnen Anwendungsstarts. Jede
Anwendung, die `topology.expose` oder `topology.access` deklariert, erhält ihren eigenen
nativen Netron-Kontext und privaten Unix-Listener, der vom residenten Prozess-Owner
gehalten wird. Der Management-Namespace des Backends ist davon getrennt.

Zwei Projekte, Stacks oder Instanzen können denselben Dienstnamen und dieselbe Version exponieren,
ohne sich einen Provider zu teilen. Beispielsweise können `sample/dev/quotes` und
`sample/test/quotes` beide `CollectorWorker` exponieren; jeder Consumer löst den Worker
seiner eigenen Anwendung über `createToken('topology:CollectorWorker')` auf.
Es ist weder eine Umbenennung des Dienstes noch eine zusätzliche Namespace-Konfiguration erforderlich.

Innerhalb einer Anwendung hat jede Kombination aus Dienstname und Version genau einen deklarierten Provider.
Ein zweiter Provider führt zu einem Startfehler; Omnitron ersetzt niemals einen anderen Provider
stillschweigend. Pool-Proxys behalten das PM-Load-Balancing bei, und Singleton-Proxys lösen nach
einem Neustart den aktuellen Child-Prozess auf, ohne die Dienstdefinitionen der Consumer zu ersetzen.

Dieselben begrenzten Discovery-Prüfungen gelten für Pools und Einzelprozesse. Eine Anwendung
bleibt im Status `starting`, bis ihre deklarierten Child-Prozesse gestartet sind und die Veröffentlichung der Provider
abgeschlossen ist; ein einzelner bereiter Child-Prozess allein kann eine noch nicht fertige Anwendung nicht als online melden. Fehlende
aufrufbare Dienste, ungültige Metadaten und RPC-Fehler behalten den Anwendungs- und den
Provider-Namen im Startfehler bei. Die CLI-Inspektion und die Anwendungsdetails der Console
lesen denselben protokollierten Fehler aus. Ein fehlgeschlagener Start gibt die Ressourcen dieses Starts
wieder frei; eine unvollständige Bereinigung bleibt zugeordnet und wiederholbar, anstatt als
erfolgreicher Stopp gemeldet zu werden.

Das Stoppen oder Neu-Erstellen einer Anwendung schließt nur deren Listener und Provider.
Ein Backend-Handoff bewahrt diese vom Owner gehaltenen Kontexte. Bestehende versiegelte Anwendungs-SDKs
nutzen weiterhin ihren Bootstrap-Vertrag und die `topology.access`-API. Ein älterer Owner
muss aktualisiert werden, um diese Isolation zu erhalten; die Fähigkeit wird als
`applicationTopology@1` gemeldet, und ein Owner-Upgrade erfordert einen geplanten Anwendungsneustart.

Beabsichtigte Verbindungen zu öffentlichen Diensten einer anderen Anwendung verwenden einen expliziten
Netron-Endpunkt. Ein einfacher Sibling-Lookup fällt niemals auf eine andere Anwendung oder auf den
Management-Socket zurück. Unix-Verzeichnisse verwenden `0700` und Sockets `0600`;
dies trennt Routing-Namespaces, während Betriebssystem-Konten und Container die
Isolation zwischen einander nicht vertrauenden Workloads gewährleisten.

## Deklarationsabdeckung {#declaration-coverage}

Öffnen Sie **Deklarationen** für das ausgewählte Projekt, um die von der Karte verwendeten
Bootstrap-Metadaten zu aktualisieren. Diese administrative Aktion liest jeden eindeutigen Bootstrap in einem
separaten Prozess ein und schreibt dessen `requires`- und `omnitronConfig`-Deklarationen in den
SQLite-Speicher des Daemons. Dabei werden weder Lebenszyklus-Hooks der Anwendung aufgerufen noch ein
Stack gestartet. Importe können vertrauenswürdigen Projektcode ausführen: Die Aktualisierung ist eine explizite
Admin-Operation, während normale Lesezugriffe von Viewern niemals Bootstrap-Code importieren.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

Das Lesefenster ist auf 30 Sekunden pro Bootstrap und 90 Sekunden für das gesamte
Projekt begrenzt. Eine fehlgeschlagene oder nicht gelesene Deklaration behält ihren vorherigen Snapshot und zeigt eine sichtbare
Abdeckungswarnung an; die CLI beendet sich bei Teilergebnissen mit einem Exit-Code ungleich null. Aktualisieren Sie die Daten nach dem Neu-Erstellen von
Anwendungen oder nach Änderungen an deren Abhängigkeiten. Ein HTTP-Timeout ist kein Abbruch:
Laden Sie die Karte neu, um die bereits gespeicherte Abdeckung zu prüfen, bevor Sie es erneut versuchen.

Klappen Sie **Verfügbare Deklarationen** unterhalb der Symbolleiste auf, um die Quelle und den Erfassungszeitpunkt
jeder Anwendung zu prüfen. Der JSON-Graph und `topology show` geben dieselbe Abdeckung aus:

| Quelle | Bedeutung |
| --- | --- |
| `entry` | Kein Bootstrap; Abhängigkeiten stammen aus dem konfigurierten Anwendungseinstiegspunkt |
| `launch` | Deklaration, die beim Laden dieser Anwendung vom Execution-Owner erfasst wurde |
| `snapshot` | Persistierte Deklaration aus einer expliziten Aktualisierung oder Stack-Vorbereitung |
| `memory` | Kompatibilitätsmetadaten, die nur in einem früheren Prozess-Cache/Checkpoint verfügbar sind |
| `missing` | Bootstrap-Deklarationen nicht verfügbar; eine explizite Konfiguration allein reicht für eine vollständige Abdeckung nicht aus |

Ein neuer Owner überträgt Start-Deklarationen über Backend-Handoffs hinweg. Persistierte Snapshots
überdauern auch einen Kaltstart des Backends. Der Graph meldet eine geänderte oder fehlende erfasste
Bootstrap-Datei, ohne sie auszuführen. Ihr Hash deckt die ausgewählte Quell- bzw. kompilierte
Bootstrap-Datei ab, **nicht den gesamten importierten Abhängigkeitsbaum**. Ein Snapshot ist kein
kontinuierlicher Code-Watcher und kein Nachweis für Live-Verbindungen. Fehler, Quelle und Erfassungszeitpunkt
bleiben sichtbar, anstatt eine unbekannte Abhängigkeit als nicht vorhanden darzustellen.
Private Deklarationsdatensätze verbleiben im Daemon-Speicher; Viewer-Antworten enthalten
bereinigte Endpunkt-Identitäten, Abhängigkeitsnachweise und Abdeckungsdaten, niemals Umgebungswerte
oder Zugangsdaten.

## Ziel entwerfen {#design-a-target}

1. Wählen Sie ein Projekt und einen Stack aus und öffnen Sie anschließend den **Arbeitsbereich**.
2. Wählen Sie unter **Platzierung** die aktivierten Projektanwendungen aus und weisen Sie diese
   registrierten Fleet-Nodes zu (`availableNodes[].draining` kennzeichnet Nodes mit einem Fleet-Platzierungsstopp).
   Wenn der Stack `capacity` deklariert, vergleicht das Panel **Replikatkapazität**
   konfigurierte, bereite und geplante Replikate mit dem Traffic-Budget
   und bietet für geeignete Nodes die Option **Replikate zum Entwurf hinzufügen** an. Ein lokales Ziel hat keine
   Remote-Nodes; ein Remote-Ziel hat einen; ein Cluster-Ziel hat einen oder mehrere.
3. Prüfen Sie **Verbindungen**. Die Service-Runtimes stammen aus denselben Infrastruktur-Normalisierungs-
   und Bindungsregeln wie das Provisioning. Eine unbekannte Zustandsbehaftung (Statefulness) bleibt
   ungeprüft; das Diagramm erteilt keine Erlaubnis zur Verlagerung einer Datenbank.
4. Klicken Sie auf **Entwurf speichern** oder drücken Sie Strg/Befehlstaste+S. Das Speichern ist gegen gleichzeitige
   Bearbeitungen aus einer anderen Console- oder CLI-Sitzung geschützt.
5. Öffnen Sie **Plan prüfen**, um Hinzufügungen, Entfernungen, Vorher-/Nachher-Node-Metadaten sowie blockierende Probleme zu prüfen. Ein Plan ist
   an die aktuelle Konfiguration und Entwurfsrevision gebunden und läuft nach zehn Minuten ab.
6. **Ziel übernehmen** speichert genau diese Plan-ID. Dabei bleiben die Deployment- und Neustart-Konfiguration
   unverändert. Exportieren Sie das portierbare Ziel über **JSON exportieren**.

Viewer und Operatoren können den Arbeitsbereich einsehen. Änderungen daran erfordern derzeit
die Administratorrolle. Der Server setzt dieselbe Berechtigungsprüfung für Console und CLI durch.
Anwendungsdefinitionen, Umgebungswerte und SSH-Zugangsdaten werden nicht im
portierbaren Dokument oder in der Stack-Konfiguration für Viewer übertragen.

Bei einer gleichzeitigen Bearbeitung oder einer geänderten Projektkonfiguration laden Sie das gespeicherte Ziel neu oder
wählen Sie **Änderungen rebasen**. Ein Rebase lädt die neueste Basis und behält Ihre Bearbeitungen
lokal bei; speichern und prüfen Sie den Plan anschließend erneut. Es findet weder eine stillschweigende Zusammenführung noch die Anwendung eines widersprüchlichen Plans statt.
Beim Schließen eines Editors mit ungespeicherten Änderungen erfolgt eine Rückfrage, bevor lokale Bearbeitungen verworfen werden. Schmale Fenster verwenden einen
Dialog über die volle Höhe, dessen Inhalt innerhalb seines Scroll-Bereichs bleibt.

## CLI-Parität {#cli-parity}

| Befehl | Ergebnis |
| --- | --- |
| `omnitron topology refresh` | Explizite Admin-Deklarationserfassung ohne Neustart der Workloads (übergeben Sie `--release <id>` mit einem exakten Stack, um ein vorbereitetes lokales Release zu prüfen) |
| `omnitron topology capacity` | Vergleicht die deklarierte `capacity`-Richtlinie des Stacks mit konfigurierten/bereiten/geplanten Replikaten (übergeben Sie `--draft`, um geeignete Ergänzungen vorzumerken) |
| `omnitron topology show` | Konfiguriertes Ziel, übernommenes Ziel und Beobachtungslücken |
| `omnitron topology export` | Portierbares JSON-Dokument |
| `omnitron topology draft` | Revisionsgeschütztes Speichern eines Entwurfs |
| `omnitron topology plan` | Validierung und zeitlich begrenzter Prüfplan |
| `omnitron topology apply` | Übernahme einer expliziten Ziel-Plan-ID; keine Runtime-Ausführung |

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

Ein reguläres `topology export` schreibt direkt ein portierbares Dokument. Mit `--json` enthält der
Standard-CLI-Envelope dieses Dokument unter `data`; extrahieren Sie es vor dem Import.

Der JSON-Arbeitsbereich enthält `configured`, `desired`, `draft`, `plans`, `observed`,
optional `capacity` (`CapacityReport`), Dienst-/Abhängigkeitsnachweise sowie die verfügbaren registrierten Nodes
(`availableNodes[]`, einschließlich `draining`). `configured` ist die aktuelle
ausführbare Projektkonfiguration. `desired` ist das übernommene Ziel oder die konfigurierte
Platzierung, falls noch kein Ziel übernommen wurde. Nutzen Sie diese Unterscheidung in der Automatisierung.

Das portierbare v1-Dokument ist bewusst schlank gehalten:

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

Namen müssen aktivierte Anwendungen identifizieren. Unbekannte Felder, im Dokument eingebettete
Zugangsdaten, doppelte Nodes/Apps, nicht zugewiesene Anwendungen und ungültige Abhängigkeiten
werden abgelehnt. Ein `dependsOn` beim Start bleibt lokal: Es wird nicht allein dadurch zu einer Host-übergreifenden
Bereitschaftsprüfung, dass sein Ziel auf einem anderen Host platziert wird. Der `port` eines Nodes ist der Daemon-RPC-Port,
kein Datenbank-, Redis- oder Gateway-Port.

## Dauerhaftigkeit und Grenzen {#durability-and-limits}

Entwürfe, akzeptierte Ziele und der zugehörige Akzeptanzdatensatz verwenden den lokalen
SQLite-Store des Daemons. Revisionsvergleich und Akzeptanz teilen sich eine unmittelbare
Transaktion mit FULL-WAL-Dauerhaftigkeit. Dies ist lokale Dauerhaftigkeit, kein
Multi-Controller-Konsens und keine Garantie gegen den Verlust der Maschine und ihrer
Festplatte. Sichern Sie den Daemon-Status im Rahmen der Control-Plane-Wiederherstellung.

Das Fenster für aktuelle Pläne umfasst zwanzig Pläne. Die Wiederholung eines aufbewahrten
akzeptierten Plans liefert dessen vorheriges Ergebnis zurück; eine verdrängte Plan-ID wird
abgelehnt und niemals erneut ausgeführt. Ein veralteter, abgelaufener oder ungültiger
nicht akzeptierter Plan kann das Ziel nicht ändern. Das PostgreSQL-Audit ist ein
zusätzlicher durchsuchbarer Datensatz; es ist nicht die maßgebliche Instanz dafür, ob
die lokale Akzeptanz festgeschrieben wurde.

Der aktuelle Executor unterstützt Anwendungs-Teilmengen pro Knoten über die bestehende
Stack-Konfiguration. Eine explizite Liste `nodes[].apps` hat Vorrang vor Rollenbezeichnungen;
eine leere Liste weist keine Anwendungsprozesse zu. Wird sie weggelassen, behalten
Cluster-Knoten mit der Rolle `database` oder `cache` ihren reinen Infrastruktur-Standard
bei; andere Platzierungen behalten den Standard für alle Anwendungen bei. Planner, Observer
und Executor teilen sich diese Regeln. Infrastrukturdeklarationen werden weiterhin pro
deklariertem Knoten bereitgestellt. Dies ist **keine** selektive Dienstplatzierung,
Replikation bestehender Datenbanken oder automatische Verschiebung ihrer Volumes.

Das Ändern der Rollenbezeichnung eines Knotens erstellt keinen Datenbank-Cluster. Das
Ersetzen eines Hosts in einem Ziel berechtigt nicht zur Übernahme einer Writer-Identität.
Diese Vorgänge erfordern die Ressourcen-, Ausführungs-, Fencing- und
Datenwiederherstellungs-Verträge im Design der Control Plane.
