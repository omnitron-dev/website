---
sidebar_position: 10
id: "es/frontend/netron/testing"
slug: "/es/docs/frontend/netron/testing"
title: "Pruebas"
description: "TestNetronProvider, patrones de integración y fixtures deterministas."
locale: "es"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# Pruebas {#testing}

netron-react incluye utilidades de prueba (bajo
`@omnitron-dev/netron-react/test`) que te permiten ejecutar componentes
sin un backend real.

## `TestNetronProvider` {#testnetronprovider}

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'list',    response: [{ id: '1', email: 'a@b.c' }] },
      ],
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

Sin transporte real: `TestNetronProvider` construye un cliente de prueba
(mediante `createTestClient`) cuyo método `invoke` es interceptado por el
arreglo `mocks`. Los hooks se comportan de forma idéntica (`useQuery`,
`useMutation`, `useService`).

Cada entrada simulada es un `MockResponse`: `{ service, method, response?,
error?, delay? }`. Proporciona `error` para hacer que la llamada coincidente
sea rechazada, y `delay` para simular latencia.

## Respuestas simuladas personalizadas {#custom-mock-responses}

Cada entrada en `mocks` devuelve una `response` **estática** para un
`service.method`. Para bifurcar según los argumentos, sobrescribe el método
`invoke` del cliente; es un método normal. `createMockService` construye un
objeto de implementaciones de métodos asíncronos al que puedes despachar llamadas:

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

const usersMock = createMockService<UserService>({
  getUser: async (id: string) => {
    if (id === 'missing') {
      throw new TitanError({ code: ErrorCode.NOT_FOUND, message: 'not found' });
    }
    return { id, email: `${id}@example.com` };
  },
});

const client = createTestClient();
// Dispatch every call to the mock service object:
client.invoke = (async (_service, method, args) =>
  (usersMock as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
) as typeof client.invoke;

render(
  <TestNetronProvider client={client}>
    <UserCard userId="missing" />
  </TestNetronProvider>
);
```

`createMockService(implementations)` devuelve un objeto simple de
métodos asíncronos. **No** se conecta automáticamente al proveedor:
despacha las llamadas hacia él mediante `invoke` como arriba (o pasa implementaciones `vi.fn()`
para poder verificar las llamadas).

## Latencia simulada {#mock-latency}

```tsx
render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'orders', method: 'getOrder', response: order, delay: 100 },
      ],
    }}
  >
    <OrderCard orderId="1" />
  </TestNetronProvider>
);
```

Un `delay` por mock (o `testConfig.defaultDelay`) te permite verificar
los estados de carga intermedios antes de que se resuelva la respuesta.

## Pruebas multibackend {#multi-backend-tests}

Para aplicaciones multibackend, construye un `MultiBackendProvider` alrededor de un
cliente multibackend simulado en tu configuración de pruebas; las utilidades de prueba
se centran en la ruta de cliente único; los hooks multibackend
(`useBackendService`, …) leen de cualquier
`<MultiBackendProvider>` que suministres.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Consulta [Multibackend](./multi-backend.md) para ver la API de producción
de `MultiBackendProvider` que el cliente simulado debe satisfacer.

## Control de caché en pruebas {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` construye el cliente; pasa los valores predeterminados de consulta como
`staleTime` y `cacheTime` bajo `config.defaults` (no en `config.cache`, que
configura límites de capacidad como `maxEntries`, `maxConcurrent` y `maxQueued`).
Con `staleTime: 0`, cada montaje vuelve a realizar la obtención de datos, lo que resulta útil para verificar «obtenido N
veces» sin sorpresas de almacenamiento en caché.

## Estados de carga y error {#loading--error-states}

```tsx
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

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

it('shows error on failure', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{
          service: 'users',
          method:  'getUser',
          error:   new TitanError({ code: ErrorCode.NOT_FOUND }),
        }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  await screen.findByText(/not found/i);
});
```

## Aserciones de mutaciones {#mutation-assertions}

Espía el método `invoke` del cliente para verificar que una mutación se ejecutó con los
argumentos correctos; el proxy llama a `invoke(service, method, args)`:

