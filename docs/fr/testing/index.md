---
sidebar_position: 1
id: "fr/testing/index"
slug: "/fr/docs/testing"
title: "Vue d'ensemble"
description: "Comment tester les applications construites sur cette pile — tests unitaires, d'intégration, multi-runtimes et E2E."
locale: "fr"
canonicalId: "testing/index"
canonicalSha256: "8d5b0b104198c7a5"
---

# Tests {#testing}

Un guide pragmatique pour tester sur cette pile. Il couvre quatre niveaux : des tests unitaires d'une classe unique aux tests E2E pilotant une véritable application React via un véritable client Netron.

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
| **Unitaire** | Classe / fonction unique | Vitest | μs–ms | Logique pure |
| **Module** | Graphe DI + mocks | Vitest + `Container` / `createTestModule` | ms | Interaction entre services |
| **Intégration** | Application réelle, infra en mémoire | Vitest + utilitaires de test Titan | quelques dizaines de ms | Flux inter-modules |
| **E2E** | Démon réel, client réel | Vitest / Playwright | secondes | Système complet |

## Outillage {#tooling}

| Paquet | Rôle |
| ------ | ---- |
| [`vitest`](https://vitest.dev/) | L'exécuteur de tests. ESM natif, TypeScript, rapide. |
| [`@omnitron-dev/testing`](./testing-package.md) | Assistants multi-runtimes + primitives asynchrones + utilitaires de test spécifiques à Titan |
| [`@playwright/test`](https://playwright.dev/) | Automatisation de navigateur E2E. Utilisé par l'application web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` pour les composants React qui appellent Netron |
| Bases de données de test | Bases PostgreSQL dédiées avec les véritables migrations de l'application ; jamais la base du démon en cours d'exécution |

Les suites d'intégration SQL d'Omnitron créent une base de données par suite sur le serveur PostgreSQL de test et la suppriment une fois terminées. `pnpm test:ci` gère les services de test pour l'exécution complète de l'espace de travail. Un serveur de test absent est signalé comme un test ignoré avec un motif ; cela ne prouve pas que le comportement SQL a réussi.

## Organisation des fichiers {#what-lives-where}

- **Les tests unitaires et de module** vivent à côté du code : `src/foo.ts` + `src/__tests__/foo.test.ts`.
- **Les tests d'intégration** vivent dans `<package>/test/` ou `<app>/test/`.
- **Les tests E2E** vivent dans `<app>/e2e/` (Playwright par convention).
- **Les tests de performance et de charge** se trouvent dans `<package>/benchmark/`.

## Les quatre pages {#the-four-pages}

| Page | Ce qu'elle couvre |
| ---- | ----------------- |
| [Référence du paquet de test](./testing-package.md) | API `@omnitron-dev/testing` — assistants asynchrones, adaptateurs de runtime, primitives de mock |
| [Modèles d'intégration](./integration.md) | `createTestModule` + `createApplication()`, base de données en mémoire, fausses horloges, nettoyage de base de données |
| [Tests multi-runtimes](./cross-runtime.md) | Même source de tests exécutée sur Node + Bun + Deno |
| [Tests de composants React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, périmètres d'erreur |

Plus la référence de test par module :
[Titan / Tests / Modules](../titan/testing/modules.md) — des recettes de mock pour les modules couverts sur cette page.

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

Pas de DI, pas d'asynchrone, pas de mocks : uniquement des fonctions et leurs assertions attendues.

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

Le conteneur DI est réel ; les dépendances sont mockées via le mécanisme de surcharge.

### Intégration {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    // Application.create() has no `overrides` option — use createTestModule()
    // with `providers` overrides and build the Application from it.
    const mod = createTestModule({
      modules:   [new AppModule()],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
    });
    const app = await mod.createApplication();
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await mod.cleanup();
    }
  });
});
```

Véritable `Application`, véritable DI, véritable flux inter-modules : seule l'intégration la plus externe (le service d'envoi d'e-mails) est simulée.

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

Véritable démon, véritable application React, véritable navigateur. Couche la plus lente ; à exécuter avec parcimonie.

## Mocking par module {#per-module-mocking}

Pour chacun des 17 modules Titan autonomes, le moyen le plus simple d'obtenir un mock se trouve dans [Titan / Tests / Modules](../titan/testing/modules.md).
Quelques liens rapides :

| Module | Modèle |
| ------ | ------ |
| `ConfigModule` | `useValue` pour ConfigService avec `get: () => ...` |
| `LoggerModule` | `createNullLogger()` depuis `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite en mémoire ou Postgres avec rollback de transaction |
| `TitanCacheModule` | L1 en mémoire uniquement |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` pour le service JWT renvoyant des revendications prédéfinies |
| `TitanMetricsModule` | Stockage `'memory'` ; assertion via un espion sur `recordTyped` |
| `TitanHealthModule` | Un indicateur renvoyant `'healthy'` |

Chaque module propose un extrait « Mock minimal » sur sa page.

## Bonnes pratiques {#best-practices}

- **Testez au niveau le plus bas qui prouve le comportement.** Un test unitaire vaut mieux qu'un test de module, qui vaut mieux qu'un test d'intégration pour la même assertion — à une vitesse 1000× supérieure.
- **Une assertion par intention comportementale.** Plusieurs `expect` conviennent ; plusieurs intentions dans un même test rendent les échecs difficiles à lire.
- **Une véritable DI pour les tests de module.** Mocker le conteneur masque des bogues de câblage qui surviendront en production.
- **Une véritable Application pour les tests d'intégration.** Mocker le cycle de vie masque des bogues d'ordonnancement.
- **Rollback de transaction pour les tests de base de données.** Plus rapide et isolé. Aucun code de nettoyage répétitif.
- **`disableGracefulShutdown: true`** sur `Application.create` en test pour ignorer l'installation des gestionnaires de signaux.
- **Exécutez les tests en parallèle.** Vitest le fait par défaut — gardez vos tests indépendants (aucun état de module partagé, aucune ligne de base de données partagée).

## Anti-modèles {#anti-patterns}

- **Mocker le framework.** Mocker `Application` ou `Container` signifie que vous ne testez pas votre code — vous testez le mock.
- **Attendre avec un délai pour l'asynchrone.** Utilisez les minuteurs factices de Vitest ou `await someEvent` — `await delay(100)` est une source de tests instables.
- **Tout miser sur l'E2E.** L'E2E détecte les bogues d'intégration, mais ralentit la boucle de développement. Faites descendre les assertions vers le bas de la pyramide.
- **Des fichiers de test à côté de `dist/`.** Les tests doivent s'exécuter depuis les sources ; les tests compilés finissent par diverger.

## Voir aussi {#see-also}

- [Référence du paquet de test](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Tests](../titan/testing/overview.md) — guide au niveau du framework
- [Titan / Tests / Modules](../titan/testing/modules.md) — recettes de mock par module
- [Tests Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
