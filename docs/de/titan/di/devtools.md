---
sidebar_position: 9
id: "de/titan/di/devtools"
slug: "/de/docs/titan/di/devtools"
title: "Entwicklerwerkzeuge"
description: "Den Container zur Laufzeit inspizieren – Abhängigkeitsgraph, Performance, Zustands-Snapshots."
locale: "de"
canonicalId: "titan/di/devtools"
canonicalSha256: "221148b13507aad1"
---

# Container-Introspektion {#container-introspection}

> **Historie.** Ein experimenteller `DevToolsServer`-/`DevToolsPlugin`-Debugger
> (mit eigenem Wire-Protokoll) befand sich früher in
> `src/nexus/devtools.ts`. Er hatte keine Konsumenten und wurde **entfernt**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` ist `false`. Es gibt keinen
> Subpfad `@omnitron-dev/titan/nexus/devtools`. Erhalten geblieben sind – und
> genau das dokumentiert diese Seite – der Export des Abhängigkeitsgraphen sowie das
> Lifecycle-Observer-System, die beide über das Haupt-Barrel
> `@omnitron-dev/titan/nexus` ausgeliefert werden.

Sie können einen laufenden Container weiterhin inspizieren: welche Provider
registriert sind, was wovon abhängt, wie lange Auflösungen dauern und wie der
In-Memory-Graph aussieht.

## Zwei Dinge, die Sie inspizieren können {#two-things-you-can-inspect}

1. **Der Abhängigkeitsgraph** – `Container.exportGraph()` liefert den
   Provider-/Abhängigkeitsgraphen, der als DOT, Mermaid oder JSON gerendert werden kann.
2. **Lifecycle-Events** – das Observer-System stellt Auflösungszeiten,
   Speicherverbrauch und ein Audit-Protokoll bereit.

## Der Abhängigkeitsgraph – `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Der Container stellt `exportGraph(options?)` direkt bereit. Die Methode durchläuft
die Registrierungen des Containers und gibt einen stabilen `DependencyGraph` zurück
(definiert in `src/nexus/dependency-graph.ts`):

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

Derselbe Export liegt auch `omnitron inspect <app> --graph` zugrunde. Die drei
Formatter (`exportToDot` / `exportToMermaid` / `exportToJson`) werden
über das Nexus-Barrel exportiert, sodass Sie den Graphen mit
Graphviz oder Mermaid rendern oder das JSON beliebig weiterverarbeiten können.

## Observer {#observers}

Die Entwicklerwerkzeuge bauen auf dem Lifecycle-Beobachtungssystem von Nexus auf. Drei
integrierte Observer sind in `nexus/lifecycle.ts` enthalten:

| Observer                | Zweck                                                |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Jedes Provider-Lifecycle-Event protokollieren        |
| `MemoryObserver`        | Speicherwachstum pro Provider nachverfolgen          |
| `PerformanceObserver`   | Auflösungszeiten erfassen                            |

Hängen Sie Auflösungs-Hooks direkt an einen aktiven `Container` mit
`container.on(event, hook)` / `container.off(event, hook)` an:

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
> `LifecycleManager` und stellt in `v0.4.51` weder `getLifecycleManager()` noch
> `addObserver()` bereit. Ein eigenständig erzeugtes `new LifecycleManager()` mit
> `AuditObserver` / `MemoryObserver` / `PerformanceObserver` empfängt **nicht**
> automatisch Events von einem bestehenden `Container`, sofern Sie keine Events aus
> `container.on(...)` dorthin weiterleiten.

Die Auflösungs-Events sind `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) und `ResolveFailed`
(`'resolve:failed'`) – die vollständige `LifecycleEvent`-Zuordnung für Container-,
Instanz-, Modul-, Cache-, Scope- und Middleware-Events finden Sie in
`src/nexus/lifecycle.ts`.

## Hinweise für die Produktion {#production-guidance}

Aktivieren Sie Observer nur, wenn:

- Sie ein konkretes Problem diagnostizieren (langsamer Start, vermutetes Speicherleck,
  unerklärliche Auflösung).
- Die Ausführung in einer kontrollierten Umgebung mit ausreichenden Ressourcenreserven erfolgt.
- Die Aktivierung zeitlich begrenzt ist und anschließend wieder deaktiviert wird.

Observer verursachen pro Auflösung zusätzlichen Aufwand und speichern Event-Daten, sodass
der Overhead nicht vernachlässigbar ist. Langlebige Produktionsprozesse mit aktivierten
ausführlichen Observern sammeln mit der Zeit Speicher an – binden Sie sie für ein
begrenztes Zeitfenster ein und entfernen Sie sie danach wieder.

## Anti-Patterns {#anti-patterns}

- **Ausführliche Observer in der Produktion standardmäßig aktiviert lassen.**
  Das sind Diagnosewerkzeuge, keine Runtime-Anforderung.
- **Introspektionsdaten für Laufzeitentscheidungen verwenden.** Der Graph
  und die Observer-Daten sind für *Menschen bei der Diagnose* gedacht, nicht zum Auslesen durch Code.
  Wenn Ihre Anwendung zur Runtime ihren eigenen DI-Graphen kennen muss,
  haben Sie wahrscheinlich Konfiguration in einer schlechteren Form neu erfunden.

→ Zurück zur [DI-Übersicht](./overview.md).
