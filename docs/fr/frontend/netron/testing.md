---
sidebar_position: 10
id: "fr/frontend/netron/testing"
slug: "/fr/docs/frontend/netron/testing"
title: "Tests"
description: "TestNetronProvider, modèles d'intégration et fixtures déterministes."
locale: "fr"
canonicalId: "frontend/netron/testing"
canonicalSha256: "23f559c95b0d2b2c"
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

Chaque entrée de mock est une `MockResponse` : `{ service, method, response?,
error?, delay? }`. Fournissez `error` pour que l'appel correspondant soit
rejeté, et `delay` pour simuler de la latence.

Points clés concernant `TestNetronProvider` / `createTestClient` :
- Lorsque `client` est omis, `TestNetronProvider` crée un **nouveau**
  `createTestClient(testConfig)` à chaque rendu — passez une prop `client` stable
  dès qu'un test effectue de nouveaux rendus et s'attend à ce que l'état du cache des requêtes persiste.
- Les entrées `service.method` en double dans `mocks` écrasent les précédentes dans la
  table de correspondance (utilisez une surcharge personnalisée de `client.invoke` pour des réponses séquentielles).
- `mock.delay` ne tient pas compte de `AbortSignal`, et `createTestClient` intercepte
  uniquement `invoke` (pas `subscribe`).

`@omnitron-dev/netron-react/test` exporte également `createWrapper(client?, testConfig?)`
(un wrapper pour `renderHook`), `createQueryKey(...parts)` (qui préfixe par `'test'`
et retourne `['test', ...parts]` pour obtenir des clés de test isolées), ainsi que les assistants d'état de requête
`expectLoading(result)`, `expectSuccess(result)` et `expectError(result)`.

## Réponses de mock personnalisées {#custom-mock-responses}

Chaque entrée de `mocks` retourne une `response` **statique** pour un
`service.method` donné. Pour adapter le comportement selon les arguments, surchargez `invoke`
sur le client — il s'agit d'une simple méthode. `createMockService` construit un
objet d'implémentations de méthodes asynchrones vers lesquelles vous pouvez dispatcher les appels :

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

`createMockService(implementations)` retourne un simple objet de
méthodes asynchrones. Il n'est **pas** câblé automatiquement dans le fournisseur —
dispatchez vers celui-ci via `invoke` comme ci-dessus (ou passez des implémentations `vi.fn()`
afin de pouvoir vérifier les appels).

## Simuler la latence {#mock-latency}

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
client multi-backend mocké dans votre configuration de test — les utilitaires de test
ciblent le cas à client unique ; les hooks multi-backends
(`useBackendService`, …) lisent depuis le
`<MultiBackendProvider>` que vous fournissez.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Consultez [Multi-backend](./multi-backend.md) pour connaître l'API de production
`MultiBackendProvider` que le client mocké doit respecter.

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
`staleTime` et `cacheTime` sous `config.defaults` (et non sous `config.cache`, qui
configure les limites de capacité comme `maxEntries`, `maxConcurrent` et `maxQueued`).
Avec `staleTime: 0`, chaque montage relance une requête — pratique pour vérifier « récupéré N
fois » sans surprises liées au cache.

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
(ainsi que `isSuccess` / `isError` / `data`).

## Tests avec Suspense et Error Boundary {#suspense--error-boundary-tests}

Suspense correspond à l'option `suspense: true` sur `useQuery` — elle fait en sorte
que le hook lance la requête en cours vers le `<Suspense>` le plus proche,
et remonte les erreurs vers l'error boundary la plus proche :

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
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## Tests d'intégration avec un véritable backend {#integration-tests-against-a-real-backend}

Pour un niveau de confiance plus élevé, faites pointer vos tests vers un serveur de développement Titan
en cours d'exécution :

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

Pour les comportements dépendant du temps (`refetchInterval`, tentatives de réessai,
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
(les anciens assistants `advanceTimersAndFlush(ms)` et `nextTick()` attendent
`setTimeout(..., 0)` et restent bloqués si `setTimeout` est mocké ; de même,
`waitForQuery(timeout)` correspond à un délai fixe plutôt qu'à un assistant de scrutation,
utilisez donc `waitFor` / `findBy*` de Testing Library pour vos assertions).

## Bonnes pratiques {#best-practices}

- **Définissez les mocks par fichier de test**, et non globalement. Partager des mocks entre
  tests crée des dépendances d'ordre d'exécution.
- **Réinitialisez les mocks** (`vi.clearAllMocks()`) dans `beforeEach` si vous les
  partagez entre plusieurs blocs `it`.
- **Vérifiez les appels et l'interface utilisateur**. Appeler le mock ne suffit pas ; le
  résultat visible par l'utilisateur est la véritable preuve.
- **`staleTime: 0`** dans les tests pour garantir la prévisibilité.
- **Un test par comportement**, et non par méthode. « Affiche le chargement,
  puis les données » + « affiche une erreur en cas d'échec » constituent deux tests distincts.
- **Tests d'intégration** pour le chemin nominal critique ; tests
  unitaires avec mocks pour les cas limites.

## Anti-patrons {#anti-patterns}

- **Mocker `fetch` directement.** Cela contourne la logique du client ;
  utilisez `TestNetronProvider`.
- **Mocks obsolètes partagés entre tests.** Fuites d'état et échecs
  difficiles à diagnostiquer.
- **Tester les détails d'implémentation.** « Appelle `cache.set` »
  est fragile ; « affiche la valeur mise à jour » est robuste.
- **Véritable backend dans les tests unitaires.** Lent, instable et difficile à initialiser —
  réservez-le à la suite de tests d'intégration.

## Voir aussi {#see-also}

- [netron-react](./react.md) — les hooks testés
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`
- [Mise en cache](./caching.md) — réglage de `staleTime` pour les tests
