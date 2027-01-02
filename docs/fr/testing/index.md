---
sidebar_position: 1
id: "fr/testing/index"
slug: "/fr/docs/testing"
title: "Vue d’ensemble"
description: "Comment tester les applications basées sur cette pile — tests unitaires, d’intégration, multi-runtimes et E2E."
locale: "fr"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# Tests {#testing}

Un guide pragmatique pour tester sur cette pile technique. Il couvre quatre
niveaux — des tests unitaires d’une seule classe aux tests E2E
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
| ----- | ---- | ---- | ----- | ---- |
| **Unitaire** | Classe ou fonction unique | Vitest | μs–ms | Logique pure |
| **Module** | Graphe d’injection de dépendances + mocks | Vitest + `Container` / `createTestModule` | ms | Interaction entre services |
| **Intégration** | Véritable application, infrastructure en mémoire | Vitest + utilitaires de test Titan | Quelques dizaines de ms | Flux inter-modules |
| **E2E** | Véritable démon, véritable client | Vitest / Playwright | Quelques secondes | Système complet |

## Outillage {#tooling}

| Paquet | Rôle |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | L’exécuteur de tests. ESM natif, TypeScript, rapide. |
| [`@omnitron-dev/testing`](./testing-package.md) | Assistants multi-runtimes + primitives asynchrones + utilitaires de test spécifiques à Titan |
| [`@playwright/test`](https://playwright.dev/) | Automatisation de navigateur E2E. Utilisé par l’application web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` pour les composants React qui appellent Netron |
| Bases de données de fixtures de test | Bases PostgreSQL dédiées avec de véritables migrations d’application ; jamais la base du démon en cours d’exécution |

Les suites d’intégration SQL d’Omnitron créent une base de données par suite sur le
serveur PostgreSQL de test et la suppriment une fois terminées. `pnpm test:ci` gère les services
de test pour l’exécution complète de l’espace de travail. Un serveur de test manquant est signalé comme
ignoré (skip) avec un motif ; cela ne prouve pas que le comportement SQL est valide.

## Emplacement des fichiers {#what-lives-where}

- **Les tests unitaires et de module** se trouvent à côté du code : `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Les tests d’intégration** se trouvent dans `<package>/test/` ou `<app>/test/`.
- **Les tests E2E** se trouvent dans `<app>/e2e/` (Playwright par convention).
- **Les tests de performance et de charge** se trouvent dans `<package>/benchmark/`.

## Les quatre pages {#the-four-pages}

| Page | Ce qu’elle couvre |
| ---- | -------------- |
| [Référence du paquet de test](./testing-package.md) | API `@omnitron-dev/testing` — assistants asynchrones, adaptateurs de runtime, primitives de mock |
| [Modèles d’intégration](./integration.md) | `createTestModule`, `Application.create()`, base en mémoire, horloges simulées, nettoyage de base de données |
| [Tests multi-runtimes](./cross-runtime.md) | Même code source de test exécuté sur Node + Bun + Deno |
| [Tests de composants React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, limites d’erreur (error boundaries) |

À cela s’ajoute la référence de test par module :
[Titan / Tests / Modules](../titan/testing/modules.md) —
recettes de mocks pour les modules couverts sur cette page.

## Aide-mémoire — un test par niveau {#quick-reference--one-test-per-level}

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

Pas d’injection de dépendances, pas d’asynchrone, pas de mocks — uniquement des fonctions et leurs
assertions.

### Module {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container } from '@omnitron-dev/titan/nexus';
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

Le conteneur d’injection de dépendances est réel ; les dépendances sont mockées via le
mécanisme de substitution.

### Intégration {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = new Application({
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    await app.start();

    try {
      const users  = app.container.resolve(UsersService);
      const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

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
l’intégration la plus externe (l’envoi d’e-mails) est simulée. (`app.resolve()` est synchrone ; utilisez
`await app.resolveAsync()` pour les fournisseurs de fabrique asynchrones.)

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

Véritable démon, véritable application React, véritable navigateur. Couche la plus lente ; à exécuter
avec parcimonie.

## Mocks par module {#per-module-mocking}

Pour chacun des 17 modules autonomes de Titan, la façon la plus simple d’obtenir un mock
se trouve dans [Titan / Tests / Modules](../titan/testing/modules.md).
Quelques liens rapides :

| Module | Modèle |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService avec `get: () => ...` |
| `LoggerModule` | `createNullLogger()` depuis `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite en mémoire ou Postgres avec annulation de transaction (rollback) |
| `TitanCacheModule` | En mémoire uniquement (L1) |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` service JWT qui retourne des revendications prédéfinies |
| `TitanMetricsModule` | stockage `'memory'` ; assertion via un espion sur `recordTyped` |
| `TitanHealthModule` | Un indicateur retournant `'healthy'` |

Chaque module propose un extrait « Mock minimal » sur sa page.

## Bonnes pratiques {#best-practices}

- **Testez au niveau le plus bas qui prouve le comportement.** Un test
  unitaire vaut mieux qu’un test de module qui vaut mieux qu’un test d’intégration pour la
  même assertion — avec une vitesse 1000× supérieure.
- **Une assertion par intention comportementale.** Plusieurs `expect` sont
  acceptables ; plusieurs intentions par test rendent les échecs difficiles à lire.
- **Une véritable injection de dépendances pour les tests de module.** Mocker le conteneur masque
  les erreurs de câblage que vous rencontrerez en production.
- **Une véritable Application pour les tests d’intégration.** Mocker le
  cycle de vie masque les erreurs d’ordonnancement.
- **Annulation de transaction (rollback) pour les tests de base de données.** Plus rapide et isolé. Aucun
  code répétitif de nettoyage.
- **`processHandlers: false`** (éventuellement accompagné de `disableGracefulShutdown: true`) dans `Application.create` pour les tests
  afin d’ignorer l’installation des gestionnaires de signaux `SIGINT`/`SIGTERM`.
- **Exécutez les tests en parallèle.** Vitest le fait par défaut — gardez
  les tests indépendants (aucun état de module partagé, aucune ligne de base de données partagée).

## Anti-modèles {#anti-patterns}

- **Mocker le framework.** Mocker `Application` ou
  `Container` signifie que vous ne testez pas votre code — vous
  testez le mock.
- **Utiliser des délais d’attente pour l’asynchrone.** Utilisez les minuteurs simulés de Vitest ou
  `await someEvent` — `await delay(100)` est une source de tests instables.
- **Tout miser sur l’E2E.** Les tests E2E détectent les bogues d’intégration mais ralentissent
  la boucle de développement. Descendez vos assertions dans la pyramide.
- **Fichiers de test aux côtés de `dist/`.** Les tests doivent être exécutés depuis les
  sources ; les tests compilés finissent par diverger.

## Voir aussi {#see-also}

- [Référence du paquet de test](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Tests](../titan/testing/overview.md) — guide au niveau du framework
- [Titan / Tests / Modules](../titan/testing/modules.md) — recettes de mocks par module
- [Tests Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
