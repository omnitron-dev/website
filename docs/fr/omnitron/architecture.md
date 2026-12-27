---
sidebar_position: 2
id: "fr/omnitron/architecture"
slug: "/fr/docs/omnitron/architecture"
title: "Architecture d'Omnitron"
description: "Guide illustré d'un nœud Omnitron, de son propriétaire et de son gardien, de la gestion de flotte privée, des flux de données et des limites de mise à jour."
locale: "fr"
canonicalId: "omnitron/architecture"
canonicalSha256: "ec1dffaf3c549fa7"
---

# À l'intérieur d'un nœud. À l'échelle de votre flotte. {#inside-a-node-across-your-fleet}

Un **nœud** est une machine exécutant une instance Omnitron. Une **pile** (*stack*) est un ensemble sélectionné d'applications et d'infrastructures pour un projet. Votre poste de travail peut gérer ses propres piles ainsi que des nœuds distants ; un serveur de gestion dédié peut faire de même sans dépendre d'un ordinateur portable ouvert.

Le plan de contrôle appartient à votre installation. Aucun cloud exploité par Omnitron n'est requis entre vous et ces machines. Consultez la page [confidentialité et propriété](../foundations/privacy.md) pour savoir où vont les données opérationnelles, et la [carte complète de la pile](../foundations/architecture.md) pour comprendre comment Titan, Netron, Prism et Lumen s'articulent autour du superviseur.

## Un nœud, trois rôles distincts {#component-map}

En **mode résident**, le backend reçoit les requêtes de gestion, le propriétaire (*owner*) supervise les applications et le gardien (*guardian*) supervise le backend. La séparation de ces rôles permet à une mise à jour compatible du backend de préserver les processus applicatifs en cours d'exécution.

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

Le cylindre d'état regroupe plusieurs magasins de données ; il ne s'agit pas d'une transaction unique partagée. Chaque composant possède ses propres enregistrements durables. Docker, PostgreSQL et les données applicatives ont chacun leur propre cycle de vie.

| Composant | Rôle en termes simples | Ce que cela ne signifie pas |
| --- | --- | --- |
| **Backend** | Reçoit les commandes, vérifie les habilitations, gère les projets, les versions et les diagnostics | Le processus qui doit obligatoirement être le parent de chaque application |
| **Propriétaire (Owner)** | Héberge les processus applicatifs, les workers, les pools et les observateurs de développement | Un compte administrateur ou un propriétaire de projet |
| **Gardien (Guardian)** | Maintient la génération de backend sélectionnée sous supervision et coordonne son remplacement | Une seconde machine ou un cluster à haute disponibilité |
| **Gestionnaire de services de l'OS** | Supervise le propriétaire et le gardien indépendamment sur l'hôte | Une protection contre la perte de l'hôte ou de son disque |
| **Console** | Affiche les observations du backend et envoie des requêtes autorisées | Une source indépendante de l'état des applications |

Le **mode couplé** par défaut maintient l'exécution dans le processus backend. Il ne dispose pas du mécanisme de remplacement du backend préservant les applications propre au mode résident. L'activation initiale du mode résident nécessite un redémarrage des applications. La supervision résidente gérée cible actuellement macOS et Linux. Lisez le [contrat de passation](./backend-handoff.md) avant de choisir une méthode de mise à jour.

## Explorer les limites de défaillance {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="fr" />

Il s'agit de scénarios explicatifs, et non d'une connexion en direct à vos machines. Une connexion de contrôle perdue signifie **état inconnu**, et non arrêté. Le remplacement du propriétaire est une opération distincte du seul remplacement du backend et nécessite une fenêtre de maintenance applicative.

## Lire la carte d'exécution dans la Console {#console-execution-card}

Pour une carte telle que `Owner PID 12871 · epoch 134 · active` :

| Champ | Signification | Comment l'utiliser |
| --- | --- | --- |
| **PID du propriétaire (Owner PID)** | L'identifiant du processus propriétaire sur cette machine | Diagnostiquer ce processus ; un PID seul ne constitue pas une identité durable |
| **Époque (Epoch)** | Une génération de l'octroi d'autorité local entre propriétaire et contrôleur | Distinguer une ancienne autorité de l'octroi actuellement accepté ; il ne s'agit ni d'une version de paquet ni d'un compteur de redémarrages d'application |
| **Actif (Active)** | La phase de cet octroi de contrôle d'exécution | Cela ne prouve pas que chaque application est en bonne santé |
| **Supervision indépendante par l'OS** | Le propriétaire et le gardien disposent d'une supervision de service distincte sur l'hôte | Un redémarrage du backend n'a pas besoin d'arrêter l'arborescence des processus applicatifs |
| **PID du gardien (Guardian PID)** | Le processus local supervisant les générations du backend | Diagnostiquer la supervision du backend séparément de la supervision des applications |
| **Dernière observation du propriétaire** | Le moment où le backend a obtenu une observation du propriétaire pour la dernière fois | Évaluer la fraîcheur ; une observation obsolète ne prouve pas que les processus se sont arrêtés |

