---
sidebar_position: 4
id: "uk/frontend/netron/react"
slug: "/uk/docs/frontend/netron/react"
title: "netron-react — React-прив’язки"
description: "Надійні React-прив’язки для Netron RPC — типізовані хуки, підтримка кількох бекендів та автентифікація."
locale: "uk"
canonicalId: "frontend/netron/react"
canonicalSha256: "22a15d53de67f7b4"
---

# netron-react — React-прив’язки {#netron-react}

`@omnitron-dev/netron-react` — це **опціональний React-шар** поверх [netron-browser](./browser.md). Він надає прив’язки для React 18+ / 19: типізовані хуки для запитів, мутацій, підписок і нескінченних запитів; кеш запитів і мутацій; підтримку кількох бекендів; систему автентифікації із захисниками маршрутів; а також базові інструменти розробника (devtools).

> **Встановлюйте лише якщо ваш фронтенд використовує React.** Для Vue / Svelte / Solid / Angular / Lit / чистого JS — використовуйте [`netron-browser`](./browser.md) напряму та обгортайте виклики у примітиви реактивності вашого фреймворку.
>
> **Не плутайте із серверним Netron** у `@omnitron-dev/titan/netron` — це частина фреймворку Titan. Цей пакет взаємодіє із сервером через `netron-browser`.

У застосунку React Server Components створюйте клієнт Netron усередині клієнтського компонента, який рендерить провайдер. Точки входу кореня пакета, хуків, автентифікації та тестів React зберігають клієнтську директиву в опублікованому пакеті. Серверний код може імпортувати `@omnitron-dev/netron-react/cache` напряму.

Перевірено на відповідність `packages/netron-react/src/` (рівень даних узгоджений між усіма трьома хуками запитів; без зовнішніх залежностей для отримання даних).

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

