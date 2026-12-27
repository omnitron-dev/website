---
sidebar_position: 1
id: "fr/testing/index"
slug: "/fr/docs/testing"
title: "Vue d'ensemble"
description: "Comment tester les applications construites sur cette pile — tests unitaires, d'intégration, multi-runtimes et E2E."
locale: "fr"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# Tests {#testing}

Un guide pragmatique pour tester sur cette pile. Il couvre quatre
niveaux — des tests unitaires d'une classe isolée aux tests E2E
pilotant une véritable application React via un véritable client Netron.

## La pyramide {#the-pyramid}

```mermaid
flowchart TB
  E2E[E2E — Playwright<br/>real browser, real daemon, real DB]
  Integration[Integration — Vitest<br/>real Application, in-memory infra]
  Module[Module — Vitest<br/>real DI container, mocked deps]
  Unit[Unit — Vitest<br/>plain classes, no DI]

  Unit --> Module --> Integration --> E2E

  style Unit fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  style Module fill:#fff8e1,stroke:#fb8c00,color:#e65100
  style Integration fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  style E2E fill:#fce4ec,stroke:#d81b60,color:#880e4f
```

| Niveau | Quoi | Outil | Vitesse | Quand |
| ------ | ---- | ----- | ------- | ----- |
| **Unitaire** | Classe / fonction isolée | Vitest | μs–ms | Logique pure |
| **Module** | Graphe d'injection de dépendances + mocks | Vitest + `Application.create({ overrides })` | ms | Interaction entre services |
| **Intégration** | Application réelle, infrastructure en mémoire | Vitest + utilitaires de test Titan | Quelques dizaines de ms | Flux inter-modules |
| **E2E** | Démon réel, client réel | Vitest / Playwright | Secondes | Système complet |

## Outillage {#tooling}

| Paquet | Rôle |
| ------ | ---- |
| [`vitest`](https://vitest.dev/) | Le lanceur de tests. ESM natif, TypeScript, rapide. |
| [`@omnitron-dev/testing`](./testing-package.md) | Utilitaires multi-runtimes + primitives asynchrones + code de liaison spécifique à Titan |
| [`@playwright/test`](https://playwright.dev/) | Automatisation de navigateur E2E. Utilisé par l'application web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` pour les composants React qui appellent Netron |
| Bases de données de fixtures de test | Bases PostgreSQL dédiées avec les véritables migrations de l'application ; jamais la base du démon en cours d'exécution |

Les suites d'intégration SQL d'Omnitron créent une base de données par suite sur le serveur
PostgreSQL de test et la suppriment une fois terminée. `pnpm test:ci` gère les services
de test pour l'exécution complète du workspace. Un serveur de test manquant est signalé
comme ignoré (skip) avec un motif ; cela ne prouve pas que le comportement SQL a réussi.

## Où se trouve quoi {#what-lives-where}

- **Les tests unitaires + de module** se trouvent à côté du code : `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Les tests d'intégration** se trouvent dans `<package>/test/` ou `<app>/test/`.
- **Les tests E2E** se trouvent dans `<app>/e2e/` (Playwright par convention).
- **Les tests de performance + charge** se trouvent dans `<package>/benchmark/`.

## Les quatre pages {#the-four-pages}

| Page | Contenu couvert |
| ---- | --------------- |
| [Référence du paquet de test](./testing-package.md) | API de `@omnitron-dev/testing` — assistants asynchrones, adaptateurs de runtime, primitives de mock |
| [Modèles d'intégration](./integration.md) | `Application.create({ overrides })`, base de données en mémoire, horloges simulées, annulation de transaction |
| [Tests multi-runtimes](./cross-runtime.md) | Même code source de test exécuté sur Node + Bun + Deno |
| [Tests de composants React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, bornes d'erreur |

Plus la référence de test par module :
[Titan / Tests / Modules](../titan/testing/modules.md) —
recettes de mock pour les modules présentés sur cette page.

## Référence rapide — un test par niveau {#quick-reference--one-test-per-level}

### Unitaire {#unit}

```typescript
import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotal } from './invoice.js';

describe('calculateInvoiceTotal', () => {
  it('sums line items with tax', () => {
    expect(calculateInvoiceTotal([
      { qty: 2, price: '10.00', taxRate: 0.08 },
      { qty: 1, price: '5.00',  taxRate: 0.08 },
    ])).toBe('27.00');
  });
});
```

Pas d'injection de dépendances, pas d'asynchrone, pas de mocks — uniquement des fonctions et leurs
assertions.

### Module {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container, Scope } from '@omnitron-dev/titan/nexus';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('reads from the repo', async () => {
    const container = new Container();
    const fakeRepo  = { findById: vi.fn().mockResolvedValue(MOCK_USER) };

    // Container.register takes the token separately — the { provide, … }
    // form is for a module's `providers` array, not for this call.
    container.register(UserRepo, { useValue: fakeRepo });
    container.register(UsersService);          // a bare class is its own token

    const service = await container.resolveAsync(UsersService);
    const user    = await service.findById('u_42');

    expect(user).toEqual(MOCK_USER);
    expect(fakeRepo.findById).toHaveBeenCalledWith('u_42');
  });
});
```

Le conteneur d'injection de dépendances est réel ; les dépendances sont mockées via le
mécanisme de substitution (override).

### Intégration {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = await Application.create({
      modules:   [AppModule],
      overrides: [{ provide: MAILER_TOKEN, useClass: FakeMailer }],
      disableGracefulShutdown: true,
    });
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await app.stop();
    }
  });
});
```

Véritable `Application`, véritable injection de dépendances, véritable flux inter-modules — seule
l'intégration la plus externe (le service d'envoi d'e-mails) est simulée.

### E2E {#e2e}

```typescript
// e2e/sign-in.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

