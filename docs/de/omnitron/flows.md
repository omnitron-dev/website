---
id: "de/omnitron/flows"
slug: "/de/docs/omnitron/flows"
title: "Ereignis-Flows"
description: "Überwachen Sie einen Host, modellieren Sie Entscheidungen und versenden Sie eine Benachrichtigung, eine geprüfte Wartungsaufgabe oder Arbeit für ein Studio-Mitglied."
locale: "de"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# Ereignis-Flows {#event-flows}

Ein Flow wandelt eine Beobachtung auf dem Controller, dem der Workspace gehört, in eine Entscheidung um. Ein Administrator kann ihn in **Flows** zeichnen. Ein Studio-Lead kann denselben Graphen in einem Team-Raum vorschlagen. Beide öffnen denselben Editor mit demselben Komponentenkatalog, Validator und derselben Vorschau für Beispielereignisse.

:::info{title="Interaktive Vorschau"}
Testen Sie den Festplattenmonitor unten mit einem Beispielereignis, bevor Sie einen Flow auf einem Host aktivieren.
:::

Der öffentliche Einstiegspunkt `@omnitron-dev/omnitron/flows` stellt die vom Editor verwendeten Graphtypen, Validierungen, die Registry und den Vorschau-Evaluator bereit. Eine Vorschau berechnet die besuchten Knoten und die vorgeschlagenen Effekte. Die Aktivierung autorisiert den Controller, diese auszuliefern. [API-Index](../reference/api-index.mdx)

## Monitor für freien Speicherplatz erstellen {#disk-space}

Beginnen Sie mit der Vorlage für Speicherplatz. Wählen Sie ein Volume auf dem Controller aus, legen Sie das Intervall fest und geben Sie einen unteren Schwellenwert sowie einen höheren Wiederherstellungsschwellenwert ein. Die Standardausgaben zeichnen eine lokale Benachrichtigung auf, wenn der Speicherplatz knapp wird, und eine weitere bei der Wiederherstellung.

Das aufgezeichnete Beispiel unten wechselt unter 10 GiB in den Niedrig-Zustand und erholt sich bei 12 GiB. Gehen Sie die Beobachtungen durch, um zu sehen, wann eine Aktion fällig ist. Die Messwerte wurden von der Flow-Engine von Omnitron ausgewertet.

<DiskFlowTrace hydrate="visible" locale="de" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Wählen Sie die Quelle, geben Sie ein Beispielereignis ein und prüfen Sie die hervorgehobenen Verbindungen. Die Vorschau listet die Daten und Effekte auf, die jedes Ziel erreichen würden. Speichern Sie den Entwurf, prüfen Sie den Ziel-Workspace und aktivieren Sie die geprüfte Revision. Der Controller zeichnet nachfolgende Beobachtungen und Zustellungen in seinem lokalen Verlauf auf. Ein Projekt-Operator kann eine Vorschau eines Team-Vorschlags anzeigen und über **Zur Administratorprüfung einreichen** dessen Definition mit den Administratoren dieses Controllers teilen. Das Projekt und der Stack bestimmen, wo der Entwurf erscheint und welche Aktionen er ansteuern kann. Der Operator erhält eine Quittung für diese Revision. Der private Raum, Provider-Konversationen und Konnektoren bleiben beim Team. Ein Administrator öffnet den eingereichten Entwurf im Ziel-Workspace und prüft ihn vor der Aktivierung.

## Aktion auswählen {#actions}

| Komponente | Ergebnis |
| --- | --- |
| Lokale Benachrichtigung | Zeichnet eine für Operatoren sichtbare Benachrichtigung im Flow-Workspace auf. |
| Studio-Aufgabe zuweisen | Sendet die konfigurierte Zuweisung an das jeweilige Team und Mitglied. Die Zustellung identifiziert den daraus resultierenden Turn. |
| Pipeline-Prüfung anfordern | Bereitet die ausgewählte Pipeline-Revision zur Prüfung durch einen Administrator vor. |
| Genehmigte Release-Pipeline ausführen | Startet die angeheftete Projekt-Wartungspipeline mit begrenzten lokalen Release-Schritten. Messwerte der Festplatte und eingehende Nachrichten werden niemals zu Befehlsparametern. |

