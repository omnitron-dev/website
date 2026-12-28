---
sidebar_position: 4
id: "uk/frontend/netron/react"
slug: "/uk/docs/frontend/netron/react"
title: "Пакет netron-react"
description: "Надійні React-прив'язки промислового рівня для Netron RPC — типізовані хуки, підтримка кількох бекендів, автентифікація."
locale: "uk"
canonicalId: "frontend/netron/react"
canonicalSha256: "03f0acc9acf86184"
---

# Пакет netron-react {#netron-react}

`@omnitron-dev/netron-react` — це **опціональний шар для React** поверх [netron-browser](./browser.md). Він надає прив'язки для React 18+ / 19: типізовані хуки для запитів, мутацій, підписок і нескінченних запитів; кеш запитів і мутацій; підтримку кількох бекендів; систему автентифікації із захисниками маршрутів; а також базову інфраструктуру для інструментів розробника (devtools).

> **Встановлюйте цей пакет, лише якщо ваш фронтенд використовує React.** Для Vue / Svelte / Solid / Angular / Lit / чистого JS використовуйте [`netron-browser`](./browser.md) напряму та обгортайте виклики в примітиви реактивності вашого фреймворку.
>
> **Не плутайте із серверним Netron** у `@omnitron-dev/titan/netron` — це частина фреймворку Titan. Цей пакет взаємодіє із сервером через `netron-browser`.

У застосунку з React Server Components створюйте клієнт Netron усередині клієнтського компонента, який рендерить провайдер. Коренева точка входу, хуки, автентифікація та тестові точки входу для React зберігають клієнтську директиву в опублікованому пакеті. Серверний код може імпортувати `@omnitron-dev/netron-react/cache` напряму, а споживачі CommonJS отримують ті самі експорти `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`, `isRetryableError`), що й споживачі ESM.

Перевірено на відповідність коду в `packages/netron-react/src/` (шар даних узгоджений між усіма трьома хуками запитів; без зовнішніх залежностей для отримання даних).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` є одноранговою залежністю (peer dependency) — установіть обидва пакети.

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

`new NetronReactClient(config)` та фабрика `createNetronClient(config)` повертають один і той самий React-клієнт. Використовуйте `'websocket'` для кінцевої точки зі слухачем WebSocket у Netron. Значення за замовчуванням `'auto'` (доступне лише для React) на сервері ініціалізує HTTP. У браузері воно має завершити WebSocket-рукостискання перед ініціалізацією HTTP. Див. [вибір транспорту](./transports.md#react-transport-selection).

> Назви полів конфігурації є точними: це `cacheTime` (а не `gcTime`), а `retry` приймає звичайне число **або** об'єкт `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — поля `maxAttempts` не існує. `defaults` є пласким об'єктом, а не `{ queryOptions: … }`.

## Короткий огляд хуків {#hooks-at-a-glance}

| Хук | Форма | Призначення |
| --- | ----- | ----------- |
| `useQuery` | самостійний або проксі | Кешоване отримання даних із методу сервісу |
| `useMutation` | самостійний або проксі | Виклик мутації з інвалідацією та оптимістичними оновленнями |
| `useInfiniteQuery` | самостійний | Запити з пагінацією / на основі курсора |
| `useQueries` | самостійний | Паралельні запити — багато водночас, опціональний `combine` |
| `useSubscription` | самостійний | Підписка на події в реальному часі, синхронізована зі станом React |
| `useService` | — | Типізований проксі сервісу з `.call` / `.useQuery` / `.useMutation` для кожного методу |
| `createServiceHook` | — | `useService`, каррований назвою сервісу |

А також контекстні хуки:

| Хук | Призначення |
| --- | ----------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ до базового клієнта з контексту |
| `useNetronConnection` | Реактивний стан з'єднання |
| `useDefaults` | Читання налаштувань за замовчуванням на рівні провайдера |
| `useHydration` | Стан гідратації SSR |

