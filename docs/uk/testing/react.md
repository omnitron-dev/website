---
sidebar_position: 5
id: "uk/testing/react"
slug: "/uk/docs/testing/react"
title: "Тестування React"
description: "Тестування React-компонентів, що викликають Netron — патерни TestNetronProvider."
locale: "uk"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# Тестування React {#react-testing}

Компонентам, побудованим на `netron-react`, потрібні RPC-моки; компонентам
Prism потрібен `<PrismProvider>`. Ця сторінка охоплює обидва аспекти за допомогою
патернів, що легко масштабуються.

## TestNetronProvider + мультибекенд {#testnetronprovider--multi-backend}

| Провайдер | Коли використовувати |
| --------- | -------------------- |
| **`TestNetronProvider`** (із `@omnitron-dev/netron-react/test`) | Тести з одним бекендом |
| **`MultiBackendProvider`** (із `@omnitron-dev/netron-react`, якому передано мок-клієнт) | Мультибекенд-тести |

`TestNetronProvider` створює замінник `NetronReactClient`
(через `createTestClient`), який перехоплює RPC-виклики та повертає
заздалегідь підготовлені дані зі своїх `mocks`.

## Мок для одного бекенда {#single-backend-mock}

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

Два основні елементи:

- **`testConfig.mocks`** — масив записів `MockResponse`
  (`{ service, method, response?, error?, delay? }`). Метод `invoke`
  тестового клієнта зіставляє виклик із `service.method` і повертає
  заздалегідь задану відповідь `response` (або викидає `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — обгортає ваш
  компонент у `NetronProvider` на базі тестового клієнта.

Щоб розгалужувати логіку залежно від аргументів виклику, створіть об'єкт сервісу за допомогою
**`createMockService<T>(implementations)`** (асинхронні методи, будь-яка
підмножина інтерфейсу) та передайте його як сервіс клієнта.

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
мок мультибекенд-клієнта, який відповідає тому самому контракту
маршрутизації.

## З компонентами Prism {#with-prism-components}

Компонентам Prism потрібен `<PrismProvider>` для теми та хоста
snackbar-сповіщень. Обгорніть його один раз на межі тесту:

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

Для тестів, що використовують блоки (`<DataGridBlock>`, `<AuthBlock>`, …),
така обгортка є обов'язковою.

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

`useMutation` надає `isLoading` під час виконання запиту (а не
`isPending`), а також `isSuccess` / `isError` / `data`.

## Підписки {#subscriptions}

Для потокових RPC, які споживає `useSubscription`, створіть
сервіс, метод якого повертає асинхронний ітератор за допомогою
`createMockService`, а потім передайте його як сервіс клієнта:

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

Генератор видає кожен елемент по черзі — компоненти, що використовують
`useSubscription`, отримують їх у міру надходження.

## Suspense + error boundary {#suspense--error-boundary}

Suspense — це опція `suspense: true` у `useQuery` (окремого
хука `useSuspenseQuery` немає) — вона передає незавершений
запит до найближчого `<Suspense>` та передає помилки до
найближчого error boundary:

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

Тести зі зв'язкою Suspense + error boundary перевіряють шлях «плавної деградації»,
який потрібен у продакшні.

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

Із `defaults.staleTime: 0` кожне монтування виконує повторний запит — це зручно для
перевірок «виконано N запитів» без несподіванок від кешу.

## Додаткові експорти `@omnitron-dev/netron-react/test` {#additional-test-exports}

Окрім `TestNetronProvider`, `createTestClient` та `createMockService`,
підшлях `/test` експортує:

- `createWrapper(client?, testConfig?)` — повертає обгортку `renderHook` навколо `TestNetronProvider`.
- `createQueryKey(service, method, ...args)` — формує нормалізовані ключі запитів для перевірок кешу.
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — перевірки стану результату запиту.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — легковагові допоміжні утиліти для таймерів (зверніть увагу: `waitForQuery` використовує фіксовану затримку замість циклу опитування, а `advanceTimersAndFlush` / `nextTick` очікують `setTimeout(resolve, 0)`, тому коли активовано `vi.useFakeTimers()`, краще надавати перевагу `waitFor` із Testing Library та `vi.advanceTimersByTimeAsync(ms)` із Vitest).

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

`@testing-library/user-event` імітує реальне введення з клавіатури та миші —
це значно надійніше, ніж `fireEvent`.

## Тестування маршрутизації {#routing-tests}

Для компонентів, що використовують `react-router-dom`:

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

`MemoryRouter` дає змогу задати початковий URL та перевіряти
історію навігації без реального браузера.

## E2E-тестування з Playwright {#e2e-with-playwright}

Для тестів у браузері:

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
  з усіма вашими провайдерами (Prism + Netron-моки + Router) і
  використовуйте його повторно.
- **Перевіряйте через DOM**, а не внутрішні деталі моків, де це можливо.
  `screen.getByText(...)` краще за `expect(mock).toHaveBeenCalled()`,
  коли доступні обидва варіанти.
- **`userEvent`, а не `fireEvent`.** Імітація реального введення
  виявляє більше помилок.
- **`findBy` для асинхронних**, `getBy` для синхронних перевірок. Не використовуйте `getBy`
  до завершення асинхронного ефекту.
- **Один тест — одна поведінка.** Якщо тест містить два `expect`,
  що перевіряють два різні наміри, розділіть його.

## Антипатерни {#anti-patterns}

- **Пряме мокування `useService`.** Використовуйте `TestNetronProvider` —
  він зберігає повний контракт хуків (стан завантаження, помилки, повторний запит
  тощо).
- **Ігнорування попереджень `act()`.** Вони означають, що групування оновлень у React
  спрацювало неочікувано; виправте тест.
- **Реальний `fetch` у модульних тестах.** Використовуйте `TestNetronProvider`.
- **Спільний стан моків між тестами.** Викликайте `mockClear()` у `beforeEach`
  або створюйте заново.

## Див. також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md)
- [Патерни інтеграції](./integration.md)
- [Тестування Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Огляд Prism](../frontend/prism/index.md) — підключення `<PrismProvider>`