Um die Bereinigung zu automatisieren, veröffentlichen und qualifizieren Sie zunächst eine Projekt-Wartungsaufgabe, die weiß, welche Daten ihr gehören. Binden Sie deren lokale Release-Pipeline und Revision an den Niedrig-Zweig. Ein zweites Signal während desselben Zeitraums mit knappem Speicherplatz hält den Vorfall offen. Die nächste Bereinigung wird erst nach einer Wiederherstellung und einem erneuten Abfall möglich. Ein Administrator kann den Flow pausieren und einzelne Zustellungen einsehen. [Pipeline-Ausführung und Wiederherstellung](./automation.md)

## Ereignisquelle verbinden {#sources}

Eine manuelle Quelle nimmt eine Testeingabe entgegen. Eine Quelle für eingehende Ereignisse wählt einen Ereignistyp aus. Authentifizierte Netron-Clients übermitteln ein Ereignis an eine bestimmte Aktivierung, und der Controller kann Live-Ereignisse zum Stack-Lebenszyklus in seinem Workspace beobachten. Ein Offline-Controller verpasst lokale Broadcasts. Gegendruck (Backpressure) vor der Zulassung wird vom Controller gemeldet. Die Festplattenquelle liest die verfügbaren Dateisystem-Bytes unter dem Betriebssystemkonto des Controllers aus.

Ein Ereignis identifiziert seinen Quellknoten, den Typ und benannte Werte. Verwenden Sie **Felder auswählen**, um die Daten zu begrenzen, die eine Ausgabe erreichen. Zweige können unabhängig voneinander handeln. Der Controller schreibt das verarbeitete Ereignis, die Bedingung und die Zustellungs-IDs gemeinsam fest. Das erneute Übermitteln desselben Ereignisses gibt die ursprüngliche Quittung zurück. Eine Änderung des Inhalts unter derselben Identität löst einen Konflikt aus.

## Ein Mesh von einem Controller aus überwachen {#mesh}

Wählen Sie **Registrierter Node** als Festplattenquelle. Wählen Sie den Node aus der Flotten-Registry und den genauen Einhängepunkt (Mount), den sein Daemon meldet. Die Revision bindet die Node-Kennung, den Verwaltungs-Endpunkt und den genehmigten SSH-Host-Schlüssel. Ein aktueller, authentifizierter Messwert überträgt die Node-ID, den Mount und die verfügbaren Bytes in den Graphen. Der Controller, der den Flow aktiviert hat, besitzt dessen Schwellenwerte, Benachrichtigungen und Zustellungsquittungen.

Ein getrennter Peer, ein fehlender Mount oder ein geänderter Host-Schlüssel erscheint als Quellfehler. Der vorherige Schwellenwertzustand bleibt bestehen, bis ein gültiger Messwert eintrifft. Das Ersetzen der Registrierung oder eine Änderung der vertrauenswürdigen Identität erfordert eine erneute Prüfung. Mehrere Flows auf demselben Controller teilen sich während eines Abtastdurchlaufs einen Peer-Snapshot. Auf Linux-Peers misst `mesh.disk@1` `/` über angeheftetes `OmnitronInfra.inspectHostServices` (wobei `/etc/os-release` verankert am `/`-Mount verifiziert wird) und liest Nicht-Root-Mounts über das leichtgewichtige `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` aus.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Öffnen Sie **Letzte Ereignisse** bei einem gespeicherten Flow, um **Abtastung unterbrochen** und **Abtastung fortgesetzt** zu sehen. Die erste fehlgeschlagene Beobachtung öffnet eine Lücke. Wiederholte Fehlschläge halten diese Lücke offen. Wenn ein Controller nach dem Überspringen eines Intervalls neu startet, kennzeichnet der Verlauf auch den verpassten Zeitpunkt. Die nächste gültige Messung steuert die Entscheidung. Historische Werte innerhalb einer Lücke sind unbekannt.

