---
sidebar_position: 10
id: "ru/frontend/netron/testing"
slug: "/ru/docs/frontend/netron/testing"
title: "Тестирование"
description: "TestNetronProvider, паттерны интеграции, детерминированные фикстуры."
locale: "ru"
canonicalId: "frontend/netron/testing"
canonicalSha256: "c8b484a3165e4eff"
---

# Тестирование {#testing}

netron-react включает утилиты для тестирования (в `@omnitron-dev/netron-react/test`), которые позволяют проверять работу компонентов без реального бэкенда.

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

Никакого реального транспорта — `TestNetronProvider` создаёт тестовый клиент (через `createTestClient`), вызовы `invoke` которого перехватываются массивом `mocks`. Хуки ведут себя идентично (`useQuery`, `useMutation`, `useService`).

Каждый элемент мока имеет тип `MockResponse`: `{ service, method, response?, error?, delay? }`. Укажите `error`, чтобы соответствующий вызов отклонялся с ошибкой, и `delay`, чтобы имитировать сетевую задержку.

Ключевые нюансы `TestNetronProvider` / `createTestClient`:
- Если `client` не передан, `TestNetronProvider` создаёт **новый** `createTestClient(testConfig)` при каждом рендере — передавайте стабильный проп `client` всегда, когда тест выполняет повторный рендер и ожидает сохранения состояния кэша запросов.
- Дублирующиеся записи `service.method` в `mocks` перезаписывают более ранние записи в таблице поиска (для последовательных ответов используйте собственную подмену `client.invoke`).
- `mock.delay` не учитывает `AbortSignal`, а `createTestClient` перехватывает только `invoke` (не `subscribe`; при прямом мокировании `client.subscribe(event, handler, observer?)` вызывайте `observer?.onStatus?.({ status: 'accepted', generation: 1 })` перед отправкой событий).

`@omnitron-dev/netron-react/test` также экспортирует `createWrapper(client?, testConfig?)` (обёртку для `renderHook`), `createQueryKey(...parts)` (добавляет `'test'` в начало, возвращая `['test', ...parts]` для изолированных ключей тестов) и хелперы проверки состояния запроса `expectLoading(result)`, `expectSuccess(result)` и `expectError(result)`.

## Пользовательские мок-ответы {#custom-mock-responses}

Каждый элемент в `mocks` возвращает **статический** `response` для одного `service.method`. Чтобы ветвить логику по аргументам, переопределите `invoke` у клиента — это обычный метод. `createMockService` создаёт объект с асинхронными реализациями методов, к которым можно перенаправлять вызовы:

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

`createMockService(implementations)` возвращает обычный объект асинхронных методов. Он **не** подключается к провайдеру автоматически — направляйте к нему вызовы через `invoke`, как показано выше (или передавайте реализации `vi.fn()`, чтобы проверять факт вызовов).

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

Задержка `delay` для конкретного мока (или `testConfig.defaultDelay`) позволяет проверять промежуточные состояния загрузки до завершения ответа.

## Тесты с несколькими бэкендами {#multi-backend-tests}

Для приложений с несколькими бэкендами оберните тестовую настройку в `MultiBackendProvider` с моковым мультибэкенд-клиентом — встроенные тестовые утилиты ориентированы на работу с одним клиентом; мультибэкенд-хуки (`useBackendService`, …) читают данные из переданного вами `<MultiBackendProvider>`.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

См. [Несколько бэкендов](./multi-backend.md) для описания продакшен-API `MultiBackendProvider`, которому должен соответствовать мок-клиент.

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

`createTestClient(config?)` создаёт клиент; передавайте настройки запросов по умолчанию, такие как `staleTime` и `cacheTime`, в `config.defaults` (а не в `config.cache`, который задаёт лимиты ёмкости, такие как `maxEntries`, `maxConcurrent` и `maxQueued`). При `staleTime: 0` каждое монтирование заново запрашивает данные — это удобно для проверки «запрос выполнен N раз» без сюрпризов со стороны кэширования.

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

Поставьте шпиона на `invoke` клиента, чтобы убедиться, что мутация вызвана с правильными аргументами — прокси вызывает `invoke(service, method, args)`:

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

`useMutation` предоставляет `isLoading`, пока мутация выполняется (а также `isSuccess` / `isError` / `data`).

## Тесты с Suspense и границами ошибок {#suspense--error-boundary-tests}

Режим Suspense включается опцией `suspense: true` в `useQuery` — при этом хук передаёт выполняющийся запрос ближайшему `<Suspense>`, а ошибки пробрасываются в ближайшую границу ошибок:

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

Предпочитайте `vi.advanceTimersByTimeAsync(ms)`, когда активен `vi.useFakeTimers()` (устаревшие хелперы `advanceTimersAndFlush(ms)` и `nextTick()` ожидают `setTimeout(..., 0)` и зависают, если `setTimeout` замокан; аналогично, `waitForQuery(timeout)` представляет собой фиксированную задержку таймера, а не хелпер опроса, поэтому для проверок используйте `waitFor` / `findBy*` из Testing Library).

## Лучшие практики {#best-practices}

- **Мокайте на уровне тестового файла**, а не глобально. Общие моки между тестами создают зависимость от порядка выполнения.
- **Сбрасывайте моки** (`vi.clearAllMocks()`) в `beforeEach`, если используете их в нескольких блоках `it`.
- **Проверяйте и вызовы, и UI.** Вызов мока — ещё не доказательство; доказательством является видимый пользователю результат.
- **`staleTime: 0`** в тестах для предсказуемости.
- **Один тест на одно поведение**, а не на метод. «Показывает загрузку, затем данные» + «показывает ошибку при сбое» — это два разных теста.
- **Интеграционные тесты** для критического основного сценария; модульные тесты с моками для граничных случаев.

## Антипаттерны {#anti-patterns}

- **Прямое мокирование `fetch`.** Это обходит логику клиента; используйте `TestNetronProvider`.
- **Устаревшие моки, общие для нескольких тестов.** Приводят к утечке состояния и загадочным сбоям.
- **Тестирование деталей реализации.** Проверка «вызывает `cache.set`» хрупка; проверка «отображает обновлённое значение» надёжна.
- **Реальный бэкенд в модульных тестах.** Это медленно, нестабильно и сложно в подготовке данных — оставьте его для интеграционного набора тестов.

## Смотрите также {#see-also}

- [netron-react](./react.md) — тестируемые хуки
- [Несколько бэкендов](./multi-backend.md) — `MultiBackendProvider`
- [Кэширование](./caching.md) — настройка `staleTime` для тестов
