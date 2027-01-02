---
sidebar_position: 2
id: "fr/omnitron/architecture"
slug: "/fr/docs/omnitron/architecture"
title: "Architecture technique"
description: "Guide illustré d'un nœud Omnitron, de son owner et de son guardian, de la gestion de flotte privée, des flux de données et des limites de mise à jour."
locale: "fr"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# Dans un nœud. À travers votre flotte. {#inside-a-node-across-your-fleet}

Un **nœud** est une machine exécutant une instance Omnitron. Une **pile** (stack) est un
ensemble sélectionné d'applications et d'infrastructures pour un projet. Votre poste de
travail peut gérer ses propres piles et des nœuds distants ; un serveur de gestion dédié
peut faire de même sans dépendre d'un ordinateur portable ouvert.

Le plan de contrôle appartient à votre installation. Aucun cloud exploité par Omnitron
n'est requis entre vous et ces machines. Consultez [confidentialité et propriété des données](../foundations/privacy.md)
pour savoir où vont les données opérationnelles, et la [carte complète de la pile](../foundations/architecture.md)
pour voir comment Titan, Netron, Prism et Lumen s'articulent autour du superviseur.

## Un nœud, trois rôles distincts {#component-map}

En **mode résident**, le backend accepte les requêtes de gestion, l'owner
supervise les applications et le guardian supervise le backend. La séparation de
ces rôles permet à une mise à jour compatible du backend de préserver les processus
applicatifs en cours d'exécution.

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

Le cylindre d'état regroupe plusieurs magasins ; il ne s'agit pas d'une transaction
partagée unique. Chaque composant possède ses propres enregistrements durables.
Docker, PostgreSQL et les données applicatives ont leurs propres cycles de vie.

| Composant | Rôle en termes simples | Ce que cela ne signifie pas |
| --- | --- | --- |
| **Backend** | Reçoit les commandes, vérifie l'autorité, gère les projets, les versions et les diagnostics | Le processus qui doit être le parent de chaque application |
| **Owner** | Héberge les processus applicatifs, les workers, les pools et les veilles de développement | Un compte administrateur ou un propriétaire de projet |
| **Guardian** | Maintient la génération de backend sélectionnée sous supervision et coordonne son remplacement | Une seconde machine ou un cluster haute disponibilité |
| **Gestionnaire de services de l'OS** | Supervise l'owner et le guardian indépendamment sur l'hôte | Une protection contre la perte de l'hôte ou de son disque |
| **Console** | Affiche les observations du backend et envoie des requêtes autorisées | Une source indépendante de l'état des applications |

Le **mode couplé** par défaut conserve l'exécution dans le processus du backend.
Il ne dispose pas du remplacement du backend préservant les applications offert par
le mode résident. L'activation initiale du mode résident nécessite un redémarrage
des applications. La supervision résidente gérée cible actuellement macOS et Linux.
Lisez le [contrat de passation](./backend-handoff.md) avant de choisir une voie de mise à jour.

## Explorer les limites de défaillance {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="fr" />

Il s'agit de scénarios explicatifs, et non d'une connexion en direct à vos machines.
Une connexion de contrôle perdue signifie **inconnu**, et non arrêté. Le remplacement
de l'owner est une opération distincte du remplacement du seul backend et nécessite
une fenêtre de maintenance applicative.

## Lire la carte d'exécution dans Console {#console-execution-card}

Pour une carte telle que `Owner PID 12871 · epoch 134 · active` :

| Champ | Signification | Comment l'utiliser |
| --- | --- | --- |
| **Owner PID** | L'identifiant du processus owner sur cette machine | Diagnostiquer ce processus ; un PID seul ne constitue pas une identité durable |
| **Epoch** | Une génération de l'octroi d'autorité local entre owner et contrôleur | Distinguer l'ancienne autorité de l'octroi actuellement accepté ; ce n'est ni une version de paquet ni un compteur de redémarrages d'application |
| **Active** | La phase de cet octroi de contrôle d'exécution | Cela ne prouve pas que chaque application est saine |
| **Supervision OS indépendante** | L'owner et le guardian disposent d'une supervision de service distincte sur l'hôte | Un redémarrage du backend n'a pas besoin de détruire l'arborescence des processus applicatifs |
| **Guardian PID** | Le processus local supervisant les générations du backend | Diagnostiquer la supervision du backend séparément de la supervision applicative |
| **Dernière observation de l'owner** | Le moment où le backend a obtenu une observation de l'owner pour la dernière fois | Évaluer la fraîcheur ; une observation obsolète ne prouve pas que les processus se sont arrêtés |

Les noms d'applications et de piles sont choisis par leurs projets. Ce ne sont pas des
rôles supplémentaires dans ce diagramme. La santé des applications, la confirmation de
version et la connectivité du contrôleur sont des observations distinctes.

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