Platzieren Sie einen Festplattenmonitor und seine qualifizierte Bereinigungspipeline auf dem eigenen Controller des Volumes, wenn die Bereinigung auch bei einer Netzwerkpartition fortgesetzt werden muss. Für eine zentrale Übersicht wählen Sie den registrierten Peer als Quelle und belassen die Benachrichtigungen auf dem Controller des Operators. Flotten-Deployment und Wiederherstellung verfügen über eigene zielspezifische Quittungen. Jeder Studio-Raum und jedes Flow-Journal hat genau einen besitzenden Controller. [Node- und Flottenarchitektur](./architecture.md)

Damit ein zweiter Controller einen manuellen Benachrichtigungs-Flow besitzen kann, senden Sie ihm einen inaktiven Entwurf zur lokalen Prüfung. Der Ziel-Administrator entscheidet, ob er ihn aktiviert. [Flow an einen anderen Controller senden](./studio.md#peer-flow-review)

## Einen Controller erweitern {#components}

Jede Komponente deklariert ihre Version, Felder und Ausgabe-Ports. Entwickler können ein begrenztes JSON-Komponentenpaket unter `$OMNITRON_HOME/flow-components.json` installieren (im Besitz des Daemon-Kontos ohne Gruppen- oder Weltschreibrechte; bis zu `64` Komponenten) und es beim Start des Controllers laden:

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

Kombinieren Sie die integrierten Feldtransformationen und eine optionale abschließende Entscheidung. Die resultierende Komponente erscheint im Editor für Benutzer sowie im MCP-Katalog des Leads. Ihr Fingerabdruck fließt in die geprüfte Flow-Revision ein.

Beispielsweise wählt die Komponente **Festplattenreserve** oben `freeBytes` aus und wendet einen Schwellenwert mit vom Operator definierten Untergrenzen und Wiederherstellungswerten an. Sie stellt in jedem Projekt dieselben Ports **low** und **recovered** bereit. Ein fehlerhaftes Paket erzeugt eine Diagnosemeldung, während die integrierten Komponenten weiterhin verfügbar bleiben. Die versionierte Registry steht über `@omnitron-dev/omnitron/flows` auch benutzerdefinierten Hosts zur Verfügung.

Über RPC stellt `OmnitronFlows` `submitProposal({ project, threadId, proposalId })` zum Übergeben von Studio-Vorschlägen an Projektadministratoren, das Cursor-paginierte `list` sowie `markNotificationsRead` (mit `inboxFor` auf `notifications`) zur Synchronisierung benutzerspezifischer Lesebestätigungen neben `OmnitronAlerts` bereit. Wenn Sie einen Controller auf ein älteres versiegeltes Release zurücksetzen, stellen Sie zuvor sicher, dass aktive Flow-Übertragungen und neuere Journal-Einträge mit der Ziel-Runtime kompatibel sind. [Mit einem Studio-Team arbeiten](./studio.md#team-room)

## Programmatische Flow-API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Validieren, kompilieren und testen Sie Flows offline in der Vorschau, ohne einen Daemon zu starten, indem Sie `@omnitron-dev/omnitron/flows` verwenden (Graphen unterstützen bis zu `maxFlowNodes` = `64` azyklische Knoten und `128` Kanten):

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Erstellt den standardmäßigen Festplattenmonitor mit vier Knoten (`host.disk@1` → `logic.threshold@1` → zwei `output.notify@1`-Zweige) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Validiert Struktur, Knotenlimit (`maxFlowNodes = 64`), Azyklizität und Feldschemas pro Komponente |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Kompiliert einmalig einen Adjazenzindex oder führt eine einzelne Vorschau aus, die `{ state, visited, traversed, effects }` zurückgibt |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Validiert Grenzen für Ereignisidentität/Skalardaten (max. 32 Schlüssel, 16 KiB) und prüft reservierte Daemon-Ereignistypen (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registriert benutzerdefinierte versionierte Komponenten (`name@version`) und inspiziert verfügbare Knoten-Deskriptoren (`FlowNodeDescriptor`) |
