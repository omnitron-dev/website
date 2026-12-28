---
sidebar_position: 10
id: "pl/frontend/netron/testing"
slug: "/pl/docs/frontend/netron/testing"
title: "Testowanie"
description: "TestNetronProvider, wzorce integracyjne, deterministyczne fikstury."
locale: "pl"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# Testowanie {#testing}

netron-react dostarcza narzędzia testowe (w module
`@omnitron-dev/netron-react/test`), które pozwalają sterować komponentami
bez prawdziwego backendu.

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

Brak prawdziwego transportu — `TestNetronProvider` tworzy klienta testowego
(za pomocą `createTestClient`), którego wywołanie `invoke` jest przechwytywane przez
tablicę `mocks`. Hooki zachowują się identycznie (`useQuery`,
`useMutation`, `useService`).

Każdy wpis mocka ma typ `MockResponse`: `{ service, method, response?,
error?, delay? }`. Podaj `error`, aby pasujące wywołanie
zakończyło się odrzuceniem, oraz `delay`, aby zasymulować opóźnienie.

## Niestandardowe odpowiedzi mocków {#custom-mock-responses}

Każdy wpis w `mocks` zwraca **statyczną** wartość `response` dla jednej
metody `service.method`. Aby rozgałęziać logikę na podstawie argumentów, nadpisz metodę
`invoke` klienta — to zwykła metoda. `createMockService` tworzy
obiekt z implementacjami metod asynchronicznych, do których możesz kierować wywołania:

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

`createMockService(implementations)` zwraca zwykły obiekt z
metodami asynchronicznymi. **Nie** jest on automatycznie podpinany do providera —
kieruj do niego wywołania przez `invoke` jak powyżej (lub przekaż implementacje `vi.fn()`,
aby móc weryfikować wywołania w asercjach).

## Symulacja opóźnień {#mock-latency}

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

Właściwość `delay` dla pojedynczego mocka (lub `testConfig.defaultDelay`) pozwala weryfikować w asercjach
pośrednie stany ładowania przed rozstrzygnięciem odpowiedzi.

## Testy z wieloma backendami {#multi-backend-tests}

W aplikacjach wielobackendowych skonfiguruj w testach `MultiBackendProvider` wokół
zamockowanego klienta wielobackendowego — narzędzia testowe
koncentrują się na ścieżce z pojedynczym klientem, natomiast hooki wielobackendowe
(`useBackendService`, …) korzystają z dowolnego dostarczonego
`<MultiBackendProvider>`.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Zobacz [Wiele backendów](./multi-backend.md), aby poznać produkcyjne
API `MultiBackendProvider`, które musi spełniać zamockowany klient.

## Kontrola pamięci podręcznej w testach {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` tworzy klienta; domyślne opcje zapytań, takie jak
`staleTime` i `cacheTime`, przekazuj w `config.defaults` (a nie w `config.cache`, które
konfiguruje limity pojemności takie jak `maxEntries`, `maxConcurrent` i `maxQueued`).
Przy `staleTime: 0` każde zamontowanie komponentu ponownie pobiera dane — jest to przydatne przy asercjach typu „pobrano N
razy” bez niespodzianek ze strony cache.

## Stany ładowania i błędów {#loading--error-states}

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

## Asercje mutacji {#mutation-assertions}

Szpieguj metodę `invoke` klienta, aby zweryfikować, że mutacja została wywołana z
właściwymi argumentami — proxy wywołuje `invoke(service, method, args)`:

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

`useMutation` udostępnia flagę `isLoading`, gdy mutacja jest w trakcie wykonywania
(oraz `isSuccess` / `isError` / `data`).

## Testy Suspense i error boundary {#suspense--error-boundary-tests}

Suspense włącza opcja `suspense: true` w `useQuery` — sprawia ona, że
hook rzuca trwające żądanie do najbliższego komponentu `<Suspense>`,
a błędy eskaluje do najbliższego komponentu error boundary:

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

## Testy integracyjne z prawdziwym backendem {#integration-tests-against-a-real-backend}

Aby uzyskać większą pewność działania, skieruj testy na uruchomiony serwer deweloperski
Titan:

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

Uruchom równolegle ze stosem `test` demona omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Deterministyczny zegar {#deterministic-clock}

Dla zachowań zależnych od czasu (`refetchInterval`, ponowne próby,
debounce):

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

Preferuj `vi.advanceTimersByTimeAsync(ms)`, gdy aktywne jest `vi.useFakeTimers()`
(starsze funkcje pomocnicze `advanceTimersAndFlush(ms)` i `nextTick()` oczekują na
`setTimeout(..., 0)` i zawieszają się, jeśli `setTimeout` jest zamockowany; podobnie
`waitForQuery(timeout)` jest stałym opóźnieniem czasowym, a nie mechanizmem odpytywania, więc
do asercji używaj `waitFor` / `findBy*` z Testing Library).

## Dobre praktyki {#best-practices}

- **Definiuj mocki per plik testowy**, a nie globalnie. Współdzielenie mocków między
  testami powoduje zależności od kolejności wykonywania.
- **Resetuj mocki** (`vi.clearAllMocks()`) w `beforeEach`, jeśli
  współdzielisz je między blokami `it`.
- **Weryfikuj wywołania oraz UI**. Samo wywołanie mocka nie jest dowodem; liczy się
  rezultat widoczny dla użytkownika.
- **`staleTime: 0`** w testach dla przewidywalności.
- **Jeden test na zachowanie**, a nie na metodę. „Wyświetla stan ładowania,
  a potem dane” + „wyświetla błąd w razie niepowodzenia” to dwa osobne testy.
- **Testy integracyjne** dla krytycznej ścieżki głównej (happy path); testy
  jednostkowe z mockami dla przypadków brzegowych.

## Antywzorce {#anti-patterns}

- **Bezpośrednie mockowanie `fetch`.** Omija logikę klienta;
  używaj `TestNetronProvider`.
- **Nieaktualne mocki współdzielone między testami.** Wycieki stanu i trudne do
  wyjaśnienia błędy.
- **Testowanie szczegółów implementacyjnych.** Sprawdzenie „wywołuje `cache.set`”
  jest kruche; „wyświetla zaktualizowaną wartość” jest odporne na zmiany.
- **Prawdziwy backend w testach jednostkowych.** Wolny, niestabilny i trudny do zasilenia danymi —
  zarezerwuj go dla zestawu testów integracyjnych.

## Zobacz też {#see-also}

- [netron-react](./react.md) — testowane hooki
- [Wiele backendów](./multi-backend.md) — `MultiBackendProvider`
- [Pamięć podręczna](./caching.md) — dostrajanie `staleTime` w testach
