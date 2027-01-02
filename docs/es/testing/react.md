---
sidebar_position: 5
id: "es/testing/react"
slug: "/es/docs/testing/react"
title: "Pruebas en React"
description: "Pruebas de componentes React que llaman a Netron: patrones con TestNetronProvider."
locale: "es"
canonicalId: "testing/react"
canonicalSha256: "62635b61b63e3dfe"
---

# Pruebas en React {#react-testing}

Los componentes construidos sobre `netron-react` necesitan mocks de RPC; los
componentes de Prism necesitan un `<PrismProvider>`. Esta página cubre ambos casos
con patrones escalables.

## TestNetronProvider + múltiples backends {#testnetronprovider--multi-backend}

| Proveedor | Cuándo usarlo |
| --------- | ------------- |
| **`TestNetronProvider`** (de `@omnitron-dev/netron-react/test`) | Pruebas de un solo backend |
| **`MultiBackendProvider`** (de `@omnitron-dev/netron-react`, alimentado con un cliente mock) | Pruebas de múltiples backends |

`TestNetronProvider` construye un sustituto de `NetronReactClient`
(mediante `createTestClient`) que intercepta las llamadas RPC y devuelve
los datos predefinidos de sus `mocks`.

## Mock de un solo backend {#single-backend-mock}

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

Dos piezas:

