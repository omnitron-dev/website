---
sidebar_position: 10
id: "uk/frontend/netron/testing"
slug: "/uk/docs/frontend/netron/testing"
title: "Тестування"
description: "TestNetronProvider, патерни інтеграції, детерміновані фікстури."
locale: "uk"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
---

# Тестування {#testing}

netron-react постачається з утилітами для тестування (у
`@omnitron-dev/netron-react/test`), які дають змогу керувати компонентами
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
(через `createTestClient`), виклик `invoke` якого перехоплюється масивом
`mocks`. Хуки поводяться ідентично (`useQuery`,
`useMutation`, `useService`).

Кожен мок-запис має тип `MockResponse`: `{ service, method, response?,
error?, delay? }`. Передайте `error`, щоб відповідний виклик завершився
помилкою (reject), і `delay`, щоб імітувати затримку.

## Власні мок-відповіді {#custom-mock-responses}

Кожен запис у `mocks` повертає **статичний** `response` для одного
`service.method`. Щоб розгалужувати логіку залежно від аргументів, перевизначте метод
`invoke` клієнта — це звичайний метод. `createMockService` створює
об'єкт асинхронних реалізацій методів, до яких можна скеровувати виклики:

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

`createMockService(implementations)` повертає звичайний об'єкт
асинхронних методів. Він **не** підключається автоматично до провайдера —
скеровуйте до нього виклики через `invoke`, як показано вище (або передайте реалізації `vi.fn()`,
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
проміжні стани завантаження до того, як надійде відповідь.

## Тести з кількома бекендами {#multi-backend-tests}

Для застосунків із кількома бекендами створіть `MultiBackendProvider` навколо
мок-клієнта кількох бекендів у налаштуваннях тесту — тестові утиліти
зосереджені на сценарії з одним клієнтом; хуки для кількох бекендів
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

Дивіться [Робота з кількома бекендами](./multi-backend.md), щоб ознайомитися з продакшн-API
`MultiBackendProvider`, якому має відповідати мок-клієнт.

## Керування кешем у тестах {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` створює клієнт; передавайте параметри налаштування кешу
через `config`. З `staleTime: 0` кожне монтування виконує повторний запит —
це корисно для перевірки «запит виконано N разів» без несподіванок від кешування.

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

Відстежуйте виклики `invoke` клієнта (spy), щоб переконатися, що мутація спрацювала з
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

## Тести Suspense та Error Boundary {#suspense--error-boundary-tests}

Suspense вмикається опцією `suspense: true` у `useQuery` — це змушує
хук передавати активний запит найближчому `<Suspense>`,
а помилки — передавати до найближчого запобіжника помилок (error boundary):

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

## Інтеграційні тести з реальним бекендом {#integration-tests-against-a-real-backend}

Для більшої впевненості спрямуйте тести на запущений dev-сервер Titan:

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
debounce):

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

`advanceTimersAndFlush(ms)` просуває фіктивні таймери vitest і
виконує очікувані мікрозадачі; `nextTick()` очікує один тік.

## Найкращі практики {#best-practices}

- **Мокуйте на рівні тестового файлу**, а не глобально. Спільні моки між
  тестами створюють залежності від порядку виконання.
- **Скидайте моки** (`vi.clearAllMocks()`) у `beforeEach`, якщо ви
  використовуєте їх спільно між блоками `it`.
- **Перевіряйте виклики та UI**. Самого виклику моку недостатньо для доказу;
  головним є результат, видимий користувачеві.
- **`staleTime: 0`** у тестах для передбачуваності.
- **Один тест на одну поведінку**, а не на один метод. «Показує завантаження,
  потім дані» + «показує помилку в разі збою» — це два окремі тести.
- **Інтеграційні тести** для критичного основного сценарію (happy path); модульні
  тести з моками — для граничних випадків.

## Антипатерни {#anti-patterns}

- **Пряме мокування `fetch`.** Це обходить логіку клієнта;
  використовуйте `TestNetronProvider`.
- **Застарілі моки, спільні для різних тестів.** Витік стану; загадкові
  збої.
- **Тестування деталей реалізації.** «Викликає `cache.set`» —
  тендітна перевірка; «показує оновлене значення» — надійна.
- **Реальний бекенд у модульних тестах.** Повільно, нестабільно, важко наповнювати даними —
  залиште це для набору інтеграційних тестів.

## Дивіться також {#see-also}

- [netron-react](./react.md) — хуки, що тестуються
- [Робота з кількома бекендами](./multi-backend.md) — `MultiBackendProvider`
- [Кешування](./caching.md) — налаштування `staleTime` для тестів
