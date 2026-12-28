---
sidebar_position: 10
id: "it/frontend/netron/testing"
slug: "/it/docs/frontend/netron/testing"
title: "Test"
description: "TestNetronProvider, pattern di integrazione, fixture deterministiche."
locale: "it"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# Test {#testing}

netron-react fornisce utilità di test (in
`@omnitron-dev/netron-react/test`) che consentono di pilotare i componenti
senza un backend reale.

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

Nessun trasporto reale — `TestNetronProvider` crea un client di test
(tramite `createTestClient`) il cui `invoke` viene intercettato dall'array
`mocks`. Gli hook si comportano in modo identico (`useQuery`,
`useMutation`, `useService`).

Ogni voce di mock è un `MockResponse`: `{ service, method, response?,
error?, delay? }`. Specifica `error` per far rigettare la chiamata
corrispondente e `delay` per simulare la latenza.

## Risposte mock personalizzate {#custom-mock-responses}

Ogni voce in `mocks` restituisce una `response` **statica** per un singolo
`service.method`. Per eseguire diramazioni in base agli argomenti, sovrascrivi
`invoke` del client — è un semplice metodo. `createMockService` costruisce
un oggetto di implementazioni di metodi asincroni a cui puoi inoltrare le chiamate:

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

`createMockService(implementations)` restituisce un semplice oggetto di
metodi asincroni. **Non** viene collegato automaticamente al provider —
inoltravi le chiamate tramite `invoke` come sopra (oppure passa implementazioni
`vi.fn()` in modo da poter verificare le chiamate nelle asserzioni).

## Latenza mock {#mock-latency}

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

Un `delay` per singolo mock (oppure `testConfig.defaultDelay`) consente di
verificare gli stati di caricamento intermedi prima che la risposta si risolva.

## Test multi-backend {#multi-backend-tests}

Per le app multi-backend, costruisci un `MultiBackendProvider` attorno a un
client multi-backend mock nella configurazione dei test — le utilità di test
si concentrano sul percorso a client singolo; gli hook multi-backend
(`useBackendService`, …) leggono da qualsiasi
`<MultiBackendProvider>` fornito.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Consulta [Multi-backend](./multi-backend.md) per l'API di produzione di
`MultiBackendProvider` che il client mock deve soddisfare.

## Controllo della cache nei test {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` costruisce il client; passa le impostazioni
predefinite delle query come `staleTime` e `cacheTime` sotto `config.defaults`
(non `config.cache`, che configura i limiti di capacità come `maxEntries`,
`maxConcurrent` e `maxQueued`).
Con `staleTime: 0`, ogni mount esegue un nuovo fetch — utile per verificare
"eseguito il fetch N volte" senza sorprese legate alla cache.

## Stati di caricamento ed errore {#loading--error-states}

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

## Asserzioni sulle mutation {#mutation-assertions}

Fai uno spy su `invoke` del client per verificare che una mutation sia stata
inviata con gli argomenti corretti — il proxy chiama `invoke(service, method, args)`:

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

`useMutation` espone `isLoading` mentre la mutation è in corso
(oltre a `isSuccess` / `isError` / `data`).

## Test con Suspense ed error boundary {#suspense--error-boundary-tests}

Suspense corrisponde all'opzione `suspense: true` su `useQuery` — fa sì
che l'hook lanci il fetch in corso verso il `<Suspense>` più vicino,
e propaghi gli errori verso l'error boundary più vicino:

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

## Test di integrazione contro un backend reale {#integration-tests-against-a-real-backend}

Per una maggiore affidabilità, indirizza i test verso un server di sviluppo
Titan in esecuzione:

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

Esegui insieme allo stack `test` del daemon omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Clock deterministico {#deterministic-clock}

Per comportamenti dipendenti dal tempo (`refetchInterval`, retry,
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

Preferisci `vi.advanceTimersByTimeAsync(ms)` quando `vi.useFakeTimers()` è attivo
(gli helper legacy `advanceTimersAndFlush(ms)` e `nextTick()` attendono
`setTimeout(..., 0)` e si bloccano se `setTimeout` è sottoposto a mock;
analogamente, `waitForQuery(timeout)` è un ritardo temporale fisso anziché
un helper di polling, quindi usa `waitFor` / `findBy*` di Testing Library
per le asserzioni).

## Best practice {#best-practices}

- **Mock per file di test**, non a livello globale. Condividere i mock tra i
  test introduce dipendenze dall'ordine di esecuzione.
- **Reimposta i mock** (`vi.clearAllMocks()`) in `beforeEach` se li condividi
  tra blocchi `it`.
- **Verifica chiamate + UI**. Chiamare il mock non è una prova; lo è il
  risultato visibile all'utente.
- **`staleTime: 0`** nei test per garantire prevedibilità.
- **Un test per comportamento**, non per metodo. "Mostra caricamento,
  poi dati" + "mostra errore in caso di fallimento" sono due test distinti.
- **Test di integrazione** per il percorso critico principale (happy path);
  unit test con mock per i casi limite.

## Anti-pattern {#anti-patterns}

- **Eseguire il mock di `fetch` direttamente.** Aggira la logica del client;
  usa `TestNetronProvider`.
- **Mock obsoleti condivisi tra i test.** Perdite di stato; fallimenti
  misteriosi.
- **Testare dettagli implementativi.** "Chiama `cache.set`" è fragile;
  "mostra il valore aggiornato" è robusto.
- **Backend reale negli unit test.** Lento, instabile, difficile da popolare —
  riservalo alla suite di integrazione.

## Vedi anche {#see-also}

- [netron-react](./react.md) — hook sotto test
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`
- [Caching](./caching.md) — regolazione di `staleTime` per i test
