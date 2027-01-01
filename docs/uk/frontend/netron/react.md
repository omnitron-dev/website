---
sidebar_position: 4
id: "uk/frontend/netron/react"
slug: "/uk/docs/frontend/netron/react"
title: "netron-react — прив'язки для React"
description: "Прив'язки React промислового рівня для Netron RPC — типізовані хуки, підтримка кількох бекендів, автентифікація."
locale: "uk"
canonicalId: "frontend/netron/react"
canonicalSha256: "155383d1bb91806d"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` — це **опціональний шар React** поверх [netron-browser](./browser.md). Він надає прив'язки для React 18+ / 19: типізовані хуки для запитів, мутацій, підписок і нескінченних запитів; кеш запитів і мутацій; підтримку кількох бекендів; систему автентифікації із захисниками маршрутів; а також базову інфраструктуру для інструментів розробника (devtools).

> **Встановлюйте лише у разі, якщо ваш фронтенд використовує React.** Для Vue / Svelte / Solid / Angular / Lit / звичайного JS використовуйте [`netron-browser`](./browser.md) напряму та обгортайте виклики в примітиви реактивності вашого фреймворку.
>
> **Не плутайте із серверним Netron** у `@omnitron-dev/titan/netron` — це частина фреймворку Titan. Цей пакет взаємодіє із сервером через `netron-browser`.

У застосунку з React Server Components створюйте клієнт Netron усередині клієнтського компонента, який рендерить провайдер. Точки входу кореня, хуків, автентифікації та тестування React зберігають клієнтську директиву в опублікованому пакеті. Серверний код може напряму імпортувати `@omnitron-dev/netron-react/cache`, а споживачі CommonJS отримують ті самі експорти `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`, `isRetryableError`), що й споживачі ESM.

Перевірено на `packages/netron-react/src/` (рівень даних має однаковий функціонал у всіх трьох хуках запитів; без зовнішніх залежностей для отримання даних).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` є прямою залежністю `netron-react` (рекомендується встановлювати обидва пакети явно, якщо ви напряму імпортуєте `AuthenticationClient` або допоміжні функції транспорту).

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

