---
sidebar_position: 10
id: "pl/frontend/netron/testing"
slug: "/pl/docs/frontend/netron/testing"
title: "Testowanie"
description: "TestNetronProvider, wzorce integracji i deterministyczne dane testowe."
locale: "pl"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# Testowanie {#testing}

Biblioteka netron-react udostępnia narzędzia testowe (w pakiecie
`@omnitron-dev/netron-react/test`), które pozwalają testować
komponenty bez prawdziwego backendu.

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

Brak prawdziwego transportu — `TestNetronProvider` tworzy klienta
testowego (poprzez `createTestClient`), którego wywołania `invoke` są
przechwytywane przez tablicę `mocks`. Hooki zachowują się identycznie
(`useQuery`, `useMutation`, `useService`).

Każdy wpis mocka ma typ `MockResponse`: `{ service, method, response?,
error?, delay? }`. Podaj `error`, aby pasujące wywołanie zostało
odrzucone, oraz `delay`, aby zasymulować opóźnienie.

## Niestandardowe odpowiedzi mocków {#custom-mock-responses}

Każdy wpis w `mocks` zwraca **statyczną** odpowiedź `response` dla
jednej pary `service.method`. Aby rozgałęziać logikę na podstawie
argumentów, nadpisz `invoke` klienta — jest to zwykła metoda. Funkcja
`createMockService` buduje obiekt asynchronicznych implementacji metod,
do których możesz przekierowywać wywołania:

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

`createMockService(implementations)` zwraca zwykły obiekt z metodami
asynchronicznymi. Nie jest on **automatycznie** podpinany do providera
— przekierowuj do niego wywołania przez `invoke`, jak pokazano powyżej
(lub przekaż implementacje `vi.fn()`, aby móc weryfikować wywołania za
pomocą asercji).

## Symulacja opóźnienia {#mock-latency}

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

Ustawienie `delay` dla pojedynczego mocka (lub `testConfig.defaultDelay`)
pozwala weryfikować pośrednie stany ładowania przed ustaleniem się
odpowiedzi.

## Testy z wieloma backendami {#multi-backend-tests}

W aplikacjach korzystających z wielu backendów skonfiguruj w środowisku
testowym `MultiBackendProvider` opakowujący zamockowanego klienta
multi-backend — narzędzia testowe skupiają się na ścieżce z
pojedynczym klientem, natomiast hooki multi-backend (`useBackendService`,
…) odczytują dane z dowolnego dostarczonego komponentu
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
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` tworzy klienta; parametry pamięci
podręcznej przekaż w obiekcie `config`. Przy ustawieniu `staleTime: 0`
każde zamontowanie komponentu ponownie pobiera dane — jest to przydatne
do weryfikowania asercji typu „pobrano N razy” bez niespodzianek ze
strony pamięci podręcznej.

## Stany ładowania i błędów {#loading--error-states}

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

## Asercje mutacji {#mutation-assertions}

Użyj szpiega (spy) na metodzie `invoke` klienta, aby zweryfikować, że
mutacja została wywołana z właściwymi argumentami — proxy wywołuje
`invoke(service, method, args)`:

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

`useMutation` udostępnia flagę `isLoading`, gdy mutacja jest w toku
(a także `isSuccess` / `isError` / `data`).

## Testy Suspense i granic błędów {#suspense--error-boundary-tests}

Suspense włącza opcja `suspense: true` w `useQuery` — sprawia ona, że
hook przekazuje trwające zapytanie do najbliższego `<Suspense>`, a błędy
eskaluje do najbliższej granicy błędów (error boundary):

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

Aby uzyskać większą pewność działania, skieruj testy na uruchomiony
serwer deweloperski Titan:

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

Uruchamiaj je równolegle ze stosem `test` demona omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Deterministyczny zegar {#deterministic-clock}

Dla zachowań zależnych od czasu (`refetchInterval`, ponawiania prób,
debounce):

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

`advanceTimersAndFlush(ms)` przesuwa fałszywe timery Vitest do przodu i
opróżnia kolejkę oczekujących mikrozadań; `nextTick()` oczekuje na
pojedynczy cykl (tick).

## Dobre praktyki {#best-practices}

- **Mockuj w ramach pliku testowego**, a nie globalnie. Współdzielenie
  mocków między testami wprowadza zależności od kolejności wykonania.
- **Resetuj mocki** (`vi.clearAllMocks()`) w `beforeEach`, jeśli
  współdzielisz je między blokami `it`.
- **Weryfikuj zarówno wywołania, jak i UI.** Samo wywołanie mocka nie
  jest dowodem poprawności; liczy się rezultat widoczny dla
  użytkownika.
- **Ustawiaj `staleTime: 0`** w testach dla zapewnienia
  przewidywalności.
- **Jeden test na jedno zachowanie**, nie na jedną metodę. „Wyświetla
  stan ładowania, a następnie dane” oraz „wyświetla błąd w razie
  niepowodzenia” to dwa osobne testy.
- **Testy integracyjne** stosuj dla krytycznej głównej ścieżki (happy
  path); testy jednostkowe z mockami dla przypadków brzegowych.

## Antywzorce {#anti-patterns}

- **Bezpośrednie mockowanie `fetch`.** Omija logikę klienta; zamiast tego
  użyj `TestNetronProvider`.
- **Nieświeże mocki współdzielone między testami.** Prowadzi to do
  wycieków stanu i trudnych do wyjaśnienia błędów.
- **Testowanie szczegółów implementacyjnych.** Asercja „wywołuje
  `cache.set`” jest krucha; asercja „wyświetla zaktualizowaną wartość”
  jest odporna na refaktoryzację.
- **Prawdziwy backend w testach jednostkowych.** Jest wolny,
  niestabilny i trudny do zasilenia danymi — zostaw go dla zestawu
  testów integracyjnych.

## Zobacz też {#see-also}

- [netron-react](./react.md) — testowane hooki
- [Wiele backendów](./multi-backend.md) — `MultiBackendProvider`
- [Pamięć podręczna](./caching.md) — dostrajanie `staleTime` w testach
