---
sidebar_position: 1
id: "fr/omnitron/overview"
slug: "/fr/docs/omnitron/overview"
title: "Vue d’ensemble des opérations"
description: "Utilisez le superviseur pour exécuter des projets, gérer des nœuds, automatiser des tâches et restaurer des applications sur une infrastructure que vous contrôlez."
locale: "fr"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# Exploiter Omnitron {#operating-with-omnitron}

Le superviseur d’Omnitron gère les projets, les processus, les versions et l’infrastructure sur les machines que vous contrôlez. Sa CLI, sa Console et ses intégrations d’agents utilisent le même plan de contrôle. Une application Titan peut également s’exécuter directement sous Node.js. [Responsabilités du runtime et du superviseur](../foundations/titan-vs-omnitron.md)

En mode résident, le backend, le propriétaire et le gardien ont des responsabilités distinctes. L’[architecture illustrée](./architecture.md) suit une commande à travers ces composants, explique les champs d’exécution de la Console et montre comment les nœuds forment une flotte privée. Le [guide sur la propriété des données](../foundations/privacy.md) décrit les limites des données.

Le [registre autorise les lectures publiques](../getting-started/package-registry.md#access). Pour une installation globale, passez explicitement le registre.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Si vous avez déjà un contrôleur en cours d’exécution, commencez par des [vérifications d’état en lecture seule](./cli.md#check-a-running-node). Sur une nouvelle installation, examinez sa configuration avant d’exécuter `omnitron up`. Le démarrage du démon peut également lancer les stacks configurées.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Lorsque la [console web](./console.md) est en cours d’exécution, utilisez `omnitron webapp open` pour l’ouvrir. Pour suivre les nouvelles entrées de journal, ajoutez `--follow` à la commande des journaux.

## Ce que vous obtenez {#what-you-get}

| Couche | Responsabilité |
| ------ | -------------- |
| **CLI** | Un point d’entrée `omnitron` unique pour les applications, les stacks, les déploiements, l’infrastructure, les diagnostics et les mises à jour du backend. |
| **Démon** | Plan de contrôle Netron typé avec état local persistant. Le mode couplé gère directement les applications ; le mode résident les conserve dans un propriétaire indépendant. |
| **Orchestrateur** | Pipeline de lancement par application : compilation TS / chargement de module / fork de processus / câblage de l’injection de dépendances / démarrage du cycle de vie / surveillance de fichiers en développement |
| **Arborescence de processus** | Un processus OS par `IProcessEntry` déclaré ; ≥ 1 instance par processus ; redémarrage automatique avec temporisation exponentielle |
| **Services** | RPC du démon protégés par rôle pour l’authentification, le déploiement, l’inventaire de la flotte, les secrets, l’infrastructure et les diagnostics. La disponibilité dépend du rôle du démon. |
| **Agent Studio** | Connectez des adaptateurs à un salon de projet, assignez des tâches et conservez des notes partagées. [Travailler avec une équipe](./studio.md#team-room) |
| **Flows** | Prévisualisez les événements, examinez une révision de graphe et inspectez ses livraisons. [Créer un moniteur d’espace disque](./flows.md#disk-space) |
| **Webapp** | Console monopage React + Vite — même surface RPC ; située dans `apps/omnitron/webapp/` |
| **Infrastructure** | Provisionne Postgres / Redis / compatible S3 / des conteneurs personnalisés via Docker (dev) ou des hooks bare-metal (prod) |
| **MCP** | Surface Model Context Protocol intégrée — permet aux agents (assistants d’IDE, bots CI) de lire l’état et de déclencher des opérations |

## Quand utiliser Omnitron {#when-you-reach-for-omnitron}

- **Exécuter un projet.** Enregistrez un dépôt, choisissez ses applications et déclarez une stack pour chaque environnement. [Projets et stacks](./projects.md)
- **Gérer un nœud ou une flotte.** Suivez une commande de cycle de vie à travers le backend et le propriétaire, puis inspectez l’hôte qui l’a réellement exécutée. [Architecture des nœuds](./architecture.md)
- **Déléguer ou automatiser des tâches.** Confiez à une équipe projet une tâche délimitée dans [Studio](./studio.md#team-room), ou connectez un événement d’hôte à un [flow](./flows.md) explicitement vérifié.
- **Analyser une défaillance.** [Tracez un avertissement de santé dans la Console](./console.md#read-a-warning) et comparez l’application à ses observations les plus récentes. [Diagnostics opérationnels](./diagnostics.md)

## Le modèle mental {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

Le diagramme illustre le **mode résident** : le propriétaire conserve les applications tandis que le gardien remplace le backend. En mode couplé par défaut, le backend gère également le cycle de vie des applications. Passer du mode couplé au mode résident nécessite un redémarrage initial des applications ; les passages de relais ultérieurs entre backends compatibles peuvent préserver ces processus. Voir [remplacement du backend](./backend-handoff.md).

Les appels CLI ordinaires sont des clients RPC éphémères. Les commandes de suivi et de surveillance maintiennent leur connexion ou leur boucle d’interrogation aussi longtemps que l’opérateur en a besoin.

## Arborescence du système de fichiers {#filesystem-layout}

Par défaut, Omnitron stocke ses fichiers du plan de contrôle dans `~/.omnitron/`.
`OMNITRON_HOME` permet de sélectionner un autre répertoire d’instance. Voici une vue partielle de cette arborescence :

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket de gestion privé
- `daemon.pid` — Identité du processus backend
- `data/`
  - `daemon-state.db` — Registres, coffre-fort de secrets chiffré (`state_kv`), intention d’exécution et état persistant
  - `application-logs.sqlite` — Journal de livraison des logs applicatifs
  - `backend-logs.sqlite` — Journal de livraison des logs du backend
- `runtime/`
  - `releases/` — Runtimes backend vérifiés et installés
- `execution/` — Fichiers de contrôle du propriétaire résident et du gardien
- `secrets.enc` — Ancien fichier d’importation unique des secrets (migré dans `daemon-state.db` et supprimé au premier chargement)
- `logs/`
  - `omnitron.log` — Journal du backend
  - `omnitron.error.log` — Erreurs du backend
- `projects/` — État des projets et des stacks, y compris les archives de journaux applicatifs
- `backups/` — Dumps de bases de données et archives de ressources capturées
:::

Le magasin d’état actuel repose sur SQLite ; `state.json` sert uniquement de source d’importation pour les anciennes installations. Les sauvegardes utilisent `backups/` sous le répertoire `OMNITRON_HOME` sélectionné ; il n’existe pas de paramètre distinct pour le répertoire de sauvegarde. Les builds de projet, les volumes de conteneurs et les définitions de services natifs ont leurs propres emplacements. Le [guide d’observabilité](./observability.md#putting-it-together--what-the-daemon-stores) distingue le stockage de requêtes des journaux de livraison et des archives de logs.

## Points de terminaison par défaut {#default-endpoints}

| Plan | Point de terminaison | Rôle |
| ---- | -------------------- | ---- |
| Gestion | `unix://~/.omnitron/daemon.sock` (mode `0o600`, propriétaire uniquement) | CLI ↔ démon — service `OmnitronDaemon` + le reste des services intégrés |
| TCP | `tcp://127.0.0.1:9700` par défaut | RPC du démon authentifié ; configurez l’adresse d’écoute pour l’accès à distance |
| Console | `http://localhost:9800` par défaut | Interface navigateur ; les points de terminaison de publication et du backend suivent la passerelle configurée |

Le socket Unix constitue la **frontière de confiance** — les permissions de fichier réservées au propriétaire rendent l’authentification des appels CLI locaux implicite. TCP et HTTP requièrent un JWT.

## Un fichier `omnitron.config.ts` minimal {#a-minimal-omnitronconfigts}

L’unique fichier de configuration à la racine du dépôt :

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

Le fichier `bootstrap.ts` de chaque application exporte un appel à `defineSystem(...)` qui déclare les **processus** (un processus OS par `IProcessEntry`).

## Comment une application démarre {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'running', pid: 1234, ... }
```

Chaque `IProcessEntry` déclaré dans `defineSystem(...)` devient exactement un fork (ou un pool lorsque `instances > 1`). Le processus enfant importe **uniquement** le fichier de ce module — sans recharger l’ensemble du bootstrap — afin que les dépendances restent isolées par processus.

## Multi-projet / multi-stack {#multi-project--multi-stack}

Un **projet** possède une ou plusieurs **stacks**. Chaque stack sélectionne la configuration applicative, l’infrastructure et le placement pour un environnement :

| Projet | Stack | Applications |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Les commandes liées aux stacks (`omnitron stack status <project> <stack>`) opèrent sur cette stack. Les environnements peuvent partager un nœud ou cibler différents nœuds ; ils restent des configurations du même projet. Voir [projets et stacks](./projects.md) pour le placement et les commandes de cycle de vie.

## Observabilité intégrée {#built-in-observability}

Le superviseur capture l’état et la sortie des processus. Les signaux supplémentaires dépendent de l’instrumentation de l’application et des collecteurs configurés :

| Signal | Emplacement |
| ------ | ----------- |
| Sortie applicative et journaux structurés | Capture durable et fichiers par application avec rotation ; voir [journaux](./observability.md#logs) |
| Métriques par processus | agrégées par le démon, exposées via RPC + format texte Prometheus |
| Sondes de santé | Vérifications fournies par l’application et sondes de disponibilité déclarées |
| Suivi des plantages | Nombre de redémarrages, dernière erreur, état de temporisation |
| Traces distribuées | Traçage applicatif configuré et collecteurs |

La CLI et l’application web lisent toutes deux ces données via le démon — il n’y a aucun agent de métriques distinct à déployer.

## Application web (Console Omnitron) {#webapp-omnitron-console}

La console est une SPA React + Vite + MUI située dans `apps/omnitron/webapp/` qui communique avec le démon via l’intégration `@omnitron-dev/netron-react` et le client navigateur. Elle vous offre :

- Une vue projet + stack avec des cartes d’état par application
- Des flux de journaux en direct avec filtrage
- Des graphiques de métriques (CPU / RSS / latence de la boucle d’événements / latence RPC)
- Les sondes de santé et l’historique des redémarrages
- L’inventaire d’infrastructure (conteneurs Docker)
- Un éditeur de secrets (connecté au coffre chiffré du démon)
- Une vue de flotte sur l’ensemble des démons distants

Le paquet publié inclut les ressources de la Console. `omnitron webapp start` réconcilie la passerelle de service ; `omnitron webapp open` ouvre l’adresse configurée. `omnitron webapp build` est destiné à un checkout des sources. Pour le développement, exécutez `pnpm dev` dans `apps/omnitron/webapp/` pour lancer un serveur de développement Vite avec HMR.

→ Référence complète de l’application web : [console](./console.md).

## Compatibilité {#compatibility}

| Composant | Prérequis |
| --------- | --------- |
| Node.js | Utilisez un runtime pris en charge de la [référence de compatibilité](../reference/compatibility.md) ; les dépendances natives sont qualifiées pour le Node et l’OS cibles |
| OS | macOS, Linux. Windows fonctionne pour la CLI + les commandes hors superviseur ; le démon suppose des sockets Unix |
| Docker | Requis pour les commandes `infra` (provisionnement de Postgres / Redis / etc.) |
| Bun / Deno | Les applications peuvent s’exécuter individuellement sur Bun/Deno, mais le démon attend Node |

## Pour aller plus loin {#where-to-go-next}

- **Exploration de l’architecture :** [Architecture](./architecture.md) — chaque composant, chaque plan, chaque flux de données.
- **Référence CLI :** [CLI](./cli.md) — chaque commande, chaque option.
- **Fonctionnement interne du démon :** [Démon](./daemon.md) — PID, magasin d’état, planificateur, cycle de vie.
- **Orchestrateur :** [Orchestrateur](./orchestrator.md) — bootstrap, surveillance de fichiers, résolveur de dépendances.
- **Services RPC :** [Référence des services](./services-reference.md) — tous les services intégrés et leurs méthodes.
- **Interface de la Console :** [Console](./console.md).
