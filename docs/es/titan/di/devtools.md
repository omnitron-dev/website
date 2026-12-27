---
sidebar_position: 9
id: "es/titan/di/devtools"
slug: "/es/docs/titan/di/devtools"
title: "Herramientas de desarrollo (DevTools)"
description: "Inspecciona el contenedor en tiempo de ejecución — grafo de dependencias, rendimiento e instantáneas de estado."
locale: "es"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Introspección del contenedor {#container-introspection}

> **Historial.** Un depurador experimental `DevToolsServer` / `DevToolsPlugin` (con su propio protocolo de transmisión) existió anteriormente en `src/nexus/devtools.ts`. No tenía consumidores y fue **eliminado** (NX-5); `NEXUS_FEATURES.DEVTOOLS` es `false`. No existe el subpaquete `@omnitron-dev/titan/nexus/devtools`. Lo que se mantuvo —y lo que documenta esta página— es la exportación del grafo de dependencias junto con el sistema de observadores del ciclo de vida, ambos incluidos en el punto de entrada principal `@omnitron-dev/titan/nexus`.

Aún puedes inspeccionar un contenedor en ejecución: qué proveedores están registrados, qué depende de qué, cuánto tardan las resoluciones y cómo se ve el grafo en memoria.

## Dos elementos que puedes inspeccionar {#two-things-you-can-inspect}

1. **El grafo de dependencias** — `Container.exportGraph()` devuelve el grafo de proveedores y dependencias, renderizable como DOT, Mermaid o JSON.
2. **Eventos del ciclo de vida** — el sistema de observadores expone los tiempos de resolución, el uso de memoria y un registro de auditoría.

## El grafo de dependencias — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

El contenedor expone `exportGraph(options?)` directamente. Recorre los registros del contenedor y devuelve un `DependencyGraph` estable (definido en `src/nexus/dependency-graph.ts`):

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

Esta misma exportación respalda el comando `omnitron inspect <app> --graph`. Los tres formateadores (`exportToDot` / `exportToMermaid` / `exportToJson`) se exportan desde el punto de entrada de nexus, por lo que puedes renderizar el grafo con Graphviz, Mermaid o canalizar el JSON a cualquier destino.

## Observadores {#observers}

Las herramientas de desarrollo se apoyan en el sistema de observación del ciclo de vida de Nexus. Se incluyen tres observadores integrados en `nexus/lifecycle.ts`:

| Observador              | Propósito                                                |
| ----------------------- | -------------------------------------------------------- |
| `AuditObserver`         | Auditar cada evento del ciclo de vida de los proveedores |
| `MemoryObserver`        | Rastrear el crecimiento de memoria por proveedor         |
| `PerformanceObserver`   | Rastrear los tiempos de resolución                       |

Adjunta observadores mediante `LifecycleManager`:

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

Los eventos de resolución son `BeforeResolve` (`'resolve:before'`), `AfterResolve` (`'resolve:after'`) y `ResolveFailed` (`'resolve:failed'`). Consulta el mapa completo de `LifecycleEvent` en `src/nexus/lifecycle.ts` para ver los eventos de contenedor, instancia, módulo, caché, ámbito y middleware.

## Recomendaciones para producción {#production-guidance}

Habilita los observadores únicamente cuando:

- Estés diagnosticando un problema específico (arranque lento, sospecha de fuga de memoria, resolución inesperada).
- Ejecutes en un entorno controlado con margen de recursos adicional.
- Sea durante un período acotado, deshabilitándolos después.

Los observadores añaden trabajo en cada resolución y retienen datos de eventos, por lo que su sobrecarga no es nula. Los procesos de producción de larga duración con observadores detallados adjuntos acumularán memoria lentamente; adjúntalos durante una ventana acotada y luego retíralos.

## Antipatrones {#anti-patterns}

- **Dejar observadores detallados activos en producción por defecto.** Son herramientas de diagnóstico, no un requisito de tiempo de ejecución.
- **Usar datos de introspección para tomar decisiones en tiempo de ejecución.** El grafo y los datos de los observadores están pensados para que *las personas diagnostiquen*, no para que el código los lea. Si tu aplicación necesita conocer su propio grafo de DI en tiempo de ejecución, probablemente hayas reinventado la configuración de una forma peor.

→ Volver a [Descripción general de DI](./overview.md).
