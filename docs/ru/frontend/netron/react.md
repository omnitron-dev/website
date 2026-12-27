---
sidebar_position: 4
id: "ru/frontend/netron/react"
slug: "/ru/docs/frontend/netron/react"
title: "React-привязки netron-react"
description: "Надёжные React-привязки промышленного уровня для Netron RPC — типобезопасные хуки, поддержка нескольких бэкендов и аутентификация."
locale: "ru"
canonicalId: "frontend/netron/react"
canonicalSha256: "22a15d53de67f7b4"
---

# Привязки netron-react {#netron-react}

`@omnitron-dev/netron-react` — это **опциональный слой для React** поверх
[netron-browser](./browser.md). Он предоставляет привязки для React 18+ / 19:
типобезопасные хуки для запросов, мутаций, подписок и бесконечных запросов;
кэш запросов и мутаций; поддержку нескольких бэкендов; систему аутентификации
с защитниками маршрутов (route guards); а также заготовку для инструментов
разработчика (devtools).

> **Устанавливайте пакет только если ваш фронтенд использует React.** Для
> Vue / Svelte / Solid / Angular / Lit / чистого JS используйте
> [`netron-browser`](./browser.md) напрямую и оборачивайте вызовы в
> примитивы реактивности вашего фреймворка.
>
> **Не путайте с серверным Netron** в пакете
> `@omnitron-dev/titan/netron` — это часть фреймворка Titan.
> Данный пакет взаимодействует с сервером через `netron-browser`.

В приложении с React Server Components создавайте клиент Netron внутри
клиентского компонента, который рендерит провайдер. Корневая точка входа, хуки,
модули аутентификации и тестирования React сохраняют клиентскую директиву в
опубликованном пакете. Серверный код может импортировать
`@omnitron-dev/netron-react/cache` напрямую.

Проверено по исходному коду `packages/netron-react/src/` (слой данных полностью
согласован во всех трёх хуках запросов; внешние зависимости для загрузки данных
отсутствуют).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` является peer-зависимостью — установите оба пакета.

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

`new NetronReactClient(config)` и фабрика `createNetronClient(config)`
возвращают один и тот же React-клиент. Используйте `'websocket'` для конечной
точки с WebSocket-слушателем Netron. Режим `'auto'` по умолчанию (доступный
только в React) инициализирует HTTP на сервере. В браузере перед
инициализацией HTTP необходимо завершить WebSocket-рукопожатие. Подробнее см. в
разделе [выбор транспорта](./transports.md#react-transport-selection).

> Имена полей конфигурации точны: используется `cacheTime` (а не `gcTime`),
> и `retry` принимает обычное число **или** объект `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) —
> поля `maxAttempts` не существует. `defaults` представляет собой плоский
> объект, а не `{ queryOptions: … }`.

## Обзор хуков {#hooks-at-a-glance}

| Хук | Форма | Назначение |
| --- | ----- | ---------- |
| `useQuery` | автономный или прокси | Кэшированная загрузка данных из метода сервиса |
| `useMutation` | автономный или прокси | Мутирующий вызов с инвалидацией и оптимистичными обновлениями |
| `useInfiniteQuery` | автономный | Запросы с пагинацией и курсорами |
| `useQueries` | автономный | Параллельные запросы — несколько одновременно, с опциональным `combine` |
| `useSubscription` | автономный | Подписка на события в реальном времени, синхронизированная с состоянием React |
| `useService` | — | Типизированный прокси сервиса с методами `.call` / `.useQuery` / `.useMutation` для каждого метода |
| `createServiceHook` | — | Каррированный `useService` с фиксированным именем сервиса |

А также контекстные хуки:

| Хук | Назначение |
| --- | ---------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ к исходному клиенту из контекста |
| `useNetronConnection` | Реактивное состояние подключения |
| `useDefaults` | Чтение настроек по умолчанию уровня провайдера |
| `useHydration` | Состояние SSR-гидратации |

