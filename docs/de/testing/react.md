---
sidebar_position: 5
id: "de/testing/react"
slug: "/de/docs/testing/react"
title: "React-Tests"
description: "React-Komponenten testen, die Netron aufrufen — TestNetronProvider-Muster."
locale: "de"
canonicalId: "testing/react"
canonicalSha256: "a4ff8bd964eb8404"
---

# React-Tests {#react-testing}

Komponenten, die auf `netron-react` aufbauen, benötigen RPC-Mocks; Prism-Komponenten benötigen einen `<PrismProvider>`. Diese Seite behandelt beides mit skalierbaren Mustern.

## TestNetronProvider + Multi-Backend {#testnetronprovider--multi-backend}

| Provider | Wann |
| -------- | ---- |
| **`TestNetronProvider`** (aus `@omnitron-dev/netron-react/test`) | Single-Backend-Tests |
| **`MultiBackendProvider`** (aus `@omnitron-dev/netron-react`, mit einem Mock-Client) | Multi-Backend-Tests |

`TestNetronProvider` erstellt einen `NetronReactClient`-Ersatz (über `createTestClient`), der RPC-Aufrufe abfängt und die vordefinierten Daten aus seinen `mocks` zurückgibt.

## Single-Backend-Mock {#single-backend-mock}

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

Zwei Bestandteile:

- **`testConfig.mocks`** — ein Array von `MockResponse`-Einträgen (`{ service, method, response?, error?, delay? }`). Das `invoke` des Test-Clients gleicht auf `service.method` ab und gibt die vordefinierte `response` zurück (oder wirft `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — umschließt Ihre Komponente mit einem `NetronProvider`, der vom Test-Client gestützt wird. (Übergeben Sie eine stabile `client`-Instanz von `createTestClient()`, wenn innerhalb eines Tests erneut gerendert wird; das Weglassen von `client` erstellt bei jedem Render einen neuen Client und setzt den Cache-Zustand zurück.)

Um anhand von Aufrufargumenten zu verzweigen, erstellen Sie mit **`createMockService<T>(implementations)`** ein Service-Objekt (asynchrone Methoden, beliebige Teilmenge des Interfaces) und leiten Sie aus einem `client.invoke`-Override dorthin weiter (`NetronReactClient` routet jeden `useService`-Aufruf über `client.invoke` und stellt keine `.service`-Eigenschaft bereit).

## Multi-Backend-Mock {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Verwendet direkt den produktiven `<MultiBackendProvider>` — übergeben Sie einen Mock-Multi-Backend-Client, der denselben Routing-Vertrag erfüllt.

## Mit Prism-Komponenten {#with-prism-components}

Prism-Komponenten benötigen einen `<PrismProvider>` für das Theme und den Snackbar-Host. Umschließen Sie einmalig an der Testgrenze:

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

Für Tests, die Blocks verwenden (`<DataGridBlock>`, `<AuthBlock>`, …), ist dieser Wrapper zwingend erforderlich.

## Lade- + Fehlerzustände {#loading--error-states}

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

## Mutations-Assertions {#mutation-assertions}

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

`useMutation` stellt während der Ausführung `isLoading` bereit (nicht `isPending`), zusätzlich zu `isSuccess` / `isError` / `data`.

## Subscriptions {#subscriptions}

`useSubscription({ event, ... })` abonniert benannte WebSocket-Events über `client.subscribe(event, handler, observer?)` (kein Async-Iterable auf einer Service-Methode) und registriert seinen Listener erst, sobald `connection.isConnected` den Wert `true` hat (`TestNetronProvider` setzt `autoConnect: false`). Da `useSubscription` Payloads erst nach Server-Bestätigung veröffentlicht, muss ein gemocktes `client.subscribe` das optionale dritte Argument `observer` akzeptieren und `observer?.onStatus?.({ status: 'accepted', generation: 1 })` aufrufen, bevor Events innerhalb von `act(...)` ausgelöst werden:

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

## Suspense + Error Boundary {#suspense--error-boundary}

Suspense wird über die Option `suspense: true` bei `useQuery` aktiviert (es gibt keinen separaten `useSuspenseQuery`-Hook) — der laufende Fetch wird an das nächste `<Suspense>` geworfen und Fehler werden an die nächste Error Boundary eskaliert:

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

Suspense- und Error-Boundary-Tests verifizieren den Pfad der „Graceful Degradation“, den die Produktion benötigt.

## Cache-Steuerung {#cache-control}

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

Mit `defaults.staleTime: 0` wird bei jedem Mount erneut abgerufen — nützlich für Assertions wie „N-mal abgerufen“ ohne Cache-Überraschungen.

## Weitere Exporte von `@omnitron-dev/netron-react/test` {#additional-test-exports}

Neben `TestNetronProvider`, `createTestClient` und `createMockService` exportiert der Subpfad `/test`:

- `createWrapper(client?, testConfig?)` — gibt einen `renderHook`-Wrapper um `TestNetronProvider` zurück.
- `createQueryKey(...parts)` — gibt `['test', ...parts]` für isolierte Test-Keys zurück (stellt `'test'` voran und stimmt daher nicht mit den Cache-Keys `[serviceName, methodName, ...args]` von `useService` überein).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — Assertions für den Zustand von Query-Ergebnissen.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — leichtgewichtige Timer-Hilfsfunktionen (Hinweis: `waitForQuery` ist eine feste Verzögerung statt einer Polling-Schleife, und `advanceTimersAndFlush` / `nextTick` warten auf `setTimeout(resolve, 0)`; bevorzugen Sie daher `waitFor` der Testing Library und `vi.advanceTimersByTimeAsync(ms)` von Vitest, wenn `vi.useFakeTimers()` aktiv ist).

## Muster für Formular-Tests {#form-testing-pattern}

Für Formulare, die mit `<Field>` + `SchemaProvider` erstellt wurden:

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

`@testing-library/user-event` simuliert echte Tastatur- und Mauseingaben — deutlich zuverlässiger als `fireEvent`.

## Routing-Tests {#routing-tests}

Für Komponenten, die `react-router-dom` verwenden:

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

`MemoryRouter` ermöglicht es Ihnen, die anfängliche URL festzulegen und die History ohne einen echten Browser zu prüfen.

## E2E mit Playwright {#e2e-with-playwright}

Für browsergestützte Tests:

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

Playwright-E2E-Suites liegen unter `packages/prism/tests/e2e/` und `packages/netron-browser/tests/e2e/`.

## Best Practices {#best-practices}

- **Einmalig ganz oben umschließen.** Erstellen Sie eine `TestProviders`-Komponente mit all Ihren Providern (Prism + Netron-Mocks + Router) und verwenden Sie sie wieder.
- **Über das DOM prüfen**, nicht über Mock-Interna, wo immer möglich. `screen.getByText(...)` ist besser als `expect(mock).toHaveBeenCalled()`, wenn beides verfügbar ist.
- **`userEvent`, nicht `fireEvent`.** Echte Eingabesimulation findet mehr Fehler.
- **`findBy` für asynchron**, `getBy` für synchron. Verwenden Sie `getBy` nicht, bevor ein asynchroner Effekt aufgelöst wurde.
- **Ein Test pro Verhalten.** Wenn ein Test zwei `expect`-Aufrufe hat, die zwei unterschiedliche Absichten prüfen, teilen Sie ihn auf.

## Anti-Patterns {#anti-patterns}

- **`useService` direkt mocken.** Verwenden Sie `TestNetronProvider` — er bewahrt den vollständigen Hook-Vertrag (Loading, Error, Refetch usw.).
- **`act()`-Warnungen ignorieren.** Sie bedeuten, dass Sie vom React-Batching überrascht wurden; beheben Sie den Test.
- **Echtes `fetch` in Unit-Tests.** Verwenden Sie `TestNetronProvider`.
- **Geteilter Mock-Zustand über Tests hinweg.** In `beforeEach` `mockClear()` aufrufen oder neu erstellen.

## Siehe auch {#see-also}

- [Testübersicht](./index.md)
- [Testing-Paket](./testing-package.md)
- [Integrationsmuster](./integration.md)
- [Netron-React-Tests](../frontend/netron/testing.md) — `TestNetronProvider`-API
- [Prism-Übersicht](../frontend/prism/index.md) — `<PrismProvider>`-Verdrahtung