Les noms des applications et des piles sont choisis par leurs projets. Ils ne constituent pas des rôles supplémentaires dans ce diagramme. La santé d'une application, la confirmation d'une version et la connectivité du contrôleur sont des observations distinctes.

## D'un poste de travail à une flotte privée {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

Il s'agit d'options de placement, et non d'une consigne visant à créer deux contrôleurs concurrents. Choisissez une topologie de contrôleur et une politique d'autorité. Un contrôleur placé en DMZ nécessite des règles de pare-feu explicites vers ses nœuds enregistrés ; placer un hôte en DMZ ne crée pas en soi de frontière de sécurité.

La gestion de **flotte** fournit l'inventaire et les opérations à distance. La **coordination de cluster** fournit en option un bail d'autorité adossé à PostgreSQL. Ni l'une ni l'autre ne déplace automatiquement une base de données, ne migre des processus en cours d'exécution vers un autre hôte ou ne rend toutes les opérations sûres en cas de partition réseau. Chaque opération nécessite des vérifications d'autorité côté destinataire ainsi qu'un résultat observé. Le [guide du cluster](./cluster.md) décrit les contrats implémentés.

Fermer un navigateur ou perdre la connexion d'un poste de travail n'arrête pas en soi les applications résidentes sur un nœud distant. La gestion et les observations en direct nécessitent le rétablissement de la connexion. Les applications restent également soumises à leurs propres dépendances de données et de réseau.

## Suivre une requête de lancement {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

L'orchestrateur résout le graphe applicatif sélectionné et lance ses processus. Le mode développement peut compiler les sources et surveiller les modifications ; une version sélectionnée exécute son artefact conservé. Un fork réussi, une sonde de santé réussie et une version confirmée sont des assertions différentes. Appuyez-vous sur les observations résultantes plutôt que de considérer une commande soumise comme un succès.

## Connexions au nœud {#the-three-planes}

Netron fournit les contrats RPC. Les transports et l'identité de l'appelant déterminent comment un client les atteint ; un service RPC applicatif et l'API de gestion disposent de frontières d'autorité distinctes.

### Socket de gestion local {#1-management-plane--unixomnitrondaemonsock}

Le chemin de gestion local est normalement `~/.omnitron/daemon.sock`. Ses permissions sur le système de fichiers limitent l'accès au compte de l'instance. L'accès au socket local est privilégié ; ne le partagez pas avec un processus non fiable simplement parce que ce processus est local.

### RPC distant {#2-public-tcp-plane--tcp00009700}

L'écouteur TCP configuré sert les clients distants authentifiés. Le paramètre d'hôte par défaut est `127.0.0.1` ; un déploiement distant exploitable requiert un écouteur et une politique réseau définis intentionnellement. L'authentification RPC n'est pas un chiffrement du transport : configurez le réseau ou le transport sécurisé adapté au déploiement.

### RPC navigateur {#3-http--ws-plane--http00009800}

Dans la configuration standard de la Console hébergée, nginx sert le bundle web et relaie les requêtes Netron HTTP et WebSocket vers le backend. Avec `httpPort: 9800`, la Console publique écoute sur `9800` et les ports de pont du backend sont `9801` et `9802`. Consultez le [guide de configuration](./configuration.md) pour l'hôte et les ports choisis ; ces numéros ne prescrivent pas une exposition publique sur Internet.

### Authentification et rôles {#auth-model--three-roles}

Les rôles `viewer`, `operator` et `admin` du daemon contrôlent les méthodes de gestion. Les points de terminaison d'authentification disposent de leur propre politique. Les mêmes vérifications côté backend s'appliquent que la requête provienne de la CLI, de la Console ou d'un adaptateur d'agent. Consultez la page [authentification et RBAC](./auth-rbac.md).

## Démarrer, remplacer et restaurer {#daemon-lifecycle}

Un démarrage résident établit le propriétaire, le gardien et le backend sélectionné, réconcilie l'intention durable du projet et observe les applications. Une passation compatible du backend vérifie le candidat, enregistre un point de contrôle, transfère le contrôle et vérifie la reprise pendant que le propriétaire reste actif.

Une **mise à jour du propriétaire** arrête et recrée l'hôte d'exécution des applications. Son plan doit nommer les piles à redémarrer, celles à laisser arrêtées, l'infrastructure à conserver ainsi que les artefacts précédents nécessaires à une restauration. Une restauration arrière du backend ne peut pas annuler une migration de base de données applicative. Une panne complète de l'hôte nécessite la restauration de l'hôte et de ses données durables, et pas seulement la reconnexion de la Console.

### Identité des processus {#pid-manager}

Les fichiers PID et les enregistrements privés d'exécution identifient les processus locaux. Les opérations se lient également à l'identité du propriétaire, à la génération d'autorité et aux preuves d'exécution. Un PID réutilisé ne doit pas être considéré comme la preuve que le processus précédent a survécu.

