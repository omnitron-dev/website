---
sidebar_position: 1
id: "fr/titan/recipes/index"
slug: "/fr/docs/titan/recipes"
title: "Recettes"
description: "Compositions multimodules de bout en bout pour les backends courants."
locale: "fr"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Recettes {#recipes}

Les pages dédiées à chaque module couvrent le rôle de chacun d'eux. Cette section montre comment ils se **composent** — des piles réelles pour les architectures backend les plus courantes, avec les configurations `forRoot` complètes et le câblage inter-modules qui les fait fonctionner ensemble.

Chaque recette se lit de haut en bas : choisissez celle qui correspond à votre charge de travail, copiez l'`AppModule`, remplacez les variables d'environnement et déployez.

## Recettes {#recipes-1}

| Recette                                                                      | Cas d'usage                                                           |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Pile de service API](./api-service.md)                                      | API HTTP / WS publique : authentification, base de données, cache, limitation de débit, santé, métriques |
| [Flotte de workers](./worker-fleet.md)                                       | Tâches en arrière-plan entre pods : gestionnaire de processus, verrou distribué, planificateur, métriques |
| [Pile d'observabilité](./observability-stack.md)                             | Journaux / métriques / traces / santé, expédiés via le relais         |
| [Pipeline de notifications](./notifications-pipeline.md)                     | Producteur → file d'attente → worker → canaux, avec limitation de débit + préférences |
| [SaaS multi-locataire](./multi-tenant-saas.md)                               | Base de données isolée par RLS, injection contextuelle, limites de débit par locataire |

## Comment lire une recette {#how-to-read-a-recipe}

Chaque recette suit la même structure :

1. **Forme** — de quel type de backend il s'agit et quand y recourir.
2. **Diagramme d'architecture** — les modules impliqués et la façon dont ils échangent les données.
3. **`AppModule`** — le module racine canonique avec chaque `forRoot` nécessaire.
4. **Notes de câblage inter-modules** — les points non triviaux : quel jeton du module A est consommé par le module B, quel ordre importe, quelles valeurs de configuration doivent concorder.
5. **Liste de contrôle de production** — ce qu'il faut vérifier avant la mise en production.

## Carte des dépendances des modules {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

Utilisez cette carte pour planifier votre pile : partez de la charge de travail (API / worker / notifications) et remontez les dépendances.