Il s'agit d'options de placement, et non d'une instruction visant à créer deux
contrôleurs concurrents. Choisissez une topologie de contrôleur et une politique
d'autorité. Un contrôleur placé en DMZ nécessite des routes de pare-feu explicites
vers ses nœuds enregistrés ; placer un hôte en DMZ ne crée pas en soi une frontière
de sécurité.

**Fleet** fournit l'inventaire et les opérations à distance. La **coordination de cluster**
fournit en option un bail d'autorité adossé à PostgreSQL. Ni l'un ni l'autre ne déplace
automatiquement une base de données, ne migre des processus en cours d'exécution vers un
autre hôte ou ne rend toutes les opérations sûres en cas de partition réseau. Chaque
opération nécessite des vérifications d'autorité côté destinataire et un résultat observé.
Le [guide du cluster](./cluster.md) décrit les contrats implémentés.

Fermer un navigateur ou perdre la connexion d'un poste de travail n'arrête pas en soi les
applications résidentes sur un nœud distant. La gestion et les observations en direct
nécessitent le rétablissement de la connexion. Les applications restent également soumises
à leurs propres dépendances de données et de réseau.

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

L'orchestrateur résout le graphe d'applications sélectionné et lance ses processus.
Le mode développement peut compiler les sources et surveiller les modifications ; une
version sélectionnée exécute son artefact conservé. Un fork réussi, une sonde de santé
passée avec succès et une version confirmée sont des assertions différentes. Utilisez
les observations résultantes plutôt que de considérer une commande soumise comme un succès.

## Connexions au nœud {#the-three-planes}

Netron fournit les contrats RPC. Les transports et l'identité de l'appelant déterminent
comment un client les atteint ; un service RPC applicatif et l'API de gestion ont des
frontières d'autorité distinctes.

### Socket de gestion local {#1-management-plane--unixomnitrondaemonsock}

Le chemin de gestion local est normalement `~/.omnitron/daemon.sock`. Ses permissions
sur le système de fichiers restreignent l'accès au compte de l'instance. L'accès au
socket local est privilégié ; ne le partagez pas avec un processus non fiable simplement
parce que ce processus est local.

### RPC distant {#2-public-tcp-plane--tcp00009700}

L'écouteur TCP configuré sert les clients distants authentifiés. Lorsque `host` est
omis, `effectiveBindHost()` utilise par défaut `127.0.0.1` pour `master` (le rôle
par défaut) et `0.0.0.0` pour `slave` ; un déploiement distant utilisable nécessite un
écouteur et une politique réseau intentionnels. L'authentification RPC n'est pas un
chiffrement du transport : configurez le réseau ou le transport sécurisé adapté au
déploiement.

### RPC navigateur {#3-http--ws-plane--http00009800}

Dans la configuration standard de Console hébergée, nginx sert le bundle web et relaie
les requêtes HTTP et WebSocket de Netron vers le backend. Avec `httpPort: 9800`, la
Console publique est sur `9800` et les ports passerelles du backend sont `9801` et
`9802`. Utilisez le [guide de configuration](./configuration.md) pour l'hôte et les
ports sélectionnés ; ces numéros ne prescrivent pas une exposition publique sur Internet.

### Authentification et rôles {#auth-model--three-roles}

Les rôles `viewer`, `operator` et `admin` du démon contrôlent les méthodes de gestion.
Les points de terminaison d'authentification ont leur propre politique. Les mêmes
vérifications du backend s'appliquent, que la requête provienne de la CLI, de Console
ou d'un adaptateur d'agent. Consultez [authentification et RBAC](./auth-rbac.md).

## Démarrer, remplacer et récupérer {#daemon-lifecycle}

Un démarrage résident établit l'owner, le guardian et le backend sélectionné, réconcilie
l'intention de projet durable et observe les applications. Une passation de backend
compatible vérifie le candidat, enregistre un point de contrôle, transfère le contrôle
et vérifie la reprise pendant que l'owner reste en vie.

Une **mise à jour de l'owner** arrête et recrée l'hôte d'exécution applicative. Son
plan doit nommer les piles à redémarrer, celles à laisser arrêtées, l'infrastructure
à conserver et les artefacts précédents nécessaires à la récupération. Une restauration
du backend ne peut pas annuler une migration de base de données applicative. Une panne
complète de l'hôte nécessite de restaurer l'hôte et ses données durables, pas seulement
de reconnecter Console.

### Identité des processus {#pid-manager}

Les fichiers PID et les enregistrements d'exécution privés identifient les processus locaux.
Les opérations sont également liées à l'identité de l'owner, à la génération d'autorité et
aux preuves d'exécution. Un PID réutilisé ne doit pas être traité comme une preuve que le
processus précédent a survécu.

### État durable {#state-store--statejson}

