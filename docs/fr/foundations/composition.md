---
id: "fr/foundations/composition"
slug: "/fr/docs/foundations/composition"
title: "Composition et frontières de build"
description: "Sélectionnez d'abord de petites primitives, puis ajoutez délibérément les transports, les interfaces utilisateur et l'infrastructure."
locale: "fr"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# Composition et frontières de build {#composition-and-build-boundaries}

Choisissez les paquets en fonction de leur responsabilité. Une politique métier partagée doit pouvoir s'exécuter sans conteneur serveur ; un composant navigateur ne doit pas importer de code lié à la base de données ou aux JWT. Conservez les catalogues applicatifs, les invariants métier et la propriété des données dans l'application. Ajoutez les adaptateurs du framework uniquement à la frontière qui en a besoin.

| Besoin | Surface minimale pertinente | À ajouter si nécessaire |
| --- | --- | --- |
| Rôles et décisions de permission | `@omnitron-dev/access` | Préréglage de la plateforme, vérificateur de session, adaptateurs de ressources |
| RPC côté navigateur | `@omnitron-dev/netron-browser/client` | Liaisons React et outils de développement |
| Primitives d'interface React | `@omnitron-dev/prism/ui` | Cartes, éditeurs, graphes de connaissances et leurs points d'entrée CSS |
| Processus de service et injection de dépendances (DI) | `@omnitron-dev/titan/application` | Authentification, base de données, cache et autres modules |
| Octets d'objets | `@omnitron-dev/titan-storage` | Métadonnées applicatives, quotas, propriété et partage |
| Supervision de processus | `@omnitron-dev/omnitron` | Déploiement, télémétrie et workflows opérationnels |

## Garder la politique portable {#keep-policy-portable}

Placez la définition des rôles et le catalogue des permissions dans un paquet applicatif partagé. Le serveur les utilise pour l'application des règles ; l'interface utilisateur s'en sert pour adapter les éléments affichés. L'émetteur et le vérificateur de jetons utilisent la même expansion. Séparez le rang hiérarchique de l'héritage afin que des capacités indépendantes ne soient pas regroupées dans une seule échelle. Le [guide de politique d'accès](../auth/access-policy.md) contient les primitives exécutables.

Les adaptateurs traduisent le contexte authentifié et l'état du domaine dans cette politique. Ils gèrent l'isolation des locataires (tenants), les frontières transactionnelles, l'invalidation du cache et le comportement en cas d'échec. Une recherche qui échoue ne doit jamais produire accidentellement un ensemble de permissions illimité. Ne transformez pas les noms de services ou les schémas applicatifs en valeurs par défaut du framework.

## Isoler les fonctionnalités lourdes derrière une frontière d'importation {#keep-expensive-features-behind-an-import-boundary}

Importez les primitives d'interface Prism depuis `/ui`. Chargez une carte, un éditeur de recherche ou un graphe de connaissances depuis son propre point d'entrée public là où la fonctionnalité est utilisée. Importez sa feuille de style explicitement. Le [guide Prism](../frontend/prism/index.md) et l'[index des API](../reference/api-index.mdx) répertorient les chemins pris en charge.

Utilisez `import type` pour les contrats partagés. Évitez un fichier barrel partagé qui réexporte à la fois la politique navigateur et les adaptateurs Node : l'évaluation de ce barrel peut entraîner l'inclusion de code serveur dans un build navigateur. Le champ `exports` du manifeste d'un paquet constitue la frontière prise en charge ; un répertoire source n'est pas automatiquement un chemin d'importation public.

## Vérifier l'artefact {#verify-the-artifact}

Une vérification des types prouve la compatibilité de typage. Compilez également les véritables points d'entrée navigateur et serveur, inspectez les modules qui les composent et testez le paquet empaqueté dans des projets consommateurs. Mesurez séparément les fixtures isolées et les chunks complets d'application. Maintenez un budget de régression pour les petites primitives et confirmez le tree shaking plutôt que de supposer que `sideEffects: false` garantit le bundle de chaque consommateur.

Utilisez les dépendances de l'espace de travail pendant le développement du framework. Pour un consommateur avant la publication sur un registre, une archive de paquet versionnée accompagnée d'un condensat de contenu et d'un fichier de verrouillage est portable d'une machine à l'autre. Un lien symbolique absolu local est une commodité de développement, pas une dépendance de version reproductible.
