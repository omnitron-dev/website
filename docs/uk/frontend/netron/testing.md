---
sidebar_position: 10
id: "uk/frontend/netron/testing"
slug: "/uk/docs/frontend/netron/testing"
title: "Тестування"
description: "TestNetronProvider, патерни інтеграційного тестування, детерміновані фікстури."
locale: "uk"
canonicalId: "frontend/netron/testing"
canonicalSha256: "23f559c95b0d2b2c"
---

# Тестування {#testing}

netron-react постачається з утилітами для тестування (у пакеті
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
`mocks`. Хуки поводяться ідентично (`useQuery`,
`useMutation`, `useService`).

Кожен мок-запис має тип `MockResponse`: `{ service, method, response?,
error?, delay? }`. Передайте `error`, щоб відповідний виклик завершувався
відхиленням (reject), і `delay`, щоб імітувати затримку.

Ключові нюанси `TestNetronProvider` / `createTestClient`:
- Якщо `client` не передано, `TestNetronProvider` створює **новий**
  `createTestClient(testConfig)` на кожному рендері — передавайте стабільний проп `client`
  щоразу, коли тест виконує повторний рендер і очікує збереження стану кешу запитів.
- Дубльовані записи `service.method` у `mocks` перезаписують попередні в
  таблиці пошуку (використовуйте власне перевизначення `client.invoke` для послідовних відповідей).
- `mock.delay` не відстежує `AbortSignal`, а `createTestClient` перехоплює
  лише `invoke` (але не `subscribe`).

`@omnitron-dev/netron-react/test` також експортує `createWrapper(client?, testConfig?)`
(обгортку для `renderHook`), `createQueryKey(...parts)` (додає `'test'` на початок
і повертає `['test', ...parts]` для ізольованих тестових ключів) та допоміжні функції перевірки стану запиту
`expectLoading(result)`, `expectSuccess(result)` і `expectError(result)`.

## Власні мок-відповіді {#custom-mock-responses}

Кожен запис у `mocks` повертає **статичну** відповідь `response` для одного
`service.method`. Щоб розгалужувати логіку залежно від аргументів, перевизначте
`invoke` клієнта — це звичайний метод. `createMockService` створює
об'єкт асинхронних реалізацій методів, до яких ви можете спрямовувати виклики:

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
спрямовуйте виклики до нього через `invoke`, як показано вище (або передайте реалізації `vi.fn()`,
щоб мати змогу перевіряти виклики).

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

Індивідуальний `delay` для моку (або `testConfig.defaultDelay`) дає змогу перевіряти
проміжні стани завантаження до завершення запиту.

## Мультибекенд-тести {#multi-backend-tests}

Для мультибекенд-застосунків обгорніть мок мультибекенд-клієнта у
`MultiBackendProvider` у налаштуванні тестів — тестові утиліти
зосереджені на сценарії з одним клієнтом; мультибекенд-хуки
(`useBackendService`, …) читають дані з того
`<MultiBackendProvider>`, який ви надасте.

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

`createTestClient(config?)` створює клієнт; передавайте типові параметри запитів, як-от
`staleTime` і `cacheTime`, у `config.defaults` (не в `config.cache`, який
налаштовує обмеження місткості на кшталт `maxEntries`, `maxConcurrent` та `maxQueued`).
Зі `staleTime: 0` кожне монтування виконує повторне завантаження — це зручно для перевірок «завантажено N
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

Стежте за `invoke` клієнта, щоб перевірити, що мутація викликалася з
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

## Тести Suspense та error boundary {#suspense--error-boundary-tests}

Suspense вмикається опцією `suspense: true` у `useQuery` — це змушує
хук передавати незавершений запит найближчому `<Suspense>`,
а помилки — найближчому error boundary:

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

Віддавайте перевагу `vi.advanceTimersByTimeAsync(ms)`, коли активовано `vi.useFakeTimers()`
(застарілі допоміжні функції `advanceTimersAndFlush(ms)` та `nextTick()` очікують на
`setTimeout(..., 0)` і зависають, якщо `setTimeout` замокано; так само
`waitForQuery(timeout)` є фіксованою затримкою таймера, а не функцією опитування, тому
для перевірок використовуйте `waitFor` / `findBy*` із Testing Library).

## Найкращі практики {#best-practices}

- **Створюйте моки для кожного тестового файлу**, а не глобально. Спільні моки між
  тестами призводять до залежності від порядку виконання.
- **Скидайте моки** (`vi.clearAllMocks()`) у `beforeEach`, якщо
  використовуєте їх спільно між блоками `it`.
- **Перевіряйте і виклики, і UI**. Сам факт виклику моку нічого не доводить;
  доказом є видимий для користувача результат.
- **`staleTime: 0`** у тестах для передбачуваності.
- **Один тест на одну поведінку**, а не на метод. «Показує завантаження,
  потім дані» + «показує помилку в разі збою» — це два окремі тести.
- **Інтеграційні тести** для критичного основного сценарію; юніт-тести
  з моками для граничних випадків.

## Антипатерни {#anti-patterns}

- **Пряме мокання `fetch`.** Це обходить логіку клієнта;
  використовуйте `TestNetronProvider`.
- **Застарілі моки, спільні для кількох тестів.** Витік стану; загадкові
  збої.
- **Тестування деталей реалізації.** Перевірка «викликає `cache.set`»
  є крихкою; «показує оновлене значення» — надійною.
- **Реальний бекенд у юніт-тестах.** Повільно, нестабільно, важко наповнювати даними —
  залиште його для набору інтеграційних тестів.

## Дивіться також {#see-also}

- [netron-react](./react.md) — хуки, що тестуються
- [Мультибекенд](./multi-backend.md) — `MultiBackendProvider`
- [Кешування](./caching.md) — налаштування `staleTime` для тестів
