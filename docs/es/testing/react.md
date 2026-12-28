---
sidebar_position: 5
id: "es/testing/react"
slug: "/es/docs/testing/react"
title: "Pruebas en React"
description: "Pruebas de componentes de React que llaman a Netron: patrones con TestNetronProvider."
locale: "es"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# Pruebas en React {#react-testing}

Los componentes construidos sobre `netron-react` necesitan mocks de RPC; los componentes de Prism necesitan un `<PrismProvider>`. Esta página cubre ambos casos con patrones que escalan.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Proveedor | Cuándo usarlo |
| --------- | ------------- |
| **`TestNetronProvider`** (de `@omnitron-dev/netron-react/test`) | Pruebas de un solo backend |
| **`MultiBackendProvider`** (de `@omnitron-dev/netron-react`, con un cliente mock) | Pruebas multibackend |

`TestNetronProvider` construye un sustituto de `NetronReactClient` (mediante `createTestClient`) que intercepta las llamadas RPC y devuelve los datos predefinidos de sus `mocks`.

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

Dos elementos:

- **`testConfig.mocks`** — un arreglo de entradas `MockResponse` (`{ service, method, response?, error?, delay? }`). El método `invoke` del cliente de pruebas coincide con `service.method` y devuelve la `response` predefinida (o lanza `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — envuelve tu componente con un `NetronProvider` respaldado por el cliente de pruebas.

Para ramificar según los argumentos de la llamada, construye un objeto de servicio con **`createMockService<T>(implementations)`** (métodos asíncronos, cualquier subconjunto de la interfaz) e inyéctalo como el servicio del cliente.

## Mock multibackend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Utiliza directamente el `<MultiBackendProvider>` de producción; proporciona un cliente mock multibackend que cumpla con el mismo contrato de enrutamiento.

## Con componentes de Prism {#with-prism-components}

Los componentes de Prism necesitan un `<PrismProvider>` para el tema y el contenedor de snackbars. Envuelve una sola vez en el límite de la prueba:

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

Para las pruebas que utilizan bloques (`<DataGridBlock>`, `<AuthBlock>`, …), este envoltorio es obligatorio.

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

`useMutation` expone `isLoading` mientras está en curso (no `isPending`), además de `isSuccess` / `isError` / `data`.

## Suscripciones {#subscriptions}

Para los RPC en streaming consumidos por `useSubscription`, construye un servicio cuyo método devuelva un iterable asíncrono con `createMockService` y luego inyéctalo como el servicio del cliente:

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

El generador produce cada elemento en orden; los componentes que usan `useSubscription` los reciben a medida que llegan.

## Suspense y límites de error {#suspense--error-boundary}

Suspense corresponde a la opción `suspense: true` en `useQuery` (no existe un hook `useSuspenseQuery` separado): lanza la petición en curso hacia el `<Suspense>` más cercano y escala los errores al límite de error más cercano:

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

Las pruebas de Suspense y límites de error verifican la ruta de «degradación elegante» que necesita producción.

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

Con `defaults.staleTime: 0`, cada montaje vuelve a realizar la petición, lo que resulta útil para verificar «se consultó N veces» sin sorpresas de caché.

## Exportaciones adicionales de `@omnitron-dev/netron-react/test` {#additional-test-exports}

Además de `TestNetronProvider`, `createTestClient` y `createMockService`, el subpaquete `/test` exporta:

- `createWrapper(client?, testConfig?)` — devuelve un envoltorio para `renderHook` alrededor de `TestNetronProvider`.
- `createQueryKey(service, method, ...args)` — construye claves de consulta normalizadas para aserciones de caché.
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — aserciones de estado del resultado de la consulta.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — utilidades ligeras de temporizadores (nota: `waitForQuery` es un retardo fijo en lugar de un bucle de sondeo, y `advanceTimersAndFlush` / `nextTick` esperan `setTimeout(resolve, 0)`, por lo que es preferible usar `waitFor` de Testing Library y `vi.advanceTimersByTimeAsync(ms)` de Vitest cuando `vi.useFakeTimers()` esté activo).

## Patrón de pruebas de formularios {#form-testing-pattern}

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

`@testing-library/user-event` simula entradas reales de teclado y ratón, lo que es mucho más fiable que `fireEvent`.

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

`MemoryRouter` te permite establecer la URL inicial e inspeccionar el historial sin un navegador real.

## Pruebas E2E con Playwright {#e2e-with-playwright}

Para pruebas ejecutadas en el navegador:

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

- **Envuelve una vez en la parte superior.** Crea un componente `TestProviders` con todos tus proveedores (Prism + mocks de Netron + Router) y reutilízalo.
- **Haz aserciones a través del DOM**, no sobre los detalles internos de los mocks siempre que sea posible. `screen.getByText(...)` es mejor que `expect(mock).toHaveBeenCalled()` cuando ambos están disponibles.
- **`userEvent`, no `fireEvent`.** La simulación de entrada real detecta más errores.
- **`findBy` para operaciones asíncronas**, `getBy` para síncronas. No uses `getBy` antes de que se resuelva un efecto asíncrono.
- **Una prueba por comportamiento.** Si una prueba tiene dos `expect` que validan dos intenciones distintas, divídela.

## Antipatrones {#anti-patterns}

- **Hacer mock de `useService` directamente.** Usa `TestNetronProvider`: conserva el contrato completo del hook (carga, error, refech, etc.).
- **Ignorar las advertencias de `act()`.** Significan que el agrupamiento de actualizaciones de React te sorprendió; corrige la prueba.
- **Usar `fetch` real en pruebas unitarias.** Usa `TestNetronProvider`.
- **Estado de mock compartido entre pruebas.** Llama a `mockClear()` en `beforeEach` o vuelve a crearlo.

## Véase también {#see-also}

- [Resumen de pruebas](./index.md)
- [Paquete de pruebas](./testing-package.md)
- [Patrones de integración](./integration.md)
- [Pruebas de Netron React](../frontend/netron/testing.md) — API de `TestNetronProvider`
- [Resumen de Prism](../frontend/prism/index.md) — configuración de `<PrismProvider>`
