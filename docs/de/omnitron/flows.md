---
id: "de/omnitron/flows"
slug: "/de/docs/omnitron/flows"
title: "Event-Flows"
description: "Überwachen Sie einen Host, modellieren Sie Entscheidungen und lösen Sie eine Benachrichtigung, eine geprüfte Wartungsaufgabe oder Arbeit für ein Studio-Mitglied aus."
locale: "de"
canonicalId: "omnitron/flows"
canonicalSha256: "92261f111f655c4a"
---

# Event-Flows {#event-flows}

Ein Flow wandelt eine Beobachtung auf dem Controller, dem der Workspace gehört, in eine Entscheidung um. Ein Administrator kann ihn in **Flows** entwerfen. Ein Studio-Lead kann denselben Graphen in einem Team-Raum vorschlagen. Beide öffnen ihn im selben Editor, mit demselben Komponentenkatalog, Validator und derselben Vorschau für Beispiel-Events.

:::info{title="Verfügbarkeit"}
Omnitron 0.4.15 enthält den Editor und die Controller-Runtime. Testen Sie den Datenträger-Monitor unten mit einem Beispiel-Event, bevor Sie ihn auf einem Host aktivieren.
:::

Der öffentliche Einstiegspunkt `@omnitron-dev/omnitron/flows` stellt die vom Editor verwendeten Graphtypen, die Validierung, die Registry und den Vorschau-Evaluator bereit. Eine Vorschau berechnet die durchlaufenen Knoten und die vorgeschlagenen Auswirkungen. Die Aktivierung autorisiert den Controller, diese auszuliefern. [API-Index](../reference/api-index.mdx)

## Speicherplatz-Monitor erstellen {#disk-space}

Beginnen Sie mit der Speicherplatz-Vorlage. Wählen Sie ein Volume auf dem Controller aus, legen Sie das Intervall fest und geben Sie einen unteren Schwellenwert sowie einen höheren Wiederherstellungsschwellenwert ein. Die Standardausgaben erfassen eine lokale Benachrichtigung, wenn der Speicherplatz knapp wird, und eine weitere bei der Erholung.

Das aufgezeichnete Beispiel unten wechselt unter 10 GiB in den Niedrig-Zustand und erholt sich bei 12 GiB. Navigieren Sie durch die Beobachtungen, um zu sehen, wann eine Aktion fällig wird. Die Stichproben wurden von der Flow-Engine von Omnitron ausgewertet.

<DiskFlowTrace hydrate="visible" locale="de" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Wählen Sie die Quelle, geben Sie ein Beispiel-Event ein und prüfen Sie die hervorgehobenen Verbindungen. Die Vorschau listet die Daten und Auswirkungen auf, die jedes Ziel erreichen würden. Speichern Sie den Entwurf, prüfen Sie den Ziel-Workspace und aktivieren Sie dessen geprüfte Revision. Der Controller protokolliert nachfolgende Beobachtungen und Zustellungen in seinem lokalen Verlauf. Ein Projekt-Operator kann einen Team-Vorschlag in der Vorschau prüfen und über **Submit for administrator review** dessen Definition mit den Administratoren dieses Controllers teilen. Das Projekt und der Stack bestimmen, wo der Entwurf erscheint und welche Aktionen er ansteuern darf. Der Operator erhält einen Beleg für diese Revision. Der private Raum, die Provider-Konversationen und die Connectoren verbleiben beim Team. Ein Administrator öffnet den eingereichten Entwurf im Ziel-Workspace und prüft ihn vor der Aktivierung.

## Aktion auswählen {#actions}

| Komponente | Ergebnis |
| --- | --- |
| Lokale Benachrichtigung | Zeichnet eine für Operatoren sichtbare Benachrichtigung im Flow-Workspace auf. |
| Studio-Aufgabe zuweisen | Sendet die konfigurierte Zuweisung an das jeweilige Team und Mitglied. Die Zustellung identifiziert den daraus entstehenden Turn. |
| Pipeline-Prüfung anfordern | Bereitet die ausgewählte Pipeline-Revision zur Inspektion durch einen Administrator vor. |
| Genehmigte Release-Pipeline ausführen | Startet die fixierte Projekt-Wartungspipeline mit begrenzten lokalen Release-Schritten. Datenträger-Messwerte und eingehende Nachrichten werden niemals zu Befehlsparametern. |

Um die Bereinigung zu automatisieren, veröffentlichen und qualifizieren Sie zunächst eine Projekt-Wartungsaufgabe, die weiß, welche Daten ihr gehören. Binden Sie deren lokale Release-Pipeline und Revision an den Niedrig-Zweig. Ein zweites Signal während desselben Zeitraums mit knappem Speicherplatz hält den Vorfall offen. Die nächste Bereinigung wird erst nach einer Erholung und einem erneuten Unterschreiten zulässig. Ein Administrator kann den Flow pausieren und einzelne Zustellungen einsehen. [Pipeline-Ausführung und Wiederherstellung](./automation.md)

## Event-Quelle verbinden {#sources}

