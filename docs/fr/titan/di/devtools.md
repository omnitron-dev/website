---
sidebar_position: 9
id: "fr/titan/di/devtools"
slug: "/fr/docs/titan/di/devtools"
title: "Outils de développement"
description: "Inspectez le conteneur à l'exécution : graphe de dépendances, performances et instantanés d'état."
locale: "fr"
canonicalId: "titan/di/devtools"
canonicalSha256: "6e492726af153a58"
---

# Introspection du conteneur {#container-introspection}

> **Historique.** Un débogueur expérimental `DevToolsServer` / `DevToolsPlugin`
> (doté de son propre protocole filaire) résidait autrefois dans
> `src/nexus/devtools.ts`. N'ayant aucun consommateur, il a été **supprimé**
> (NX-5) ; `NEXUS_FEATURES.DEVTOOLS` vaut `false`. Le sous-chemin
> `@omnitron-dev/titan/nexus/devtools` n'existe pas. Ce qui a subsisté — et
> ce que documente cette page — est l'exportation du graphe de dépendances ainsi que le
> système d'observateurs de cycle de vie, tous deux fournis depuis le point d'entrée principal
> `@omnitron-dev/titan/nexus`.

Vous pouvez toujours introspecter un conteneur en cours d'exécution : quels fournisseurs sont
enregistrés, qui dépend de quoi, combien de temps prennent les résolutions et à quoi ressemble le
graphe en mémoire.

## Deux éléments à inspecter {#two-things-you-can-inspect}

1. **Le graphe de dépendances** — `Container.exportGraph()` retourne le
   graphe des fournisseurs et des dépendances, pouvant être généré aux formats DOT, Mermaid ou JSON.
2. **Les événements de cycle de vie** — le système d'observateurs expose les temps de
   résolution, l'utilisation mémoire et une piste d'audit.

## Le graphe de dépendances — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Le conteneur expose directement `exportGraph(options?)`. Cette méthode parcourt les
enregistrements du conteneur et retourne un objet `DependencyGraph` stable
(défini dans `src/nexus/dependency-graph.ts`) :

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

Cette même exportation alimente la commande `omnitron inspect <app> --graph`. Les trois
formateurs (`exportToDot` / `exportToMermaid` / `exportToJson`) sont
exportés depuis le point d'entrée nexus, ce qui vous permet de générer le rendu du graphe avec
Graphviz, Mermaid, ou de rediriger le JSON où vous le souhaitez.

## Observateurs {#observers}

Les outils de développement s'appuient sur le système d'observation du cycle de vie de Nexus. Trois
observateurs intégrés sont fournis dans `nexus/lifecycle.ts` :

| Observateur             | Rôle                                                      |
| ----------------------- | --------------------------------------------------------- |
| `AuditObserver`         | Auditer chaque événement de cycle de vie d'un fournisseur |
| `MemoryObserver`        | Suivre la croissance mémoire par fournisseur              |
| `PerformanceObserver`   | Suivre les temps de résolution                            |

Attachez des hooks de résolution directement sur un `Container` actif avec
`container.on(event, hook)` / `container.off(event, hook)` (ou
`container.addLifecycleHook(...)`) :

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

> **`LifecycleManager` est autonome :** Chaque `Container` possède un
> `LifecycleManager` privé et n'expose ni `getLifecycleManager()` ni
> `addObserver()` dans la version `v0.4.46`. Construire un
> `new LifecycleManager()` autonome avec `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` ne recevra **pas** automatiquement les événements d'un
> `Container` existant, à moins de lui transférer explicitement les événements depuis `container.on(...)`.

Les événements de résolution sont `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) et `ResolveFailed`
(`'resolve:failed'`) — consultez la table complète `LifecycleEvent` dans
`src/nexus/lifecycle.ts` pour les événements liés au conteneur, aux instances, aux modules, au cache,
aux portées et aux middlewares.

## Recommandations pour la production {#production-guidance}

N'activez les observateurs que dans les cas suivants :

- Lors du diagnostic d'un problème précis (démarrage lent, suspicion de fuite mémoire,
  résolution inexpliquée).
- Dans un environnement contrôlé disposant d'une marge de ressources suffisante.
- Pour une durée limitée, puis désactivez-les.

Les observateurs ajoutent un traitement à chaque résolution et conservent les données des événements ;
leur surcoût n'est donc pas nul. Des processus de production de longue durée avec des observateurs
verbeux attachés accumuleront lentement de la mémoire — attachez-les pour une
fenêtre temporelle limitée, puis retirez-les.

## Anti-patrons {#anti-patterns}

- **Laisser des observateurs verbeux activés par défaut en production.**
  Il s'agit d'outils de diagnostic, pas d'une exigence d'exécution.
- **Utiliser les données d'introspection pour piloter des décisions à l'exécution.** Le graphe
  et les données des observateurs sont destinés au *diagnostic humain*, et non à être lus par du code.
  Si votre application a besoin de connaître son propre graphe d'injection de dépendances à l'exécution,
  vous avez probablement réinventé la configuration sous une forme moins adaptée.

→ Retour à la [Vue d'ensemble de l'injection de dépendances](./overview.md).
