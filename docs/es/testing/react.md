---
sidebar_position: 5
id: "es/testing/react"
slug: "/es/docs/testing/react"
title: "Pruebas en React"
description: "Pruebas de componentes React que llaman a Netron: patrones de TestNetronProvider."
locale: "es"
canonicalId: "testing/react"
canonicalSha256: "b7dbce9c0111b038"
---

# Pruebas en React {#react-testing}

Los componentes construidos sobre `netron-react` necesitan mocks de RPC;
los componentes de Prism necesitan un `<PrismProvider>`. Esta página cubre
ambos con patrones que escalan.

## TestNetronProvider + multibackend {#testnetronprovider--multi-backend}

| Proveedor | Cuándo |
| -------- | ---- |
| **`TestNetronProvider`** (de `@omnitron-dev/netron-react/test`) | Pruebas con un solo backend |
| **`MultiBackendProvider`** (de `@omnitron-dev/netron-react`, alimentado con un cliente mock) | Pruebas multibackend |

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

- **`testConfig.mocks`**: un arreglo de entradas `MockResponse`
  (`{ service, method, response?, error?, delay? }`). El método
  `invoke` del cliente de pruebas busca coincidencias por `service.method`
  y devuelve la `response` predefinida (o lanza `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`**: envuelve tu
  componente con un `NetronProvider` respaldado por el cliente de pruebas.

Para bifurcar según los argumentos de llamada, construye un objeto de
servicio con **`createMockService<T>(implementations)`** (métodos asíncronos,
cualquier subconjunto de la interfaz) e inyéctalo como el servicio del cliente.

## Mock multibackend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Usa el `<MultiBackendProvider>` de producción directamente: proporciona un
cliente multibackend mock que cumpla el mismo contrato de enrutamiento.

## Con componentes de Prism {#with-prism-components}

Los componentes de Prism necesitan un `<PrismProvider>` para el tema y el
host de notificaciones snackbar. Envuelve una vez en el límite de la prueba:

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

Para las pruebas que usan bloques (`<DataGridBlock>`, `<AuthBlock>`, …),
este envoltorio es obligatorio.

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

## Aserciones de mutación {#mutation-assertions}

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

`useMutation` expone `isLoading` mientras está en curso (no
`isPending`), además de `isSuccess` / `isError` / `data`.

## Suscripciones {#subscriptions}

Para RPCs de streaming consumidos por `useSubscription`, construye un
servicio cuyo método devuelva un iterable asíncrono con
`createMockService` y luego inyéctalo como el servicio del cliente:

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

El generador emite cada elemento en orden; los componentes que usan
`useSubscription` los ven conforme llegan.

## Suspense y límite de errores {#suspense--error-boundary}

Suspense corresponde a la opción `suspense: true` en `useQuery` (no existe
un hook `useSuspenseQuery` separado): lanza la petición en curso hacia el
`<Suspense>` más cercano y escala los errores al límite de errores más
cercano:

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

Las pruebas de Suspense y límite de errores verifican la ruta de
«degradación elegante» que requiere producción.

## Control de caché {#cache-control}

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

Con `staleTime: 0`, cada montaje vuelve a obtener los datos, lo cual es
útil para comprobar «obtenido N veces» sin sorpresas de caché.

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

`@testing-library/user-event` simula entradas reales de teclado y ratón,
lo que es mucho más fiable que `fireEvent`.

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
historial sin un navegador real.

## E2E con Playwright {#e2e-with-playwright}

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

- **Envuelve una sola vez en el nivel superior.** Crea un componente
  `TestProviders` con todos tus proveedores (Prism + mocks de Netron + Router)
  y reutilízalo.
- **Haz aserciones a través del DOM**, no sobre detalles internos de los
  mocks siempre que sea posible. `screen.getByText(...)` es mejor que
  `expect(mock).toHaveBeenCalled()` cuando ambos están disponibles.
- **`userEvent`, no `fireEvent`.** La simulación real de entradas
  detecta más errores.
- **`findBy` para operaciones asíncronas**, `getBy` para síncronas. No uses
  `getBy` antes de que se resuelva un efecto asíncrono.
- **Una prueba por comportamiento.** Si una prueba tiene dos `expect` que
  comprueban dos intenciones distintas, divídela.

## Antipatrones {#anti-patterns}

- **Hacer mock de `useService` directamente.** Usa `TestNetronProvider`:
  conserva todo el contrato del hook (carga, error, refetch, etc.).
- **Ignorar las advertencias de `act()`.** Significan que el procesamiento
  por lotes de React te tomó por sorpresa; corrige la prueba.
- **Usar `fetch` real en pruebas unitarias.** Usa `TestNetronProvider`.
- **Estado de mock compartido entre pruebas.** Llama a `mockClear()` en
  `beforeEach` o recréalo.

## Véase también {#see-also}

- [Resumen de pruebas](./index.md)
- [Paquete de pruebas](./testing-package.md)
- [Patrones de integración](./integration.md)
- [Pruebas de Netron React](../frontend/netron/testing.md): API de `TestNetronProvider`
- [Resumen de Prism](../frontend/prism/index.md): conexión de `<PrismProvider>`
