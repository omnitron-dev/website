---
sidebar_position: 2
id: "fr/foundations/architecture"
slug: "/fr/docs/foundations/architecture"
title: "Architecture full-stack"
description: "Comment Omnitron combine backend, communication, interfaces, documentation et exploitation au sein d'une infrastructure que vous contrôlez."
locale: "fr"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# Une seule plateforme, de l'application à l'exploitation {#one-platform-from-application-to-operation}

Omnitron est une pile complète aux frontières explicites. Vous pouvez développer une
application, connecter ses clients, documenter ses contrats et exploiter ses
processus à l'aide de la même plateforme. Vous choisissez où elle s'exécute et où les données
sont stockées. La page [Confidentialité et propriété](./privacy.md) explique pourquoi ce principe constitue le
point de départ de la conception.

## Les couches {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan s'exécute à l'intérieur d'une application. Omnitron supervise les applications.** Netron
est le cœur de communication utilisé aux deux niveaux, avec des services et des
permissions distincts. La session applicative d'un utilisateur ne donne pas accès à
l'API de gestion. Lumen publie la documentation de manière indépendante ; la lecture d'un
manuel statique ne nécessite pas de superviseur actif.

Le diagramme d'exploitation illustre l'exécution résidente. L'[architecture détaillée des nœuds et de la flotte](../omnitron/architecture.md)
explique les frontières entre le backend, le propriétaire, le gardien, la supervision par le système d'exploitation et les mises à jour.

## Une requête, de bout en bout {#a-request-end-to-end}

1. Une interface Prism utilise le client navigateur Netron, directement ou via les liaisons React.
2. Le client envoie un appel de service vers le point de terminaison HTTP ou WebSocket configuré de l'application.
3. La frontière de service authentifie l'appelant, autorise l'opération et valide les entrées conformément au contrat applicatif enregistré.
4. Titan résout le service et ses dépendances ; le code applicatif effectue le traitement.
5. Netron renvoie un résultat ou une erreur structurée. Les liaisons React mettent à jour l'interface.

Une interface de service TypeScript partagée fournit à l'appelant des types à la compilation.
La validation et l'autorisation à l'exécution nécessitent toujours leurs schémas et
politiques configurés. Les types seuls ne valident pas un message réseau arbitraire. Le
[démarrage rapide](../getting-started/quickstart.md) fournit une configuration exécutable pour
l'enregistrement et le transport.

Une requête de gestion suit un chemin distinct : opérateur → backend → propriétaire ou
fournisseur d'infrastructure. Maintenir ces chemins séparés permet aux
permissions applicatives et aux permissions d'infrastructure d'évoluer indépendamment.

## Responsabilités des paquets {#where-each-package-lives-in-this-picture}

| Couche | Paquet | Responsabilités |
| --- | --- | --- |
| Environnement d'exécution applicatif | `@omnitron-dev/titan` | Modules, injection de dépendances, cycle de vie et Netron côté serveur |
| Communication navigateur | `@omnitron-dev/netron-browser` | Transports RPC navigateur et contrats clients |
| Intégration React | `@omnitron-dev/netron-react` | Liaisons de requêtes, mutations et abonnements |
| Interface | `@omnitron-dev/prism` | Composants partagés, thèmes, mises en page et modèles d'interaction |
| Documentation | `@omnitron-dev/lumen` et paquets compagnons | Compilation de documents, navigation, recherche locale, îlots interactifs et exports |
| Exploitation | `@omnitron-dev/omnitron` | Projets, piles, processus, versions, infrastructure, CLI, Console et MCP |
| Capacités | `@omnitron-dev/titan-*` | Modules optionnels de base de données, d'authentification, de planification, de métriques et autres |
| Primitives partagées | Paquets communs, CUID, événements, MessagePack et tests | Briques réutilisables à travers toute la plateforme |

[Xec](https://xec.sh/) fournit la base d'exécution et d'automatisation utilisée
par les workflows d'Omnitron. L'intégration de base de données de Titan s'appuie sur
[Kysera](https://kysera.dev/) pour ses abstractions. Ces projets
connexes disposent de leurs propres API et cycles de publication ; ils ne nécessitent pas de
plan de contrôle Omnitron hébergé.

## Contrats transversaux {#cross-cutting-concerns}

- **Confidentialité :** les destinations configurées déterminent où vont les données ; l'exécution du
  plan de contrôle ne nécessite ni analytique fournisseur ni compte cloud.
- **Sécurité :** les API typées, la validation des entrées, l'authentification et l'autorité
  d'opération fonctionnent de concert. Un réseau privé seul ne constitue pas une autorisation.
- **Fiabilité :** la propriété du cycle de vie, la disponibilité, l'état durable et les résultats de
  reprise observés disposent de contrats distincts. Démarrer un processus ne revient pas
  à valider un déploiement sain.
- **Réutilisation :** les interfaces clientes, les modules serveur, les surfaces d'exploitation et la
  documentation partagent les mêmes composants de plateforme au lieu de maintenir des
  implémentations indépendantes de leurs contrats.

Consultez la [carte du monorepo](./monorepo.md) pour localiser les implémentations et
[Titan vs Omnitron](./titan-vs-omnitron.md) pour choisir une frontière de supervision.
