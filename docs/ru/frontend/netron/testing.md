---
sidebar_position: 10
id: "ru/frontend/netron/testing"
slug: "/ru/docs/frontend/netron/testing"
title: "Тестирование"
description: "TestNetronProvider, интеграционные паттерны, детерминированные фикстуры."
locale: "ru"
canonicalId: "frontend/netron/testing"
canonicalSha256: "23f559c95b0d2b2c"
---

# Тестирование {#testing}

netron-react поставляется с утилитами для тестирования (в
`@omnitron-dev/netron-react/test`), которые позволяют тестировать работу компонентов
без реального бэкенда.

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

Реальный транспорт не используется — `TestNetronProvider` создаёт тестовый клиент
(с помощью `createTestClient`), чей метод `invoke` перехватывается массивом
`mocks`. Хуки ведут себя точно так же (`useQuery`,
`useMutation`, `useService`).

Каждый элемент мока — это объект `MockResponse`: `{ service, method, response?,
error?, delay? }`. Передайте `error`, чтобы соответствующий вызов
отклонялся с ошибкой, и `delay`, чтобы смоделировать задержку.

Важные нюансы работы `TestNetronProvider` / `createTestClient`:
- Если `client` не передан, `TestNetronProvider` создаёт **новый** экземпляр
  `createTestClient(testConfig)` при каждом рендере — передавайте стабильный проп `client`,
  если тест выполняет повторный рендер и ожидает сохранения состояния кэша запросов.
- Дублирующиеся записи `service.method` в `mocks` перезаписывают предыдущие в
  карте поиска (для последовательных ответов используйте собственное переопределение `client.invoke`).
- `mock.delay` не учитывает `AbortSignal`, а `createTestClient` перехватывает
  только `invoke` (но не `subscribe`).

`@omnitron-dev/netron-react/test` также экспортирует `createWrapper(client?, testConfig?)`
(обёртку для `renderHook`), `createQueryKey(...parts)` (добавляет в начало `'test'`,
возвращая `['test', ...parts]` для изолированных ключей тестов), а также вспомогательные функции для проверки состояния запросов:
`expectLoading(result)`, `expectSuccess(result)` и `expectError(result)`.

## Пользовательские мок-ответы {#custom-mock-responses}

Каждая запись в `mocks` возвращает **статический** `response` для одного
`service.method`. Чтобы ветвить логику в зависимости от аргументов, переопределите метод
`invoke` у клиента — это обычный метод. `createMockService` создаёт
объект с асинхронными реализациями методов, которым можно передавать вызовы:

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

`createMockService(implementations)` возвращает обычный объект с
асинхронными методами. Он **не** подключается к провайдеру автоматически —
перенаправляйте к нему вызовы через `invoke`, как показано выше (или передайте реализации с `vi.fn()`,
чтобы можно было проверять вызовы в утверждениях).

## Имитация задержки {#mock-latency}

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

Параметр `delay` для конкретного мока (или `testConfig.defaultDelay`) позволяет проверять
промежуточные состояния загрузки до получения ответа.

## Тесты с несколькими бэкендами {#multi-backend-tests}

Для приложений с несколькими бэкендами создайте `MultiBackendProvider` поверх
мок-клиента для нескольких бэкендов в настройке тестов — встроенные утилиты тестирования
ориентированы на работу с одним клиентом; хуки для нескольких бэкендов
(`useBackendService`, …) читают данные из любого переданного вами
`<MultiBackendProvider>`.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Подробное описание продакшен-API `MultiBackendProvider`, которому должен соответствовать мок-клиент, смотрите в разделе [Несколько бэкендов](./multi-backend.md).

## Управление кэшем в тестах {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` создаёт клиент; настройки запросов по умолчанию, такие как
`staleTime` и `cacheTime`, передавайте в `config.defaults` (а не в `config.cache`, который
задаёт ограничения ёмкости, такие как `maxEntries`, `maxConcurrent` и `maxQueued`).
При `staleTime: 0` каждое монтирование выполняет повторный запрос — это удобно для проверки утверждений вида «запрошено N
раз» без неожиданностей со стороны кэширования.

## Состояния загрузки и ошибки {#loading--error-states}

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

## Проверки мутаций {#mutation-assertions}

Установите шпиона (spy) на метод `invoke` клиента, чтобы убедиться, что мутация вызвана с
нужными аргументами — прокси вызывает `invoke(service, method, args)`:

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

`useMutation` предоставляет флаг `isLoading` во время выполнения мутации
(а также `isSuccess` / `isError` / `data`).

## Тесты Suspense и Error Boundary {#suspense--error-boundary-tests}

Suspense включается опцией `suspense: true` в `useQuery` — она заставляет
хук пробрасывать выполняющийся запрос к ближайшему `<Suspense>`,
а ошибки передаёт ближайшему Error Boundary:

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

## Интеграционные тесты с реальным бэкендом {#integration-tests-against-a-real-backend}

Для большей уверенности направляйте тесты на запущенный dev-сервер
Titan:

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

Запускайте вместе со стеком `test` демона omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Детерминированные часы {#deterministic-clock}

Для поведения, зависящего от времени (`refetchInterval`, повторные попытки,
debounce):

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

Предпочитайте `vi.advanceTimersByTimeAsync(ms)`, когда активен `vi.useFakeTimers()`
(устаревшие вспомогательные функции `advanceTimersAndFlush(ms)` и `nextTick()` ожидают
`setTimeout(..., 0)` и зависают, если `setTimeout` замокан; аналогично,
`waitForQuery(timeout)` представляет собой фиксированную задержку таймера, а не функцию опроса, поэтому
для проверок используйте `waitFor` / `findBy*` из Testing Library).

## Лучшие практики {#best-practices}

- **Создавайте моки для каждого тестового файла отдельно**, а не глобально. Общие моки между
  тестами порождают зависимости от порядка выполнения.
- **Сбрасывайте моки** (`vi.clearAllMocks()`) в `beforeEach`, если
  переиспользуете их между блоками `it`.
- **Проверяйте и вызовы, и UI**. Сам факт вызова мока не является доказательством; доказательством служит
  результат, видимый пользователю.
- **`staleTime: 0`** в тестах для предсказуемости.
- **Один тест на одно поведение**, а не на один метод. «Показывает загрузку,
  затем данные» + «показывает ошибку при сбое» — это два разных теста.
- **Интеграционные тесты** для критического основного сценария (happy path); модульные
  тесты с моками — для граничных случаев.

## Антипаттерны {#anti-patterns}

- **Прямое мокирование `fetch`.** Обходит логику клиента;
  используйте `TestNetronProvider`.
- **Устаревшие моки, общие для нескольких тестов.** Утечка состояния и загадочные
  сбои.
- **Тестирование деталей реализации.** Проверка «вызывает `cache.set`»
  хрупкая; проверка «отображает обновлённое значение» — надёжная.
- **Реальный бэкенд в модульных тестах.** Медленно, нестабильно, сложно подготавливать данные —
  оставьте его для набора интеграционных тестов.

## Смотрите также {#see-also}

- [netron-react](./react.md) — тестируемые хуки
- [Несколько бэкендов](./multi-backend.md) — `MultiBackendProvider`
- [Кэширование](./caching.md) — настройка `staleTime` для тестов
