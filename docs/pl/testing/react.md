---
sidebar_position: 5
id: "pl/testing/react"
slug: "/pl/docs/testing/react"
title: "Testowanie Reacta"
description: "Testowanie komponentów Reacta wywołujących Netron — wzorce z TestNetronProvider."
locale: "pl"
canonicalId: "testing/react"
canonicalSha256: "a4ff8bd964eb8404"
---

# Testowanie Reacta {#react-testing}

Komponenty zbudowane na `netron-react` wymagają mocków RPC, a komponenty Prism
wymagają `<PrismProvider>`. Na tej stronie omówiono oba przypadki wraz ze
skalowalnymi wzorcami.

## TestNetronProvider i obsługa wielu backendów {#testnetronprovider--multi-backend}

| Provider | Kiedy używać |
| -------- | ------------ |
| **`TestNetronProvider`** (z `@omnitron-dev/netron-react/test`) | Testy pojedynczego backendu |
| **`MultiBackendProvider`** (z `@omnitron-dev/netron-react`, zasilony mockowanym klientem) | Testy wielu backendów |

`TestNetronProvider` tworzy zamiennik `NetronReactClient`
(za pomocą `createTestClient`), który przechwytuje wywołania RPC i zwraca
przygotowane dane z tablicy `mocks`.

## Mock pojedynczego backendu {#single-backend-mock}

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

Dwa elementy:

