---
sidebar_position: 15
id: "fr/omnitron/mcp"
slug: "/fr/docs/omnitron/mcp"
title: "MCP + Base de connaissances"
description: "Intégration d'agents IA via le protocole Model Context Protocol — base de connaissances et outils de gestion."
locale: "fr"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + base de connaissances {#mcp-knowledge-base}

Omnitron intègre un serveur Model Context Protocol qui expose
**deux surfaces** aux agents IA (Claude, assistants d'IDE, bots CI,
agents de revue de code) :

1. **Base de connaissances** — recherche sémantique et plein texte dans la
   base de code, ainsi qu'un accès structuré aux surfaces d'API, aux modules,
   aux patrons et aux pièges connus.
2. **Plan de gestion** — applications, infrastructure, supervision, secrets,
   sauvegardes, déploiements et pipelines via le catalogue d'outils MCP implémentés. Les opérations réservées à la CLI restent accessibles uniquement en CLI.

Vérifié par rapport à `apps/omnitron/src/mcp/` et
`apps/omnitron/src/commands/kb.ts`.

Le serveur de gestion stdio actuel se connecte via le socket Unix administratif du propriétaire du démon. Il convient uniquement à un hôte d'agent local de confiance. Filtrer les outils visibles sur cet hôte ne constitue pas une délégation côté serveur. Consultez [Agents et opérations déléguées](./agents.md) avant d'intégrer un agent dans une Console multi-utilisateur.

## Démarrer le serveur {#starting-the-server}

```bash
omnitron kb mcp
```

C'est tout. Le serveur s'exécute sur stdio (le format filaire MCP) et
reste actif jusqu'à ce que le client ferme le flux. La configuration de l'hôte
de l'agent le branche généralement ainsi :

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

| Groupe d'outils | Prérequis | Lorsque indisponible |
| --------------- | --------- | -------------------- |
| `kb.*` | Base de connaissances indexée (`omnitron kb index`) | « Exécutez d'abord `omnitron kb index` » |
| `apps.*` | Démon en cours d'exécution | « Exécutez `omnitron up` pour démarrer le démon » |
| `infra.*` | Démon en cours d'exécution | (identique) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Démon en cours d'exécution | (identique) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Démon en cours d'exécution | (identique) |

Lorsqu'une dépendance est indisponible, les noms d'outils correspondants restent visibles en tant que bouchons **UNAVAILABLE**. Appeler l'un d'eux renvoie une erreur expliquant comment démarrer le démon ou indexer la base de connaissances. Les données manquantes ne sont pas présentées comme un résultat vide réussi.

## Outils de la base de connaissances {#kb-tools}

| Outil | Rôle |
| ----- | ---- |
| `kb.query` | Recherche hybride sémantique + plein texte sur la connaissance du code. Questions ouvertes. |
| `kb.get_api` | Surface d'API d'une classe / interface / type — signatures, décorateurs, membres, héritage |
| `kb.get_module` | Informations sur un module : vue d'ensemble, spécifications, dépendances, dépendants, pièges connus |
| `kb.repo_map` | Carte d'architecture compressée (2 à 5 K jetons). **Commencez ici pour vous orienter.** |
| `kb.get_pattern` | Un patron de développement nommé avec son code |
| `kb.list_patterns` | Tous les patrons disponibles |
| `kb.get_gotchas` | Pièges connus et avertissements critiques (essentiel avant de modifier du code peu familier) |
| `kb.search_symbols` | Recherche de classes / interfaces / types par nom ou par genre |
| `kb.dependencies` | Graphe de dépendances d'un module — dépendances sortantes + dépendants |
| `kb.index` | Déclencher une réindexation (incrémentielle ou complète) depuis l'agent |
| `kb.status` | État de santé de l'index et nombre d'entrées |

Les agents commencent généralement par `kb.repo_map` (s'orienter), puis
`kb.query` (trouver), puis `kb.get_api` (vérifier la signature) avant
d'effectuer des modifications.

## Outils de gestion — applications {#management-tools--apps}

| Outil | Effet |
| ----- | ----- |
| `apps.list` | Inventaire des applications gérées |
| `apps.start` | Démarrer une application par son nom |
| `apps.stop` | Arrêter une application (arrêt propre + arrêt forcé en option) |
| `apps.restart` | Arrêt + démarrage |
| `apps.status` | Vue d'ensemble au niveau du démon |
| `apps.logs` | Afficher les derniers journaux (lignes + niveau + grep) |
| `apps.scale` | Redimensionner le pool explicite `process` dans `name` à `count` instances jusqu'au redémarrage |
| `apps.inspect` | Diagnostics approfondis pour une application |

`apps.scale` requiert les trois champs : `name`, `process` et un entier positif
`count`. Il ne modifie qu'un pool déclaré existant ; les applications classiques et
les singletons le refusent. Le champ `ProcessInfoDto.processes` renvoyé contient
la taille observée du pool sélectionné. La configuration reste inchangée, un
redémarrage restaure sa taille initiale et la mise à l'échelle automatique peut
l'ajuster par la suite. Le propriétaire actuel doit prendre en charge
`processPoolResize@1` ; une mise à jour uniquement côté backend ne met pas ce
propriétaire à niveau. Si le résultat d'un RPC est inconnu, inspectez le processus avant de réessayer.

## Outils de gestion — infrastructure {#management-tools--infra}

| Outil | Effet |
| ----- | ----- |
| `infra.status` | État complet de l'infrastructure : conteneurs, images, ports, santé |
| `infra.containers` | Inventaire des conteneurs gérés |
| `infra.connection` | Hôte / port / identifiants résolus pour un service logique |
| `infra.start` / `infra.stop` | Démarrer ou arrêter un conteneur géré |
| `infra.logs` | Afficher les derniers journaux d'un conteneur |
| `infra.log_stats` | Compteurs d'ingestion de journaux (stockés, abandonnés, mis en tampon) |

> Il n'existe ni `infra.psql` ni `infra.redis`. Les deux étaient listés ici
> et appelaient tous deux des RPC qui n'existent pas ; il n'y a aucun service qui
> exécute une requête SQL ou une commande Redis arbitraire, et en ajouter
> un accessible à quiconque parle à l'agent est une décision qui revient à
> l'opérateur plutôt qu'une lacune à combler. Utilisez `omnitron infra psql` sur
> l'hôte, où le rayon d'impact se limite à la personne qui saisit la commande.
>
> Le provisionnement (`infra.up` / `infra.down`) est également réservé à la CLI :
> il démarre et arrête les conteneurs pour toute une pile, ce qui n'est pas
> quelque chose à confier par défaut à un agent.

## Outils de gestion — supervision {#management-tools--monitoring}

| Outil | Effet |
| ----- | ----- |
| `monitoring.snapshot` | Métriques bornées, résumé des alertes et preuves de perte d'ingestion ; les sources partielles sont explicites |
| `metrics.series` | Noms explicites d'applications/métriques et fenêtre historique bornée |
| `alerts.active` | Lire jusqu'à 100 alertes actives sans les acquitter |
| `health.check` | Sondes actives pour une application, ou pour l'ensemble de la plateforme lorsque `app` est omis |
| `metrics.get` | Instantané agrégé des métriques |
| `metrics.app` | Métriques par application |
| `logs.query` | Journaux stockés. Le filtre plein texte est `search` ; paginez avec `limit` / `offset` |
| `logs.tail` | Les entrées les plus récentes, de la plus ancienne à la plus récente — interrogez périodiquement pour un quasi-temps réel |
| `logs.stats` | Nombre exact d'enregistrements stockés ; peut parcourir une archive volumineuse, évitez donc les interrogations fréquentes |

## Outils de gestion — plan de contrôle {#management-tools--control-plane}

| Outil | Effet |
| ----- | ----- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Cycle de vie des piles |
| `project.list` / `project.scan` / `project.apps` | Registre des projets |
| `secret.list` / `secret.get` / `secret.set` | Gestion des secrets |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Sauvegarde de bases de données |
| `deploy.history` | Enregistrements historiques conservés des opérations sur les applications ; déployez via `stack.start` avec un `release` explicite |
| `fleet.status` / `fleet.summary` | Nœuds et compteurs de la flotte |
| `k8s.pods` / `k8s.scale` | Pods Kubernetes + mise à l'échelle |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automatisation Xec d'administration ; `pipeline.run` et `pipeline.prepare` requièrent `expectedRevision` issu de la définition examinée |

Ne sont pas proposés, et ce délibérément : `stack.create` (la création de pile passe par
`omnitron stack create`, et une erreur à ce niveau laisse l'infrastructure en
plan), `deploy.build`, `cluster.status`,
`fleet.health`, ainsi que les deux outils `webapp.*` — la console est
gérée par une commande CLI qui exécute Docker localement, sans aucun
service derrière.

Utilisez la réponse `tools/list` enregistrée comme catalogue actif. Elle dépend des services du démon et de la base de connaissances accessibles à ce processus. Les gestionnaires typés appellent des méthodes RPC existantes plutôt que de supposer que chaque commande CLI dispose d'un point d'accès de service.

Consultez [preuves de supervision bornées](./observability.md#bounded-queries-and-agent-evidence) et [automatisation Xec](./automation.md) pour les limites, l'autorité et le comportement d'annulation.

## Cycle de vie de l'index de la base de connaissances {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

L'index se trouve dans `~/.omnitron/kb.db` (SurrealKV). Schéma :

- **Symboles** — classes, interfaces, types, fonctions, énumérations
- **Modules** — paquets avec vue d'ensemble, dépendances, pièges connus
- **Patrons** — recettes de développement canoniques
- **Pièges connus** — écueils répertoriés par module
- **Documents** — fichiers Markdown longs indexés aux côtés des symboles

La recherche hybride combine :
- Le plein texte BM25 sur les noms + documents
- Les plongements vectoriels sémantiques (lorsqu'ils sont disponibles) pour les requêtes
  de type « question ouverte »

Les deux index sont mis à jour lors de `omnitron kb index`.

## Stratégie d'indexation pour un monorepo {#indexing-strategy-for-a-monorepo}

La réindexation est incrémentielle par défaut (mise en cache par manifeste), si bien qu'un
simple `omnitron kb index` après une série de modifications coûte peu — branchez-le
dans un hook pre-commit ou exécutez-le manuellement lorsque vous avez modifié des
surfaces publiques. Pour les lectures en CI / production :

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

La réindexation complète est idempotente et bornée — généralement quelques minutes,
même sur de grandes bases de code.

La variable d'environnement `OMNITRON_ROOT` choisit la racine indexée (`cwd` par défaut).
Utile lorsque vous exécutez le serveur MCP en dehors du répertoire du
projet.

## Création d'outils (étendre MCP) {#tool-authoring-extend-mcp}

Les outils résident sous `apps/omnitron/src/mcp/tool-groups/`. Chaque
groupe exporte une fabrique :

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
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
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

Enregistrez-le dans la commande `kb mcp` (`apps/omnitron/src/commands/kb.ts`) :

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

L'interface de définition d'outil est `IMcpToolDef` (dans
`apps/omnitron/src/mcp/types.ts`). Les fabriques de groupes d'outils du démon
(`createAppsTools`, `createInfraTools`, `createMonitoringTools`,
`createManagementTools`) prennent un `DaemonClient` typé et résolvent les services
RPC cibles via `await client.service<T>(serviceName)` (seul `createKbTools` prend
un `kbService: any` faiblement typé). Les gestionnaires renvoient un objet brut
ou une chaîne — `McpBridge` le sérialise avec `JSON.stringify` et l'enveloppe
dans `{ content: [...] }` ; ne construisez pas cette enveloppe
vous-même, sinon vous effectuerez un double encodage.

Le champ `description` est **ce que lit l'agent pour décider
s'il doit appeler l'outil**. Soyez précis.

## Bonnes pratiques pour les outils appelables par un agent {#best-practices-for-agent-callable-tools}

- **Opérations atomiques.** Un outil, un résultat — ne regroupez pas
  « déployer + mettre à l'échelle + redémarrer » dans un seul outil.
- **Idempotents autant que possible.** Les agents réessaient lors d'échecs
  transitoires ; les outils non idempotents provoquent des bogues de double exécution.
- **Schémas d'entrée stricts.** Schéma JSON avec contraintes `required` et
  `enum` — réduit les modes de défaillance de l'agent.
- **Erreurs descriptives.** Lorsqu'un outil échoue, renvoyez un message clair
  pour que l'agent puisse se rétablir (par exemple, « Application introuvable.
  Disponibles : api, worker, scheduler. »).
- **Modèle lecture-puis-écriture.** Exposez un `list` / `status` pour
  chaque `do` — les agents vérifient avant d'agir.
- **Encadrez les effets de bord dangereux.** Les outils qui modifient ou écrasent
  des données persistantes (`backup.restore`, `stack.stop`) doivent exiger
  des options de confirmation explicites ou des condensats vérifiés.

## Modèle d'authentification {#auth-model}

Le serveur MCP **hérite de la confiance du socket Unix local**. La
commande `kb mcp` ne prend aucune option de connexion — elle construit toujours un
client de démon local (`createDaemonClient()`) qui dialogue avec
`~/.omnitron/daemon.sock`. Si le processus de l'agent peut atteindre ce
socket, il s'exécute en tant qu'administrateur (même modèle que la CLI). Un autre
processus s'exécutant sous un autre utilisateur OS → autre démon →
autre périmètre.

> **Il n'existe actuellement aucun transport MCP distant/TCP.** `kb mcp` n'a pas
> d'option `--daemon-url` ni `--token` ; le serveur ne peut pas pointer vers un
> démon distant. Pour piloter un hôte distant, exécutez le serveur MCP **sur
> cet hôte** (via une session SSH ou à l'intérieur de son conteneur) afin qu'il
> atteigne le socket local sur place, et restreignez en conséquence l'accès de l'agent
> au niveau du système d'exploitation.

Adaptez les pouvoirs de l'agent à son périmètre attendu. Parce que l'accès par socket
local équivaut de fait à un accès administrateur, le contrôle le plus fort réside dans *l'endroit où*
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
4. `apps.logs` → filtre sur les erreurs récentes
5. L'agent synthétise

### « Corriger ce déploiement en échec » {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (et `stack.status` pour l'état de la stack en direct) → ce qui a échoué
2. `apps.logs <appName> --level error --grep deploy` → contexte
3. `kb.get_gotchas <appName>` → problèmes connus
4. `apps.inspect <appName>` → état en direct
5. L'agent propose un correctif ; l'opérateur confirme

### « Générer le squelette d'une nouvelle application » {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → squelette canonique
2. `kb.get_module "<related-app>"` → exemple similaire
3. L'agent génère les fichiers ; l'opérateur relit

## Coût et latence {#cost-and-latency}

- Les **appels d'outils** vers le démon sont pratiquement gratuits (RPC
  sur socket Unix).
- Les **requêtes KB** avec recherche sémantique chargent les modèles d'embedding —
  le démarrage à froid ajoute 1 à 2 s ; les requêtes suivantes prennent moins d'une seconde.
- **Le serveur MCP lui-même** est léger (~50-100 Mo en mémoire résidente).

Exécutez-le en tant que compagnon persistant de votre session d'agent ;
le redémarrer à chaque prompt ajoute une latence perceptible.

## Anti-patterns {#anti-patterns}

- **Exécuter le serveur MCP à côté d'un socket de démon de production**
  sans précaution. L'accès par socket local confère des droits d'administration — maintenez le
  serveur sur des hôtes de dev/staging, ou conditionnez les outils destructeurs à une
  confirmation de l'opérateur, car il n'existe actuellement aucune restriction de rôle par jeton
  pour la surface MCP.
- **Omettre `kb index`** en CI avant une revue de code basée sur MCP.
  Une base de connaissances obsolète rend les agents sûrs d'eux tout en ayant tort.
- **Des outils qui exécutent plusieurs actions de manière atomique.** L'agent
  ne peut pas relancer les succès partiels ; le démon se retrouve dans un
  état à moitié appliqué.
- **Des outils qui effectuent des mutations sans lister au préalable.** Les agents travaillent mieux
  lorsqu'ils peuvent observer l'état actuel avant d'agir.
- **Des outils génériques de type « exécuter du SQL » / « exécuter une commande ».** Rayon d'impact
  étendu, difficiles à auditer, difficiles à utiliser correctement pour l'agent.
  Les outils ciblés et spécifiques au domaine l'emportent.

## Voir aussi {#see-also}

- [CLI / Base de connaissances](./cli.md#knowledge-base-mcp)
- [Configuration](./configuration.md) — configuration du démon
- [Démon / Flux d'authentification](./daemon.md#auth-flow) — modèle de confiance par socket Unix local
- [Bonnes pratiques](./best-practices.md)