- **`testConfig.mocks`** — un arreglo de entradas `MockResponse`
  (`{ service, method, response?, error?, delay? }`). El método `invoke` del
  cliente de prueba hace coincidir `service.method` y devuelve la
  `response` predefinida (o lanza `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — envuelve tu
  componente con un `NetronProvider` respaldado por el cliente de prueba. (Pasa una
  instancia estable de `client` creada con `createTestClient()` cuando vuelvas a renderizar durante una prueba;
  omitir `client` construye un cliente nuevo en cada renderizado y reinicia el
  estado de la caché.)

Para ramificar según los argumentos de llamada, crea un objeto de servicio con
**`createMockService<T>(implementations)`** (métodos asíncronos, cualquier
subconjunto de la interfaz) y redirige las llamadas hacia él desde una sobrescritura de `client.invoke`
(`NetronReactClient` también expone `client.service<T>()` para llamadas directas,
mientras que `useService()` enruta cada llamada a través de `client.invoke` en lugar de
llamar a `client.service()`).

## Mock de múltiples backends {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Usa directamente el componente de producción `<MultiBackendProvider>` — proporciona un
cliente mock de múltiples backends que cumpla el mismo contrato de
enrutamiento.

## Con componentes Prism {#with-prism-components}

Los componentes de Prism necesitan un `<PrismProvider>` para el tema y el host de
snackbars. Envuelve una sola vez en el límite de la prueba:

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

Para pruebas que usan bloques (`<DataGridBlock>`, `<AuthBlock>`, …),
este wrapper es obligatorio.

## Estados de carga y error {#loading--error-states}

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

## Aserciones de mutaciones {#mutation-assertions}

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

`useMutation` expone `isLoading` mientras está en curso (no
`isPending`), además de `isSuccess` / `isError` / `data`.

## Suscripciones {#subscriptions}

`useSubscription({ event, ... })` se suscribe a eventos WebSocket con nombre mediante
`client.subscribe(event, handler, observer?)` (no mediante un iterable asíncrono en un
método de servicio) y registra su listener solo una vez que `connection.isConnected`
es `true` (`TestNetronProvider` establece `autoConnect: false`). Dado que
`useSubscription` publica cargas útiles solo después de la confirmación del servidor, un
`client.subscribe` mock debe aceptar el tercer argumento opcional `observer` y llamar a
`observer?.onStatus?.({ status: 'accepted', generation: 1 })` antes de emitir
eventos dentro de `act(...)`:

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

## Suspense y límite de error {#suspense--error-boundary}

Suspense corresponde a la opción `suspense: true` en `useQuery` (no existe
un hook `useSuspenseQuery` separado): lanza la petición en curso
hacia el `<Suspense>` más cercano y escala los errores hacia el
límite de error (error boundary) más cercano:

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

Las pruebas de Suspense + límite de error verifican la ruta de «degradación elegante»
que necesita producción.

## Control de caché {#cache-control}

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

Con `defaults.staleTime: 0`, cada montaje vuelve a realizar la petición, lo que resulta útil para
afirmar «obtenido N veces» sin sorpresas de caché.

## Exportaciones adicionales de `@omnitron-dev/netron-react/test` {#additional-test-exports}

Además de `TestNetronProvider`, `createTestClient` y `createMockService`, el
submódulo `/test` exporta:

- `createWrapper(client?, testConfig?)` — devuelve un wrapper de `renderHook` alrededor de `TestNetronProvider`.
- `createQueryKey(...parts)` — devuelve `['test', ...parts]` para claves de prueba aisladas (antepone `'test'`, por lo que no coincide con las claves de caché `[serviceName, methodName, ...args]` de `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — aserciones de estado del resultado de la consulta.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — utilidades ligeras de temporizadores (nota: `waitForQuery` es un retardo fijo en lugar de un bucle de sondeo, y `advanceTimersAndFlush` / `nextTick` esperan a `setTimeout(resolve, 0)`, por lo que es preferible usar `waitFor` de Testing Library y `vi.advanceTimersByTimeAsync(ms)` de Vitest cuando `vi.useFakeTimers()` está activo).

## Patrón de pruebas para formularios {#form-testing-pattern}

Para formularios construidos con `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` simula entrada real de teclado y ratón,
mucho más fiable que `fireEvent`.

## Pruebas de enrutamiento {#routing-tests}

Para componentes que usan `react-router-dom`:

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

`MemoryRouter` te permite establecer la URL inicial e inspeccionar el
historial sin necesidad de un navegador real.

## Pruebas E2E con Playwright {#e2e-with-playwright}

Para pruebas ejecutadas en navegador:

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

Las suites E2E de Playwright se encuentran en `packages/prism/tests/e2e/` y `packages/netron-browser/tests/e2e/`.

## Buenas prácticas {#best-practices}

- **Envuelve una vez en el nivel superior.** Crea un componente `TestProviders`
  con todos tus proveedores (Prism + mocks de Netron + Router) y
  reutilízalo.
- **Haz aserciones a través del DOM**, no sobre detalles internos de los mocks cuando sea posible.
  `screen.getByText(...)` supera a `expect(mock).toHaveBeenCalled()`
  cuando ambos están disponibles.
- **`userEvent`, no `fireEvent`.** La simulación de entrada real
  detecta más errores.
- **`findBy` para operaciones asíncronas**, `getBy` para síncronas. No uses `getBy`
  antes de que se resuelva un efecto asíncrono.
- **Una prueba por comportamiento.** Si una prueba tiene dos `expect`
  que comprueban dos intenciones distintas, divídela.

## Antipatrones {#anti-patterns}

- **Hacer mock de `useService` directamente.** Usa `TestNetronProvider`:
  preserva el contrato completo del hook (carga, error, revalidación,
  etc.).
- **Ignorar advertencias de `act()`.** Significan que el agrupamiento de actualizaciones (batching) de React
  te tomó por sorpresa; corrige la prueba.
- **Usar `fetch` real en pruebas unitarias.** Usa `TestNetronProvider`.
- **Estado de mock compartido entre pruebas.** Llama a `mockClear()` en `beforeEach`
  o vuelve a crearlo.

## Consulta también {#see-also}

- [Resumen de pruebas](./index.md)
- [Paquete de pruebas](./testing-package.md)
- [Patrones de integración](./integration.md)
- [Pruebas de Netron React](../frontend/netron/testing.md) — API de `TestNetronProvider`
- [Resumen de Prism](../frontend/prism/index.md) — conexión de `<PrismProvider>`