> **Прокси или автономные хуки.** Прокси `useService` предоставляет методы
> `.call`, `.useQuery` и `.useMutation` для каждого метода сервиса.
> `useInfiniteQuery`, `useQueries` и `useSubscription` являются **автономными
> хуками** — они не представлены как методы на прокси. Вызывайте их напрямую
> и формируйте `queryKey` / `queryFn` (или `event`) самостоятельно.

## `useQuery` — основной рабочий инструмент {#usequery--the-workhorse}

Через типизированный прокси (рекомендуется — передайте позиционный массив
аргументов; в параметрах опустите `queryKey`/`queryFn`, так как прокси
подставляет их автоматически):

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

Возвращаемое значение (`QueryResult<T>`):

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

В прокси-форме ключом служит `[service, method, ...args]`. Два компонента,
вызывающие один и тот же запрос, разделяют общие данные; одна инвалидация
обновляет оба компонента. В автономной форме вы задаёте `queryKey` напрямую.

### `keepPreviousData` {#keeppreviousdata}

Когда `queryKey` меняется (пагинация, фильтрация, переключение выбора),
продолжайте отображать данные предыдущего ключа во время загрузки нового,
вместо того чтобы сбрасывать интерфейс в состояние загрузки. Перенесённый
рендер помечается флагом `isPreviousData: true`:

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

`isPreviousData` возвращается к `false`, как только новый ключ разрешается.
Поддерживается в `useQuery`, `useInfiniteQuery` и для отдельных запросов в
`useQueries`.

## `useMutation` — для операций записи {#usemutation--for-writes}

Через прокси (`mutationFn` подставляется автоматически; аргумент `mutate`
является аргументом метода):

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
| ---- | ---------- |
| `mutate(variables)` | Мутация в режиме «отправил и забыл» (fire-and-forget) |
| `mutateAsync(variables)` | Возвращает `Promise` с результатом |
| `isLoading` | Выполняется в данный момент (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Флаги статуса |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, ошибка, последние переменные |
| `context` | Значение, возвращённое из `onMutate` |
| `reset()` | Сброс статуса обратно в состояние ожидания (idle) |

Параметры: `mutationFn` (только в автономной форме), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` и
`invalidateQueries: QueryKey[]` (инвалидируются при успешном выполнении).

### Оптимистичные обновления {#optimistic-updates}

Доступ к кэшу для прямого чтения и записи (`get` / `set`) осуществляется через
`client.getQueryCache()`, а сам клиент предоставляет вспомогательные методы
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

## `useSubscription` — данные в реальном времени {#usesubscription--live-data}

`useSubscription` — это **автономный событийный хук** (он не является методом
на прокси сервиса). Подписывайтесь на именованное серверное событие,
доставляемое по WebSocket:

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

`SubscriptionResult`: `data` (последний элемент), `history` (полученные
элементы, ограничены 100 записями), `isConnected`, `isSubscribed`, `error`,
`unsubscribe()`, `resubscribe()`, `clearHistory()`. Параметры: `event`
(обязательный), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`),
`enabled`, `onData`, `onError`, `onConnect`, `onDisconnect`. Менеджер подписок
React повторно регистрирует события после переподключения WebSocket.
Восстанавливайте пропущенные события по курсору сервиса или через свежий
снимок состояния (snapshot).

## `useInfiniteQuery` — пагинация {#useinfinitequery--pagination}

Автономный хук. Передайте `queryKey`, функцию `queryFn`, принимающую
типизированный `pageParam`, а также `getNextPageParam` и `initialPageParam`:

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
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`,
`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`,
`isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`. Параметры
также принимают `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, а также `suspense`, `useErrorBoundary`
и `keepPreviousData` (с той же семантикой, что и в `useQuery`).

> Типы для бесконечных запросов (`InfiniteQueryOptions`, `InfiniteQueryResult`,
> `InfiniteData`, `InfiniteQueryFunctionContext`) экспортируются из корня
> пакета.

## `useQueries` — параллельные чтения {#usequeries--parallel-reads}

