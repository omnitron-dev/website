---
sidebar_position: 4
id: "uk/frontend/netron/react"
slug: "/uk/docs/frontend/netron/react"
title: "Бібліотека netron-react"
description: "React-прив'язки виробничого рівня для Netron RPC — типобезпечні хуки, підтримка кількох бекендів та автентифікація."
locale: "uk"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# Бібліотека netron-react {#netron-react}

`@omnitron-dev/netron-react` — це **необов'язковий шар для React** поверх
[netron-browser](./browser.md). Він надає прив'язки для React 18+ / 19:
типобезпечні хуки для запитів, мутацій, підписок і нескінченних запитів;
кеш запитів і мутацій; підтримку кількох бекендів; систему автентифікації
із захистом маршрутів; а також основу для інструментів розробника.

> **Встановлюйте лише в тому разі, якщо ваш фронтенд використовує React.** Для Vue / Svelte
> / Solid / Angular / Lit / звичайного JS використовуйте
> [`netron-browser`](./browser.md) напряму й обгортайте виклики в
> примітиви реактивності вашого фреймворку.
>
> **Не плутайте із серверним Netron** за адресою
> `@omnitron-dev/titan/netron` — це частина фреймворку Titan.
> Цей пакет взаємодіє із сервером через
> `netron-browser`.

У застосунку з React Server Components створюйте клієнт Netron усередині
клієнтського компонента, який рендерить провайдер. Коренева точка входу, хуки,
модулі автентифікації та тестування React зберігають клієнтську директиву в
опублікованому пакеті. Серверний код може імпортувати
`@omnitron-dev/netron-react/cache` напряму, а споживачі CommonJS отримують
ті самі експорти `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`,
`isRetryableError`), що й споживачі ESM.

Перевірено за `packages/netron-react/src/` (рівень даних має
паритет між усіма трьома хуками запитів; без зовнішніх залежностей
для отримання даних).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` є прямою залежністю `netron-react` (рекомендується явно встановлювати обидва пакети, якщо ви імпортуєте `AuthenticationClient` або допоміжні засоби транспорту напряму).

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
повертають той самий клієнт React. Використовуйте `'websocket'` для кінцевої точки
зі слухачем Netron WebSocket. Доступне лише в React значення за замовчуванням `'auto'`
ініціалізує HTTP на сервері. У браузері воно має завершити WebSocket-рукостискання
перед ініціалізацією HTTP. Див. [вибір транспорту](./transports.md#react-transport-selection).

> Назви полів конфігурації точні: це `cacheTime` (а не `gcTime`),
> а `retry` приймає звичайне число **або** об'єкт `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — поля `maxAttempts` не існує. `defaults` — це
> плоский об'єкт, а не `{ queryOptions: … }`.

## Огляд хуків {#hooks-at-a-glance}

| Хук | Форма | Призначення |
| ---- | ---- | ------- |
| `useQuery` | окремий або проксі | Кешоване отримання даних із методу сервісу |
| `useSensitiveQuery` | окремий | Приватне читання в межах візиту, що відкликається при `pagehide`/hidden/blur, виключається з SSR/дегідратації та дедуплікує відновлення |
| `useMutation` | окремий або проксі | Мутувальний виклик з інвалідацією + оптимістичними оновленнями |
| `useInfiniteQuery` | окремий | Запити з пагінацією / на основі курсора |
| `useQueries` | окремий | Паралельні запити — багато одночасно, опціональний `combine` |
| `useSubscription` | окремий | Підписка на події в реальному часі, синхронізована зі станом React |
| `useService` | — | Типізований проксі сервісу з методами `.call` / `.useQuery` / `.useMutation` для кожного методу |
| `createServiceHook` | — | `useService`, карований із назвою сервісу |

А також контекстні хуки:

| Хук | Призначення |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ до базового клієнта з контексту |
| `useNetronConnection` | Реактивний стан з'єднання |
| `useDefaults` | Читання значень за замовчуванням на рівні провайдера |
| `useHydration` | Стан SSR-гідратації |

> **Проксі чи окремі хуки.** Проксі `useService` надає
> `.call`, `.useQuery` та `.useMutation` для кожного методу.
> `useInfiniteQuery`, `useQueries` і `useSubscription` — це
> **окремі хуки**: вони не є методами проксі. Викликайте
> їх напряму та формуйте `queryKey` / `queryFn` (або `event`)
> самостійно.