L'état de contrôle est adossé à SQLite. Le fichier `data/daemon-state.db` du backend
stocke les registres et l'intention ; l'exécution résidente possède son propre
`execution/state.db`. Le sélecteur d'exécution dispose d'un fichier distinct
`runtime/state.db`. La livraison des journaux utilise des journaux séparés. L'ancien
paramètre `state.json` est un chemin d'importation pour l'état hérité, et non le modèle
de stockage faisant autorité actuellement.

L'intention persistée indique ce qui devrait s'exécuter. Les observations de processus
indiquent ce qui a réellement été constaté. Une observation enregistrée ne peut pas prouver
qu'un processus est en vie maintenant. N'effacez pas l'état de contrôle pour résoudre un
résultat inconnu.

### Tâches planifiées {#daemon-scheduler}

Les diagnostics, sauvegardes et réconciliations planifiés ont leurs propres coûts
d'exécution et de ressources. L'admission de mise à jour vérifie les opérations en cours
avant de retirer leur contrôleur. Les tâches de longue durée nécessitent une exécution
bornée et un résultat enregistré ; un simple minuteur périodique ne constitue pas une
planification durable.

## L'infrastructure reste un cycle de vie distinct {#infrastructure-subsystem}

Le backend résout les ressources déclarées et appelle leur fournisseur d'infrastructure.
Docker gère les conteneurs et les volumes ; une base de données gère ses propres
enregistrements durables. L'owner d'application gère l'exécution applicative.

Un redémarrage applicatif validé peut conserver les conteneurs et données existants.
Une modification de déclaration d'infrastructure peut nécessiter une mise à jour de
conteneur distincte. Vérifiez l'identité des ressources natives, la rétention des volumes
et la restauration des sauvegardes dans le plan plutôt que de supposer que tous les
redémarrages ont le même effet. Consultez [infrastructure](./infrastructure.md) et
[préparation des versions](./release-readiness.md).

## Services opérateur et Console {#built-in-rpc-services}

Les services de projet, version, sauvegarde, fichier, terminal et supervision exposent
des opérations backend délimitées. La [référence des services](./services-reference.md)
liste leurs contrats de méthodes ; la disponibilité dépend du rôle et de la configuration
du démon.

### Hébergement de Console {#webapp-host}

Console est un client Prism/React. Son frontend peut être remplacé indépendamment
d'une version applicative, mais le contrat frontend/backend doit rester compatible.
Ses tableaux et cartes de santé affichent les observations du backend, y compris si
ces observations sont fraîches.

## Suivre les données opérationnelles {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Les consommateurs de livraison acquittent leur propre progression. Les enregistrements
doivent être conservés jusqu'à ce que les consommateurs requis confirment la livraison.
Un collecteur déconnecté peut donc laisser un arriéré et consommer de l'espace disque.
Il s'agit de données opérationnelles soumises à votre politique de stockage, et non d'un
flux analytique fournisseur obligatoire.

### Métriques {#data-flow--metrics-aggregation}

Les observations de processus entrent dans l'historique local et une boîte d'envoi de
réplication. Le contrôleur récupère les enregistrements en attente et persiste
l'historique résultant. Un graphique doit distinguer les échantillons manquants d'un zéro
sain. Le [guide d'observabilité](./observability.md) couvre la collecte, la rétention et
les diagnostics de stockage.

### Autorité de cluster {#data-flow--leader-election-cluster-mode}

Lorsqu'il est activé, PostgreSQL sérialise l'acquisition et le renouvellement du bail du
contrôleur. Son époque appartient à l'autorité du cluster et est distincte de l'époque
de l'owner local affichée dans Console. Les destinataires pris en charge valident
l'autorité avant d'effectuer des effets protégés. Il ne s'agit pas d'un quorum de
consensus indépendant ni d'une garantie générale de basculement automatique. Consultez
[isolation de l'autorité et des effets](./cluster.md#authority-and-effect-fencing).

### Stockage de contrôle et stockage applicatif {#database-and-diagnostics-boundaries}

Une base de données du plan de contrôle stocke les opérations et les observations. Une
base de données applicative stocke les enregistrements de cette application. Sélectionnez
le projet et la pile lors du diagnostic d'une base de données ; une base de données du
contrôleur au vert ne prouve pas qu'une base de données de projet est joignable, saine
ou sauvegardée.

## Assembler les pièces {#putting-it-together}

Commencez par la [configuration](./configuration.md) et le
[modèle de projet/pile](./projects.md), puis choisissez un
[flux de mise en production](./releases.md). Utilisez le [remplacement du backend](./backend-handoff.md)
pour les mises à jour du contrôleur et sa procédure distincte de transition de l'owner
lorsque l'hôte d'exécution doit changer. La [conception d'un plan de contrôle résilient](./resilient-control-plane.md)
indique explicitement les propositions et les lacunes fonctionnelles ; ce n'est pas une
liste de garanties déjà fournies par chaque installation.
