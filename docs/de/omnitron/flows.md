---
id: "de/omnitron/flows"
slug: "/de/docs/omnitron/flows"
title: "Event-Flows"
description: "Beobachten Sie einen Host, modellieren Sie Entscheidungen und lösen Sie eine Benachrichtigung, eine geprüfte Wartungsaufgabe oder einen Auftrag für ein Studio-Mitglied aus."
locale: "de"
canonicalId: "omnitron/flows"
canonicalSha256: "25a9a6b25f3f7b9b"
---

# Event-Flows {#event-flows}

Ein Flow wandelt eine Beobachtung auf dem Controller, der den Workspace besitzt, in eine Entscheidung um. Ein Administrator kann ihn in **Flows** entwerfen. Ein Studio-Lead kann denselben Graphen in einem Team-Raum vorschlagen. Beide öffnen denselben Editor mit demselben Komponentenkatalog, demselben Validator und derselben Vorschau für Beispiel-Events.

:::info{title="Interaktive Vorschau"}
Testen Sie den folgenden Speicherplatz-Monitor mit einem Beispiel-Event, bevor Sie einen Flow auf einem Host aktivieren.
:::

Der öffentliche Einstiegspunkt `@omnitron-dev/omnitron/flows` stellt die vom Editor verwendeten Graphtypen, die Validierung, die Registry und den Vorschau-Evaluator bereit. Eine Vorschau berechnet die besuchten Knoten und die vorgeschlagenen Effekte. Die Aktivierung autorisiert den Controller zu deren Ausführung. [API-Index](../reference/api-index.mdx)

## Speicherplatz-Monitor erstellen {#disk-space}

Beginnen Sie mit der Speicherplatz-Vorlage. Wählen Sie ein Volume auf dem Controller, legen Sie das Intervall fest und geben Sie einen unteren Schwellenwert sowie einen höheren Wiederherstellungsschwellenwert ein. Die Standardausgaben erfassen eine lokale Benachrichtigung, wenn der Speicherplatz knapp wird, und eine weitere bei der Wiederherstellung.

Das folgende aufgezeichnete Beispiel wechselt unter 10 GiB in den Zustand für knappen Speicherplatz und erholt sich bei 12 GiB. Navigieren Sie durch die Beobachtungen, um zu sehen, wann eine Aktion fällig ist. Die Messwerte wurden von der Flow-Engine von Omnitron ausgewertet.

<DiskFlowTrace hydrate="visible" locale="de" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Wählen Sie die Quelle, geben Sie ein Beispiel-Event ein und prüfen Sie die hervorgehobenen Verbindungen. Die Vorschau listet die Daten und Effekte auf, die das jeweilige Ziel erreichen würden. Speichern Sie den Entwurf, prüfen Sie den Ziel-Workspace und aktivieren Sie die geprüfte Revision. Der Controller zeichnet nachfolgende Beobachtungen und Zustellungen in seinem lokalen Verlauf auf. Ein Projekt-Operator kann die Vorschau eines Team-Vorschlags anzeigen und dessen Definition über **Submit for administrator review** mit den Administratoren dieses Controllers teilen. Projekt und Stack bestimmen, wo der Entwurf erscheint und auf welche Aktionen er abzielen darf. Der Operator erhält eine Quittung für diese Revision. Der private Raum, die Provider-Konversationen und die Konnektoren verbleiben beim Team. Ein Administrator öffnet den eingereichten Entwurf im Ziel-Workspace und prüft ihn vor der Aktivierung.

## Aktion auswählen {#actions}

| Komponente | Ergebnis |
| --- | --- |
| Lokale Benachrichtigung | Erfasst eine für Operatoren sichtbare Benachrichtigung im Flow-Workspace. |
| Studio-Aufgabe zuweisen | Sendet den konfigurierten Auftrag an das angegebene Team und Mitglied. Die Zustellung identifiziert den daraus entstehenden Turn. |
| Pipeline-Prüfung anfordern | Bereitet die ausgewählte Pipeline-Revision zur Überprüfung durch einen Administrator vor. |
| Genehmigte Release-Pipeline ausführen | Startet die angeheftete Projekt-Wartungspipeline mit begrenzten lokalen Release-Schritten. Datenträger-Messwerte und eingehende Nachrichten werden niemals zu Befehlsparametern. |

Um die Bereinigung zu automatisieren, veröffentlichen und qualifizieren Sie zunächst eine Projekt-Wartungsaufgabe, die weiß, welche Daten ihr gehören. Binden Sie deren lokale Release-Pipeline und Revision an den Zweig für knappen Speicherplatz. Ein zweites Signal während desselben Zeitraums mit knappem Speicherplatz hält den Vorfall offen. Die nächste Bereinigung wird erst nach einer Wiederherstellung und einem erneuten Abfall zulässig. Ein Administrator kann den Flow pausieren und einzelne Zustellungen einsehen. [Pipeline-Ausführung und Wiederherstellung](./automation.md)

## Event-Quelle verbinden {#sources}

Eine manuelle Quelle nimmt eine Testeingabe entgegen. Eine Quelle für eingehende Events wählt einen Event-Typ aus. Authentifizierte Netron-Clients übermitteln ein Event an eine bestimmte Aktivierung, und der Controller kann Live-Lifecycle-Events von Stacks in seinem Workspace beobachten. Ein Offline-Controller verpasst lokale Broadcasts. Rückstau (Backpressure) vor der Annahme wird vom Controller gemeldet. Die Datenträgerquelle liest die verfügbaren Dateisystem-Bytes unter dem Betriebssystemkonto des Controllers aus.

