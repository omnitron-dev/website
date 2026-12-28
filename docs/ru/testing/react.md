---
sidebar_position: 5
id: "ru/testing/react"
slug: "/ru/docs/testing/react"
title: "Тестирование React"
description: "Тестирование React-компонентов, вызывающих Netron — паттерны с TestNetronProvider."
locale: "ru"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# Тестирование React {#react-testing}

Компонентам на базе `netron-react` нужны моки RPC, а компонентам Prism — обёртка `<PrismProvider>`. На этой странице разобраны оба случая с паттернами, которые хорошо масштабируются.

## TestNetronProvider и несколько бэкендов {#testnetronprovider--multi-backend}

| Провайдер | Когда использовать |
| -------- | ---- |
| **`TestNetronProvider`** (из `@omnitron-dev/netron-react/test`) | Тесты с одним бэкендом |
| **`MultiBackendProvider`** (из `@omnitron-dev/netron-react`, с переданным мок-клиентом) | Тесты с несколькими бэкендами |

`TestNetronProvider` создаёт замену `NetronReactClient` (через `createTestClient`), которая перехватывает вызовы RPC и возвращает заранее заданные данные из `mocks`.

## Мок для одного бэкенда {#single-backend-mock}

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

Две составляющие:

- **`testConfig.mocks`** — массив записей `MockResponse` (`{ service, method, response?, error?, delay? }`). Метод `invoke` тестового клиента сопоставляет вызов по `service.method` и возвращает заданный `response` (или выбрасывает `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — оборачивает ваш компонент в `NetronProvider` на базе тестового клиента.

Чтобы ветвить поведение в зависимости от аргументов вызова, создайте объект сервиса с помощью **`createMockService<T>(implementations)`** (асинхронные методы, любое подмножество интерфейса) и передайте его клиенту в качестве сервиса.

## Мок для нескольких бэкендов {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Использует продакшен-компонент `<MultiBackendProvider>` напрямую — достаточно передать мок мультибэкенд-клиента, соблюдающий тот же контракт маршрутизации.

## С компонентами Prism {#with-prism-components}

Компонентам Prism требуется `<PrismProvider>` для темы и контейнера уведомлений (snackbar host). Оберните их один раз на границе теста:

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

Для тестов, использующих блоки (`<DataGridBlock>`, `<AuthBlock>`, …), эта обёртка обязательна.

## Состояния загрузки и ошибки {#loading--error-states}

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

## Проверки мутаций {#mutation-assertions}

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

`useMutation` предоставляет флаг `isLoading` во время выполнения запроса (а не `isPending`), а также `isSuccess` / `isError` / `data`.

## Подписки {#subscriptions}

Для потоковых RPC, потребляемых через `useSubscription`, создайте сервис, метод которого возвращает асинхронный итерируемый объект, с помощью `createMockService`, затем внедрите его как сервис клиента:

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

Генератор выдаёт каждый элемент по очереди — компоненты, использующие `useSubscription`, получают их по мере поступления.

## Suspense и граница ошибок {#suspense--error-boundary}

Suspense включается опцией `suspense: true` в `useQuery` (отдельного хука `useSuspenseQuery` нет) — он передаёт незавершённый запрос ближайшему `<Suspense>` и пробрасывает ошибки в ближайшую границу ошибок (error boundary):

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

Тесты с Suspense и границей ошибок проверяют сценарий плавной деградации (graceful degradation), необходимый в продакшене.

## Управление кэшем {#cache-control}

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

С `defaults.staleTime: 0` каждое монтирование заново запрашивает данные — это удобно, чтобы проверять «запрос выполнен N раз» без неожиданностей со стороны кэша.

## Дополнительные экспорты `@omnitron-dev/netron-react/test` {#additional-test-exports}

Помимо `TestNetronProvider`, `createTestClient` и `createMockService`, подпуть `/test` экспортирует:

- `createWrapper(client?, testConfig?)` — возвращает обёртку для `renderHook` вокруг `TestNetronProvider`.
- `createQueryKey(service, method, ...args)` — формирует нормализованные ключи запросов для проверок кэша.
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — проверки состояния результата запроса.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — лёгкие вспомогательные функции для таймеров (примечание: `waitForQuery` использует фиксированную задержку вместо цикла опроса, а `advanceTimersAndFlush` / `nextTick` ожидают `setTimeout(resolve, 0)`, поэтому при активном `vi.useFakeTimers()` предпочтительнее использовать `waitFor` из Testing Library и `vi.advanceTimersByTimeAsync(ms)` из Vitest).

## Паттерн тестирования форм {#form-testing-pattern}

Для форм, построенных на `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` имитирует реальный ввод с клавиатуры и мыши — это гораздо надёжнее, чем `fireEvent`.

## Тестирование маршрутизации {#routing-tests}

Для компонентов, использующих `react-router-dom`:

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

`MemoryRouter` позволяет задать начальный URL и инспектировать историю переходов без настоящего браузера.

## E2E-тестирование с Playwright {#e2e-with-playwright}

Для тестов, запускаемых в браузере:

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

Наборы E2E-тестов Playwright находятся в `packages/prism/tests/e2e/` и `packages/netron-browser/tests/e2e/`.

## Лучшие практики {#best-practices}

- **Оборачивайте один раз на верхнем уровне.** Создайте компонент `TestProviders` со всеми вашими провайдерами (Prism + моки Netron + Router) и переиспользуйте его.
- **Проверяйте через DOM**, а не внутренности моков, где это возможно. `screen.getByText(...)` лучше, чем `expect(mock).toHaveBeenCalled()`, когда доступны оба варианта.
- **`userEvent`, а не `fireEvent`.** Реалистичная симуляция ввода отлавливает больше ошибок.
- **`findBy` для асинхронного кода**, `getBy` для синхронного. Не используйте `getBy` до завершения асинхронного эффекта.
- **Один тест — одно поведение.** Если в тесте есть два `expect`, проверяющих два разных намерения, разделите его.

## Антипаттерны {#anti-patterns}

- **Мокирование `useService` напрямую.** Используйте `TestNetronProvider` — он сохраняет полный контракт хука (загрузка, ошибка, повторный запрос и т. д.).
- **Игнорирование предупреждений `act()`.** Они означают, что пакетирование обновлений React повело себя неожиданно; исправьте тест.
- **Настоящий `fetch` в модульных тестах.** Используйте `TestNetronProvider`.
- **Общее состояние моков между тестами.** Вызывайте `mockClear()` в `beforeEach` или пересоздавайте моки заново.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет тестирования](./testing-package.md)
- [Паттерны интеграции](./integration.md)
- [Тестирование Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Обзор Prism](../frontend/prism/index.md) — подключение `<PrismProvider>`
