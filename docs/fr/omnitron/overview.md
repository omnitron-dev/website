---
sidebar_position: 1
id: "fr/omnitron/overview"
slug: "/fr/docs/omnitron/overview"
title: "Vue d'ensemble des opérations"
description: "Utilisez le superviseur pour exécuter des projets, gérer des nœuds, automatiser des tâches et restaurer des applications sur l'infrastructure que vous contrôlez."
locale: "fr"
canonicalId: "omnitron/overview"
canonicalSha256: "17d6577235d123ec"
---

# Opérer avec Omnitron {#operating-with-omnitron}

Le superviseur d'Omnitron gère les projets, les processus, les versions et l'infrastructure sur les machines que vous contrôlez. Sa CLI, la Console et les intégrations d'agents utilisent le même plan de contrôle. Une application Titan peut également s'exécuter directement sous Node.js. [Responsabilités du runtime et du superviseur](../foundations/titan-vs-omnitron.md)

En mode résident, le backend, le propriétaire (*owner*) et le gardien (*guardian*) ont des rôles distincts. L'[architecture illustrée](./architecture.md) suit le cheminement d'une commande à travers eux, explique les champs d'exécution de la Console et montre comment les nœuds forment une flotte privée. Le [guide de propriété](../foundations/privacy.md) décrit les frontières des données.