```tsx
it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const client = createTestClient({
    mocks: [{ service: 'users', method: 'invite', response: { id: 'new', email: 'x@y.z' } }],
  });
  const invokeSpy = vi.spyOn(client, 'invoke');

  render(
    <TestNetronProvider client={client}>
      <InviteForm />
    </TestNetronProvider>
  );

  await user.type(screen.getByLabelText('Email'), 'x@y.z');
  await user.click(screen.getByRole('button', { name: 'Invite' }));

  await waitFor(() => {
    expect(invokeSpy).toHaveBeenCalledWith('users', 'invite', ['x@y.z'], expect.anything());
  });
});
```

`useMutation` expone `isLoading` mientras la mutación está en curso
(además de `isSuccess` / `isError` / `data`).

## Pruebas con Suspense y límites de error {#suspense--error-boundary-tests}

Suspense corresponde a la opción `suspense: true` en `useQuery`: hace que
el hook lance la petición en curso al `<Suspense>` más cercano
y escala los errores al límite de error más cercano:

```tsx
it('falls back to error boundary on render error', () => {
  render(
    <TestNetronProvider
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
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## Pruebas de integración contra un backend real {#integration-tests-against-a-real-backend}

Para mayor confianza, apunta las pruebas a un servidor de desarrollo de Titan en
ejecución:

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const realClient = new NetronReactClient({
  url:       process.env.TEST_API_URL ?? 'http://localhost:3001',
  transport: 'http',
});

beforeAll(async () => {
  await realClient.connect();
  // Seed test data via direct RPC
  await realClient.invoke('test-utils', 'reset', []);
});

afterAll(() => realClient.disconnect());

it('full flow', async () => {
  render(<NetronProvider client={realClient}><SignInForm /></NetronProvider>);
  // ...
});
```

Ejecútalo junto con el stack `test` del demonio de omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Reloj determinista {#deterministic-clock}

Para comportamientos sensibles al tiempo (`refetchInterval`, reintentos,
debounce):

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<TestNetronProvider client={client}><Polling /></TestNetronProvider>);

await vi.waitFor(() => expect(screen.getByText('initial')).toBeInTheDocument());

// Use Vitest's async timer advancement under fake timers — the package helper
// `advanceTimersAndFlush` awaits a real `setTimeout(resolve, 0)`, which stalls
// when `setTimeout` itself is faked.
await vi.advanceTimersByTimeAsync(30_000);

await vi.waitFor(() => expect(screen.getByText('refreshed')).toBeInTheDocument());

vi.useRealTimers();
```

Prefiere `vi.advanceTimersByTimeAsync(ms)` cuando `vi.useFakeTimers()` esté activo
(los helpers heredados `advanceTimersAndFlush(ms)` y `nextTick()` esperan
`setTimeout(..., 0)` y se bloquean si `setTimeout` está simulado; de manera similar,
`waitForQuery(timeout)` es un retardo de temporizador fijo en lugar de un helper de sondeo, así que
usa `waitFor` / `findBy*` de Testing Library para las aserciones).

## Buenas prácticas {#best-practices}

- **Simula por archivo de prueba**, no de forma global. Compartir simulaciones entre
  pruebas provoca dependencias de orden.
- **Restablece las simulaciones** (`vi.clearAllMocks()`) en `beforeEach` si las
  compartes entre bloques `it`.
- **Verifica llamadas + interfaz de usuario**. Llamar al mock no es prueba suficiente; el
  resultado visible para el usuario sí lo es.
- **`staleTime: 0`** en pruebas para mayor previsibilidad.
- **Una prueba por comportamiento**, no por método. «Muestra carga y
  luego datos» + «muestra error si falla» son dos pruebas.
- **Pruebas de integración** para el flujo principal crítico; pruebas
  unitarias con simulaciones para casos extremos.

## Antipatrones {#anti-patterns}

- **Simular `fetch` directamente.** Omite la lógica del cliente;
  usa `TestNetronProvider`.
- **Mocks obsoletos compartidos entre pruebas.** Fugas de estado; fallos
  misteriosos.
- **Probar detalles de implementación.** «Llama a `cache.set`»
  es frágil; «muestra el valor actualizado» es robusto.
- **Backend real en pruebas unitarias.** Lento, inestable, difícil de inicializar:
  resérvalo para el conjunto de pruebas de integración.

## Véase también {#see-also}

- [netron-react](./react.md) — hooks bajo prueba
- [Multibackend](./multi-backend.md) — `MultiBackendProvider`
- [Almacenamiento en caché](./caching.md) — ajuste de `staleTime` para pruebas