Eine manuelle Quelle nimmt eine Testeingabe entgegen. Eine Quelle für eingehende Events wählt einen Event-Typ aus. Authentifizierte Netron-Clients übermitteln ein Event an eine bestimmte Aktivierung, und der Controller kann Live-Lebenszyklus-Events von Stacks in seinem Workspace beobachten. Ein Offline-Controller verpasst lokale Broadcasts. Gegendruck (Backpressure) vor der Annahme wird vom Controller gemeldet. Die Datenträgerquelle liest die verfügbaren Dateisystem-Bytes unter dem Betriebssystemkonto des Controllers aus.

Ein Event identifiziert seinen Quellknoten, seinen Typ und benannte Werte. Verwenden Sie **Select fields**, um die Daten zu begrenzen, die eine Ausgabe erreichen. Zweige können unabhängig voneinander agieren. Der Controller schreibt das verarbeitete Event, die Bedingung und die Zustellungs-IDs gemeinsam fest. Das Wiederholen desselben übermittelten Events gibt den ursprünglichen Beleg zurück. Eine Änderung des Inhalts unter derselben Identität löst einen Konflikt aus.

## Ein Mesh von einem Controller aus überwachen {#mesh}

Wählen Sie **Enrolled node** als Datenträgerquelle. Wählen Sie den Node aus der Fleet-Registry sowie den exakten Mount-Punkt aus, der von seinem Daemon gemeldet wird. Die Revision bindet die Node-Kennung, den Management-Endpunkt und den genehmigten SSH-Host-Schlüssel. Ein aktueller, authentifizierter Messwert übergibt die Node-ID, den Mount-Punkt und die verfügbaren Bytes an den Graphen. Der Controller, der den Flow aktiviert hat, besitzt dessen Schwellenwerte, Benachrichtigungen und Zustellungsbelege.

Ein getrennter Peer, ein fehlender Mount-Punkt oder ein geänderter Host-Schlüssel erscheint als Quellenfehler. Der vorherige Schwellenwertzustand bleibt bestehen, bis ein gültiger Messwert eintrifft. Das Ersetzen der Registrierung oder das Ändern ihrer vertrauenswürdigen Identität erfordert eine erneute Prüfung. Mehrere Flows auf demselben Controller teilen sich während eines Abtastdurchlaufs einen Peer-Snapshot.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Öffnen Sie **Recent events** in einem gespeicherten Flow, um **Sampling interrupted** und **Sampling resumed** anzuzeigen. Die erste fehlgeschlagene Beobachtung öffnet eine Lücke. Wiederholte Fehlschläge halten diese Lücke offen. Wenn ein Controller nach dem Überspringen eines Intervalls neu startet, weist der Verlauf ebenfalls die verpasste Frist aus. Der nächste gültige Messwert steuert die Entscheidung. Historische Werte innerhalb einer Lücke sind unbekannt.

Platzieren Sie einen Datenträger-Monitor und seine qualifizierte Bereinigungspipeline auf dem eigenen Controller des Volumes, wenn die Bereinigung auch während einer Netzwerkpartition weiterlaufen muss. Für eine zentrale Übersicht wählen Sie den registrierten Peer als Quelle und belassen die Benachrichtigungen auf dem Controller des Operators. Fleet-Deployment und Wiederherstellung verfügen über eigene zielspezifische Belege. Jeder Studio-Raum und jedes Flow-Journal hat genau einen besitzenden Controller. [Node- und Fleet-Architektur](./architecture.md)

Um einen zweiten Controller zum Eigentümer eines manuellen Benachrichtigungs-Flows zu machen, senden Sie ihm einen inaktiven Entwurf zur lokalen Prüfung. Der Zieladministrator entscheidet, ob er ihn aktiviert. [Einen Flow an einen anderen Controller senden](./studio.md#peer-flow-review)

## Einen Controller erweitern {#components}

Jede Komponente deklariert ihre Version, Felder und Ausgabe-Ports. Entwickler können ein begrenztes JSON-Komponentenpaket unter `$OMNITRON_HOME/flow-components.json` installieren und beim Start des Controllers laden. Kombinieren Sie die integrierten Feldtransformationen und eine optionale abschließende Entscheidung. Die resultierende Komponente erscheint im Editor für Benutzer sowie im MCP-Katalog des Leads. Ihr Fingerprint fließt in die geprüfte Flow-Revision ein.

Beispielsweise kann eine **Disk reserve**-Komponente `freeBytes` auswählen und einen Schwellenwert mit vom Operator definierten Untergrenz- und Wiederherstellungswerten anwenden. Sie stellt in jedem Projekt dieselben **low**- und **recovered**-Ports bereit. Ein fehlerhaft formatiertes Paket erzeugt eine Diagnosemeldung, während die integrierten Komponenten weiterhin verfügbar bleiben. Die versionierte Registry steht über `@omnitron-dev/omnitron/flows` auch benutzerdefinierten Hosts zur Verfügung. [Mit einem Studio-Team arbeiten](./studio.md#team-room)
