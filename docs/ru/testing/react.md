---
sidebar_position: 5
id: "ru/testing/react"
slug: "/ru/docs/testing/react"
title: "Тестирование React"
description: "Тестирование React-компонентов, вызывающих Netron — паттерны TestNetronProvider."
locale: "ru"
canonicalId: "testing/react"
canonicalSha256: "62635b61b63e3dfe"
---

# Тестирование React {#react-testing}

Компонентам, построенным на `netron-react`, нужны моки RPC; компонентам Prism нужен `<PrismProvider>`. На этой странице рассмотрены оба аспекта с масштабируемыми паттернами.

## TestNetronProvider + несколько бэкендов {#testnetronprovider--multi-backend}

| Провайдер | Когда использовать |
| -------- | ---- |
| **`TestNetronProvider`** (из `@omnitron-dev/netron-react/test`) | Тесты с одним бэкендом |
| **`MultiBackendProvider`** (из `@omnitron-dev/netron-react`, с передачей мок-клиента) | Тесты с несколькими бэкендами |

`TestNetronProvider` создаёт замену `NetronReactClient` (через `createTestClient`), которая перехватывает RPC-вызовы и возвращает заранее подготовленные данные из `mocks`.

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

- **`testConfig.mocks`** — массив записей `MockResponse` (`{ service, method, response?, error?, delay? }`). Метод `invoke` тестового клиента сопоставляет вызов по `service.method` и возвращает заранее заданный `response` (или выбрасывает `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — оборачивает ваш компонент в `NetronProvider`, использующий тестовый клиент. (Передавайте стабильный экземпляр `client` из `createTestClient()` при повторных рендерах в рамках одного теста; если опустить `client`, на каждом рендере будет создаваться новый клиент и состояние кэша будет сбрасываться.)

Чтобы ветвить логику по аргументам вызова, создайте объект сервиса с помощью **`createMockService<T>(implementations)`** (асинхронные методы, любое подмножество интерфейса) и перенаправляйте вызовы в него из переопределения `client.invoke` (`NetronReactClient` также предоставляет `client.service<T>()` для прямых вызовов, тогда как `useService()` маршрутизирует каждый вызов через `client.invoke`, а не вызывает `client.service()`).

## Мок для нескольких бэкендов {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Использует продакшен-компонент `<MultiBackendProvider>` напрямую — передайте ему мок мультибэкенд-клиента, который удовлетворяет тому же контракту маршрутизации.

## С компонентами Prism {#with-prism-components}

Компонентам Prism нужен `<PrismProvider>` для темы и контейнера всплывающих уведомлений (snackbar). Оберните один раз на границе теста:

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

## Состояния загрузки и ошибок {#loading--error-states}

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

`useMutation` предоставляет `isLoading` во время выполнения запроса (не `isPending`), а также `isSuccess` / `isError` / `data`.

## Подписки {#subscriptions}

`useSubscription({ event, ... })` подписывается на именованные события WebSocket через `client.subscribe(event, handler, observer?)` (а не через асинхронный итератор на методе сервиса) и регистрирует слушатель только после того, как `connection.isConnected` станет `true` (`TestNetronProvider` задаёт `autoConnect: false`). Поскольку `useSubscription` публикует полезную нагрузку только после подтверждения сервером, мок `client.subscribe` должен принимать необязательный 3-й аргумент `observer` и вызывать `observer?.onStatus?.({ status: 'accepted', generation: 1 })` перед генерацией событий внутри `act(...)`:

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

## Suspense и предохранитель ошибок {#suspense--error-boundary}

Suspense включается опцией `suspense: true` в `useQuery` (отдельного хука `useSuspenseQuery` нет) — он пробрасывает выполняющийся запрос к ближайшему `<Suspense>` и передаёт ошибки ближайшему предохранителю ошибок (error boundary):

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

Тесты с Suspense и предохранителем ошибок проверяют сценарий «мягкой деградации» (graceful degradation), необходимый в продакшене.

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

При `defaults.staleTime: 0` каждое монтирование заново запрашивает данные — это удобно для проверки «запрошено N раз» без неожиданностей со стороны кэша.

## Дополнительные экспорты `@omnitron-dev/netron-react/test` {#additional-test-exports}

Помимо `TestNetronProvider`, `createTestClient` и `createMockService`, подпуть `/test` экспортирует:

- `createWrapper(client?, testConfig?)` — возвращает обёртку для `renderHook` вокруг `TestNetronProvider`.
- `createQueryKey(...parts)` — возвращает `['test', ...parts]` для изолированных тестовых ключей (он добавляет `'test'` в начало, поэтому не совпадает с ключами кэша `[serviceName, methodName, ...args]` хука `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — проверки состояния результата запроса.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — лёгкие вспомогательные функции для таймеров (обратите внимание: `waitForQuery` представляет собой фиксированную задержку, а не цикл опроса, а `advanceTimersAndFlush` / `nextTick` ожидают `setTimeout(resolve, 0)`, поэтому при включённом `vi.useFakeTimers()` предпочтительнее использовать `waitFor` из Testing Library и `vi.advanceTimersByTimeAsync(ms)` из Vitest).

## Паттерн тестирования форм {#form-testing-pattern}

Для форм, построенных с помощью `<Field>` + `SchemaProvider`:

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

## Тесты маршрутизации {#routing-tests}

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

`MemoryRouter` позволяет задать начальный URL и проверить историю переходов без настоящего браузера.

## E2E-тестирование с Playwright {#e2e-with-playwright}

Для тестов, управляемых браузером:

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

E2E-наборы Playwright находятся в `packages/prism/tests/e2e/` и `packages/netron-browser/tests/e2e/`.

## Лучшие практики {#best-practices}

- **Оборачивайте один раз на верхнем уровне.** Создайте компонент `TestProviders` со всеми вашими провайдерами (Prism + моки Netron + Router) и переиспользуйте его.
- **Проверяйте через DOM**, а не внутренности моков, где это возможно. `screen.getByText(...)` лучше, чем `expect(mock).toHaveBeenCalled()`, когда доступны оба варианта.
- **`userEvent`, а не `fireEvent`.** Имитация реального ввода выявляет больше ошибок.
- **`findBy` для асинхронных операций**, `getBy` для синхронных. Не используйте `getBy` до завершения асинхронного эффекта.
- **Один тест — одно поведение.** Если в тесте есть два `expect`, проверяющих два разных намерения, разделите его.

## Антипаттерны {#anti-patterns}

- **Прямое мокирование `useService`.** Используйте `TestNetronProvider` — он сохраняет полный контракт хука (загрузка, ошибка, повторный запрос и т. д.).
- **Игнорирование предупреждений `act()`.** Они означают, что пакетное обновление React сработало неожиданно; исправьте тест.
- **Настоящий `fetch` в модульных тестах.** Используйте `TestNetronProvider`.
- **Общее состояние моков между тестами.** Вызывайте `mockClear()` в `beforeEach` или создавайте моки заново.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет тестирования](./testing-package.md)
- [Паттерны интеграции](./integration.md)
- [Тестирование Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Обзор Prism](../frontend/prism/index.md) — подключение `<PrismProvider>`
