---
sidebar_position: 5
id: "de/testing/react"
slug: "/de/docs/testing/react"
title: "React-Testing"
description: "React-Komponenten testen, die Netron aufrufen — TestNetronProvider-Patterns."
locale: "de"
canonicalId: "testing/react"
canonicalSha256: "9749a60b5c8a57f2"
---

# React-Testing {#react-testing}

Komponenten, die auf `netron-react` aufbauen, benötigen RPC-Mocks; Prism-Komponenten
benötigen einen `<PrismProvider>`. Diese Seite behandelt beides mit
skalierbaren Patterns.

## TestNetronProvider + Multi-Backend {#testnetronprovider--multi-backend}

| Provider | Wann |
| -------- | ---- |
| **`TestNetronProvider`** (aus `@omnitron-dev/netron-react/test`) | Single-Backend-Tests |
| **`MultiBackendProvider`** (aus `@omnitron-dev/netron-react`, mit einem Mock-Client versorgt) | Multi-Backend-Tests |

`TestNetronProvider` erstellt einen `NetronReactClient`-Ersatz
(über `createTestClient`), der RPC-Aufrufe abfängt und die
vordefinierten Daten aus seinen `mocks` zurückgibt.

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

- **`testConfig.mocks`** — ein Array von `MockResponse`-Einträgen
  (`{ service, method, response?, error?, delay? }`). Die `invoke`-Methode des
  Test-Clients prüft auf Übereinstimmung mit `service.method` und gibt die
  vordefinierte `response` zurück (oder wirft `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — umschließt Ihre
  Komponente mit einem `NetronProvider`, der vom Test-Client gestützt wird. (Übergeben Sie eine stabile
  `client`-Instanz von `createTestClient()`, wenn innerhalb eines Tests erneut gerendert wird;
  das Weglassen von `client` erstellt bei jedem Render einen neuen Client und setzt den Cache-Zustand
  zurück.)

Um anhand von Aufrufargumenten zu verzweigen, erstellen Sie ein Service-Objekt mit
**`createMockService<T>(implementations)`** (asynchrone Methoden, beliebige
Teilmenge des Interfaces) und delegieren Sie über ein `client.invoke`-Override dorthin
(`NetronReactClient` leitet jeden `useService`-Aufruf über `client.invoke` weiter und
stellt keine `.service`-Eigenschaft bereit).

## Multi-Backend-Mock {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Verwendet den Produktiv-`<MultiBackendProvider>` direkt — übergeben Sie einen
Mock-Multi-Backend-Client, der denselben Routing-Vertrag
erfüllt.

## Mit Prism-Komponenten {#with-prism-components}

Prism-Komponenten benötigen einen `<PrismProvider>` für Theme + Snackbar-Host.
Umschließen Sie einmalig an der Test-Grenze:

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

Für Tests, die Blöcke verwenden (`<DataGridBlock>`, `<AuthBlock>`, …),
ist dieser Wrapper verpflichtend.

## Lade- und Fehlerzustände {#loading--error-states}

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

## Assertions für Mutationen {#mutation-assertions}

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

`useMutation` stellt während der Ausführung `isLoading` bereit (nicht
`isPending`), sowie `isSuccess` / `isError` / `data`.

## Subscriptions {#subscriptions}

`useSubscription({ event, ... })` abonniert benannte WebSocket-Events über
`client.subscribe(event, handler)` (kein Async-Iterable auf einer Service-Methode)
und registriert seinen Listener erst, sobald `connection.isConnected` den Wert `true` hat
(`TestNetronProvider` setzt `autoConnect: false`). Um eine Subscription-Komponente
zu testen, mocken Sie `client.subscribe` auf einem verbundenen Test-Client und senden Sie Test-Events
innerhalb von `act(...)`:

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

## Suspense + Error Boundary {#suspense--error-boundary}

Suspense wird über die Option `suspense: true` an `useQuery` aktiviert (es gibt
keinen separaten `useSuspenseQuery`-Hook) — es wirft den laufenden
Fetch an die nächste `<Suspense>`-Grenze und eskaliert Fehler an die
nächste Error Boundary:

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

Tests mit Suspense + Error Boundary verifizieren den Pfad für „Graceful Degradation“,
den die Produktion benötigt.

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

Mit `defaults.staleTime: 0` führt jeder Mount einen Refetch aus — nützlich, um
„N-mal gefetcht“ ohne Cache-Überraschungen zu prüfen.

## Weitere Exporte aus `@omnitron-dev/netron-react/test` {#additional-test-exports}

Neben `TestNetronProvider`, `createTestClient` und `createMockService` exportiert der
`/test`-Subpath:

- `createWrapper(client?, testConfig?)` — gibt einen `renderHook`-Wrapper um `TestNetronProvider` zurück.
- `createQueryKey(...parts)` — gibt `['test', ...parts]` für isolierte Test-Keys zurück (stellt `'test'` voran und stimmt daher nicht mit den `[serviceName, methodName, ...args]`-Cache-Keys von `useService` überein).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — Assertions für den Zustand von Query-Ergebnissen.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — leichtgewichtige Timer-Hilfsfunktionen (Hinweis: `waitForQuery` ist eine feste Verzögerung statt einer Polling-Schleife, und `advanceTimersAndFlush` / `nextTick` warten auf `setTimeout(resolve, 0)`; bevorzugen Sie daher `waitFor` aus der Testing Library und `vi.advanceTimersByTimeAsync(ms)` von Vitest, wenn `vi.useFakeTimers()` aktiv ist).

## Pattern für Formular-Tests {#form-testing-pattern}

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

`@testing-library/user-event` simuliert echte Tastatur- / Mauseingaben
— deutlich zuverlässiger als `fireEvent`.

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

`MemoryRouter` ermöglicht es Ihnen, die initiale URL festzulegen und die
History ohne echten Browser zu inspizieren.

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

Playwright-E2E-Suites befinden sich unter `packages/prism/tests/e2e/` und `packages/netron-browser/tests/e2e/`.

## Best Practices {#best-practices}

- **Einmal ganz oben umschließen.** Erstellen Sie eine `TestProviders`-Komponente
  mit all Ihren Providern (Prism + Netron-Mocks + Router) und
  verwenden Sie sie wieder.
- **Über das DOM prüfen**, statt über Mock-Interna, wo immer möglich.
  `screen.getByText(...)` schlägt `expect(mock).toHaveBeenCalled()`,
  wenn beides verfügbar ist.
- **`userEvent` statt `fireEvent`.** Echte Eingabesimulation
  deckt mehr Fehler auf.
- **`findBy` für Async**, `getBy` für Sync. Verwenden Sie `getBy` nicht,
  bevor ein asynchroner Effekt aufgelöst wurde.
- **Ein Test pro Verhalten.** Wenn ein Test zwei `expect`-Aufrufe enthält,
  die zwei unterschiedliche Absichten prüfen, teilen Sie ihn auf.

## Anti-Patterns {#anti-patterns}

- **`useService` direkt mocken.** Verwenden Sie `TestNetronProvider` —
  er erhält den vollständigen Hook-Vertrag (Loading, Error, Refetch
  usw.).
- **`act()`-Warnungen ignorieren.** Sie bedeuten, dass das Batching von React
  Sie überrascht hat; korrigieren Sie den Test.
- **Echtes `fetch` in Unit-Tests.** Verwenden Sie `TestNetronProvider`.
- **Geteilter Mock-Zustand über Tests hinweg.** Rufen Sie `mockClear()` in `beforeEach`
  auf oder erstellen Sie ihn neu.

## Siehe auch {#see-also}

- [Testing-Übersicht](./index.md)
- [Testing-Paket](./testing-package.md)
- [Integrations-Patterns](./integration.md)
- [Netron-React-Testing](../frontend/netron/testing.md) — `TestNetronProvider`-API
- [Prism-Übersicht](../frontend/prism/index.md) — `<PrismProvider>`-Verdrahtung
