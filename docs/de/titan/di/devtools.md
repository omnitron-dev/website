---
sidebar_position: 9
id: "de/titan/di/devtools"
slug: "/de/docs/titan/di/devtools"
title: "Entwickler-Tools"
description: "Den Container zur Runtime inspizieren – Abhängigkeitsgraph, Performance, Zustands-Snapshots."
locale: "de"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Container-Introspektion {#container-introspection}

> **Historie.** Ein experimenteller `DevToolsServer`- / `DevToolsPlugin`-Debugger (mit eigenem Wire-Protokoll) befand sich früher in `src/nexus/devtools.ts`. Er hatte keine Konsumenten und wurde **entfernt** (NX-5); `NEXUS_FEATURES.DEVTOOLS` ist `false`. Es existiert kein Subpath `@omnitron-dev/titan/nexus/devtools`. Geblieben ist – und wird auf dieser Seite dokumentiert – der Export des Abhängigkeitsgraphen sowie das Lifecycle-Observer-System, die beide über das Haupt-Barrel `@omnitron-dev/titan/nexus` bereitgestellt werden.

Sie können einen laufenden Container dennoch inspizieren: welche Provider registriert sind, was wovon abhängt, wie lange Auflösungen dauern und wie der In-Memory-Graph aussieht.

## Zwei Dinge, die Sie inspizieren können {#two-things-you-can-inspect}

1. **Den Abhängigkeitsgraph** – `Container.exportGraph()` gibt den Provider-/Abhängigkeitsgraphen zurück, der sich als DOT, Mermaid oder JSON rendern lässt.
2. **Lifecycle-Events** – das Observer-System legt Auflösungszeiten, Speicherverbrauch und einen Audit-Trail offen.

## Der Abhängigkeitsgraph – `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Der Container stellt `exportGraph(options?)` direkt bereit. Die Methode durchläuft die Registrierungen des Containers und liefert einen stabilen `DependencyGraph` (definiert in `src/nexus/dependency-graph.ts`):

```typescript
import { exportToMermaid, exportToDot, exportToJson } from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

console.log(exportToMermaid(graph));          // also: exportToDot, exportToJson
```

Derselbe Export bildet die Grundlage für `omnitron inspect <app> --graph`. Die drei Formatter (`exportToDot` / `exportToMermaid` / `exportToJson`) werden aus dem Nexus-Barrel exportiert, sodass Sie den Graphen mit Graphviz oder Mermaid rendern oder das JSON beliebig weiterleiten können.

## Observer {#observers}

Die DevTools bauen auf dem Lifecycle-Beobachtungssystem von Nexus auf. Drei integrierte Observer werden in `nexus/lifecycle.ts` mitgeliefert:

| Observer                | Zweck                                               |
| ----------------------- | --------------------------------------------------- |
| `AuditObserver`         | Jedes Provider-Lifecycle-Ereignis protokollieren    |
| `MemoryObserver`        | Speicherwachstum pro Provider verfolgen             |
| `PerformanceObserver`   | Auflösungszeiten verfolgen                          |

Hängen Sie Observer über `LifecycleManager` an:

```typescript
import {
  LifecycleManager,
  AuditObserver,
  PerformanceObserver,
  type LifecycleEvent,
  type LifecycleEventData,
  type LifecycleObserver,
} from '@omnitron-dev/titan/nexus';

const manager = new LifecycleManager();
manager.addObserver(new AuditObserver());
manager.addObserver(new PerformanceObserver());

manager.on(LifecycleEvent.BeforeResolve, (data: LifecycleEventData) => {
  // …
});
```

Die Auflösungsereignisse sind `BeforeResolve` (`'resolve:before'`), `AfterResolve` (`'resolve:after'`) und `ResolveFailed` (`'resolve:failed'`) – siehe die vollständige `LifecycleEvent`-Map in `src/nexus/lifecycle.ts` für Container-, Instanz-, Modul-, Cache-, Scope- und Middleware-Ereignisse.

## Hinweise für den Produktivbetrieb {#production-guidance}

Aktivieren Sie Observer nur, wenn:

- Sie ein konkretes Problem diagnostizieren (langsamer Boot, vermutetes Speicherleck, unerklärliche Auflösung).
- Die Anwendung in einer kontrollierten Umgebung mit ausreichend Reserven läuft.
- Dies nur für einen begrenzten Zeitraum geschieht und sie danach wieder deaktiviert werden.

Observer verursachen zusätzlichen Aufwand pro Auflösung und halten Ereignisdaten vor, sodass der Overhead nicht null ist. Langlebige Produktionsprozesse mit angehängten ausführlichen Observern akkumulieren langsam Speicher – hängen Sie diese für ein begrenztes Zeitfenster an und entfernen Sie sie anschließend wieder.

## Anti-Patterns {#anti-patterns}

- **Ausführliche Observer in der Produktion standardmäßig aktiviert lassen.** Es handelt sich um Diagnose-Tooling, nicht um eine Runtime-Anforderung.
- **Introspektionsdaten zur Steuerung von Runtime-Entscheidungen nutzen.** Der Graph und die Observer-Daten sind für *Menschen bei der Diagnose* gedacht, nicht für Code zur Laufzeit. Wenn Ihre Anwendung zur Runtime ihren eigenen DI-Graphen kennen muss, haben Sie wahrscheinlich Konfiguration in einer schlechteren Form neu erfunden.

→ Zurück zur [DI-Übersicht](./overview.md).
