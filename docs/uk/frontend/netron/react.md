---
sidebar_position: 4
id: "uk/frontend/netron/react"
slug: "/uk/docs/frontend/netron/react"
title: "React-прив'язки netron-react"
description: "Продакшн-прив'язки React для Netron RPC — типобезпечні хуки, підтримка кількох бекендів та автентифікація."
locale: "uk"
canonicalId: "frontend/netron/react"
canonicalSha256: "99d164b8eb74e245"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` — це **опціональний шар для React** поверх [netron-browser](./browser.md). Він надає прив'язки для React 18+ / 19: типобезпечні хуки для запитів, мутацій, підписок і нескінченних запитів; кеш запитів і мутацій; підтримку кількох бекендів; систему автентифікації із захисними маршрутами (route guards); а також базову інфраструктуру для інструментів розробника (devtools).

> **Встановлюйте лише якщо ваш фронтенд використовує React.** Для Vue / Svelte / Solid / Angular / Lit / ванільного JS використовуйте [`netron-browser`](./browser.md) напряму й обгортайте виклики в примітиви реактивності вашого фреймворку.
>
> **Не плутайте із серверним Netron** у `@omnitron-dev/titan/netron` — це частина фреймворку Titan. Цей пакет взаємодіє із сервером через `netron-browser`.

У застосунку з React Server Components створюйте клієнт Netron усередині клієнтського компонента, який рендерить провайдер. Коренева точка входу, хуки, автентифікація та тестові модулі React зберігають клієнтську директиву в опублікованому пакеті. Серверний код може напряму імпортувати `@omnitron-dev/netron-react/cache`.

Перевірено відповідно до `packages/netron-react/src/` (шар даних узгоджений між усіма трьома хуками запитів; без зовнішніх залежностей для отримання даних).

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

`new NetronReactClient(config)` та фабрика `createNetronClient(config)` повертають однаковий React-клієнт. Використовуйте `'websocket'` для кінцевої точки зі слухачем WebSocket у Netron. Типове значення `'auto'`, доступне лише для React, ініціалізує HTTP на сервері. У браузері воно має завершити рукостискання WebSocket перед ініціалізацією HTTP. Див. [вибір транспорту](./transports.md#react-transport-selection).

> Назви полів конфігурації точні: використовується `cacheTime` (не `gcTime`), а `retry` приймає звичайне число **або** об'єкт `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — поля `maxAttempts` немає. `defaults` — це плаский об'єкт, а не `{ queryOptions: … }`.

## Огляд хуків {#hooks-at-a-glance}

| Хук | Форма | Призначення |
| --- | ----- | ----------- |
| `useQuery` | автономний або через проксі | Кешоване отримання даних із методу сервісу |
| `useMutation` | автономний або через проксі | Виклик мутації з інвалідацією та оптимістичними оновленнями |
| `useInfiniteQuery` | автономний | Запити з пагінацією / на основі курсора |
| `useQueries` | автономний | Паралельні запити — багато одночасно, з опціональним `combine` |
| `useSubscription` | автономний | Підписка на події в реальному часі, синхронізована зі станом React |
| `useService` | — | Типізований проксі сервісу з методами `.call` / `.useQuery` / `.useMutation` для кожного методу |
| `createServiceHook` | — | `useService`, каррований з назвою сервісу |

Додаткові контекстні хуки:

| Хук | Призначення |
| --- | ----------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ до сирого клієнта з контексту |
| `useNetronConnection` | Реактивний стан з'єднання |
| `useDefaults` | Зчитування типових налаштувань рівня провайдера |
| `useHydration` | Стан гідратації SSR |

> **Проксі чи автономні хуки.** Проксі `useService` надає `.call`, `.useQuery` та `.useMutation` для кожного методу. `useInfiniteQuery`, `useQueries` та `useSubscription` — це **автономні хуки**; вони не є методами проксі. Викликайте їх напряму та самостійно формуйте `queryKey` / `queryFn` (або `event`).

## `useQuery` — основний хук {#usequery--the-workhorse}

Через типізований проксі (рекомендовано — передайте масив позиційних аргументів; у параметрах опускаються `queryKey`/`queryFn`, оскільки їх підставляє проксі):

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

### Ключ кешу {#cache-key}

У формі проксі ключем є `[service, method, ...args]`. Два компоненти, що викликають однаковий запит, спільно використовують дані; одна інвалідація оновлює обидва. В автономній формі ви передаєте `queryKey` напряму.

### `keepPreviousData` {#keeppreviousdata}

