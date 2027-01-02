---
sidebar_position: 5
id: "pl/testing/react"
slug: "/pl/docs/testing/react"
title: "Testowanie w React"
description: "Testowanie komponentów React wywołujących Netron — wzorce TestNetronProvider."
locale: "pl"
canonicalId: "testing/react"
canonicalSha256: "62635b61b63e3dfe"
---

# Testowanie w React {#react-testing}

Komponenty oparte na `netron-react` wymagają mocków RPC, a komponenty
Prism wymagają `<PrismProvider>`. Na tej stronie opisano oba te przypadki
wraz ze skalowalnymi wzorcami.

## TestNetronProvider i wiele backendów {#testnetronprovider--multi-backend}

| Provider | Kiedy stosować |
| -------- | -------------- |
| **`TestNetronProvider`** (z `@omnitron-dev/netron-react/test`) | Testy z pojedynczym backendem |
| **`MultiBackendProvider`** (z `@omnitron-dev/netron-react`, z przekazanym mockiem klienta) | Testy z wieloma backendami |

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
  zdefiniowaną wartość `response` (lub rzuca `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — otacza komponent
  za pomocą `NetronProvider` opartego na kliencie testowym. (W przypadku
  ponownego renderowania w trakcie testu przekaż stabilną instancję `client`
  z `createTestClient()`; pominięcie `client` tworzy nowego klienta przy
  każdym renderowaniu i resetuje stan pamięci podręcznej.)

Aby rozgałęziać logikę w zależności od argumentów wywołania, utwórz obiekt
serwisu za pomocą **`createMockService<T>(implementations)`** (metody
asynchroniczne, dowolny podzbiór interfejsu) i przekierowuj do niego
wywołania z nadpisanej metody `client.invoke` (`NetronReactClient` udostępnia
także `client.service<T>()` do bezpośrednich wywołań, natomiast `useService()`
kieruje każde wywołanie przez `client.invoke`, a nie przez `client.service()`).

## Mock wielu backendów {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Wykorzystuje bezpośrednio produkcyjny komponent `<MultiBackendProvider>` —
przekaż mock klienta wielobackendowego spełniający ten sam kontrakt routingu.

## Z komponentami Prism {#with-prism-components}

Komponenty Prism wymagają `<PrismProvider>` dla motywu oraz hosta
powiadomień snackbar. Owiń je raz na granicy testu:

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

W testach wykorzystujących bloki (`<DataGridBlock>`, `<AuthBlock>`, …)
ten wrapper jest obowiązkowy.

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

## Asercje mutacji {#mutation-assertions}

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

`useMutation` udostępnia flagę `isLoading` w trakcie wykonywania żądania
(a nie `isPending`), a także `isSuccess` / `isError` / `data`.

## Subskrypcje {#subscriptions}

`useSubscription({ event, ... })` subskrybuje nazwane zdarzenia WebSocket
poprzez `client.subscribe(event, handler, observer?)` (a nie poprzez
asynchroniczny obiekt iterowalny w metodzie serwisu) i rejestruje swój
nasłuch dopiero wtedy, gdy `connection.isConnected` ma wartość `true`
(`TestNetronProvider` ustawia `autoConnect: false`). Ponieważ
`useSubscription` publikuje dane dopiero po potwierdzeniu ze strony serwera,
mock `client.subscribe` musi przyjmować opcjonalny trzeci argument `observer`
i wywoływać `observer?.onStatus?.({ status: 'accepted', generation: 1 })`
przed wyemitowaniem zdarzeń wewnątrz `act(...)`:

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { act, render, screen } from '@testing-library/react';

it('updates on subscription events', async () => {
  const handlers = new Map<string, (payload: unknown) => void>();
  const client = createTestClient();

  vi.spyOn(client, 'getConnectionState').mockReturnValue('connected');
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

## Suspense i error boundary {#suspense--error-boundary}

Obsługa Suspense polega na przekazaniu opcji `suspense: true` do `useQuery`
(nie ma osobnego hooka `useSuspenseQuery`) — zawiesza ona trwające pobieranie
danych do najbliższego `<Suspense>` i przekazuje błędy do najbliższego
error boundary:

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

Testy łączące Suspense i error boundary weryfikują ścieżkę łagodnej
degradacji (graceful degradation), której wymaga środowisko produkcyjne.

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

Przy `defaults.staleTime: 0` każde zamontowanie komponentu ponawia pobieranie
— przydatne do weryfikacji asercji typu „pobrano N razy” bez niespodzianek
ze strony pamięci podręcznej.

## Dodatkowe eksporty `@omnitron-dev/netron-react/test` {#additional-test-exports}

Oprócz `TestNetronProvider`, `createTestClient` i `createMockService`,
podścieżka `/test` eksportuje również:

- `createWrapper(client?, testConfig?)` — zwraca wrapper dla `renderHook` otaczający `TestNetronProvider`.
- `createQueryKey(...parts)` — zwraca `['test', ...parts]` dla izolowanych kluczy testowych (dodaje `'test'` na początku, więc nie pasuje do kluczy pamięci podręcznej `[serviceName, methodName, ...args]` używanych przez `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — asercje stanu wyniku zapytania.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — lekkie funkcje pomocnicze do obsługi timerów (uwaga: `waitForQuery` to stałe opóźnienie, a nie pętla odpytywania, natomiast `advanceTimersAndFlush` / `nextTick` oczekują na `setTimeout(resolve, 0)`, dlatego gdy aktywne jest `vi.useFakeTimers()`, lepiej stosować `waitFor` z Testing Library oraz `vi.advanceTimersByTimeAsync(ms)` z Vitest).

## Wzorzec testowania formularzy {#form-testing-pattern}

Dla formularzy zbudowanych z `<Field>` i `SchemaProvider`:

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

`@testing-library/user-event` symuluje rzeczywiste wprowadzanie danych
z klawiatury i myszy — znacznie bardziej niezawodnie niż `fireEvent`.

## Testy routingu {#routing-tests}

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

`MemoryRouter` pozwala ustawić początkowy adres URL i badać historię
nawigacji bez użycia prawdziwej przeglądarki.

## Testy E2E z Playwright {#e2e-with-playwright}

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

Zestawy testów E2E dla Playwright znajdują się w `packages/prism/tests/e2e/` oraz `packages/netron-browser/tests/e2e/`.

## Dobre praktyki {#best-practices}

- **Owiń raz na samej górze.** Zbuduj komponent `TestProviders`
  zawierający wszystkie wymagane providery (Prism + mocki Netron + Router)
  i używaj go wielokrotnie.
- **Twórz asercje na podstawie DOM**, a nie wewnętrznego stanu mocków,
  wszędzie tam, gdzie to możliwe. `screen.getByText(...)` jest lepsze niż
  `expect(mock).toHaveBeenCalled()`, gdy dostępne są obie opcje.
- **`userEvent` zamiast `fireEvent`.** Symulacja rzeczywistych
  interakcji użytkownika wykrywa więcej błędów.
- **`findBy` dla operacji asynchronicznych**, `getBy` dla synchronicznych.
  Nie używaj `getBy`, zanim zakończy się efekt asynchroniczny.
- **Jeden test na jedno zachowanie.** Jeśli test zawiera dwa wywołania
  `expect` weryfikujące dwie różne intencje, rozdziel go.

## Antywzorce {#anti-patterns}

- **Bezpośrednie mockowanie `useService`.** Używaj `TestNetronProvider` —
  zachowuje on pełny kontrakt hooka (ładowanie, błędy, ponowne pobieranie
  itp.).
- **Ignorowanie ostrzeżeń `act()`.** Oznaczają one, że grupowanie
  aktualizacji (batching) w React zachowało się inaczej, niż zakładano;
  popraw test.
- **Prawdziwy `fetch` w testach jednostkowych.** Używaj `TestNetronProvider`.
- **Współdzielony stan mocków między testami.** Wywołuj `mockClear()`
  w `beforeEach` lub twórz mocki od nowa.

## Zobacz także {#see-also}

- [Przegląd testowania](./index.md)
- [Pakiet testowy](./testing-package.md)
- [Wzorce integracji](./integration.md)
- [Testowanie Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Przegląd Prism](../frontend/prism/index.md) — podłączanie `<PrismProvider>`
