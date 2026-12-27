---
sidebar_position: 1
id: "fr/omnitron/overview"
slug: "/fr/docs/omnitron/overview"
title: "Vue d’ensemble des opérations"
description: "Utilisez le superviseur pour exécuter des projets, gérer des nœuds, automatiser des tâches et restaurer des applications sur l’infrastructure que vous contrôlez."
locale: "fr"
canonicalId: "omnitron/overview"
canonicalSha256: "23fc54915ed00f6c"
---

# Exploiter Omnitron {#operating-with-omnitron}

Le superviseur d’Omnitron gère les projets, les processus, les versions et l’infrastructure sur les machines que vous contrôlez. Sa CLI, sa Console et ses intégrations d’agents utilisent le même plan de contrôle. Une application Titan peut également s’exécuter directement sous Node.js. [Responsabilités du runtime et du superviseur](../foundations/titan-vs-omnitron.md)

En mode résident, le backend, le propriétaire et le gardien ont des rôles distincts. L’[architecture illustrée](./architecture.md) suit une commande à travers ces composants, explique les champs d’exécution de la Console et montre comment les nœuds forment une flotte privée. Le [guide de propriété des données](../foundations/privacy.md) décrit les frontières de données.

Le [registre autorise la lecture publique](../getting-started/package-registry.md#access). Pour une installation globale, spécifiez explicitement le registre.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Si vous disposez déjà d’un contrôleur en cours d’exécution, commencez par les [vérifications d’état en lecture seule](./cli.md#check-a-running-node). Sur une nouvelle installation, passez en revue sa configuration avant d’exécuter `omnitron up`. Le démarrage du démon peut également lancer les stacks configurées.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Lorsque la [console web](./console.md) est en cours d’exécution, utilisez `omnitron webapp open` pour l’ouvrir. Pour suivre les nouvelles entrées de journal en direct, ajoutez `--follow` à la commande de logs.

## Ce que vous obtenez {#what-you-get}

| Couche | Responsabilité |
| ----- | -------------- |
| **CLI** | Un point d’entrée unique `omnitron` pour les applications, les stacks, les déploiements, l’infrastructure, les diagnostics et les mises à jour du backend. |
| **Daemon** | Plan de contrôle Netron typé avec état local persistant. Le mode couplé détient directement les applications ; le mode résident les maintient dans un propriétaire indépendant. |
| **Orchestrator** | Pipeline de lancement par application : compilation TS / chargement de module / fork de processus / câblage DI / démarrage du cycle de vie / surveillance des fichiers en dev |
| **Arborescence des processus** | Un processus OS par `IProcessEntry` déclaré ; ≥ 1 instance par processus ; redémarrage automatique avec temporisation exponentielle |
| **Services** | RPC du démon protégé par rôle pour l’authentification, le déploiement, l’inventaire de flotte, les secrets, l’infrastructure et les diagnostics. La disponibilité dépend du rôle du démon. |
| **Agent Studio** | Connectez des adaptateurs à un salon de projet, assignez des tâches et conservez des notes partagées. [Travailler en équipe](./studio.md#team-room) |
| **Flows** | Prévisualisez les événements, examinez une révision de graphe et inspectez ses livraisons. [Construire un moniteur d’espace disque](./flows.md#disk-space) |
| **Webapp** | Console monopage React + Vite — même surface RPC ; située dans `apps/omnitron/webapp/` |
| **Infrastructure** | Provisionne Postgres / Redis / des conteneurs compatibles S3 ou personnalisés via Docker (dev) ou des hooks bare-metal (prod) |
| **MCP** | Surface Model Context Protocol intégrée — permet aux agents (assistants d’IDE, bots CI) de lire l’état et de déclencher des opérations |

## Quand utiliser Omnitron {#when-you-reach-for-omnitron}

- **Exécuter un projet.** Enregistrez un dépôt, choisissez ses applications et déclarez une stack pour chaque environnement. [Projets et stacks](./projects.md)
- **Gérer un nœud ou une flotte.** Suivez une commande de cycle de vie à travers le backend et le propriétaire, puis inspectez l’hôte qui l’a réellement exécutée. [Architecture des nœuds](./architecture.md)
- **Déléguer ou automatiser du travail.** Confiez à une équipe projet une tâche bornée dans [Studio](./studio.md#team-room), ou connectez un événement hôte à un [flow](./flows.md) explicitement validé.
- **Analyser un incident.** [Remontez une alerte de santé dans la Console](./console.md#read-a-warning) et comparez l’application à ses observations les plus récentes. [Diagnostics opérationnels](./diagnostics.md)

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

Le diagramme illustre le **mode résident** : le propriétaire conserve les applications tandis que le gardien remplace le backend. Dans le mode couplé par défaut, le backend détient également le cycle de vie des applications. Passer du mode couplé au mode résident nécessite un redémarrage initial des applications ; les passages de relais compatibles ultérieurs du backend peuvent préserver ces processus. Voir [remplacement du backend](./backend-handoff.md).

Les appels CLI ordinaires sont des clients RPC éphémères. Les commandes de suivi et d’observation maintiennent leur connexion ou leur boucle d’interrogation aussi longtemps que l’opérateur en a besoin.

## Organisation du système de fichiers {#filesystem-layout}

Par défaut, Omnitron stocke ses fichiers du plan de contrôle dans `~/.omnitron/`. `OMNITRON_HOME` permet de sélectionner un autre répertoire d’instance. Voici une organisation typique :

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket de gestion privé
- `daemon.pid` — Identité du processus backend
- `data/`
  - `daemon-state.db` — Registres, intention d’exécution et état persistant
  - `application-logs.sqlite` — Journal de livraison des logs applicatifs
  - `backend-logs.sqlite` — Journal de livraison des logs du backend
- `runtime/`
  - `releases/` — Runtimes backend vérifiés et installés
- `execution/` — Fichiers de contrôle du propriétaire résident et du gardien
- `secrets.enc` — Secrets chiffrés du fournisseur de fichiers
- `logs/`
  - `omnitron.log` — Journal du backend
  - `omnitron.error.log` — Erreurs du backend
- `projects/` — État des projets et des stacks, y compris les archives de logs applicatifs
- `backups/` — Dumps de bases de données et archives de ressources capturées
:::

Le magasin d’état actuel utilise SQLite ; `state.json` sert uniquement de source d’importation pour les anciennes installations. Les sauvegardes utilisent `backups/` sous le répertoire `OMNITRON_HOME` sélectionné ; il n’existe pas de paramètre distinct pour le répertoire de sauvegarde. Les builds de projets, les volumes de conteneurs et les définitions de services natifs ont leurs propres emplacements. Le [guide d’observabilité](./observability.md#putting-it-together--what-the-daemon-stores) distingue le stockage des requêtes des journaux de livraison et des archives de logs.

## Points de terminaison par défaut {#default-endpoints}

| Plan | Point de terminaison | Rôle |
| ----- | -------- | ------- |
| Gestion | `unix://~/.omnitron/daemon.sock` (mode `0o600`, propriétaire uniquement) | CLI ↔ démon — service `OmnitronDaemon` + le reste des services intégrés |
| TCP | `tcp://127.0.0.1:9700` par défaut | RPC démon authentifié ; configurez l’adresse d’écoute pour un accès distant |
| Console | `http://localhost:9800` par défaut | Interface navigateur ; la publication et les points de terminaison backend suivent la passerelle configurée |

Le socket Unix constitue la **frontière de confiance** — les permissions de fichier réservées au propriétaire confèrent aux appels CLI locaux une authentification implicite. TCP et HTTP exigent un JWT.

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

Le fichier `bootstrap.ts` de chaque application exporte un `defineSystem(...)` qui déclare les **processus** (un processus OS par `IProcessEntry`).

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

Chaque `IProcessEntry` déclaré dans `defineSystem(...)` devient exactement un fork (ou un pool lorsque `instances > 1`). Le processus enfant importe **uniquement** le fichier de ce module — sans rechargement complet du bootstrap — afin que les dépendances restent isolées par processus.

## Multi-projet / multi-stack {#multi-project--multi-stack}

Un **projet** possède une ou plusieurs **stacks**. Chaque stack sélectionne la configuration applicative, l’infrastructure et le placement pour un environnement :

| Projet | Stack | Applications |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Les commandes sensibles aux stacks (`omnitron stack status <project> <stack>`) opèrent sur cette stack. Les environnements peuvent partager un nœud ou cibler des nœuds différents ; ils restent des configurations du même projet. Consultez [projets et stacks](./projects.md) pour les commandes de placement et de cycle de vie.

## Observabilité intégrée {#built-in-observability}

Le superviseur capture l’état et la sortie des processus. Les signaux supplémentaires dépendent de l’instrumentation de l’application et des collecteurs configurés :

| Signal | Emplacement |
| ------ | ----- |
| Sortie applicative et logs structurés | Capture durable et fichiers par application avec rotation ; voir [logs](./observability.md#logs) |
| Métriques par processus | Agrégées par le démon, exposées via RPC + texte Prometheus |
| Sondes de santé | Contrôles fournis par l’application et sondes de disponibilité déclarées |
| Suivi des plantages | Nombre de redémarrages, dernière erreur, état de la temporisation |
| Traces distribuées | Traçage applicatif et collecteurs configurés |

La CLI comme la webapp lisent ces informations via le démon — il n’y a aucun agent de métriques distinct à déployer.

## Webapp (Console Omnitron) {#webapp-omnitron-console}

La console est une SPA React + Vite + MUI située dans `apps/omnitron/webapp/` qui communique avec le démon via l’intégration `@omnitron-dev/netron-react` et le client navigateur. Elle vous offre :

- Vue projet + stack avec cartes d’état par application
- Flux de logs en direct avec filtrage
- Graphiques de métriques (CPU / RSS / latence de boucle d’événements / latence RPC)
- Sondes de santé et historique des redémarrages
- Inventaire d’infrastructure (conteneurs Docker)
- Éditeur de secrets (sur le magasin chiffré du démon)
- Vue de flotte sur l’ensemble des démons distants

Le paquet publié inclut les ressources de la Console. `omnitron webapp start` réconcilie la passerelle de service ; `omnitron webapp open` ouvre l’adresse configurée. `omnitron webapp build` est destiné à un checkout des sources. Pour le développement, exécutez `pnpm dev` dans `apps/omnitron/webapp/` afin de lancer un serveur de développement Vite avec HMR.

→ Référence complète de la webapp : [console](./console.md).

## Compatibilité {#compatibility}

| Composant | Prérequis |
| --------- | ----------- |
| Node.js | Utilisez un runtime pris en charge figurant dans la [référence de compatibilité](../reference/compatibility.md) ; les dépendances natives sont qualifiées pour le Node et l’OS cibles |
| OS | macOS, Linux. Windows fonctionne pour la CLI + les commandes hors superviseur ; le démon suppose l’utilisation de sockets Unix |
| Docker | Requis pour les commandes `infra` (provisionnement de Postgres / Redis / etc.) |
| Bun / Deno | Les applications peuvent s’exécuter individuellement sur Bun/Deno, mais le démon attend Node |

## Pour aller plus loin {#where-to-go-next}

- **Approfondissement de l’architecture :** [Architecture](./architecture.md) — chaque composant, chaque plan, chaque flux de données.
- **Référence CLI :** [CLI](./cli.md) — chaque commande, chaque option.
- **Fonctionnement interne du démon :** [Daemon](./daemon.md) — PID, magasin d’état, ordonnanceur, cycle de vie.
- **Orchestrateur :** [Orchestrator](./orchestrator.md) — bootstrap, observateur de fichiers, résolveur de dépendances.
- **Services RPC :** [Référence des services](./services-reference.md) — tous les services intégrés et leurs méthodes.
- **Interface Console :** [Console](./console.md).