Коли `queryKey` змінюється (перегортання сторінок, фільтрація, перемикання вибору), продовжуйте показувати дані попереднього ключа, доки завантажується новий, замість скидання в порожній стан завантаження. Такий перенесений рендер позначається прапорцем `isPreviousData: true`:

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

`isPreviousData` повертається до `false`, щойно новий ключ буде виконано. Підтримується в `useQuery`, `useInfiniteQuery` та для окремого запиту в `useQueries`. Вимикайте `keepPreviousData` при перетині меж облікових записів або дозволів, щоб знімок попереднього суб'єкта не відображався під час завантаження неавторизованого подання (див. [Кешування — межі облікових записів і дозволів](./caching.md#account-and-permission-boundaries)).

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
| `mutate(variables)` | Мутація за принципом «викликав і забув» |
| `mutateAsync(variables)` | Повертає `Promise` із результатом |
| `isLoading` | Зараз виконується (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Прапорці стану |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, помилка, останні змінні |
| `context` | Значення, повернене з `onMutate` |
| `reset()` | Скинути стан назад у режим очікування |

Параметри: `mutationFn` (лише в автономній формі), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` та `invalidateQueries: QueryKey[]` (інвалідуються в разі успіху).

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

## `useSubscription` — потокові дані {#usesubscription--live-data}

`useSubscription` — це **автономний хук на основі подій** (він не є методом на проксі сервісу). Підпишіться на іменовану серверну подію, що доставляється через WebSocket:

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

`SubscriptionResult`: `data` (останній елемент), `history` (отримані елементи, обмежено до 100), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Параметри: `event` (обов'язковий), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. Менеджер підписок React повторно реєструє події після перепідключення WebSocket. Відновлюйте пропущені події за курсором сервісу або свіжим знімком.

## `useInfiniteQuery` — пагінація {#useinfinitequery--pagination}

Автономний хук. Передайте `queryKey`, функцію `queryFn`, що отримує типізований `pageParam`, а також `getNextPageParam` та `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. Параметри також приймають `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`, а також `suspense`, `useErrorBoundary` та `keepPreviousData` (із тією ж семантикою, що й у `useQuery`).

> Типи для нескінченних запитів (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) експортуються з кореня пакета.

## `useQueries` — паралельні запити читання {#usequeries--parallel-reads}

Автономний хук. Кожен елемент — це **повна конфігурація запиту** (`queryKey` + `queryFn`, а також будь-які параметри на рівні окремого запиту), а не структура `{ service, method, args }`. Опціональний `combine` зводить результати в довільне значення:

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

Кожен елемент є `QueryObserverResult<T>` (та сама структура, що й `QueryResult`, включно з `isPreviousData`); усі запити запускаються паралельно. `suspense`, `useErrorBoundary` і `keepPreviousData` враховуються **для кожного запиту окремо**.

## Suspense та межі помилок {#suspense--error-boundaries}

Хука `useSuspenseQuery` **немає**. Suspense — це **параметр** на наявних хуках: `suspense: true` змушує хук викидати активний запит (in-flight fetch), щоб найближча межа `<Suspense>` відображала свій fallback, доки дані не надійдуть:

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

`useErrorBoundary` повторно викидає помилку запиту до найближчої межі помилок React замість того, щоб повертати її в `error`. Параметр приймає булеве значення або предикат `(error) => boolean` для вибіркової ескалації:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

І `suspense`, і `useErrorBoundary` підтримуються в `useQuery`, `useInfiniteQuery` та на рівні окремого запиту в `useQueries`. (Коли ввімкнено `suspense`, помилки запиту ескалюються до межі помилок автоматично.)

## `useService` — типізований проксі {#useservice--typed-proxy}

Рекомендована точка входу. Повертає проксі, де кожен метод надає `.call`, `.useQuery` та `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Типи виводяться безпосередньо з імпортованого інтерфейсу — жодної синхронізації схем, кодогенерації чи розбіжності структур. (`useInfiniteQuery`, `useQueries` та `useSubscription` є автономними — див. відповідні розділи.)

### Власний хук сервісу {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` — це `useService`, каррований із назвою сервісу; зручно, коли багато компонентів звертаються до одного й того самого сервісу.

## Автентифікація {#authentication}

`@omnitron-dev/netron-react/auth` надає контекст автентифікації та захисні компоненти маршрутів (route guards). Налаштуйте провайдер за допомогою блока `config` та обробника `onLogin`, який виконує фактичний вхід (наприклад, запускаючи ваш core-task автентифікації Netron) і повертає `AuthResult`:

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

`useAuth()` повертає `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated` та `useAuthRequired` — це зручні селектори.)

