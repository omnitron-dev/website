---
sidebar_position: 15
id: "fr/omnitron/mcp"
slug: "/fr/docs/omnitron/mcp"
title: "MCP + Base de connaissances"
description: "Intégration d'agents IA via le Model Context Protocol — base de connaissances et outils de gestion."
locale: "fr"
canonicalId: "omnitron/mcp"
canonicalSha256: "9ae9bdbb8291a087"
---

# MCP + base de connaissances {#mcp-knowledge-base}

Omnitron embarque un serveur Model Context Protocol qui expose
**deux surfaces** aux agents IA (Claude, assistants d'IDE, bots CI,
agents de revue de code) :

1. **Base de connaissances** — recherche sémantique et plein texte dans toute la
   base de code, ainsi qu'un accès structuré aux surfaces d'API, aux modules,
   aux modèles et aux pièges connus.
2. **Plan de gestion** — applications, infrastructure, surveillance, secrets,
   sauvegardes, déploiements et pipelines via le catalogue d'outils MCP implémenté. Les opérations réservées à la CLI restent exclusivement accessibles via la CLI.

Vérifié par rapport à `apps/omnitron/src/mcp/` et
`apps/omnitron/src/commands/kb.ts`.

Le serveur de gestion stdio actuel se connecte via le socket Unix administratif du propriétaire du démon. Il convient uniquement à un hôte d'agent local de confiance. Filtrer les outils visibles dans cet hôte ne constitue pas une délégation côté serveur. Consultez [Agents et opérations déléguées](./agents.md) avant d'intégrer un agent dans une Console multi-utilisateurs.

## Démarrer le serveur {#starting-the-server}

```bash
omnitron kb mcp
```

C'est tout. Le serveur s'exécute sur stdio (le format filaire MCP) et
continue de tourner jusqu'à ce que le client ferme le flux. La configuration
de l'hôte de l'agent le raccorde généralement ainsi :

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

La configuration exacte varie selon l'hôte (Claude Desktop, extensions d'IDE,
agents personnalisés).

## Ce que voit l'agent {#what-the-agent-sees}

Deux surfaces, enregistrées conditionnellement selon ce qui est disponible :

| Groupe d'outils | Prérequis | En cas d'indisponibilité |
| ---------- | -------- | ---------------- |
| `kb.*` | Base de connaissances indexée (`omnitron kb index`) | « Exécutez d'abord `omnitron kb index` » |
| `apps.*` | Démon en cours d'exécution | « Exécutez `omnitron up` pour démarrer le démon » |
| `infra.*` | Démon en cours d'exécution | (idem) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Démon en cours d'exécution | (idem) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Démon en cours d'exécution | (idem) |

Lorsqu'une dépendance est indisponible, les noms d'outils correspondants restent visibles en tant que stubs **UNAVAILABLE**. L'appel de l'un d'eux renvoie une erreur expliquant comment démarrer le démon ou indexer la base de connaissances. Les données manquantes ne sont pas présentées comme un résultat vide réussi.

## Outils de la base de connaissances {#kb-tools}

| Outil | Objectif |
| ---- | ------- |
| `kb.query` | Recherche hybride sémantique et plein texte dans les connaissances du code. Questions ouvertes. |
| `kb.get_api` | Surface d'API d'une classe / interface / d'un type — signatures, décorateurs, membres, héritage |
| `kb.get_module` | Informations sur un module : vue d'ensemble, spécifications, dépendances, dépendants, pièges |
| `kb.repo_map` | Carte d'architecture compressée (2 à 5 K jetons). **Commencez ici pour vous orienter.** |
| `kb.get_pattern` | Un modèle de développement nommé avec son code |
| `kb.list_patterns` | Tous les modèles disponibles |
| `kb.get_gotchas` | Pièges connus et avertissements critiques (indispensable avant de modifier du code inconnu) |
| `kb.search_symbols` | Rechercher des classes / interfaces / types par nom ou par genre |
| `kb.dependencies` | Graphe de dépendances d'un module — dépendances requises et dépendants |
| `kb.index` | Déclencher une réindexation (incrémentale ou complète) depuis l'agent |
| `kb.status` | État de santé de l'index, nombre d'entrées, horodatage de la dernière indexation |

