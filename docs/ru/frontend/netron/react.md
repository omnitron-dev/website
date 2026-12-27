---
sidebar_position: 4
id: "ru/frontend/netron/react"
slug: "/ru/docs/frontend/netron/react"
title: "netron-react — привязки для React"
description: "Продакшен-привязки React для Netron RPC — типобезопасные хуки, несколько бэкендов, аутентификация."
locale: "ru"
canonicalId: "frontend/netron/react"
canonicalSha256: "99d164b8eb74e245"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` — это **опциональный слой для React** поверх [netron-browser](./browser.md). Он предоставляет привязки для React 18+ и 19: типобезопасные хуки для запросов, мутаций, подписок и бесконечных запросов; кэш запросов и мутаций; поддержку нескольких бэкендов; систему аутентификации с защитой маршрутов (route guards); а также базовую интеграцию с инструментами разработчика (devtools).

> **Устанавливайте этот пакет только в том случае, если ваш фронтенд использует React.** Для Vue, Svelte, Solid, Angular, Lit или чистого JS используйте [`netron-browser`](./browser.md) напрямую и оборачивайте вызовы в примитивы реактивности вашего фреймворка.
>
> **Не путайте его с серверным Netron** из `@omnitron-dev/titan/netron` — это часть фреймворка Titan. Данный пакет обращается к серверу через `netron-browser`.

В приложении с React Server Components создавайте клиент Netron внутри клиентского компонента, который рендерит провайдер. Корневая точка входа, хуки, аутентификация и точки входа для тестирования React сохраняют клиентскую директиву в публикуемом пакете. Серверный код может импортировать `@omnitron-dev/netron-react/cache` напрямую.

Проверено по `packages/netron-react/src/` (слой работы с данными унифицирован во всех трёх хуках запросов; внешние зависимости для загрузки данных отсутствуют).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` является peer-зависимостью — устанавливайте оба пакета.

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

