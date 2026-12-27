---
sidebar_position: 10
id: "it/frontend/netron/testing"
slug: "/it/docs/frontend/netron/testing"
title: "Test"
description: "TestNetronProvider, pattern di integrazione e fixture deterministiche."
locale: "it"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# Test {#testing}

netron-react include utilità di test (in
`@omnitron-dev/netron-react/test`) che consentono di testare i componenti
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

Nessun trasporto reale: `TestNetronProvider` crea un client di test
(tramite `createTestClient`) il cui metodo `invoke` viene intercettato dall'array
`mocks`. Gli hook si comportano in modo identico (`useQuery`,
`useMutation`, `useService`).

Ogni voce di mock è un `MockResponse`: `{ service, method, response?,
error?, delay? }`. Specifica `error` per far fallire la chiamata
corrispondente e `delay` per simulare la latenza.

## Risposte mock personalizzate {#custom-mock-responses}

Ogni voce in `mocks` restituisce una `response` **statica** per un
`service.method`. Per diramare in base agli argomenti, sovrascrivi il metodo
`invoke` del client: è un normale metodo. `createMockService` costruisce un
oggetto di implementazioni asincrone dei metodi a cui puoi inoltrare le chiamate:

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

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
metodi asincroni. **Non** viene collegato automaticamente al provider:
inoltra le chiamate tramite `invoke` come mostrato sopra (oppure passa
implementazioni `vi.fn()` per poter verificare le invocazioni).

## Latenza simulata {#mock-latency}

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

Un `delay` per singolo mock (o `testConfig.defaultDelay`) ti permette di verificare
gli stati intermedi di caricamento prima che la risposta venga risolta.

## Test multi-backend {#multi-backend-tests}

Per le applicazioni multi-backend, costruisci un `MultiBackendProvider` attorno a un
client multi-backend simulato nella configurazione dei test: le utilità di test
si concentrano sul percorso a client singolo, mentre gli hook multi-backend
(`useBackendService`, …) leggono dal
`<MultiBackendProvider>` che fornisci.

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
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` crea il client; passa i parametri di regolazione della cache
tramite `config`. Con `staleTime: 0`, ogni mount esegue un nuovo fetch:
utile per verificare che i dati siano stati recuperati N volte senza sorprese legate alla cache.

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

## Asserzioni sulle mutazioni {#mutation-assertions}

Crea uno spy su `invoke` del client per verificare che una mutazione sia stata eseguita con gli
argomenti corretti — il proxy chiama `invoke(service, method, args)`:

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

`useMutation` espone `isLoading` mentre la mutazione è in corso
(oltre a `isSuccess` / `isError` / `data`).

## Test con Suspense ed error boundary {#suspense--error-boundary-tests}

Suspense corrisponde all'opzione `suspense: true` su `useQuery`: fa sì che
l'hook lanci la promessa del fetch in corso al `<Suspense>` più vicino
e propaghi gli errori all'error boundary più vicino:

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

## Test di integrazione con un backend reale {#integration-tests-against-a-real-backend}

Per una maggiore affidabilità, punta i test verso un server di sviluppo Titan
in esecuzione:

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

Eseguili insieme allo stack `test` del demone omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Orologio deterministico {#deterministic-clock}

Per comportamenti sensibili al tempo (`refetchInterval`, tentativi di retry,
debounce):

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, advanceTimersAndFlush }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<NetronProvider client={client}><Polling /></NetronProvider>);

await screen.findByText('initial');

await advanceTimersAndFlush(30_000);    // trigger refetch interval + flush microtasks

await screen.findByText('refreshed');

vi.useRealTimers();
```

`advanceTimersAndFlush(ms)` fa avanzare i fake timer di vitest e
svuota i microtask in sospeso; `nextTick()` attende un singolo tick.

## Buone pratiche {#best-practices}

- **Definisci i mock per singolo file di test**, non globalmente. Condividere i mock tra
  test diversi introduce dipendenze dall'ordine di esecuzione.
- **Reimposta i mock** (`vi.clearAllMocks()`) in `beforeEach` se li
  condividi tra più blocchi `it`.
- **Verifica sia le chiamate sia la UI**. Verificare la chiamata al mock non è una prova sufficiente;
  ciò che conta è il risultato visibile all'utente.
- **`staleTime: 0`** nei test per garantire la prevedibilità.
- **Un test per comportamento**, non per metodo. "Mostra il caricamento,
  poi i dati" e "mostra un errore in caso di fallimento" sono due test distinti.
- **Test di integrazione** per il flusso principale critico; unit
  test con mock per i casi limite.

## Anti-pattern {#anti-patterns}

- **Fare il mock di `fetch` direttamente.** Aggira la logica del client;
  usa `TestNetronProvider`.
- **Mock obsoleti condivisi tra i test.** Causano perdita di isolamento dello stato e
  fallimenti inspiegabili.
- **Testare i dettagli implementativi.** Verificare "chiama `cache.set`"
  è fragile; verificare "mostra il valore aggiornato" è robusto.
- **Backend reale negli unit test.** Lento, instabile, difficile da inizializzare:
  riservalo alla suite di integrazione.

## Vedi anche {#see-also}

- [netron-react](./react.md) — gli hook sotto test
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`
- [Caching](./caching.md) — configurazione di `staleTime` per i test