### Захисні компоненти (Guards) {#guards}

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

Коли застосунок взаємодіє з кількома серверами Netron — наприклад, одним для ідентифікації, іншим для медіа, третім для аналітики — використовуйте `createMultiBackendClient` (із **netron-browser**) + `MultiBackendProvider`:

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

`MultiBackendClientOptions` також приймає `defaultBackend` та блок `shared` (тайм-аут / заголовки / автентифікація, що застосовуються до всіх бекендів); `routing` підтримує `patterns` та явні мапи `services`.

### Хуки з прив'язкою до бекенду {#backend-aware-hooks}

| Хук | Призначення |
| --- | ----------- |
| `useBackend(name)` | Отримати типізований клієнт бекенду за назвою |
| `useBackendConnectionState(name)` | Стан з'єднання конкретного бекенду |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенду |
| `useBackendQuery(backend, query)` | Запит до конкретного бекенду |
| `useBackendMutation(backend, mutation)` | Мутація для конкретного бекенду |
| `useAllBackendsConnected()` | `true` тоді й лише тоді, коли підключені всі бекенди |
| `useAnyBackendConnected()` | `true` тоді й лише тоді, коли підключений щонайменше один бекенд |

### Компоненти з прив'язкою до бекенду {#backend-aware-components}

Див. [рендеринг з урахуванням стану з'єднання](./multi-backend.md#connection-aware-rendering), щоб переглянути робочий приклад з одним іменованим бекендом, групою обов'язкових бекендів та резервною парою (failover pair).

## Рендеринг з урахуванням стану з'єднання (один бекенд) {#connection-aware-rendering-single-backend}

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

**Клієнт** надає загальні операції над кешем; `QueryCache` (через `client.getQueryCache()`) надає поключове читання й запис.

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
| `invalidateQueries(filters?)` | Позначає відповідні запити як застарілі; підписані компоненти виконують повторне отримання даних |
| `removeQueries(filters?)` | Видаляє відповідні запити з кешу |
| `cancelQueries(filters?)` | Перериває поточні відповідні запити, що виконуються |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Попередньо наповнює кеш без рендерингу (дедуплікується із запитами, що вже виконуються) |
| `clear()` | Очищує все |
| `getQueryCache()` / `getMutationCache()` | Базові кеші |
| `getQueryState(queryKey)` | Зчитує повний стан запиту |
| `dehydrate()` / `hydrate(state)` | SSR (див. нижче) |

Методи `QueryCache` (для прямого читання/запису в `onMutate`):

| Метод | Дія |
| ------ | ------ |
| `get(queryKey)` | Зчитує кешовані дані без підписки |
| `set(queryKey, data, staleTime?)` | Записує дані в кеш |
| `invalidate(queryKey)` | Позначає один ключ як застарілий |
| `remove(queryKey)` | Видаляє один ключ |
| `findAll(filters?)` | Повертає список відповідних запитів |
| `cancelAll(filters?)` | Перериває відповідні запити, що виконуються |
| `subscribe(queryKey, observer, cacheTime?)` | Низькорівнева підписка на зміни |

Фільтри задаються об'єктом `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — а **не** голим масивом ключів. Частковий збіг ключів використовується за замовчуванням:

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

Установіть `ssr: { enabled: true, dehydrateTimeout? }` у конфігурації клієнта для режиму SSR. `useHydration()` надає прапорець гідратації для компонентів, яким потрібно уникати розбіжностей гідратації під час першого рендерингу.

## Керування станом {#state-management}

`netron-react` **не** постачає бібліотеку стану загального призначення. (Раніше неекспортований модуль атомів `state/` було видалено — підшляху `@omnitron-dev/netron-react/state` не існує.) Для локального стану інтерфейсу використовуйте власні примітиви React; для сховищ рівня застосунку віддавайте перевагу `createPrismStore` / `createPersistedStore` з `@omnitron-dev/prism/state` (збереження з урахуванням версій). Серверний стан належить кешу запитів, а не окремому сховищу.

## Інструменти розробника {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Каркас готовий, але рендеринг ще не реалізовано.** `NetronDevtools` наразі є заглушкою, яка рендерить `null` (повноцінна реалізація панелі очікується). Підшлях `/devtools` також експортує допоміжні засоби логування (`setLogger`, `getLogger`, `setLogLevel`, `log`) та тип `DevToolsConfig`. Поки що не покладайтеся на візуальну панель devtools.

## Тестування {#testing}

`@omnitron-dev/netron-react/test` постачає тестовий провайдер у пам'яті та допоміжні засоби для моків (без реальних WebSocket / fetch):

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

`TestNetronProvider` приймає `testConfig` (з якого будує клієнт) або `client`, який ви створили самостійно за допомогою `createTestClient` — пропса `services` немає. Моки зіставляються за парою `service.method` і відповідають **статичним** значенням `response` або викидають `error`; `delay` задається для окремого моку, `defaultDelay` — значення за замовчуванням. Варіанта з функцією для кожного виклику немає, тому мок, відповідь якого має залежати від аргументів, варто реалізувати у клієнті, створеному вручну, а не тут.

`createMockService<T>(implementations)` — це окремий інструмент, який приймає **один** аргумент — об'єкт реалізацій методів, які можуть бути динамічними. Він повертає простий об'єкт-заглушку для передачі туди, де очікується екземпляр сервісу; він нічого не реєструє в провайдері.

Для хуків `createWrapper(client?, testConfig?)` повертає обгортку `renderHook` навколо того самого провайдера.

Також експортуються: `createTestClient`, допоміжні функції для запитів `waitForQuery` / `createQueryKey`, допоміжні функції перевірки `expectLoading` / `expectSuccess` / `expectError` та утиліти для таймерів `advanceTimersAndFlush` / `nextTick`.

## Підшляхи {#subpaths}

Пакет експортує саме такі точки входу:

| Підшлях | Вміст |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Корінь — клієнт, провайдер, усі хуки, класи кешу, робота з кількома бекендами, контекстні хуки |
| `@omnitron-dev/netron-react/hooks` | Ізольовані хуки (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, утиліти ключів |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, ґарди (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) + допоміжні засоби логування |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, тестові утиліти |

`NetronReactClient`, `MultiBackendProvider`, хуки для кількох бекендів та `useService` містяться в **кореневій** точці входу — підшляхів `/core`, `/service`, `/multi-backend` або `/state` немає.

## Найкращі практики {#best-practices}

- **Віддавайте перевагу `useService` перед сирим `useQuery`.** Типи виводяться з інтерфейсу; рефакторинг стає безпечним.
- **Один клієнт на бекенд.** Ставтеся до клієнтів як до довгоживучих синглтонів — повторне створення під час рендерингу знищує кеш і з'єднання.
- **Інвалідуйте за найширшим доцільним фільтром.** Мутації, що впливають на кілька подань, мають викликати `invalidateQueries({ queryKey })` за найширшим спільним префіксом.
- **Використовуйте `select` для вибору зрізів.** Зменшує кількість повторних рендерингів, коли змінюється лише частина `data`.
- **`keepPreviousData`** для пагінації та фільтрації, щоб інтерфейс не блимав порожнечею між ключами.
- **Оптимістичні оновлення** для швидкого відгуку; відкочуйте в `onError`; інвалідуйте в `onSettled`.
- **`enabled: false`** для умовних запитів — це краще, ніж ранній вихід із компонента (зберігає кеш і порядок хуків).

## Антипатерни {#anti-patterns}

- **Виклик `useQuery` усередині циклів або умов.** Правила хуків React — для динамічного набору використовуйте `useQueries`.
- **Збереження результатів запиту в стані компонента.** Це нівелює спільне використання кешу; натомість зчитуйте дані з кешу.
- **Спроби використати хук `useSuspenseQuery`.** Його не існує — передавайте `suspense: true` у `useQuery`.
- **Передача голого масиву ключів у `invalidateQueries`.** Метод приймає об'єкт `QueryFilters`: `{ queryKey: [...] }`.
- **Власні повторні спроби поверх повторних спроб провайдера.** Подвоєння повторних спроб посилює навантаження під час збоїв.
- **Монтування `<MultiBackendProvider>` для кожного маршруту.** Це стан рівня застосунку — монтуйте його один раз у корені.
- **Опитування (polling) замість `useSubscription`**, коли сервер надсилає подію. Підписки дешевші й чутливіші до змін.

## Див. також {#see-also}

- [netron-browser](./browser.md) — базовий транспорт
- [Кешування](./caching.md) — внутрішня будова кешу та інвалідація
- [SSR](./ssr.md) — серверний рендеринг та гідратація
- [Тестування](./testing.md) — тестовий провайдер та моки
- [Кілька бекендів](./multi-backend.md) — маршрутизація між кількома серверами
- [Prism](../prism/index.md) — компоненти інтерфейсу, які працюють у парі з цими хуками
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
