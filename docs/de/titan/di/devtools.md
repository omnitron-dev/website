---
sidebar_position: 9
id: "de/titan/di/devtools"
slug: "/de/docs/titan/di/devtools"
title: "Entwicklertools"
description: "Den Container zur Runtime inspizieren — Abhängigkeitsgraph, Performance, State-Snapshots."
locale: "de"
canonicalId: "titan/di/devtools"
canonicalSha256: "6e492726af153a58"
---

# Container-Introspektion {#container-introspection}

> **Historie.** Ein experimenteller `DevToolsServer`- / `DevToolsPlugin`-
> Debugger (mit eigenem Wire-Protokoll) befand sich einst in
> `src/nexus/devtools.ts`. Er hatte keine Konsumenten und wurde **entfernt**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` ist `false`. Es gibt keinen
> Subpath `@omnitron-dev/titan/nexus/devtools`. Was erhalten blieb — und
> was diese Seite dokumentiert — ist der Export des Abhängigkeitsgraphs sowie das
> Lifecycle-Observer-System, die beide über das Haupt-Barrel
> `@omnitron-dev/titan/nexus` ausgeliefert werden.

Sie können einen laufenden Container weiterhin inspizieren: welche Provider
registriert sind, was wovon abhängt, wie lange Auflösungen dauern und wie der
In-Memory-Graph aussieht.

## Zwei Dinge, die Sie inspizieren können {#two-things-you-can-inspect}

1. **Der Abhängigkeitsgraph** — `Container.exportGraph()` gibt den
   Provider-/Abhängigkeitsgraphen zurück, renderbar als DOT, Mermaid oder JSON.
2. **Lifecycle-Events** — das Observer-System liefert Ausführungszeiten
   der Auflösung, Speicherverbrauch und ein Audit-Protokoll.

## Der Abhängigkeitsgraph — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Der Container stellt `exportGraph(options?)` direkt bereit. Die Methode durchläuft
die Registrierungen des Containers und gibt einen stabilen `DependencyGraph`
zurück (definiert in `src/nexus/dependency-graph.ts`):

```typescript
import {
  exportToMermaid,
  exportToDot,
  exportToJson,
  focusGraph,
} from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

// Optionally slice the graph around one provider ('ancestors' | 'descendants' | 'both'):
const focused = focusGraph(graph, 'OrdersService', 'both');

console.log(exportToMermaid(focused));        // also: exportToDot, exportToJson
```

Derselbe Export bildet die Grundlage für `omnitron inspect <app> --graph`. Die drei
Formatter (`exportToDot` / `exportToMermaid` / `exportToJson`) werden
über das Nexus-Barrel exportiert, sodass Sie den Graphen mit Graphviz oder
Mermaid rendern oder das JSON beliebig weiterleiten können.

## Observer {#observers}

Die Entwicklertools bauen auf dem Lifecycle-Beobachtungssystem von Nexus auf. Drei
integrierte Observer werden in `nexus/lifecycle.ts` mitgeliefert:

| Observer                | Zweck                                                |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Jedes Provider-Lifecycle-Event protokollieren        |
| `MemoryObserver`        | Speicherwachstum pro Provider verfolgen              |
| `PerformanceObserver`   | Auflösungszeiten messen                              |

Hängen Sie Auflösungs-Hooks direkt an einen laufenden `Container` an mit
`container.on(event, hook)` / `container.off(event, hook)` (oder
`container.addLifecycleHook(...)`):

```typescript
import {
  LifecycleEvent,
  type LifecycleEventData,
} from '@omnitron-dev/titan/nexus';

const onBeforeResolve = (data: LifecycleEventData) => {
  // inspect data.token / data.metadata / data.timestamp
};

container.on(LifecycleEvent.BeforeResolve, onBeforeResolve);
// Later:
container.off(LifecycleEvent.BeforeResolve, onBeforeResolve);
```

> **`LifecycleManager` ist eigenständig:** Jeder `Container` besitzt einen privaten
> `LifecycleManager` und stellt in `v0.4.46` weder `getLifecycleManager()` noch
> `addObserver()` bereit. Ein eigenständiger `new LifecycleManager()` mit
> `AuditObserver` / `MemoryObserver` / `PerformanceObserver` erhält **nicht**
> automatisch Events von einem bestehenden `Container`, es sei denn, Sie leiten
> Events von `container.on(...)` an ihn weiter.

Die Auflösungs-Events sind `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) und `ResolveFailed`
(`'resolve:failed'`) — siehe die vollständige `LifecycleEvent`-Map in
`src/nexus/lifecycle.ts` für Container-, Instanz-, Modul-, Cache-,
Scope- und Middleware-Events.

## Hinweise für die Produktion {#production-guidance}

Aktivieren Sie Observer nur, wenn:

- Sie ein konkretes Problem diagnostizieren (langsamer Start, vermutetes Speicherleck,
  unerklärliche Auflösung).
- Die Anwendung in einer kontrollierten Umgebung mit zusätzlicher Leistungsreserve läuft.
- Der Einsatz zeitlich begrenzt ist und Sie die Observer anschließend wieder deaktivieren.

Observer erzeugen pro Auflösung zusätzlichen Aufwand und speichern Event-Daten,
sodass der Overhead nicht null ist. Langlebige Produktionsprozesse mit aktivierten
ausführlichen Observern sammeln langsam Speicher an — hängen Sie sie nur für ein
begrenztes Zeitfenster an und entfernen Sie sie danach wieder.

## Anti-Patterns {#anti-patterns}

- **Ausführliche Observer in der Produktion standardmäßig aktiviert lassen.**
  Sie sind ein Diagnose-Werkzeug, keine Runtime-Anforderung.
- **Introspektionsdaten für Runtime-Entscheidungen nutzen.** Der Graph
  und die Observer-Daten sind für die *Diagnose durch Menschen* gedacht, nicht zum Auslesen durch Code.
  Wenn Ihre Anwendung zur Runtime über ihren eigenen DI-Graphen Bescheid wissen muss,
  haben Sie wahrscheinlich Konfiguration in einer schlechteren Form neu erfunden.

→ Zurück zur [DI-Übersicht](./overview.md).
