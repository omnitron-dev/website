---
sidebar_position: 5
id: "uk/testing/react"
slug: "/uk/docs/testing/react"
title: "Тестування React"
description: "Тестування React-компонентів, які викликають Netron — патерни TestNetronProvider."
locale: "uk"
canonicalId: "testing/react"
canonicalSha256: "62635b61b63e3dfe"
---

# Тестування React {#react-testing}

Компонентам, побудованим на `netron-react`, потрібні RPC-моки; компонентам Prism потрібен `<PrismProvider>`. На цій сторінці розглянуто обидва підходи з патернами, що легко масштабуються.

## TestNetronProvider і мультибекенд {#testnetronprovider--multi-backend}

| Провайдер | Коли використовувати |
| --------- | -------------------- |
| **`TestNetronProvider`** (із `@omnitron-dev/netron-react/test`) | Тести з одним бекендом |
| **`MultiBackendProvider`** (із `@omnitron-dev/netron-react`, з переданим mock-клієнтом) | Мультибекенд-тести |

`TestNetronProvider` створює замінник `NetronReactClient` (через `createTestClient`), який перехоплює RPC-виклики та повертає заздалегідь підготовлені дані зі своїх `mocks`.

## Мок для одного бекенду {#single-backend-mock}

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

Дві складові:

- **`testConfig.mocks`** — масив записів `MockResponse`
  (`{ service, method, response?, error?, delay? }`). Метод `invoke`
  тестового клієнта знаходить відповідність за `service.method` і повертає
  підготовлену відповідь `response` (або викидає `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — обгортає ваш
  компонент у `NetronProvider`, що працює на базі тестового клієнта. (Передавайте
  стабільний екземпляр `client` із `createTestClient()` під час повторних
  рендерів у межах тесту; якщо `client` не вказано, під час кожного рендеру
  створюється новий клієнт і стан кешу скидається.)

Щоб розгалужувати логіку залежно від аргументів виклику, створіть об'єкт сервісу за допомогою
**`createMockService<T>(implementations)`** (асинхронні методи, будь-яка
підмножина інтерфейсу) та спрямовуйте виклики до нього з перевизначеного `client.invoke`
(`NetronReactClient` також надає `client.service<T>()` для прямих викликів,
тоді як `useService()` маршрутизує кожен виклик через `client.invoke`, а не
викликає `client.service()`).

## Мультибекенд-мок {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Використовує продакшн-компонент `<MultiBackendProvider>` напряму — передайте
mock-клієнт мультибекенду, який задовольняє той самий контракт маршрутизації.

## З компонентами Prism {#with-prism-components}

Компонентам Prism потрібен `<PrismProvider>` для теми та хоста snackbar-сповіщень.
Обгорніть один раз на межі тесту:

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

Для тестів, які використовують блоки (`<DataGridBlock>`, `<AuthBlock>`, …),
ця обгортка є обов'язковою.

## Стани завантаження та помилок {#loading--error-states}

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

## Перевірка мутацій {#mutation-assertions}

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

`useMutation` надає `isLoading` під час виконання запиту (а не
`isPending`), а також `isSuccess` / `isError` / `data`.

## Підписки {#subscriptions}

`useSubscription({ event, ... })` підписується на іменовані події WebSocket через
`client.subscribe(event, handler, observer?)` (а не через асинхронний ітератор у
методі сервісу) і реєструє свій слухач лише тоді, коли `connection.isConnected`
дорівнює `true` (`TestNetronProvider` встановлює `autoConnect: false`). Оскільки
`useSubscription` публікує дані лише після підтвердження сервера, mock-реалізація
`client.subscribe` має приймати необов'язковий 3-й аргумент `observer` і викликати
`observer?.onStatus?.({ status: 'accepted', generation: 1 })` перед емісією
подій усередині `act(...)`:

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

## Suspense та межа помилок (error boundary) {#suspense--error-boundary}

Suspense вмикається параметром `suspense: true` у `useQuery` (окремого
хука `useSuspenseQuery` немає) — він передає незавершений
запит найближчому `<Suspense>` та передає помилки
найближчій межі помилок (error boundary):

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

Тести Suspense та меж помилок перевіряють сценарій «коректної деградації» (graceful degradation),
необхідний у продакшені.

## Керування кешем {#cache-control}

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

З `defaults.staleTime: 0` кожне монтування виконує повторний запит — це зручно для
перевірки «отримано N разів» без несподіванок від кешу.

## Додаткові експорти `@omnitron-dev/netron-react/test` {#additional-test-exports}

Окрім `TestNetronProvider`, `createTestClient` та `createMockService`, підшлях
`/test` експортує:

- `createWrapper(client?, testConfig?)` — повертає обгортку `renderHook` навколо `TestNetronProvider`.
- `createQueryKey(...parts)` — повертає `['test', ...parts]` для ізольованих тестових ключів (він додає `'test'` на початок, тому не збігається з ключами кешу `[serviceName, methodName, ...args]` у `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — перевірки стану результату запиту.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — легкі допоміжні утиліти для таймерів (зверніть увагу: `waitForQuery` є фіксованою затримкою, а не циклом опитування, а `advanceTimersAndFlush` / `nextTick` очікують `setTimeout(resolve, 0)`, тому коли активовано `vi.useFakeTimers()`, краще використовувати `waitFor` із Testing Library та `vi.advanceTimersByTimeAsync(ms)` із Vitest).

## Патерн тестування форм {#form-testing-pattern}

Для форм, побудованих за допомогою `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` імітує реальне введення з клавіатури та миші —
значно надійніше, ніж `fireEvent`.

## Тестування маршрутизації {#routing-tests}

Для компонентів, які використовують `react-router-dom`:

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

`MemoryRouter` дає змогу задати початковий URL та перевірити
історію переходів без реального браузера.

## E2E-тестування з Playwright {#e2e-with-playwright}

Для браузерних тестів:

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

Набори E2E-тестів Playwright розташовані в `packages/prism/tests/e2e/` та `packages/netron-browser/tests/e2e/`.

## Найкращі практики {#best-practices}

- **Обгортайте один раз на верхньому рівні.** Створіть компонент `TestProviders`
  з усіма потрібними провайдерами (Prism + моки Netron + Router) і
  перевикористовуйте його.
- **Перевіряйте через DOM**, а не через внутрішній стан моків, де це можливо.
  `screen.getByText(...)` краще за `expect(mock).toHaveBeenCalled()`,
  коли доступні обидва варіанти.
- **`userEvent`, а не `fireEvent`.** Імітація реального введення
  виявляє більше помилок.
- **`findBy` для асинхронних**, `getBy` для синхронних перевірок. Не використовуйте `getBy`,
  доки асинхронний ефект не завершиться.
- **Один тест на одну поведінку.** Якщо тест містить два `expect`,
  що перевіряють два різні наміри, розділіть його.

## Антипатерни {#anti-patterns}

- **Пряме мокування `useService`.** Використовуйте `TestNetronProvider` —
  він зберігає повний контракт хука (стан завантаження, помилку, повторний запит
  тощо).
- **Ігнорування попереджень `act()`.** Вони означають, що пакетне оновлення (batching)
  React спрацювало не так, як ви очікували; виправте тест.
- **Реальний `fetch` у модульних тестах.** Використовуйте `TestNetronProvider`.
- **Спільний стан моків між тестами.** Викликайте `mockClear()` у `beforeEach`
  або створюйте моки заново.

## Див. також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md)
- [Патерни інтеграції](./integration.md)
- [Тестування Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Огляд Prism](../frontend/prism/index.md) — підключення `<PrismProvider>`
