---
sidebar_position: 5
id: "it/testing/react"
slug: "/it/docs/testing/react"
title: "Testing di React"
description: "Testare componenti React che chiamano Netron — pattern per TestNetronProvider."
locale: "it"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# Testing di React {#react-testing}

I componenti basati su `netron-react` richiedono mock RPC; i componenti
Prism richiedono un `<PrismProvider>`. Questa pagina tratta entrambi con
pattern scalabili.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Provider | Quando |
| -------- | ------ |
| **`TestNetronProvider`** (da `@omnitron-dev/netron-react/test`) | Test a singolo backend |
| **`MultiBackendProvider`** (da `@omnitron-dev/netron-react`, alimentato da un client mock) | Test multi-backend |

`TestNetronProvider` costruisce un sostituto di `NetronReactClient`
(tramite `createTestClient`) che intercetta le chiamate RPC e restituisce
i dati predefiniti dai suoi `mocks`.

## Mock per singolo backend {#single-backend-mock}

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

Due elementi:

- **`testConfig.mocks`** — un array di voci `MockResponse`
  (`{ service, method, response?, error?, delay? }`). Il metodo `invoke`
  del client di test effettua il matching su `service.method` e restituisce la
  `response` predefinita (o solleva `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — avvolge il tuo
  componente con un `NetronProvider` supportato dal client di test.

Per diramare in base agli argomenti della chiamata, costruisci un oggetto di servizio con
**`createMockService<T>(implementations)`** (metodi asincroni, qualsiasi
sottoinsieme dell'interfaccia) e iniettalo come servizio del client.

## Mock multi-backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Utilizza direttamente il `<MultiBackendProvider>` di produzione — fornisci un
client multi-backend mock che soddisfi lo stesso contratto di
routing.

## Con i componenti Prism {#with-prism-components}

I componenti Prism richiedono un `<PrismProvider>` per il tema e l'host
degli snackbar. Avvolgi una sola volta al confine del test:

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

Per i test che utilizzano i block (`<DataGridBlock>`, `<AuthBlock>`, …),
questo wrapper è obbligatorio.

## Stati di caricamento ed errore {#loading--error-states}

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

## Asserzioni sulle mutation {#mutation-assertions}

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

`useMutation` espone `isLoading` mentre la richiesta è in corso (non
`isPending`), oltre a `isSuccess` / `isError` / `data`.

## Subscription {#subscriptions}

Per le RPC in streaming consumate da `useSubscription`, costruisci un
servizio il cui metodo restituisca un async iterable tramite
`createMockService`, quindi iniettalo come servizio del client:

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

Il generatore produce ogni elemento in ordine — i componenti che usano
`useSubscription` li ricevono man mano che arrivano.

## Suspense + error boundary {#suspense--error-boundary}

Suspense corrisponde all'opzione `suspense: true` su `useQuery` (non esiste
un hook `useSuspenseQuery` separato) — lancia la fetch in corso
al `<Suspense>` più vicino e propaga gli errori all'error boundary
più vicino:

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

I test con Suspense + error boundary verificano il percorso di «graceful degradation»
necessario in produzione.

## Controllo della cache {#cache-control}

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

Con `defaults.staleTime: 0`, ogni mount esegue un nuovo fetch — utile per
verificare «eseguito il fetch N volte» senza sorprese legate alla cache.

## Export aggiuntivi di `@omnitron-dev/netron-react/test` {#additional-test-exports}

Oltre a `TestNetronProvider`, `createTestClient` e `createMockService`, il
subpath `/test` esporta:

- `createWrapper(client?, testConfig?)` — restituisce un wrapper per `renderHook` attorno a `TestNetronProvider`.
- `createQueryKey(service, method, ...args)` — costruisce chiavi di query normalizzate per le asserzioni sulla cache.
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — asserzioni sullo stato del risultato della query.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — helper leggeri per i timer (nota: `waitForQuery` è un ritardo fisso anziché un loop di polling, e `advanceTimersAndFlush` / `nextTick` attendono `setTimeout(resolve, 0)`, quindi preferisci `waitFor` di Testing Library e `vi.advanceTimersByTimeAsync(ms)` di Vitest quando `vi.useFakeTimers()` è attivo).

## Pattern per il testing dei form {#form-testing-pattern}

Per i form costruiti con `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` simula un input reale da tastiera / mouse
— molto più affidabile di `fireEvent`.

## Test di routing {#routing-tests}

Per i componenti che utilizzano `react-router-dom`:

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

`MemoryRouter` ti consente di impostare l'URL iniziale e ispezionare la
cronologia senza un browser reale.

## E2E con Playwright {#e2e-with-playwright}

Per i test eseguiti nel browser:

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

Le suite E2E con Playwright si trovano in `packages/prism/tests/e2e/` e `packages/netron-browser/tests/e2e/`.

## Best practice {#best-practices}

- **Avvolgi una sola volta in cima.** Crea un componente `TestProviders`
  con tutti i tuoi provider (Prism + mock Netron + Router) e
  riutilizzalo.
- **Verifica tramite il DOM**, non sui dettagli interni dei mock quando possibile.
  `screen.getByText(...)` è preferibile a `expect(mock).toHaveBeenCalled()`
  quando entrambi sono disponibili.
- **`userEvent`, non `fireEvent`.** La simulazione reale dell'input
  intercetta più bug.
- **`findBy` per operazioni asincrone**, `getBy` per quelle sincrone. Non usare `getBy`
  prima che un effetto asincrono si sia risolto.
- **Un test per comportamento.** Se un test contiene due `expect` che
  verificano due intenzioni diverse, dividilo.

## Anti-pattern {#anti-patterns}

- **Mockare direttamente `useService`.** Usa `TestNetronProvider` —
  preserva l'intero contratto dell'hook (loading, error, refetch,
  ecc.).
- **Ignorare i warning di `act()`.** Significano che il batching di React
  ti ha colto di sorpresa; correggi il test.
- **`fetch` reale negli unit test.** Usa `TestNetronProvider`.
- **Stato mock condiviso tra i test.** Chiama `mockClear()` in `beforeEach`
  o ricrea il mock.

## Vedi anche {#see-also}

- [Panoramica sul testing](./index.md)
- [Pacchetto di testing](./testing-package.md)
- [Pattern di integrazione](./integration.md)
- [Testing di Netron React](../frontend/netron/testing.md) — API di `TestNetronProvider`
- [Panoramica di Prism](../frontend/prism/index.md) — configurazione di `<PrismProvider>`
