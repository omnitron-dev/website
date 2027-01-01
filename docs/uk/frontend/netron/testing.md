---
sidebar_position: 10
id: "uk/frontend/netron/testing"
slug: "/uk/docs/frontend/netron/testing"
title: "Тестування"
description: "TestNetronProvider, патерни інтеграції, детерміновані фікстури."
locale: "uk"
canonicalId: "frontend/netron/testing"
canonicalSha256: "c8b484a3165e4eff"
---

# Тестування {#testing}

netron-react постачає утиліти для тестування (у
`@omnitron-dev/netron-react/test`), які дають змогу перевіряти компоненти
без реального бекенду.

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

Жодного реального транспорту — `TestNetronProvider` створює тестовий клієнт
(через `createTestClient`), виклики `invoke` якого перехоплює масив
`mocks`. Хуки працюють ідентично (`useQuery`,
`useMutation`, `useService`).

Кожен елемент моку має тип `MockResponse`: `{ service, method, response?,
error?, delay? }`. Передайте `error`, щоб відповідний виклик
завершився з помилкою, і `delay`, щоб імітувати затримку.

Ключові нюанси `TestNetronProvider` / `createTestClient`:
- Якщо `client` не передано, `TestNetronProvider` створює **новий**
  `createTestClient(testConfig)` під час кожного рендеру — передавайте стабільний проп `client`,
  коли тест виконує повторний рендер і очікує збереження стану кешу запитів.
- Повторювані записи `service.method` у `mocks` перезаписують попередні в
  мапі пошуку (для послідовних відповідей використовуйте власне перевизначення `client.invoke`).
- `mock.delay` не відстежує `AbortSignal`, а `createTestClient` перехоплює
  лише `invoke` (не `subscribe`; якщо ви мокуєте `client.subscribe(event, handler, observer?)`
  напряму, викличте `observer?.onStatus?.({ status: 'accepted', generation: 1 })`
  перед надсиланням подій).

`@omnitron-dev/netron-react/test` також експортує `createWrapper(client?, testConfig?)`
(обгортку для `renderHook`), `createQueryKey(...parts)` (додає префікс `'test'`,
повертаючи `['test', ...parts]` для ізольованих тестових ключів) і допоміжні функції перевірки стану запиту
`expectLoading(result)`, `expectSuccess(result)` та `expectError(result)`.

## Власні мок-відповіді {#custom-mock-responses}

Кожен запис у `mocks` повертає **статичний** `response` для одного
`service.method`. Щоб розгалужувати логіку залежно від аргументів, перевизначте
`invoke` клієнта — це звичайний метод. `createMockService` створює
об'єкт асинхронних реалізацій методів, до якого можна спрямовувати виклики:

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

`createMockService(implementations)` повертає звичайний об'єкт
асинхронних методів. Він **не** підключається до провайдера автоматично —
спрямовуйте до нього виклики через `invoke`, як показано вище (або передайте реалізації `vi.fn()`,
щоб перевіряти виклики).

## Імітація затримки {#mock-latency}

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

Параметр `delay` для окремого моку (або `testConfig.defaultDelay`) дає змогу перевіряти
проміжні стани завантаження до завершення відповіді.

## Тести з кількома бекендами {#multi-backend-tests}

Для застосунків із кількома бекендами створіть `MultiBackendProvider` навколо
мок-клієнта для кількох бекендів у налаштуваннях тесту — тестові утиліти
зосереджені на сценарії з одним клієнтом; хуки для роботи з кількома бекендами
(`useBackendService`, …) читають дані з того
`<MultiBackendProvider>`, який ви передасте.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Див. [Робота з кількома бекендами](./multi-backend.md), щоб ознайомитися з продакшн-API
`MultiBackendProvider`, якому має відповідати мок-клієнт.

## Керування кешем у тестах {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` створює клієнт; передавайте типові параметри запитів, такі як
`staleTime` і `cacheTime`, у `config.defaults` (а не в `config.cache`, який
налаштовує обмеження місткості на кшталт `maxEntries`, `maxConcurrent` і `maxQueued`).
За `staleTime: 0` кожне монтування виконує повторний запит — це зручно для перевірок «виконано N
разів» без несподіванок від кешування.

## Стани завантаження та помилок {#loading--error-states}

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

## Перевірка мутацій {#mutation-assertions}

Встановіть spy на метод `invoke` клієнта, щоб переконатися, що мутація викликалася з
правильними аргументами — проксі викликає `invoke(service, method, args)`:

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

`useMutation` надає `isLoading`, поки мутація виконується
(а також `isSuccess` / `isError` / `data`).

## Тести Suspense і меж помилок {#suspense--error-boundary-tests}

Suspense вмикається опцією `suspense: true` у `useQuery` — вона змушує
хук передавати активний запит найближчому `<Suspense>`,
а помилки — найближчій межі помилок (error boundary):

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

## Інтеграційні тести з реальним бекендом {#integration-tests-against-a-real-backend}

Для більшої впевненості спрямуйте тести на запущений dev-сервер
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

Запускайте разом зі стеком `test` демона omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Детермінований годинник {#deterministic-clock}

Для поведінки, чутливої до часу (`refetchInterval`, повторні спроби,
дебаунс):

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

Коли активовано `vi.useFakeTimers()`, надавайте перевагу `vi.advanceTimersByTimeAsync(ms)`
(застарілі допоміжні функції `advanceTimersAndFlush(ms)` та `nextTick()` очікують на
`setTimeout(..., 0)` і зависають, якщо `setTimeout` замокано; так само
`waitForQuery(timeout)` є фіксованою таймерною затримкою, а не функцією опитування, тому
для перевірок використовуйте `waitFor` / `findBy*` із Testing Library).

## Найкращі практики {#best-practices}

- **Мокуйте окремо в кожному тестовому файлі**, а не глобально. Спільне використання моків між
  тестами створює залежності від порядку виконання.
- **Скидайте моки** (`vi.clearAllMocks()`) у `beforeEach`, якщо ви
  використовуєте їх спільно в кількох блоках `it`.
- **Перевіряйте виклики + UI**. Сам факт виклику моку ще не є доказом; доказом є
  результат, видимий користувачеві.
- **`staleTime: 0`** у тестах для передбачуваності.
- **Один тест на одну поведінку**, а не на метод. «Показує завантаження,
  потім дані» + «показує помилку в разі збою» — це два окремі тести.
- **Інтеграційні тести** для критичного основного сценарію; модульні
  тести з моками для крайніх випадків.

## Антипатерни {#anti-patterns}

- **Пряме мокування `fetch`.** Це обходить логіку клієнта;
  використовуйте `TestNetronProvider`.
- **Застарілі спільні моки між тестами.** Витік стану та загадкові
  збої.
- **Тестування деталей реалізації.** Перевірка «викликає `cache.set`»
  є крихкою; перевірка «показує оновлене значення» — надійною.
- **Реальний бекенд у модульних тестах.** Повільно, нестабільно, складно наповнювати тестовими даними —
  залиште це для набору інтеграційних тестів.

## Див. також {#see-also}

- [netron-react](./react.md) — хуки, що тестуються
- [Робота з кількома бекендами](./multi-backend.md) — `MultiBackendProvider`
- [Кешування](./caching.md) — налаштування `staleTime` для тестів