Ein Event identifiziert seinen Quellknoten, seinen Typ und seine benannten Werte. Verwenden Sie **Select fields**, um die Daten zu begrenzen, die eine Ausgabe erreichen. Zweige können unabhängig voneinander handeln. Der Controller schreibt das verarbeitete Event, die Bedingung und die Zustellungs-IDs gemeinsam fest. Das erneute Übermitteln desselben Events liefert die ursprüngliche Quittung zurück. Eine Änderung des Inhalts unter derselben Identität löst einen Konflikt aus.

## Ein Mesh von einem Controller aus überwachen {#mesh}

Wählen Sie **Enrolled node** als Datenträgerquelle. Wählen Sie den Node aus der Flotten-Registry und den genauen Mount-Punkt, der von seinem Daemon gemeldet wird. Die Revision bindet die Node-Kennung, den Management-Endpunkt und den genehmigten SSH-Host-Schlüssel. Ein aktueller, authentifizierter Messwert überträgt die Node-ID, den Mount-Punkt und die verfügbaren Bytes in den Graphen. Der Controller, der den Flow aktiviert hat, besitzt dessen Schwellenwerte, Benachrichtigungen und Zustellungsquittungen.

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

Öffnen Sie **Recent events** bei einem gespeicherten Flow, um **Sampling interrupted** und **Sampling resumed** anzuzeigen. Die erste fehlgeschlagene Beobachtung öffnet eine Lücke. Wiederholte Fehlschläge halten diese Lücke offen. Wenn ein Controller nach dem Überspringen eines Intervalls neu startet, kennzeichnet der Verlauf auch die verpasste Frist. Die nächste gültige Messung steuert die Entscheidung. Historische Werte innerhalb einer Lücke sind unbekannt.

Platzieren Sie einen Speicherplatz-Monitor und seine qualifizierte Bereinigungspipeline auf dem eigenen Controller des Volumes, wenn die Bereinigung auch während einer Netzwerkpartition weiterlaufen muss. Für eine zentrale Übersicht wählen Sie den registrierten Peer als Quelle und belassen die Benachrichtigungen auf dem Controller des Operators. Flotten-Deployments und Wiederherstellungen haben ihre eigenen zielspezifischen Quittungen. Jeder Studio-Raum und jedes Flow-Journal hat genau einen besitzenden Controller. [Node- und Flottenarchitektur](./architecture.md)

Damit ein zweiter Controller einen manuellen Benachrichtigungs-Flow besitzt, senden Sie ihm einen inaktiven Entwurf zur lokalen Prüfung. Der Ziel-Administrator entscheidet, ob er ihn aktiviert. [Flow an einen anderen Controller senden](./studio.md#peer-flow-review)

## Einen Controller erweitern {#components}

Jede Komponente deklariert ihre Version, Felder und Ausgabe-Ports. Entwickler können ein begrenztes JSON-Komponentenpaket unter `$OMNITRON_HOME/flow-components.json` installieren (im Besitz des Daemon-Kontos ohne Schreibrechte für Gruppe oder Welt; bis zu `64` Komponenten) und beim Controller-Start laden:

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

Kombinieren Sie die integrierten Feldtransformationen und eine optionale abschließende Entscheidung. Die daraus resultierende Komponente erscheint im Editor für Benutzer sowie im MCP-Katalog des Leads. Ihr Fingerabdruck fließt in die geprüfte Flow-Revision ein.

Die Komponente **Disk reserve** oben wählt beispielsweise `freeBytes` aus und wendet einen Schwellenwert mit vom Operator definierten Untergrenz- und Wiederherstellungswerten an. Sie stellt in jedem Projekt dieselben Ports **low** und **recovered** bereit. Ein fehlerhaftes Paket erzeugt eine Diagnosemeldung, während die integrierten Komponenten weiterhin verfügbar bleiben. Die versionierte Registry steht auch benutzerdefinierten Hosts über `@omnitron-dev/omnitron/flows` zur Verfügung.

Über RPC stellt `OmnitronFlows` die Methoden `submitProposal({ project, threadId, proposalId })` zur Übergabe von Studio-Vorschlägen an Projektadministratoren, das Cursor-paginierte `list` sowie `markNotificationsRead` (mit `inboxFor` auf `notifications`) zur Synchronisierung benutzerspezifischer Lesebestätigungen zusammen mit `OmnitronAlerts` bereit. Wenn Sie einen Controller auf ein älteres versiegeltes Release zurücksetzen, stellen Sie zunächst sicher, dass aktive Flow-Übertragungen und neuere Journal-Einträge mit der Ziel-Runtime kompatibel sind. [Mit einem Studio-Team arbeiten](./studio.md#team-room)

## Programmatische Flow-API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Validieren, kompilieren und testen Sie Flows in der Vorschau offline und ohne einen Daemon zu starten mit `@omnitron-dev/omnitron/flows` (Graphen unterstützen bis zu `maxFlowNodes` = `64` azyklische Knoten und `128` Kanten):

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Erstellt den standardmäßigen Speicherplatz-Monitor mit vier Knoten (`host.disk@1` → `logic.threshold@1` → zwei `output.notify@1`-Zweige) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Validiert Struktur, Knotenlimit (`maxFlowNodes = 64`), Azyklizität und Feldschemas pro Komponente |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Kompiliert einmalig einen Adjazenzindex oder führt eine einmalige Vorschau aus, die `{ state, visited, traversed, effects }` zurückgibt |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Validiert Event-Identität und Grenzen skalarer Daten (max. 32 Schlüssel, 16 KiB) und prüft reservierte Daemon-Event-Typen (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registriert benutzerdefinierte versionierte Komponenten (`name@version`) und inspiziert verfügbare Knotendeskriptoren (`FlowNodeDescriptor`) |
