---
sidebar_position: 10
id: "fr/frontend/netron/testing"
slug: "/fr/docs/frontend/netron/testing"
title: "Tests"
description: "TestNetronProvider, modèles d'intégration et fixtures déterministes."
locale: "fr"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# Tests {#testing}

netron-react fournit des utilitaires de test (sous
`@omnitron-dev/netron-react/test`) qui vous permettent de piloter vos composants
sans véritable backend.

## `TestNetronProvider` {#testnetronprovider}

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'list',    response: [{ id: '1', email: 'a@b.c' }] },
      ],
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

Aucun transport réel — `TestNetronProvider` construit un client de test
(via `createTestClient`) dont la méthode `invoke` est interceptée par le
tableau `mocks`. Les hooks se comportent à l'identique (`useQuery`,
`useMutation`, `useService`).

Chaque entrée de mock est un objet `MockResponse` : `{ service, method, response?,
error?, delay? }`. Fournissez `error` pour faire échouer l'appel
correspondant, et `delay` pour simuler la latence.

## Réponses simulées personnalisées {#custom-mock-responses}

Chaque entrée dans `mocks` renvoie une `response` **statique** pour un
couple `service.method`. Pour adapter la réponse selon les arguments, surchargez la méthode
`invoke` du client — il s'agit d'une simple méthode. `createMockService` construit un
objet d'implémentations de méthodes asynchrones vers lesquelles vous pouvez déléguer les appels :

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

const usersMock = createMockService<UserService>({
  getUser: async (id: string) => {
    if (id === 'missing') {
      throw new TitanError({ code: ErrorCode.NOT_FOUND, message: 'not found' });
    }
    return { id, email: `${id}@example.com` };
  },
});

const client = createTestClient();
// Dispatch every call to the mock service object:
client.invoke = (async (_service, method, args) =>
  (usersMock as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
) as typeof client.invoke;

render(
  <TestNetronProvider client={client}>
    <UserCard userId="missing" />
  </TestNetronProvider>
);
```

`createMockService(implementations)` renvoie un simple objet composé de
méthodes asynchrones. Il n'est **pas** automatiquement raccordé au fournisseur —
déléguez-lui les appels via `invoke` comme ci-dessus (ou passez des implémentations `vi.fn()`
afin de pouvoir vérifier les appels).

## Simulation de latence {#mock-latency}

```tsx
render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'orders', method: 'getOrder', response: order, delay: 100 },
      ],
    }}
  >
    <OrderCard orderId="1" />
  </TestNetronProvider>
);
```

Un `delay` par mock (ou `testConfig.defaultDelay`) vous permet de vérifier
les états de chargement intermédiaires avant que la réponse ne soit résolue.

## Tests multi-backends {#multi-backend-tests}

Pour les applications multi-backends, construisez un `MultiBackendProvider` autour d'un
client multi-backend simulé dans la configuration de vos tests — les utilitaires de test
se concentrent sur le chemin à client unique ; les hooks multi-backends
(`useBackendService`, …) s'appuient sur le composant
`<MultiBackendProvider>` que vous fournissez.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Consultez [Multi-backend](./multi-backend.md) pour découvrir l'API de production de
`MultiBackendProvider` à laquelle le client simulé doit se conformer.

## Contrôle du cache dans les tests {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` construit le client ; passez les valeurs par défaut des requêtes telles que
`staleTime` et `cacheTime` sous `config.defaults` (et non `config.cache`, qui
configure les limites de capacité comme `maxEntries`, `maxConcurrent` et `maxQueued`).
Avec `staleTime: 0`, chaque montage relance une requête — utile pour vérifier « récupéré N
fois » sans surprise liée au cache.

## États de chargement et d'erreur {#loading--error-states}

```tsx
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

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

it('shows error on failure', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{
          service: 'users',
          method:  'getUser',
          error:   new TitanError({ code: ErrorCode.NOT_FOUND }),
        }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  await screen.findByText(/not found/i);
});
```

## Assertions sur les mutations {#mutation-assertions}

Espionnez la méthode `invoke` du client pour vérifier qu'une mutation a été déclenchée avec les
bons arguments — le proxy appelle `invoke(service, method, args)` :

