---
sidebar_position: 10
id: "ru/frontend/netron/testing"
slug: "/ru/docs/frontend/netron/testing"
title: "Тестирование"
description: "TestNetronProvider, паттерны интеграционного тестирования, детерминированные фикстуры."
locale: "ru"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# Тестирование {#testing}

netron-react поставляется со встроенными утилитами тестирования (в `@omnitron-dev/netron-react/test`), которые позволяют проверять компоненты без реального бэкенда.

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

Никакого реального транспорта — `TestNetronProvider` создаёт тестовый клиент (через `createTestClient`), вызовы `invoke` которого перехватываются массивом `mocks`. Хуки ведут себя точно так же (`useQuery`, `useMutation`, `useService`).

Каждая запись мока представляет собой `MockResponse`: `{ service, method, response?, error?, delay? }`. Передайте `error`, чтобы соответствующий вызов отклонялся с ошибкой, и `delay`, чтобы сымитировать задержку.

## Пользовательские ответы моков {#custom-mock-responses}

Каждая запись в `mocks` возвращает **статический** `response` для одного `service.method`. Чтобы ветвить ответы в зависимости от аргументов, переопределите метод `invoke` клиента — это обычный метод. `createMockService` создаёт объект с асинхронными реализациями методов, на которые можно перенаправлять вызовы:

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

`createMockService(implementations)` возвращает обычный объект с асинхронными методами. Он **не** подключается к провайдеру автоматически — направляйте к нему вызовы через `invoke`, как показано выше (или передавайте реализации `vi.fn()`, чтобы проверять вызовы в тестах).

## Имитация задержки моков {#mock-latency}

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

Параметр `delay` для отдельного мока (или `testConfig.defaultDelay`) позволяет проверять промежуточные состояния загрузки до получения ответа.

## Тестирование с несколькими бэкендами {#multi-backend-tests}

Для приложений с несколькими бэкендами оберните мок мультибэкенд-клиента в `MultiBackendProvider` при настройке тестов — утилиты тестирования ориентированы на сценарий с одним клиентом, а мультибэкенд-хуки (`useBackendService`, …) читают данные из того `<MultiBackendProvider>`, который вы передадите.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Обратитесь к разделу [Несколько бэкендов](./multi-backend.md), чтобы ознакомиться с продакшен-API `MultiBackendProvider`, которому должен соответствовать мок-клиент.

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

`createTestClient(config?)` создаёт клиент; передавайте значения по умолчанию для запросов, такие как `staleTime` и `cacheTime`, внутри `config.defaults` (а не `config.cache`, который задаёт ограничения ёмкости вроде `maxEntries`, `maxConcurrent` и `maxQueued`). При `staleTime: 0` каждое монтирование выполняет повторный запрос — это удобно для проверок вида «запрос выполнен N раз» без неожиданностей со стороны кэша.

## Состояния загрузки и ошибок {#loading--error-states}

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

Установите шпиона (spy) на метод `invoke` клиента, чтобы убедиться, что мутация была вызвана с нужными аргументами — прокси вызывает `invoke(service, method, args)`:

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

`useMutation` предоставляет `isLoading` во время выполнения мутации (а также `isSuccess` / `isError` / `data`).

## Тесты Suspense и предохранителей ошибок {#suspense--error-boundary-tests}

Режим Suspense включается опцией `suspense: true` в `useQuery` — при этом хук пробрасывает выполняющийся запрос ближайшему `<Suspense>`, а ошибки передаёт ближайшему предохранителю (error boundary):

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

Для большей уверенности направьте тесты на запущенный dev-сервер Titan:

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

Для поведения, зависящего от времени (`refetchInterval`, повторные попытки, debounce):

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

Когда включён `vi.useFakeTimers()`, отдавайте предпочтение `vi.advanceTimersByTimeAsync(ms)` (устаревшие вспомогательные функции `advanceTimersAndFlush(ms)` и `nextTick()` ожидают `setTimeout(..., 0)` и зависают, если `setTimeout` замокан; аналогично, `waitForQuery(timeout)` представляет собой фиксированную задержку таймера, а не функцию опроса, поэтому для проверок используйте `waitFor` / `findBy*` из Testing Library).

## Лучшие практики {#best-practices}

- **Настраивайте моки на уровне тестового файла**, а не глобально. Общие моки между тестами создают зависимость от порядка выполнения.
- **Сбрасывайте моки** (`vi.clearAllMocks()`) в `beforeEach`, если используете их совместно в нескольких блоках `it`.
- **Проверяйте вызовы и UI**. Самого факта вызова мока недостаточно — важен видимый пользователю результат.
- **`staleTime: 0`** в тестах для предсказуемости.
- **Один тест на одно поведение**, а не на один метод. «Показывает загрузку, затем данные» и «показывает ошибку при сбое» — это два разных теста.
- **Интеграционные тесты** — для критически важного основного сценария; модульные тесты с моками — для граничных случаев.

## Антипаттерны {#anti-patterns}

- **Прямое мокирование `fetch`.** Обходит логику клиента — используйте `TestNetronProvider`.
- **Устаревшие моки, разделяемые между тестами.** Приводят к утечкам состояния и загадочным падениям.
- **Тестирование деталей реализации.** Проверка «вызывает `cache.set`» хрупка, тогда как «отображает обновлённое значение» надёжна.
- **Реальный бэкенд в модульных тестах.** Это медленно, нестабильно и сложно в подготовке данных — оставьте его для набора интеграционных тестов.

## Смотрите также {#see-also}

- [netron-react](./react.md) — тестируемые хуки
- [Несколько бэкендов](./multi-backend.md) — `MultiBackendProvider`
- [Кэширование](./caching.md) — настройка `staleTime` для тестов
