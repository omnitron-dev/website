---
sidebar_position: 10
id: "ru/frontend/netron/testing"
slug: "/ru/docs/frontend/netron/testing"
title: "Тестирование"
description: "TestNetronProvider, паттерны интеграционного тестирования и детерминированные фикстуры."
locale: "ru"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# Тестирование {#testing}

netron-react включает утилиты для тестирования (в
`@omnitron-dev/netron-react/test`), которые позволяют запускать и
проверять компоненты без реального бэкенда.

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

Никакого реального транспорта — `TestNetronProvider` создаёт тестовый
клиент (через `createTestClient`), метод `invoke` которого
перехватывается массивом `mocks`. Хуки ведут себя точно так же
(`useQuery`, `useMutation`, `useService`).

Каждая запись мока имеет тип `MockResponse`: `{ service, method,
response?, error?, delay? }`. Укажите `error`, чтобы соответствующий
вызов отклонялся с ошибкой, и `delay` для имитации задержки.

## Пользовательские ответы моков {#custom-mock-responses}

Каждая запись в `mocks` возвращает **статический** `response` для
одного `service.method`. Чтобы ветвить логику в зависимости от
аргументов, переопределите `invoke` клиента — это обычный метод.
`createMockService` создаёт объект с асинхронными реализациями
методов, к которым можно перенаправлять вызовы:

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

`createMockService(implementations)` возвращает обычный объект с
асинхронными методами. Он **не** подключается к провайдеру
автоматически — перенаправляйте на него вызовы через `invoke`, как
показано выше (или передавайте реализации на базе `vi.fn()`, чтобы
проверять вызовы).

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

Параметр `delay` для конкретного мока (или `testConfig.defaultDelay`)
позволяет проверять промежуточные состояния загрузки до получения
ответа.

## Тесты с несколькими бэкендами {#multi-backend-tests}

Для приложений с несколькими бэкендами создайте
`MultiBackendProvider` вокруг мокового мультибэкенд-клиента в
настройках тестов — тестовые утилиты ориентированы на сценарий с
одним клиентом, а мультибэкенд-хуки (`useBackendService`, …) читают
данные из любого переданного вами `<MultiBackendProvider>`.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

См. [Несколько бэкендов](./multi-backend.md) для ознакомления с
продакшен-API `MultiBackendProvider`, которому должен соответствовать
моковый клиент.

## Управление кэшем в тестах {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` создаёт клиент; настройки кэша передаются
через `config`. При `staleTime: 0` каждое монтирование выполняет
повторный запрос — это удобно для проверок вида «запрос выполнен
N раз» без неожиданностей со стороны кэширования.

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

## Проверка мутаций {#mutation-assertions}

Установите шпион на метод `invoke` клиента, чтобы убедиться, что
мутация вызвалась с правильными аргументами — прокси вызывает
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

`useMutation` предоставляет `isLoading` во время выполнения мутации
(а также `isSuccess` / `isError` / `data`).

## Тестирование Suspense и предохранителей {#suspense--error-boundary-tests}

Suspense включается опцией `suspense: true` в `useQuery` — она
заставляет хук передавать выполняемый запрос ближайшему `<Suspense>`,
а ошибки пробрасывать ближайшему предохранителю (error boundary):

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

## Интеграционные тесты с реальным бэкендом {#integration-tests-against-a-real-backend}

Для большей уверенности направьте тесты на запущенный dev-сервер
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

Для поведения, зависящего от времени (`refetchInterval`, повторные
попытки, debounce):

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

`advanceTimersAndFlush(ms)` переводит фиктивные таймеры vitest вперёд
и сбрасывает ожидающие микрозадачи; `nextTick()` ожидает один тик.

## Лучшие практики {#best-practices}

- **Определяйте моки на уровне тестового файла**, а не глобально.
  Общие моки между тестами создают зависимости от порядка их
  выполнения.
- **Сбрасывайте моки** (`vi.clearAllMocks()`) в `beforeEach`, если
  переиспользуете их между блоками `it`.
- **Проверяйте и вызовы, и UI**. Сам факт вызова мока не является
  доказательством — важен результат, видимый пользователю.
- **`staleTime: 0`** в тестах для предсказуемости.
- **Один тест на одно поведение**, а не на метод. «Показывает
  загрузку, затем данные» и «показывает ошибку при сбое» — это два
  разных теста.
- **Интеграционные тесты** для критического основного сценария;
  модульные тесты с моками для граничных случаев.

## Антипаттерны {#anti-patterns}

- **Прямое мокирование `fetch`.** Обходит логику клиента; используйте
  `TestNetronProvider`.
- **Устаревшие моки, разделяемые между тестами.** Утечки состояния и
  загадочные сбои.
- **Тестирование деталей реализации.** Проверка «вызывает `cache.set`»
  хрупкая; проверка «показывает обновлённое значение» надёжна.
- **Реальный бэкенд в модульных тестах.** Медленно, нестабильно,
  сложно заполнять данными — оставьте его для набора интеграционных
  тестов.

## Смотрите также {#see-also}

- [netron-react](./react.md) — тестируемые хуки
- [Несколько бэкендов](./multi-backend.md) — `MultiBackendProvider`
- [Кэширование](./caching.md) — настройка `staleTime` для тестов
