---
sidebar_position: 10
id: "pt-br/frontend/netron/testing"
slug: "/pt-br/docs/frontend/netron/testing"
title: "Testes"
description: "TestNetronProvider, padrões de integração, fixtures determinísticas."
locale: "pt-br"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# Testes {#testing}

O netron-react inclui utilitários de teste (em
`@omnitron-dev/netron-react/test`) que permitem exercitar
componentes sem um backend real.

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

Sem transporte real — o `TestNetronProvider` cria um cliente
de teste (via `createTestClient`) cujo `invoke` é interceptado
pelo array `mocks`. Os hooks se comportam de forma idêntica
(`useQuery`, `useMutation`, `useService`).

Cada entrada de mock é um `MockResponse`: `{ service, method, response?,
error?, delay? }`. Forneça `error` para fazer a chamada
correspondente rejeitar e `delay` para simular latência.

## Respostas mock personalizadas {#custom-mock-responses}

Cada entrada em `mocks` retorna uma `response` **estática** para
um `service.method`. Para ramificar com base nos argumentos,
sobrescreva o `invoke` do cliente — ele é um método comum.
`createMockService` cria um objeto com implementações de
métodos assíncronos para as quais você pode despachar chamadas:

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

`createMockService(implementations)` retorna um objeto simples de
métodos assíncronos. Ele **não** é conectado automaticamente ao
provider — despache chamadas para ele via `invoke` como mostrado
acima (ou passe implementações `vi.fn()` para poder fazer
asserções sobre as chamadas).

## Latência de mock {#mock-latency}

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

Um `delay` por mock (ou `testConfig.defaultDelay`) permite fazer
asserções sobre estados intermediários de carregamento antes que a
resposta seja concluída.

## Testes multi-backend {#multi-backend-tests}

Para aplicações multi-backend, monte um `MultiBackendProvider` em
torno de um cliente multi-backend simulado na configuração dos
seus testes — os utilitários de teste focam no caminho de
cliente único; os hooks multi-backend (`useBackendService`, …)
leem de qualquer `<MultiBackendProvider>` que você fornecer.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Consulte [Multi-backend](./multi-backend.md) para ver a API de
produção do `MultiBackendProvider` que o cliente simulado deve
satisfazer.

## Controle de cache nos testes {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` cria o cliente; passe os ajustes de
cache por meio de `config`. Com `staleTime: 0`, cada montagem
refaz a busca — útil para verificar "buscado N vezes" sem
surpresas de cache.

## Estados de carregamento + erro {#loading--error-states}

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

## Asserções de mutação {#mutation-assertions}

Crie um spy no `invoke` do cliente para verificar se uma mutação
foi disparada com os argumentos corretos — o proxy chama
`invoke(service, method, args)`:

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

`useMutation` expõe `isLoading` enquanto a mutação está em
andamento (além de `isSuccess` / `isError` / `data`).

## Testes de Suspense + error boundary {#suspense--error-boundary-tests}

Suspense é a opção `suspense: true` em `useQuery` — ela faz
o hook lançar a busca em andamento para o `<Suspense>` mais
próximo e escala os erros para o error boundary mais próximo:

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

## Testes de integração contra um backend real {#integration-tests-against-a-real-backend}

Para maior confiança, aponte os testes para um servidor de
desenvolvimento Titan em execução:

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

Execute junto à stack `test` do daemon do omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Relógio determinístico {#deterministic-clock}

Para comportamentos sensíveis ao tempo (`refetchInterval`,
retentativas, debounce):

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

`advanceTimersAndFlush(ms)` avança os fake timers do vitest e
esvazia as microtasks pendentes; `nextTick()` aguarda um único
tick.

## Boas práticas {#best-practices}

- **Faça mocks por arquivo de teste**, não globalmente.
  Compartilhar mocks entre testes causa dependências de ordem.
- **Redefina os mocks** (`vi.clearAllMocks()`) no `beforeEach`
  se você os compartilhar entre blocos `it`.
- **Faça asserções nas chamadas + na UI**. Chamar o mock não é
  prova; o resultado visível para o usuário é.
- **`staleTime: 0`** nos testes para maior previsibilidade.
- **Um teste por comportamento**, não por método. "Mostra
  carregamento e depois os dados" + "mostra erro em caso de falha"
  são dois testes.
- **Testes de integração** para o caminho feliz crítico; testes
  unitários com mocks para casos extremos.

## Antipadrões {#anti-patterns}

- **Fazer mock do `fetch` diretamente.** Contorna a lógica do
  cliente; use `TestNetronProvider`.
- **Mocks desatualizados compartilhados entre testes.** Vazamento
  de estado; falhas misteriosas.
- **Testar detalhes de implementação.** "Chama `cache.set`" é
  frágil; "mostra o valor atualizado" é robusto.
- **Backend real em testes unitários.** Lento, instável, difícil
  de popular — reserve para a suíte de integração.

## Veja também {#see-also}

- [netron-react](./react.md) — hooks sob teste
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`
- [Cache](./caching.md) — ajuste de `staleTime` para testes