`new NetronReactClient(config)` и фабрика `createNetronClient(config)` возвращают один и тот же React-клиент. Используйте `'websocket'` для конечной точки с WebSocket-слушателем Netron. Режим по умолчанию `'auto'` (доступный только в React) инициализирует HTTP на сервере. В браузере он должен завершить WebSocket-рукопожатие (handshake) перед инициализацией HTTP. См. [выбор транспорта](./transports.md#react-transport-selection).

> Имена полей конфигурации точны: используется `cacheTime` (а не `gcTime`), а `retry` принимает обычное число **или** объект `RetryConfig` (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — поля `maxAttempts` не существует. `defaults` — это плоский объект, а не `{ queryOptions: … }`.

## Краткий обзор хуков {#hooks-at-a-glance}

| Хук | Форма | Назначение |
| ---- | ---- | ------- |
| `useQuery` | автономный или через прокси | Кэшируемая загрузка данных из метода сервиса |
| `useMutation` | автономный или через прокси | Изменяющий вызов с инвалидацией и оптимистичными обновлениями |
| `useInfiniteQuery` | автономный | Постраничные / курсорные запросы |
| `useQueries` | автономный | Параллельные запросы — множество сразу, опциональный `combine` |
| `useSubscription` | автономный | Подписка на события в реальном времени, синхронизированная с состоянием React |
| `useService` | — | Типизированный прокси сервиса с методами `.call` / `.useQuery` / `.useMutation` для каждого метода |
| `createServiceHook` | — | Каррированный `useService` с фиксированным именем сервиса |

А также контекстные хуки:

| Хук | Назначение |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ к низкоуровневому клиенту из контекста |
| `useNetronConnection` | Реактивное состояние подключения |
| `useDefaults` | Чтение настроек по умолчанию уровня провайдера |
| `useHydration` | Состояние SSR-гидратации |

> **Прокси против автономного использования.** Прокси `useService` предоставляет `.call`, `.useQuery` и `.useMutation` для каждого метода. `useInfiniteQuery`, `useQueries` и `useSubscription` — это **автономные хуки** (standalone hooks), они не являются методами прокси. Вызывайте их напрямую и формируйте `queryKey` / `queryFn` (или `event`) самостоятельно.

## `useQuery` — основная рабочая лошадка {#usequery--the-workhorse}

Через типизированный прокси (рекомендуется — передавайте массив позиционных аргументов; в опциях `queryKey`/`queryFn` опускаются, так как прокси подставляет их сам):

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

Автономная форма — передайте `queryKey` + `queryFn` самостоятельно:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Что вы получаете в ответ (`QueryResult<T>`):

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

### Параметры запроса {#query-options}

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

`RetryConfig` (когда `retry` передан как объект):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

### Ключ кэша {#cache-key}

В форме с прокси ключом служит `[service, method, ...args]`. Два компонента, вызывающих один и тот же запрос, разделяют общие данные; одна инвалидация обновляет оба. В автономной форме вы задаёте `queryKey` напрямую.

### `keepPreviousData` {#keeppreviousdata}

Когда `queryKey` меняется (пагинация, фильтрация, переключение выбора), продолжайте отображать данные предыдущего ключа, пока загружается новый, вместо сброса к пустому состоянию загрузки. Перенесённый рендер помечается флагом `isPreviousData: true`:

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

`isPreviousData` возвращается в `false`, как только новый ключ разрешается. Опция поддерживается в `useQuery`, `useInfiniteQuery` и для отдельных запросов в `useQueries`. Отключайте `keepPreviousData` при пересечении границ учётных записей или прав доступа, чтобы снимок данных предыдущего субъекта не отображался во время загрузки неавторизованного представления (см. [Кэширование — границы учётных записей и прав доступа](./caching.md#account-and-permission-boundaries)).

## `useMutation` — для записи данных {#usemutation--for-writes}

Через прокси (`mutationFn` подставляется автоматически; аргумент `mutate` является аргументом метода):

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

| Поле | Назначение |
| ----- | ------- |
| `mutate(variables)` | Мутация в режиме «выстрелил и забыл» |
| `mutateAsync(variables)` | Возвращает `Promise` с результатом |
| `isLoading` | Выполняется в данный момент (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Флаги статуса |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, ошибка, последние переменные |
| `context` | Значение, возвращённое из `onMutate` |
| `reset()` | Сброс статуса обратно в `idle` |

Опции: `mutationFn` (только для автономной формы), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` и `invalidateQueries: QueryKey[]` (инвалидируются при успехе).

### Оптимистичные обновления {#optimistic-updates}

Доступ к кэшу осуществляется через `client.getQueryCache()` для прямого чтения и записи (`get` / `set`), а сам клиент предоставляет вспомогательные методы `*Queries` (`cancelQueries`, `invalidateQueries`):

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

## `useSubscription` — данные в реальном времени {#usesubscription--live-data}

`useSubscription` — это **автономный хук на основе событий** (он не является методом прокси сервиса). Подписывайтесь на именованное серверное событие, доставляемое по WebSocket:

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

`SubscriptionResult`: `data` (последний элемент), `history` (полученные элементы, ограничено 100 записями), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Опции: `event` (обязательно), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. Менеджер подписок React повторно регистрирует события после переподключения WebSocket. Восстанавливайте пропущенные события с помощью курсора сервиса или свежего снимка состояния.

## `useInfiniteQuery` — пагинация {#useinfinitequery--pagination}

Автономный хук. Передайте `queryKey`, функцию `queryFn`, принимающую типизированный `pageParam`, `getNextPageParam` и `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. Опции также принимают `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`, а также `suspense`, `useErrorBoundary` и `keepPreviousData` (с той же семантикой, что и в `useQuery`).

> Типы для бесконечных запросов (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) экспортируются из корня пакета.

## `useQueries` — параллельное чтение {#usequeries--parallel-reads}

Автономный хук. Каждый элемент — это **полная конфигурация запроса** (`queryKey` + `queryFn`, а также любые параметры отдельного запроса), а не структура вида `{ service, method, args }`. Опциональная функция `combine` сводит результаты в пользовательское значение:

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

С использованием `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Каждый элемент представляет собой `QueryObserverResult<T>` (такая же структура, как `QueryResult`, включая `isPreviousData`); все запросы запускаются параллельно. `suspense`, `useErrorBoundary` и `keepPreviousData` учитываются **для каждого запроса отдельно**.

## Suspense и предохранители (error boundaries) {#suspense--error-boundaries}

Отдельного хука `useSuspenseQuery` **не существует**. Suspense — это **опция** у существующих хуков: `suspense: true` заставляет хук выбрасывать выполняющийся запрос, чтобы ближайшая граница `<Suspense>` отображала свой fallback до получения данных:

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

`useErrorBoundary` повторно выбрасывает ошибку запроса к ближайшему React Error Boundary вместо возврата её в поле `error`. Опция принимает булево значение или предикат `(error) => boolean` для выборочной эскалации:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

И `suspense`, и `useErrorBoundary` поддерживаются в `useQuery`, `useInfiniteQuery` и для отдельных запросов в `useQueries`. (Когда включён `suspense`, ошибки запросов эскалируются в Error Boundary автоматически.)

## `useService` — типизированный прокси {#useservice--typed-proxy}

Рекомендуемая точка входа. Возвращает прокси, где каждый метод предоставляет `.call`, `.useQuery` и `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Типы выводятся напрямую из импортированного интерфейса — никакой синхронизации схем, никакой кодогенерации, никакого расхождения структур. (`useInfiniteQuery`, `useQueries` и `useSubscription` являются автономными — см. соответствующие разделы.)

### Пользовательский хук сервиса {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` — это `useService`, каррированный с именем сервиса; это удобно, когда множество компонентов обращаются к одному и тому же сервису.

## Аутентификация {#authentication}

`@omnitron-dev/netron-react/auth` предоставляет контекст аутентификации и защитники маршрутов (route guards). Настройте провайдер с помощью блока `config` и обработчика `onLogin`, который выполняет фактический вход (например, запуская вашу базовую задачу аутентификации Netron) и возвращает `AuthResult`:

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

`useAuth()` возвращает `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated` и `useAuthRequired` — это удобные селекторы.)

### Защитники (Guards) {#guards}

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

Экспортируемые защитники: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Поддержка нескольких бэкендов {#multi-backend-support}

Когда приложение общается с несколькими серверами Netron — например, одним для идентификации, другим для медиа и третьим для аналитики — используйте `createMultiBackendClient` (из **netron-browser**) вместе с `MultiBackendProvider`:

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

`MultiBackendClientOptions` также принимает `defaultBackend` и блок `shared` (таймаут / заголовки / аутентификация, применяемые ко всем бэкендам); `routing` поддерживает `patterns` и явные карты `services`.

### Хуки для работы с несколькими бэкендами {#backend-aware-hooks}

| Хук | Назначение |
| ---- | ------- |
| `useBackend(name)` | Получить типизированный клиент бэкенда по имени |
| `useBackendConnectionState(name)` | Состояние подключения конкретного бэкенда |
| `useBackendService(backend, service)` | Типизированный сервис с конкретного бэкенда |
| `useBackendQuery(backend, query)` | Запрос к конкретному бэкенду |
| `useBackendMutation(backend, mutation)` | Мутация на конкретном бэкенде |
| `useAllBackendsConnected()` | `true` тогда и только тогда, когда подключены все бэкенды |
| `useAnyBackendConnected()` | `true` тогда и только тогда, когда подключён хотя бы один бэкенд |

### Компоненты с учётом состояния бэкендов {#backend-aware-components}

См. [рендеринг с учётом состояния подключения](./multi-backend.md#connection-aware-rendering) — там приведён рабочий пример с одним именованным бэкендом, группой обязательных бэкендов и отказоустойчивой парой (failover pair).

## Рендеринг с учётом состояния подключения (один бэкенд) {#connection-aware-rendering-single-backend}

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

## Управление кэшем {#cache-management}

**Клиент** предоставляет операции управления кэшем верхнего уровня; `QueryCache` (доступный через `client.getQueryCache()`) предоставляет чтение и запись по отдельным ключам.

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

Методы клиента:

| Метод | Эффект |
| ------ | ------ |
| `invalidateQueries(filters?)` | Пометить подходящие запросы как устаревшие; подписанные компоненты выполнят повторный запрос |
| `removeQueries(filters?)` | Удалить подходящие запросы из кэша |
| `cancelQueries(filters?)` | Прервать выполняющиеся подходящие запросы |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Предварительно заполнить кэш без рендеринга (выполняет дедупликацию с уже выполняющимися запросами) |
| `clear()` | Удалить всё |
| `getQueryCache()` / `getMutationCache()` | Базовые кэши |
| `getQueryState(queryKey)` | Прочитать полное состояние запроса |
| `dehydrate()` / `hydrate(state)` | SSR (см. ниже) |

Методы `QueryCache` (для прямого чтения и записи в `onMutate`):

| Метод | Эффект |
| ------ | ------ |
| `get(queryKey)` | Прочитать кэшированные данные без подписки |
| `set(queryKey, data, staleTime?)` | Записать в кэш |
| `invalidate(queryKey)` | Пометить один ключ как устаревший |
| `remove(queryKey)` | Удалить один ключ |
| `findAll(filters?)` | Получить список подходящих запросов |
| `cancelAll(filters?)` | Прервать подходящие выполняющиеся запросы |
| `subscribe(queryKey, observer, cacheTime?)` | Низкоуровневая подписка на изменения |

Фильтры представляют собой объект `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — а **не** просто массив ключей. По умолчанию используется частичное сопоставление ключей:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## Поддержка SSR {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

Для режима SSR задайте `ssr: { enabled: true, dehydrateTimeout? }` в конфигурации клиента. Хук `useHydration()` предоставляет флаг гидратации для компонентов, которым необходимо избегать несовпадения разметки при первом рендере.

## Управление состоянием {#state-management}

`netron-react` **не** поставляет библиотеку управления состоянием общего назначения. (Более ранний неэкспортируемый модуль атомов `state/` был удалён — подпути `@omnitron-dev/netron-react/state` не существует.) Для локального состояния интерфейса используйте встроенные примитивы React; для хранилищ уровня приложения отдавайте предпочтение `createPrismStore` / `createPersistedStore` из `@omnitron-dev/prism/state` пакета Prism (с поддержкой версионированного сохранения состояния). Серверное состояние должно находиться в кэше запросов, а не в отдельном хранилище.

## Инструменты разработчика {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Заготовка, пока без рендеринга.** В настоящее время `NetronDevtools` является заглушкой, которая возвращает `null` (полноценная панель находится в разработке). Подпуть `/devtools` также экспортирует вспомогательные функции логирования (`setLogger`, `getLogger`, `setLogLevel`, `log`) и тип `DevToolsConfig`. Пока не рассчитывайте на визуальную панель инструментов разработчика.

## Тестирование {#testing}

Модуль `@omnitron-dev/netron-react/test` поставляет тестовый провайдер в памяти и вспомогательные функции для моков (без реального WebSocket и `fetch`):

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

`TestNetronProvider` принимает `testConfig` (на основе которого создаёт клиент) либо `client`, созданный вами вручную через `createTestClient` — пропа `services` здесь нет. Моки сопоставляются по паре `service.method` и отвечают **статическим** значением `response` или выброшенной ошибкой `error`; `delay` задаётся для конкретного мока, а `defaultDelay` используется как значение по умолчанию. Функциональной формы для каждого вызова нет, поэтому мок, ответ которого должен зависеть от аргументов, следует размещать в созданном вручную клиенте, а не здесь.

`createMockService<T>(implementations)` — это отдельный инструмент, принимающий **один** аргумент: объект с реализациями методов, которые могут быть динамическими. Он возвращает обычный объект-заглушку для передачи туда, где ожидается экземпляр сервиса, и ничего не регистрирует в провайдере.

Для тестирования хуков функция `createWrapper(client?, testConfig?)` возвращает обёртку для `renderHook` вокруг того же провайдера.

Также экспортируются: `createTestClient`, вспомогательные функции для запросов `waitForQuery` / `createQueryKey`, функции проверки утверждений `expectLoading` / `expectSuccess` / `expectError` и утилиты для таймеров `advanceTimersAndFlush` / `nextTick`.

## Подпути {#subpaths}

Пакет предоставляет ровно следующие точки входа:

| Подпуть | Содержимое |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Корень — клиент, провайдер, все хуки, классы кэша, мультибэкенд, хуки контекста |
| `@omnitron-dev/netron-react/hooks` | Изолированные хуки (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, утилиты для ключей |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, гарды (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) и вспомогательные функции логирования |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, утилиты для тестирования |

`NetronReactClient`, `MultiBackendProvider`, хуки для работы с несколькими бэкендами и `useService` находятся в **корневой** точке входа — подпутей `/core`, `/service`, `/multi-backend` и `/state` не существует.

## Лучшие практики {#best-practices}

- **Предпочитайте `useService` прямому использованию `useQuery`.** Типы автоматически выводятся из интерфейса; рефакторинг остаётся безопасным.
- **Один клиент на один бэкенд.** Относитесь к клиентам как к долгоживущим синглтонам — пересоздание при рендере уничтожает кэш и соединение.
- **Выполняйте инвалидацию с максимально широким разумным фильтром.** Мутации, затрагивающие несколько представлений, должны вызывать `invalidateQueries({ queryKey })` по самому широкому общему префиксу.
- **Используйте `select` для извлечения срезов данных.** Это уменьшает количество повторных рендеров, когда изменяется только часть `data`.
- **Используйте `keepPreviousData`** при пагинации и фильтрации, чтобы интерфейс не мигал пустым состоянием при переключении ключей.
- **Оптимистичные обновления** для мгновенного отклика; выполняйте откат в `onError` и инвалидацию в `onSettled`.
- **`enabled: false`** для условных запросов — это лучше, чем ранний возврат из компонента (сохраняет кэш и порядок вызова хуков).

## Антипаттерны {#anti-patterns}

- **Вызов `useQuery` внутри циклов или условий.** Это нарушает правила хуков React — для динамического набора запросов используйте `useQueries`.
- **Сохранение результатов запроса в состоянии компонента.** Это сводит на нет совместное использование кэша; вместо этого читайте данные напрямую из кэша.
- **Поиск хука `useSuspenseQuery`.** Его не существует — передавайте `suspense: true` в `useQuery`.
- **Передача голого массива ключей в `invalidateQueries`.** Этот метод принимает объект `QueryFilters`: `{ queryKey: [...] }`.
- **Пользовательские повторы поверх повторов провайдера.** Двойные повторные попытки усиливают нагрузку при сбоях.
- **Монтирование `<MultiBackendProvider>` на каждом маршруте.** Это состояние уровня всего приложения — монтируйте его один раз в корневом компоненте.
- **Опрос (polling) вместо `useSubscription`**, когда сервер отправляет событие. Подписки дешевле и быстрее реагируют на изменения.

## Смотрите также {#see-also}

- [netron-browser](./browser.md) — базовый транспортный уровень
- [Кэширование](./caching.md) — внутреннее устройство кэша и инвалидация
- [SSR](./ssr.md) — серверный рендеринг и гидратация
- [Тестирование](./testing.md) — тестовый провайдер и моки
- [Несколько бэкендов](./multi-backend.md) — маршрутизация между несколькими серверами
- [Prism](../prism/index.md) — UI-компоненты, работающие в паре с этими хуками
- [Обзор фронтенда](../overview.md) — общая картина из трёх пакетов