Автономный хук. Каждый элемент представляет собой **полную конфигурацию
запроса** (`queryKey` + `queryFn`, а также любые параметры уровня конкретного
запроса) — а не объект вида `{ service, method, args }`. Опциональный параметр
`combine` сводит результаты в пользовательское значение:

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

Каждый элемент является `QueryObserverResult<T>` (та же структура, что и у
`QueryResult`, включая `isPreviousData`); все запросы запускаются параллельно.
`suspense`, `useErrorBoundary` и `keepPreviousData` учитываются **для каждого
запроса отдельно**.

## Suspense и границы ошибок (error boundaries) {#suspense--error-boundaries}

Хука `useSuspenseQuery` **не существует**. Suspense — это **опция**
существующих хуков: `suspense: true` заставляет хук выбрасывать текущий
незавершённый запрос, чтобы ближайшая граница `<Suspense>` отображала свой
`fallback` до разрешения данных:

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

`useErrorBoundary` повторно выбрасывает ошибку запроса ближайшей границе
ошибок React вместо возврата её в поле `error`. Параметр принимает булево
значение или предикат `(error) => boolean` для выборочной эскалации:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

Оба параметра — `suspense` и `useErrorBoundary` — поддерживаются в `useQuery`,
`useInfiniteQuery` и для отдельных запросов в `useQueries`. (Когда включён
`suspense`, ошибки запросов эскалируются к границе ошибок автоматически.)

## `useService` — типизированный прокси {#useservice--typed-proxy}

Рекомендуемая точка входа. Возвращает прокси, где каждый метод предоставляет
`.call`, `.useQuery` и `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Типы выводятся напрямую из импортированного интерфейса — без синхронизации схем,
без кодогенерации и без расхождения структур. (`useInfiniteQuery`, `useQueries`
и `useSubscription` являются автономными — см. соответствующие разделы.)

### Пользовательский хук сервиса {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` — это `useService`, каррированный
именем сервиса; это удобно, когда многие компоненты обращаются к одному и тому
же сервису.

## Аутентификация {#authentication}

`@omnitron-dev/netron-react/auth` предоставляет контекст аутентификации и
защитники маршрутов. Настройте провайдер с помощью блока `config` и
обработчика `onLogin`, который выполняет фактический вход (например, запуская
ваш core-task аутентификации Netron) и возвращает `AuthResult`:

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

`useAuth()` возвращает `{ isAuthenticated, user, login, logout, refresh,
getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`.
(`useUser`, `useIsAuthenticated` и `useAuthRequired` — удобные селекторы.)

### Защитники маршрутов (Guards) {#guards}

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