Les agents commencent généralement par `kb.repo_map` (s'orienter), puis
`kb.query` (trouver), puis `kb.get_api` (vérifier la signature) avant
d'apporter des modifications.

## Outils de gestion — applications {#management-tools--apps}

| Outil | Effet |
| ---- | ------ |
| `apps.list` | Inventaire des applications gérées |
| `apps.start` | Démarrer une application par son nom |
| `apps.stop` | Arrêter une application (arrêt propre + option de forçage) |
| `apps.restart` | Arrêt + démarrage |
| `apps.status` | Vue d'ensemble à l'échelle du démon |
| `apps.logs` | Suivre les journaux (lignes + niveau + grep) |
| `apps.scale` | Redimensionner le pool explicite `process` dans `name` à `count` instances jusqu'au redémarrage |
| `apps.inspect` | Diagnostics approfondis pour une application |

`apps.scale` exige les trois champs : `name`, `process` et un entier positif
`count`. Il ne modifie qu'un pool déclaré existant ; les applications classiques et
les singletons sont refusés. Le champ `ProcessInfoDto.processes` renvoyé contient la taille observée du
pool sélectionné. La configuration reste inchangée, un redémarrage restaure sa
taille initiale et la mise à l'échelle automatique peut ensuite l'ajuster. Le propriétaire
actuel doit prendre en charge `processPoolResize@1` ; une mise à jour du backend seul ne met pas à niveau
ce propriétaire. Si le résultat d'un RPC est inconnu, inspectez le processus avant de réessayer.

## Outils de gestion — infrastructure {#management-tools--infra}

| Outil | Effet |
| ---- | ------ |
| `infra.status` | État complet de l'infrastructure : conteneurs, images, ports, santé |
| `infra.containers` | Inventaire des conteneurs gérés |
| `infra.connection` | Hôte / port / identifiants résolus pour un service logique |
| `infra.start` / `infra.stop` | Démarrer ou arrêter un conteneur géré |
| `infra.logs` | Suivre les journaux d'un conteneur |
| `infra.log_stats` | Compteurs d'ingestion de journaux (stockés, abandonnés, mis en tampon) |

> Il n'existe ni `infra.psql` ni `infra.redis`. Tous deux figuraient ici
> et tous deux appelaient des RPC qui n'existent pas ; aucun service
> n'exécute d'instruction SQL arbitraire ni de commande Redis, et en ajouter
> un accessible à toute entité avec laquelle l'agent communique relève d'une décision
> d'opérateur plutôt que d'une lacune à combler. Utilisez `omnitron infra psql` sur
> l'hôte, où le rayon d'impact se limite à la personne qui saisit la commande.
>
> Le provisionnement (`infra.up` / `infra.down`) est également réservé à la CLI :
> il démarre et arrête les conteneurs d'une pile entière, ce qui n'est pas
> quelque chose à confier par défaut à un agent.

## Outils de gestion — surveillance {#management-tools--monitoring}

| Outil | Effet |
| ---- | ------ |
| `monitoring.snapshot` | Métriques bornées, résumé des alertes et preuves de perte d'ingestion ; les sources partielles sont explicites |
| `metrics.series` | Noms explicites d'applications/métriques et fenêtre historique bornée |
| `alerts.active` | Lire jusqu'à 100 alertes actives sans les acquitter |
| `health.check` | Sondes actives pour une application, ou pour toute la plateforme lorsque `app` est omis |
| `metrics.get` | Instantané agrégé des métriques |
| `metrics.app` | Métriques par application |
| `logs.query` | Journaux stockés. Le filtre plein texte est `search` ; pagination avec `limit` / `offset` |
| `logs.tail` | Les entrées les plus récentes, de la plus ancienne à la plus récente — interroger périodiquement pour un quasi-temps réel |
| `logs.stats` | Comptes exacts des enregistrements stockés ; peut parcourir une archive volumineuse, évitez donc les interrogations fréquentes |

## Outils de gestion — plan de contrôle {#management-tools--control-plane}

| Outil | Effet |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Cycle de vie des piles |
| `project.list` / `project.scan` / `project.apps` | Registre des projets |
| `secret.list` / `secret.get` / `secret.set` | Gestion des secrets |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Sauvegarde de base de données |
| `deploy.history` | Historique conservé des anciennes opérations d'application ; déployez via `stack.start` avec un `release` explicite |
| `fleet.status` / `fleet.summary` | Nœuds et comptages de la flotte |
| `k8s.pods` / `k8s.scale` | Pods Kubernetes et mise à l'échelle |
| `pipeline.list` / `pipeline.run` / `pipeline.status` | Automatisation Xec administrateur ; l'exécution exige `expectedRevision` issu de la définition révisée |

Ne sont pas proposés, et délibérément : `stack.create` (la création d'une pile se fait via
`omnitron stack create`, et une erreur à ce niveau laisse l'infrastructure en plan),
`deploy.build`, `cluster.status`,
`fleet.health`, ainsi que les deux outils `webapp.*` — la console est
gérée par une commande CLI qui exécute Docker en local, sans aucun
service derrière.

Utilisez la réponse `tools/list` enregistrée comme catalogue actif. Elle dépend des services du démon et de la base de connaissances disponibles pour ce processus. Les gestionnaires typés appellent des méthodes RPC existantes plutôt que de supposer que chaque commande CLI dispose d'un point de terminaison de service.

Consultez [preuves de surveillance bornées](./observability.md#bounded-queries-and-agent-evidence) et [automatisation Xec](./automation.md) pour les limites, les autorisations et le comportement d'annulation.

## Cycle de vie de l'index de la base de connaissances {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

L'index se trouve dans `~/.omnitron/kb.db` (SurrealKV). Schéma :

- **Symboles** — classes, interfaces, types, fonctions, énumérations
- **Modules** — paquets avec vue d'ensemble, dépendances, pièges
- **Modèles** — recettes de développement canoniques
- **Pièges** — écueils connus par module
- **Docs** — documentation Markdown détaillée indexée avec les symboles

La recherche hybride combine :
- Plein texte BM25 sur les noms et la documentation
- Plongements sémantiques (lorsqu'ils sont disponibles) pour les requêtes de type « question ouverte »

Les deux index sont mis à jour lors de `omnitron kb index`.

## Stratégie d'indexation pour un monorepo {#indexing-strategy-for-a-monorepo}

La réindexation est incrémentale par défaut (avec mise en cache du manifeste), de sorte qu'un
simple `omnitron kb index` après une série de modifications reste peu coûteux — intégrez-le
à un hook pre-commit ou exécutez-le manuellement lorsque vous avez modifié
des surfaces publiques. Pour les lectures en CI / production :

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

La réindexation complète est idempotente et bornée — généralement quelques minutes
même sur de grandes bases de code.

La variable d'environnement `OMNITRON_ROOT` sélectionne la racine indexée (`cwd` par défaut).
Utile lors de l'exécution du serveur MCP depuis l'extérieur du répertoire du projet.

## Création d'outils (étendre MCP) {#tool-authoring-extend-mcp}

Les outils résident sous `apps/omnitron/src/mcp/tool-groups/`. Chaque
groupe exporte une fabrique :

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

Enregistrez-le dans la commande `kb mcp` (`apps/omnitron/src/commands/kb.ts`) :

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

L'interface de définition d'outil est `IMcpToolDef` (dans
`apps/omnitron/src/mcp/types.ts`) ; les fabriques de groupes existantes
(`createKbTools`, `createAppsTools`, …) prennent toutes le client/service concerné
sous un type souple `any`. Les gestionnaires renvoient un objet brut
ou une chaîne — `McpBridge` le sérialise avec `JSON.stringify` et l'enveloppe
dans l'enveloppe `{ content: [...] }` ; ne construisez pas cette enveloppe
vous-même ou vous obtiendrez un double encodage.

Le champ `description` est **ce que lit l'agent pour décider
d'appeler ou non l'outil**. Soyez précis.

## Bonnes pratiques pour les outils appelables par un agent {#best-practices-for-agent-callable-tools}

- **Opérations atomiques.** Un outil, un résultat — ne regroupez pas
  « déployer + mettre à l'échelle + redémarrer » dans un seul outil.
- **Idempotents dans la mesure du possible.** Les agents réessaient lors d'échecs
  transitoires ; les outils non idempotents provoquent des bogues de double exécution.
- **Schémas d'entrée stricts.** Schéma JSON avec contraintes `required` et
  `enum` — réduit les modes de défaillance de l'agent.
- **Erreurs descriptives.** Lorsqu'un outil échoue, renvoyez un message clair
  afin que l'agent puisse se rétablir (par ex. : « Application introuvable.
  Disponibles : api, worker, scheduler. »).
- **Modèle lecture-puis-écriture.** Exposez un `list` / `status` pour
  chaque `do` — les agents vérifient avant d'agir.
- **Limitez les effets de bord dangereux.** Les outils qui détruisent des données
  (`infra.down --volumes`, `backup.restore`) doivent exiger des drapeaux
  de confirmation explicites.

## Modèle d'authentification {#auth-model}

Le serveur MCP **hérite de la confiance du socket Unix local**. La
commande `kb mcp` ne prend aucun drapeau de connexion — elle construit toujours un
client de démon local (`createDaemonClient()`) qui dialogue avec
`~/.omnitron/daemon.sock`. Si le processus de l'agent peut atteindre ce
socket, il s'exécute en tant qu'administrateur (même modèle que la CLI). Un autre
processus exécuté sous un autre utilisateur OS → autre démon →
autre portée.

> **Il n'existe aucun transport MCP distant/TCP à ce jour.** `kb mcp` ne dispose
> d'aucune option `--daemon-url` ni `--token` ; le serveur ne peut pas cibler un
> démon distant. Pour piloter un hôte distant, exécutez le serveur MCP **sur
> cet hôte** (via une session SSH ou à l'intérieur de son conteneur) afin qu'il
> atteigne le socket local à cet endroit, et restreignez les accès OS de l'agent
> en conséquence.

Adaptez les pouvoirs de l'agent à sa portée attendue. Comme l'accès par socket local
équivaut à un accès administrateur, le contrôle le plus fort réside dans *l'endroit*
où vous exécutez le serveur MCP et *le démon* de l'hôte qu'il peut atteindre.

## Workflows courants des agents {#common-agent-workflows}

### « Que fait X ? » {#what-does-x-do}

1. `kb.repo_map` → s'orienter
2. `kb.query "X"` → trouver les entrées pertinentes
3. `kb.get_api "X"` ou `kb.get_module "X"` → détails
4. L'agent répond à partir des résultats

### « La plateforme est-elle en bonne santé ? » {#is-the-platform-healthy}

1. `apps.status` → vue d'ensemble du démon
2. `health.check` → santé composite
3. `metrics.get` → agrégat CPU/mémoire
4. `apps.logs` → filtre des erreurs récentes
5. L'agent résume

### « Corriger ce déploiement en échec » {#fix-this-failing-deploy}

1. `deploy.status <runId>` → ce qui a échoué
2. `apps.logs <appName> --level error --grep deploy` → contexte
3. `kb.get_gotchas <appName>` → problèmes connus
4. `apps.inspect <appName>` → état en direct
5. L'agent propose un correctif ; l'opérateur confirme

### « Créer la structure d'une nouvelle application » {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → modèle canonique de démarrage
2. `kb.get_module "<related-app>"` → exemple similaire
3. L'agent génère les fichiers ; l'opérateur relit

## Coût et latence {#cost-and-latency}

- **Les appels d'outils** vers le démon sont quasiment gratuits (RPC
  sur socket Unix).
- **Les requêtes KB** avec recherche sémantique chargent des modèles
  d'embeddings — un démarrage à froid ajoute 1 à 2 s ; les requêtes
  suivantes prennent moins d'une seconde.
- **Le serveur MCP lui-même** est léger (~50 à 100 Mo en mémoire
  résidente).

Exécutez-le comme un compagnon persistant de votre session d'agent ; le
redémarrer à chaque prompt ajoute une latence perceptible.

## Anti-patrons {#anti-patterns}

- **Exécuter le serveur MCP à proximité d'un socket de démon de
  production** sans précaution. L'accès par socket local confère des
  droits d'administration — gardez le serveur sur des hôtes de
  développement ou de préproduction, ou soumettez les outils
  destructeurs à la confirmation de l'opérateur, car il n'existe pas à
  ce jour de limitation de portée des rôles par jeton pour la surface
  MCP.
- **Ignorer `kb index`** en CI avant une revue de code basée sur MCP.
  Une base de connaissances obsolète amène les agents à se tromper
  avec aplomb.
- **Des outils qui effectuent plusieurs actions de manière atomique.**
  L'agent ne peut pas relancer des succès partiels ; le démon se
  retrouve avec un état à moitié appliqué.
- **Des outils qui modifient l'état sans le lister au préalable.** Les
  agents travaillent mieux lorsqu'ils peuvent observer l'état courant
  avant d'agir.
- **Des outils génériques « exécuter SQL » / « exécuter une
  commande ».** Large rayon d'impact, difficiles à auditer, difficiles à
  utiliser correctement par l'agent. Les outils ciblés et spécifiques au
  domaine l'emportent.

## Voir aussi {#see-also}

- [CLI / Base de connaissances](./cli.md#knowledge-base-mcp)
- [Configuration](./configuration.md) — configuration du démon
- [Démon / Flux d'authentification](./daemon.md#auth-flow) — modèle de confiance par socket Unix local
- [Bonnes pratiques](./best-practices.md)
