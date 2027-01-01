---
sidebar_position: 10
id: "es/frontend/netron/testing"
slug: "/es/docs/frontend/netron/testing"
title: "Pruebas"
description: "TestNetronProvider, patrones de integración y fixtures deterministas."
locale: "es"
canonicalId: "frontend/netron/testing"
canonicalSha256: "c8b484a3165e4eff"
---

# Pruebas {#testing}

netron-react incluye utilidades de prueba (en
`@omnitron-dev/netron-react/test`) que te permiten probar componentes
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

Sin transporte real: `TestNetronProvider` crea un cliente de pruebas
(mediante `createTestClient`) cuyo método `invoke` es interceptado por el
arreglo `mocks`. Los hooks se comportan de forma idéntica (`useQuery`,
`useMutation`, `useService`).

Cada entrada simulada es un `MockResponse`: `{ service, method, response?,
error?, delay? }`. Proporciona `error` para hacer que la llamada coincidente
sea rechazada y `delay` para simular latencia.

Detalles clave de `TestNetronProvider` / `createTestClient`:
- Cuando se omite `client`, `TestNetronProvider` crea una **nueva** instancia de
  `createTestClient(testConfig)` en cada renderizado; pasa una prop `client`
  estable siempre que una prueba se vuelva a renderizar y espere que persista
  el estado de la caché de consultas.
- Las entradas duplicadas de `service.method` en `mocks` sobrescriben las
  anteriores en el mapa de búsqueda (usa una sobrescritura personalizada de
  `client.invoke` para respuestas secuenciales).
- `mock.delay` no observa `AbortSignal`, y `createTestClient` intercepta
  únicamente `invoke` (no `subscribe`; al simular
  `client.subscribe(event, handler, observer?)` directamente, invoca
  `observer?.onStatus?.({ status: 'accepted', generation: 1 })` antes de emitir
  eventos).

`@omnitron-dev/netron-react/test` también exporta `createWrapper(client?, testConfig?)`
(un wrapper para `renderHook`), `createQueryKey(...parts)` (antepone `'test'`,
devolviendo `['test', ...parts]` para claves de prueba aisladas) y los helpers
de estado de consulta `expectLoading(result)`, `expectSuccess(result)` y
`expectError(result)`.

## Respuestas simuladas personalizadas {#custom-mock-responses}

Cada entrada en `mocks` devuelve un `response` **estático** para un
`service.method`. Para bifurcar según los argumentos, sobrescribe `invoke` del
cliente; es un método plano. `createMockService` construye un objeto de
implementaciones de métodos asíncronos al que puedes despachar:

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

`createMockService(implementations)` devuelve un objeto plano de métodos
asíncronos. **No** se conecta automáticamente al proveedor; despacha hacia él
mediante `invoke` como se muestra arriba (o pasa implementaciones `vi.fn()` para
poder realizar aserciones sobre las llamadas).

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
estados de carga intermedios antes de que la respuesta se resuelva.

## Pruebas multi-backend {#multi-backend-tests}

Para aplicaciones multi-backend, construye un `MultiBackendProvider` alrededor
de un cliente multi-backend simulado en la configuración de tus pruebas: las
utilidades de prueba se centran en la ruta de un solo cliente; los hooks
multi-backend (`useBackendService`, …) leen del `<MultiBackendProvider>` que
proporciones.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Consulta [Multi-backend](./multi-backend.md) para ver la API de producción de
`MultiBackendProvider` que debe cumplir el cliente simulado.

## Control de caché en las pruebas {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` crea el cliente; pasa los valores predeterminados de
consulta como `staleTime` y `cacheTime` bajo `config.defaults` (no en
`config.cache`, que configura límites de capacidad como `maxEntries`,
`maxConcurrent` y `maxQueued`). Con `staleTime: 0`, cada montaje vuelve a
realizar la petición, lo cual es útil para comprobar «obtenido N veces» sin
sorpresas de caché.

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

Espía el método `invoke` del cliente para comprobar que una mutación se disparó
con los argumentos correctos; el proxy llama a `invoke(service, method, args)`:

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

`useMutation` expone `isLoading` mientras la mutación está en curso (además de
`isSuccess` / `isError` / `data`).

## Pruebas de Suspense y límites de error {#suspense--error-boundary-tests}

Suspense corresponde a la opción `suspense: true` en `useQuery`: hace que el
hook lance la petición en curso hacia el `<Suspense>` más cercano y escale los
errores al límite de error más cercano:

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
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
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

Ejecútalas junto con la pila `test` del demonio de omnitron:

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

Prefiere `vi.advanceTimersByTimeAsync(ms)` cuando `vi.useFakeTimers()` esté
activo (los helpers heredados `advanceTimersAndFlush(ms)` y `nextTick()`
esperan a `setTimeout(..., 0)` y se bloquean si `setTimeout` está simulado; de
forma similar, `waitForQuery(timeout)` es un retardo fijo de temporizador y no
un helper de sondeo, así que usa `waitFor` / `findBy*` de Testing Library para
las aserciones).

## Buenas prácticas {#best-practices}

- **Simula por archivo de pruebas**, no de forma global. Compartir mocks entre
  pruebas genera dependencias de orden.
- **Reinicia los mocks** (`vi.clearAllMocks()`) en `beforeEach` si los
  compartes entre bloques `it`.
- **Comprueba llamadas + interfaz de usuario**. Llamar al mock no es prueba
  suficiente; el resultado visible para el usuario sí lo es.
- **`staleTime: 0`** en pruebas para mayor previsibilidad.
- **Una prueba por comportamiento**, no por método. «Muestra carga y luego los
  datos» + «muestra error si falla» son dos pruebas.
- **Pruebas de integración** para la ruta feliz crítica; pruebas unitarias con
  mocks para casos límite.

## Antipatrones {#anti-patterns}

- **Simular `fetch` directamente.** Omite la lógica del cliente; usa
  `TestNetronProvider`.
- **Mocks obsoletos compartidos entre pruebas.** Filtraciones de estado; fallos
  misteriosos.
- **Probar detalles de implementación.** «Llama a `cache.set`» es frágil;
  «muestra el valor actualizado» es robusto.
- **Backend real en pruebas unitarias.** Lento, inestable y difícil de poblar
  con datos iniciales; resérvalo para la suite de integración.

## Véase también {#see-also}

- [netron-react](./react.md) — hooks bajo prueba
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`
- [Caching](./caching.md) — ajuste de `staleTime` para pruebas
