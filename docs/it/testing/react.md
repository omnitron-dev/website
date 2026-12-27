---
sidebar_position: 5
id: "it/testing/react"
slug: "/it/docs/testing/react"
title: "Test in React"
description: "Test di componenti React che chiamano Netron — pattern con TestNetronProvider."
locale: "it"
canonicalId: "testing/react"
canonicalSha256: "b7dbce9c0111b038"
---

# Test in React {#react-testing}

I componenti basati su `netron-react` richiedono mock per le chiamate RPC; i componenti Prism richiedono un `<PrismProvider>`. Questa pagina illustra entrambi gli aspetti con pattern scalabili.

## TestNetronProvider e multi-backend {#testnetronprovider--multi-backend}

| Provider | Quando usarlo |
| -------- | ------------- |
| **`TestNetronProvider`** (da `@omnitron-dev/netron-react/test`) | Test a singolo backend |
| **`MultiBackendProvider`** (da `@omnitron-dev/netron-react`, con un client mock) | Test multi-backend |

`TestNetronProvider` crea un sostituto di `NetronReactClient` (tramite `createTestClient`) che intercetta le chiamate RPC e restituisce i dati predefiniti dai suoi `mocks`.

## Mock a singolo backend {#single-backend-mock}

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

- **`testConfig.mocks`** — un array di voci `MockResponse` (`{ service, method, response?, error?, delay? }`). Il metodo `invoke` del client di test effettua la corrispondenza su `service.method` e restituisce la `response` predefinita (oppure solleva `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — avvolge il componente con un `NetronProvider` supportato dal client di test.

Per differenziare il comportamento in base agli argomenti della chiamata, crea un oggetto servizio con **`createMockService<T>(implementations)`** (metodi asincroni, qualsiasi sottoinsieme dell'interfaccia) e iniettalo come servizio del client.

## Mock multi-backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Utilizza direttamente il `<MultiBackendProvider>` di produzione: fornisci un client multi-backend mock che soddisfi lo stesso contratto di routing.

## Con i componenti Prism {#with-prism-components}

I componenti Prism necessitano di un `<PrismProvider>` per il tema e l'host delle snackbar. Avvolgi una sola volta al confine del test:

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

Per i test che utilizzano blocchi (`<DataGridBlock>`, `<AuthBlock>`, …), questo wrapper è obbligatorio.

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

`useMutation` espone `isLoading` mentre la richiesta è in corso (non `isPending`), oltre a `isSuccess` / `isError` / `data`.

## Sottoscrizioni {#subscriptions}

Per le RPC in streaming consumate da `useSubscription`, crea con `createMockService` un servizio il cui metodo restituisce un iterabile asincrono, quindi iniettalo come servizio del client:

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

Il generatore emette ogni elemento in ordine: i componenti che usano `useSubscription` li ricevono man mano che arrivano.

## Suspense ed error boundary {#suspense--error-boundary}

Suspense corrisponde all'opzione `suspense: true` su `useQuery` (non esiste un hook `useSuspenseQuery` separato): lancia il fetch in corso verso il `<Suspense>` più vicino e propaga gli errori all'error boundary più vicino:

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

I test con Suspense ed error boundary verificano il percorso di "degradazione elegante" necessario in produzione.

## Controllo della cache {#cache-control}

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { NetronProvider } from '@omnitron-dev/netron-react';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache
});

render(
  <NetronProvider client={client}>
    <App />
  </NetronProvider>
);
```

Con `staleTime: 0`, ogni mount esegue un nuovo fetch: utile per verificare "recuperato N volte" senza sorprese legate alla cache.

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

`@testing-library/user-event` simula reali input da tastiera e mouse, risultando molto più affidabile rispetto a `fireEvent`.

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

`MemoryRouter` consente di impostare l'URL iniziale e ispezionare la cronologia senza un browser reale.

## Test E2E con Playwright {#e2e-with-playwright}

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

Le suite E2E di Playwright si trovano in `packages/prism/tests/e2e/` e `packages/netron-browser/tests/e2e/`.

## Best practice {#best-practices}

- **Avvolgi una sola volta al livello più alto.** Crea un componente `TestProviders` con tutti i tuoi provider (Prism + mock di Netron + Router) e riutilizzalo.
- **Verifica tramite il DOM**, evitando quando possibile i dettagli interni dei mock. `screen.getByText(...)` è preferibile a `expect(mock).toHaveBeenCalled()` quando entrambi sono disponibili.
- **`userEvent`, non `fireEvent`.** La simulazione reale dell'input intercetta più bug.
- **`findBy` per operazioni asincrone**, `getBy` per quelle sincrone. Non usare `getBy` prima che un effetto asincrono si risolva.
- **Un test per ogni comportamento.** Se un test contiene due `expect` che verificano due intenti diversi, dividilo.

## Anti-pattern {#anti-patterns}

- **Fare il mock diretto di `useService`.** Usa `TestNetronProvider`: preserva l'intero contratto dell'hook (caricamento, errore, refetch, ecc.).
- **Ignorare gli avvisi di `act()`.** Significano che il batching di React ha prodotto un comportamento imprevisto; correggi il test.
- **Usare un `fetch` reale negli unit test.** Usa `TestNetronProvider`.
- **Stato dei mock condiviso tra i test.** Chiama `mockClear()` in `beforeEach` oppure ricrea i mock.

## Vedi anche {#see-also}

- [Panoramica sul testing](./index.md)
- [Pacchetto di testing](./testing-package.md)
- [Pattern di integrazione](./integration.md)
- [Testing di Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Panoramica su Prism](../frontend/prism/index.md) — configurazione di `<PrismProvider>`
