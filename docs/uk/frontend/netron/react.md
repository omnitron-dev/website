---
sidebar_position: 4
id: "uk/frontend/netron/react"
slug: "/uk/docs/frontend/netron/react"
title: "React-прив'язки netron-react"
description: "Готові до промислової експлуатації React-прив'язки для Netron RPC — типізовані хуки, підтримка кількох бекендів, автентифікація."
locale: "uk"
canonicalId: "frontend/netron/react"
canonicalSha256: "3cd6cc73797288ad"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` — це **опціональний шар для React** поверх
[netron-browser](./browser.md). Він надає прив'язки для React 18+ / 19:
типізовані хуки для запитів, мутацій, підписок і нескінченних запитів;
кеш запитів і мутацій; підтримку кількох бекендів; систему автентифікації
з захистом маршрутів; а також основу для інструментів розробника (devtools).

> **Встановлюйте лише якщо ваш фронтенд використовує React.** Для Vue / Svelte
> / Solid / Angular / Lit / ванільного JS — використовуйте
> [`netron-browser`](./browser.md) напряму та обгортайте виклики у
> примітиви реактивності вашого фреймворку.
>
> **Не плутайте з серверним Netron** за адресою
> `@omnitron-dev/titan/netron` — це частина фреймворку Titan.
> Цей пакет звертається до сервера через `netron-browser`.

У застосунку з React Server Components створюйте клієнт Netron усередині
клієнтського компонента, який рендерить провайдер. Кореневий вхід, хуки,
автентифікація та тестові точки входу React зберігають клієнтську директиву
в опублікованому пакеті. Серверний код може напряму імпортувати
`@omnitron-dev/netron-react/cache`, а споживачі CommonJS отримують ті самі
експорти `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`,
`isRetryableError`), що й споживачі ESM.

Перевірено на `packages/netron-react/src/` (шар даних має паритет
у всіх трьох хуках запитів; без зовнішньої залежності для отримання даних).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` є peer-залежністю — встановіть обидва пакети.