`new NetronReactClient(config)` і фабрика `createNetronClient(config)` повертають той самий клієнт React. Використовуйте `'websocket'` для кінцевої точки зі слухачем WebSocket Netron. Стандартне значення `'auto'` (лише для React) ініціалізує HTTP на сервері. У браузері воно має завершити рукостискання WebSocket перед ініціалізацією HTTP. Див. [вибір транспорту](./transports.md#react-transport-selection).

> Назви полів конфігурації точні: це `cacheTime` (а не `gcTime`), а `retry` приймає звичайне число **або** об'єкт `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — поля `maxAttempts` не існує. `defaults` — це плоский об'єкт, а не `{ queryOptions: … }`.

## Огляд хуків {#hooks-at-a-glance}

| Хук | Форма | Призначення |
| ---- | ---- | ------- |
| `useQuery` | автономний або проксі | Кешоване отримання даних із методу сервісу |
| `useSensitiveQuery` | автономний | Приватне читання в межах візиту, яке відкликається при `pagehide`/приховуванні/втраті фокусу, виключається із SSR/дегідратації та дедуплікує відновлення |
| `useMutation` | автономний або проксі | Виклик із побічними ефектами (мутація) з інвалідацією та оптимістичними оновленнями |
| `useInfiniteQuery` | автономний | Пагіновані запити та запити на основі курсора |
| `useQueries` | автономний | Паралельні запити — багато запитів одночасно, необов'язковий `combine` |
| `useSubscription` | автономний | Підписка на події в реальному часі, синхронізована зі станом React |
| `useService` | — | Типізований проксі сервісу з `.call` / `.useQuery` / `.useMutation` для кожного методу |
| `createServiceHook` | — | `useService`, карований із назвою сервісу |

А також хуки контексту:

| Хук | Призначення |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ до необробленого клієнта з контексту |
| `useNetronConnection` | Реактивний стан з'єднання |
| `useDefaults` | Читання стандартних значень рівня провайдера |
| `useHydration` | Стан гідратації SSR |

> **Проксі проти автономних хуків.** Проксі `useService` надає методи `.call`, `.useQuery` та `.useMutation` для кожного методу сервісу. `useInfiniteQuery`, `useQueries` та `useSubscription` — це **автономні хуки**, вони не є методами проксі. Викликайте їх напряму й самостійно формуйте `queryKey` / `queryFn` (або `event`).

## `useQuery` — основний робочий інструмент {#usequery--the-workhorse}

Через типізований проксі (рекомендовано — передавайте масив позиційних аргументів; у параметрах опускайте `queryKey`/`queryFn`, оскільки їх надає проксі):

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

Автономна форма — самостійно передайте `queryKey` + `queryFn`:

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
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### Спостереження за прийнятим читанням (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` та `useSensitiveQuery` розширюють `QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` починається з `0` і монотонно зростає на одиницю за кожне прийняте читання кешу серед усіх спостерігачів (навіть коли корисні навантаження або часові мітки збігаються).
- `isReadConfirmed` має значення `true` лише тоді, коли відображене значення надійшло з прийнятого читання для поточного ключа: воно залишається `true` під час фонового оновлення до першого збою та негайно скидається при затримці повторної спроби (`onBackoff`), локальних записах у кеш (`set`/`update`), `invalidate`, помилках, помилках вибірки (`select`), `initialData`/`placeholderData`/`keepPreviousData`, гідратованих знімках SSR або при додаванні сторінки до інвалідованого нескінченного запиту.
- **Пасивні вимкнені спостерігачі (`QueryObserverOptions`):** `useQuery` та `useQueries` дозволяють `{ queryKey, enabled: false }` **без** `queryFn`, щоб спостерігати за спільним ключем без запуску RPC-викликів (виклик `refetch()` без `queryFn` повертає поточний зафіксований знімок).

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

`RetryConfig` (коли `retry` є об'єктом):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Кількість повторних спроб за замовчуванням становить 3 і жорстко обмежена значенням `MAX_RETRIES = 10`. Повторні спроби негайно припиняються при помилках, що не підлягають повтору (`retryable === false`, зокрема `QueryCapacityError`), помилках переривання/скасування, збоях автентифікації або статусах HTTP, які не підлягають повтору (крім `ErrorCode.TOO_EARLY` та кодів, що допускають повтор). Коли сервер повертає вікно повтору (`retryAfterMs` або `details.retryAfter`), `fetchWithRetry` використовує `retryDelayFloorMs(err)` із `@omnitron-dev/netron-protocol`, щоб дотримуватися більшого значення між затримкою backoff і вікном сервера, та негайно відхиляє запит, якщо потрібне очікування перевищує `maxDelay` або ліміт таймера (`2_147_483_647` мс). Інтервальне опитування використовує один спільний `setInterval` на кортеж `(cache, delay, queryKey)` між змонтованими спостерігачами, пропускає тіки, поки `fetchStatus === 'fetching'` (включно з читаннями в черзі та очікуванням затримки повторної спроби), і призупиняється в прихованих вкладках, якщо не встановлено `refetchIntervalInBackground: true`.

### Ключ кешу {#cache-key}

У формі проксі ключем є `[service, method, ...args]`. Два компоненти, які викликають той самий запит, спільно використовують дані; одна інвалідація оновлює обидва. В автономній формі ви передаєте `queryKey` напряму.

### `keepPreviousData` {#keeppreviousdata}

Коли `queryKey` змінюється (пагінація, фільтрація, перемикання вибору), продовжуйте показувати дані попереднього ключа, поки завантажуються нові, замість переходу в порожній стан завантаження. Перенесений рендер позначається прапорцем `isPreviousData: true`:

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

`isPreviousData` повертається до `false`, щойно новий ключ буде отримано, а `previousDataRef` зв'язує `{ key, data, dataUpdatedAt }` разом, щоб застарілі дані негайно відкликалися при помилці ключа, зміні клієнта або видаленні з кешу. Підтримується в `useQuery`, `useInfiniteQuery` та для окремих запитів у `useQueries`. Вимикайте `keepPreviousData` при перетині меж облікових записів або дозволів, щоб знімок попереднього суб'єкта не відображався під час завантаження неавторизованого представлення (див. [Кешування — межі облікових записів і дозволів](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — приватні читання в межах візиту {#usesensitivequery}

Використовуйте `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)` (експортується з `@omnitron-dev/netron-react` і `@omnitron-dev/netron-react/hooks`, а також повторно експортується як `useNetronSensitiveQuery` з `@omnitron-dev/prism/netron`), коли відображаєте облікові дані, коди відновлення, баланси гаманців чи інші конфіденційні записи, які не повинні залишатися в пам'яті між прихованими вкладками, навігацією або змінами доступу:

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

`SensitiveQueryOptions` приймає `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`, а також `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (за замовчуванням `false`) і `visitKey?: string | number`. Автоматичні повторні спроби (`retry: false`), опитування, `placeholderData`, `initialData`, `keepPreviousData`, `refetchOnWindowFocus` і `refetchOnReconnect` навмисно виключені:

- **Бар'єри SSR та видимості:** Повертає стан очікування (`idle`) під час SSR, коли вимкнено, або коли вкладка прихована/без фокусу (автоматично виключається з `QueryCache.dehydrate()`). При `pagehide`, приховуванні через `visibilitychange` або `blur` (коли `clearOnWindowBlur: true`, включно з примусовою перевіркою пропущеної події blur через `document.hasFocus()`), хук синхронно відкликає дані через `flushSync`, видаляє свої приватні записи кешу та перериває активні читання. Бар'єр `pagehide` зберігається між розмонтуваннями спостерігача та новими візитами, доки не надійде `pageshow`.
- **Ізоляція візитів і кешу:** Зберігає записи в приватних просторах імен кешу з ключем за політикою, поколінням і `visitKey`, ізольованих від звичайних записів `useQuery` із тим самим публічним `queryKey`, і ніколи не заповнюється при монтуванні від попереднього читача, який завершив роботу. Публічні `remove`, `invalidate`, `cancelAll` та відкликання за статусами 401/403 усе одно досягають кожного активного конфіденційного варіанта, що відповідає цьому публічному `queryKey`.
- **Дедупліковане відновлення та `refetch()`:** Повернення через `pageshow` / видимість / фокус запускає одне спільне свіже читання для кожної комбінації кешу, політики, візиту й ключа незалежно від `staleTime`. Виклик `refetch()` синхронно відкликає поточний приватний результат у всіх спільних спостерігачах і перериває будь-яке попереднє читання перед повторним отриманням даних (невдале оновлення очищає `data` до `undefined`). При останньому розмонтуванні завершенти результати негайно втрачають актуальність, тоді як активні запити в процесі виконання зберігаються одну мікрозадачу для повторного підключення в React StrictMode.

## `useMutation` — для операцій запису {#usemutation--for-writes}

Через проксі (`mutationFn` підставляється автоматично; аргумент `mutate` є аргументом методу):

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
| `mutate(variables)` | Мутація за принципом «викликав і забув» |
| `mutateAsync(variables)` | Повертає `Promise` із результатом |
| `isLoading` | Зараз виконується (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Прапорці стану |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, помилка, останні змінні |
| `context` | Значення, повернуте з `onMutate` |
| `reset()` | Скинути стан назад до стану очікування (`idle`) |

Параметри: `mutationFn` (лише для автономної форми), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` та `invalidateQueries: QueryKey[]` (інвалідуються при успіху).

### Оптимістичні оновлення {#optimistic-updates}

Доступ до кешу здійснюється через `client.getQueryCache()` для прямого читання/запису (`get` / `set`), а сам клієнт надає допоміжні методи `*Queries` (`cancelQueries`, `invalidateQueries`):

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

`useSubscription` — це **автономний подієвий** хук (він не є методом проксі-сервісу). Він використовує нативні мережеві завдання Netron (`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, вхідне `CORE_TASK_EMIT`) під час першого підключення та перепідключення, працює як під `<NetronProvider>` (не передавайте `backend`), так і під `<MultiBackendProvider>` (передайте `backend` із назвою WebSocket-бекенду), і доставляє аргументи серверного `emit` у вигляді кортежу:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (останній елемент), `history` (отримані елементи, обмежені до 100), `isConnected`, `isSubscribed`, `status` (`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`), `generation` (монотонний лічильник на підключення), `gap` (лічильник пропущених подій), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Опції: `event` (обов'язкова), `backend` (обов'язкова під `MultiBackendProvider`, заборонена під `NetronProvider`), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`, `onDisconnect`.

`isSubscribed` та `onConnect` спрацьовують **лише після відповіді сервера `accepted`** (`null`/`undefined` або `{ success: true }`): негативна відповідь від віддаленої сторони встановлює `status: 'refused'`, тоді як помилка транспорту/тайм-ауту або невалідне корисне навантаження встановлює `'unconfirmed'`. Виклик `resubscribe()` повторно пробує відхилену або непідтверджену підписку на вимогу, а скасування підписки припиняє буферизовані оновлення хука. Завершіть авторитетне читання для поточних бекенду, події, області доступу, `generation` та `gap`, перш ніж призупиняти резервне HTTP-опитування.

## `useInfiniteQuery` — пагінація {#useinfinitequery--pagination}

Автономний хук. Передайте `queryKey`, функцію `queryFn`, яка отримує типізований `pageParam`, `getNextPageParam` та `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Опції також приймають `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`, а також `suspense`, `useErrorBoundary` та `keepPreviousData` (така сама семантика, як у `useQuery`).

> Типи нескінченних запитів (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) експортуються з кореня пакета.

## `useQueries` — паралельні читання {#usequeries--parallel-reads}

Автономний хук. Кожен елемент — це **повна конфігурація запиту** (`queryKey` + `queryFn`, а також будь-які опції окремого запиту), а не структура `{ service, method, args }`. Необов'язкова функція `combine` зводить результати до довільного значення:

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

З `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Кожен елемент є `QueryObserverResult<T>` (та сама форма, що й `QueryResult`, включно з `isPreviousData`, `lastReadRevision` та `isReadConfirmed`, і приймає пасивні записи `{ queryKey, enabled: false }` без `queryFn`); усі запити виконуються паралельно. `suspense`, `useErrorBoundary` та `keepPreviousData` враховуються **для кожного запиту окремо**.

## Suspense і запобіжники помилок {#suspense--error-boundaries}

Хука `useSuspenseQuery` **не існує**. Suspense — це **опція** наявних хуків: `suspense: true` змушує хук викинути запит у процесі виконання, щоб найближчий `<Suspense>` показував свій fallback, доки дані не завантажаться:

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

`useErrorBoundary` повторно викидає помилку запиту до найближчого React Error Boundary замість того, щоб повертати її в `error`. Вона приймає булеве значення або предикат `(error) => boolean` для вибіркової ескалації:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Обидві опції — `suspense` та `useErrorBoundary` — підтримуються в `useQuery`, `useInfiniteQuery` та для кожного запиту в `useQueries`. (Коли ввімкнено `suspense`, помилки запитів автоматично ескалюються до запобіжника помилок.)

## `useService` — типізований проксі {#useservice--typed-proxy}

Рекомендована точка входу. Повертає проксі, де кожен метод надає `.call`, `.useQuery` та `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Типи виводяться з імпортованого інтерфейсу — без синхронізації схем, без кодогенерації, без розходження структур. (`useInfiniteQuery`, `useQueries` та `useSubscription` є автономними — див. відповідні розділи.)

### Користувацький хук сервісу {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` — це карирована версія `useService` з назвою сервісу, що зручно, коли багато компонентів звертаються до одного й того самого сервісу.

## Автентифікація {#authentication}

`@omnitron-dev/netron-react/auth` надає контекст автентифікації та захисники маршрутів. Створіть **один** спільний `AuthenticationClient` і передайте його як до `NetronReactClient({ auth: { client: auth } })`, так і до `<AuthProvider client={auth} ...>`, щоб вихідні RPC-виклики містили токен сесії, а `NetronReactClient` очищав кешовані запити під час входу, виходу або перемикання облікового запису (передача `config={...}` без спільного `client` ізолює `AuthProvider` від `NetronReactClient`):

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

const auth = new AuthenticationClient({
  refreshConfig:    { endpoint: '/auth/refresh' },
  logoutConfig:     { endpoint: '/auth/logout' },
  storage:          new LocalTokenStorage(), // or SessionTokenStorage / MemoryTokenStorage / NoopTokenStorage
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,
});

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
  auth:      { client: auth },
});

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        client={auth}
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

`useAuth()` повертає `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated` та `useAuthRequired` — це зручні селектори.) `AuthProvider` прослуховує події `cross-tab-sync` від `AuthenticationClient` і витягує `user.roles` та `user.permissions` безпосередньо з `AuthContext.roles` / `permissions`.

### Захисники {#guards}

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

Експортовані захисники: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Підтримка кількох бекендів {#multi-backend-support}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, один для ідентифікації, один для медіа, один для аналітики — використовуйте `createMultiBackendClient` (із **netron-browser**) + `MultiBackendProvider`:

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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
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

`MultiBackendClientOptions` також приймає `defaultBackend` і блок `shared` (тайм-аут / заголовки / автентифікація, що застосовуються до всіх бекендів); `routing` підтримує `patterns` і явні мапи `services`.

### Хуки з урахуванням бекенду {#backend-aware-hooks}

| Хук | Призначення |
| --- | ----------- |
| `useBackend(name)` | Отримати типізований клієнт бекенду за назвою |
| `useBackendConnectionState(name)` | Стан підключення конкретного бекенду |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенду |
| `useBackendQuery(backend, query)` | Запит до конкретного бекенду |
| `useBackendMutation(backend, mutation)` | Мутація для конкретного бекенду |
| `useAllBackendsConnected()` | `true` тоді й лише тоді, коли підключені всі бекенди |
| `useAnyBackendConnected()` | `true` тоді й лише тоді, коли підключений щонайменше один |

### Компоненти з урахуванням бекенду {#backend-aware-components}

Дивіться [рендеринг з урахуванням підключення](./multi-backend.md#connection-aware-rendering), щоб переглянути робочий приклад з одним іменованим бекендом, групою обов'язкових бекендів та резервною парою.

## Рендеринг з урахуванням підключення (один бекенд) {#connection-aware-rendering-single-backend}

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

**Клієнт** надає високорівневі операції з кешем; `QueryCache` (через `client.getQueryCache()`) надає читання/запис за окремими ключами.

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
| `invalidateQueries(filters?)` | Позначити відповідні запити як застарілі; підписані компоненти виконають повторне завантаження |
| `removeQueries(filters?)` | Видалити відповідні запити з кешу |
| `cancelQueries(filters?)` | Перервати відповідні запити в процесі виконання |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Попередньо прогріти кеш без рендерингу (дедуплікується з активним запитом; пропускається, коли черга читання заповнена) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Очистити кеші запитів і мутацій та інкрементувати ревізію області видимості, щоб `<NetronProvider>` перемонтував спостерігачів без перепідключення |
| `clear()` | Видалити все |
| `getQueryCache()` / `getMutationCache()` | Базові кеші (`getQueryCache().getReadStats()` повертає агреговані лічильники допуску читань) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Безпосередньо прочитати або функціонально оновити кешовані дані (із генерацією `'queryUpdated'`) |
| `getQueryState(queryKey)` | Прочитати повний стан запиту |
| `dehydrate()` / `hydrate(state)` | SSR (див. нижче) |

Методи `QueryCache` (для прямого читання/запису в `onMutate`):

| Метод | Дія |
| ----- | --- |
| `get(queryKey)` | Прочитати кешовані дані без підписки |
| `set(queryKey, data, staleTime?)` | Записати в кеш |
| `invalidate(queryKey)` | Позначити один ключ як застарілий |
| `remove(queryKey)` | Видалити один ключ |
| `findAll(filters?)` | Отримати список відповідних запитів |
| `cancelAll(filters?)` | Перервати відповідні запити в процесі виконання |
| `subscribe(queryKey, observer, cacheTime?)` | Низькорівнева підписка на зміни |

Фільтри — це об'єкт `QueryFilters` (`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`), **а не** просто масив ключів. Частковий збіг ключів використовується за замовчуванням:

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

Встановіть `ssr: { enabled: true, dehydrateTimeout? }` у конфігурації клієнта для режиму SSR. `useHydration()` надає прапорець гідратації для компонентів, яким потрібно уникати розбіжності гідратації під час першого рендеру. `<NetronProvider>` також захищає гідратацію `dehydratedState` від змін області видимості запитів, що відбуваються між початковим рендером і виконанням ефекту, щоб застарілі SSR-дані не застосовувалися після скидання автентифікації чи області видимості.

## Керування станом {#state-management}

`netron-react` **не** постачає бібліотеку загального призначення для керування станом. (Раніший неекспортований модуль атомів `state/` було видалено — підшляху `@omnitron-dev/netron-react/state` не існує.) Для локального стану інтерфейсу використовуйте власні примітиви React; для сховищ рівня застосунку надавайте перевагу `createPrismStore` / `createPersistedStore` з `@omnitron-dev/prism/state` (персистентність з урахуванням версій). Серверний стан належить кешу запитів, а не окремому сховищу.

## Інструменти розробника {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Підготовлено каркас, ще не рендериться.** `NetronDevtools` наразі є заглушкою, яка рендерить `null` (повноцінна реалізація панелі ще в роботі). Підшлях `/devtools` також експортує допоміжні функції логування (`setLogger`, `getLogger`, `setLogLevel`, `log`) та тип `DevToolsConfig`. Поки що не покладайтеся на візуальну панель інструментів розробника.

## Тестування {#testing}

`@omnitron-dev/netron-react/test` постачає тестовий провайдер у пам'яті та допоміжні функції для моків (без реального WebSocket / fetch):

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

`TestNetronProvider` приймає `testConfig` (із якого створює клієнт) або `client`, який ви створили самостійно за допомогою `createTestClient` — пропса `services` немає. Моки зіставляються за парою `service.method` і відповідають **статичним** значенням `response` або викинутою помилкою `error`; `delay` задається на окремий мок, а `defaultDelay` є резервним значенням. Форми функції на окремий виклик немає, тому мок, відповідь якого має залежати від аргументів, варто реалізувати в клієнті, зібраному вручну, а не тут.

`createMockService<T>(implementations)` — це окремий інструмент, який приймає **один** аргумент: об'єкт із реалізаціями методів, які можуть бути динамічними. Він повертає звичайний об'єкт-заглушку для впровадження туди, де очікується екземпляр сервісу; він нічого не реєструє в провайдері.

Для хуків `createWrapper(client?, testConfig?)` повертає обгортку `renderHook` навколо того самого провайдера.

Також експортуються: `createTestClient`, допоміжні функції запитів `waitForQuery` / `createQueryKey`, допоміжні функції перевірок `expectLoading` / `expectSuccess` / `expectError` та утиліти таймерів `advanceTimersAndFlush` / `nextTick`.

## Підшляхи {#subpaths}

Пакет надає саме такі точки входу:

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Кореневий — клієнт, провайдер, усі хуки (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, класи кешу (`QueryCapacityError`, `QueryLimits`), мультибекенд, контекстні хуки |
| `@omnitron-dev/netron-react/hooks` | Ізольовані хуки (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, утиліти для ключів |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, захисні компоненти (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) + допоміжні утиліти журналювання |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, утиліти для тестування |

`NetronReactClient`, `MultiBackendProvider`, хуки мультибекенду та `useService` містяться в **кореневій** точці входу — підшляхів `/core`, `/service`, `/multi-backend` або `/state` немає.

## Найкращі практики {#best-practices}

- **Віддавайте перевагу `useService` замість низькорівневого `useQuery`.** Типи виводяться з інтерфейсу, тож рефакторинг залишається безпечним.
- **Один клієнт на бекенд.** Ставтеся до клієнтів як до довгоживучих синглтонів — повторне створення під час рендерингу знищує кеш і з'єднання.
- **Інвалідуйте за найширшим доцільним фільтром.** Мутації, які впливають на кілька подань, мають викликати `invalidateQueries({ queryKey })` за найширшим спільним префіксом.
- **Використовуйте `select` для виокремлення зрізів.** Це зменшує кількість повторних рендерингів, коли змінюється лише частина `data`.
- **`keepPreviousData`** для пагінації та фільтрації, щоб інтерфейс не блимав порожнім станом під час зміни ключів.
- **Оптимістичні оновлення** для швидкого відгуку; відкочуйте зміни в `onError` та інвалідуйте в `onSettled`.
- **`enabled: false`** для умовних запитів — це краще за ранній вихід із компонента (зберігає кеш і порядок виклику хуків).

## Антипатерни {#anti-patterns}

- **Виклик `useQuery` усередині циклів або умовних операторів.** Правила хуків React — для динамічного набору використовуйте `useQueries`.
- **Збереження результатів запиту в локальному стані компонента.** Це нівелює спільне використання кешу; натомість читайте дані безпосередньо з кешу.
- **Спроба використати хук `useSuspenseQuery`.** Такого хука не існує — передайте `suspense: true` до `useQuery`.
- **Передання голого масиву ключів у `invalidateQueries`.** Метод приймає об'єкт `QueryFilters`: `{ queryKey: [...] }`.
- **Власні повторні спроби поверх повторних спроб провайдера.** Подвійні повтори підсилюють навантаження у разі збоїв.
- **Монтування `<MultiBackendProvider>` на кожному маршруті.** Це стан рівня всього застосунку — монтуйте його один раз у корені.
- **Опитування замість `useSubscription`**, коли сервер надсилає події. Підписки економічніші та забезпечують швидший відгук.

## Дивіться також {#see-also}

- [netron-browser](./browser.md) — базовий транспорт
- [Кешування](./caching.md) — внутрішня будова кешу та інвалідація
- [SSR](./ssr.md) — серверний рендеринг і гідратація
- [Тестування](./testing.md) — тестовий провайдер і моки
- [Мультибекенд](./multi-backend.md) — маршрутизація між кількома серверами
- [Prism](../prism/index.md) — компоненти інтерфейсу, які працюють у парі з цими хуками
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