Le [registre autorise les lectures publiques](../getting-started/package-registry.md#access). Pour une installation globale, spécifiez explicitement le registre.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Si vous disposez déjà d'un contrôleur en cours d'exécution, commencez par les [vérifications d'état en lecture seule](./cli.md#check-a-running-node). Lors d'une nouvelle installation, examinez sa configuration avant d'exécuter `omnitron up`. Le démarrage du démon peut également lancer les stacks configurées.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Lorsque la [console web](./console.md) est en cours d'exécution, utilisez `omnitron webapp open` pour l'ouvrir. Pour suivre les nouvelles entrées de journal en temps réel, ajoutez `--follow` à la commande de logs.

## Ce que vous obtenez {#what-you-get}

| Couche | Responsabilité |
| ------ | -------------- |
| **CLI** | Un point d'entrée `omnitron` unique pour les applications, les stacks, les déploiements, l'infrastructure, les diagnostics et les mises à jour du backend. |
| **Démon** | Plan de contrôle Netron typé avec état local persistant. Le mode couplé gère directement les applications ; le mode résident les confie à un propriétaire indépendant. |
| **Orchestrateur** | Pipeline de lancement par application : compilation TS / chargement des modules / fork du processus / câblage de l'injection de dépendances / démarrage du cycle de vie / surveillance des fichiers en dev |
| **Arborescence de processus** | Un processus OS par `IProcessEntry` déclaré ; ≥ 1 instance par processus ; redémarrage automatique avec backoff exponentiel |
| **Services** | RPC du démon protégé par rôles pour l'authentification, le déploiement, l'inventaire de la flotte, les secrets, l'infrastructure et les diagnostics. La disponibilité dépend du rôle du démon. |
| **Agent Studio** | Connectez des adaptateurs à un salon de projet, assignez des tâches et conservez des notes partagées. [Travailler en équipe](./studio.md#team-room) |
| **Flux** | Prévisualisez les événements, examinez une révision de graphe et inspectez ses livraisons. [Créer un moniteur d'espace disque](./flows.md#disk-space) |
| **Webapp** | Console monopage React + Vite — même surface RPC ; située dans `apps/omnitron/webapp/` |
| **Infrastructure** | Provisionne des conteneurs Postgres / Redis / compatibles S3 / personnalisés via Docker (dev) ou des hooks bare-metal (prod) |
| **MCP** | Surface Model Context Protocol intégrée — permet aux agents (assistants IDE, bots CI) de lire l'état et de déclencher des opérations |

## Quand faire appel à Omnitron {#when-you-reach-for-omnitron}

- **Exécuter un projet.** Enregistrez un dépôt, sélectionnez ses applications et déclarez une stack pour chaque environnement. [Projets et stacks](./projects.md)
- **Gérer un nœud ou une flotte.** Suivez une commande de cycle de vie à travers le backend et le propriétaire, puis inspectez l'hôte qui l'a effectivement exécutée. [Architecture des nœuds](./architecture.md)
- **Déléguer ou automatiser des tâches.** Confiez une tâche délimitée à une équipe de projet dans [Studio](./studio.md#team-room), ou connectez un événement hôte à un [flux](./flows.md) explicitement validé.
- **Analyser une défaillance.** [Suivez une alerte de santé dans la Console](./console.md#read-a-warning) et comparez l'application avec ses observations les plus récentes. [Diagnostics opérationnels](./diagnostics.md)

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

Le diagramme illustre le **mode résident** : le propriétaire conserve les applications pendant que le gardien remplace le backend. En mode couplé par défaut, le backend gère également le cycle de vie des applications. Le passage du mode couplé au mode résident nécessite un redémarrage initial des applications ; les passations de relais compatibles ultérieures du backend peuvent préserver ces processus. Consultez [remplacement du backend](./backend-handoff.md).

Les appels CLI ordinaires sont des clients RPC éphémères. Les commandes de suivi et de surveillance maintiennent leur connexion ou leur boucle d'interrogation aussi longtemps que l'opérateur en a besoin.

## Organisation du système de fichiers {#filesystem-layout}

Par défaut, Omnitron stocke les fichiers de son plan de contrôle dans `~/.omnitron/`.
`OMNITRON_HOME` permet de sélectionner un autre répertoire d'instance. Voici une vue partielle de cette arborescence :

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket de gestion privé
- `daemon.pid` — Identité du processus backend
- `data/`
  - `daemon-state.db` — Registres, coffre-fort de secrets chiffré (`state_kv`), intention d'exécution et état persisté
  - `application-logs.sqlite` — Journal de livraison des logs applicatifs
  - `backend-logs.sqlite` — Journal de livraison des logs du backend
- `runtime/`
  - `releases/` — Runtimes backend vérifiés et installés
- `execution/` — Fichiers de contrôle du propriétaire résident et du gardien
- `secrets.enc` — Ancien fichier d'importation unique des secrets (migré dans `daemon-state.db` et supprimé au premier chargement)
- `logs/`
  - `omnitron.log` — Journal du backend
  - `omnitron.error.log` — Erreurs du backend
- `projects/` — État des projets et des stacks, y compris les archives de logs applicatifs
- `backups/` — Dumps de bases de données et archives de ressources capturées
:::

Le magasin d'état actuel repose sur SQLite ; `state.json` sert uniquement de source d'importation pour les anciennes installations. Les sauvegardes utilisent `backups/` sous le répertoire `OMNITRON_HOME` sélectionné ; il n'existe pas de paramètre distinct pour le répertoire de sauvegarde. Les builds de projets, les volumes de conteneurs et les définitions de services natifs disposent de leurs propres emplacements. Le [guide d'observabilité](./observability.md#putting-it-together--what-the-daemon-stores) distingue le stockage dédié aux requêtes des journaux de livraison et des archives de logs.

## Points de terminaison par défaut {#default-endpoints}

| Plan | Point de terminaison | Rôle |
| ---- | -------------------- | ---- |
| Gestion | `unix://~/.omnitron/daemon.sock` (mode `0o600`, propriétaire uniquement) | CLI ↔ démon — service `OmnitronDaemon` + l'ensemble des autres services intégrés |
| TCP | `tcp://127.0.0.1:9700` par défaut | RPC authentifié du démon ; configurez l'adresse de liaison pour un accès distant |
| Console | `http://localhost:9800` par défaut | Interface navigateur ; les points de terminaison de publication et du backend suivent la passerelle configurée |

Le socket Unix constitue la **frontière de confiance** : les permissions de fichier limitées au propriétaire rendent l'authentification implicite pour les appels CLI locaux. TCP et HTTP requièrent un JWT.

## Un fichier `omnitron.config.ts` minimal {#a-minimal-omnitronconfigts}

L'unique fichier de configuration à la racine du dépôt :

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

Le fichier `bootstrap.ts` de chaque application exporte un appel `defineSystem(...)` qui déclare les **processus** (un processus OS par `IProcessEntry`).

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
  D-->>Op: { status: 'online', pid: 1234, ... }
```

Chaque `IProcessEntry` déclaré dans `defineSystem(...)` devient exactement un fork (ou un pool lorsque `instances > 1`). Le processus enfant importe **uniquement** le fichier de ce module — sans rechargement complet du bootstrap — afin que les dépendances restent isolées par processus.

## Multi-projets / multi-stacks {#multi-project--multi-stack}

Un **projet** possède une ou plusieurs **stacks**. Chaque stack sélectionne la configuration applicative, l'infrastructure et le placement pour un environnement :

| Projet | Stack | Applications |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Les commandes sensibles aux stacks (`omnitron stack status <project> <stack>`) opèrent sur cette stack. Les environnements peuvent partager un nœud ou cibler différents nœuds ; ils demeurent des configurations du même projet. Consultez [projets et stacks](./projects.md) pour les commandes de placement et de cycle de vie.

## Observabilité intégrée {#built-in-observability}

Le superviseur capture l'état et les sorties des processus. Les signaux supplémentaires dépendent de l'instrumentation de l'application et des collecteurs configurés :

| Signal | Emplacement |
| ------ | ----------- |
| Sortie applicative et logs structurés | Capture durable et fichiers par application avec rotation ; voir [logs](./observability.md#logs) |
| Métriques par processus | Agrégées par le démon, exposées via RPC + format texte Prometheus |
| Sondes de santé | Contrôles fournis par l'application et sondes de disponibilité (*readiness*) déclarées |
| Suivi des plantages | Nombre de redémarrages, dernière erreur, état du backoff |
| Traces distribuées | Traçage applicatif et collecteurs configurés |

La CLI et la webapp lisent ces informations via le démon — il n'y a aucun agent de métriques distinct à déployer.

## Interface web (Omnitron Console) {#webapp-omnitron-console}

La console est une SPA React + Vite + MUI située dans `apps/omnitron/webapp/` qui communique avec le démon via l'intégration `@omnitron-dev/netron-react` et le client navigateur. Elle vous offre :

- Vue projet + stack avec des cartes d'état par application
- Flux de logs en direct avec filtrage
- Graphiques de métriques (CPU / RSS / latence de la boucle d'événements / latence RPC)
- Sondes de santé et historique des redémarrages
- Inventaire d'infrastructure (conteneurs Docker)
- Éditeur de secrets (connecté au coffre-fort chiffré du démon)
- Vue de la flotte à travers les démons distants

Le paquet publié inclut les ressources de la Console. `omnitron webapp start` réconcilie la passerelle de diffusion ; `omnitron webapp open` ouvre l'adresse configurée. `omnitron webapp build` est destiné à un checkout des sources. Pour le développement, exécutez `pnpm dev` dans `apps/omnitron/webapp/` pour lancer un serveur de développement Vite avec HMR.

→ Référence complète de la webapp : [console](./console.md).

## Compatibilité {#compatibility}

| Composant | Prérequis |
| --------- | --------- |
| Node.js | Utilisez un runtime pris en charge de la [référence de compatibilité](../reference/compatibility.md) ; les dépendances natives sont qualifiées pour la version de Node et le système d'exploitation cibles |
| OS | macOS, Linux. Windows fonctionne pour la CLI et les commandes hors superviseur ; le démon suppose l'usage de sockets Unix |
| Docker | Requis pour les commandes `infra` (provisionnement de Postgres / Redis / etc.) |
| Bun / Deno | Les applications peuvent s'exécuter individuellement sous Bun/Deno, mais le démon attend Node |

## Pour aller plus loin {#where-to-go-next}

- **Exploration approfondie de l'architecture :** [Architecture](./architecture.md) — chaque composant, chaque plan, chaque flux de données.
- **Référence CLI :** [CLI](./cli.md) — chaque commande, chaque option.
- **Fonctionnement interne du démon :** [Démon](./daemon.md) — PID, magasin d'état, planificateur, cycle de vie.
- **Orchestrateur :** [Orchestrateur](./orchestrator.md) — bootstrap, observateur de fichiers, résolveur de dépendances.
- **Services RPC :** [Référence des services](./services-reference.md) — tous les services intégrés et leurs méthodes.
- **Interface Console :** [Console](./console.md).
