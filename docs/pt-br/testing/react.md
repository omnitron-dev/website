---
sidebar_position: 5
id: "pt-br/testing/react"
slug: "/pt-br/docs/testing/react"
title: "Testes em React"
description: "Testando componentes React que chamam o Netron — padrões com TestNetronProvider."
locale: "pt-br"
canonicalId: "testing/react"
canonicalSha256: "b7dbce9c0111b038"
---

# Testes em React {#react-testing}

Componentes construídos sobre `netron-react` precisam de mocks de RPC;
componentes Prism precisam de um `<PrismProvider>`. Esta página aborda ambos
com padrões escaláveis.

## TestNetronProvider + múltiplos backends {#testnetronprovider--multi-backend}

| Provider | Quando usar |
| -------- | ----------- |
| **`TestNetronProvider`** (de `@omnitron-dev/netron-react/test`) | Testes com backend único |
| **`MultiBackendProvider`** (de `@omnitron-dev/netron-react`, recebendo um cliente mock) | Testes com múltiplos backends |

O `TestNetronProvider` cria um substituto de `NetronReactClient`
(via `createTestClient`) que intercepta chamadas RPC e retorna
os dados pré-definidos de seus `mocks`.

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
  `invoke` do cliente de teste faz a correspondência em `service.method`
  e retorna a `response` pré-definida (ou lança `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — envolve seu
  componente com um `NetronProvider` apoiado pelo cliente de teste.

Para ramificar com base nos argumentos da chamada, crie um objeto de serviço com
**`createMockService<T>(implementations)`** (métodos assíncronos, qualquer
subconjunto da interface) e injete-o como o serviço do cliente.

## Mock de múltiplos backends {#multi-backend-mock}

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

Componentes Prism precisam de um `<PrismProvider>` para o tema e o host
de snackbar. Envolva uma única vez na fronteira do teste:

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

`useMutation` expõe `isLoading` enquanto está em andamento (não
`isPending`), além de `isSuccess` / `isError` / `data`.

## Subscriptions {#subscriptions}

Para RPCs de streaming consumidos por `useSubscription`, crie um
serviço cujo método retorne um iterável assíncrono com
`createMockService` e, em seguida, injete-o como o serviço do cliente:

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

O generator produz cada item em ordem — componentes que usam
`useSubscription` os recebem à medida que chegam.

## Suspense + error boundary {#suspense--error-boundary}

O Suspense é habilitado pela opção `suspense: true` no `useQuery` (não existe
um hook `useSuspenseQuery` separado) — ele lança a requisição em andamento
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
          {/* SuspenseUserCard calls useQuery([...], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Testes com Suspense + error boundary verificam o fluxo de "degradação
graciosa" necessário em produção.

## Controle de cache {#cache-control}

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

Com `staleTime: 0`, cada montagem refaz a busca — útil para
afirmar "buscado N vezes" sem surpresas de cache.

## Padrão de testes de formulário {#form-testing-pattern}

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

`@testing-library/user-event` simula entradas reais de teclado e mouse
— muito mais confiável do que `fireEvent`.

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

`MemoryRouter` permite definir a URL inicial e inspecionar o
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
  com todos os seus providers (Prism + mocks do Netron + Router) e
  reutilize-o.
- **Faça asserções pelo DOM**, e não pelos detalhes internos do mock, sempre que possível.
  `screen.getByText(...)` é melhor que `expect(mock).toHaveBeenCalled()`
  quando ambos estão disponíveis.
- **`userEvent`, não `fireEvent`.** A simulação real de entrada
  captura mais bugs.
- **`findBy` para assíncrono**, `getBy` para síncrono. Não use `getBy`
  antes que um efeito assíncrono seja resolvido.
- **Um teste por comportamento.** Se um teste tem dois `expect`
  validando duas intenções diferentes, divida-o.

## Antipadrões {#anti-patterns}

- **Fazer mock do `useService` diretamente.** Use `TestNetronProvider` —
  ele preserva o contrato completo do hook (loading, error, refetch,
  etc.).
- **Ignorar avisos de `act()`.** Eles indicam que o batching do React
  pegou você de surpresa; corrija o teste.
- **Usar `fetch` real em testes unitários.** Use `TestNetronProvider`.
- **Compartilhar estado de mock entre testes.** Chame `mockClear()` no `beforeEach`
  ou recrie o mock.

## Veja também {#see-also}

- [Visão geral de testes](./index.md)
- [Pacote de testes](./testing-package.md)
- [Padrões de integração](./integration.md)
- [Testes de Netron React](../frontend/netron/testing.md) — API do `TestNetronProvider`
- [Visão geral do Prism](../frontend/prism/index.md) — configuração do `<PrismProvider>`
