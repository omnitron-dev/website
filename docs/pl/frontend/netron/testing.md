---
sidebar_position: 10
id: "pl/frontend/netron/testing"
slug: "/pl/docs/frontend/netron/testing"
title: "Testowanie"
description: "TestNetronProvider, wzorce integracyjne, deterministyczne dane testowe."
locale: "pl"
canonicalId: "frontend/netron/testing"
canonicalSha256: "c8b484a3165e4eff"
---

# Testowanie {#testing}

netron-react dostarcza narzędzia testowe (w pakiecie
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

Bez prawdziwego transportu — `TestNetronProvider` tworzy klienta testowego
(przez `createTestClient`), którego wywołania `invoke` są przechwytywane przez
tablicę `mocks`. Hooki zachowują się identycznie (`useQuery`,
`useMutation`, `useService`).

Każdy wpis mocka ma typ `MockResponse`: `{ service, method, response?,
error?, delay? }`. Podaj `error`, aby pasujące wywołanie
zostało odrzucone, oraz `delay`, aby zasymulować opóźnienie.

Kluczowe niuanse `TestNetronProvider` / `createTestClient`:
- Gdy właściwość `client` zostanie pominięta, `TestNetronProvider` tworzy **nową**
  instancję `createTestClient(testConfig)` przy każdym renderowaniu — przekazuj stabilny prop `client`,
  ilekroć test ponownie renderuje komponent i oczekuje zachowania stanu pamięci podręcznej zapytań.
- Duplikaty wpisów `service.method` w `mocks` nadpisują wcześniejsze wpisy w
  mapie wyszukiwania (użyj własnego nadpisania `client.invoke`, aby zwracać odpowiedzi sekwencyjnie).
- `mock.delay` nie respektuje `AbortSignal`, a `createTestClient` przechwytuje
  wyłącznie `invoke` (nie `subscribe`; przy bezpośrednim mockowaniu `client.subscribe(event, handler, observer?)`
  wywołaj `observer?.onStatus?.({ status: 'accepted', generation: 1 })`
  przed emitowaniem zdarzeń).

`@omnitron-dev/netron-react/test` eksportuje również `createWrapper(client?, testConfig?)`
(wrapper dla `renderHook`), `createQueryKey(...parts)` (dodaje prefiks `'test'`,
zwracając `['test', ...parts]` dla odizolowanych kluczy testowych) oraz pomocniki stanu zapytania
`expectLoading(result)`, `expectSuccess(result)` i `expectError(result)`.

## Niestandardowe odpowiedzi mocków {#custom-mock-responses}

Każdy wpis w `mocks` zwraca **statyczną** wartość `response` dla jednego
`service.method`. Aby rozgałęziać logikę na podstawie argumentów, nadpisz metodę
`invoke` klienta — to zwykła metoda. `createMockService` tworzy
obiekt z asynchronicznymi implementacjami metod, do których możesz przekierowywać wywołania:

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
asynchronicznych metod. **Nie** jest on automatycznie podpinany do providera —
przekieruj do niego wywołania przez `invoke` jak wyżej (lub przekaż implementacje `vi.fn()`,
aby móc weryfikować wywołania w asercjach).

## Symulowanie opóźnień {#mock-latency}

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

Parametr `delay` na poziomie pojedynczego mocka (lub `testConfig.defaultDelay`) pozwala weryfikować
pośrednie stany ładowania przed rozstrzygnięciem odpowiedzi.

## Testy z wieloma backendami {#multi-backend-tests}

W aplikacjach z wieloma backendami utwórz w konfiguracji testów `MultiBackendProvider` oparty na
mockowanym kliencie wielobackendowym — narzędzia testowe
koncentrują się na ścieżce z pojedynczym klientem; hooki wielobackendowe
(`useBackendService`, …) korzystają z dowolnego
komponentu `<MultiBackendProvider>`, który dostarczysz.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Zobacz [Wiele backendów](./multi-backend.md), aby poznać produkcyjne
API `MultiBackendProvider`, które musi spełniać mockowany klient.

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
`staleTime` i `cacheTime`, przekazuj w `config.defaults` (nie w `config.cache`, które
konfiguruje limity pojemności, takie jak `maxEntries`, `maxConcurrent` i `maxQueued`).
Przy `staleTime: 0` każde zamontowanie pobiera dane ponownie — jest to przydatne do asercji „pobrano N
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

Szpieguj metodę `invoke` klienta, aby sprawdzić, czy mutacja została wywołana z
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

`useMutation` udostępnia `isLoading` w trakcie wykonywania mutacji
(oraz `isSuccess` / `isError` / `data`).

## Testy Suspense i granic błędów {#suspense--error-boundary-tests}

Suspense to opcja `suspense: true` w `useQuery` — sprawia ona, że
hook rzuca trwające pobieranie do najbliższego komponentu `<Suspense>`,
a błędy eskaluje do najbliższej granicy błędów (error boundary):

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

## Testy integracyjne z prawdziwym backendem {#integration-tests-against-a-real-backend}

Aby uzyskać większą pewność działania, skieruj testy na uruchomiony serwer
deweloperski Titan:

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

Uruchamiaj równolegle ze stosem `test` demona omnitron:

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
(starsze pomocniki `advanceTimersAndFlush(ms)` i `nextTick()` oczekują na
`setTimeout(..., 0)` i zawieszają się, gdy `setTimeout` jest zamockowane; podobnie
`waitForQuery(timeout)` to stałe opóźnienie zegara, a nie pomocnik odpytywania, dlatego
do asercji używaj `waitFor` / `findBy*` z Testing Library).

## Dobre praktyki {#best-practices}

- **Mockuj w ramach pojedynczego pliku testowego**, a nie globalnie. Współdzielenie mocków między
  testami tworzy zależności od kolejności wykonywania.
- **Resetuj mocki** (`vi.clearAllMocks()`) w `beforeEach`, jeśli
  współdzielisz je między blokami `it`.
- **Weryfikuj wywołania oraz UI**. Samo wywołanie mocka nie jest dowodem; dowodem jest
  efekt widoczny dla użytkownika.
- **`staleTime: 0`** w testach dla pełnej przewidywalności.
- **Jeden test na jedno zachowanie**, a nie na jedną metodę. „Pokazuje ładowanie,
  a potem dane” + „pokazuje błąd w razie niepowodzenia” to dwa osobne testy.
- **Testy integracyjne** dla krytycznej ścieżki poprawnego działania; testy jednostkowe
  z mockami dla przypadków brzegowych.

## Antywzorce {#anti-patterns}

- **Bezpośrednie mockowanie `fetch`.** Omija logikę klienta;
  zamiast tego używaj `TestNetronProvider`.
- **Nieświeże mocki współdzielone między testami.** Wycieki stanu i trudne do wyjaśnienia
  awarie.
- **Testowanie szczegółów implementacji.** „Wywołuje `cache.set`”
  jest kruche; „pokazuje zaktualizowaną wartość” jest odporne na refaktoryzację.
- **Prawdziwy backend w testach jednostkowych.** Wolny, niestabilny, trudny do zasilenia danymi —
  zostaw go dla zestawu testów integracyjnych.

## Zobacz też {#see-also}

- [netron-react](./react.md) — testowane hooki
- [Wiele backendów](./multi-backend.md) — `MultiBackendProvider`
- [Buforowanie](./caching.md) — dostrajanie `staleTime` na potrzeby testów
