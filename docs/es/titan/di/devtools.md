---
sidebar_position: 9
id: "es/titan/di/devtools"
slug: "/es/docs/titan/di/devtools"
title: "Herramientas de desarrollo"
description: "Inspecciona el contenedor en tiempo de ejecución: grafo de dependencias, rendimiento, instantáneas de estado."
locale: "es"
canonicalId: "titan/di/devtools"
canonicalSha256: "f883838676f1eb8f"
---

# Introspección del contenedor {#container-introspection}

> **Historial.** Un depurador experimental `DevToolsServer` / `DevToolsPlugin`
> (con su propio protocolo de comunicación) residió anteriormente en
> `src/nexus/devtools.ts`. No tenía consumidores y fue **eliminado**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` es `false`. No existe ninguna subruta
> `@omnitron-dev/titan/nexus/devtools`. Lo que sobrevivió —y lo que
> documenta esta página— es la exportación del grafo de dependencias junto
> con el sistema de observadores de ciclo de vida, ambos distribuidos desde
> el barril principal `@omnitron-dev/titan/nexus`.

Aún puedes realizar introspección de un contenedor en ejecución: qué
proveedores están registrados, qué depende de qué, cuánto tardan las
resoluciones y cómo luce el grafo en memoria.

## Dos cosas que puedes inspeccionar {#two-things-you-can-inspect}

1. **El grafo de dependencias** — `Container.exportGraph()` devuelve el
   grafo de proveedores/dependencias, representable como DOT, Mermaid o JSON.
2. **Eventos del ciclo de vida** — el sistema de observadores expone los
   tiempos de resolución, la memoria y un registro de auditoría.

## El grafo de dependencias — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

El contenedor expone `exportGraph(options?)` directamente. Recorre los
registros del contenedor y devuelve un `DependencyGraph` estable
(definido en `src/nexus/dependency-graph.ts`):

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

La misma exportación respalda a `omnitron inspect <app> --graph`. Los tres
formateadores (`exportToDot` / `exportToMermaid` / `exportToJson`) se
exportan desde el barril de nexus, por lo que puedes renderizar el grafo con
Graphviz, Mermaid o canalizar el JSON hacia cualquier destino.

## Observadores {#observers}

Las herramientas de desarrollo se basan en el sistema de observación del
ciclo de vida de Nexus. Tres observadores integrados se incluyen en
`nexus/lifecycle.ts`:

| Observador              | Propósito                                                 |
| ----------------------- | --------------------------------------------------------- |
| `AuditObserver`         | Auditar cada evento del ciclo de vida de los proveedores  |
| `MemoryObserver`        | Rastrear el crecimiento de memoria por proveedor          |
| `PerformanceObserver`   | Rastrear los tiempos de resolución                        |

Adjunta hooks de resolución directamente en un `Container` activo con
`container.on(event, hook)` / `container.off(event, hook)` (o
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

> **`LifecycleManager` es independiente:** Cada `Container` posee un
> `LifecycleManager` privado y no expone `getLifecycleManager()` ni
> `addObserver()` en `v0.4.48`. Construir un `new LifecycleManager()`
> independiente con `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` **no** recibirá automáticamente eventos de un
> `Container` existente a menos que reenvíes los eventos desde
> `container.on(...)` hacia él.

Los eventos de resolución son `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) y `ResolveFailed`
(`'resolve:failed'`) — consulta el mapa completo de `LifecycleEvent` en
`src/nexus/lifecycle.ts` para ver los eventos de contenedor, instancia,
módulo, caché, alcance (scope) y middleware.

## Guía para producción {#production-guidance}

Habilita los observadores únicamente cuando:

- Estés diagnosticando un problema específico (arranque lento, sospecha de fuga
  de memoria, resolución misteriosa).
- Estés ejecutando en un entorno controlado con margen de recursos adicional.
- Sea por un período acotado y luego los deshabilites.

Los observadores añaden trabajo por cada resolución y retienen datos de
eventos, por lo que la sobrecarga no es nula. Los procesos de producción
de larga duración con observadores detallados adjuntos acumularán memoria
lentamente: adjúntalos durante una ventana de tiempo acotada y luego
retíralos.

## Antipatrones {#anti-patterns}

- **Dejar observadores detallados activados en producción de forma predeterminada.**
  Son herramientas de diagnóstico, no un requisito en tiempo de ejecución.
- **Usar datos de introspección para tomar decisiones en tiempo de ejecución.** El grafo
  y los datos de los observadores están pensados para *diagnóstico humano*, no para
  que el código los lea. Si tu aplicación necesita conocer su propio grafo de DI
  en tiempo de ejecución, probablemente hayas reinventado la configuración en una
  peor forma.

→ Volver a [Descripción general de DI](./overview.md).
