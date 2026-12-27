---
sidebar_position: 1
id: "fr/titan/migrations/index"
slug: "/fr/docs/titan/migrations"
title: "Guides de migration"
description: "Migrez un service existant vers Titan — une préoccupation à la fois."
locale: "fr"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Guides de migration {#migration-guides}

Vous venez d'un autre framework ou d'une stack Node sur mesure ? Ces guides couvrent les points de départ les plus courants et montrent à quoi correspond chaque élément dans Titan.

Le conseil valable dans tous les cas : **migrez une préoccupation à la fois**. N'essayez pas de basculer toute la base de code vers Titan en une seule PR. Commencez par l'une des options suivantes :

- Un nouveau module fonctionnel — écrivez-le à la manière de Titan ; tout le reste demeure inchangé.
- Une préoccupation existante (authentification, métriques, planification) — remplacez uniquement celle-ci et laissez la logique métier intacte.
- La couche d'amorçage — déplacez le point d'entrée de l'application dans `Application.create` de Titan ; conservez vos services existants en tant que fournisseurs `@Injectable`.

## Guides {#guides}

| Source                                        | Ce que vous conservez, ce que vous remplacez                   |
| --------------------------------------------- | -------------------------------------------------------------- |
| [Depuis NestJS](./from-nestjs.md)             | La plupart des concepts correspondent 1:1 ; les différences portent sur les noms de décorateurs, `Netron` pour le RPC et le cycle de vie |
| [Depuis Express / Fastify brut](./from-express.md) | Ajoutez de la structure : système de modules, conteneur DI, cycle de vie, RPC typé |
| [Depuis prom-client](./from-prom-client.md)   | Remplacez uniquement la couche de métriques — conservez tout le reste |

## Modèles courants quelle que soit la source {#common-patterns-regardless-of-source}

### Strangler fig — module par module {#strangler-fig--module-by-module}

La stratégie de migration la plus sûre est le modèle **strangler fig** (figuier étrangleur) :

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

À chaque étape, l'application démarre, les tests passent et la production reste disponible.

### Passerelle au démarrage {#boot-time-bridging}

Si votre application existante possède son propre amorçage, encapsulez-le avec `Application.create({ providers: [...] })` de Titan :

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

Le code existant continue de fonctionner ; les nouveaux modules Titan peuvent s'y injecter via `@Inject` ; vous migrez à votre propre rythme.

### Passerelles bidirectionnelles {#two-way-bridges}

Un service Titan peut appeler une fonction existante ; une fonction existante peut appeler un service Titan via le conteneur. Utilisez cette approche pour migrer progressivement sans dupliquer la logique.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Tests pendant la migration {#testing-during-migration}

Exécutez le nouveau code avec les mêmes tests d'intégration que l'ancien code. Si vous pouvez substituer les implémentations dans l'injection de dépendances (DI), vous pouvez :

1. Exécuter les tests sur l'implémentation existante — vert.
2. Basculer la liaison DI vers l'implémentation Titan — relancer les tests — vert.
3. Supprimer l'ancien code.

Cela permet de détecter immédiatement toute dérive comportementale.

## Voir aussi {#see-also}

- [Bonnes pratiques / Structurer les services](../best-practices/structuring-services.md) — où placer les services à la manière de Titan
- [Système de modules / Définir des modules](../modules-system/defining-modules.md) — la nouvelle unité de composition
- [Tests](../testing/overview.md) — comment vérifier la migration