`new NetronReactClient(config)` і фабрика `createNetronClient(config)` повертають той самий React-клієнт. Використовуйте `'websocket'` для кінцевої точки зі слухачем Netron WebSocket. Значення за замовчуванням `'auto'`, доступне лише в React, ініціалізує HTTP на сервері. У браузері воно має завершити WebSocket-рукостискання перед ініціалізацією HTTP. Див. [вибір транспорту](./transports.md#react-transport-selection).

> Назви полів конфігурації точні: використовується `cacheTime` (а не `gcTime`), а `retry` приймає просте число **або** об’єкт `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — поля `maxAttempts` немає. `defaults` — це плаский об’єкт, а не `{ queryOptions: … }`.

## Огляд хуків {#hooks-at-a-glance}

| Хук | Форма | Призначення |
| ---- | ---- | ------- |
| `useQuery` | автономний або проксі | Кешоване отримання даних із методу сервісу |
| `useMutation` | автономний або проксі | Мутувальний виклик з інвалідацією + оптимістичними оновленнями |
| `useInfiniteQuery` | автономний | Запити з пагінацією / на основі курсорів |
| `useQueries` | автономний | Паралельні запити — багато одночасно, з опціональним `combine` |
| `useSubscription` | автономний | Підписка на події в реальному часі, синхронізована зі станом React |
| `useService` | — | Типізований проксі сервісу з `.call` / `.useQuery` / `.useMutation` для кожного методу |
| `createServiceHook` | — | `useService`, карований із назвою сервісу |

А також контекстні хуки:

| Хук | Призначення |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ до базового клієнта з контексту |
| `useNetronConnection` | Реактивний стан з’єднання |
| `useDefaults` | Читання налаштувань за замовчуванням на рівні провайдера |
| `useHydration` | Стан SSR-гідратації |

> **Проксі проти автономних хуків.** Проксі `useService` надає `.call`, `.useQuery` та `.useMutation` для кожного методу. `useInfiniteQuery`, `useQueries` і `useSubscription` є **автономними хуками** — вони не є методами проксі. Викликайте їх напряму та формуйте `queryKey` / `queryFn` (або `event`) самостійно.

## `useQuery` — основний робочий інструмент {#usequery--the-workhorse}

Через типізований проксі (рекомендовано — передавайте масив позиційних аргументів; в опціях опускайте `queryKey`/`queryFn`, оскільки їх надає проксі):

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

### Опції запиту {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus: true,
  refetchOnReconnect:   true,
  refetchInterval:      60_000,          // number | false
  retry:                3,               // number | boolean | RetryConfig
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

### Ключ кешу {#cache-key}

У формі проксі ключем є `[service, method, ...args]`. Два компоненти, що викликають один і той самий запит, спільно використовують дані; одна інвалідація оновлює обидва. В автономній формі ви передаєте `queryKey` напряму.

### `keepPreviousData` {#keeppreviousdata}

Коли `queryKey` змінюється (пагінація, фільтрація, перемикання вибору), продовжуйте показувати дані попереднього ключа, поки завантажується новий, замість скидання до стану завантаження. Перенесений рендер позначається прапорцем `isPreviousData: true`:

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

`isPreviousData` повертається до `false`, щойно новий ключ буде отримано. Підтримується в `useQuery`, `useInfiniteQuery` та для окремих запитів у `useQueries`.

## `useMutation` — для запису даних {#usemutation--for-writes}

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
| `isLoading` | Виконується зараз (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Прапорці стану |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, помилка, останні змінні |
| `context` | Значення, повернене з `onMutate` |
| `reset()` | Скинути стан назад до `idle` |

Опції: `mutationFn` (лише в автономній формі), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` та `invalidateQueries: QueryKey[]` (інвалідується у разі успіху).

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

`useSubscription` — це **автономний хук на основі подій** (він не є методом проксі сервісу). Підпишіться на іменовану серверну подію, яка доставляється через WebSocket:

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

`SubscriptionResult`: `data` (останній елемент), `history` (отримані елементи, обмежено до 100), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Опції: `event` (обов’язкова), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. Менеджер підписок React повторно реєструє події після перепідключення WebSocket. Відновлюйте пропущені події за курсором сервісу або через свіжий знімок стану.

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. Опції також приймають `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`, а також `suspense`, `useErrorBoundary` і `keepPreviousData` (з тією самою семантикою, що й у `useQuery`).

> Типи для нескінченних запитів (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) експортуються з кореня пакета.

## `useQueries` — паралельне читання {#usequeries--parallel-reads}

Автономний хук. Кожен елемент є **повною конфігурацією запиту** (`queryKey` + `queryFn`, а також будь-які опції окремого запиту) — а не об’єктом форми `{ service, method, args }`. Опціональна функція `combine` зводить результати до довільного значення:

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

Кожен елемент є `QueryObserverResult<T>` (тієї самої форми, що й `QueryResult`, включно з `isPreviousData`); усі запити виконуються паралельно. `suspense`, `useErrorBoundary` та `keepPreviousData` враховуються **для кожного запиту окремо**.

## Suspense та запобіжники помилок {#suspense--error-boundaries}

Хука `useSuspenseQuery` **не існує**. Suspense — це **опція** наявних хуків: `suspense: true` змушує хук викидати незавершений запит, щоб найближча межа `<Suspense>` показувала свій fallback, доки дані не буде отримано:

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

`useErrorBoundary` повторно викидає помилку запиту до найближчого React Error Boundary замість повернення її в `error`. Він приймає булеве значення або предикат `(error) => boolean` для вибіркової ескалації:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

І `suspense`, і `useErrorBoundary` підтримуються в `useQuery`, `useInfiniteQuery` та для окремих запитів у `useQueries`. (Коли `suspense` увімкнено, помилки запиту автоматично передаються до Error Boundary.)

## `useService` — типізований проксі {#useservice--typed-proxy}

Рекомендована точка входу. Повертає проксі, де кожен метод надає `.call`, `.useQuery` та `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Типи надходять безпосередньо з імпортованого інтерфейсу — без синхронізації схем, без кодогенерації, без розбіжностей у структурі. (`useInfiniteQuery`, `useQueries` і `useSubscription` є автономними — див. відповідні розділи.)

### Кастомний хук сервісу {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` — це `useService`, карований із назвою сервісу; зручно, коли багато компонентів звертаються до одного й того самого сервісу.

## Автентифікація {#authentication}

`@omnitron-dev/netron-react/auth` надає контекст автентифікації та захисники маршрутів. Налаштуйте провайдер за допомогою блоку `config` і обробника `onLogin`, який виконує фактичний вхід (наприклад, запускаючи вашу core-задачу автентифікації Netron) і повертає `AuthResult`:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint: 'OmnitronAuth.refreshSession',
          logoutEndpoint:  'OmnitronAuth.signOut',
          storage:         'local',           // 'local' | 'session' | 'memory'
          autoRefresh:     true,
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

`useAuth()` повертає `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated` і `useAuthRequired` — це зручні селектори.)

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

