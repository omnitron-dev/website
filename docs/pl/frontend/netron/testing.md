---
sidebar_position: 10
id: "pl/frontend/netron/testing"
slug: "/pl/docs/frontend/netron/testing"
title: "Testowanie"
description: "TestNetronProvider, wzorce integracyjne, deterministyczne dane testowe."
locale: "pl"
canonicalId: "frontend/netron/testing"
canonicalSha256: "23f559c95b0d2b2c"
---

# Testowanie {#testing}

netron-react dostarcza narzędzia testowe (w ramach
`@omnitron-dev/netron-react/test`), które pozwalają testować komponenty
bez rzeczywistego backendu.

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

Brak rzeczywistej warstwy transportowej — `TestNetronProvider` buduje klienta testowego
(za pomocą `createTestClient`), którego wywołania `invoke` są przechwytywane przez
tablicę `mocks`. Hooki zachowują się identycznie (`useQuery`,
`useMutation`, `useService`).

Każdy wpis mocka ma typ `MockResponse`: `{ service, method, response?,
error?, delay? }`. Przekaż `error`, aby pasujące wywołanie zostało
odrzucone, oraz `delay`, aby zasymulować opóźnienie.

Najważniejsze niuanse `TestNetronProvider` / `createTestClient`:
- Gdy właściwość `client` zostanie pominięta, `TestNetronProvider` tworzy **nowego** klienta
  `createTestClient(testConfig)` przy każdym renderowaniu — przekaż stabilną właściwość `client`,
  ilekroć test wykonuje ponowne renderowanie i oczekuje zachowania stanu pamięci podręcznej zapytań.
- Zduplikowane wpisy `service.method` w `mocks` nadpisują wcześniejsze wpisy w
  mapie wyszukiwania (użyj własnego nadpisania `client.invoke` dla odpowiedzi sekwencyjnych).
- `mock.delay` nie respektuje `AbortSignal`, a `createTestClient` przechwytuje
  wyłącznie `invoke` (nie `subscribe`).

`@omnitron-dev/netron-react/test` eksportuje również `createWrapper(client?, testConfig?)`
(wrapper dla `renderHook`), `createQueryKey(...parts)` (dodaje `'test'` na początku,
zwracając `['test', ...parts]` dla odizolowanych kluczy testowych) oraz pomocnicze funkcje stanu zapytań
`expectLoading(result)`, `expectSuccess(result)` i `expectError(result)`.

## Niestandardowe odpowiedzi mocków {#custom-mock-responses}

Każdy wpis w `mocks` zwraca **statyczną** wartość `response` dla jednej pary
`service.method`. Aby rozgałęziać logikę na podstawie argumentów, nadpisz metodę
`invoke` klienta — to zwykła metoda. `createMockService` buduje
obiekt asynchronicznych implementacji metod, do których możesz przekierowywać wywołania:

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

`createMockService(implementations)` zwraca zwykły obiekt
asynchronicznych metod. Nie jest on **automatycznie** podpięty do providera —
przekieruj do niego wywołania przez `invoke` jak powyżej (lub przekaż implementacje `vi.fn()`,
aby móc weryfikować wywołania za pomocą asercji).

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

Wartość `delay` ustawiona dla konkretnego mocka (lub `testConfig.defaultDelay`) pozwala weryfikować
pośrednie stany ładowania przed rozstrzygnięciem odpowiedzi.

## Testy z wieloma backendami {#multi-backend-tests}

W aplikacjach korzystających z wielu backendów zbuduj `MultiBackendProvider` wokół
mockowego klienta multi-backend w konfiguracji testów — narzędzia testowe
skupiają się na ścieżce z pojedynczym klientem; hooki wielobackendowe
(`useBackendService`, …) czytają z dowolnego dostarczonego komponentu
`<MultiBackendProvider>`.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Zobacz [Wiele backendów](./multi-backend.md), aby zapoznać się z produkcyjnym
API `MultiBackendProvider`, które musi spełniać mockowy klient.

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

`createTestClient(config?)` buduje klienta; wartości domyślne zapytań, takie jak
`staleTime` i `cacheTime`, przekazuj w `config.defaults` (nie w `config.cache`, które
konfiguruje limity pojemności, takie jak `maxEntries`, `maxConcurrent` i `maxQueued`).
Przy `staleTime: 0` każde zamontowanie komponentu pobiera dane ponownie — przydatne do asercji typu „pobrano N
razy” bez niespodzianek związanych z pamięcią podręczną.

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

Użyj szpiega (spy) na metodzie `invoke` klienta, aby upewnić się, że mutacja została wywołana z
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

`useMutation` udostępnia flagę `isLoading` w trakcie wykonywania mutacji
(a także `isSuccess` / `isError` / `data`).

## Testy Suspense i error boundary {#suspense--error-boundary-tests}

Suspense to opcja `suspense: true` w `useQuery` — sprawia, że
hook rzuca trwające żądanie do najbliższego komponentu `<Suspense>`,
a błędy eskaluje do najbliższego error boundary:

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

## Testy integracyjne z rzeczywistym backendem {#integration-tests-against-a-real-backend}

Aby uzyskać większą pewność działania, skieruj testy na działający serwer deweloperski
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
`setTimeout(..., 0)` i zawieszają się, jeśli `setTimeout` jest zamockowane; podobnie
`waitForQuery(timeout)` jest stałym opóźnieniem czasowym, a nie funkcją odpytującą, dlatego
do asercji używaj `waitFor` / `findBy*` z Testing Library).

## Dobre praktyki {#best-practices}

- **Mockuj w obrębie pliku testowego**, nie globalnie. Współdzielenie mocków między
  testami tworzy zależności od kolejności wykonywania.
- **Resetuj mocki** (`vi.clearAllMocks()`) w `beforeEach`, jeśli
  współdzielisz je między blokami `it`.
- **Weryfikuj wywołania i UI**. Samo wywołanie mocka nie jest dowodem; liczy się
  rezultat widoczny dla użytkownika.
- **`staleTime: 0`** w testach dla przewidywalności.
- **Jeden test na jedno zachowanie**, a nie na metodę. „Pokazuje ładowanie,
  a potem dane” + „pokazuje błąd przy niepowodzeniu” to dwa osobne testy.
- **Testy integracyjne** dla krytycznej ścieżki optymistycznej (happy path); testy
  jednostkowe z mockami dla przypadków brzegowych.

## Antywzorce {#anti-patterns}

- **Bezpośrednie mockowanie `fetch`.** Omija logikę klienta;
  używaj `TestNetronProvider`.
- **Nieświeże mocki współdzielone między testami.** Wycieki stanu; trudne do zdiagnozowania
  błędy.
- **Testowanie szczegółów implementacji.** „Wywołuje `cache.set`”
  jest kruche; „pokazuje zaktualizowaną wartość” jest odporne na zmiany.
- **Rzeczywisty backend w testach jednostkowych.** Wolny, niestabilny, trudny do zasilenia danymi —
  zarezerwuj go dla zestawu testów integracyjnych.

## Zobacz także {#see-also}

- [netron-react](./react.md) — testowane hooki
- [Wiele backendów](./multi-backend.md) — `MultiBackendProvider`
- [Pamięć podręczna](./caching.md) — dostrajanie `staleTime` na potrzeby testów
