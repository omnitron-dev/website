---
sidebar_position: 15
id: "fr/omnitron/mcp"
slug: "/fr/docs/omnitron/mcp"
title: "MCP + Base de connaissances"
description: "Intégration d’agents IA via le Model Context Protocol — base de connaissances et outils de gestion."
locale: "fr"
canonicalId: "omnitron/mcp"
canonicalSha256: "7a96ace1f055a34c"
---

# MCP + base de connaissances {#mcp-knowledge-base}

Omnitron fournit un serveur Model Context Protocol qui expose
**deux surfaces** aux agents IA (Claude, assistants d'IDE, bots CI,
agents de revue de code) :

1. **Base de connaissances** — recherche sémantique et plein texte dans
   la base de code, ainsi qu'un accès structuré aux surfaces d'API, modules,
   modèles et pièges connus.
2. **Plan de gestion** — applications, infrastructure, surveillance, secrets,
   sauvegardes, déploiements et pipelines via le catalogue d'outils MCP implémenté. Les opérations propres à la CLI restent propres à la CLI.

Vérifié par rapport à `apps/omnitron/src/mcp/` et
`apps/omnitron/src/commands/kb.ts`.

Le serveur de gestion stdio actuel se connecte via le socket Unix d'administration du propriétaire du démon. Il convient uniquement à un hôte d'agent local de confiance. Le filtrage des outils visibles dans cet hôte ne constitue pas une délégation côté serveur. Consultez [Agents et opérations déléguées](./agents.md) avant d'intégrer un agent dans une Console multi-utilisateurs.

## Démarrer le serveur {#starting-the-server}

```bash
omnitron kb mcp
```

C'est tout. Le serveur s'exécute sur stdio (le format de transport MCP) et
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

Deux surfaces, enregistrées de manière conditionnelle selon ce qui est disponible :

| Groupe d'outils | Prérequis | Lorsque indisponible |
| --------------- | --------- | -------------------- |
| `kb.*` | KB indexée (`omnitron kb index`) | « Exécutez d'abord `omnitron kb index` » |
| `apps.*` | Démon en cours d'exécution | « Exécutez `omnitron up` pour démarrer le démon » |
| `infra.*` | Démon en cours d'exécution | (identique) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Démon en cours d'exécution | (identique) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Démon en cours d'exécution | (identique) |

Lorsqu'une dépendance est indisponible, les noms d'outils correspondants restent visibles sous forme de stubs **UNAVAILABLE**. L'appel de l'un d'eux renvoie une erreur expliquant comment démarrer le démon ou indexer la base de connaissances. Les données manquantes ne sont pas présentées comme un résultat vide réussi.

## Outils de la base de connaissances {#kb-tools}

| Outil | Objectif |
| ----- | -------- |
| `kb.query` | Recherche hybride sémantique + plein texte dans les connaissances du code. Questions ouvertes. |
| `kb.get_api` | Surface d'API d'une classe / interface / type — signatures, décorateurs, membres, héritage |
| `kb.get_module` | Informations sur un module : vue d'ensemble, spécifications, dépendances, dépendants, pièges |
| `kb.repo_map` | Carte d'architecture compressée (2 à 5 K jetons). **Commencez ici pour vous orienter.** |
| `kb.get_pattern` | Un modèle de développement nommé avec du code |
| `kb.list_patterns` | Tous les modèles disponibles |
| `kb.get_gotchas` | Pièges connus et avertissements critiques (essentiel avant de modifier du code peu familier) |
| `kb.search_symbols` | Rechercher des classes / interfaces / types par nom ou par genre |
| `kb.dependencies` | Graphe de dépendances d'un module — dépendances sortantes + dépendants |
| `kb.index` | Déclencher une réindexation (incrémentale ou complète) depuis l'agent |
| `kb.status` | État de santé de l'index et compteurs d'entrées |

