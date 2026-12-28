---
sidebar_position: 10
id: "de/frontend/netron/testing"
slug: "/de/docs/frontend/netron/testing"
title: "Testen"
description: "TestNetronProvider, Integrationsmuster, deterministische Fixtures."
locale: "de"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# Testen {#testing}

netron-react liefert Test-Hilfsprogramme (unter
`@omnitron-dev/netron-react/test`), mit denen Sie Komponenten
ohne ein echtes Backend ausführen können.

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

Kein echter Transport – `TestNetronProvider` erstellt einen Test-Client
(über `createTestClient`), dessen `invoke`-Aufrufe vom
`mocks`-Array abgefangen werden. Hooks verhalten sich identisch (`useQuery`,
`useMutation`, `useService`).

Jeder Mock-Eintrag ist ein `MockResponse`: `{ service, method, response?,
error?, delay? }`. Geben Sie `error` an, damit der passende Aufruf
fehlschlägt, und `delay`, um Latenz zu simulieren.

## Benutzerdefinierte Mock-Antworten {#custom-mock-responses}

Jeder Eintrag in `mocks` gibt eine **statische** `response` für eine
`service.method` zurück. Um abhängig von Argumenten zu verzweigen, überschreiben Sie
`invoke` des Clients – es ist eine normale Methode. `createMockService` erstellt ein
Objekt aus asynchronen Methodenimplementierungen, an die Sie weiterleiten können:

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

`createMockService(implementations)` gibt ein einfaches Objekt aus
asynchronen Methoden zurück. Es wird **nicht** automatisch mit dem Provider verdrahtet –
leiten Sie wie oben über `invoke` daran weiter (oder übergeben Sie `vi.fn()`-Implementierungen,
damit Sie Aufrufe überprüfen können).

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
vorläufige Ladezustände zu prüfen, bevor die Antwort abgeschlossen ist.

## Multi-Backend-Tests {#multi-backend-tests}

Erstellen Sie für Multi-Backend-Apps in Ihrem Test-Setup einen
`MultiBackendProvider` um einen gemockten Multi-Backend-Client – die Test-Hilfsprogramme
konzentrieren sich auf den Single-Client-Pfad; die Multi-Backend-Hooks
(`useBackendService`, …) lesen aus dem jeweiligen
`<MultiBackendProvider>`, den Sie bereitstellen.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Informationen zur produktiven `MultiBackendProvider`-API, die der Mock-Client
erfüllen muss, finden Sie unter [Multi-Backend](./multi-backend.md).

## Cache-Steuerung in Tests {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` erstellt den Client; übergeben Sie Query-Standardwerte wie
`staleTime` und `cacheTime` unter `config.defaults` (nicht `config.cache`, das
Kapazitätsgrenzen wie `maxEntries`, `maxConcurrent` und `maxQueued` konfiguriert).
Mit `staleTime: 0` wird bei jedem Mount neu abgerufen – nützlich, um „N-mal
abgerufen“ ohne unerwartete Caching-Effekte zu prüfen.

## Lade- und Fehlerzustände {#loading--error-states}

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

## Assertions für Mutationen {#mutation-assertions}

Überwachen Sie `invoke` des Clients mit einem Spy, um sicherzustellen, dass eine
Mutation mit den richtigen Argumenten ausgelöst wurde – der Proxy ruft `invoke(service, method, args)` auf:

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

`useMutation` stellt `isLoading` bereit, während die Mutation ausgeführt wird
(sowie `isSuccess` / `isError` / `data`).

## Tests für Suspense und Error Boundaries {#suspense--error-boundary-tests}

Suspense entspricht der Option `suspense: true` bei `useQuery` – dadurch
wirft der Hook den laufenden Abruf an die nächste `<Suspense>`-Komponente
und eskaliert Fehler an die nächste Error Boundary:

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

Für höhere Zuverlässigkeit richten Sie Tests auf einen laufenden Titan-Dev-Server:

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

Führen Sie diese zusammen mit dem `test`-Stack des omnitron-Daemons aus:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Deterministische Zeitsteuerung {#deterministic-clock}

Für zeitabhängiges Verhalten (`refetchInterval`, Retries,
Debounce):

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

Bevorzugen Sie `vi.advanceTimersByTimeAsync(ms)`, wenn `vi.useFakeTimers()` aktiv ist
(die älteren Hilfsfunktionen `advanceTimersAndFlush(ms)` und `nextTick()` warten auf
`setTimeout(..., 0)` und blockieren, wenn `setTimeout` gemockt ist; ebenso ist
`waitForQuery(timeout)` eine feste Timer-Verzögerung und kein Polling-Helfer, verwenden
Sie daher `waitFor` / `findBy*` der Testing Library für Assertions).

## Best Practices {#best-practices}

- **Pro Testdatei mocken**, nicht global. Das Teilen von Mocks über
  Tests hinweg führt zu Reihenfolgeabhängigkeiten.
- **Mocks zurücksetzen** (`vi.clearAllMocks()`) in `beforeEach`, wenn Sie
  sie über mehrere `it`-Blöcke hinweg teilen.
- **Aufrufe + UI prüfen**. Dass der Mock aufgerufen wurde, ist kein Beweis –
  entscheidend ist das für den Benutzer sichtbare Ergebnis.
- **`staleTime: 0`** in Tests für Vorhersagbarkeit verwenden.
- **Ein Test pro Verhalten**, nicht pro Methode. „Zeigt Ladezustand,
  dann Daten“ + „Zeigt Fehler bei Fehlschlag“ sind zwei Tests.
- **Integrationstests** für den kritischen Happy Path; Unit-Tests
  mit Mocks für Randfälle.

## Anti-Patterns {#anti-patterns}

- **`fetch` direkt mocken.** Umgeht die Client-Logik;
  verwenden Sie `TestNetronProvider`.
- **Veraltete Mocks über Tests hinweg teilen.** Zustand leckt durch; mysteriöse
  Fehlschläge.
- **Implementierungsdetails testen.** „Ruft `cache.set` auf“
  ist fragil; „zeigt den aktualisierten Wert an“ ist robust.
- **Echtes Backend in Unit-Tests.** Langsam, instabil, schwer mit Testdaten zu befüllen –
  behalten Sie dies der Integrations-Suite vor.

## Siehe auch {#see-also}

- [netron-react](./react.md) – getestete Hooks
- [Multi-Backend](./multi-backend.md) – `MultiBackendProvider`
- [Caching](./caching.md) – Anpassung von `staleTime` für Tests
