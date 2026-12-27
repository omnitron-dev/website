---
sidebar_position: 9
id: "it/titan/di/devtools"
slug: "/it/docs/titan/di/devtools"
title: "Strumenti di sviluppo (DevTools)"
description: "Ispeziona il container a runtime — grafo delle dipendenze, prestazioni e snapshot dello stato."
locale: "it"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Introspezione del container {#container-introspection}

> **Storia.** Un debugger sperimentale `DevToolsServer` / `DevToolsPlugin` (con un proprio protocollo wire) risiedeva un tempo in `src/nexus/devtools.ts`. Non aveva alcun consumatore ed è stato **rimosso** (NX-5); `NEXUS_FEATURES.DEVTOOLS` è `false`. Non esiste alcun subpath `@omnitron-dev/titan/nexus/devtools`. Ciò che è sopravvissuto — e ciò che questa pagina documenta — è l'esportazione del grafo delle dipendenze insieme al sistema di osservazione del ciclo di vita, entrambi esportati dal barrel principale `@omnitron-dev/titan/nexus`.

Puoi comunque ispezionare un container in esecuzione: quali provider sono registrati, cosa dipende da cosa, quanto tempo richiedono le risoluzioni e com'è strutturato il grafo in memoria.

## Due cose che puoi ispezionare {#two-things-you-can-inspect}

1. **Il grafo delle dipendenze** — `Container.exportGraph()` restituisce il grafo di provider e dipendenze, renderizzabile in formato DOT, Mermaid o JSON.
2. **Eventi del ciclo di vita** — il sistema di observer espone i tempi di risoluzione, la memoria e un audit trail.

## Il grafo delle dipendenze — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Il container espone direttamente `exportGraph(options?)`. Attraversa le registrazioni del container e restituisce un `DependencyGraph` stabile (definito in `src/nexus/dependency-graph.ts`):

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

La stessa esportazione alimenta `omnitron inspect <app> --graph`. I tre formattatori (`exportToDot` / `exportToMermaid` / `exportToJson`) sono esportati dal barrel nexus, quindi puoi renderizzare il grafo con Graphviz, Mermaid o inviare il JSON tramite pipe ovunque.

## Gli observer {#observers}

I DevTools si basano sul sistema di osservazione del ciclo di vita di Nexus. Tre observer integrati sono inclusi in `nexus/lifecycle.ts`:

| Observer              | Scopo                                              |
| --------------------- | -------------------------------------------------- |
| `AuditObserver`       | Traccia ogni evento del ciclo di vita dei provider |
| `MemoryObserver`      | Monitora la crescita della memoria per provider    |
| `PerformanceObserver` | Monitora i tempi di risoluzione                    |

Collega gli observer tramite `LifecycleManager`:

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

Gli eventi di risoluzione sono `BeforeResolve` (`'resolve:before'`), `AfterResolve` (`'resolve:after'`) e `ResolveFailed` (`'resolve:failed'`) — consulta la mappa completa `LifecycleEvent` in `src/nexus/lifecycle.ts` per gli eventi di container, istanza, modulo, cache, scope e middleware.

## Linee guida per la produzione {#production-guidance}

Abilita gli observer solo quando:

- Stai diagnosticando un problema specifico (avvio lento, sospetto memory leak, risoluzione anomala).
- Esegui in un ambiente controllato con margine di risorse aggiuntivo.
- Per un periodo limitato, poi disabilitali.

Gli observer aggiungono lavoro per ogni risoluzione e trattengono i dati degli eventi, quindi il sovraccarico non è nullo. Processi di produzione di lunga durata con observer verbosi collegati accumuleranno lentamente memoria: collegali per una finestra temporale limitata, poi rimuovili.

## Anti-pattern {#anti-patterns}

- **Lasciare attivi gli observer verbosi in produzione per impostazione predefinita.** Sono strumenti diagnostici, non un requisito di runtime.
- **Usare i dati di introspezione per guidare decisioni a runtime.** Il grafo e i dati degli observer sono pensati per *la diagnosi da parte di esseri umani*, non per essere letti dal codice. Se la tua applicazione ha bisogno di conoscere il proprio grafo di DI a runtime, probabilmente hai reinventato la configurazione in una forma peggiore.

→ Torna alla [Panoramica sulla DI](./overview.md).
