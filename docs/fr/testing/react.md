---
sidebar_position: 5
id: "fr/testing/react"
slug: "/fr/docs/testing/react"
title: "Tests React"
description: "Tester les composants React qui appellent Netron — modèles d'utilisation de TestNetronProvider."
locale: "fr"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# Tests React {#react-testing}

Les composants construits sur `netron-react` nécessitent des mocks RPC ; les composants Prism nécessitent un `<PrismProvider>`. Cette page couvre les deux avec des modèles évolutifs.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Fournisseur | Quand l'utiliser |
| -------- | ---- |
| **`TestNetronProvider`** (depuis `@omnitron-dev/netron-react/test`) | Tests avec un seul backend |
| **`MultiBackendProvider`** (depuis `@omnitron-dev/netron-react`, alimenté par un client mock) | Tests multi-backend |

`TestNetronProvider` construit un substitut de `NetronReactClient` (via `createTestClient`) qui intercepte les appels RPC et renvoie les données prédéfinies issues de ses `mocks`.

## Mock mono-backend {#single-backend-mock}

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { UserCard } from './UserCard.js';

describe('UserCard', () => {
  it('renders user email', async () => {
    render(
      <TestNetronProvider
        testConfig={{
          mocks: [
            { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
          ],
        }}
      >
        <UserCard userId="1" />
      </TestNetronProvider>
    );

    await screen.findByText('a@b.c');
  });
});
```

Deux éléments :

- **`testConfig.mocks`** — un tableau d'entrées `MockResponse`
  (`{ service, method, response?, error?, delay? }`). La méthode
  `invoke` du client de test effectue la correspondance sur
  `service.method` et renvoie la `response` prédéfinie (ou lève `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — enveloppe votre
  composant dans un `NetronProvider` adossé au client de test.

Pour adapter le comportement selon les arguments d'appel, construisez un objet de service avec **`createMockService<T>(implementations)`** (méthodes asynchrones, n'importe quel sous-ensemble de l'interface) et injectez-le en tant que service du client.

## Mock multi-backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Utilise directement le `<MultiBackendProvider>` de production — fournissez un client multi-backend mock qui respecte le même contrat de routage.

## Avec les composants Prism {#with-prism-components}

Les composants Prism ont besoin d'un `<PrismProvider>` pour le thème et l'hôte de snackbars. Enveloppez une seule fois à la frontière du test :

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

import { TestNetronProvider, type TestClientConfig }
  from '@omnitron-dev/netron-react/test';
import type { NetronReactClient } from '@omnitron-dev/netron-react';

function TestProviders({ children, testConfig, client }: {
  children: React.ReactNode;
  testConfig?: TestClientConfig;
  client?: NetronReactClient;
}) {
  return (
    <PrismProvider defaultSettings={{ mode: 'light' }}>
      <TestNetronProvider client={client} testConfig={testConfig}>
        {children}
      </TestNetronProvider>
    </PrismProvider>
  );
}

// In a test:
render(
  <TestProviders testConfig={{ mocks: [{ service: 'users', method: 'list', response: users }] }}>
    <UsersPage />
  </TestProviders>
);
```

Pour les tests qui utilisent des blocs (`<DataGridBlock>`, `<AuthBlock>`, …), cet enveloppement est obligatoire.

## États de chargement et d'erreur {#loading--error-states}

```tsx
it('shows skeleton while loading', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{ service: 'users', method: 'getUser', response: user, delay: 100 }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  expect(screen.getByTestId('skeleton')).toBeInTheDocument();
  await screen.findByText('a@b.c');
  expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
});

it('shows error on NOT_FOUND', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{
          service: 'users',
          method:  'getUser',
          error:   new TitanError({ code: ErrorCode.NOT_FOUND, message: 'not found' }),
        }],
      }}
    >
      <UserCard userId="missing" />
    </TestNetronProvider>
  );

  await screen.findByText(/not found/i);
});
```

## Assertions sur les mutations {#mutation-assertions}

```tsx
import { createTestClient, createMockService } from '@omnitron-dev/netron-react/test';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const invite = vi.fn(async () => ({ id: 'new', email: 'x@y.z' }));
  const usersMock = createMockService<UserService>({ invite });

  const client = createTestClient();
  client.service = (() => usersMock) as never;   // inject the mock service

  render(
    <TestProviders client={client}>
      <InviteForm />
    </TestProviders>
  );

  await user.type(screen.getByLabelText('Email'), 'x@y.z');
  await user.click(screen.getByRole('button', { name: 'Invite' }));

  await waitFor(() => {
    expect(invite).toHaveBeenCalledWith({ email: 'x@y.z' });
  });
});
```

`useMutation` expose `isLoading` pendant l'exécution de la requête (et non `isPending`), ainsi que `isSuccess` / `isError` / `data`.

## Abonnements {#subscriptions}

Pour les RPC en streaming consommés par `useSubscription`, construisez un service dont la méthode renvoie un itérable asynchrone avec `createMockService`, puis injectez-le en tant que service du client :

```tsx
import { createTestClient, createMockService } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

