---
sidebar_position: 5
id: "it/testing/react"
slug: "/it/docs/testing/react"
title: "Test in React"
description: "Testare componenti React che invocano Netron — pattern con TestNetronProvider."
locale: "it"
canonicalId: "testing/react"
canonicalSha256: "9749a60b5c8a57f2"
---

# Test in React {#react-testing}

I componenti basati su `netron-react` richiedono mock RPC; i componenti
Prism richiedono un `<PrismProvider>`. Questa pagina illustra entrambi i
casi con pattern scalabili.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Provider | Quando usarlo |
| -------- | ------------- |
| **`TestNetronProvider`** (da `@omnitron-dev/netron-react/test`) | Test su singolo backend |
| **`MultiBackendProvider`** (da `@omnitron-dev/netron-react`, con un client mock) | Test multi-backend |

`TestNetronProvider` crea un sostituto di `NetronReactClient`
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
  (`{ service, method, response?, error?, delay? }`). Il metodo
  `invoke` del client di test confronta `service.method` e restituisce la
  `response` predefinita (oppure solleva `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — avvolge il
  componente con un `NetronProvider` supportato dal client di test. (Passa
  un'istanza stabile di `client` ottenuta da `createTestClient()` quando
  effettui più render in un test; omettere `client` crea un nuovo client a
  ogni render e azzera lo stato della cache.)

Per diversificare il comportamento in base agli argomenti della chiamata,
costruisci un oggetto servizio con **`createMockService<T>(implementations)`**
(metodi asincroni, qualsiasi sottoinsieme dell'interfaccia) e indirizza le
chiamate verso di esso da un override di `client.invoke`
(`NetronReactClient` instrada ogni chiamata `useService` attraverso
`client.invoke` e non espone una proprietà `.service`).

## Mock multi-backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Utilizza direttamente il `<MultiBackendProvider>` di produzione — fornisci
un client multi-backend mock che soddisfi lo stesso contratto di routing.

## Con i componenti Prism {#with-prism-components}

I componenti Prism richiedono un `<PrismProvider>` per il tema e l'host
delle snackbar. Avvolgi una sola volta al confine del test:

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

Per i test che utilizzano i blocchi (`<DataGridBlock>`, `<AuthBlock>`, …),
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

`useMutation` espone `isLoading` mentre la richiesta è in corso (non
`isPending`), oltre a `isSuccess` / `isError` / `data`.

## Sottoscrizioni {#subscriptions}

`useSubscription({ event, ... })` si sottoscrive a eventi WebSocket nominali
tramite `client.subscribe(event, handler)` (non a un iterabile asincrono su
un metodo del servizio) e registra il proprio listener solo quando
`connection.isConnected` è `true` (`TestNetronProvider` imposta
`autoConnect: false`). Per testare un componente con sottoscrizioni, esegui
il mock di `client.subscribe` su un client di test connesso ed emetti gli
eventi di test all'interno di `act(...)`:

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
  vi.spyOn(client, 'subscribe').mockImplementation((event, handler) => {
    handlers.set(event, handler);
    return () => { handlers.delete(event); };
  });

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  act(() => {
    handlers.get('orders.updated')?.({ type: 'created', orderId: '1' });
    handlers.get('orders.updated')?.({ type: 'updated', orderId: '1', status: 'paid' });
  });

  await screen.findByText('1: paid');
});
```

## Suspense + error boundary {#suspense--error-boundary}

Suspense corrisponde all'opzione `suspense: true` su `useQuery` (non
esiste un hook `useSuspenseQuery` separato) — inoltra il fetch in corso al
`<Suspense>` più vicino e propaga gli errori all'error boundary più vicino:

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

I test con Suspense ed error boundary verificano il percorso di
"degradazione graduale" necessario in produzione.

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

Con `defaults.staleTime: 0`, ogni mount riesegue il fetch — utile per
verificare "recuperato N volte" senza sorprese legate alla cache.

## Esportazioni aggiuntive di `@omnitron-dev/netron-react/test` {#additional-test-exports}

Oltre a `TestNetronProvider`, `createTestClient` e `createMockService`, il
subpath `/test` esporta:

- `createWrapper(client?, testConfig?)` — restituisce un wrapper per `renderHook` attorno a `TestNetronProvider`.
- `createQueryKey(...parts)` — restituisce `['test', ...parts]` per chiavi di test isolate (antepone `'test'`, quindi non coincide con le chiavi di cache `[serviceName, methodName, ...args]` di `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — asserzioni sullo stato del risultato della query.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — helper leggeri per i timer (nota: `waitForQuery` applica un ritardo fisso anziché un ciclo di polling, mentre `advanceTimersAndFlush` / `nextTick` attendono `setTimeout(resolve, 0)`, quindi preferisci `waitFor` di Testing Library e `vi.advanceTimersByTimeAsync(ms)` di Vitest quando `vi.useFakeTimers()` è attivo).

## Pattern per il test dei form {#form-testing-pattern}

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

`@testing-library/user-event` simula un reale input da tastiera e mouse —
molto più affidabile rispetto a `fireEvent`.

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

`MemoryRouter` ti permette di impostare l'URL iniziale e ispezionare la
cronologia senza un browser reale.

## Test E2E con Playwright {#e2e-with-playwright}

Per i test guidati dal browser:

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

- **Avvolgi una sola volta in cima.** Crea un componente `TestProviders`
  con tutti i tuoi provider (Prism + mock di Netron + Router) e
  riutilizzalo.
- **Verifica tramite il DOM**, anziché i dettagli interni dei mock quando
  possibile. `screen.getByText(...)` è preferibile a
  `expect(mock).toHaveBeenCalled()` quando entrambi sono disponibili.
- **`userEvent`, non `fireEvent`.** La simulazione reale dell'input
  intercetta più bug.
- **`findBy` per l'asincrono**, `getBy` per il sincrono. Non usare `getBy`
  prima che un effetto asincrono si risolva.
- **Un test per comportamento.** Se un test contiene due `expect` che
  verificano due intenti diversi, dividilo.

## Anti-pattern {#anti-patterns}

- **Eseguire il mock diretto di `useService`.** Usa `TestNetronProvider` —
  preserva l'intero contratto dell'hook (loading, error, refetch, ecc.).
- **Avvisi `act()` ignorati.** Significano che il batching di React ti ha
  colto di sorpresa; correggi il test.
- **`fetch` reale negli unit test.** Usa `TestNetronProvider`.
- **Stato dei mock condiviso tra i test.** Esegui `mockClear()` in
  `beforeEach` oppure ricreali.

## Vedi anche {#see-also}

- [Panoramica sul testing](./index.md)
- [Pacchetto di testing](./testing-package.md)
- [Pattern di integrazione](./integration.md)
- [Testing di Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Panoramica di Prism](../frontend/prism/index.md) — configurazione di `<PrismProvider>`
