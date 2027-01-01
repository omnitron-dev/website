---
sidebar_position: 5
id: "fr/testing/react"
slug: "/fr/docs/testing/react"
title: "Tests React"
description: "Tester les composants React qui appellent Netron — modèles avec TestNetronProvider."
locale: "fr"
canonicalId: "testing/react"
canonicalSha256: "a4ff8bd964eb8404"
---

# Tests React {#react-testing}

Les composants basés sur `netron-react` nécessitent des mocks RPC ; les composants Prism requièrent un `<PrismProvider>`. Cette page couvre ces deux aspects avec des modèles évolutifs.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Fournisseur | Quand l'utiliser |
| ----------- | ---------------- |
| **`TestNetronProvider`** (depuis `@omnitron-dev/netron-react/test`) | Tests mono-backend |
| **`MultiBackendProvider`** (depuis `@omnitron-dev/netron-react`, alimenté par un client mock) | Tests multi-backends |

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

- **`testConfig.mocks`** — un tableau d'entrées `MockResponse` (`{ service, method, response?, error?, delay? }`). La méthode `invoke` du client de test effectue une correspondance sur `service.method` et renvoie la `response` prédéfinie (ou lève `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — enveloppe votre composant dans un `NetronProvider` adossé au client de test. (Passez une instance `client` stable issue de `createTestClient()` lors de rendus successifs dans un test ; omettre `client` recrée un nouveau client à chaque rendu et réinitialise l'état du cache.)

Pour adapter la réponse selon les arguments d'appel, construisez un objet de service avec **`createMockService<T>(implementations)`** (méthodes asynchrones, tout sous-ensemble de l'interface) et déléguez-lui l'exécution depuis une surcharge de `client.invoke` (`NetronReactClient` achemine chaque appel `useService` via `client.invoke` et n'expose pas de propriété `.service`).

## Mock multi-backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Utilise directement le composant de production `<MultiBackendProvider>` — fournissez un client multi-backend simulé qui respecte le même contrat de routage.

## Avec les composants Prism {#with-prism-components}

Les composants Prism ont besoin d'un `<PrismProvider>` pour le thème et l'hôte de snackbar. Enveloppez une seule fois à la frontière du test :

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

Pour les tests qui utilisent des blocs (`<DataGridBlock>`, `<AuthBlock>`, …), ce wrapper est obligatoire.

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
  client.invoke = (async (_service, method, args) =>
    (usersMock as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
  ) as typeof client.invoke;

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

`useMutation` expose `isLoading` pendant l'exécution (et non `isPending`), ainsi que `isSuccess` / `isError` / `data`.

## Abonnements {#subscriptions}

`useSubscription({ event, ... })` s'abonne à des événements WebSocket nommés via `client.subscribe(event, handler, observer?)` (et non via un itérable asynchrone sur une méthode de service) et n'enregistre son écouteur qu'une fois `connection.isConnected` égal à `true` (`TestNetronProvider` définit `autoConnect: false`). Comme `useSubscription` ne publie les charges utiles qu'après confirmation du serveur, un mock de `client.subscribe` doit accepter le 3e argument optionnel `observer` et appeler `observer?.onStatus?.({ status: 'accepted', generation: 1 })` avant d'émettre des événements dans `act(...)` :

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { act, render, screen } from '@testing-library/react';

it('updates on subscription events', async () => {
  const handlers = new Map<string, (payload: unknown) => void>();
  const client = createTestClient();

  vi.spyOn(client, 'getConnectionState').mockReturnValue({
    state: 'connected',
    isConnected: true,
    isConnecting: false,
    isDisconnected: false,
    reconnectAttempts: 0,
  });
  vi.spyOn(client, 'subscribe').mockImplementation((event, handler, observer) => {
    handlers.set(event, handler);
    observer?.onStatus?.({ status: 'accepted', generation: 1 });
    return () => { handlers.delete(event); };
  });

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  act(() => {
    handlers.get('orders.updated')?.([{ type: 'created', orderId: '1' }]);
    handlers.get('orders.updated')?.([{ type: 'updated', orderId: '1', status: 'paid' }]);
  });

  await screen.findByText('1: paid');
});
```

## Suspense et limite d'erreur {#suspense--error-boundary}

Suspense repose sur l'option `suspense: true` de `useQuery` (il n'existe pas de hook `useSuspenseQuery` distinct) — il propage la requête en cours vers le `<Suspense>` le plus proche et remonte les erreurs à la limite d'erreur la plus proche :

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
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Les tests avec Suspense et limite d'erreur vérifient le parcours de « dégradation gracieuse » nécessaire en production.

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

Avec `defaults.staleTime: 0`, chaque montage relance la requête — pratique pour vérifier qu'un appel a été « exécuté N fois » sans mauvaise surprise liée au cache.

## Exports supplémentaires de `@omnitron-dev/netron-react/test` {#additional-test-exports}

En plus de `TestNetronProvider`, `createTestClient` et `createMockService`, le sous-chemin `/test` exporte :

- `createWrapper(client?, testConfig?)` — renvoie un wrapper `renderHook` autour de `TestNetronProvider`.
- `createQueryKey(...parts)` — renvoie `['test', ...parts]` pour des clés de test isolées (le préfixe `'test'` est ajouté en tête, il ne correspond donc pas aux clés de cache `[serviceName, methodName, ...args]` de `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — assertions sur l'état du résultat d'une requête.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — utilitaires légers pour les temporisateurs (remarque : `waitForQuery` applique un délai fixe plutôt qu'une boucle de scrutation, et `advanceTimersAndFlush` / `nextTick` attendent `setTimeout(resolve, 0)` ; privilégiez donc `waitFor` de Testing Library et `vi.advanceTimersByTimeAsync(ms)` de Vitest lorsque `vi.useFakeTimers()` est actif).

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

`@testing-library/user-event` simule de véritables saisies clavier et actions souris — bien plus fiable que `fireEvent`.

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

- **Enveloppez une seule fois au sommet.** Créez un composant `TestProviders` regroupant tous vos fournisseurs (Prism + mocks Netron + Router) et réutilisez-le.
- **Effectuez vos assertions via le DOM**, plutôt que sur l'état interne des mocks lorsque c'est possible. `screen.getByText(...)` est préférable à `expect(mock).toHaveBeenCalled()` quand les deux sont envisageables.
- **`userEvent`, pas `fireEvent`.** Une simulation réelle des interactions détecte davantage de bogues.
- **`findBy` pour l'asynchrone**, `getBy` pour le synchrone. N'utilisez pas `getBy` avant qu'un effet asynchrone ne soit résolu.
- **Un test par comportement.** Si un test contient deux `expect` vérifiant deux intentions distinctes, scindez-le.

## Pratiques à éviter {#anti-patterns}

- **Mocker `useService` directement.** Utilisez `TestNetronProvider` — il préserve l'intégralité du contrat du hook (chargement, erreur, nouvelle requête, etc.).
- **Ignorer les avertissements `act()`.** Ils indiquent que le regroupement des rendus (batching) de React vous a pris au dépourvu ; corrigez le test.
- **Utiliser un vrai `fetch` dans les tests unitaires.** Utilisez `TestNetronProvider`.
- **Partager l'état des mocks entre les tests.** Appelez `mockClear()` dans `beforeEach` ou recréez-les.

## Voir aussi {#see-also}

- [Présentation des tests](./index.md)
- [Paquet de test](./testing-package.md)
- [Modèles d'intégration](./integration.md)
- [Tests Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Présentation de Prism](../frontend/prism/index.md) — branchement de `<PrismProvider>`
