---
sidebar_position: 5
id: "uk/testing/react"
slug: "/uk/docs/testing/react"
title: "Тестування React"
description: "Тестування React-компонентів, що викликають Netron — патерни TestNetronProvider."
locale: "uk"
canonicalId: "testing/react"
canonicalSha256: "9749a60b5c8a57f2"
---

# Тестування React {#react-testing}

Компонентам, побудованим на `netron-react`, потрібні моки RPC; компонентам Prism потрібен `<PrismProvider>`. Ця сторінка охоплює обидва аспекти за допомогою патернів, які добре масштабуються.

## TestNetronProvider + мультибекенд {#testnetronprovider--multi-backend}

| Провайдер | Коли використовувати |
| --------- | -------------------- |
| **`TestNetronProvider`** (із `@omnitron-dev/netron-react/test`) | Тести з одним бекендом |
| **`MultiBackendProvider`** (із `@omnitron-dev/netron-react`, із переданим мок-клієнтом) | Мультибекенд-тести |

`TestNetronProvider` створює замінник `NetronReactClient` (через `createTestClient`), який перехоплює виклики RPC і повертає заздалегідь задані дані з поля `mocks`.

## Мок одного бекенду {#single-backend-mock}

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

- **`testConfig.mocks`** — масив записів `MockResponse` (`{ service, method, response?, error?, delay? }`). Метод `invoke` тестового клієнта зіставляє `service.method` і повертає задану відповідь `response` (або викидає `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — обгортає ваш компонент у `NetronProvider` на базі тестового клієнта. (Передавайте стабільний екземпляр `client` із `createTestClient()` під час повторного рендерингу в межах тесту; якщо не передати `client`, на кожному рендері створюватиметься новий клієнт, а стан кешу скидатиметься.)

Щоб розгалужувати логіку залежно від аргументів виклику, створіть об'єкт сервісу за допомогою **`createMockService<T>(implementations)`** (асинхронні методи, будь-яка підмножина інтерфейсу) і перенаправляйте виклики до нього з перевизначеного `client.invoke` (`NetronReactClient` маршрутизує кожен виклик `useService` через `client.invoke` і не надає властивості `.service`).

## Мок мультибекенду {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Безпосередньо використовує продакшн-компонент `<MultiBackendProvider>` — передайте йому мок мультибекенд-клієнта, який задовольняє той самий контракт маршрутизації.

## Із компонентами Prism {#with-prism-components}

Компонентам Prism потрібен `<PrismProvider>` для теми й хоста снекбарів. Обгорніть один раз на межі тесту:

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

Для тестів, у яких використовуються блоки (`<DataGridBlock>`, `<AuthBlock>`, …), ця обгортка обов'язкова.

## Стани завантаження й помилок {#loading--error-states}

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

`useMutation` надає `isLoading` під час виконання запиту (не `isPending`), а також `isSuccess` / `isError` / `data`.

## Підписки {#subscriptions}

`useSubscription({ event, ... })` підписується на іменовані події WebSocket через `client.subscribe(event, handler)` (а не на асинхронний ітерований об'єкт у методі сервісу) і реєструє свій слухач лише тоді, коли `connection.isConnected` має значення `true` (`TestNetronProvider` встановлює `autoConnect: false`). Щоб протестувати компонент із підпискою, змокуйте `client.subscribe` на підключеному тестовому клієнті та надсилайте тестові події всередині `act(...)`:

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { act, render, screen } from '@testing-library/react';

it('updates on subscription events', async () => {
  const handlers = new Map<string, (payload: unknown) => void>();
  const client = createTestClient();

  vi.spyOn(client, 'getConnectionState').mockReturnValue({
    state: 'connected',
    isConnected: true,
    isConnecting: false,
    isDisconnected: false,
    reconnectAttempts: 0,
  });
  vi.spyOn(client, 'subscribe').mockImplementation((event, handler) => {
    handlers.set(event, handler);
    return () => { handlers.delete(event); };
  });

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  act(() => {
    handlers.get('orders.updated')?.({ type: 'created', orderId: '1' });
    handlers.get('orders.updated')?.({ type: 'updated', orderId: '1', status: 'paid' });
  });

  await screen.findByText('1: paid');
});
```

## Suspense + межа помилок {#suspense--error-boundary}

Suspense реалізується через опцію `suspense: true` у `useQuery` (окремого хука `useSuspenseQuery` немає) — вона передає незавершений запит найближчому `<Suspense>`, а помилки спрямовує до найближчої межі помилок (error boundary):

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

Тести із Suspense та межею помилок перевіряють сценарій плавної деградації, необхідний у продакшені.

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

За `defaults.staleTime: 0` кожне монтування виконує повторне завантаження — зручно для перевірки тверджень на кшталт «запит виконано N разів» без несподіванок від кешу.

## Додаткові експорти `@omnitron-dev/netron-react/test` {#additional-test-exports}

Окрім `TestNetronProvider`, `createTestClient` і `createMockService`, підшлях `/test` експортує:

- `createWrapper(client?, testConfig?)` — повертає обгортку для `renderHook` навколо `TestNetronProvider`.
- `createQueryKey(...parts)` — повертає `['test', ...parts]` для ізольованих тестових ключів (додає префікс `'test'`, тому не збігається з ключами кешу `[serviceName, methodName, ...args]` у `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — перевірки стану результату запиту.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — легковагові допоміжні функції для таймерів (зверніть увагу: `waitForQuery` використовує фіксовану затримку замість циклу опитування, а `advanceTimersAndFlush` / `nextTick` очікують `setTimeout(resolve, 0)`, тому коли активовано `vi.useFakeTimers()`, краще надавати перевагу `waitFor` із Testing Library та `vi.advanceTimersByTimeAsync(ms)` із Vitest).

## Патерн тестування форм {#form-testing-pattern}

Для форм, побудованих із `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` імітує реальне введення з клавіатури та дії миші — значно надійніше за `fireEvent`.

## Тести маршрутизації {#routing-tests}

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

`MemoryRouter` дає змогу задати початковий URL та перевіряти історію навігації без реального браузера.

## E2E-тести з Playwright {#e2e-with-playwright}

Для тестів, що керуються браузером:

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

Набори E2E-тестів Playwright розміщені в `packages/prism/tests/e2e/` і `packages/netron-browser/tests/e2e/`.

## Найкращі практики {#best-practices}

- **Обгортайте один раз на верхньому рівні.** Створіть компонент `TestProviders` з усіма потрібними провайдерами (Prism + моки Netron + Router) і перевикористовуйте його.
- **Перевіряйте через DOM**, а не через внутрішній стан моків, де це можливо. `screen.getByText(...)` краще за `expect(mock).toHaveBeenCalled()`, коли доступні обидва варіанти.
- **`userEvent`, а не `fireEvent`.** Реалістична симуляція введення виявляє більше помилок.
- **`findBy` для асинхронних операцій**, `getBy` для синхронних. Не використовуйте `getBy` до завершення асинхронного ефекту.
- **Один тест — одна поведінка.** Якщо в тесті є два `expect`, що перевіряють два різні наміри, розділіть його.

## Антипатерни {#anti-patterns}

- **Пряме мокування `useService`.** Використовуйте `TestNetronProvider` — він зберігає повний контракт хука (стан завантаження, помилки, повторне завантаження тощо).
- **Ігнорування попереджень `act()`.** Вони означають, що групування оновлень у React спрацювало не так, як ви очікували; виправте тест.
- **Реальний `fetch` у модульних тестах.** Використовуйте `TestNetronProvider`.
- **Спільний стан моків між тестами.** Викликайте `mockClear()` у `beforeEach` або створюйте моки заново.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md)
- [Патерни інтеграції](./integration.md)
- [Тестування Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Огляд Prism](../frontend/prism/index.md) — підключення `<PrismProvider>`
