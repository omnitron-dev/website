---
sidebar_position: 10
id: "uk/frontend/netron/testing"
slug: "/uk/docs/frontend/netron/testing"
title: "Тестування"
description: "TestNetronProvider, патерни інтеграційного тестування, детерміновані фікстури."
locale: "uk"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# Тестування {#testing}

netron-react містить утиліти для тестування (в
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
(через `createTestClient`), чий метод `invoke` перехоплюється масивом
`mocks`. Хуки працюють ідентично (`useQuery`,
`useMutation`, `useService`).

Кожен запис моку є об'єктом `MockResponse`: `{ service, method, response?,
error?, delay? }`. Передайте `error`, щоб відповідний виклик
завершився помилкою, та `delay` для імітації затримки.

## Користувацькі мок-відповіді {#custom-mock-responses}

Кожен запис у `mocks` повертає **статичний** `response` для одного
`service.method`. Щоб розгалужувати логіку залежно від аргументів, перевизначте
метод `invoke` клієнта — це звичайний метод. `createMockService` створює
об'єкт асинхронних реалізацій методів, до яких можна спрямовувати виклики:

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
асинхронних методів. Він **не** підключається автоматично до провайдера —
спрямовуйте виклики до нього через `invoke`, як показано вище (або передавайте
реалізації `vi.fn()`, щоб мати змогу перевіряти виклики).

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

Параметр `delay` для окремого моку (або `testConfig.defaultDelay`) дає змогу
перевіряти проміжні стани завантаження до отримання відповіді.

## Мультибекенд-тести {#multi-backend-tests}

Для мультибекенд-застосунків побудуйте `MultiBackendProvider` навколо
мок-клієнта з кількома бекендами у налаштуванні тестів — тестові утиліти
зосереджені на сценарії з одним клієнтом; мультибекенд-хуки
(`useBackendService`, …) читають дані з будь-якого переданого вами
`<MultiBackendProvider>`.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Дивіться [Мультибекенд](./multi-backend.md), щоб ознайомитися з продакшн-API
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

`createTestClient(config?)` створює клієнт; передавайте стандартні параметри запитів,
такі як `staleTime` та `cacheTime`, у `config.defaults` (а не в `config.cache`, який
налаштовує обмеження місткості на кшталт `maxEntries`, `maxConcurrent` і `maxQueued`).
За `staleTime: 0` кожне монтування виконує повторний запит — це зручно для перевірки
«запит виконано N разів» без несподіванок із кешуванням.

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

Шпигуйте за методом `invoke` клієнта, щоб переконатися, що мутація викликалася з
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

`useMutation` надає `isLoading`, доки мутація виконується
(а також `isSuccess` / `isError` / `data`).

## Тести Suspense та запобіжників помилок {#suspense--error-boundary-tests}

Suspense вмикається параметром `suspense: true` у `useQuery` — це змушує
хук передавати активний запит найближчому `<Suspense>`,
а помилки — найближчому запобіжнику помилок (error boundary):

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

Для більшої впевненості спрямуйте тести на запущений сервер розробки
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

Надавайте перевагу `vi.advanceTimersByTimeAsync(ms)`, коли активовано `vi.useFakeTimers()`
(застарілі допоміжні функції `advanceTimersAndFlush(ms)` та `nextTick()` очікують на
`setTimeout(..., 0)` і зависають, якщо `setTimeout` замокано; так само
`waitForQuery(timeout)` є фіксованою затримкою таймера, а не хелпером опитування, тому
для перевірок використовуйте `waitFor` / `findBy*` з Testing Library).

## Найкращі практики {#best-practices}

- **Мокайте для кожного тестового файлу**, а не глобально. Спільне використання моків між
  тестами спричиняє залежність від порядку виконання.
- **Скидайте моки** (`vi.clearAllMocks()`) у `beforeEach`, якщо
  використовуєте їх спільно між блоками `it`.
- **Перевіряйте і виклики, і UI**. Сам факт виклику моку ще не є доказом;
  значення має результат, видимий користувачеві.
- **`staleTime: 0`** у тестах для передбачуваності.
- **Один тест на одну поведінку**, а не на метод. «Показує завантаження,
  потім дані» + «показує помилку в разі збою» — це два окремі тести.
- **Інтеграційні тести** для критичного основного сценарію; модульні
  тести з моками — для граничних випадків.

## Антипатерни {#anti-patterns}

- **Пряме мокування `fetch`.** Обходить логіку клієнта;
  використовуйте `TestNetronProvider`.
- **Застарілі моки, спільні для кількох тестів.** Витік стану; загадкові
  збої.
- **Тестування деталей реалізації.** «Викликає `cache.set`» —
  крихка перевірка; «показує оновлене значення» — надійна.
- **Реальний бекенд у модульних тестах.** Повільно, нестабільно, складно наповнювати даними —
  залиште це для інтеграційного набору тестів.

## Дивіться також {#see-also}

- [netron-react](./react.md) — хуки, які тестуються
- [Мультибекенд](./multi-backend.md) — `MultiBackendProvider`
- [Кешування](./caching.md) — налаштування `staleTime` для тестів