- **`testConfig.mocks`** — tablica wpisów `MockResponse`
  (`{ service, method, response?, error?, delay? }`). Metoda `invoke`
  klienta testowego dopasowuje wywołanie po `service.method` i zwraca
  przygotowane `response` (lub rzuca `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — opakowuje testowany
  komponent w `NetronProvider` oparty na kliencie testowym. (Przekaż stabilną
  instancję `client` z `createTestClient()`, jeśli test wykonuje ponowne
  renderowania; pominięcie `client` tworzy nowego klienta przy każdym renderowaniu
  i resetuje stan pamięci podręcznej.)

Aby rozgałęziać logikę na podstawie argumentów wywołania, utwórz obiekt serwisu za pomocą
**`createMockService<T>(implementations)`** (metody asynchroniczne, dowolny
podzbiór interfejsu) i przekieruj do niego wywołania z nadpisanej metody `client.invoke`
(`NetronReactClient` kieruje każde wywołanie `useService` przez `client.invoke` i
nie udostępnia właściwości `.service`).

## Mock wielu backendów {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Korzysta bezpośrednio z produkcyjnego `<MultiBackendProvider>` — dostarcz
mockowany klient wielobackendowy spełniający ten sam kontrakt routingu.

## Z komponentami Prism {#with-prism-components}

Komponenty Prism wymagają `<PrismProvider>` do obsługi motywu oraz hosta
powiadomień snackbar. Opakuj komponenty raz na granicy testu:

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

W testach używających bloków (`<DataGridBlock>`, `<AuthBlock>`, …)
taki wrapper jest obowiązkowy.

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

## Asercje dla mutacji {#mutation-assertions}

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

Podczas trwania żądania `useMutation` udostępnia flagę `isLoading` (a nie
`isPending`), a także `isSuccess` / `isError` / `data`.

## Subskrypcje {#subscriptions}

`useSubscription({ event, ... })` subskrybuje nazwane zdarzenia WebSocket za pośrednictwem
`client.subscribe(event, handler, observer?)` (a nie asynchronicznego iteratora w
metodzie serwisu) i rejestruje swój nasłuch dopiero wtedy, gdy `connection.isConnected`
ma wartość `true` (`TestNetronProvider` ustawia `autoConnect: false`). Ponieważ
`useSubscription` publikuje dane dopiero po potwierdzeniu przez serwer, mock
`client.subscribe` musi akceptować opcjonalny 3. argument `observer` i wywołać
`observer?.onStatus?.({ status: 'accepted', generation: 1 })` przed wyemitowaniem
zdarzeń wewnątrz `act(...)`:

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

## Suspense i granica błędów {#suspense--error-boundary}

Obsługa Suspense to opcja `suspense: true` w `useQuery` (nie ma
osobnego hooka `useSuspenseQuery`) — przekazuje ona trwające pobieranie danych
do najbliższego `<Suspense>` i eskaluje błędy do
najbliższej granicy błędów:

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

Testy Suspense i granicy błędów weryfikują ścieżkę kontrolowanej degradacji
(„graceful degradation”), która jest niezbędna na produkcji.

## Kontrola pamięci podręcznej {#cache-control}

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

Przy `defaults.staleTime: 0` każde zamontowanie komponentu ponownie pobiera dane — jest to
przydatne do asercji typu „pobrano N razy” bez niespodzianek ze strony pamięci podręcznej.

## Dodatkowe eksporty `@omnitron-dev/netron-react/test` {#additional-test-exports}

Oprócz `TestNetronProvider`, `createTestClient` i `createMockService` podścieżka
`/test` eksportuje również:

- `createWrapper(client?, testConfig?)` — zwraca wrapper dla `renderHook` oparty na `TestNetronProvider`.
- `createQueryKey(...parts)` — zwraca `['test', ...parts]` dla izolowanych kluczy testowych (dodaje prefiks `'test'`, więc nie pokrywa się z kluczami pamięci podręcznej `useService` w formacie `[serviceName, methodName, ...args]`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — asercje stanu wyniku zapytania.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — lekkie funkcje pomocnicze do obsługi timerów (uwaga: `waitForQuery` to stałe opóźnienie, a nie pętla odpytująca, natomiast `advanceTimersAndFlush` i `nextTick` oczekują na `setTimeout(resolve, 0)`, dlatego gdy aktywne jest `vi.useFakeTimers()`, lepiej używać `waitFor` z Testing Library oraz `vi.advanceTimersByTimeAsync(ms)` z Vitest).

## Wzorzec testowania formularzy {#form-testing-pattern}

Dla formularzy zbudowanych z `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` symuluje rzeczywiste interakcje z klawiaturą i myszą —
jest znacznie bardziej niezawodne niż `fireEvent`.

## Testowanie routingu {#routing-tests}

Dla komponentów korzystających z `react-router-dom`:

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

`MemoryRouter` pozwala ustawić początkowy adres URL i sprawdzać
historię bez prawdziwej przeglądarki.

## Testy E2E z użyciem Playwright {#e2e-with-playwright}

Dla testów uruchamianych w przeglądarce:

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

Zestawy testów E2E Playwright znajdują się w `packages/prism/tests/e2e/` oraz `packages/netron-browser/tests/e2e/`.

## Dobre praktyki {#best-practices}

- **Opakuj raz na górze drzewa.** Zbuduj komponent `TestProviders`
  zawierający wszystkie wymagane providery (Prism + mocki Netron + Router) i
  używaj go wielokrotnie.
- **Twórz asercje na podstawie DOM**, a nie wewnętrznego stanu mocków, wszędzie tam, gdzie to możliwe.
  `screen.getByText(...)` jest lepsze niż `expect(mock).toHaveBeenCalled()`,
  gdy oba podejścia są dostępne.
- **`userEvent`, a nie `fireEvent`.** Symulacja rzeczywistych zdarzeń wejściowych
  wykrywa więcej błędów.
- **`findBy` dla operacji asynchronicznych**, `getBy` dla synchronicznych. Nie używaj `getBy`,
  zanim zakończy się efekt asynchroniczny.
- **Jeden test na jedno zachowanie.** Jeśli test ma dwa wywołania `expect`
  sprawdzające dwie różne intencje, rozbij go.

## Antywzorce {#anti-patterns}

- **Bezpośrednie mockowanie `useService`.** Użyj `TestNetronProvider` —
  zachowuje on pełny kontrakt hooka (ładowanie, błędy, ponowne pobieranie
  itp.).
- **Ignorowanie ostrzeżeń `act()`.** Oznaczają one, że grupowanie aktualizacji (batching) Reacta
  zachowało się inaczej, niż zakładano; popraw test.
- **Prawdziwy `fetch` w testach jednostkowych.** Użyj `TestNetronProvider`.
- **Współdzielony stan mocków między testami.** Wywołuj `mockClear()` w `beforeEach`
  lub twórz mocki od nowa.

## Zobacz też {#see-also}

- [Przegląd testowania](./index.md)
- [Pakiet testowy](./testing-package.md)
- [Wzorce integracji](./integration.md)
- [Testowanie Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Przegląd Prism](../frontend/prism/index.md) — konfiguracja `<PrismProvider>`