## `useQuery` — основний робочий інструмент {#usequery--the-workhorse}

Через типізований проксі (рекомендовано — передайте масив позиційних
аргументів; в опціях не вказуються `queryKey`/`queryFn`, оскільки
їх надає проксі):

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

Окрема форма — передайте `queryKey` + `queryFn` самостійно:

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

`useQuery`, `useQueries`, `useInfiniteQuery` та `useSensitiveQuery` розширюють
`QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` починається з `0` і монотонно зростає один раз на кожне
  прийняте читання з кешу для всіх спостерігачів (навіть коли корисні дані або часові мітки однакові).
- `isReadConfirmed` має значення `true` лише тоді, коли відображене значення надійшло
  з прийнятого читання для поточного ключа: воно залишається `true` під час фонового
  оновлення до першої помилки та негайно скидається при затримці повторної спроби
  (`onBackoff`), локальному записі в кеш (`set`/`update`), `invalidate`, помилках,
  помилках вибору, `initialData`/`placeholderData`/`keepPreviousData`, гідратованих
  знімках SSR або додаванні сторінки до інвалідованого нескінченного запиту.
- **Пасивні вимкнені спостерігачі (`QueryObserverOptions`):** `useQuery` і
  `useQueries` допускають `{ queryKey, enabled: false }` **без** `queryFn`, щоб
  спостерігати за спільним ключем без надсилання RPC-запитів (`refetch()` без
  `queryFn` повертає поточний зафіксований знімок).

### Опції запиту {#query-options}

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

За замовчуванням кількість повторних спроб дорівнює 3 і жорстко обмежена значенням `MAX_RETRIES = 10`.
Повторні спроби негайно припиняються у разі неповторюваних помилок (`retryable === false`,
включно з `QueryCapacityError`), помилок переривання/скасування, збоїв автентифікації або
неповторюваних HTTP-статусів (окрім `ErrorCode.TOO_EARLY` та повторюваних
кодів). Коли сервер повертає вікно очікування (`retryAfterMs` або
`details.retryAfter`), `fetchWithRetry` використовує `retryDelayFloorMs(err)` із
`@omnitron-dev/netron-protocol`, щоб дотриматися більшого зі значень затримки backoff і
серверного вікна, і негайно відхиляє запит, якщо потрібне очікування перевищує
`maxDelay` або ліміт таймера (`2_147_483_647` мс). Інтервальне опитування спільно використовує один
`setInterval` на кожен `(cache, delay, queryKey)` між змонтованими спостерігачами, пропускає
тіки, доки `fetchStatus === 'fetching'` (включно з читаннями в черзі та очікуванням повторних
спроб backoff), і призупиняється у прихованих вкладках, якщо не встановлено
`refetchIntervalInBackground: true`.

### Ключ кешу {#cache-key}

У проксі-формі ключем є `[service, method, ...args]`. Два
компоненти, що викликають той самий запит, спільно використовують дані; одна інвалідація
оновлює обидва. В окремій формі ви передаєте `queryKey`
безпосередньо.

### `keepPreviousData` {#keeppreviousdata}

Коли `queryKey` змінюється (пагінація, фільтрація, перемикання
вибору), дані попереднього ключа продовжують відображатися, поки завантажуються
нові, замість переходу до порожнього стану завантаження. Такий
перенесений рендер позначається прапорцем `isPreviousData: true`:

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