> **Проксі чи самостійний виклик.** Проксі `useService` надає `.call`, `.useQuery` та `.useMutation` для кожного методу. `useInfiniteQuery`, `useQueries` і `useSubscription` — це **самостійні хуки**, а не методи на проксі. Викликайте їх напряму та самостійно формуйте `queryKey` / `queryFn` (або `event`).

## `useQuery` — основний інструмент {#usequery--the-workhorse}

Через типізований проксі (рекомендовано — передайте масив позиційних аргументів, у параметрах не потрібно вказувати `queryKey`/`queryFn`, оскільки їх підставляє проксі):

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

Самостійна форма — передайте `queryKey` + `queryFn` самостійно:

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

За замовчуванням виконуються 3 спроби повтору, а жорстке обмеження становить `MAX_RETRIES = 10`. Повторні спроби негайно припиняються при неповторюваних помилках (`retryable === false`, включно з `QueryCapacityError`), помилках переривання/скасування, збоях автентифікації або HTTP-статусах, що не підлягають повтору (окрім `ErrorCode.TOO_EARLY` та кодів, для яких дозволено повтор). Коли сервер повертає вікно очікування перед повтором (`retryAfterMs` або `details.retryAfter`), затримка перед повторною спробою обирає більше зі значень затримки backoff і серверного вікна та негайно відхиляє запит, якщо необхідне очікування перевищує `maxDelay` або ліміт таймера (`2_147_483_647` мс). Інтервальне опитування пропускає ключі, які вже завантажуються, і призупиняється у прихованих вкладках, якщо не задано `refetchIntervalInBackground: true`.

### Ключ кешу {#cache-key}

У формі проксі ключем є `[service, method, ...args]`. Два компоненти, що викликають однаковий запит, спільно використовують дані; одна інвалідація оновлює обидва. У самостійній формі ви передаєте `queryKey` безпосередньо.

### Опція `keepPreviousData` {#keeppreviousdata}

Коли `queryKey` змінюється (пагінація, фільтрація, перемикання вибору), продовжуйте показувати дані попереднього ключа під час завантаження нового, замість очищення інтерфейсу до стану завантаження. Перенесений рендер позначається прапорцем `isPreviousData: true`:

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

`isPreviousData` повертається до `false`, щойно новий ключ завантажиться. Підтримується в `useQuery`, `useInfiniteQuery` та для окремих запитів у `useQueries`. Вимикайте `keepPreviousData` при перетині меж облікових записів або прав доступу, щоб знімок попереднього суб'єкта не відображався під час завантаження неавторизованого подання (див. [Кешування — межі облікових записів і прав доступу](./caching.md#account-and-permission-boundaries)).

## `useMutation` — для операцій запису {#usemutation--for-writes}

