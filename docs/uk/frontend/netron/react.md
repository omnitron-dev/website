---
sidebar_position: 4
id: "uk/frontend/netron/react"
slug: "/uk/docs/frontend/netron/react"
title: "netron-react для React"
description: "Прив’язки React промислового рівня для Netron RPC — типізовані хуки, підтримка кількох бекендів, автентифікація."
locale: "uk"
canonicalId: "frontend/netron/react"
canonicalSha256: "93eed083fb133c35"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` — це **опціональний рівень React** поверх [netron-browser](./browser.md). Він надає прив’язки для React 18+ / 19: типізовані хуки для запитів, мутацій, підписок і нескінченних запитів; кеш запитів і мутацій; підтримку кількох бекендів; систему автентифікації з гардами маршрутів; а також заготовку для devtools.

> **Встановлюйте лише якщо ваш фронтенд використовує React.** Для Vue / Svelte / Solid / Angular / Lit / чистого JS — використовуйте [`netron-browser`](./browser.md) напряму та обгортайте виклики в реактивні примітиви вашого фреймворку.
>
> **Не плутайте із серверним Netron** у `@omnitron-dev/titan/netron` — це частина фреймворку Titan. Цей пакет взаємодіє із сервером через `netron-browser`.

У застосунку з React Server Components створюйте клієнт Netron усередині клієнтського компонента, який рендерить провайдер. Кореневий вхід, хуки, автентифікація та тестові точки входу React зберігають клієнтську директиву в опублікованому пакеті. Серверний код може напряму імпортувати `@omnitron-dev/netron-react/cache`, а споживачі CommonJS отримують ті самі експорти `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`, `isRetryableError`), що й споживачі ESM.

Перевірено на основі `packages/netron-react/src/` (рівень даних має паритет у всіх трьох хуках запитів; без зовнішніх залежностей для отримання даних).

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

`new NetronReactClient(config)` і фабрика `createNetronClient(config)` повертають той самий React-клієнт. Використовуйте `'websocket'` для кінцевої точки зі слухачем Netron WebSocket. Доступне лише для React значення за замовчуванням `'auto'` ініціалізує HTTP на сервері. У браузері воно має завершити WebSocket-рукостискання перед ініціалізацією HTTP. Дивіться [вибір транспорту](./transports.md#react-transport-selection).

> Назви полів конфігурації точні: це `cacheTime` (а не `gcTime`), а `retry` приймає звичайне число **або** об’єкт `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — поля `maxAttempts` немає. `defaults` — це плоский об’єкт, а не `{ queryOptions: … }`.

## Огляд хуків {#hooks-at-a-glance}

| Хук | Форма | Призначення |
| ---- | ---- | ------- |
| `useQuery` | окремий або через проксі | Кешоване отримання даних із методу сервісу |
| `useSensitiveQuery` | окремий | Приватне читання в межах відвідування, яке відкликається при `pagehide`/hidden/blur, виключається з SSR/дегідратації та дедуплікує відновлення |
| `useMutation` | окремий або через проксі | Виклик мутації з інвалідацією та оптимістичними оновленнями |
| `useInfiniteQuery` | окремий | Запити з пагінацією або на основі курсора |
| `useQueries` | окремий | Паралельні запити — багато одразу, опціональний `combine` |
| `useSubscription` | окремий | Підписка на події в реальному часі, синхронізована зі станом React |
| `useService` | — | Типізований проксі сервісу з методами `.call` / `.useQuery` / `.useMutation` для кожного методу |
| `createServiceHook` | — | `useService`, карований назвою сервісу |

А також хуки контексту:

| Хук | Призначення |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ до необробленого клієнта з контексту |
| `useNetronConnection` | Реактивний стан з’єднання |
| `useDefaults` | Читання значень за замовчуванням на рівні провайдера |
| `useHydration` | Стан SSR-гідратації |

> **Проксі vs. окремі хуки.** Проксі `useService` надає `.call`, `.useQuery` та `.useMutation` для кожного методу. `useInfiniteQuery`, `useQueries` і `useSubscription` є **окремими хуками** — це не методи проксі. Викликайте їх напряму й формуйте `queryKey` / `queryFn` (або `event`) самостійно.

