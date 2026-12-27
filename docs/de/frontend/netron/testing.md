---
sidebar_position: 10
id: "de/frontend/netron/testing"
slug: "/de/docs/frontend/netron/testing"
title: "Testen"
description: "TestNetronProvider, Integrationsmuster, deterministische Fixtures."
locale: "de"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# Testen {#testing}

netron-react stellt Test-Utilities (unter
`@omnitron-dev/netron-react/test`) bereit, mit denen Sie Komponenten
ohne ein echtes Backend betreiben können.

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

Kein echter Transport — `TestNetronProvider` erstellt einen Test-Client
(über `createTestClient`), dessen `invoke` durch das `mocks`-Array
abgefangen wird. Hooks verhalten sich identisch (`useQuery`,
`useMutation`, `useService`).

Jeder Mock-Eintrag ist ein `MockResponse`: `{ service, method, response?,
error?, delay? }`. Geben Sie `error` an, um den passenden Aufruf
fehlschlagen zu lassen, und `delay`, um Latenz zu simulieren.

## Benutzerdefinierte Mock-Antworten {#custom-mock-responses}

Jeder Eintrag in `mocks` gibt eine **statische** `response` für genau
eine `service.method` zurück. Um abhängig von Argumenten zu verzweigen,
überschreiben Sie `invoke` des Clients — es ist eine einfache Methode.
`createMockService` erstellt ein Objekt mit asynchronen
Methodenimplementierungen, an die Sie weiterleiten können:

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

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

`createMockService(implementations)` gibt ein einfaches Objekt mit
asynchronen Methoden zurück. Es wird **nicht** automatisch in den Provider
eingebunden — leiten Sie wie oben über `invoke` dorthin weiter (oder
übergeben Sie `vi.fn()`-Implementierungen, damit Sie Aufrufe überprüfen
können).

## Mock-Latenz {#mock-latency}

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

Ein `delay` pro Mock (oder `testConfig.defaultDelay`) ermöglicht es Ihnen,
zwischenzeitliche Ladezustände zu prüfen, bevor die Antwort vorliegt.

## Multi-Backend-Tests {#multi-backend-tests}

Für Multi-Backend-Anwendungen erstellen Sie in Ihrem Test-Setup einen
`MultiBackendProvider` um einen gemockten Multi-Backend-Client — die
Test-Utilities konzentrieren sich auf den Single-Client-Pfad; die
Multi-Backend-Hooks (`useBackendService`, …) lesen aus dem von Ihnen
bereitgestellten `<MultiBackendProvider>`.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Siehe [Multi-Backend](./multi-backend.md) für die produktive
`MultiBackendProvider`-API, die der Mock-Client erfüllen muss.

## Cache-Steuerung in Tests {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` erstellt den Client; übergeben Sie
Cache-Einstellungen über `config`. Mit `staleTime: 0` wird bei jedem
Mount erneut abgerufen — nützlich, um „N-mal abgerufen“ ohne
Cache-Überraschungen zu prüfen.

## Lade- + Fehlerzustände {#loading--error-states}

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

## Mutations-Assertions {#mutation-assertions}

Überwachen Sie `invoke` des Clients mit einem Spy, um sicherzustellen, dass
eine Mutation mit den richtigen Argumenten ausgelöst wurde — der Proxy
ruft `invoke(service, method, args)` auf:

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

`useMutation` stellt `isLoading` bereit, während die Mutation ausgeführt
wird (sowie `isSuccess` / `isError` / `data`).

## Suspense- + Error-Boundary-Tests {#suspense--error-boundary-tests}

Suspense ist die Option `suspense: true` bei `useQuery` — sie sorgt dafür,
dass der Hook den laufenden Fetch an das nächste `<Suspense>` wirft und
Fehler an die nächste Error Boundary eskaliert:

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

## Integrationstests gegen ein echtes Backend {#integration-tests-against-a-real-backend}

Für höhere Sicherheit richten Sie Tests gegen einen laufenden
Titan-Dev-Server:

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

Führen Sie sie parallel zum `test`-Stack des omnitron-Daemons aus:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Deterministische Uhr {#deterministic-clock}

Für zeitabhängiges Verhalten (`refetchInterval`, Wiederholungsversuche,
Debounce):

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, advanceTimersAndFlush }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<NetronProvider client={client}><Polling /></NetronProvider>);

await screen.findByText('initial');

await advanceTimersAndFlush(30_000);    // trigger refetch interval + flush microtasks

await screen.findByText('refreshed');

vi.useRealTimers();
```

`advanceTimersAndFlush(ms)` rückt vitest-Fake-Timer vor und leert
ausstehende Mikrotasks; `nextTick()` wartet einen einzelnen Tick ab.

## Best Practices {#best-practices}

- **Pro Testdatei mocken**, nicht global. Das Teilen von Mocks über
  Tests hinweg erzeugt Reihenfolgeabhängigkeiten.
- **Mocks zurücksetzen** (`vi.clearAllMocks()`) in `beforeEach`, wenn Sie
  sie über `it`-Blöcke hinweg teilen.
- **Aufrufe + UI prüfen**. Dass der Mock aufgerufen wurde, ist kein
  Beweis; das für Benutzer sichtbare Ergebnis schon.
- **`staleTime: 0`** in Tests für Vorhersagbarkeit.
- **Ein Test pro Verhalten**, nicht pro Methode. „Zeigt Laden,
  dann Daten“ + „Zeigt Fehler bei Fehlschlag“ sind zwei Tests.
- **Integrationstests** für den kritischen Happy Path; Unit-Tests
  mit Mocks für Randfälle.

## Anti-Patterns {#anti-patterns}

- **`fetch` direkt mocken.** Umgeht die Client-Logik; verwenden Sie
  `TestNetronProvider`.
- **Veraltete Mocks über Tests hinweg teilen.** Zustand läuft aus;
  rätselhafte Fehlschläge.
- **Implementierungsdetails testen.** „Ruft `cache.set` auf“ ist
  fragil; „zeigt den aktualisierten Wert“ ist robust.
- **Echtes Backend in Unit-Tests.** Langsam, unzuverlässig, schwer mit
  Testdaten zu befüllen — reservieren Sie es für die Integrations-Suite.

## Siehe auch {#see-also}

- [netron-react](./react.md) — getestete Hooks
- [Multi-Backend](./multi-backend.md) — `MultiBackendProvider`
- [Caching](./caching.md) — `staleTime`-Abstimmung für Tests
