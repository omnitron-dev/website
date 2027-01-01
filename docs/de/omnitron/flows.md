---
id: "de/omnitron/flows"
slug: "/de/docs/omnitron/flows"
title: "Ereignis-Flows"
description: "Einen Host überwachen, Entscheidungen modellieren und eine Benachrichtigung, eine geprüfte Wartungsaufgabe oder Arbeit für ein Studio-Mitglied auslösen."
locale: "de"
canonicalId: "omnitron/flows"
canonicalSha256: "5eb0ca80671f4dff"
---

# Ereignis-Flows {#event-flows}

Ein Flow wandelt eine Beobachtung auf dem Controller, dem der Workspace gehört, in eine Entscheidung um. Ein Administrator kann ihn in **Flows** entwerfen. Ein Studio-Lead kann denselben Graphen in einem Team-Raum vorschlagen. Beide öffnen sich im selben Editor – mit demselben Komponentenkatalog, demselben Validator und derselben Vorschau für Beispielereignisse.

:::info{title="Interaktive Vorschau"}
Testen Sie den unten stehenden Datenträger-Monitor mit einem Beispielereignis, bevor Sie einen Flow auf einem Host aktivieren.
:::

Der öffentliche Einstiegspunkt `@omnitron-dev/omnitron/flows` stellt die vom Editor verwendeten Graphtypen, die Validierung, die Registry und den Vorschau-Evaluator bereit. Eine Vorschau berechnet die durchlaufenen Knoten und die vorgeschlagenen Effekte. Die Aktivierung autorisiert den Controller, diese auszuliefern. [API-Index](../reference/api-index.mdx)

## Einen Speicherplatz-Monitor erstellen {#disk-space}

Beginnen Sie mit der Speicherplatz-Vorlage. Wählen Sie ein Volume auf dem Controller, legen Sie das Intervall fest und geben Sie einen unteren Schwellenwert sowie einen höheren Schwellenwert für die Wiederherstellung ein. Die Standardausgaben protokollieren eine lokale Benachrichtigung bei knappem Speicherplatz und eine weitere bei der Wiederherstellung.

Das aufgezeichnete Beispiel unten wechselt unterhalb von 10 GiB in den Zustand für niedrigen Speicherplatz und erholt sich bei 12 GiB. Gehen Sie die Beobachtungen durch, um zu sehen, wann eine Aktion fällig wird. Die Messwerte wurden von der Flow-Engine von Omnitron ausgewertet.

<DiskFlowTrace hydrate="visible" locale="de" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Wählen Sie die Quelle, geben Sie ein Beispielereignis ein und prüfen Sie die hervorgehobenen Verbindungen. Die Vorschau listet die Daten und Effekte auf, die das jeweilige Ziel erreichen würden. Speichern Sie den Entwurf, überprüfen Sie den Ziel-Workspace und aktivieren Sie die geprüfte Revision. Der Controller zeichnet nachfolgende Beobachtungen und Auslieferungen in seinem lokalen Verlauf auf. Ein Projekt-Operator kann eine Vorschau eines Team-Vorschlags anzeigen und über **Zur Administrator-Prüfung einreichen** dessen Definition mit den Administratoren dieses Controllers teilen. Das Projekt und der Stack bestimmen, wo der Entwurf erscheint und auf welche Aktionen er abzielen darf. Der Operator erhält eine Quittung für diese Revision. Der private Raum, Provider-Konversationen und Connectoren verbleiben beim Team. Ein Administrator öffnet den eingereichten Entwurf im Ziel-Workspace und prüft ihn vor der Aktivierung.

## Eine Aktion auswählen {#actions}

| Komponente | Ergebnis |
| --- | --- |
| Lokale Benachrichtigung | Zeichnet eine für Operatoren sichtbare Benachrichtigung im Flow-Workspace auf. |
| Studio-Aufgabe zuweisen | Sendet die konfigurierte Zuweisung an das angegebene Team und Mitglied. Die Auslieferung identifiziert den daraus entstehenden Turn. |
| Pipeline-Prüfung anfordern | Bereitet die ausgewählte Pipeline-Revision zur Inspektion durch einen Administrator vor. |
| Genehmigte Release-Pipeline ausführen | Startet die fixierte Projekt-Wartungspipeline mit begrenzten lokalen Release-Schritten. Datenträger-Messwerte und eingehende Nachrichten werden niemals zu Befehlsparametern. |

