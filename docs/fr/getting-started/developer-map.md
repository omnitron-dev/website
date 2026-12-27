---
id: "fr/getting-started/developer-map"
slug: "/fr/docs/getting-started/developer-map"
title: "Carte du développeur"
description: "Itinéraires directs d'une tâche de développement vers le guide, la référence d'API et l'étape de vérification."
locale: "fr"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# Carte du développeur {#developer-map}

Choisissez la tâche que vous réalisez en ce moment. Chaque itinéraire relie un guide pratique à
la référence nécessaire lorsque l'application gagne en complexité.

## Construire un backend {#build-a-backend}

| Tâche | Guide | Vérification |
| --- | --- | --- |
| Configurer l'accès aux paquets | [Configuration du registre](./package-registry.md) | Lire les métadonnées du paquet et vérifier l'hôte d'archive |
| Démarrer un service | [Démarrage rapide](./quickstart.md) · [Cycle de vie](../titan/application/lifecycle.md) | Compiler, effectuer un appel RPC, arrêter proprement |
| Organiser les dépendances | [Système de modules](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | Résoudre le graphe et tester les substitutions |
| Stocker des données | [Base de données](../titan/modules/database.mdx) | Exécuter les migrations et tester l'annulation de transaction |
| Authentifier les appels | [Émission de jetons](../auth/token-issuance.md) · [Authentification RPC](../titan/netron/authentication.md) | Tester des identifiants manquants, expirés et insuffisants |
| Isoler les locataires | [Gardes de contexte](../titan/modules/rls.md) · [Base de données](../titan/modules/database.mdx) | Tenter une lecture et une écriture inter-locataires |
| Coordonner le travail | [Verrous](../titan/modules/lock.mdx) · [Planificateur](../titan/modules/scheduler.mdx) | Tester la perte de verrou, les tâches qui se chevauchent et l'arrêt |
| Récupérer après défaillance de dépendances | [Résilience](../titan/resilience/overview.md) | Tester le délai d'attente, l'épuisement et la reprise |

## Construire une interface {#build-an-interface}

| Tâche | Guide | Vérification |
| --- | --- | --- |
| Appeler RPC depuis n'importe quelle UI | [Client navigateur](../frontend/netron/browser.md) | Se connecter, appeler, gérer une erreur typée, se déconnecter |
| Interroger depuis React | [Liaisons React](../frontend/netron/react.md) · [Mise en cache](../frontend/netron/caching.md) | Chargement, état vide, erreur, mutation et invalidation |
| Composer un écran | [Composants Prism](../frontend/prism/components.md) · [Mises en page](../frontend/prism/layouts.md) | Navigation au clavier et fenêtre étroite |
| Capturer des saisies | [Formulaires](../frontend/prism/forms.md) | Validation côté client et rejet côté serveur |
| Persister les préférences | [État](../frontend/prism/state.md) · [Thème](../frontend/prism/theme.md) | Hydratation et migration d'état persisté |
| Appeler un point de terminaison REST | [Client HTTP](../frontend/prism/http.md) | Annulation et politique de nouvelle tentative explicite |
| Adapter le code source des composants | [CLI Prism](../frontend/prism/cli.md) | Examiner le code copié et le diff du registre |
| Valider l'accessibilité | [Accessibilité](../frontend/prism/accessibility.md) | Focus, étiquettes, les deux thèmes et zoom |

## Tester et exploiter {#test-and-operate}

| Tâche | Guide | Vérification |
| --- | --- | --- |
| Tester un module | [Tests](../testing/index.md) · [Utilitaires de test](../testing/testing-package.md) | Attendre le nettoyage ; isoler l'état et le stockage |
| Superviser les applications | [Opérations](../omnitron/overview.md) · [Configuration](../omnitron/configuration.md) | Santé, redémarrage et comportement à l'arrêt |
| Livrer une version | [Cycle de vie des versions](../omnitron/releases.md) | Construire, valider les jalons, déployer, attester et répéter le retour arrière |
| Diagnostiquer un déploiement | [CLI](../omnitron/cli.md) · [Observabilité](../omnitron/observability.md) | Inspecter le runtime réel et ses résultats de diagnostic |
| Préparer la production | [Préparation à la production](../deployment/production-readiness.md) | Tester les procédures de panne et de reprise |

## Créer des projets et automatiser les tâches {#projects-and-automation}

| Tâche | Guide | Vérification |
| --- | --- | --- |
| Choisir un modèle de départ | [Projets et piles](../omnitron/projects.md#choose-a-project) | Exécuter le service généré, l'opération de base de données ou la tâche Xec |
| Connecter une équipe d'agents | [Agent Studio](../omnitron/studio.md#team-room) | Assigner une tâche délimitée et inspecter son résultat dans le salon du projet |
| Réagir à un événement hôte | [Flux d'événements](../omnitron/flows.md#disk-space) | Prévisualiser les relevés normaux, d'espace faible et de reprise avant l'activation |
| Inspecter une exécution interrompue | [Pipelines](../omnitron/automation.md) | Comparer les résultats d'étapes avec les reçus distants avant de reprendre |

## Trouver l'API exacte {#find-the-exact-api}

Utilisez l'[index des paquets](../reference/packages.md) pour choisir une dépendance
et l'[index des API](../reference/api-index.mdx) pour trouver un export ou un chemin
d'importation. La [carte des modules](../titan/modules/module-map.mdx) explique la composition.
Le [glossaire](../reference/glossary.md) clarifie la terminologie.

Les pages marquées **RFC de conception** décrivent une architecture applicative qui nécessite
une implémentation supplémentaire. Consultez la référence du module livré avant
d'adopter la structure de code d'une RFC.