## `useQuery` — основна робоча конячка {#usequery--the-workhorse}

Через типізований проксі (рекомендовано — передайте масив позиційних аргументів; опції не містять `queryKey`/`queryFn`, оскільки проксі підставляє їх автоматично):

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

Окрема форма — передавайте `queryKey` + `queryFn` самостійно:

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

- `lastReadRevision` починається з `0` і монотонно зростає на одиницю за кожне прийняте читання кешу в усіх спостерігачах (навіть коли корисні навантаження або часові мітки збігаються).
- `isReadConfirmed` дорівнює `true` лише тоді, коли відображене значення надійшло з прийнятого читання для поточного ключа: воно залишається `true` під час фонового оновлення до першої помилки та негайно скидається при затримці перед повторною спробою (`onBackoff`), локальних записах у кеш (`set`/`update`), `invalidate`, помилках, помилках вибірки, `initialData`/`placeholderData`/`keepPreviousData`, гідратованих SSR-знімках або додаванні сторінки до інвалідованого нескінченного запиту.
- **Пасивні вимкнені спостерігачі (`QueryObserverOptions`):** `useQuery` та `useQueries` допускають `{ queryKey, enabled: false }` **без** `queryFn`, щоб спостерігати за спільним ключем без запуску RPC-роботи (`refetch()` без `queryFn` повертає поточний зафіксований знімок).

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

`RetryConfig` (коли `retry` є об’єктом):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Кількість повторних спроб за замовчуванням становить 3 і жорстко обмежена значенням `MAX_RETRIES = 10`. Повторні спроби припиняються негайно при неповторюваних помилках (`retryable === false`, включно з `QueryCapacityError`), помилках переривання/скасування, збоях автентифікації або неповторюваних HTTP-статусах (крім `ErrorCode.TOO_EARLY` і повторюваних кодів). Коли сервер повертає вікно повтору (`retryAfterMs` або `details.retryAfter`), `fetchWithRetry` використовує `retryDelayFloorMs(err)` із `@omnitron-dev/netron-protocol`, щоб дотримуватися більшого значення між затримкою backoff і серверним вікном, і негайно відхиляє запит, якщо необхідне очікування перевищує `maxDelay` або ліміт таймера (`2_147_483_647` мс). Інтервальне опитування використовує один спільний `setInterval` на `(cache, delay, queryKey)` між змонтованими спостерігачами, пропускає тіки, поки `fetchStatus === 'fetching'` (включно із читаннями в черзі та очікуванням затримки backoff), і призупиняється в прихованих вкладках, якщо не встановлено `refetchIntervalInBackground: true`.

### Ключ кешу {#cache-key}

У формі проксі ключ має вигляд `[service, method, ...args]`. Два компоненти, які викликають той самий запит, спільно використовують дані; одна інвалідація оновлює обидва. В окремій формі ви передаєте `queryKey` напряму.

### `keepPreviousData` {#keeppreviousdata}

Коли `queryKey` змінюється (пагінація, фільтрація, перемикання вибору), продовжуйте показувати дані попереднього ключа, поки завантажується новий, замість очищення інтерфейсу до стану завантаження. Перенесений рендер позначається прапорцем `isPreviousData: true`:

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