### État durable {#state-store--statejson}

L'état de contrôle repose sur SQLite. Le fichier `data/daemon-state.db` du backend stocke les registres et l'intention ; l'exécution résidente dispose de son propre fichier `execution/state.db`. Le sélecteur d'exécution possède un fichier `runtime/state.db` distinct. La livraison des journaux utilise des journaux séparés. L'ancien paramètre `state.json` est un chemin d'importation pour l'état hérité, et non le modèle de stockage faisant actuellement autorité.

L'intention persistée indique ce qui devrait s'exécuter. Les observations de processus indiquent ce qui a effectivement été constaté. Une observation enregistrée ne peut pas prouver qu'un processus est actif à l'instant présent. N'effacez pas l'état de contrôle pour résoudre un résultat inconnu.

### Tâches planifiées {#daemon-scheduler}

Les diagnostics planifiés, sauvegardes et réconciliations ont leurs propres coûts d'exécution et de ressources. L'admission de mise à jour vérifie les opérations en cours avant de retirer leur contrôleur. Les tâches de longue durée nécessitent une exécution bornée et un résultat enregistré ; un temporisateur périodique seul ne constitue pas une planification durable.

## L'infrastructure conserve un cycle de vie distinct {#infrastructure-subsystem}

Le backend résout les ressources déclarées et appelle leur fournisseur d'infrastructure. Docker gère les conteneurs et les volumes ; une base de données gère ses propres enregistrements durables. Le propriétaire applicatif gère l'exécution des applications.

Un redémarrage applicatif validé peut conserver les conteneurs et les données existants. Une modification de la déclaration d'infrastructure peut nécessiter une mise à jour distincte des conteneurs. Vérifiez l'identité des ressources natives, la conservation des volumes et la restauration des sauvegardes dans le plan plutôt que de supposer que tous les redémarrages produisent le même effet. Consultez [l'infrastructure](./infrastructure.md) et la [préparation aux mises en production](./release-readiness.md).

## Services opérateur et Console {#built-in-rpc-services}

Les services de projet, de version, de sauvegarde, de fichiers, de terminal et de surveillance exposent des opérations backend ciblées. La [référence des services](./services-reference.md) répertorie leurs contrats de méthodes ; leur disponibilité dépend du rôle et de la configuration du daemon.

### Hébergement de la Console {#webapp-host}

La Console est un client Prism/React. Son interface frontale peut être remplacée indépendamment d'une version applicative, mais le contrat frontend/backend doit rester compatible. Ses tableaux et cartes de santé affichent les observations du backend, y compris l'indication de leur fraîcheur.

## Suivre les données opérationnelles {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Les consommateurs de livraison accusent réception de leur propre progression. Les enregistrements doivent être conservés jusqu'à ce que les consommateurs requis confirment la livraison. Un collecteur déconnecté peut donc laisser un arriéré et consommer de l'espace disque. Il s'agit de données opérationnelles régies par votre politique de stockage, et non d'un flux analytique fournisseur obligatoire.

### Métriques {#data-flow--metrics-aggregation}

Les observations de processus entrent dans l'historique local et dans une boîte d'envoi de réplication. Le contrôleur récupère les enregistrements en attente et persiste l'historique résultant. Un graphique doit distinguer les échantillons manquants d'un zéro sain. Le [guide d'observabilité](./observability.md) couvre la collecte, la rétention et les diagnostics de stockage.

### Autorité de cluster {#data-flow--leader-election-cluster-mode}

Lorsqu'il est activé, PostgreSQL sérialise l'acquisition et le renouvellement du bail du contrôleur. Son époque appartient à l'autorité de cluster et est distincte de l'époque locale du propriétaire affichée dans la Console. Les destinataires pris en charge valident l'autorité avant d'exécuter des effets protégés. Il ne s'agit ni d'un quorum de consensus indépendant ni d'une garantie générale de basculement automatique. Consultez [l'autorité et le cloisonnement des effets](./cluster.md#authority-and-effect-fencing).

### Stockage de contrôle et stockage applicatif {#database-and-diagnostics-boundaries}

Une base de données du plan de contrôle stocke les opérations et les observations. Une base de données applicative stocke les enregistrements de cette application. Sélectionnez le projet et la pile lors du diagnostic d'une base de données ; une base de données contrôleur au vert n'établit pas que la base de données d'un projet est joignable, saine ou sauvegardée.

## Assembler les pièces {#putting-it-together}

Commencez par la [configuration](./configuration.md) et le [modèle de projet/pile](./projects.md), puis choisissez un [flux de mise en production](./releases.md). Utilisez le [remplacement du backend](./backend-handoff.md) pour les mises à jour du contrôleur et sa procédure distincte de transition du propriétaire lorsque l'hôte d'exécution doit changer. La [conception d'un plan de contrôle résilient](./resilient-control-plane.md) signale explicitement les propositions et les lacunes de capacités ; il ne s'agit pas d'une liste de garanties déjà fournies par chaque installation.