test('user signs in', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

Véritable démon, véritable application React, véritable navigateur. C'est la couche la plus lente ;
exécutez-la avec parcimonie.

## Mock par module {#per-module-mocking}

Pour chacun des 14 modules Titan, la façon la plus simple de créer un mock
se trouve dans [Titan / Tests / Modules](../titan/testing/modules.md).
Quelques liens rapides :

| Module | Modèle |
| ------ | ------ |
| `ConfigModule` | `useValue` ConfigService avec `get: () => ...` |
| `LoggerModule` | `createNullLogger()` depuis `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite en mémoire ou Postgres avec annulation de transaction |
| `TitanCacheModule` | En mémoire L1 uniquement |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | Service JWT `useValue` qui renvoie des revendications prédéfinies |
| `TitanMetricsModule` | Stockage `'memory'` ; vérifiez via un espion `recordTyped` |
| `TitanHealthModule` | Un indicateur renvoyant `'healthy'` |

Chaque module propose un extrait « Mock minimal » sur sa page.

## Bonnes pratiques {#best-practices}

- **Testez au niveau le plus bas qui prouve le comportement.** Un test unitaire
  bat un test de module qui bat un test d'intégration pour la même
  assertion — à une vitesse 1000× supérieure.
- **Une assertion par intention comportementale.** Plusieurs `expect`
  conviennent ; plusieurs intentions par test rendent les échecs difficiles à lire.
- **Une véritable injection de dépendances pour les tests de module.** Mocker le conteneur masque
  les bogues de câblage que la production rencontrera.
- **Une véritable `Application` pour les tests d'intégration.** Mocker le cycle
  de vie masque les bogues d'ordonnancement.
- **L'annulation de transaction pour les tests de base de données.** Plus rapide et isolé. Aucun
  code de nettoyage répétitif.
- **`disableGracefulShutdown: true`** sur `Application.create` en test
  pour ignorer l'installation des gestionnaires de signaux.
- **Exécutez les tests en parallèle.** Vitest le fait par défaut — gardez
  les tests indépendants (pas d'état de module partagé, pas de lignes de base de données partagées).

## Anti-modèles {#anti-patterns}

- **Mocker le framework.** Mocker `Application` ou
  `Container` signifie que vous ne testez pas votre code — vous
  testez le mock.
- **Faire des pauses pour l'asynchrone.** Utilisez les minuteurs simulés de Vitest ou
  `await someEvent` — `await delay(100)` est une source de tests instables.
- **Tout miser sur le E2E.** Les tests E2E détectent les bogues d'intégration, mais ralentissent
  la boucle de développement. Faites descendre vos assertions dans la pyramide.
- **Des fichiers de test à côté de `dist/`.** Les tests doivent s'exécuter à partir du
  code source ; les tests compilés finissent par dériver.

## Voir aussi {#see-also}

- [Référence du paquet de test](./testing-package.md) — API de `@omnitron-dev/testing`
- [Titan / Tests](../titan/testing/overview.md) — guide au niveau du framework
- [Titan / Tests / Modules](../titan/testing/modules.md) — recettes de mock par module
- [Tests React avec Netron](../frontend/netron/testing.md) — `TestNetronProvider`
