---
sidebar_position: 1
id: "fr/tutorial/index"
slug: "/fr/docs/tutorial"
title: "Vue d'ensemble"
description: "Un tutoriel en 6 étapes — d'un dossier vide à une application déployée."
locale: "fr"
canonicalId: "tutorial/index"
canonicalSha256: "3999df39280a68aa"
---

# Tutoriel — de zéro au déploiement {#tutorial-from-zero-to-deployed}

Appuyez-vous sur le [premier appel HTTP](../getting-started/quickstart.md#inside-the-call). Chaque étape ajoute une couche et inclut une vérification avant de passer à la suite. Utilisez la même version du SDK Omnitron dans tout le workspace. Ces exemples ciblent la version 0.4.40.

À la fin, vous disposerez de :
- Un backend Titan avec authentification et base de données.
- Un frontend React + Prism + netron-react.
- Des tests couvrant les niveaux unitaire, intégration et E2E.
- Un déploiement Docker Compose sur un hôte unique.

## Les étapes {#the-steps}

| Étape | Ce que vous construisez | Durée |
| ----- | ----------------------- | ----- |
| [1. Structure initiale](./01-scaffold.md) | Monorepo vide → première application Titan disant bonjour | 10 min |
| [2. Service](./02-service.md) | Un service RPC typé adossé à une vraie base de données | 20 min |
| [3. Authentification](./03-auth.md) | Connexion JWT, sessions, méthodes protégées par rôle | 25 min |
| [4. Interface web](./04-frontend.md) | Interface React + Prism + netron-react appelant votre service | 30 min |
| [5. Tests](./05-tests.md) | Couverture unitaire / module / intégration / E2E | 25 min |
| [6. Déploiement](./06-deploy.md) | Stack Docker Compose vers un serveur | 30 min |

Total : environ 2 h 30 en partant de zéro.

## Conventions {#conventions}

- Commencez chaque étape à la racine du workspace. Créez les répertoires parents pour les fichiers indiqués et remplacez tous les paramètres fictifs marqués <comme ceci>.
- Chaque étape repart de l'état obtenu à la fin de la précédente.
- Le code final se trouve dans `apps/api/` et `apps/web/` dans votre monorepo.

## Prérequis {#prerequisites}

- [Node.js pour le service et le superviseur](../getting-started/installation.md#prerequisites)
- pnpm 12 avec [routage de registre du projet](../getting-started/package-registry.md#pnpm)
- Docker pour PostgreSQL en local et pour l'étape de déploiement
- Le client `psql` pour les fichiers SQL des étapes 2 et 3
- Un éditeur de code (VS Code recommandé pour TypeScript)

## Ce que ce tutoriel suppose que vous savez {#what-this-tutorial-assumes-you-know}

- TypeScript au niveau « j'ai déjà mis une vraie application en production ».
- React au niveau « useState + useEffect ».
- Quelques notions de SQL.
- Les bases de Git.

Ce dont vous **n'avez pas** besoin :

- D'expérience avec l'injection de dépendances (nous l'introduirons au besoin).
- De connaître les frameworks RPC (Netron s'expliquera de lui-même).
- Des décorateurs (au niveau TypeScript, acquis par l'exemple).

## Une fois terminé {#when-youre-done}

Vous saurez comment :
- Définir un service Titan et l'exposer via Netron.
- Utiliser efficacement le conteneur d'injection de dépendances.
- Brancher l'authentification et le RLS.
- Construire une interface React avec typage de bout en bout.
- Tester à chaque couche.
- Déployer en production.

Approfondissez ensuite avec la [documentation de référence](../intro.md) — chaque module, chaque API, chaque recette.