## Провайдер {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)` і фабрика `createNetronClient(config)`
повертають один і той самий React-клієнт. Використовуйте `'websocket'` для
кінцевої точки зі слухачем WebSocket Netron. Типове значення `'auto'`,
доступне лише в React, ініціалізує HTTP на сервері. У браузері воно має
завершити рукостискання WebSocket перед ініціалізацією HTTP. Див.
[вибір транспорту](./transports.md#react-transport-selection).

> Назви полів конфігурації мають бути точними: використовується `cacheTime` (а не `gcTime`),
> а `retry` приймає звичайне число **або** об'єкт `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — поля `maxAttempts` не існує. `defaults` є
> плоским об'єктом, а не `{ queryOptions: … }`.

## Огляд хуків {#hooks-at-a-glance}

| Хук | Форма | Призначення |
| ---- | ---- | ------- |
| `useQuery` | автономний або проксі | Кешоване отримання даних із методу сервісу |
| `useSensitiveQuery` | автономний | Приватне читання в межах візиту, що очищується при `pagehide`/hidden/blur, виключає SSR/дегідратацію та дедуплікує відновлення |
| `useMutation` | автономний або проксі | Виклик мутації з інвалідацією та оптимістичними оновленнями |
| `useInfiniteQuery` | автономний | Пагіновані запити / запити на основі курсора |
| `useQueries` | автономний | Паралельні запити — багато одночасно, опціонально `combine` |
| `useSubscription` | автономний | Підписка на події в реальному часі, синхронізована зі станом React |
| `useService` | — | Типізований проксі сервісу з методами `.call` / `.useQuery` / `.useMutation` для кожного методу |
| `createServiceHook` | — | `useService`, каррований назвою сервісу |

Також контекстні хуки:

| Хук | Призначення |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ до базового клієнта з контексту |
| `useNetronConnection` | Реактивний стан з'єднання |
| `useDefaults` | Читання усталених налаштувань рівня провайдера |
| `useHydration` | Стан гідратації SSR |

> **Проксі чи автономний виклик.** Проксі `useService` надає
> `.call`, `.useQuery` та `.useMutation` для кожного методу.
> `useInfiniteQuery`, `useQueries` та `useSubscription` — це
> **автономні хуки**, вони не є методами проксі. Викликайте
> їх напряму та формуйте `queryKey` / `queryFn` (або `event`)
> самостійно.

## `useQuery` — основний хук {#usequery--the-workhorse}

Через типізований проксі (рекомендовано — передайте масив позиційних
аргументів; у параметрах не потрібно вказувати `queryKey`/`queryFn`,
оскільки їх підставляє проксі):

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

Автономна форма — передайте `queryKey` + `queryFn` самостійно:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Що ви отримуєте у відповідь (`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:           TData | undefined;
  error:          TError | null;
  status:         'idle' | 'loading' | 'success' | 'error';
  isLoading:      boolean;
  isError:        boolean;
  isSuccess:      boolean;
  isIdle:         boolean;
  isFetching:     boolean;   // true also when refetching cached data
  isRefetching:   boolean;   // fetching while not in the initial load
  isStale:        boolean;
  isPreviousData: boolean;   // true while keepPreviousData carries a prior key over
  dataUpdatedAt:  number;
  errorUpdatedAt: number;
  refetch:        () => Promise<QueryResult<TData, TError>>;
  remove:         () => void; // drop this query from the cache
}
```

### Параметри запиту {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig` (коли `retry` передано як об'єкт):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Типово виконується до 3 спроб повтору з жорстким обмеженням `MAX_RETRIES = 10`.
Повторні спроби негайно припиняються при помилках, що не підлягають повтору
(`retryable === false`, зокрема `QueryCapacityError`), помилках переривання чи
скасування, помилках автентифікації або статусах HTTP без можливості повтору
(окрім `ErrorCode.TOO_EARLY` та кодів із можливістю повтору). Коли сервер
повертає вікно повтору (`retryAfterMs` або `details.retryAfter`),
`fetchWithRetry` використовує `retryDelayFloorMs(err)` з
`@omnitron-dev/netron-protocol`, щоб застосувати більше значення між
затримкою backoff і вікном сервера, та негайно відхиляє запит, якщо
необхідне очікування перевищує `maxDelay` або ліміт таймера
(`2_147_483_647` мс). Інтервальне опитування спільно використовує один
`setInterval` на `(cache, delay, queryKey)` між змонтованими спостерігачами,
пропускає тики, доки `fetchStatus === 'fetching'` (включно з читаннями в черзі
та очікуванням затримки повтору), і призупиняється у прихованих вкладках,
якщо не встановлено `refetchIntervalInBackground: true`.

### Ключ кешу {#cache-key}

У формі проксі ключем є `[service, method, ...args]`. Два компоненти,
що викликають однаковий запит, спільно використовують дані; одна інвалідація
оновлює обидва. В автономній формі ви передаєте `queryKey` напряму.

### `keepPreviousData` {#keeppreviousdata}

Коли `queryKey` змінюється (перегортання сторінок, фільтрація, зміна вибору),
попередні дані продовжують відображатися під час завантаження нового ключа
замість скидання у порожній стан завантаження. Перенесений рендер позначається
прапорцем `isPreviousData: true`:

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

`isPreviousData` повертається до `false`, щойно новий ключ буде отримано.
Підтримується в `useQuery`, `useInfiniteQuery` та для окремих запитів у
`useQueries`. Вимикайте `keepPreviousData` при перетині меж облікових записів
або прав доступу, щоб знімок попереднього суб'єкта не відображався під час
завантаження неавторизованого представлення (див. [Кешування — межі облікових записів і прав доступу](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — приватні читання в межах візиту {#usesensitivequery}

Використовуйте `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(експортується з `@omnitron-dev/netron-react` та `@omnitron-dev/netron-react/hooks`,
а також повторно експортується як `useNetronSensitiveQuery` з `@omnitron-dev/prism/netron`)
для відображення облікових даних, кодів відновлення, балансів гаманців чи інших
чутливих записів, які не повинні залишатися в пам'яті між прихованими вкладками,
навігацією або зміною прав доступу:

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions` приймає `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`,
а також `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (типово
`false`) і `visitKey?: string | number`. Автоматичні повтори (`retry: false`),
опитування, `placeholderData`, `initialData`, `keepPreviousData`,
`refetchOnWindowFocus` і `refetchOnReconnect` навмисно виключено:

- **Бар'єри SSR та видимості:** Повертає стан бездіяльності (idle) під час SSR,
  коли вимкнено або коли вкладка прихована/розфокусована (автоматично виключається
  з `QueryCache.dehydrate()`). При `pagehide`, приховуванні через `visibilitychange`
  або `blur` (коли `clearOnWindowBlur: true`, включно з примусовою перевіркою
  пропущених подій blur через `document.hasFocus()`), хук синхронно вилучає дані
  через `flushSync`, видаляє свої приватні записи кешу та перериває поточні
  читання. Бар'єр `pagehide` зберігається між розмонтуваннями спостерігачів і
  новими візитами до надходження `pageshow`.
- **Ізоляція візитів і кешу:** Зберігає записи у приватних просторах імен кешу
  за ключем політики, покоління та `visitKey`, ізольовано від звичайних записів
  `useQuery` з таким самим публічним `queryKey`, і ніколи не заповнюється при
  монтуванні від читача, що завершує роботу. Публічні `remove`, `invalidate`,
  `cancelAll` і відкликання 401/403 все одно доходять до кожного активного
  чутливого варіанта, що відповідає цьому публічному `queryKey`.
- **Дедупліковане відновлення та `refetch()`:** Повернення через `pageshow` /
  visible / focus запускає одне спільне свіже читання на кеш, політику, візит і
  ключ незалежно від `staleTime`. Виклик `refetch()` синхронно вилучає поточний
  приватний результат у всіх спільних спостерігачах і перериває будь-яке
  попереднє читання перед повторним запитом (невдале оновлення очищує `data`
  до `undefined`). При розмонтуванні останнього спостерігача завершені результати
  негайно прострочуються, тоді як читання в процесі виконання зберігають одну
  мікрозадачу для повторного підключення у React StrictMode.

## `useMutation` — для операцій запису {#usemutation--for-writes}

Через проксі (`mutationFn` підставляється автоматично;
аргументом `mutate` є аргумент відповідного методу):

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate(new FormData(e.currentTarget).get('email') as string);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

Поля `MutationResult`:

| Поле | Призначення |
| ----- | ------- |
| `mutate(variables)` | Мутація без очікування результату (fire-and-forget) |
| `mutateAsync(variables)` | Повертає `Promise` із результатом |
| `isLoading` | Зараз виконується (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Прапорці стану |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, помилка, останні змінні |
| `context` | Значення, повернене з `onMutate` |
| `reset()` | Скинути стан назад до idle |

Параметри: `mutationFn` (лише для автономної форми), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` та `invalidateQueries: QueryKey[]` (інвалідуються при
успішному виконанні).

### Оптимістичні оновлення {#optimistic-updates}

Доступ до кешу здійснюється через `client.getQueryCache()` для прямого
читання/запису (`get` / `set`), а сам клієнт надає допоміжні методи
`*Queries` (`cancelQueries`, `invalidateQueries`):

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` — дані в реальному часі {#usesubscription--live-data}

`useSubscription` — це **автономний хук на основі подій** (він не є
методом на проксі сервісу). Підпишіться на іменовану серверну подію,
що доставляється через WebSocket:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, error } =
    useSubscription<Order>({
      event:  'orders.updated',
      filter: (o) => o.tier === 'pro',
      onData: (o) => console.log('new order', o.id),
    });

  return (
    <div>
      <Status connected={isConnected} />
      <OrderStream items={history} latest={data} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (останній елемент), `history` (отримані
елементи, обмежено 100 записами), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Параметри:
`event` (обов'язковий), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`,
`onDisconnect`. Менеджер підписок React повторно реєструє події після
перепідключення WebSocket. Відновлюйте пропущені події за допомогою
курсора сервісу або свіжого знімка.

## `useInfiniteQuery` — пагінація {#useinfinitequery--pagination}

Автономний хук. Передайте `queryKey`, функцію `queryFn`, яка отримує
типізований `pageParam`, а також `getNextPageParam` та `initialPageParam`:

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`),
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` /
`hasPreviousPage`, `isFetching` / `isFetchingNextPage` /
`isFetchingPreviousPage`, `status`, `isLoading` / `isError` /
`isSuccess`, `isPreviousData`, `refetch()`. Параметри також приймають
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, а також `suspense`,
`useErrorBoundary` та `keepPreviousData` (з такою самою семантикою, як і в
`useQuery`).

> Типи нескінченних запитів (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) експортуються з кореня
> пакета.

## `useQueries` — паралельні читання {#usequeries--parallel-reads}

Автономний хук. Кожен елемент — це **повна конфігурація запиту** (`queryKey`
+ `queryFn`, а також будь-які параметри окремого запиту), а не
форма `{ service, method, args }`. Опціональна функція `combine` зводить
результати у власне значення:

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

З параметром `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Кожен елемент є `QueryObserverResult<T>` (та сама форма, що й
`QueryResult`, включно з `isPreviousData`); усі запити запускаються
паралельно. `suspense`, `useErrorBoundary` та `keepPreviousData`
застосовуються **для кожного запиту окремо**.

## Suspense та запобіжники помилок {#suspense--error-boundaries}

Хука `useSuspenseQuery` **немає**. Suspense — це **параметр**
наявних хуків: `suspense: true` змушує хук викидати активний запит,
щоб найближчий кордон `<Suspense>` показував свій fallback, доки
дані не завантажаться:

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary` повторно викидає помилку запиту до найближчого
запобіжника помилок (error boundary) React замість повернення її в `error`.
Він приймає булеве значення або предикат `(error) => boolean` для вибіркової
ескалації:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Обидва параметри — `suspense` та `useErrorBoundary` — підтримуються в `useQuery`,
`useInfiniteQuery` і на рівні окремих запитів у `useQueries`. (Коли `suspense`
увімкнено, помилки запитів передаються до запобіжника помилок автоматично.)

## `useService` — типізований проксі {#useservice--typed-proxy}

Рекомендована точка входу. Повертає проксі, де кожен метод
надає `.call`, `.useQuery` та `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Типи виводяться безпосередньо з імпортованого інтерфейсу — без синхронізації схем,
кодогенерації чи розбіжностей структури даних. (`useInfiniteQuery`, `useQueries` та
`useSubscription` є окремими хуками — див. відповідні розділи.)

### Власний хук сервісу {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` — це каррірована версія `useService`
з фіксованою назвою сервісу; зручно, коли багато компонентів звертаються до одного й того ж
сервісу.

## Автентифікація {#authentication}

`@omnitron-dev/netron-react/auth` надає контекст автентифікації та захисники
маршрутів. Налаштуйте провайдер за допомогою блока `config` та обробника
`onLogin`, який виконує фактичний вхід (наприклад, запускаючи
ваше базове завдання автентифікації Netron) і повертає `AuthResult`:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint:  '/auth/refresh',  // HTTP endpoint passed to AuthenticationClient
          logoutEndpoint:   '/auth/logout',   // HTTP endpoint passed to AuthenticationClient
          storage:          'local',          // 'local' | 'session' | 'memory'
          autoRefresh:      true,
          refreshThreshold: 5 * 60_000,
        }}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` повертає `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` та
`useAuthRequired` — допоміжні селектори.) `AuthProvider` прослуховує
події `cross-tab-sync` від `AuthenticationClient` і видобуває `user.roles`
та `user.permissions` безпосередньо з `AuthContext.roles` / `permissions`.

### Захисники маршрутів {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

Експортовані захисники: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Підтримка кількох бекендів {#multi-backend-support}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, одним для
ідентифікації, другим для медіа та третім для аналітики — використовуйте
`createMultiBackendClient` (з **netron-browser**) разом із
`MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions` також приймає `defaultBackend` і блок
`shared` (тайм-аут, заголовки та автентифікація, що застосовуються до всіх бекендів);
`routing` підтримує `patterns` і явні мапи `services`.

### Хуки з прив'язкою до бекенду {#backend-aware-hooks}

| Хук | Призначення |
| --- | ----------- |
| `useBackend(name)` | Отримати типізований клієнт бекенду за назвою |
| `useBackendConnectionState(name)` | Стан підключення конкретного бекенду |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенду |
| `useBackendQuery(backend, query)` | Запит до конкретного бекенду |
| `useBackendMutation(backend, mutation)` | Мутація до конкретного бекенду |
| `useAllBackendsConnected()` | Повертає `true` тоді й лише тоді, коли підключені всі бекенди |
| `useAnyBackendConnected()` | Повертає `true` тоді й лише тоді, коли підключений хоча б один бекенд |

### Компоненти з прив'язкою до бекенду {#backend-aware-components}

Див. [рендеринг з урахуванням стану підключення](./multi-backend.md#connection-aware-rendering), щоб переглянути робочий приклад з одним іменованим бекендом, групою обов'язкових бекендів і відмовостійкою парою.

## Рендеринг з урахуванням стану підключення (один бекенд) {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## Керування кешем {#cache-management}

**Клієнт** надає загальні операції керування кешем, тоді як
`QueryCache` (через `client.getQueryCache()`) забезпечує читання й запис
за окремими ключами.

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

Методи клієнта:

| Метод | Дія |
| ----- | --- |
| `invalidateQueries(filters?)` | Позначити відповідні запити як застарілі; підписані компоненти виконають повторний запит |
| `removeQueries(filters?)` | Видалити відповідні запити з кешу |
| `cancelQueries(filters?)` | Скасувати активні відповідні запити в польоті |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Попередньо прогріти кеш без рендерингу (виконує дедуплікацію з активними запитами; пропускається, якщо черга читання заповнена) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Очистити кеші запитів і мутацій та збільшити ревізію області, щоб `<NetronProvider>` перемонтував спостерігачів без повторного підключення |
| `clear()` | Очистити все |
| `getQueryCache()` / `getMutationCache()` | Базові кеші (`getQueryCache().getReadStats()` повертає агреговані лічильники допуску читання) |
| `getQueryState(queryKey)` | Прочитати повний стан запиту |
| `dehydrate()` / `hydrate(state)` | SSR (див. нижче) |

Методи `QueryCache` (для прямого читання й запису в `onMutate`):

| Метод | Дія |
| ----- | --- |
| `get(queryKey)` | Прочитати кешовані дані без підписки |
| `set(queryKey, data, staleTime?)` | Записати в кеш |
| `invalidate(queryKey)` | Позначити один ключ як застарілий |
| `remove(queryKey)` | Видалити один ключ |
| `findAll(filters?)` | Отримати список відповідних запитів |
| `cancelAll(filters?)` | Скасувати відповідні активні запити |
| `subscribe(queryKey, observer, cacheTime?)` | Низькорівнева підписка на зміни |

Фільтри передаються як об'єкт `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }`, а **не** як голий масив
ключів. За замовчуванням використовується частковий збіг ключів:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## Підтримка SSR {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

Укажіть `ssr: { enabled: true, dehydrateTimeout? }` у конфігурації
клієнта для режиму SSR. `useHydration()` надає прапорець гідратації
для компонентів, які мають уникати розбіжностей гідратації під час першого
рендеру. `<NetronProvider>` також захищає гідратацію `dehydratedState` від
змін області запитів між початковим рендером і виконанням ефекту, щоб
застарілі дані SSR не застосовувалися після скидання автентифікації або області.

## Керування станом {#state-management}

`netron-react` **не** постачає бібліотеку керування станом загального призначення.
(Попередній неекспортований модуль атомів `state/` було вилучено —
підшляху `@omnitron-dev/netron-react/state` не існує.) Для локального стану інтерфейсу
використовуйте вбудовані примітиви React; для сховищ рівня застосунку віддавайте перевагу
`createPrismStore` / `createPersistedStore` із
`@omnitron-dev/prism/state` від Prism (збереження стану з урахуванням версій). Серверний стан
належить кешу запитів, а не
окремому сховищу.

## Інструменти розробника {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Каркас створено, але рендеринг ще не реалізовано.** `NetronDevtools` наразі
> є заглушкою, яка рендерить `null` (повна реалізація панелі ще
> попереду). Підшлях `/devtools` також експортує допоміжні
> функції журналювання (`setLogger`, `getLogger`, `setLogLevel`, `log`) і
> тип `DevToolsConfig`. Поки що не покладайтеся на візуальну панель інструментів
> розробника.

## Тестування {#testing}

`@omnitron-dev/netron-react/test` постачає тестовий провайдер
у пам'яті та допоміжні утиліти для моків (без реальних WebSocket або fetch):

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider` приймає `testConfig` (з якого створює
клієнт) або `client`, зібраний власноруч за допомогою
`createTestClient` — проп `services` відсутній. Моки
зіставляються за парою `service.method` і відповідають **статичним**
значенням `response` або викидають `error`; `delay` задається для кожного моку окремо,
а `defaultDelay` слугує резервним значенням. Функціональної форми для кожного виклику немає,
тому мок, відповідь якого має залежати від аргументів, варто реалізувати у
клієнті, створеному вручну, а не тут.

`createMockService<T>(implementations)` — це окремий інструмент, який
приймає **один** аргумент: об'єкт із реалізаціями методів
(вони можуть бути динамічними). Він повертає звичайний об'єкт-заглушку для підстановки
туди, де очікується екземпляр сервісу; із провайдером він
нічого не реєструє.

Для тестування хуків функція `createWrapper(client?, testConfig?)` повертає
обгортку `renderHook` навколо того самого провайдера.

Також експортуються: `createTestClient`, допоміжні функції для запитів
`waitForQuery` / `createQueryKey`, хелпери перевірок
`expectLoading` / `expectSuccess` / `expectError` та утиліти
таймерів `advanceTimersAndFlush` / `nextTick`.

## Підшляхи {#subpaths}

Пакет експортує саме такі точки входу:

| Підшлях | Вміст |
| ------- | ----- |
| `@omnitron-dev/netron-react` | Корінь — клієнт, провайдер, усі хуки (`useSensitiveQuery`, `SensitiveQueryOptions`), класи кешу (`QueryCapacityError`, `QueryLimits`), підтримка кількох бекендів, хуки контексту |
| `@omnitron-dev/netron-react/hooks` | Ізольовані хуки (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, утиліти ключів |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, захисники (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) та допоміжні функції журналювання |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, тестові утиліти |

`NetronReactClient`, `MultiBackendProvider`, хуки для кількох
бекендів та `useService` розташовані в **кореневій** точці входу — підшляхів
`/core`, `/service`, `/multi-backend` чи `/state` немає.

## Найкращі практики {#best-practices}

- **Надавайте перевагу `useService` замість низькорівневого `useQuery`.** Типи виводяться з
  інтерфейсу, тож рефакторинг залишається безпечним.
- **Один клієнт на один бекенд.** Ставтеся до клієнтів як до довгоживучих синглтонів —
  повторне створення під час рендеру знищує кеш і розриває з'єднання.
- **Інвалідуйте з найширшим доцільним фільтром.** Мутації, які
  впливають на кілька представлень, повинні викликати `invalidateQueries({ queryKey })`
  із найширшим спільним префіксом.
- **Використовуйте `select` для вибірки зрізів даних.** Це зменшує кількість повторних рендерів, коли
  змінюється лише частина `data`.
- **`keepPreviousData`** для пагінації та фільтрації, щоб інтерфейс не
  блимав порожнім станом під час переходу між ключами.
- **Оптимістичні оновлення** для миттєвого відгуку; відкочуйте зміни в
  `onError` та виконуйте інвалідацію в `onSettled`.
- **`enabled: false`** для умовних запитів — це краще, ніж
  ранній вихід із компонента (зберігає кеш і порядок виклику хуків).

## Антипатерни {#anti-patterns}

- **Виклик `useQuery` всередині циклів або умов.** Правила хуків React —
  для динамічного набору використовуйте `useQueries`.
- **Збереження результатів запиту в стані компонента.** Це нівелює спільне
  використання кешу; натомість читайте дані безпосередньо з кешу.
- **Спроба використати хук `useSuspenseQuery`.** Його не існує —
  передавайте `suspense: true` у `useQuery`.
- **Передача голого масиву ключів у `invalidateQueries`.** Метод приймає
  об'єкт `QueryFilters`: `{ queryKey: [...] }`.
- **Власна логіка повторів поверх повторів провайдера.** Подвійні повтори
  підсилюють навантаження під час збоїв.
- **Монтування `<MultiBackendProvider>` на кожному маршруті.** Це стан рівня
  застосунку — монтуйте його один раз у корені.
- **Опитування (polling) замість `useSubscription`**, коли сервер сам надсилає
  подію. Підписки дешевші й реагують миттєво.

## Див. також {#see-also}

- [netron-browser](./browser.md) — базовий транспортний рівень
- [Кешування](./caching.md) — внутрішня будова кешу та інвалідація
- [SSR](./ssr.md) — серверний рендеринг і гідратація
- [Тестування](./testing.md) — тестовий провайдер і моки
- [Кілька бекендів](./multi-backend.md) — маршрутизація між кількома серверами
- [Prism](../prism/index.md) — UI-компоненти, що поєднуються з цими хуками
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