`isPreviousData` повертається до `false`, щойно новий ключ завантажиться, а
`previousDataRef` зв'язує `{ key, data, dataUpdatedAt }` разом, щоб застарілі дані
негайно відкликалися при помилці ключа, зміні клієнта або видаленні з кешу.
Підтримується в `useQuery`, `useInfiniteQuery` та для окремих запитів у
`useQueries`. Вимикайте `keepPreviousData` при перетині меж облікового запису або
прав доступу, щоб знімок попереднього суб'єкта не відображався під час завантаження
неавторизованого подання (див. [Кешування — межі облікового запису та прав доступу](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — приватні читання в межах візиту {#usesensitivequery}

Використовуйте `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(експортується з `@omnitron-dev/netron-react` та `@omnitron-dev/netron-react/hooks`
і реекспортується як `useNetronSensitiveQuery` з `@omnitron-dev/prism/netron`),
коли відображаєте облікові дані, коди відновлення, баланси гаманців чи інші чутливі
записи, які не повинні залишатися в пам'яті при приховуванні вкладок, навігації або
зміні прав доступу:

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
а також `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (за замовчуванням
`false`) та `visitKey?: string | number`. Автоматичні повторні спроби (`retry: false`),
опитування, `placeholderData`, `initialData`, `keepPreviousData`,
`refetchOnWindowFocus` та `refetchOnReconnect` навмисно виключено:

- **Бар'єри SSR та видимості:** Повертає стан очікування (`idle`) під час SSR, у вимкненому стані або
  коли сторінка прихована чи втратила фокус (автоматично виключається з `QueryCache.dehydrate()`).
  При `pagehide`, прихованому `visibilitychange` або `blur` (коли
  `clearOnWindowBlur: true`, включно з примусовою перевіркою пропущеного `blur` через
  `document.hasFocus()`), хук синхронно відкликає дані через `flushSync`, видаляє
  свої приватні записи кешу та перериває активні читання. Бар'єр `pagehide`
  зберігається навіть після розмонтування спостерігачів та нових візитів до настання події `pageshow`.
- **Ізоляція візитів і кешу:** Зберігає записи у приватних просторах імен кешу з ключем
  на основі політики, покоління та `visitKey`, ізольованих від звичайних записів `useQuery`
  із тим самим публічним `queryKey`, і ніколи не заповнюється при монтуванні даними від
  читача, що завершує роботу. Публічні `remove`, `invalidate`, `cancelAll` та відкликання 401/403
  все одно досягають кожного активного чутливого варіанта, що відповідає цьому публічному
  `queryKey`.
- **Дедупліковане відновлення та `refetch()`:** Повернення через `pageshow` / видимість
  / фокус запускає одне спільне свіже читання на кеш, політику, візит і ключ
  незалежно від `staleTime`. Виклик `refetch()` синхронно відкликає поточний приватний
  результат у всіх спільних спостерігачів і перериває будь-яке попереднє читання перед
  повторним отриманням (невдале оновлення очищає `data` до `undefined`). При останньому розмонтуванні
  завершені результати втрачають чинність негайно, тоді як запити в процесі виконання зберігаються
  протягом однієї мікрозадачі для повторного підключення в React StrictMode.

## `useMutation` — для операцій запису {#usemutation--for-writes}

Через проксі (`mutationFn` надається автоматично;
аргументом `mutate` є кортеж аргументів методу `TArgs`):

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
      invite.mutate([new FormData(e.currentTarget).get('email') as string]);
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
| `isLoading` | Виконується зараз (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Прапорці стану |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, помилка, останні змінні |
| `context` | Значення, повернене з `onMutate` |
| `reset()` | Скинути статус назад у стан очікування (`idle`) |

Опції: `mutationFn` (лише для окремої форми), `mutationKey`, `onMutate`,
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
  onMutate: async ([newProfile]) => {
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

`useSubscription` — це **окремий хук на основі подій** (він не є методом на проксі сервісу). Він використовує нативні мережеві задачі Netron (`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, вхідну `CORE_TASK_EMIT`) під час першого підключення та повторного підключення, працює як під `<NetronProvider>` (не передавайте `backend`), так і під `<MultiBackendProvider>` (передайте `backend` із назвою WebSocket-бекенда), і доставляє аргументи серверного `emit` у вигляді кортежу:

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

`SubscriptionResult`: `data` (останній елемент), `history` (отримані елементи, обмежено 100 записами), `isConnected`, `isSubscribed`, `status` (`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`), `generation` (монотонний лічильник для кожного з'єднання), `gap` (лічильник пропущених подій), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Параметри: `event` (обов'язковий), `backend` (обов'язковий під `MultiBackendProvider`, заборонений під `NetronProvider`), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`, `onDisconnect`.

`isSubscribed` та `onConnect` спрацьовують **лише після відповіді сервера `accepted`** (`null`/`undefined` або `{ success: true }`): віддалена негативна відповідь встановлює `status: 'refused'`, тоді як помилка транспорту/тайм-ауту або невалідне корисне навантаження встановлює `'unconfirmed'`. Виклик `resubscribe()` на вимогу повторює спробу відхиленої або непідтвердженої підписки, а скасування підписки скасовує буферизовані оновлення хука. Завершіть авторитетне читання для поточного бекенда, події, області доступу, `generation` та `gap`, перш ніж призупиняти резервний HTTP-опитувальник (polling).

## `useInfiniteQuery` — пагінація {#useinfinitequery--pagination}

Окремий хук. Передайте `queryKey`, функцію `queryFn`, яка отримує типізований `pageParam`, `getNextPageParam` та `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Параметри також приймають `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`, а також `suspense`, `useErrorBoundary` та `keepPreviousData` (з такою самою семантикою, як і в `useQuery`).

> Типи для нескінченних запитів (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) експортуються з кореня пакета.

## `useQueries` — паралельні читання {#usequeries--parallel-reads}

Окремий хук. Кожен елемент — це **повна конфігурація запиту** (`queryKey` + `queryFn`, а також будь-які параметри конкретного запиту), а не структура `{ service, method, args }`. Необов'язкова функція `combine` зводить результати у власне значення:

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

Кожен елемент є `QueryObserverResult<T>` (та сама форма, що й `QueryResult`, включно з `isPreviousData`, `lastReadRevision` та `isReadConfirmed`, і підтримує пасивні записи `{ queryKey, enabled: false }` без `queryFn`); усі запити виконуються паралельно. `suspense`, `useErrorBoundary` та `keepPreviousData` враховуються **для кожного запиту окремо**.

## Suspense та межі помилок {#suspense--error-boundaries}

Хука `useSuspenseQuery` **не існує**. Suspense — це **параметр** наявних хуків: `suspense: true` змушує хук викидати активний запит на завантаження, щоб найближча межа `<Suspense>` показувала свій запасний інтерфейс (fallback), доки дані не будуть отримані:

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

`useErrorBoundary` повторно викидає помилку запиту до найближчої межі помилок React (error boundary) замість того, щоб повертати її в `error`. Він приймає булеве значення або предикат `(error) => boolean` для вибіркової ескалації:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

І `suspense`, і `useErrorBoundary` підтримуються в `useQuery`, `useInfiniteQuery` та для кожного запиту в `useQueries`. (Коли `suspense` увімкнено, помилки запитів ескалюються до межі помилок автоматично.)

## `useService` — типізований проксі {#useservice--typed-proxy}

Рекомендована точка входу. Повертає проксі, де кожен метод надає `.call`, `.useQuery` та `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Типи виводяться з імпортованого інтерфейсу — без синхронізації схем, без кодогенерації та без розбіжності структур даних. (`useInfiniteQuery`, `useQueries` та `useSubscription` є окремими хуками — дивіться відповідні розділи.)

### Власний хук сервісу {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` — це карирована версія `useService` із назвою сервісу, що зручно, коли багато компонентів звертаються до одного й того самого сервісу.

## Автентифікація {#authentication}

`@omnitron-dev/netron-react/auth` надає контекст автентифікації та захисні компоненти маршрутів. Створіть **один** спільний `AuthenticationClient` і передайте його як до `NetronReactClient({ auth: { client: auth } })`, так і до `<AuthProvider client={auth} ...>`, щоб вихідні RPC-виклики містили токен сесії, а `NetronReactClient` очищав кешовані запити під час входу, виходу або перемикання облікових записів (передавання `config={...}` без спільного `client` ізолює `AuthProvider` від `NetronReactClient`):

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

### Захисні компоненти {#guards}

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

Експортовані захисні компоненти: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Підтримка кількох бекендів {#multi-backend-support}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, одним для ідентифікації, іншим для медіа та ще одним для аналітики — використовуйте `createMultiBackendClient` (із **netron-browser**) + `MultiBackendProvider`:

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

`MultiBackendClientOptions` також приймає `defaultBackend` і блок `shared` (тайм-аут / заголовки / автентифікація, що застосовуються до всіх бекендів); `routing` підтримує `patterns` та явні мапи `services`.

### Хуки з прив'язкою до бекенда {#backend-aware-hooks}

| Хук | Призначення |
| ---- | ------- |
| `useBackend(name)` | Отримати типізований клієнт бекенда за назвою |
| `useBackendConnectionState(name)` | Стан підключення конкретного бекенда |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенда |
| `useBackendQuery(backend, query)` | Запит до конкретного бекенда |
| `useBackendMutation(backend, mutation)` | Мутація до конкретного бекенда |
| `useAllBackendsConnected()` | `true`, тоді й лише тоді, коли підключені всі бекенди |
| `useAnyBackendConnected()` | `true`, якщо підключений принаймні один бекенд |

### Компоненти з прив'язкою до бекенда {#backend-aware-components}

Дивіться [рендеринг із урахуванням з'єднання](./multi-backend.md#connection-aware-rendering), щоб переглянути робочий приклад із одним іменованим бекендом, групою обов'язкових бекендів та парою резервного перемикання (failover).

## Рендеринг із урахуванням з'єднання (один бекенд) {#connection-aware-rendering-single-backend}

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

**Клієнт** надає узагальнені операції над кешем, тоді як `QueryCache` (через `client.getQueryCache()`) надає читання та запис за конкретними ключами.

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

| Метод | Ефект |
| ------ | ------ |
| `invalidateQueries(filters?)` | Позначити відповідні запити як застарілі; підписані компоненти виконають повторний запит |
| `removeQueries(filters?)` | Видалити відповідні запити з кешу |
| `cancelQueries(filters?)` | Перервати активні відповідні запити |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Прогріти кеш без рендерингу (дедуплікує відносно активних запитів; пропускає, коли черга читання заповнена) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Очистити кеші запитів і мутацій та збільшити ревізію області, щоб `<NetronProvider>` перемонтував спостерігачів без повторного підключення |
| `clear()` | Видалити все |
| `getQueryCache()` / `getMutationCache()` | Базові кеші (`getQueryCache().getReadStats()` повертає зведені лічильники допуску читань) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Прочитати або функціонально оновити кешовані дані безпосередньо (з генерацією події `'queryUpdated'`) |
| `getQueryState(queryKey)` | Прочитати повний стан запиту |
| `dehydrate()` / `hydrate(state)` | SSR (дивіться нижче) |

Методи `QueryCache` (для прямого читання/запису в `onMutate`):

| Метод | Ефект |
| ------ | ------ |
| `get(queryKey)` | Прочитати кешовані дані без підписки |
| `set(queryKey, data, staleTime?)` | Записати в кеш |
| `invalidate(queryKey)` | Позначити один ключ як застарілий |
| `remove(queryKey)` | Видалити один ключ |
| `findAll(filters?)` | Отримати список відповідних запитів |
| `cancelAll(filters?)` | Перервати відповідні активні запити |
| `subscribe(queryKey, observer, cacheTime?)` | Низькорівнева підписка на зміни |

Фільтри є об'єктом `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — а **не** голим масивом ключів. Частковий збіг ключів використовується за замовчуванням:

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

`client.dehydrate()` та `client.hydrate(dehydratedState)` працюють напряму без додаткових прапорців SSR (`ssr.enabled` наразі не використовується, а `ssr.dehydrateTimeout` ще не реалізовано). Передайте `dehydratedState` до `<NetronProvider>`, щоб `useHydration()` надавав прапорець гідратації для компонентів, які мають уникати розбіжностей гідратації під час першого рендеру. `<NetronProvider>` також захищає гідратацію `dehydratedState` від змін області запитів (query-scope), що відбуваються між початковим рендером і виконанням ефекту, щоб застарілі дані SSR не застосовувалися після скидання автентифікації або області.

## Керування станом {#state-management}

`netron-react` **не** постачає бібліотеку загального призначення для керування станом. (Раніший неекспортований модуль атомів `state/` було видалено — підшляху `@omnitron-dev/netron-react/state` не існує.) Для локального стану інтерфейсу використовуйте власні примітиви React; для сховищ рівня застосунку віддавайте перевагу `createPrismStore` / `createPersistedStore` із `@omnitron-dev/prism/state` (зберігання з урахуванням версій). Серверний стан має зберігатися в кеші запитів, а не в окремому сховищі.

## Інструменти розробника (Devtools) {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Підготовлено каркас, але ще не рендериться.** `NetronDevtools` наразі є
> заглушкою, яка рендерить `null` (повноцінна реалізація панелі очікує
> на виконання). Підшлях `/devtools` також експортує допоміжні засоби
> логування (`setLogger`, `getLogger`, `setLogLevel`, `log`) і тип
> `DevToolsConfig`. Поки що не розраховуйте на візуальну панель devtools.

## Тестування {#testing}

`@omnitron-dev/netron-react/test` містить тестовий провайдер у пам'яті та допоміжні функції для моків (без реального WebSocket / fetch):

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

`TestNetronProvider` приймає `testConfig` (з якого будує клієнт) або `client`, який ви створили самостійно за допомогою `createTestClient` — пропса `services` не існує. Моки зіставляються за парою `service.method` і відповідають **статичним** `response` або викинутою `error`; `delay` задається для конкретного мока, а `defaultDelay` є резервним значенням. Функціональної форми для кожного виклику немає, тому мок, відповідь якого має залежати від аргументів, слід розміщувати у власноруч зібраному клієнті, а не тут.

`createMockService<T>(implementations)` — це окремий інструмент, який приймає **один** аргумент — об'єкт із реалізаціями методів, які можуть бути динамічними. Він повертає звичайний об'єкт-заглушку для підставлення там, де очікується екземпляр сервісу; він нічого не реєструє в провайдері.

Для хуків `createWrapper(client?, testConfig?)` повертає обгортку `renderHook` навколо того самого провайдера.

Також експортуються: `createTestClient`, допоміжні функції для запитів `waitForQuery` / `createQueryKey`, допоміжні функції для перевірок `expectLoading` / `expectSuccess` / `expectError` та утиліти таймерів `advanceTimersAndFlush` / `nextTick`.

## Підшляхи {#subpaths}

Пакет надає саме такі точки входу:

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Корінь — клієнт, провайдер, усі хуки (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, класи кешу (`QueryCapacityError`, `QueryLimits`), підтримка кількох бекендів, контекстні хуки |
| `@omnitron-dev/netron-react/hooks` | Хуки ізольовано (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, утиліти для ключів |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, охоронці (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) + допоміжні засоби логування |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, утиліти для тестування |

`NetronReactClient`, `MultiBackendProvider`, хуки для кількох бекендів і `useService` розміщено в **кореневій** точці входу — підшляхів `/core`, `/service`, `/multi-backend` чи `/state` немає.

## Найкращі практики {#best-practices}

- **Надавайте перевагу `useService` замість сирого `useQuery`.** Типи виводяться з інтерфейсу; рефакторинг безпечний.
- **Один клієнт на бекенд.** Ставтеся до них як до довгоживучих синглтонів — повторне створення під час рендеру знищує кеш і з'єднання.
- **Інвалідуйте за найширшим доцільним фільтром.** Мутації, що впливають на кілька представлень, мають викликати `invalidateQueries({ queryKey })` із найширшим спільним префіксом.
- **Використовуйте `select` для вилучення зрізів.** Це зменшує кількість повторних рендерів, коли змінюється лише частина `data`.
- **`keepPreviousData`** для пагінації чи фільтрації, щоб інтерфейс не блимав порожнім станом між зміною ключів.
- **Оптимістичні оновлення** для швидкого відгуку; відкочуйте зміни в `onError`; інвалідуйте в `onSettled`.
- **`enabled: false`** для умовних запитів — це краще за раннє повернення з компонента (зберігає кеш і порядок виклику хуків).

## Антипатерни {#anti-patterns}

- **Виклик `useQuery` усередині циклів або умовних блоків.** Це порушує правила хуків React — для динамічного набору використовуйте `useQueries`.
- **Збереження результатів запиту в стані компонента.** Це нівелює спільне використання кешу; натомість читайте дані з кешу.
- **Спроба використати хук `useSuspenseQuery`.** Його не існує — передайте `suspense: true` до `useQuery`.
- **Передавання голого масиву ключів у `invalidateQueries`.** Метод приймає об'єкт `QueryFilters`: `{ queryKey: [...] }`.
- **Власні повторні спроби поверх повторних спроб провайдера.** Подвійні повтори підсилюють навантаження під час збоїв.
- **Монтування `<MultiBackendProvider>` для кожного маршруту.** Це стан рівня застосунку — монтуйте його один раз у корені.
- **Опитування замість `useSubscription`**, коли сервер надсилає подію. Підписки дешевші та швидше реагують на зміни.

## Див. також {#see-also}

- [netron-browser](./browser.md) — базовий транспортний рівень
- [Кешування](./caching.md) — внутрішня будова кешу та інвалідація
- [SSR](./ssr.md) — серверний рендеринг і гідратація
- [Тестування](./testing.md) — тестовий провайдер і моки
- [Кілька бекендів](./multi-backend.md) — маршрутизація між кількома серверами
- [Prism](../prism/index.md) — UI-компоненти, що поєднуються з цими хуками
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
