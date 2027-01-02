---
sidebar_position: 5
id: "de/testing/react"
slug: "/de/docs/testing/react"
title: "React-Tests"
description: "React-Komponenten testen, die Netron aufrufen — TestNetronProvider-Muster."
locale: "de"
canonicalId: "testing/react"
canonicalSha256: "62635b61b63e3dfe"
---

# React-Tests {#react-testing}

Komponenten, die auf `netron-react` aufbauen, benötigen RPC-Mocks; Prism-Komponenten benötigen einen `<PrismProvider>`. Diese Seite behandelt beides mit skalierbaren Mustern.

## TestNetronProvider + Multi-Backend {#testnetronprovider--multi-backend}

| Provider | Wann |
| -------- | ---- |
| **`TestNetronProvider`** (aus `@omnitron-dev/netron-react/test`) | Single-Backend-Tests |
| **`MultiBackendProvider`** (aus `@omnitron-dev/netron-react`, mit einem Mock-Client versorgt) | Multi-Backend-Tests |

`TestNetronProvider` erstellt einen Ersatz für `NetronReactClient` (über `createTestClient`), der RPC-Aufrufe abfängt und die vordefinierten Daten aus seinen `mocks` zurückgibt.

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

- **`testConfig.mocks`** — ein Array von `MockResponse`-Einträgen (`{ service, method, response?, error?, delay? }`). Die `invoke`-Methode des Test-Clients gleicht `service.method` ab und gibt die hinterlegte `response` zurück (oder wirft `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — umschließt Ihre Komponente mit einem `NetronProvider`, der vom Test-Client gestützt wird. (Übergeben Sie eine stabile `client`-Instanz aus `createTestClient()`, wenn Sie innerhalb eines Tests erneut rendern; das Weglassen von `client` erzeugt bei jedem Render einen neuen Client und setzt den Cache-Zustand zurück.)

Um abhängig von Aufrufargumenten zu verzweigen, erstellen Sie ein Service-Objekt mit **`createMockService<T>(implementations)`** (asynchrone Methoden, beliebige Teilmenge des Interfaces) und delegieren Sie aus einer `client.invoke`-Überschreibung an dieses Objekt (`NetronReactClient` stellt zwar auch `client.service<T>()` für direkte Aufrufe bereit, `useService()` leitet jedoch jeden Aufruf über `client.invoke` statt über `client.service()`).

## Multi-Backend-Mock {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Verwendet direkt den produktiven `<MultiBackendProvider>` — übergeben Sie einen gemockten Multi-Backend-Client, der denselben Routing-Vertrag erfüllt.

## Mit Prism-Komponenten {#with-prism-components}

Prism-Komponenten benötigen einen `<PrismProvider>` für Theme- und Snackbar-Host. Umschließen Sie die Tests einmal an der Testgrenze:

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

`useMutation` stellt während der Ausführung `isLoading` bereit (nicht `isPending`), sowie `isSuccess` / `isError` / `data`.

## Subscriptions {#subscriptions}

`useSubscription({ event, ... })` abonniert benannte WebSocket-Events über `client.subscribe(event, handler, observer?)` (kein Async-Iterable auf einer Service-Methode) und registriert seinen Listener erst, sobald `connection.isConnected` auf `true` steht (`TestNetronProvider` setzt `autoConnect: false`). Da `useSubscription` Payloads erst nach Bestätigung durch den Server veröffentlicht, muss ein gemocktes `client.subscribe` das optionale dritte Argument `observer` akzeptieren und `observer?.onStatus?.({ status: 'accepted', generation: 1 })` aufrufen, bevor Events innerhalb von `act(...)` ausgelöst werden:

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

## Suspense + Error Boundary {#suspense--error-boundary}

Suspense wird über die Option `suspense: true` an `useQuery` aktiviert (es gibt keinen separaten `useSuspenseQuery`-Hook) — laufende Fetches werden an das nächste `<Suspense>` geworfen und Fehler an die nächste Error Boundary eskaliert:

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

Tests mit Suspense und Error Boundary überprüfen den Pfad für „Graceful Degradation“, den die Produktionsumgebung benötigt.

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

Mit `defaults.staleTime: 0` lädt jeder Mount neu — nützlich, um ohne Cache-Überraschungen zu prüfen, dass „N-mal gefetcht“ wurde.

## Weitere Exporte von `@omnitron-dev/netron-react/test` {#additional-test-exports}

Neben `TestNetronProvider`, `createTestClient` und `createMockService` exportiert der Subpfad `/test`:

- `createWrapper(client?, testConfig?)` — gibt einen `renderHook`-Wrapper um `TestNetronProvider` zurück.
- `createQueryKey(...parts)` — gibt `['test', ...parts]` für isolierte Test-Keys zurück (stellt `'test'` voran, sodass er nicht mit den Cache-Keys `[serviceName, methodName, ...args]` von `useService` kollidiert).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — Zustands-Assertions für Query-Ergebnisse.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — leichtgewichtige Timer-Hilfsfunktionen (Hinweis: `waitForQuery` ist eine feste Verzögerung statt einer Polling-Schleife, und `advanceTimersAndFlush` / `nextTick` warten auf `setTimeout(resolve, 0)`; bevorzugen Sie daher `waitFor` aus der Testing Library und `vi.advanceTimersByTimeAsync(ms)` von Vitest, wenn `vi.useFakeTimers()` aktiv ist).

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

`MemoryRouter` ermöglicht es Ihnen, die Start-URL festzulegen und den Verlauf ohne echten Browser zu prüfen.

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

- **Einmal ganz außen umschließen.** Erstellen Sie eine `TestProviders`-Komponente mit all Ihren Providern (Prism + Netron-Mocks + Router) und verwenden Sie sie wieder.
- **Über das DOM prüfen**, statt über Mock-Interna, wo immer möglich. `screen.getByText(...)` ist `expect(mock).toHaveBeenCalled()` überlegen, wenn beides zur Verfügung steht.
- **`userEvent` statt `fireEvent`.** Echte Eingabesimulation deckt mehr Fehler auf.
- **`findBy` für asynchrone, `getBy` für synchrone Abfragen.** Verwenden Sie `getBy` nicht, bevor ein asynchroner Effekt abgeschlossen ist.
- **Ein Test pro Verhalten.** Wenn ein Test zwei `expect`-Aufrufe hat, die zwei unterschiedliche Ziele prüfen, teilen Sie ihn auf.

## Anti-Patterns {#anti-patterns}

- **`useService` direkt mocken.** Verwenden Sie `TestNetronProvider` — er bewahrt den vollständigen Hook-Vertrag (Loading, Error, Refetch usw.).
- **`act()`-Warnungen ignorieren.** Sie bedeuten, dass das Batching von React anders gegriffen hat als erwartet; beheben Sie die Ursache im Test.
- **Echtes `fetch` in Unit-Tests.** Verwenden Sie `TestNetronProvider`.
- **Geteilter Mock-Zustand über Tests hinweg.** Rufen Sie `mockClear()` in `beforeEach` auf oder erstellen Sie Mocks neu.

## Siehe auch {#see-also}

- [Test-Übersicht](./index.md)
- [Testing-Paket](./testing-package.md)
- [Integrationsmuster](./integration.md)
- [Netron-React-Tests](../frontend/netron/testing.md) — `TestNetronProvider`-API
- [Prism-Übersicht](../frontend/prism/index.md) — `<PrismProvider>`-Verdrahtung