it('updates on stream events', async () => {
  const orders = createMockService<OrderService>({
    watchAll: async function* () {
      yield { type: 'created', orderId: '1' };
      yield { type: 'updated', orderId: '1', status: 'paid' };
    },
  });

  const client = createTestClient();
  client.service = (() => orders) as never;

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  await screen.findByText('1: created');
  await screen.findByText('1: paid');
});
```

Le générateur produit chaque élément dans l'ordre — les composants utilisant `useSubscription` les reçoivent au fur et à mesure de leur arrivée.

## Suspense et limite d'erreur {#suspense--error-boundary}

Suspense correspond à l'option `suspense: true` sur `useQuery` (il n'existe pas de hook `useSuspenseQuery` distinct) — elle propage la requête en cours vers le `<Suspense>` le plus proche et fait remonter les erreurs vers la limite d'erreur la plus proche :

```tsx
it('catches render error via boundary', async () => {
  render(
    <TestProviders
      testConfig={{
        mocks: [{ service: 'users', method: 'getUser', error: new Error('boom') }],
      }}
    >
      <ErrorBoundary fallback={() => <div>caught</div>}>
        <Suspense fallback={<div>loading</div>}>
          {/* SuspenseUserCard calls useQuery([...], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Les tests avec Suspense et limite d'erreur vérifient le chemin de « dégradation gracieuse » dont la production a besoin.

## Contrôle du cache {#cache-control}

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { NetronProvider } from '@omnitron-dev/netron-react';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache via `defaults`
});

render(
  <NetronProvider client={client}>
    <App />
  </NetronProvider>
);
```

Avec `defaults.staleTime: 0`, chaque montage relance la requête — utile pour vérifier « récupéré N fois » sans surprises liées au cache.

## Exports supplémentaires de `@omnitron-dev/netron-react/test` {#additional-test-exports}

En plus de `TestNetronProvider`, `createTestClient` et `createMockService`, le sous-chemin `/test` exporte :

- `createWrapper(client?, testConfig?)` — renvoie un wrapper `renderHook` autour de `TestNetronProvider`.
- `createQueryKey(service, method, ...args)` — construit des clés de requête normalisées pour les assertions de cache.
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — assertions d'état du résultat de requête.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — utilitaires légers de gestion des temporisateurs (remarque : `waitForQuery` applique un délai fixe plutôt qu'une boucle de scrutation, et `advanceTimersAndFlush` / `nextTick` attendent `setTimeout(resolve, 0)` ; privilégiez donc `waitFor` de Testing Library et `vi.advanceTimersByTimeAsync(ms)` de Vitest lorsque `vi.useFakeTimers()` est actif).

## Modèle de test de formulaires {#form-testing-pattern}

Pour les formulaires construits avec `<Field>` + `SchemaProvider` :

```tsx
import { userEvent } from '@testing-library/user-event';

it('validates email on blur', async () => {
  const user = userEvent.setup();

  render(<TestProviders><SignInForm /></TestProviders>);

  const email = screen.getByLabelText('Email');
  await user.type(email, 'not-an-email');
  await user.tab();                              // blur

  await screen.findByText(/invalid email/i);
});

it('submits on Enter', async () => {
  const onSubmit = vi.fn();
  render(<TestProviders><SignInForm onSubmit={onSubmit} /></TestProviders>);

  await userEvent.type(screen.getByLabelText('Email'),    'a@b.c');
  await userEvent.type(screen.getByLabelText('Password'), 'correct-horse{Enter}');

  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith({ email: 'a@b.c', password: 'correct-horse' });
  });
});
```

`@testing-library/user-event` simule de véritables saisies clavier et souris — bien plus fiable que `fireEvent`.

## Tests de routage {#routing-tests}

Pour les composants qui utilisent `react-router-dom` :

```tsx
import { MemoryRouter } from 'react-router-dom';

render(
  <MemoryRouter initialEntries={['/users/u_42']}>
    <TestProviders testConfig={{ mocks: [{ service: 'users', method: 'getUser', response: user }] }}>
      <Routes>
        <Route path="/users/:id" element={<UserPage />} />
      </Routes>
    </TestProviders>
  </MemoryRouter>
);
```

`MemoryRouter` vous permet de définir l'URL initiale et d'inspecter l'historique sans navigateur réel.

## Tests E2E avec Playwright {#e2e-with-playwright}

Pour les tests pilotés par navigateur :

```typescript
// e2e/sign-in.spec.ts
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('http://localhost:5173');
});

test('signs in', async ({ page }) => {
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

Les suites E2E Playwright se trouvent dans `packages/prism/tests/e2e/` et `packages/netron-browser/tests/e2e/`.

## Bonnes pratiques {#best-practices}

- **Enveloppez une seule fois au sommet.** Construisez un composant `TestProviders` regroupant tous vos fournisseurs (Prism + mocks Netron + Router) et réutilisez-le.
- **Effectuez vos assertions via le DOM**, plutôt que sur les détails internes des mocks lorsque c'est possible. `screen.getByText(...)` est préférable à `expect(mock).toHaveBeenCalled()` quand les deux sont disponibles.
- **`userEvent`, pas `fireEvent`.** Une simulation réelle des entrées détecte davantage de bogues.
- **`findBy` pour l'asynchrone**, `getBy` pour le synchrone. N'utilisez pas `getBy` avant qu'un effet asynchrone soit résolu.
- **Un test par comportement.** Si un test contient deux `expect` vérifiant deux intentions différentes, divisez-le.

## Anti-patrons {#anti-patterns}

- **Mocker `useService` directement.** Utilisez `TestNetronProvider` — il préserve l'intégralité du contrat du hook (chargement, erreur, rafraîchissement, etc.).
- **Avertissements `act()` ignorés.** Ils indiquent que le regroupement des mises à jour de React vous a pris au dépourvu ; corrigez le test.
- **Vrai `fetch` dans les tests unitaires.** Utilisez `TestNetronProvider`.
- **État de mock partagé entre les tests.** Appelez `mockClear()` dans `beforeEach` ou recréez-le.

## Voir aussi {#see-also}

- [Aperçu des tests](./index.md)
- [Paquet de test](./testing-package.md)
- [Modèles d'intégration](./integration.md)
- [Tests Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Aperçu de Prism](../frontend/prism/index.md) — configuration de `<PrismProvider>`
