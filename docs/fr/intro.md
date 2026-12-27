---
sidebar_position: 1
id: "fr/intro"
slug: "/fr/docs/intro"
title: "Présentation"
description: "Choisissez un tutoriel, inspectez un nœud en cours d'exécution, suivez un déploiement ou recherchez une API publique."
locale: "fr"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Démarrer avec Omnitron {#get-started-with-omnitron}

Créez un service TypeScript, connectez un client ou exécutez des services sur vos propres machines. Commencez par le [démarrage rapide](./getting-started/quickstart.md) pour voir un client appeler `signals.read()` via HTTP. Exécutez l'exemple sur votre propre machine avec Node.js et npm. Aucun compte, base de données, Docker ou démon n'est requis.

## Choisir un point de départ {#choose-a-starting-point}

| Je souhaite… | Commencer ici | Vérifier le résultat |
| --- | --- | --- |
| Installer un paquet | [Registre de paquets](./getting-started/package-registry.md) | Lire une version spécifique de Titan sans se connecter |
| Apprendre en construisant | [Tutoriel d'application](./tutorial/index.md) | Appeler un service depuis un client React |
| Vérifier un nœud en cours d'exécution | [Statut CLI](./omnitron/cli.md#check-a-running-node) | Faire correspondre le propriétaire, le build et les processus enfants |
| Examiner une pile unique | [Construire une commande en lecture seule](./omnitron/cli.md#inspect-one-stack) | Comparer la santé de l'application avec la disponibilité de l'infrastructure |
| Suivre une version | [Vérifications de déploiement](./omnitron/cli.md#trace-a-deployment) | Vérifier la version sélectionnée et chaque génération en cours d'exécution |
| Trouver un paquet ou un symbole | [Index des API](./reference/api-index.mdx) | Comparer le chemin d'importation et la source avec votre build |
| Décider où exécuter le système | [Confidentialité et propriété](./foundations/privacy.md) | Identifier chaque magasin de données et connexion externe |

## La pile technique {#the-stack}

[Titan](./titan/overview.md) exécute votre service. [Netron](./titan/netron.md) le connecte à un client navigateur via HTTP ou WebSocket. [Prism](./frontend/prism/index.md) fournit des composants React. [Lumen](./lumen/overview.md) publie la documentation.

Le [superviseur Omnitron](./omnitron/overview.md) est facultatif. Il gère les processus et l'infrastructure via l'interface en ligne de commande (CLI) et la Console. [Explorer un nœud](./omnitron/architecture.md) pour suivre une commande à travers le backend, le propriétaire et le gardien.

## Contrats sur le réseau {#contracts-across-the-wire}

Le partage d'un type TypeScript détecte les erreurs lorsque les deux côtés compilent avec le même contrat. À l'exécution, [validez les entrées](./titan/validation/overview.md), [authentifiez les appelants](./titan/netron/authentication.md) et [versionnez les services](./titan/netron/services.md) qui se déploient indépendamment.

## Ajouter des capacités de manière réfléchie {#add-capabilities-deliberately}

Choisissez la tâche suivante sur la [carte développeur](./getting-started/developer-map.md). Elle associe chaque guide à une vérification concrète. Pour les exigences de cycle de vie et la configuration de chaque paquet, utilisez la [carte des modules Titan](./titan/modules/module-map.mdx).

## Vérifier l'état d'implémentation avant d'adopter une conception {#read-implementation-status-before-adopting-a-design}

Une **Design RFC** décrit une proposition. Par exemple, la [conception de l'autorisation](./auth/index.md) couvre davantage que les [rôles d'opérateur](./omnitron/auth-rbac.md) du superviseur. Consultez la [compatibilité](./reference/compatibility.md) et les [notes de version](./community/changelog.md) pour la version que vous exécutez.

## Travailler à partir des sources {#work-from-source}

La [plateforme](https://github.com/omnitron-dev/omni) et la [documentation](https://github.com/omnitron-dev/website) disposent de dépôts distincts. Le [guide de contribution](./community/contributing.md) explique comment vérifier les deux.
