---
sidebar_position: 9
id: "fr/titan/di/devtools"
slug: "/fr/docs/titan/di/devtools"
title: "Outils de développement"
description: "Inspectez le conteneur à l'exécution — graphe de dépendances, performances et instantanés d'état."
locale: "fr"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Introspection du conteneur {#container-introspection}

> **Historique.** Un débogueur expérimental `DevToolsServer` / `DevToolsPlugin` (doté de son propre protocole réseau) résidait autrefois dans `src/nexus/devtools.ts`. Il n'avait aucun consommateur et a été **supprimé** (NX-5) ; `NEXUS_FEATURES.DEVTOOLS` vaut `false`. Il n'existe pas de sous-chemin `@omnitron-dev/titan/nexus/devtools`. Ce qui a subsisté — et ce que documente cette page — est l'exportation du graphe de dépendances ainsi que le système d'observateurs de cycle de vie, tous deux fournis depuis le point d'entrée principal `@omnitron-dev/titan/nexus`.

Vous pouvez toujours introspecter un conteneur en cours d'exécution : quels fournisseurs sont enregistrés, quoi dépend de quoi, combien de temps prennent les résolutions et à quoi ressemble le graphe en mémoire.

## Deux éléments que vous pouvez inspecter {#two-things-you-can-inspect}

1. **Le graphe de dépendances** — `Container.exportGraph()` retourne le graphe des fournisseurs et dépendances, exploitable aux formats DOT, Mermaid ou JSON.
2. **Les événements de cycle de vie** — le système d'observateurs expose les temps de résolution, la mémoire et une piste d'audit.

## Le graphe de dépendances — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Le conteneur expose directement `exportGraph(options?)`. Il parcourt les enregistrements du conteneur et retourne un objet `DependencyGraph` stable (défini dans `src/nexus/dependency-graph.ts`) :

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

Cette même exportation alimente `omnitron inspect <app> --graph`. Les trois formateurs (`exportToDot` / `exportToMermaid` / `exportToJson`) sont exportés depuis le point d'entrée nexus, vous permettant de générer le graphe avec Graphviz, Mermaid ou de rediriger le JSON où vous le souhaitez.

## Observateurs {#observers}

Les outils d'inspection reposent sur le système d'observation du cycle de vie de Nexus. Trois observateurs intégrés sont fournis dans `nexus/lifecycle.ts` :

| Observateur           | Rôle                                                      |
| --------------------- | --------------------------------------------------------- |
| `AuditObserver`       | Auditer chaque événement de cycle de vie des fournisseurs |
| `MemoryObserver`      | Suivre la croissance mémoire par fournisseur              |
| `PerformanceObserver` | Suivre les temps de résolution                            |

Attachez les observateurs via `LifecycleManager` :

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

Les événements de résolution sont `BeforeResolve` (`'resolve:before'`), `AfterResolve` (`'resolve:after'`) et `ResolveFailed` (`'resolve:failed'`) — consultez la carte complète `LifecycleEvent` dans `src/nexus/lifecycle.ts` pour les événements liés au conteneur, aux instances, aux modules, au cache, aux portées et aux middlewares.

## Recommandations pour la production {#production-guidance}

N'activez les observateurs que :

- Lors du diagnostic d'un problème spécifique (démarrage lent, suspicion de fuite mémoire, résolution inexpliquée).
- Dans un environnement maîtrisé disposant d'une marge de ressources suffisante.
- Pour une durée limitée, puis désactivez-les.

Les observateurs ajoutent un traitement à chaque résolution et conservent les données d'événements ; le surcoût n'est donc pas nul. Les processus de production de longue durée dotés d'observateurs verbeux accumuleront lentement de la mémoire — attachez-les pour une fenêtre bornée, puis retirez-les.

## Anti-modèles {#anti-patterns}

- **Laisser des observateurs verbeux activés par défaut en production.** Il s'agit d'outils de diagnostic, pas d'une exigence d'exécution.
- **Utiliser les données d'introspection pour piloter des décisions à l'exécution.** Le graphe et les données d'observateurs sont destinés aux *humains qui diagnostiquent*, pas à être lus par le code. Si votre application a besoin de connaître son propre graphe d'injection de dépendances à l'exécution, vous avez probablement réinventé la configuration sous une forme dégradée.

→ Retour à [Présentation de l'injection de dépendances](./overview.md).
