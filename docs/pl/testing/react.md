---
sidebar_position: 5
id: "pl/testing/react"
slug: "/pl/docs/testing/react"
title: "Testowanie Reacta"
description: "Testowanie komponentów Reacta wywołujących Netron — wzorce TestNetronProvider."
locale: "pl"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# Testowanie Reacta {#react-testing}

Komponenty oparte na `netron-react` wymagają mocków RPC, a komponenty Prism
wymagają `<PrismProvider>`. Na tej stronie omówiono oba te elementy wraz ze
skalowalnymi wzorcami.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Provider | Kiedy stosować |
| -------- | -------------- |
| **`TestNetronProvider`** (z `@omnitron-dev/netron-react/test`) | Testy z jednym backendem |
| **`MultiBackendProvider`** (z `@omnitron-dev/netron-react`, zasilany zamockowanym klientem) | Testy wielobackendowe |

`TestNetronProvider` tworzy zamiennik `NetronReactClient`
(za pomocą `createTestClient`), który przechwytuje wywołania RPC i zwraca
przygotowane dane ze swoich `mocks`.

## Mock dla pojedynczego backendu {#single-backend-mock}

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
  (`{ service, method, response?, error?, delay? }`). Metoda
  `invoke` klienta testowego dopasowuje wywołanie po `service.method` i zwraca
  przygotowane `response` (lub rzuca `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — opakowuje testowany
  komponent w `NetronProvider` oparty na kliencie testowym.

Aby rozgałęziać logikę na podstawie argumentów wywołania, utwórz obiekt serwisu za pomocą
**`createMockService<T>(implementations)`** (metody asynchroniczne, dowolny
podzbiór interfejsu) i wstrzyknij go jako serwis klienta.

## Mock dla wielu backendów {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Używa bezpośrednio produkcyjnego komponentu `<MultiBackendProvider>` — wystarczy przekazać
zamockowanego klienta wielobackendowego spełniającego ten sam kontrakt
routingu.

## Z komponentami Prism {#with-prism-components}

Komponenty Prism wymagają `<PrismProvider>` dla motywu oraz hosta
snackbarów. Opakuj je raz na granicy testu:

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
  client.service = (() => usersMock) as never;   // inject the mock service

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

`useMutation` udostępnia flagę `isLoading` podczas trwania żądania (nie
`isPending`), a także `isSuccess` / `isError` / `data`.

## Subskrypcje {#subscriptions}

W przypadku strumieniowych wywołań RPC obsługiwanych przez `useSubscription`, utwórz za pomocą
`createMockService` serwis, którego metoda zwraca asynchroniczny obiekt iterowalny,
a następnie wstrzyknij go jako serwis klienta:

```tsx
import { createTestClient, createMockService } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

it('updates on stream events', async () => {
  const orders = createMockService<OrderService>({
    watchAll: async function* () {
      yield { type: 'created', orderId: '1' };
      yield { type: 'updated', orderId: '1', status: 'paid' };
    },
  });

  const client = createTestClient();
  client.service = (() => orders) as never;

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  await screen.findByText('1: created');
  await screen.findByText('1: paid');
});
```

Generator zwraca kolejne elementy w ustalonej kolejności — komponenty korzystające z
`useSubscription` otrzymują je na bieżąco w miarę ich napływania.

## Suspense i error boundary {#suspense--error-boundary}

Tryb Suspense to opcja `suspense: true` w `useQuery` (nie ma
osobnego hooka `useSuspenseQuery`) — przekazuje on trwające pobieranie danych
do najbliższego `<Suspense>` i eskaluje błędy do
najbliższego error boundary:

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
          {/* SuspenseUserCard calls useQuery([...], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Testy łączące Suspense i error boundary weryfikują ścieżkę łagodnej degradacji
(„graceful degradation”), której wymaga środowisko produkcyjne.

## Kontrola cache {#cache-control}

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

Przy ustawieniu `defaults.staleTime: 0` każde zamontowanie komponentu ponownie pobiera dane — jest to przydatne do
asercji „pobrano N razy” bez niespodzianek ze strony cache.

## Dodatkowe eksporty `@omnitron-dev/netron-react/test` {#additional-test-exports}

Oprócz `TestNetronProvider`, `createTestClient` i `createMockService`,
podścieżka `/test` eksportuje:

- `createWrapper(client?, testConfig?)` — zwraca wrapper dla `renderHook` opakowany w `TestNetronProvider`.
- `createQueryKey(service, method, ...args)` — buduje znormalizowane klucze zapytań do asercji cache.
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — asercje stanu wyniku zapytania.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — lekkie funkcje pomocnicze do obsługi timerów (uwaga: `waitForQuery` to stałe opóźnienie, a nie pętla odpytująca, natomiast `advanceTimersAndFlush` i `nextTick` czekają na `setTimeout(resolve, 0)`, więc gdy aktywne jest `vi.useFakeTimers()`, lepiej używać `waitFor` z Testing Library oraz `vi.advanceTimersByTimeAsync(ms)` z Vitest).

## Wzorzec testowania formularzy {#form-testing-pattern}

W przypadku formularzy zbudowanych z `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` symuluje rzeczywiste zdarzenia klawiatury i myszy
— jest to znacznie bardziej niezawodne niż `fireEvent`.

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

`MemoryRouter` pozwala ustawić początkowy adres URL i sprawdzać
historię bez prawdziwej przeglądarki.

## Testy E2E w Playwright {#e2e-with-playwright}

W przypadku testów uruchamianych w przeglądarce:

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

Zestawy testów E2E w Playwright znajdują się w `packages/prism/tests/e2e/` oraz `packages/netron-browser/tests/e2e/`.

## Dobre praktyki {#best-practices}

- **Opakuj raz na samej górze.** Zbuduj komponent `TestProviders`
  ze wszystkimi providerami (Prism + mocki Netron + Router) i
  używaj go wielokrotnie.
- **Twórz asercje przez DOM**, a nie wewnętrzny stan mocków, tam gdzie to możliwe.
  `screen.getByText(...)` jest lepsze niż `expect(mock).toHaveBeenCalled()`,
  gdy obie opcje są dostępne.
- **`userEvent`, a nie `fireEvent`.** Symulacja rzeczywistych interakcji użytkownika
  wyłapuje więcej błędów.
- **`findBy` dla operacji asynchronicznych**, `getBy` dla synchronicznych. Nie używaj `getBy`,
  zanim efekt asynchroniczny się zakończy.
- **Jeden test na jedno zachowanie.** Jeśli test ma dwa wywołania `expect`
  sprawdzające dwie różne intencje, rozdziel go.

## Antywzorce {#anti-patterns}

- **Bezpośrednie mockowanie `useService`.** Użyj `TestNetronProvider` —
  zachowuje on pełny kontrakt hooka (ładowanie, błędy, ponowne pobieranie
  itd.).
- **Ignorowanie ostrzeżeń `act()`.** Oznaczają one, że grupowanie aktualizacji (batching) w Reactcie
  Cię zaskoczyło; napraw test.
- **Prawdziwy `fetch` w testach jednostkowych.** Użyj `TestNetronProvider`.
- **Współdzielony stan mocków między testami.** Wywołuj `mockClear()` w `beforeEach`
  lub twórz mocki na nowo.

## Zobacz też {#see-also}

- [Przegląd testowania](./index.md)
- [Pakiet testowy](./testing-package.md)
- [Wzorce integracji](./integration.md)
- [Testowanie Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Przegląd Prism](../frontend/prism/index.md) — konfiguracja `<PrismProvider>`