```tsx
it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const client = createTestClient({
    mocks: [{ service: 'users', method: 'invite', response: { id: 'new', email: 'x@y.z' } }],
  });
  const invokeSpy = vi.spyOn(client, 'invoke');

  render(
    <TestNetronProvider client={client}>
      <InviteForm />
    </TestNetronProvider>
  );

  await user.type(screen.getByLabelText('Email'), 'x@y.z');
  await user.click(screen.getByRole('button', { name: 'Invite' }));

  await waitFor(() => {
    expect(invokeSpy).toHaveBeenCalledWith('users', 'invite', ['x@y.z'], expect.anything());
  });
});
```

`useMutation` expose `isLoading` pendant que la mutation est en cours
(en plus de `isSuccess` / `isError` / `data`).

## Tests avec Suspense et périmètres d'erreur {#suspense--error-boundary-tests}

Suspense s'active avec l'option `suspense: true` sur `useQuery` — elle fait en sorte que
le hook propage la requête en cours vers le composant `<Suspense>` le plus proche,
et remonte les erreurs au périmètre d'erreur le plus proche :

```tsx
it('falls back to error boundary on render error', () => {
  render(
    <TestNetronProvider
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
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## Tests d'intégration avec un backend réel {#integration-tests-against-a-real-backend}

Pour un niveau de confiance supérieur, dirigez vos tests vers un serveur de développement
Titan en cours d'exécution :

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const realClient = new NetronReactClient({
  url:       process.env.TEST_API_URL ?? 'http://localhost:3001',
  transport: 'http',
});

beforeAll(async () => {
  await realClient.connect();
  // Seed test data via direct RPC
  await realClient.invoke('test-utils', 'reset', []);
});

afterAll(() => realClient.disconnect());

it('full flow', async () => {
  render(<NetronProvider client={realClient}><SignInForm /></NetronProvider>);
  // ...
});
```

Exécutez-les en parallèle avec la pile `test` du démon omnitron :

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Horloge déterministe {#deterministic-clock}

Pour les comportements dépendant du temps (`refetchInterval`, nouvelles tentatives,
anti-rebond) :

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<TestNetronProvider client={client}><Polling /></TestNetronProvider>);

await vi.waitFor(() => expect(screen.getByText('initial')).toBeInTheDocument());

// Use Vitest's async timer advancement under fake timers — the package helper
// `advanceTimersAndFlush` awaits a real `setTimeout(resolve, 0)`, which stalls
// when `setTimeout` itself is faked.
await vi.advanceTimersByTimeAsync(30_000);

await vi.waitFor(() => expect(screen.getByText('refreshed')).toBeInTheDocument());

vi.useRealTimers();
```

Privilégiez `vi.advanceTimersByTimeAsync(ms)` lorsque `vi.useFakeTimers()` est actif
(les anciens helpers `advanceTimersAndFlush(ms)` et `nextTick()` attendent
`setTimeout(..., 0)` et se bloquent si `setTimeout` est simulé ; de même,
`waitForQuery(timeout)` correspond à un délai d'attente fixe plutôt qu'à un helper de scrutation, utilisez donc
`waitFor` / `findBy*` de Testing Library pour vos assertions).

## Bonnes pratiques {#best-practices}

- **Simulez par fichier de test**, et non globalement. Partager des mocks entre
  les tests crée des dépendances à l'ordre d'exécution.
- **Réinitialisez les mocks** (`vi.clearAllMocks()`) dans `beforeEach` si vous
  les partagez entre plusieurs blocs `it`.
- **Vérifiez les appels et l'interface utilisateur**. Appeler le mock ne suffit pas ; le
  résultat visible par l'utilisateur fait foi.
- **`staleTime: 0`** dans les tests pour garantir la prévisibilité.
- **Un test par comportement**, et non par méthode. « Affiche le chargement,
  puis les données » + « affiche une erreur en cas d'échec » constituent deux tests distincts.
- **Des tests d'intégration** pour le parcours nominal critique ; des tests
  unitaires avec mocks pour les cas limites.

## Anti-modèles {#anti-patterns}

- **Simuler `fetch` directement.** Cela contourne la logique du client ;
  utilisez plutôt `TestNetronProvider`.
- **Des mocks périmés partagés entre les tests.** Cela provoque des fuites d'état et des
  échecs incompréhensibles.
- **Tester les détails d'implémentation.** « Appelle `cache.set` »
  est fragile ; « affiche la valeur mise à jour » est robuste.
- **Un backend réel dans les tests unitaires.** Lent, instable, difficile à initialiser —
  réservez-le à la suite de tests d'intégration.

## Voir aussi {#see-also}

- [netron-react](./react.md) — les hooks testés
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`
- [Mise en cache](./caching.md) — réglage de `staleTime` pour les tests
