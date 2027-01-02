---
sidebar_position: 5
id: "pt-br/testing/react"
slug: "/pt-br/docs/testing/react"
title: "Testes em React"
description: "Testando componentes React que chamam o Netron — padrões com TestNetronProvider."
locale: "pt-br"
canonicalId: "testing/react"
canonicalSha256: "62635b61b63e3dfe"
---

# Testes em React {#react-testing}

Componentes construídos com `netron-react` precisam de mocks de RPC;
componentes do Prism precisam de um `<PrismProvider>`. Esta página aborda ambos com
padrões que escalam.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Provedor | Quando |
| -------- | ---- |
| **`TestNetronProvider`** (de `@omnitron-dev/netron-react/test`) | Testes com um único backend |
| **`MultiBackendProvider`** (de `@omnitron-dev/netron-react`, alimentado com um cliente mock) | Testes multi-backend |

O `TestNetronProvider` constrói um substituto de `NetronReactClient`
(via `createTestClient`) que intercepta chamadas RPC e retorna
os dados predefinidos em seus `mocks`.

## Mock de backend único {#single-backend-mock}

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

Duas partes:

- **`testConfig.mocks`** — um array de entradas `MockResponse`
  (`{ service, method, response?, error?, delay? }`). O método
  `invoke` do cliente de teste faz a correspondência por `service.method` e retorna o
  `response` predefinido (ou lança `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — envolve seu
  componente com um `NetronProvider` apoiado pelo cliente de teste. (Passe uma instância
  estável de `client` criada por `createTestClient()` ao re-renderizar durante um teste;
  omitir `client` constrói um cliente novo a cada renderização e reinicia o estado do
  cache.)

Para ramificar conforme os argumentos da chamada, construa um objeto de serviço com
**`createMockService<T>(implementations)`** (métodos assíncronos, qualquer
subconjunto da interface) e encaminhe para ele a partir de uma sobrescrita de `client.invoke`
(`NetronReactClient` também expõe `client.service<T>()` para chamadas diretas,
enquanto `useService()` roteia cada chamada através de `client.invoke` em vez de
chamar `client.service()`).

## Mock multi-backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Usa o `<MultiBackendProvider>` de produção diretamente — forneça um
cliente multi-backend mock que satisfaça o mesmo contrato de
roteamento.

## Com componentes Prism {#with-prism-components}

Componentes do Prism precisam de um `<PrismProvider>` para o tema e o host de
snackbar. Envolva uma única vez na fronteira do teste:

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

Para testes que usam blocos (`<DataGridBlock>`, `<AuthBlock>`, …),
esse wrapper é obrigatório.

## Estados de carregamento e erro {#loading--error-states}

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

## Asserções de mutação {#mutation-assertions}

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

`useMutation` expõe `isLoading` enquanto a requisição está em andamento (não
`isPending`), além de `isSuccess` / `isError` / `data`.

## Assinaturas {#subscriptions}

`useSubscription({ event, ... })` se inscreve em eventos WebSocket nomeados via
`client.subscribe(event, handler, observer?)` (não em um iterável assíncrono de um
método de serviço) e registra seu listener apenas quando `connection.isConnected`
é `true` (`TestNetronProvider` define `autoConnect: false`). Como
`useSubscription` publica payloads somente após a confirmação do servidor, um mock de
`client.subscribe` deve aceitar o 3º argumento opcional `observer` e chamar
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

## Suspense e error boundary {#suspense--error-boundary}

O Suspense é habilitado pela opção `suspense: true` em `useQuery` (não há
um hook `useSuspenseQuery` separado) — ele lança a busca em andamento
para o `<Suspense>` mais próximo e escala os erros para o
error boundary mais próximo:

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

Testes de Suspense + error boundary verificam o caminho de "degradação graciosa"
de que a produção precisa.

## Controle de cache {#cache-control}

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

Com `defaults.staleTime: 0`, cada montagem refaz a busca — útil para
validar "buscado N vezes" sem surpresas de cache.

## Exportações adicionais de `@omnitron-dev/netron-react/test` {#additional-test-exports}

Além de `TestNetronProvider`, `createTestClient` e `createMockService`, o
subcaminho `/test` exporta:

- `createWrapper(client?, testConfig?)` — retorna um wrapper de `renderHook` em torno do `TestNetronProvider`.
- `createQueryKey(...parts)` — retorna `['test', ...parts]` para chaves de teste isoladas (ele prefixa `'test'`, portanto não corresponde às chaves de cache `[serviceName, methodName, ...args]` de `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — asserções para o estado do resultado da query.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — auxiliares leves de temporizador (observação: `waitForQuery` é um atraso fixo em vez de um loop de polling, e `advanceTimersAndFlush` / `nextTick` aguardam `setTimeout(resolve, 0)`, portanto prefira o `waitFor` da Testing Library e `vi.advanceTimersByTimeAsync(ms)` do Vitest quando `vi.useFakeTimers()` estiver ativo).

## Padrão de testes de formulários {#form-testing-pattern}

Para formulários construídos com `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` simula entrada real de teclado e mouse —
muito mais confiável do que `fireEvent`.

## Testes de roteamento {#routing-tests}

Para componentes que usam `react-router-dom`:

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

O `MemoryRouter` permite definir a URL inicial e inspecionar o
histórico sem um navegador real.

## E2E com Playwright {#e2e-with-playwright}

Para testes orientados por navegador:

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

As suítes E2E do Playwright ficam em `packages/prism/tests/e2e/` e `packages/netron-browser/tests/e2e/`.

## Boas práticas {#best-practices}

- **Envolva uma única vez no topo.** Crie um componente `TestProviders`
  com todos os seus provedores (Prism + mocks do Netron + Router) e
  reutilize-o.
- **Faça asserções pelo DOM**, não pelos detalhes internos do mock sempre que possível.
  `screen.getByText(...)` é melhor que `expect(mock).toHaveBeenCalled()`
  quando ambos estão disponíveis.
- **`userEvent`, não `fireEvent`.** A simulação real de entrada
  captura mais bugs.
- **`findBy` para assíncrono**, `getBy` para síncrono. Não use `getBy`
  antes que um efeito assíncrono seja resolvido.
- **Um teste por comportamento.** Se um teste tiver dois `expect`
  validando duas intenções diferentes, divida-o.

## Antipadrões {#anti-patterns}

- **Fazer mock de `useService` diretamente.** Use `TestNetronProvider` —
  ele preserva todo o contrato do hook (carregamento, erro, refetch,
  etc.).
- **Ignorar avisos de `act()`.** Eles indicam que o batching do React
  surpreendeu você; corrija o teste.
- **`fetch` real em testes unitários.** Use `TestNetronProvider`.
- **Estado de mock compartilhado entre testes.** Chame `mockClear()` no `beforeEach`
  ou recrie o mock.

## Veja também {#see-also}

- [Visão geral de testes](./index.md)
- [Pacote de testes](./testing-package.md)
- [Padrões de integração](./integration.md)
- [Testes do Netron React](../frontend/netron/testing.md) — API do `TestNetronProvider`
- [Visão geral do Prism](../frontend/prism/index.md) — integração do `<PrismProvider>`