`isPreviousData` повертається до `false`, щойно новий ключ завершується успішно, а `previousDataRef` зв’язує `{ key, data, dataUpdatedAt }` разом, щоб застарілі дані негайно відкликалися при помилці ключа, зміні клієнта або видаленні з кешу. Підтримується в `useQuery`, `useInfiniteQuery` і для кожного запиту в `useQueries`. Вимикайте `keepPreviousData` при перетині меж облікового запису або прав доступу, щоб знімок попереднього принципала не відображався під час завантаження неавторизованого представлення (див. [Кешування — межі облікового запису та прав доступу](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — приватні читання в межах відвідування {#usesensitivequery}

Використовуйте `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)` (експортується з `@omnitron-dev/netron-react` і `@omnitron-dev/netron-react/hooks`, а також реекспортується як `useNetronSensitiveQuery` із `@omnitron-dev/prism/netron`) під час відображення облікових даних, кодів відновлення, балансів гаманця чи інших конфіденційних записів, які не повинні залишатися в пам’яті між прихованими вкладками, навігацією або змінами доступу:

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

`SensitiveQueryOptions` приймає `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`, а також `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (за замовчуванням `false`) і `visitKey?: string | number`. Автоматичні повторні спроби (`retry: false`), опитування, `placeholderData`, `initialData`, `keepPreviousData`, `refetchOnWindowFocus` та `refetchOnReconnect` навмисно вилучені:

- **Бар’єри SSR та видимості:** Повертає стан очікування (idle) під час SSR, коли вимкнено, або коли вкладка прихована/розфокусована (автоматично виключається з `QueryCache.dehydrate()`). При `pagehide`, прихованому `visibilitychange` або `blur` (коли `clearOnWindowBlur: true`, включно з примусовим відстеженням пропущеного blur через `document.hasFocus()`), хук синхронно відкликає дані через `flushSync`, видаляє свої приватні записи кешу та перериває активні читання. Бар’єр `pagehide` зберігається між розмонтуваннями спостерігачів і новими відвідуваннями до настання `pageshow`.
- **Ізоляція відвідувань і кешу:** Зберігає записи в приватних просторах імен кешу, прив’язаних за політикою, поколінням і `visitKey`, ізольованих від звичайних записів `useQuery` із тим самим публічним `queryKey`, і ніколи не заповнюється при монтуванні від читача, що завершує роботу. Публічні `remove`, `invalidate`, `cancelAll` та відкликання при 401/403 усе одно охоплюють усі активні конфіденційні варіанти, що відповідають цьому публічному `queryKey`.
- **Дедупліковане відновлення та `refetch()`:** Повернення через `pageshow` / visible / focus запускає одне спільне свіже читання на кеш, політику, відвідування та ключ незалежно від `staleTime`. Виклик `refetch()` синхронно відкликає поточний приватний результат у всіх спільних спостерігачах і перериває будь-яке попереднє читання перед повторним отриманням (невдале оновлення скидає `data` в `undefined`). Після останнього розмонтування завершені результати протухають негайно, тоді як запити в процесі виконання утримують одну мікротаску для повторного підключення в React StrictMode.

## `useMutation` — для записів {#usemutation--for-writes}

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
| `mutate(variables)` | Мутація без очікування результату (fire-and-forget) |
| `mutateAsync(variables)` | Повертає `Promise` із результатом |
| `isLoading` | Зараз виконується (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Прапорці стану |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, помилка, останні змінні |
| `context` | Значення, повернене з `onMutate` |
| `reset()` | Скинути статус назад у стан очікування (`idle`) |

Опції: `mutationFn` (лише для окремої форми), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` та `invalidateQueries: QueryKey[]` (інвалідуються при успіху).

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

## `useSubscription` — живі дані {#usesubscription--live-data}

`useSubscription` — це **окремий, заснований на подіях** хук (він не є методом проксі сервісу). Він використовує нативні мережеві задачі Netron (`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, вхідну `CORE_TASK_EMIT`) при першому підключенні та повторному підключенні, працює як під `<NetronProvider>` (не передавайте `backend`), так і під `<MultiBackendProvider>` (передайте `backend` із назвою WebSocket-бекенду), і доставляє аргументи серверного `emit` у вигляді кортежу:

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

`SubscriptionResult`: `data` (останній елемент), `history` (отримані елементи, обмежено до 100), `isConnected`, `isSubscribed`, `status` (`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`), `generation` (монотонний лічильник на з’єднання), `gap` (лічильник пропущених подій), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Опції: `event` (обов’язкова), `backend` (обов’язкова під `MultiBackendProvider`, заборонена під `NetronProvider`), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`, `onDisconnect`.

`isSubscribed` і `onConnect` спрацьовують **лише після відповіді сервера `accepted`** (`null`/`undefined` або `{ success: true }`): віддалена відмова встановлює `status: 'refused'`, тоді як помилка транспорту/таймауту або некоректне корисне навантаження встановлює `'unconfirmed'`. Виклик `resubscribe()` за потреби повторює відхилену або непідтверджену підписку, а відписка скасовує буферизовані оновлення хука. Завершіть авторитетне читання для поточного бекенду, події, області доступу, `generation` та `gap`, перш ніж призупиняти резервне HTTP-опитування.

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`),
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` /
`hasPreviousPage`, `isFetching` / `isFetchingNextPage` /
`isFetchingPreviousPage`, `status`, `isLoading` / `isError` /
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Опції також приймають
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, а також `suspense`,
`useErrorBoundary` та `keepPreviousData` (з тією ж семантикою, що й у
`useQuery`).

> Типи для нескінченних запитів (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) експортуються з кореня пакета.

## `useQueries` — паралельні читання {#usequeries--parallel-reads}

Автономний хук. Кожен елемент — це **повна конфігурація запиту** (`queryKey`
+ `queryFn`, а також будь-які параметри конкретного запиту), а не структура
формату `{ service, method, args }`. Необов'язкова функція `combine`
зводить результати до довільного значення:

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

Із `combine`:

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
`QueryResult`, включно з `isPreviousData`, `lastReadRevision` та
`isReadConfirmed`, і з підтримкою пасивних записів `{ queryKey, enabled: false }`
без `queryFn`); усі запити виконуються
паралельно. `suspense`, `useErrorBoundary` та `keepPreviousData`
застосовуються **для кожного запиту окремо**.

## Suspense та error boundaries {#suspense--error-boundaries}

Хука `useSuspenseQuery` **немає**. Suspense — це **опція**
наявних хуків: `suspense: true` змушує хук викидати
незавершений запит, щоб найближча межа `<Suspense>` показувала свій
запасний інтерфейс (fallback), доки дані не завантажаться:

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

`useErrorBoundary` повторно викидає помилку запиту до найближчої
межі помилок React (error boundary) замість того, щоб повертати її в `error`.
Вона приймає булеве значення або предикат `(error) => boolean` для вибіркової
ескалації:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

І `suspense`, і `useErrorBoundary` підтримуються в `useQuery`,
`useInfiniteQuery` та для окремих запитів у `useQueries`. (Коли `suspense`
увімкнено, помилки запитів автоматично ескалюються до межі помилок.)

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
генерації коду чи розбіжностей у структурі даних. (`useInfiniteQuery`, `useQueries` та
`useSubscription` є автономними — дивіться відповідні розділи.)

### Власний хук сервісу {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` — це `useService`, каррований
із назвою сервісу; це зручно, коли багато компонентів звертаються до одного й того ж
сервісу.

## Автентифікація {#authentication}

`@omnitron-dev/netron-react/auth` надає контекст автентифікації та захисники
маршрутів. Налаштуйте провайдер за допомогою блока `config` та обробника
`onLogin`, який виконує фактичний вхід (наприклад, запускаючи
ваш core-task автентифікації Netron) і повертає `AuthResult`:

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
`useAuthRequired` — це зручні селектори.) `AuthProvider` слухає події
`cross-tab-sync` від `AuthenticationClient` і витягує `user.roles`
та `user.permissions` безпосередньо з `AuthContext.roles` / `permissions`.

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

Експортовані захисники: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Підтримка кількох бекендів {#multi-backend-support}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, одним для
ідентифікації, іншим для медіа та ще одним для аналітики — використовуйте
`createMultiBackendClient` (із **netron-browser**) +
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
`shared` (таймаут / заголовки / автентифікація, що застосовуються до всіх бекендів);
`routing` підтримує `patterns` та явні мапи `services`.

### Хуки з підтримкою кількох бекендів {#backend-aware-hooks}

| Хук | Призначення |
| --- | ----------- |
| `useBackend(name)` | Отримати типізований клієнт бекенду за назвою |
| `useBackendConnectionState(name)` | Стан з'єднання для конкретного бекенду |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенду |
| `useBackendQuery(backend, query)` | Запит до конкретного бекенду |
| `useBackendMutation(backend, mutation)` | Мутація до конкретного бекенду |
| `useAllBackendsConnected()` | `true` тоді й лише тоді, коли підключені всі бекенди |
| `useAnyBackendConnected()` | `true` тоді й лише тоді, коли підключений хоча б один бекенд |

### Компоненти з підтримкою стану бекенду {#backend-aware-components}

Дивіться [рендеринг із урахуванням стану з'єднання](./multi-backend.md#connection-aware-rendering), щоб переглянути робочий приклад з одним іменованим бекендом, групою обов'язкових бекендів і резервною парою (failover pair).

## Рендеринг із урахуванням стану з'єднання (один бекенд) {#connection-aware-rendering-single-backend}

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

**Клієнт** надає загальні операції над кешем;
`QueryCache` (через `client.getQueryCache()`) надає читання й запис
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
| `invalidateQueries(filters?)` | Позначає відповідні запити як застарілі; підписані компоненти виконують повторне завантаження |
| `removeQueries(filters?)` | Видаляє відповідні запити з кешу |
| `cancelQueries(filters?)` | Перериває відповідні активні запити |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Прогріває кеш без рендерингу (дедуплікується з активними запитами; пропускається, коли черга читання заповнена) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Очищує кеші запитів і мутацій та збільшує ревізію області видимості, щоб `<NetronProvider>` повторно змонтував спостерігачів без перепідключення |
| `clear()` | Видаляє все |
| `getQueryCache()` / `getMutationCache()` | Базові кеші (`getQueryCache().getReadStats()` повертає агреговані лічильники допуску читань) |
| `getQueryState(queryKey)` | Зчитує повний стан запиту |
| `dehydrate()` / `hydrate(state)` | SSR (дивіться нижче) |

Методи `QueryCache` (для прямого читання/запису в `onMutate`):

| Метод | Дія |
| ----- | --- |
| `get(queryKey)` | Зчитує кешовані дані без підписки |
| `set(queryKey, data, staleTime?)` | Записує в кеш |
| `invalidate(queryKey)` | Позначає один ключ як застарілий |
| `remove(queryKey)` | Видаляє один ключ |
| `findAll(filters?)` | Повертає список відповідних запитів |
| `cancelAll(filters?)` | Перериває відповідні активні запити |
| `subscribe(queryKey, observer, cacheTime?)` | Низькорівнева підписка на зміни |

Фільтри задаються об'єктом `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — а **не** простим масивом
ключів. Частковий збіг ключів увімкнено за замовчуванням:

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

Установіть `ssr: { enabled: true, dehydrateTimeout? }` у конфігурації
клієнта для режиму SSR. `useHydration()` надає прапорець гідратації
для компонентів, які мають уникати розбіжностей гідратації під час першого
рендеру. `<NetronProvider>` також захищає гідратацію `dehydratedState` від
змін області видимості запитів, що відбуваються між початковим рендером і виконанням ефекту,
тож застарілі SSR-дані не застосовуються після скидання автентифікації або області видимості.

## Керування станом {#state-management}

`netron-react` **не** постачає бібліотеки керування станом загального призначення.
(Попередній неекспортований модуль атомів `state/` було видалено —
підшляху `@omnitron-dev/netron-react/state` не існує.) Для локального стану інтерфейсу
використовуйте власні примітиви React; для сховищ рівня застосунку віддавайте перевагу
`createPrismStore` / `createPersistedStore` з Prism із пакета
`@omnitron-dev/prism/state` (з урахуванням версій для збереження). Серверний стан
належить до кешу запитів, а не до окремого сховища.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Каркас створено, але ще не рендериться.** `NetronDevtools` наразі
> є заглушкою, яка рендерить `null` (повноцінна реалізація панелі
> очікується). Підшлях `/devtools` також експортує допоміжні засоби
> логування (`setLogger`, `getLogger`, `setLogLevel`, `log`) та тип
> `DevToolsConfig`. Поки що не покладайтеся на візуальну панель
> інструментів розробника.

## Тестування {#testing}

`@omnitron-dev/netron-react/test` постачає тестовий провайдер у пам'яті
та допоміжні засоби для моків (без реального WebSocket / fetch):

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

`TestNetronProvider` приймає `testConfig` (з якого будує
клієнта) або `client`, який ви створили самостійно через
`createTestClient` — пропса `services` немає. Моки
зіставляються за парою `service.method` і відповідають **статичним**
`response` або викинутою `error`; `delay` задається для окремого моку,
а `defaultDelay` є резервним значенням. Варіанту з функцією для кожного виклику немає,
тому мок, відповідь якого має залежати від аргументів, слід реалізувати в
клієнті, зібраному вручну, а не тут.

`createMockService<T>(implementations)` — це окремий інструмент, який
приймає **один** аргумент: об'єкт із реалізаціями методів,
які можуть бути динамічними. Він повертає звичайний стаб-об'єкт для передачі
туди, де очікується екземпляр сервісу; він нічого не реєструє
в провайдері.

Для хуків `createWrapper(client?, testConfig?)` повертає обгортку для
`renderHook` навколо того самого провайдера.

Також експортуються: `createTestClient`, допоміжні функції для запитів
`waitForQuery` / `createQueryKey`, хелпери перевірок
`expectLoading` / `expectSuccess` / `expectError` та утиліти
таймерів `advanceTimersAndFlush` / `nextTick`.

## Підшляхи {#subpaths}

Пакет надає точно такі точки входу:

| Підшлях | Вміст |
| ------- | ----- |
| `@omnitron-dev/netron-react` | Корінь — клієнт, провайдер, усі хуки (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, класи кешу (`QueryCapacityError`, `QueryLimits`), підтримка кількох бекендів, контекстні хуки |
| `@omnitron-dev/netron-react/hooks` | Ізольовані хуки (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, утиліти ключів |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, захисники (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) + допоміжні засоби логування |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, тестові утиліти |

`NetronReactClient`, `MultiBackendProvider`, хуки для кількох бекендів
та `useService` знаходяться в **кореневій** точці входу — підшляхів
`/core`, `/service`, `/multi-backend` чи `/state` не існує.

## Найкращі практики {#best-practices}

- **Віддавайте перевагу `useService` замість базового `useQuery`.** Типи надходять з
  інтерфейсу, а рефакторинг залишається безпечним.
- **Один клієнт на бекенд.** Ставтеся до них як до довгоживучих синглтонів —
  повторне створення під час рендеру знищує кеш і з'єднання.
- **Виконуйте інвалідацію з найширшим доцільним фільтром.** Мутації, що
  впливають на кілька представлень, повинні викликати `invalidateQueries({ queryKey })`
  за найширшим спільним префіксом.
- **Використовуйте `select` для вибору зрізів даних.** Це зменшує кількість повторних рендерів, коли
  змінюється лише частина `data`.
- **`keepPreviousData`** для пагінації та фільтрації, щоб інтерфейс не
  блимав порожнечею між перемиканням ключів.
- **Оптимістичні оновлення** для швидкого відгуку; відкочуйте зміни в
  `onError`; виконуйте інвалідацію в `onSettled`.
- **`enabled: false`** для умовних запитів — це краще за
  ранній вихід із компонента (зберігає кеш і порядок виклику хуків).

## Антипатерни {#anti-patterns}

- **Виклик `useQuery` усередині циклів або умовних операторів.** Правила хуків
  React — використовуйте `useQueries` для динамічного набору запитів.
- **Зберігання результатів запитів у стані компонента.** Це нівелює спільне
  використання кешу; натомість читайте дані з кешу.
- **Спроба використати хук `useSuspenseQuery`.** Його не існує —
  передайте `suspense: true` у `useQuery`.
- **Передавання голого масиву ключів у `invalidateQueries`.** Метод приймає
  об'єкт `QueryFilters`: `{ queryKey: [...] }`.
- **Власні повторні спроби поверх повторних спроб провайдера.** Подвійні повтори
  підсилюють навантаження у разі збою.
- **Монтування `<MultiBackendProvider>` для кожного маршруту.** Це стан рівня
  застосунку — монтуйте його один раз у корені.
- **Опитування (polling) замість `useSubscription`**, коли сервер надсилає
  подію. Підписки дешевші й реагують швидше.

## Дивіться також {#see-also}

- [netron-browser](./browser.md) — базовий транспорт
- [Кешування](./caching.md) — внутрішній устрій кешу та інвалідація
- [SSR](./ssr.md) — серверний рендеринг та гідратація
- [Тестування](./testing.md) — тестовий провайдер та моки
- [Мультибекенд](./multi-backend.md) — маршрутизація між кількома серверами
- [Prism](../prism/index.md) — UI-компоненти, що працюють у парі з цими хуками
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
