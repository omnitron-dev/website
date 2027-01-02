---
sidebar_position: 9
id: "it/titan/di/devtools"
slug: "/it/docs/titan/di/devtools"
title: "Strumenti di sviluppo (DevTools)"
description: "Ispeziona il container a runtime: grafo delle dipendenze, prestazioni e snapshot dello stato."
locale: "it"
canonicalId: "titan/di/devtools"
canonicalSha256: "b1704f496d94d44f"
---

# Introspezione del container {#container-introspection}

> **Storia.** Un debugger sperimentale `DevToolsServer` / `DevToolsPlugin`
> (con un proprio protocollo wire) risiedeva in precedenza in
> `src/nexus/devtools.ts`. Non aveva alcun consumer ed è stato **rimosso**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` è `false`. Non esiste un subpath
> `@omnitron-dev/titan/nexus/devtools`. Ciò che è rimasto — e ciò che
> questa pagina documenta — è l'esportazione del grafo delle dipendenze
> insieme al sistema di lifecycle observer, entrambi esportati dal barrel
> principale `@omnitron-dev/titan/nexus`.

Puoi comunque ispezionare un container in esecuzione: quali provider sono
registrati, cosa dipende da cosa, quanto tempo richiedono le risoluzioni
e com'è strutturato il grafo in memoria.

## Due cose che puoi ispezionare {#two-things-you-can-inspect}

1. **Il grafo delle dipendenze** — `Container.exportGraph()` restituisce il
   grafo di provider e dipendenze, renderizzabile in formato DOT, Mermaid o JSON.
2. **Eventi del ciclo di vita** — il sistema di observer espone i tempi di
   risoluzione, l'uso di memoria e un audit trail.

## Il grafo delle dipendenze — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Il container espone direttamente `exportGraph(options?)`. Attraversa le
registrazioni del container e restituisce un `DependencyGraph` stabile
(definito in `src/nexus/dependency-graph.ts`):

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

La stessa esportazione alimenta `omnitron inspect <app> --graph`. I tre
formattatori (`exportToDot` / `exportToMermaid` / `exportToJson`) sono
esportati dal barrel di Nexus, quindi puoi renderizzare il grafo con
Graphviz, Mermaid o inviare il JSON tramite pipe ovunque.

## Observer {#observers}

I DevTools si basano sul sistema di osservazione del ciclo di vita di Nexus.
In `nexus/lifecycle.ts` sono inclusi tre observer integrati:

| Observer                | Scopo                                                        |
| ----------------------- | ------------------------------------------------------------ |
| `AuditObserver`         | Registra in audit ogni evento del ciclo di vita dei provider |
| `MemoryObserver`        | Monitora la crescita della memoria per provider              |
| `PerformanceObserver`   | Monitora i tempi di risoluzione                              |

Collega gli hook di risoluzione direttamente su un `Container` attivo con
`container.on(event, hook)` / `container.off(event, hook)`:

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

> **`LifecycleManager` è standalone:** Ogni `Container` possiede un
> `LifecycleManager` privato e non espone `getLifecycleManager()` né
> `addObserver()` nella `v0.4.48`. Istanziare un
> `new LifecycleManager()` standalone con `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` **non** riceverà automaticamente eventi da un
> `Container` esistente, a meno che non vi inoltri esplicitamente gli eventi
> da `container.on(...)`.

Gli eventi di risoluzione sono `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) e `ResolveFailed`
(`'resolve:failed'`) — consulta la mappa completa `LifecycleEvent` in
`src/nexus/lifecycle.ts` per gli eventi relativi a container, istanza,
modulo, cache, scope e middleware.

## Linee guida per la produzione {#production-guidance}

Abilita gli observer solo quando:

- Stai diagnosticando un problema specifico (avvio lento, sospetto leak,
  risoluzione anomala).
- Operi in un ambiente controllato con margine di risorse aggiuntivo.
- Per un periodo limitato, per poi disabilitarli.

Gli observer aggiungono lavoro a ogni risoluzione e trattengono i dati degli
eventi, quindi l'overhead non è nullo. Processi di produzione di lunga durata
con observer verbosi collegati accumuleranno lentamente memoria: collegali per
una finestra temporale limitata, poi rimuovili.

## Anti-pattern {#anti-patterns}

- **Lasciare attivi gli observer verbosi in produzione per impostazione predefinita.**
  Sono strumenti diagnostici, non un requisito di runtime.
- **Usare i dati di introspezione per guidare decisioni a runtime.** Il grafo
  e i dati degli observer servono a *persone che effettuano diagnostica*, non
  al codice che li legge. Se la tua applicazione ha bisogno di conoscere il
  proprio grafo DI a runtime, probabilmente hai reinventato la configurazione
  in una forma peggiore.

→ Torna alla [Panoramica della DI](./overview.md).