Les agents commencent généralement par `kb.repo_map` (s'orienter), puis
`kb.query` (trouver), puis `kb.get_api` (vérifier la signature) avant
d'apporter des modifications.

## Outils de gestion — applications {#management-tools--apps}

| Outil | Effet |
| ----- | ----- |
| `apps.list` | Inventaire des applications gérées |
| `apps.start` | Démarrer une application par nom |
| `apps.stop` | Arrêter une application (arrêt progressif + option forcée) |
| `apps.restart` | Arrêter + démarrer |
| `apps.status` | Vue d'ensemble à l'échelle du démon |
| `apps.logs` | Suivre les derniers journaux (lignes + niveau + grep) |
| `apps.scale` | Redimensionner le pool explicite `process` dans `name` à `count` instances jusqu'au redémarrage |
| `apps.inspect` | Diagnostics approfondis pour une application |

`apps.scale` requiert les trois champs : `name`, `process` et un entier positif
`count`. Il modifie uniquement un pool déclaré existant ; les applications classiques et
les singletons refusent l'opération. Le `ProcessInfoDto.processes` renvoyé contient la taille
observée du pool sélectionné. La configuration reste inchangée, un redémarrage restaure sa
taille initiale et la mise à l'échelle automatique peut l'ajuster par la suite. Le propriétaire actuel
doit prendre en charge `processPoolResize@1` ; une mise à jour limitée au backend ne met pas à niveau
ce propriétaire. Si le résultat d'un RPC est inconnu, inspectez le processus avant de réessayer.

## Outils de gestion — infrastructure {#management-tools--infra}

| Outil | Effet |
| ----- | ----- |
| `infra.status` | État complet de l'infrastructure : conteneurs, images, ports, santé |
| `infra.containers` | Inventaire des conteneurs gérés |
| `infra.connection` | Hôte / port / identifiants résolus pour un service logique |
| `infra.start` / `infra.stop` | Démarrer ou arrêter un conteneur géré |
| `infra.logs` | Suivre les journaux d'un conteneur |
| `infra.log_stats` | Compteurs d'ingestion des journaux (stockés, ignorés, mis en tampon) |

> Il n'existe ni `infra.psql` ni `infra.redis`. Tous deux étaient listés ici
> et tous deux appelaient des RPC qui n'existent pas ; il n'y a aucun service qui
> exécute une instruction SQL ou une commande Redis arbitraire, et en ajouter
> un accessible par quiconque communique avec l'agent est une décision relevant d'un
> opérateur plutôt qu'une lacune à combler. Utilisez `omnitron infra psql` sur
> l'hôte, où le rayon d'impact est limité à la personne qui saisit la commande.
>
> Le provisionnement (`infra.up` / `infra.down`) est également réservé à la CLI :
> il démarre et arrête des conteneurs pour une pile entière, ce qui n'est pas
> quelque chose à confier à un agent par défaut.

## Outils de gestion — surveillance {#management-tools--monitoring}

| Outil | Effet |
| ----- | ----- |
| `monitoring.snapshot` | Métriques bornées, résumé des alertes et preuves de perte d'ingestion ; les sources partielles sont explicites |
| `metrics.series` | Noms explicites d'applications/métriques et fenêtre historique bornée |
| `alerts.active` | Lire jusqu'à 100 alertes actives sans les acquitter |
| `health.check` | Sondes actives pour une application, ou pour toute la plateforme lorsque `app` est omis |
| `metrics.get` | Instantané des métriques agrégées |
| `metrics.app` | Métriques par application |
| `logs.query` | Journaux stockés. Le filtre plein texte est `search` ; paginez avec `limit` / `offset` |
| `logs.tail` | Les entrées les plus récentes, de la plus ancienne à la plus récente — interrogez périodiquement pour du quasi temps réel |
| `logs.stats` | Comptes exacts des enregistrements stockés ; peut parcourir une archive volumineuse, évitez donc les interrogations fréquentes |

## Outils de gestion — plan de contrôle {#management-tools--control-plane}

| Outil | Effet |
| ----- | ----- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Cycle de vie des piles |
| `project.list` / `project.scan` / `project.apps` | Registre des projets |
| `secret.list` / `secret.get` / `secret.set` | Gestion des secrets |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Sauvegarde de base de données |
| `deploy.history` | Enregistrements conservés d'anciennes opérations applicatives ; déployez via `stack.start` avec un `release` explicite |
| `fleet.status` / `fleet.summary` | Nœuds et compteurs de flotte |
| `k8s.pods` / `k8s.scale` | Pods Kubernetes + mise à l'échelle |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automatisation Xec administrateur ; `pipeline.run` et `pipeline.prepare` requièrent `expectedRevision` issu de la définition examinée |

Non proposés, et délibérément : `stack.create` (la création de pile passe par
`omnitron stack create`, et une erreur à ce niveau laisse une infrastructure
bloquée), `deploy.build`, `cluster.status`,
`fleet.health` et les deux outils `webapp.*` — la console est
gérée par une commande CLI qui exécute Docker localement, sans
service derrière elle.

Utilisez la réponse `tools/list` enregistrée comme catalogue actif. Elle dépend des services démon et KB disponibles pour ce processus. Les gestionnaires typés appellent des méthodes RPC existantes plutôt que de supposer que chaque commande CLI dispose d'un point de terminaison de service.

Consultez [preuves de surveillance bornées](./observability.md#bounded-queries-and-agent-evidence) et [automatisation Xec](./automation.md) pour les limites, l'autorité et le comportement d'annulation.

## Cycle de vie de l'index KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

L'index se trouve dans `~/.omnitron/kb.db` (SurrealKV). Schéma :

- **Symbols** — classes, interfaces, types, fonctions, énumérations
- **Modules** — paquets avec vue d'ensemble, dépendances, pièges
- **Patterns** — recettes de développement canoniques
- **Gotchas** — pièges connus par module
- **Docs** — documentation Markdown détaillée indexée avec les symboles

La recherche hybride combine :
- Plein texte BM25 sur les noms + docs
- Plongements sémantiques (lorsque disponibles) pour les requêtes de type « question ouverte »

Les deux index sont mis à jour lors de `omnitron kb index`.

## Stratégie d'indexation pour un monorepo {#indexing-strategy-for-a-monorepo}

La réindexation est incrémentale par défaut (mise en cache par manifeste), donc un
simple `omnitron kb index` après une série de modifications est peu coûteux — intégrez-le
dans un hook pre-commit ou exécutez-le manuellement lorsque vous avez modifié des
surfaces publiques. Pour les lectures CI / production :

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

La réindexation complète est idempotente et bornée — généralement quelques minutes
même sur de grandes bases de code.

La variable d'environnement `OMNITRON_ROOT` sélectionne la racine indexée (`cwd` par défaut).
Utile lorsque vous exécutez le serveur MCP en dehors du répertoire du
projet.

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

Enregistrez-la dans la commande `kb mcp` (`apps/omnitron/src/commands/kb.ts`) :

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

L'interface de définition d'outil est `IMcpToolDef` (dans
`apps/omnitron/src/mcp/types.ts`) ; les fabriques de groupes existantes
(`createKbTools`, `createAppsTools`, …) prennent toutes le client ou le service
concerné sous forme d'un `any` faiblement typé. Les gestionnaires renvoient un objet
ou une chaîne brute — `McpBridge` le sérialise avec `JSON.stringify` et l'enveloppe
dans l'enveloppe `{ content: [...] }` ; ne construisez pas cette enveloppe
vous-même ou vous obtiendrez un double encodage.

Le champ `description` est **ce que l'agent lit pour décider
s'il doit appeler l'outil**. Soyez précis.

## Bonnes pratiques pour les outils appelables par un agent {#best-practices-for-agent-callable-tools}

- **Opérations atomiques.** Un outil, un résultat — ne regroupez pas
  « deploy + scale + restart » dans un seul outil.
- **Idempotents autant que possible.** Les agents réessaient en cas d'échecs
  transitoires ; des outils non idempotents provoquent des bogues de double exécution.
- **Schémas d'entrée stricts.** Schéma JSON avec contraintes `required` et
  `enum` — réduit les modes d'échec de l'agent.
- **Erreurs descriptives.** Lorsqu'un outil échoue, renvoyez un message
  clair afin que l'agent puisse se rétablir (par ex., « App not found.
  Available: api, worker, scheduler. »).
- **Modèle lecture-puis-écriture.** Exposez un `list` / `status` pour
  chaque `do` — les agents vérifient avant d'agir.
- **Limitez les effets de bord dangereux.** Les outils qui modifient ou écrasent
  des données persistantes (`backup.restore`, `stack.stop`) doivent exiger
  des indicateurs de confirmation explicites ou des condensats examinés.

## Modèle d'authentification {#auth-model}

Le serveur MCP **hérite de la confiance du socket Unix local**. La
commande `kb mcp` ne prend aucun indicateur de connexion — elle construit toujours un
client de démon local (`createDaemonClient()`) qui communique avec
`~/.omnitron/daemon.sock`. Si le processus de l'agent peut atteindre ce
socket, il s'exécute en tant qu'administrateur (même modèle que la CLI). Un autre
processus exécuté sous un autre utilisateur OS → autre démon →
portée différente.

> **Il n'existe actuellement aucun transport MCP distant/TCP.** `kb mcp` n'a aucune
> option `--daemon-url` ou `--token` ; le serveur ne peut pas pointer vers un
> démon distant. Pour piloter un hôte distant, exécutez le serveur MCP **sur
> cet hôte** (via une session SSH ou à l'intérieur de son conteneur) afin qu'il
> atteigne le socket local à cet endroit, et limitez l'accès de l'agent au niveau OS
> en conséquence.

Adaptez le pouvoir de l'agent à la portée attendue. Comme l'accès au socket local
équivaut effectivement aux droits administrateur, le contrôle le plus fort reste *l'endroit où*
vous exécutez le serveur MCP et *le démon de quel hôte* il peut atteindre.

## Workflows courants des agents {#common-agent-workflows}

### « Que fait X ? » {#what-does-x-do}

1. `kb.repo_map` → s'orienter
2. `kb.query "X"` → trouver les entrées pertinentes
3. `kb.get_api "X"` ou `kb.get_module "X"` → obtenir les détails
4. L'agent répond à partir des résultats

### « La plateforme est-elle saine ? » {#is-the-platform-healthy}

1. `apps.status` → vue d'ensemble du démon
2. `health.check` → état de santé composite
3. `metrics.get` → agrégat CPU/mémoire
4. `apps.logs` → filtrage des erreurs récentes
5. L'agent résume

### « Corriger ce déploiement en échec » {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (et `stack.status` pour l'état de la pile en direct) → ce qui a échoué
2. `apps.logs <appName> --level error --grep deploy` → contexte
3. `kb.get_gotchas <appName>` → problèmes connus
4. `apps.inspect <appName>` → état en direct
5. L'agent propose un correctif ; l'opérateur confirme

### « Générer la structure d'une nouvelle application » {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → structure canonique
2. `kb.get_module "<related-app>"` → exemple similaire
3. L'agent génère les fichiers ; l'opérateur relit

## Coût et latence {#cost-and-latency}

- Les **appels d'outils** vers le démon sont quasiment gratuits (RPC
  sur socket Unix).
- Les **requêtes KB** avec recherche sémantique chargent des modèles d'embedding —
  le démarrage à froid ajoute 1 à 2 s ; les requêtes suivantes prennent moins d'une seconde.
- **Le serveur MCP lui-même** est léger (~50 à 100 Mo en mémoire résidente).

Exécutez-le comme un compagnon persistant de votre session d'agent ;
le redémarrer à chaque prompt ajoute une latence perceptible.

## Anti-patterns {#anti-patterns}

- **Exécuter le serveur MCP à côté d'un socket de démon de production**
  sans précaution. L'accès par socket local donne les droits d'administrateur — conservez le
  serveur sur des hôtes de développement ou de préproduction, ou protégez les outils destructifs derrière
  une confirmation de l'opérateur, car il n'existe pas encore de cloisonnement des rôles par jeton
  pour la surface MCP.
- **Ignorer `kb index`** en CI avant une revue de code basée sur MCP.
  Une base de connaissances obsolète rend les agents sûrs d'eux tout en ayant tort.
- **Des outils qui effectuent plusieurs actions de manière atomique.** L'agent
  ne peut pas relancer les succès partiels ; le démon se retrouve dans
  un état à moitié appliqué.
- **Des outils qui modifient sans lister au préalable.** Les agents travaillent mieux
  lorsqu'ils peuvent voir l'état actuel avant d'agir.
- **Des outils génériques « exécuter SQL » / « exécuter une commande ».** Rayon
  d'impact large, difficile à auditer, difficile à utiliser correctement pour l'agent.
  Des outils ciblés et spécifiques au domaine l'emportent.

## Voir aussi {#see-also}

- [CLI / Base de connaissances](./cli.md#knowledge-base-mcp)
- [Configuration](./configuration.md) — configuration du démon
- [Démon / Flux d'authentification](./daemon.md#auth-flow) — modèle de confiance par socket Unix local
- [Bonnes pratiques](./best-practices.md)