Через проксі (`mutationFn` підставляється автоматично; аргументом `mutate` є аргумент методу):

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
| ---- | ----------- |
| `mutate(variables)` | Мутація за принципом «викликав і забув» (fire-and-forget) |
| `mutateAsync(variables)` | Повертає `Promise` із результатом |
| `isLoading` | Виконується зараз (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Прапорці статусу |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, помилка, останні передані змінні |
| `context` | Значення, повернуте з `onMutate` |
| `reset()` | Скинути статус назад у стан очікування (`idle`) |

Параметри: `mutationFn` (лише для самостійної форми), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` та `invalidateQueries: QueryKey[]` (інвалідуються у разі успіху).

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

`useSubscription` — це **самостійний хук на основі подій** (він не є методом на проксі сервісу). Підписуйтесь на іменовану серверну подію, що передається через WebSocket:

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

`SubscriptionResult`: `data` (останній елемент), `history` (отримані елементи, обмежені 100 записами), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Параметри: `event` (обов'язковий), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. Менеджер підписок React повторно реєструє події після перепідключення WebSocket. Відновлюйте пропущені події за курсором сервісу або зі свіжого знімка стану.

## `useInfiniteQuery` — пагінація {#useinfinitequery--pagination}

Самостійний хук. Передайте `queryKey`, функцію `queryFn`, яка отримує типізований `pageParam`, а також `getNextPageParam` та `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. У параметрах також підтримуються `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`, а також `suspense`, `useErrorBoundary` і `keepPreviousData` (з тією самою семантикою, що й у `useQuery`).

> Типи для нескінченних запитів (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) експортуються з кореня пакета.

## `useQueries` — паралельне читання {#usequeries--parallel-reads}

Самостійний хук. Кожен елемент є **повною конфігурацією запиту** (`queryKey` + `queryFn`, а також будь-які індивідуальні параметри запиту) — а не об'єктом формату `{ service, method, args }`. Опціональна функція `combine` згортає результати у довільне значення:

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

З функцією `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Кожен елемент є `QueryObserverResult<T>` (тієї самої структури, що й `QueryResult`, включно з `isPreviousData`); усі запити виконуються паралельно. Параметри `suspense`, `useErrorBoundary` та `keepPreviousData` враховуються **для кожного запиту окремо**.

## Suspense та межі помилок (error boundaries) {#suspense--error-boundaries}

Окремого хука `useSuspenseQuery` **немає**. Suspense — це **параметр** наявних хуків: `suspense: true` змушує хук викидати незавершений запит як проміс, щоб найближча межа `<Suspense>` показувала свій fallback, доки дані не завантажаться:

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

`useErrorBoundary` повторно викидає помилку запиту до найближчої межі помилок React (error boundary), замість того щоб повертати її в полі `error`. Параметр приймає булеве значення або предикат `(error) => boolean` для вибіркової ескалації:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

І `suspense`, і `useErrorBoundary` підтримуються в `useQuery`, `useInfiniteQuery` та для кожного запиту в `useQueries`. (Коли увімкнено `suspense`, помилки запитів автоматично передаються до межі помилок.)

## `useService` — типізований проксі {#useservice--typed-proxy}

Рекомендована точка входу. Повертає проксі, де кожен метод надає `.call`, `.useQuery` та `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Типи виводяться безпосередньо з імпортованого інтерфейсу — без синхронізації схем, кодогенерації чи розбіжностей структури. (`useInfiniteQuery`, `useQueries` і `useSubscription` є самостійними — див. відповідні розділи.)

### Власний хук сервісу {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` — це `useService`, каррований назвою сервісу; зручно, коли багато компонентів звертаються до одного й того самого сервісу.

## Автентифікація {#authentication}

`@omnitron-dev/netron-react/auth` надає контекст автентифікації та захисники маршрутів. Налаштуйте провайдер за допомогою блока `config` та обробника `onLogin`, який виконує фактичний вхід (наприклад, запускаючи ваше базове завдання автентифікації Netron) і повертає `AuthResult`:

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

`useAuth()` повертає `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated` та `useAuthRequired` — зручні селектори.) `AuthProvider` прослуховує події `cross-tab-sync` від `AuthenticationClient` і витягує `user.roles` та `user.permissions` безпосередньо з `AuthContext.roles` / `permissions`.

### Захисники (Guards) {#guards}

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

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, один для ідентифікації, інший для медіа, третій для аналітики — використовуйте `createMultiBackendClient` (з **netron-browser**) + `MultiBackendProvider`:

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

`MultiBackendClientOptions` також приймає `defaultBackend` і блок `shared` (таймаут / заголовки / автентифікація, що застосовуються до всіх бекендів); `routing` підтримує `patterns` та явні відображення `services`.

### Хуки для роботи з бекендами {#backend-aware-hooks}

| Хук | Призначення |
| --- | ----------- |
| `useBackend(name)` | Отримати типізований клієнт бекенда за назвою |
| `useBackendConnectionState(name)` | Стан з'єднання для конкретного бекенда |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенда |
| `useBackendQuery(backend, query)` | Запит до конкретного бекенда |
| `useBackendMutation(backend, mutation)` | Мутація на конкретному бекенді |
| `useAllBackendsConnected()` | `true`, лише якщо підключені всі бекенди |
| `useAnyBackendConnected()` | `true`, якщо підключений хоча б один бекенд |

### Компоненти з прив'язкою до бекендів {#backend-aware-components}