Um die Bereinigung zu automatisieren, veröffentlichen und qualifizieren Sie zunächst eine Projekt-Wartungsaufgabe, die genau weiß, welche Daten ihr gehören. Verknüpfen Sie deren lokale Release-Pipeline und Revision mit dem Zweig für niedrigen Speicherplatz. Ein zweites Signal während desselben Intervalls mit knappem Speicherplatz hält den Vorfall offen. Die nächste Bereinigung wird erst nach einer Wiederherstellung und einem erneuten Abfall zulässig. Ein Administrator kann den Flow pausieren und einzelne Auslieferungen prüfen. [Pipeline-Ausführung und Wiederherstellung](./automation.md)

## Eine Ereignisquelle verbinden {#sources}

Eine manuelle Quelle nimmt eine Testeingabe entgegen. Eine Quelle für eingehende Ereignisse wählt einen Ereignistyp aus. Authentifizierte Netron-Clients übermitteln ein Ereignis an eine bestimmte Aktivierung, und der Controller kann Live-Lebenszyklusereignisse von Stacks in seinem Workspace beobachten. Ein Controller im Offline-Zustand verpasst lokale Broadcasts. Gegendruck (Backpressure) vor der Annahme wird vom Controller gemeldet. Die Datenträger-Quelle liest die verfügbaren Dateisystem-Bytes unter dem Betriebssystemkonto des Controllers aus.

Ein Ereignis identifiziert seinen Quellknoten, seinen Typ und benannte Werte. Verwenden Sie **Felder auswählen**, um die Daten zu begrenzen, die eine Ausgabe erreichen. Zweige können unabhängig voneinander agieren. Der Controller schreibt das verarbeitete Ereignis, die Bedingung und die Auslieferungs-IDs gemeinsam fest. Das erneute Übermitteln desselben Ereignisses liefert die ursprüngliche Quittung zurück. Eine Änderung seines Inhalts unter derselben Identität löst einen Konflikt aus.

## Ein Mesh von einem Controller aus überwachen {#mesh}

Wählen Sie **Registrierter Node** als Datenträger-Quelle. Wählen Sie den Node aus der Flotten-Registry und den exakten Mountpoint, den dessen Daemon meldet. Die Revision bindet die Node-Kennung, den Management-Endpunkt und den genehmigten SSH-Host-Schlüssel fest ein. Ein aktueller, authentifizierter Messwert überträgt die Node-ID, den Mountpoint und die verfügbaren Bytes in den Graphen. Der Controller, der den Flow aktiviert hat, besitzt dessen Schwellenwerte, Benachrichtigungen und Auslieferungsquittungen.

Ein getrennter Peer, ein fehlender Mountpoint oder ein geänderter Host-Schlüssel erscheint als Quellenfehler. Der vorherige Schwellenwertzustand bleibt bestehen, bis ein gültiger Messwert eintrifft. Das Ersetzen der Registrierung oder das Ändern ihrer vertrauenswürdigen Identität erfordert eine erneute Prüfung. Mehrere Flows auf demselben Controller teilen sich während eines Abtastdurchlaufs einen Peer-Snapshot. Auf Linux-Peers misst `mesh.disk@1` `/` über das fixierte `OmnitronInfra.inspectHostServices` (wobei `/etc/os-release` verankert am `/`-Mount geprüft wird) und liest Nicht-Root-Mounts über das leichtgewichtige `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })`.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Öffnen Sie **Aktuelle Ereignisse** bei einem gespeicherten Flow, um **Abtastung unterbrochen** und **Abtastung fortgesetzt** zu sehen. Die erste fehlgeschlagene Beobachtung öffnet eine Lücke. Wiederholte Fehlschläge halten diese Lücke offen. Wenn ein Controller nach dem Überspringen eines Intervalls neu startet, kennzeichnet der Verlauf auch die verpasste Frist. Die nächste gültige Messung steuert die Entscheidung. Historische Werte innerhalb einer Lücke sind unbekannt.

