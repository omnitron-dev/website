---
sidebar_position: 10
id: "pt-br/frontend/netron/testing"
slug: "/pt-br/docs/frontend/netron/testing"
title: "Testes"
description: "TestNetronProvider, padrões de integração e fixtures determinísticas."
locale: "pt-br"
canonicalId: "frontend/netron/testing"
canonicalSha256: "c8b484a3165e4eff"
---

# Testes {#testing}

O netron-react inclui utilitários de teste (em `@omnitron-dev/netron-react/test`) que permitem executar componentes sem um backend real.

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

Sem transporte real — o `TestNetronProvider` cria um cliente de teste (via `createTestClient`) cujo `invoke` é interceptado pelo array `mocks`. Os hooks se comportam de forma idêntica (`useQuery`, `useMutation`, `useService`).

Cada entrada de mock é um `MockResponse`: `{ service, method, response?, error?, delay? }`. Forneça `error` para fazer a chamada correspondente rejeitar e `delay` para simular latência.

Nuances importantes de `TestNetronProvider` / `createTestClient`:
- Quando `client` é omitido, o `TestNetronProvider` cria um **novo** `createTestClient(testConfig)` a cada renderização — passe uma prop `client` estável sempre que um teste renderizar novamente e esperar que o estado do cache de consultas persista.
- Entradas `service.method` duplicadas em `mocks` sobrescrevem as anteriores no mapa de busca (use uma sobrescrita personalizada de `client.invoke` para respostas sequenciais).
- `mock.delay` não observa `AbortSignal`, e `createTestClient` intercepta apenas `invoke` (não `subscribe`; ao fazer mock de `client.subscribe(event, handler, observer?)` diretamente, invoque `observer?.onStatus?.({ status: 'accepted', generation: 1 })` antes de emitir eventos).

`@omnitron-dev/netron-react/test` também exporta `createWrapper(client?, testConfig?)` (um wrapper para `renderHook`), `createQueryKey(...parts)` (adiciona `'test'` no início, retornando `['test', ...parts]` para chaves de teste isoladas) e os helpers de estado de consulta `expectLoading(result)`, `expectSuccess(result)` e `expectError(result)`.

## Respostas de mock personalizadas {#custom-mock-responses}

Cada entrada em `mocks` retorna uma `response` **estática** para um `service.method`. Para ramificar com base nos argumentos, sobrescreva o `invoke` do cliente — ele é um método simples. `createMockService` cria um objeto de implementações de métodos assíncronos para os quais você pode despachar:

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

`createMockService(implementations)` retorna um objeto simples de métodos assíncronos. Ele **não** é conectado automaticamente ao provedor — despache para ele via `invoke` como acima (ou passe implementações `vi.fn()` para poder verificar as chamadas).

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

Um `delay` por mock (ou `testConfig.defaultDelay`) permite verificar estados intermediários de carregamento antes que a resposta seja concluída.

## Testes multi-backend {#multi-backend-tests}

Para aplicações multi-backend, construa um `MultiBackendProvider` em torno de um cliente multi-backend simulado na configuração dos seus testes — os utilitários de teste focam no caminho de cliente único; os hooks multi-backend (`useBackendService`, …) leem do `<MultiBackendProvider>` que você fornecer.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Consulte [Multi-backend](./multi-backend.md) para ver a API de produção do `MultiBackendProvider` que o cliente simulado deve satisfazer.

## Controle de cache em testes {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` cria o cliente; passe padrões de consulta como `staleTime` e `cacheTime` em `config.defaults` (não em `config.cache`, que configura limites de capacidade como `maxEntries`, `maxConcurrent` e `maxQueued`). Com `staleTime: 0`, cada montagem refaz a busca — útil para verificar "buscado N vezes" sem surpresas de cache.

## Estados de carregamento e erro {#loading--error-states}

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

## Asserções de mutação {#mutation-assertions}

Espione o `invoke` do cliente para verificar se uma mutação foi disparada com os argumentos corretos — o proxy chama `invoke(service, method, args)`:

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

`useMutation` expõe `isLoading` enquanto a mutação está em andamento (além de `isSuccess` / `isError` / `data`).

## Testes de Suspense e error boundary {#suspense--error-boundary-tests}

O Suspense é habilitado pela opção `suspense: true` no `useQuery` — ela faz com que o hook lance a busca em andamento para o `<Suspense>` mais próximo e encaminhe os erros para o error boundary mais próximo:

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

## Testes de integração contra um backend real {#integration-tests-against-a-real-backend}

Para maior confiança, aponte os testes para um servidor de desenvolvimento Titan em execução:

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

Execute em conjunto com a stack `test` do daemon omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Relógio determinístico {#deterministic-clock}

Para comportamentos sensíveis ao tempo (`refetchInterval`, retentativas, debounce):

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

Prefira `vi.advanceTimersByTimeAsync(ms)` quando `vi.useFakeTimers()` estiver ativo (os helpers legados `advanceTimersAndFlush(ms)` e `nextTick()` aguardam `setTimeout(..., 0)` e travam se `setTimeout` estiver mockado; da mesma forma, `waitForQuery(timeout)` é um atraso de timer fixo em vez de um helper de polling, portanto use `waitFor` / `findBy*` da Testing Library para asserções).

## Boas práticas {#best-practices}

- **Faça mock por arquivo de teste**, não globalmente. Compartilhar mocks entre testes causa dependências de ordem.
- **Redefina os mocks** (`vi.clearAllMocks()`) em `beforeEach` se você os compartilhar entre blocos `it`.
- **Verifique chamadas + UI**. Apenas chamar o mock não é prova; o resultado visível para o usuário é.
- **`staleTime: 0`** nos testes para maior previsibilidade.
- **Um teste por comportamento**, não por método. "Exibe carregamento, depois os dados" + "exibe erro em caso de falha" são dois testes.
- **Testes de integração** para o caminho feliz crítico; testes unitários com mocks para casos de borda.

## Antipadrões {#anti-patterns}

- **Fazer mock do `fetch` diretamente.** Ignora a lógica do cliente; use `TestNetronProvider`.
- **Mocks desatualizados compartilhados entre testes.** Vazamento de estado; falhas misteriosas.
- **Testar detalhes de implementação.** "Chama `cache.set`" é frágil; "exibe o valor atualizado" é robusto.
- **Backend real em testes unitários.** Lento, instável, difícil de popular — reserve-o para a suíte de integração.

## Veja também {#see-also}

- [netron-react](./react.md) — hooks sob teste
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`
- [Cache](./caching.md) — ajuste de `staleTime` para testes