Див. [рендеринг з урахуванням стану з'єднання](./multi-backend.md#connection-aware-rendering), щоб переглянути робочий приклад з одним іменованим бекендом, групою обов'язкових бекендів і резервною парою (failover).

## Рендеринг з урахуванням з'єднання (один бекенд) {#connection-aware-rendering-single-backend}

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

**Клієнт** надає високорівневі операції з кешем;
`QueryCache` (через `client.getQueryCache()`) надає поключове
читання та запис.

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
| `cancelQueries(filters?)` | Перервати відповідні запити, що виконуються |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Попередньо наповнити кеш без рендерингу (дедуплікується з поточними запитами; пропускається, коли черга читання заповнена) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Очистити кеші запитів та мутацій і збільшити ревізію області видимості, щоб `<NetronProvider>` перемонтував спостерігачів без повторного підключення |
| `clear()` | Видалити все |
| `getQueryCache()` / `getMutationCache()` | Базові кеші (`getQueryCache().getReadStats()` повертає агреговані лічильники допуску на читання) |
| `getQueryState(queryKey)` | Прочитати повний стан запиту |
| `dehydrate()` / `hydrate(state)` | SSR (див. нижче) |

Методи `QueryCache` (для прямого читання/запису в `onMutate`):

| Метод | Ефект |
| ------ | ------ |
| `get(queryKey)` | Прочитати кешовані дані без підписки |
| `set(queryKey, data, staleTime?)` | Записати в кеш |
| `invalidate(queryKey)` | Позначити один ключ як застарілий |
| `remove(queryKey)` | Видалити один ключ |
| `findAll(filters?)` | Отримати список відповідних запитів |
| `cancelAll(filters?)` | Перервати відповідні запити, що виконуються |
| `subscribe(queryKey, observer, cacheTime?)` | Низькорівнева підписка на зміни |

Фільтри — це об'єкт `QueryFilters`: `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }`, а **не** просто масив
ключів. Частковий збіг ключів використовується за замовчуванням:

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

Установіть `ssr: { enabled: true, dehydrateTimeout? }` у конфігурації клієнта
для режиму SSR. `useHydration()` надає прапорець гідратації
для компонентів, яким потрібно уникати розбіжностей гідратації під час першого
рендерингу. `<NetronProvider>` також захищає гідратацію `dehydratedState` від
змін області видимості запитів, що виникають між початковим рендерингом і виконанням ефекту, щоб
застарілі дані SSR не застосовувалися після скидання автентифікації або області видимості.

## Керування станом {#state-management}

`netron-react` **не** постачає універсальної бібліотеки керування станом.
(Раніший неекспортований модуль атомів `state/` було видалено — підшляху
`@omnitron-dev/netron-react/state` не існує.) Для локального стану інтерфейсу
використовуйте вбудовані примітиви React; для сховищ рівня застосунку надавайте перевагу `createPrismStore` / `createPersistedStore` з Prism
(`@omnitron-dev/prism/state`, персистентність з підтримкою версій). Серверний стан
належить кешу запитів, а не
окремому сховищу.

## Інструменти розробника {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Заготовка, ще не рендериться.** `NetronDevtools` наразі є
> заглушкою, яка рендерить `null` (повна реалізація панелі ще
> в розробці). Підшлях `/devtools` також експортує допоміжні функції
> логування (`setLogger`, `getLogger`, `setLogLevel`, `log`) та тип
> `DevToolsConfig`. Поки що не покладайтеся на візуальну панель інструментів
> розробника.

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

`TestNetronProvider` приймає `testConfig` (з якого будує клієнт)
або `client`, який ви створили самостійно за допомогою
`createTestClient` — пропса `services` немає. Моки
зіставляються за парою `service.method` і відповідають **статичним**
`response` або викидають `error`; `delay` задається для окремого моку,
а `defaultDelay` є резервним значенням. Форми функції для окремого виклику немає,
тому мок, відповідь якого має залежати від аргументів, краще реалізувати у
створеному вручну клієнті, а не тут.

`createMockService<T>(implementations)` — це окремий інструмент, який
приймає **один** аргумент — об'єкт реалізацій методів,
що можуть бути динамічними. Він повертає звичайний об'єкт-заглушку для передачі
туди, де очікується екземпляр сервісу; він нічого не реєструє
в провайдері.

Для хуків `createWrapper(client?, testConfig?)` повертає обгортку для
`renderHook` навколо того ж провайдера.

Також експортуються: `createTestClient`, допоміжні функції для запитів
`waitForQuery` / `createQueryKey`, допоміжні функції перевірки
`expectLoading` / `expectSuccess` / `expectError` та утиліти для таймерів
`advanceTimersAndFlush` / `nextTick`.

## Підшляхи {#subpaths}

Пакет експортує рівно такі точки входу:

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Корінь — клієнт, провайдер, усі хуки, класи кешу (`QueryCapacityError`, `QueryLimits`), підтримка кількох бекендів, хуки контексту |
| `@omnitron-dev/netron-react/hooks` | Окремо хуки (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, утиліти для ключів |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, гарди (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) + допоміжні функції логування |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, утиліти для тестування |

`NetronReactClient`, `MultiBackendProvider`, хуки для кількох бекендів
та `useService` розміщені на **кореневій** точці входу — підшляхів
`/core`, `/service`, `/multi-backend` або `/state` не існує.

## Найкращі практики {#best-practices}

- **Надавайте перевагу `useService` замість сирого `useQuery`.** Типи виводяться з
  інтерфейсу; рефакторинг стає безпечним.
- **Один клієнт на один бекенд.** Ставтеся до них як до довгоживучих синглтонів —
  повторне створення під час рендерингу знищує кеш і з'єднання.
- **Виконуйте інвалідацію з найширшим доцільним фільтром.** Мутації, що
  впливають на кілька представлень, повинні викликати `invalidateQueries({ queryKey })`
  для найширшого спільного префікса.
- **Використовуйте `select` для видобування зрізів.** Зменшує кількість повторних рендерингів, коли
  змінюється лише частина `data`.
- **`keepPreviousData`** для пагінації чи фільтрації, щоб інтерфейс не
  блимав порожнім між ключами.
- **Оптимістичні оновлення** для швидкого відгуку; відкочуйте зміни в
  `onError`; інвалідуйте в `onSettled`.
- **`enabled: false`** для умовних запитів — це краще, ніж
  ранній вихід із компонента (зберігає кеш і порядок виклику хуків).

## Антипатерни {#anti-patterns}

- **Виклик `useQuery` усередині циклів або умовних операторів.** Правила хуків
  React — використовуйте `useQueries` для динамічного набору.
- **Збереження результатів запитів у стані компонента.** Це нівелює спільне
  використання кешу; натомість читайте дані з кешу.
- **Пошук хука `useSuspenseQuery`.** Його не існує —
  передавайте `suspense: true` у `useQuery`.
- **Передача простого масиву ключів до `invalidateQueries`.** Метод приймає
  об'єкт `QueryFilters`: `{ queryKey: [...] }`.
- **Власна логіка повторних спроб поверх повторних спроб провайдера.** Подвоєні повторні спроби
  підсилюють навантаження під час збоїв.
- **Монтування `<MultiBackendProvider>` для кожного маршруту.** Це стан рівня
  застосунку — монтуйте його один раз у корені.
- **Полінг замість `useSubscription`**, коли сервер сам надсилає
  подію. Підписки дешевші й чутливіші.

## Дивіться також {#see-also}

- [netron-browser](./browser.md) — базовий транспорт
- [Кешування](./caching.md) — внутрішня будова кешу та інвалідація
- [SSR](./ssr.md) — серверний рендеринг і гідратація
- [Тестування](./testing.md) — тестовий провайдер і моки
- [Кілька бекендів](./multi-backend.md) — маршрутизація між кількома серверами
- [Prism](../prism/index.md) — компоненти інтерфейсу, які поєднуються з цими хуками
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