Експортовані захисники: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Підтримка кількох бекендів {#multi-backend-support}

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, одним для ідентифікації, одним для медіа та одним для аналітики — використовуйте `createMultiBackendClient` (із **netron-browser**) + `MultiBackendProvider`:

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

`MultiBackendClientOptions` також приймає `defaultBackend` і блок `shared` (таймаут / заголовки / автентифікація, що застосовуються до всіх бекендів); `routing` підтримує `patterns` та явні мапи `services`.

### Хуки з підтримкою бекендів {#backend-aware-hooks}

| Хук | Призначення |
| ---- | ------- |
| `useBackend(name)` | Отримати типізований клієнт бекенда за назвою |
| `useBackendConnectionState(name)` | Стан з’єднання для конкретного бекенда |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенда |
| `useBackendQuery(backend, query)` | Запит до конкретного бекенда |
| `useBackendMutation(backend, mutation)` | Мутація на конкретному бекенді |
| `useAllBackendsConnected()` | `true` тоді й лише тоді, коли підключені всі бекенди |
| `useAnyBackendConnected()` | `true` тоді й лише тоді, коли підключений хоча б один бекенд |

### Компоненти з підтримкою бекендів {#backend-aware-components}

Див. [рендеринг з урахуванням з’єднання](./multi-backend.md#connection-aware-rendering), щоб переглянути робочий приклад з одним іменованим бекендом, групою обов’язкових бекендів і парою резервування (failover).

## Рендеринг з урахуванням з’єднання (один бекенд) {#connection-aware-rendering-single-backend}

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

**Клієнт** надає узагальнені операції з кешем; `QueryCache` (через `client.getQueryCache()`) забезпечує читання та запис за окремими ключами.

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
| ------ | ------ |
| `invalidateQueries(filters?)` | Позначає відповідні запити як застарілі; підписані компоненти повторно завантажують дані |
| `removeQueries(filters?)` | Видаляє відповідні запити з кешу |
| `cancelQueries(filters?)` | Перериває активні відповідні запити |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Попередньо заповнює кеш без рендерингу (дедуплікує відносно активних запитів) |
| `clear()` | Очищає все |
| `getQueryCache()` / `getMutationCache()` | Базові кеші |
| `getQueryState(queryKey)` | Зчитує повний стан запиту |
| `dehydrate()` / `hydrate(state)` | SSR (див. нижче) |

Методи `QueryCache` (для прямого читання та запису в `onMutate`):

| Метод | Дія |
| ------ | ------ |
| `get(queryKey)` | Зчитує кешовані дані без підписки |
| `set(queryKey, data, staleTime?)` | Записує дані в кеш |
| `invalidate(queryKey)` | Позначає один ключ як застарілий |
| `remove(queryKey)` | Видаляє один ключ |
| `findAll(filters?)` | Повертає список відповідних запитів |
| `cancelAll(filters?)` | Перериває відповідні активні запити |
| `subscribe(queryKey, observer, cacheTime?)` | Низькорівнева підписка на зміни |

Фільтри є об'єктом `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — а **не** просто масивом ключів. За замовчуванням використовується частковий збіг ключів:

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

Укажіть `ssr: { enabled: true, dehydrateTimeout? }` у конфігурації клієнта для режиму SSR. Хук `useHydration()` надає прапорець гідратації для компонентів, які мають уникати невідповідності гідратації під час першого рендерингу.

## Керування станом {#state-management}

`netron-react` **не** постачає бібліотеки керування станом загального призначення. (Попередній неекспортований модуль атомів `state/` було видалено — підшляху `@omnitron-dev/netron-react/state` не існує.) Для локального стану інтерфейсу використовуйте власні примітиви React; для сховищ рівня застосунку віддавайте перевагу `createPrismStore` / `createPersistedStore` з `@omnitron-dev/prism/state` (збереження стану з урахуванням версій). Серверний стан належить до кешу запитів, а не до окремого сховища.

## Інструменти розробника {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Каркас готовий, але поки не рендериться.** `NetronDevtools` наразі є заглушкою, яка повертає `null` (повноцінна реалізація панелі ще очікується). Підшлях `/devtools` також експортує допоміжні функції журналювання (`setLogger`, `getLogger`, `setLogLevel`, `log`) та тип `DevToolsConfig`. Поки що не покладайтеся на візуальну панель інструментів розробника.

## Тестування {#testing}

`@omnitron-dev/netron-react/test` постачає тестовий провайдер у пам'яті та допоміжні засоби для мокування (без реального WebSocket / fetch):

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

`TestNetronProvider` приймає `testConfig` (на основі якого створює клієнт) або `client`, який ви створили самостійно за допомогою `createTestClient` — проп `services` відсутній. Моки зіставляються за парою `service.method` і відповідають **статичним** `response` або викинутою помилкою `error`; `delay` задається для кожного моку окремо, а `defaultDelay` використовується як резервне значення. Форми у вигляді функції для окремого виклику немає, тому мок, відповідь якого має залежати від аргументів, варто розміщувати у власноруч зібраному клієнті, а не тут.

`createMockService<T>(implementations)` — це окремий інструмент, який приймає **один** аргумент: об'єкт із реалізаціями методів, що можуть бути динамічними. Він повертає звичайний об'єкт-заглушку для підстановки там, де очікується екземпляр сервісу; у провайдері він нічого не реєструє.

Для хуків функція `createWrapper(client?, testConfig?)` повертає обгортку для `renderHook` навколо того самого провайдера.

Також експортуються: `createTestClient`, допоміжні функції для запитів `waitForQuery` / `createQueryKey`, хелпери перевірок `expectLoading` / `expectSuccess` / `expectError` та утиліти для таймерів `advanceTimersAndFlush` / `nextTick`.

## Підшляхи {#subpaths}

Пакет відкриває саме такі точки входу:

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Корінь — клієнт, провайдер, усі хуки, класи кешу, мультибекенд, хуки контексту |
| `@omnitron-dev/netron-react/hooks` | Ізольовані хуки (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, утиліти ключів |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, ґарди (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) + допоміжні функції журналювання |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, утиліти тестування |

`NetronReactClient`, `MultiBackendProvider`, хуки для роботи з кількома бекендами та `useService` розміщені в **кореневій** точці входу — підшляхів `/core`, `/service`, `/multi-backend` або `/state` не існує.

## Найкращі практики {#best-practices}

- **Надавайте перевагу `useService` замість сирого `useQuery`.** Типи виводяться з інтерфейсу, а рефакторинг залишається безпечним.
- **Один клієнт на один бекенд.** Розглядайте їх як довгоживучі синглтони — повторне створення під час рендерингу знищує кеш і з'єднання.
- **Інвалідуйте за найширшим доцільним фільтром.** Мутації, що впливають на кілька представлень, повинні викликати `invalidateQueries({ queryKey })` за найширшим спільним префіксом.
- **Використовуйте `select` для вибірки фрагментів.** Це зменшує кількість повторних рендерингів, коли змінюється лише частина `data`.
- **`keepPreviousData`** для пагінації та фільтрації, щоб інтерфейс не блимав порожнім екраном при зміні ключів.
- **Оптимістичні оновлення** для швидкого відгуку; відкочуйте зміни в `onError`; інвалідуйте в `onSettled`.
- **`enabled: false`** для умовних запитів — це краще за раннє повернення з компонента (зберігає кеш і порядок виклику хуків).

## Антипатерни {#anti-patterns}

- **Виклик `useQuery` усередині циклів або умовних операторів.** Правила хуків React цього не допускають — для динамічного набору використовуйте `useQueries`.
- **Збереження результатів запиту в стані компонента.** Це нівелює спільне використання кешу; натомість зчитуйте дані з кешу.
- **Спроба використати хук `useSuspenseQuery`.** Його не існує — передайте `suspense: true` до `useQuery`.
- **Передавання простого масиву ключів у `invalidateQueries`.** Метод приймає об'єкт `QueryFilters`: `{ queryKey: [...] }`.
- **Власна логіка повторних спроб поверх повторів провайдера.** Подвоєні повторні спроби посилюють навантаження у разі збою.
- **Монтування `<MultiBackendProvider>` для кожного маршруту окремо.** Це стан рівня застосунку — монтуйте його один раз у корені.
- **Опитування (polling) замість `useSubscription`**, коли сервер надсилає подію. Підписки дешевші й реагують швидше.

## Дивіться також {#see-also}

- [netron-browser](./browser.md) — базовий транспорт
- [Кешування](./caching.md) — внутрішня будова кешу та інвалідація
- [SSR](./ssr.md) — серверний рендеринг і гідратація
- [Тестування](./testing.md) — тестовий провайдер і моки
- [Мультибекенд](./multi-backend.md) — маршрутизація між кількома серверами
- [Prism](../prism/index.md) — UI-компоненти, що поєднуються з цими хуками
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