Экспортируемые защитники: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Поддержка нескольких бэкендов {#multi-backend-support}

Когда приложение общается с несколькими серверами Netron — например, один для
идентификации, другой для медиа, третий для аналитики — используйте
`createMultiBackendClient` (из **netron-browser**) + `MultiBackendProvider`:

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

`MultiBackendClientOptions` также принимает `defaultBackend` и блок `shared`
(тайм-аут / заголовки / аутентификация, применяемые ко всем бэкендам);
`routing` поддерживает `patterns` и явные карты `services`.

### Хуки с привязкой к бэкенду {#backend-aware-hooks}

| Хук | Назначение |
| --- | ---------- |
| `useBackend(name)` | Получить типизированный клиент бэкенда по имени |
| `useBackendConnectionState(name)` | Состояние подключения конкретного бэкенда |
| `useBackendService(backend, service)` | Типизированный сервис с указанного бэкенда |
| `useBackendQuery(backend, query)` | Запрос к указанному бэкенду |
| `useBackendMutation(backend, mutation)` | Мутация на указанном бэкенде |
| `useAllBackendsConnected()` | `true` тогда и только тогда, когда подключены все бэкенды |
| `useAnyBackendConnected()` | `true` тогда и только тогда, когда подключён хотя бы один бэкенд |

### Компоненты с привязкой к бэкенду {#backend-aware-components}

Рабочий пример с одним именованным бэкендом, группой обязательных бэкендов и
резервной парой (failover) приведён в разделе
[рендеринг с учётом состояния подключения](./multi-backend.md#connection-aware-rendering).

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

**Клиент** предоставляет высокоуровневые операции с кэшем; `QueryCache` (через `client.getQueryCache()`) предоставляет чтение и запись по отдельным ключам.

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

| Метод | Действие |
| ------ | ------ |
| `invalidateQueries(filters?)` | Помечает подходящие запросы как устаревшие; подписанные компоненты выполняют повторный запрос |
| `removeQueries(filters?)` | Удаляет подходящие запросы из кэша |
| `cancelQueries(filters?)` | Прерывает выполняющиеся подходящие запросы |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | Предварительно прогревает кэш без рендеринга (дедуплицируется с уже выполняющимися запросами) |
| `clear()` | Удаляет всё содержимое кэша |
| `getQueryCache()` / `getMutationCache()` | Базовые объекты кэша |
| `getQueryState(queryKey)` | Возвращает полное состояние запроса |
| `dehydrate()` / `hydrate(state)` | SSR (см. ниже) |

Методы `QueryCache` (для прямого чтения и записи в `onMutate`):

| Метод | Действие |
| ------ | ------ |
| `get(queryKey)` | Читает кэшированные данные без оформления подписки |
| `set(queryKey, data, staleTime?)` | Записывает данные в кэш |
| `invalidate(queryKey)` | Помечает один ключ как устаревший |
| `remove(queryKey)` | Удаляет один ключ |
| `findAll(filters?)` | Возвращает список подходящих запросов |
| `cancelAll(filters?)` | Прерывает подходящие выполняющиеся запросы |
| `subscribe(queryKey, observer, cacheTime?)` | Низкоуровневая подписка на изменения |

Фильтры задаются объектом `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — а **не** просто массивом ключей. По умолчанию используется частичное сопоставление ключей:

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

Чтобы включить режим SSR, задайте `ssr: { enabled: true, dehydrateTimeout? }` в конфигурации клиента. Хук `useHydration()` возвращает флаг гидратации для компонентов, которым необходимо избежать расхождения при первом рендере.

## Управление состоянием {#state-management}

Пакет `netron-react` **не** поставляет универсальную библиотеку управления состоянием. (Более ранний неэкспортируемый модуль атомов `state/` был удалён — подпути `@omnitron-dev/netron-react/state` не существует.) Для локального состояния UI используйте встроенные примитивы React; для хранилищ уровня приложения отдавайте предпочтение `createPrismStore` / `createPersistedStore` из `@omnitron-dev/prism/state` (персистентность с учётом версий). Серверное состояние должно находиться в кэше запросов, а не в отдельном хранилище.

## Инструменты разработчика {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Заготовка, пока без отрисовки.** В настоящее время `NetronDevtools` является заглушкой, которая рендерит `null` (полная реализация панели ещё в разработке). Подпуть `/devtools` также экспортирует вспомогательные функции логирования (`setLogger`, `getLogger`, `setLogLevel`, `log`) и тип `DevToolsConfig`. Пока не стоит рассчитывать на визуальную панель инструментов разработчика.

## Тестирование {#testing}

Пакет `@omnitron-dev/netron-react/test` предоставляет тестовый провайдер в памяти и вспомогательные функции для моков (без реальных WebSocket / fetch):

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

`TestNetronProvider` принимает `testConfig` (на основе которого он создаёт клиент) или экземпляр `client`, созданный вами вручную с помощью `createTestClient` — пропа `services` у него нет. Моки сопоставляются по паре `service.method` и отвечают **статическим** значением `response` или выброшенной ошибкой `error`; `delay` задаётся для отдельного мока, а `defaultDelay` используется по умолчанию. Функциональной формы для каждого вызова нет, поэтому мок, ответ которого должен зависеть от аргументов, следует размещать в клиенте, собранном вручную, а не здесь.

`createMockService<T>(implementations)` — это отдельный инструмент, который принимает **один** аргумент: объект с реализациями методов, которые могут быть динамическими. Он возвращает обычный объект-заглушку для передачи туда, где ожидается экземпляр сервиса, и ничего не регистрирует в провайдере.

Для хуков `createWrapper(client?, testConfig?)` возвращает обёртку для `renderHook` на базе того же провайдера.

Также экспортируются: `createTestClient`, вспомогательные функции для запросов `waitForQuery` / `createQueryKey`, хелперы для проверок `expectLoading` / `expectSuccess` / `expectError` и утилиты для работы с таймерами `advanceTimersAndFlush` / `nextTick`.

## Подпути {#subpaths}

Пакет предоставляет ровно следующие точки входа:

| Подпуть | Содержимое |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Корень — клиент, провайдер, все хуки, классы кэша, поддержка нескольких бэкендов, контекстные хуки |
| `@omnitron-dev/netron-react/hooks` | Хуки в изоляции (`useQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, утилиты для ключей |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, гарды (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) + вспомогательные функции логирования |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, утилиты для тестирования |

`NetronReactClient`, `MultiBackendProvider`, хуки для работы с несколькими бэкендами и `useService` находятся в **корневой** точке входа — подпутей `/core`, `/service`, `/multi-backend` или `/state` не существует.

## Рекомендуемые практики {#best-practices}

- **Предпочитайте `useService` вместо низкоуровневого `useQuery`.** Типы выводятся напрямую из интерфейса; рефакторинг безопасен.
- **Один клиент на каждый бэкенд.** Относитесь к клиентам как к долгоживущим синглтонам — пересоздание при рендере уничтожает кэш и соединение.
- **Инвалидируйте кэш с наиболее широким разумным фильтром.** Мутации, затрагивающие несколько представлений, должны вызывать `invalidateQueries({ queryKey })` по самому широкому общему префиксу.
- **Используйте `select` для извлечения фрагментов данных.** Это уменьшает количество повторных рендеров, когда меняется только часть `data`.
- **`keepPreviousData`** для пагинации и фильтрации, чтобы интерфейс не мигал пустым состоянием при смене ключей.
- **Оптимистичные обновления** для быстрого отклика; выполняйте откат в `onError`; инвалидируйте кэш в `onSettled`.
- **`enabled: false`** для условных запросов — это лучше, чем ранний возврат из компонента (сохраняет кэш и порядок вызова хуков).

## Антипаттерны {#anti-patterns}

- **Вызов `useQuery` внутри циклов/условий.** Правила хуков React — используйте `useQueries` для динамического набора.
- **Хранение результатов запроса в состоянии компонента.** Это сводит на нет совместное использование кэша; вместо этого читайте данные из кэша.
- **Попытка использовать хук `useSuspenseQuery`.** Его не существует — передавайте `suspense: true` в `useQuery`.
- **Передача простого массива ключей в `invalidateQueries`.** Метод принимает объект `QueryFilters`: `{ queryKey: [...] }`.
- **Пользовательская логика повторов поверх повторов провайдера.** Двойные повторы усиливают нагрузку при сбоях.
- **Монтирование `<MultiBackendProvider>` на каждом маршруте.** Это состояние уровня приложения — монтируйте его один раз в корне.
- **Поллинг вместо `useSubscription`**, когда сервер отправляет событие. Подписки дешевле и отзывчивее.

## Смотрите также {#see-also}

- [netron-browser](./browser.md) — базовый транспорт
- [Кэширование](./caching.md) — внутреннее устройство кэша и инвалидация
- [SSR](./ssr.md) — серверный рендеринг и гидратация
- [Тестирование](./testing.md) — тестовый провайдер и моки
- [Несколько бэкендов](./multi-backend.md) — маршрутизация между несколькими серверами
- [Prism](../prism/index.md) — UI-компоненты, сочетающиеся с этими хуками
- [Обзор фронтенда](../overview.md) — картина из трёх пакетов