Platzieren Sie einen Datenträger-Monitor und seine qualifizierte Bereinigungs-Pipeline auf dem eigenen Controller des Volumes, wenn die Bereinigung auch bei einer Netzwerkpartitionierung weiterlaufen muss. Für eine zentrale Übersicht wählen Sie den registrierten Peer als Quelle und belassen die Benachrichtigungen auf dem Controller des Operators. Flotten-Deployment und Wiederherstellung verfügen über eigene zielspezifische Quittungen. Jeder Studio-Raum und jedes Flow-Journal hat genau einen besitzenden Controller. [Node- und Flottenarchitektur](./architecture.md)

Damit ein zweiter Controller einen manuellen Benachrichtigungs-Flow besitzen kann, senden Sie ihm einen inaktiven Entwurf zur lokalen Prüfung. Der Administrator am Ziel entscheidet, ob dieser aktiviert wird. [Einen Flow an einen anderen Controller senden](./studio.md#peer-flow-review)

## Einen Controller erweitern {#components}

Jede Komponente deklariert ihre Version, Felder und Ausgangs-Ports. Entwickler können ein begrenztes JSON-Komponentenpaket unter `$OMNITRON_HOME/flow-components.json` installieren (im Besitz des Daemon-Kontos ohne Schreibrechte für Gruppe oder Welt; bis zu `64` Komponenten) und es beim Start des Controllers laden:

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

Kombinieren Sie die integrierten Feldtransformationen und eine optionale abschließende Entscheidung. Die resultierende Komponente erscheint im Editor für Benutzer sowie im MCP-Katalog des Leads. Ihr Fingerprint fließt in die geprüfte Flow-Revision ein.

Beispielsweise wählt die obige Komponente **Disk reserve** das Feld `freeBytes` aus und wendet einen Schwellenwert mit vom Operator definierten Untergrenzen und Wiederherstellungswerten an. Sie stellt in jedem Projekt dieselben Ports **low** und **recovered** bereit. Ein fehlerhaft formatiertes Paket erzeugt eine Diagnosemeldung, während die integrierten Komponenten weiterhin verfügbar bleiben. Die versionierte Registry steht über `@omnitron-dev/omnitron/flows` auch benutzerdefinierten Hosts zur Verfügung.

Über RPC stellt `OmnitronFlows` die Methoden `submitProposal({ project, threadId, proposalId })` zur Übergabe von Studio-Vorschlägen an Projektadministratoren, ein cursor-paginiertes `list` sowie `markNotificationsRead` (mit `inboxFor` bei `notifications`) bereit, um benutzerbezogene Lesebestätigungen zusammen mit `OmnitronAlerts` zu synchronisieren. Wenn Sie einen Controller auf ein älteres versiegeltes Release zurücksetzen, stellen Sie zunächst sicher, dass aktive Flow-Übertragungen und neuere Journal-Einträge mit der Ziel-Runtime kompatibel sind. [Mit einem Studio-Team arbeiten](./studio.md#team-room)

## Programmatische Flow-API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Validieren, kompilieren und testen Sie Flows in der Vorschau offline, ohne einen Daemon zu starten, mithilfe von `@omnitron-dev/omnitron/flows` (Graphen unterstützen bis zu `maxFlowNodes` = `64` azyklische Knoten und `128` Kanten):

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| Export | Aufgabe |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Erstellt den standardmäßigen Datenträger-Monitor mit vier Knoten (`host.disk@1` → `logic.threshold@1` → zwei `output.notify@1`-Zweige) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Validiert Struktur, Knotenlimit (`maxFlowNodes = 64`), Azyklizität und komponentenbezogene Feldschemas |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Kompiliert einmalig einen Adjazenzindex oder führt eine einmalige Vorschau aus, die `{ state, visited, traversed, effects }` zurückgibt |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Validiert Ereignisidentität und Grenzwerte skalarer Daten (max. 32 Schlüssel, 16 KiB) und prüft reservierte Daemon-Ereignistypen (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registriert benutzerdefinierte versionierte Komponenten (`name@version`) und inspiziert verfügbare Knoten-Deskriptoren (`FlowNodeDescriptor`) |
