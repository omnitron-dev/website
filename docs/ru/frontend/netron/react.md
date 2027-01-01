---
sidebar_position: 4
id: "ru/frontend/netron/react"
slug: "/ru/docs/frontend/netron/react"
title: "React-привязки netron-react"
description: "Готовые к продакшену React-привязки для Netron RPC: типобезопасные хуки, работа с несколькими бэкендами и аутентификация."
locale: "ru"
canonicalId: "frontend/netron/react"
canonicalSha256: "155383d1bb91806d"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` — это **опциональный слой для React** поверх
[netron-browser](./browser.md). Он предоставляет привязки для React 18+ / 19:
типобезопасные хуки для запросов, мутаций, подписок и бесконечных запросов;
кэш запросов и мутаций; поддержку нескольких бэкендов; систему
аутентификации с защитой маршрутов (route guards); а также заготовку для
инструментов разработчика (devtools).

> **Устанавливайте только в том случае, если ваш фронтенд использует React.**
> Для Vue / Svelte / Solid / Angular / Lit / ванильного JS используйте
> [`netron-browser`](./browser.md) напрямую и оборачивайте вызовы в
> примитивы реактивности вашего фреймворка.
>
> **Не путайте с серверной частью Netron** по адресу
> `@omnitron-dev/titan/netron` — она является частью фреймворка Titan.
> Этот пакет взаимодействует с сервером через `netron-browser`.

В приложении с React Server Components создавайте клиент Netron внутри
клиентского компонента, который рендерит провайдер. Корневая точка входа, хуки,
модули аутентификации и тестирования React сохраняют клиентскую директиву в
опубликованном пакете. Серверный код может импортировать
`@omnitron-dev/netron-react/cache` напрямую, а потребители CommonJS получают
те же экспорты `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`,
`isRetryableError`), что и потребители ESM.

Проверено по исходникам `packages/netron-react/src/` (уровень работы с данными
функционально эквивалентен во всех трёх хуках запросов; внешние зависимости
для получения данных отсутствуют).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` является прямой зависимостью `netron-react` (при прямом импорте `AuthenticationClient` или вспомогательных функций транспорта рекомендуется установить оба пакета явно).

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

Конструктор `new NetronReactClient(config)` и фабрика `createNetronClient(config)`
возвращают один и тот же React-клиент. Используйте `'websocket'` для конечной
точки с WebSocket-слушателем Netron. Режим `'auto'` по умолчанию (доступный
только в React) инициализирует HTTP на сервере. В браузере он должен сначала
завершить WebSocket-рукопожатие перед инициализацией HTTP. См.
[выбор транспорта](./transports.md#react-transport-selection).

> Названия полей конфигурации строгие: используется `cacheTime` (а не
> `gcTime`), а `retry` принимает обычное число **или** объект `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) —
> поля `maxAttempts` не существует. `defaults` представляет собой плоский
> объект, а не `{ queryOptions: … }`.

## Обзор хуков {#hooks-at-a-glance}

| Хук | Форма | Назначение |
| ---- | ---- | ------- |
| `useQuery` | самостоятельный или через прокси | Кэшированное получение данных из метода сервиса |
| `useSensitiveQuery` | самостоятельный | Приватное чтение в рамках визита, которое отзывается при `pagehide`/hidden/blur, исключается из SSR/дегидратации и дедуплицирует восстановление |
| `useMutation` | самостоятельный или через прокси | Вызов с изменением данных, поддержкой инвалидации и оптимистичных обновлений |
| `useInfiniteQuery` | самостоятельный | Пагинированные / курсорные запросы |
| `useQueries` | самостоятельный | Параллельные запросы — множество сразу, с опциональной функцией `combine` |
| `useSubscription` | самостоятельный | Подписка на события в реальном времени, синхронизированная с состоянием React |
| `useService` | — | Типизированный прокси сервиса с методами `.call` / `.useQuery` / `.useMutation` для каждого метода |
| `createServiceHook` | — | `useService`, каррированный с именем сервиса |

Дополнительные хуки контекста:

| Хук | Назначение |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ к исходному клиенту из контекста |
| `useNetronConnection` | Реактивное состояние подключения |
| `useDefaults` | Чтение настроек по умолчанию на уровне провайдера |
| `useHydration` | Состояние SSR-гидратации |

> **Прокси и самостоятельные хуки.** Прокси `useService` предоставляет `.call`,
> `.useQuery` и `.useMutation` для каждого метода. `useInfiniteQuery`,
> `useQueries` и `useSubscription` — это **самостоятельные хуки**, они не
> являются методами прокси. Вызывайте их напрямую и формируйте `queryKey` /
> `queryFn` (или `event`) самостоятельно.

## `useQuery` — основная рабочая лошадка {#usequery--the-workhorse}

Через типизированный прокси (рекомендуется — передавайте массив позиционных
аргументов; в опциях не указываются `queryKey`/`queryFn`, так как прокси
подставляет их сам):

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

Самостоятельная форма — передавайте `queryKey` + `queryFn` самостоятельно:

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

### Наблюдение за подтверждённым чтением (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` и `useSensitiveQuery` расширяют
`QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` начинается с `0` и монотонно увеличивается на единицу при
  каждом подтверждённом чтении из кэша среди всех наблюдателей (даже если
  полезная нагрузка или временные метки совпадают).
- `isReadConfirmed` имеет значение `true` только тогда, когда отображаемое
  значение получено из подтверждённого чтения для текущего ключа: оно остаётся
  `true` во время фонового обновления до первого сбоя и немедленно сбрасывается
  при ожидании перед повтором (`onBackoff`), локальной записи в кэш
  (`set`/`update`), вызове `invalidate`, ошибках, ошибках функции `select`,
  использовании `initialData`/`placeholderData`/`keepPreviousData`,
  гидратированных SSR-снимках или добавлении страницы к инвалидированному
  бесконечному запросу.
- **Пассивные отключённые наблюдатели (`QueryObserverOptions`):** `useQuery` и
  `useQueries` допускают передачу `{ queryKey, enabled: false }` **без**
  `queryFn` для наблюдения за общим ключом без отправки RPC-запросов (вызов
  `refetch()` без `queryFn` возвращает текущий зафиксированный снимок).

### Параметры запроса {#query-options}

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

`RetryConfig` (когда `retry` задан как объект):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

По умолчанию выполняется до 3 повторных попыток, а жёсткий потолок равен
`MAX_RETRIES = 10`. Повторы немедленно прекращаются при ошибках, не подлежащих
повтору (`retryable === false`, включая `QueryCapacityError`), ошибках
прерывания или отмены, сбоях аутентификации или неповторяемых HTTP-статусах
(кроме `ErrorCode.TOO_EARLY` и кодов с возможностью повтора). Когда сервер
возвращает окно ожидания (`retryAfterMs` или `details.retryAfter`),
`fetchWithRetry` использует `retryDelayFloorMs(err)` из
`@omnitron-dev/netron-protocol`, чтобы выбрать большее из задержки бэкоффа и
серверного окна, и немедленно отклоняет запрос, если требуемое время ожидания
превышает `maxDelay` или предел таймера (`2_147_483_647` мс). Интервальный
опрос разделяет один `setInterval` на каждую комбинацию
`(cache, delay, queryKey)` между смонтированными наблюдателями, пропускает
срабатывания при `fetchStatus === 'fetching'` (включая чтения в очереди и
ожидания повтора) и приостанавливается в скрытых вкладках, если не задано
`refetchIntervalInBackground: true`.

### Ключ кэша {#cache-key}

В прокси-форме ключом служит `[service, method, ...args]`. Два компонента,
вызывающие один и тот же запрос, разделяют общие данные; одна инвалидация
обновляет оба. В самостоятельной форме вы передаёте `queryKey` напрямую.

### `keepPreviousData` {#keeppreviousdata}

При изменении `queryKey` (пагинация, фильтрация, переключение выбора)
продолжает отображать данные предыдущего ключа, пока загружаются данные нового,
вместо перехода в пустое состояние загрузки. Перенесённый рендер помечается
флагом `isPreviousData: true`:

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

Флаг `isPreviousData` возвращается к `false`, как только новый ключ
разрешается, а `previousDataRef` связывает `{ key, data, dataUpdatedAt }`
воедино, чтобы устаревшие данные немедленно отзывались при ошибке ключа, смене
клиента или удалении из кэша. Параметр поддерживается в `useQuery`,
`useInfiniteQuery` и на уровне отдельных запросов в `useQueries`. Отключайте
`keepPreviousData` при пересечении границ учётных записей или прав доступа,
чтобы снимок предыдущего субъекта не отображался во время загрузки
неавторизованного представления (см.
[Кэширование — границы учётных записей и прав доступа](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — приватные чтения в рамках визита {#usesensitivequery}

Используйте `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(экспортируется из `@omnitron-dev/netron-react` и `@omnitron-dev/netron-react/hooks`,
а также реэкспортируется как `useNetronSensitiveQuery` из `@omnitron-dev/prism/netron`)
при отображении учётных данных, кодов восстановления, балансов кошельков или
других конфиденциальных записей, которые не должны задерживаться в памяти при
переключении вкладок, навигации или изменении прав доступа:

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

`SensitiveQueryOptions` принимает `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`,
а также `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (по
умолчанию `false`) и `visitKey?: string | number`. Автоматические повторы
(`retry: false`), интервальный опрос, `placeholderData`, `initialData`,
`keepPreviousData`, `refetchOnWindowFocus` и `refetchOnReconnect` намеренно
исключены:

- **Барьеры SSR и видимости:** Возвращает состояние ожидания (idle) во время
  SSR, при отключении или в скрытом/расфокусированном состоянии (автоматически
  исключается из `QueryCache.dehydrate()`). При событиях `pagehide`, переходе
  `visibilitychange` в скрытое состояние или `blur` (если
  `clearOnWindowBlur: true`, включая контроль пропущенного `blur` через
  `document.hasFocus()`) хук синхронно отзывает данные через `flushSync`,
  удаляет свои приватные записи кэша и прерывает текущие чтения. Барьер
  `pagehide` сохраняется между размонтированием наблюдателей и новыми визитами
  вплоть до наступления `pageshow`.
- **Изоляция визита и кэша:** Хранит записи в приватных пространствах имён
  кэша с ключами по политике, поколению и `visitKey`, изолированных от обычных
  записей `useQuery` с тем же публичным `queryKey`, и никогда не инициализируется
  при монтировании данными от уходящего читателя. Публичные вызовы `remove`,
  `invalidate`, `cancelAll`, а также отзывы при ошибках 401/403 по-прежнему
  достигают каждого активного конфиденциального варианта, соответствующего
  этому публичному `queryKey`.
- **Дедуплицированное восстановление и `refetch()`:** Возврат через `pageshow`
  / видимость / фокус запускает одно общее свежее чтение на кэш, политику,
  визит и ключ независимо от `staleTime`. Вызов `refetch()` синхронно отзывает
  текущий приватный результат у всех разделяющих его наблюдателей и прерывает
  любое предыдущее чтение перед повторным запросом (неудачное обновление
  сбрасывает `data` в `undefined`). При последнем размонтировании завершённые
  результаты истекают немедленно, тогда как выполняющиеся в данный момент
  чтения удерживаются на одну микрозадачу для переподключения в React StrictMode.

## `useMutation` — для записи данных {#usemutation--for-writes}

Через прокси (`mutationFn` подставляется автоматически; аргумент `mutate`
соответствует аргументу метода):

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
| `mutate(variables)` | Мутация без ожидания ответа (fire-and-forget) |
| `mutateAsync(variables)` | Возвращает `Promise` с результатом |
| `isLoading` | Выполняется в данный момент (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Флаги состояния |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, ошибка, последние переданные переменные |
| `context` | Значение, возвращённое из `onMutate` |
| `reset()` | Сбросить состояние обратно в `idle` |

Параметры: `mutationFn` (только для самостоятельной формы), `mutationKey`,
`onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` и `invalidateQueries: QueryKey[]` (инвалидируются при успешном
выполнении).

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

`useSubscription` — это **автономный событийный** хук (он не является методом прокси сервиса). Он использует нативные задачи протокола Netron (`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, входящую `CORE_TASK_EMIT`) при первом подключении и переподключении, работает как под `<NetronProvider>` (параметр `backend` указывать не нужно), так и под `<MultiBackendProvider>` (передайте в `backend` имя WebSocket-бэкенда), и передаёт аргументы серверного `emit` в виде кортежа:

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

`SubscriptionResult`: `data` (последний элемент), `history` (полученные элементы, не более 100), `isConnected`, `isSubscribed`, `status` (`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`), `generation` (монотонный счётчик для каждого подключения), `gap` (счётчик пропущенных событий), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Параметры: `event` (обязательный), `backend` (обязателен под `MultiBackendProvider`, запрещён под `NetronProvider`), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`, `onDisconnect`.

`isSubscribed` и `onConnect` срабатывают **только после ответа сервера со статусом `accepted`** (`null`/`undefined` или `{ success: true }`): отрицательный ответ удалённой стороны устанавливает `status: 'refused'`, а ошибка транспорта/тайм-аута или некорректная полезная нагрузка — `'unconfirmed'`. Вызов `resubscribe()` повторяет отклонённую или неподтверждённую подписку по требованию, а отписка отменяет буферизованные обновления хука. Перед приостановкой резервного HTTP-опроса выполните авторитетное чтение для текущих бэкенда, события, области доступа, `generation` и `gap`.

## `useInfiniteQuery` — пагинация {#useinfinitequery--pagination}

Автономный хук. Передайте `queryKey`, функцию `queryFn`, получающую типизированный `pageParam`, а также `getNextPageParam` и `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. В параметрах также принимаются `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError`, а также `suspense`, `useErrorBoundary` и `keepPreviousData` (семантика та же, что и у `useQuery`).

> Типы бесконечных запросов (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) экспортируются из корня пакета.

## `useQueries` — параллельное чтение {#usequeries--parallel-reads}

Автономный хук. Каждый элемент представляет собой **полную конфигурацию запроса** (`queryKey` + `queryFn`, а также любые индивидуальные параметры запроса), а не форму `{ service, method, args }`. Необязательный параметр `combine` сводит результаты в пользовательское значение:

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

С `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Каждый элемент имеет тип `QueryObserverResult<T>` (та же структура, что и `QueryResult`, включая `isPreviousData`, `lastReadRevision` и `isReadConfirmed`, с поддержкой пассивных элементов `{ queryKey, enabled: false }` без `queryFn`); все запросы выполняются параллельно. `suspense`, `useErrorBoundary` и `keepPreviousData` учитываются **для каждого запроса отдельно**.

## Suspense и границы ошибок {#suspense--error-boundaries}

Хука `useSuspenseQuery` **нет**. Suspense — это **параметр** существующих хуков: при `suspense: true` хук выбрасывает выполняющийся запрос, чтобы ближайшая граница `<Suspense>` отображала свой fallback до получения данных:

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

`useErrorBoundary` повторно выбрасывает ошибку запроса ближайшей границе ошибок (error boundary) React вместо возврата её в `error`. Он принимает булево значение или предикат `(error) => boolean` для выборочной эскалации:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

И `suspense`, и `useErrorBoundary` поддерживаются в `useQuery`, `useInfiniteQuery` и по отдельности для каждого запроса в `useQueries`. (Когда включён `suspense`, ошибки запроса передаются в границу ошибок автоматически.)

## `useService` — типизированный прокси {#useservice--typed-proxy}

Рекомендуемая точка входа. Возвращает прокси, где у каждого метода доступны `.call`, `.useQuery` и `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Типы подтягиваются из импортированного интерфейса — без синхронизации схем, кодогенерации и расхождения структур. (`useInfiniteQuery`, `useQueries` и `useSubscription` являются автономными — см. соответствующие разделы.)

### Пользовательский хук сервиса {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` — это каррированная версия `useService` с именем сервиса, удобная, когда множество компонентов обращается к одному и тому же сервису.

## Аутентификация {#authentication}

`@omnitron-dev/netron-react/auth` предоставляет контекст аутентификации и защитники маршрутов (route guards). Создайте **один** общий экземпляр `AuthenticationClient` и передайте его и в `NetronReactClient({ auth: { client: auth } })`, и в `<AuthProvider client={auth} ...>`, чтобы исходящие RPC-вызовы несли токен сессии, а `NetronReactClient` очищал кэшированные запросы при входе, выходе или смене учётной записи (передача `config={...}` без общего `client` изолирует `AuthProvider` от `NetronReactClient`):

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

`useAuth()` возвращает `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }`. (`useUser`, `useIsAuthenticated` и `useAuthRequired` — удобные селекторы.) `AuthProvider` слушает события `cross-tab-sync` от `AuthenticationClient` и извлекает `user.roles` и `user.permissions` напрямую из `AuthContext.roles` / `permissions`.

### Защитники (guards) {#guards}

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

Когда приложение взаимодействует с несколькими серверами Netron — например, с одним для идентификации, с другим для медиа и с третьим для аналитики — используйте `createMultiBackendClient` (из **netron-browser**) вместе с `MultiBackendProvider`:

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

`MultiBackendClientOptions` также принимает `defaultBackend` и блок `shared` (тайм-аут / заголовки / аутентификация, применяемые ко всем бэкендам); `routing` поддерживает `patterns` и явные карты `services`.

### Хуки с привязкой к бэкенду {#backend-aware-hooks}

| Хук | Назначение |
| --- | ---------- |
| `useBackend(name)` | Получить типизированный клиент бэкенда по имени |
| `useBackendConnectionState(name)` | Состояние подключения для конкретного бэкенда |
| `useBackendService(backend, service)` | Типизированный сервис с конкретного бэкенда |
| `useBackendQuery(backend, query)` | Запрос к конкретному бэкенду |
| `useBackendMutation(backend, mutation)` | Мутация на конкретном бэкенде |
| `useAllBackendsConnected()` | `true`, тогда и только тогда, когда подключены все бэкенды |
| `useAnyBackendConnected()` | `true`, если подключён хотя бы один бэкенд |

### Компоненты с привязкой к бэкенду {#backend-aware-components}

Рабочий пример для одного именованного бэкенда, группы обязательных бэкендов и отказоустойчивой пары см. в разделе [рендеринг с учётом состояния подключения](./multi-backend.md#connection-aware-rendering).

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

**Клиент** предоставляет общие операции работы с кэшем, а `QueryCache` (через `client.getQueryCache()`) — чтение и запись по конкретным ключам.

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
| ----- | ------ |
| `invalidateQueries(filters?)` | Пометить совпадающие запросы как устаревшие; подписанные компоненты выполнят повторное чтение |
| `removeQueries(filters?)` | Удалить совпадающие запросы из кэша |
| `cancelQueries(filters?)` | Прервать выполняющиеся совпадающие запросы |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Прогреть кэш без рендеринга (дедуплицируется с уже выполняющимися запросами; пропускается, если очередь чтения заполнена) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Очистить кэши запросов и мутаций и увеличить ревизию области видимости, чтобы `<NetronProvider>` перемонтировал наблюдателей без переподключения |
| `clear()` | Удалить всё |
| `getQueryCache()` / `getMutationCache()` | Базовые кэши (`getQueryCache().getReadStats()` возвращает агрегированные счётчики допуска чтения) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Прочитать или функционально обновить кэшированные данные напрямую (с генерацией `'queryUpdated'`) |
| `getQueryState(queryKey)` | Прочитать полное состояние запроса |
| `dehydrate()` / `hydrate(state)` | SSR (см. ниже) |

Методы `QueryCache` (для прямого чтения/записи в `onMutate`):

| Метод | Эффект |
| ----- | ------ |
| `get(queryKey)` | Прочитать кэшированные данные без подписки |
| `set(queryKey, data, staleTime?)` | Записать в кэш |
| `invalidate(queryKey)` | Пометить один ключ как устаревший |
| `remove(queryKey)` | Удалить один ключ |
| `findAll(filters?)` | Получить список совпадающих запросов |
| `cancelAll(filters?)` | Прервать совпадающие выполняющиеся запросы |
| `subscribe(queryKey, observer, cacheTime?)` | Низкоуровневая подписка на изменения |

Фильтры передаются как объект `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — а **не** как голый массив ключей. По умолчанию используется частичное совпадение ключей:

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

Для режима SSR задайте `ssr: { enabled: true, dehydrateTimeout? }` в конфигурации клиента. `useHydration()` предоставляет флаг гидратации для компонентов, которым необходимо избежать несоответствия при гидратации во время первого рендера. `<NetronProvider>` также защищает гидратацию `dehydratedState` от изменений области видимости запросов, происходящих между начальным рендером и выполнением эффекта, чтобы устаревшие SSR-данные не применялись после сброса аутентификации или области видимости.

## Управление состоянием {#state-management}

`netron-react` **не** поставляет библиотеку управления состоянием общего назначения. (Ранее существовавший неэкспортируемый модуль атомов `state/` был удалён — подпути `@omnitron-dev/netron-react/state` не существует.) Для локального состояния UI используйте встроенные примитивы React; для хранилищ уровня приложения отдавайте предпочтение `createPrismStore` / `createPersistedStore` из `@omnitron-dev/prism/state` в Prism (персистентность с учётом версий). Серверное состояние должно храниться в кэше запросов, а не в отдельном хранилище.

## Инструменты разработчика (Devtools) {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Заготовка, пока не рендерится.** `NetronDevtools` на данный момент является заглушкой, которая рендерит `null` (полноценная панель ещё в разработке). Подпуть `/devtools` также экспортирует вспомогательные функции логирования (`setLogger`, `getLogger`, `setLogLevel`, `log`) и тип `DevToolsConfig`. Пока не стоит рассчитывать на визуальную панель инструментов разработчика.

## Тестирование {#testing}

`@omnitron-dev/netron-react/test` поставляет тестовый провайдер в памяти и вспомогательные функции для моков (без реального WebSocket / fetch):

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

`TestNetronProvider` принимает `testConfig` (из которого он собирает клиент) либо `client`, созданный вами вручную с помощью `createTestClient`, — пропа `services` нет. Моки сопоставляются по паре `service.method` и возвращают **статический** `response` или выбрасывают `error`; параметр `delay` задаётся для конкретного мока, а `defaultDelay` используется по умолчанию. Функциональной формы для каждого вызова здесь нет, поэтому мок, ответ которого должен зависеть от аргументов, следует разместить в клиенте, собранном вручную.

`createMockService<T>(implementations)` — это отдельный инструмент, принимающий **один** аргумент — объект реализаций методов, которые могут быть динамическими. Он возвращает обычный объект-заглушку для внедрения туда, где ожидается экземпляр сервиса; в провайдере он ничего не регистрирует.

Для хуков функция `createWrapper(client?, testConfig?)` возвращает обёртку для `renderHook` вокруг того же провайдера.

Также экспортируются: `createTestClient`, вспомогательные функции для запросов `waitForQuery` / `createQueryKey`, функции проверок `expectLoading` / `expectSuccess` / `expectError` и утилиты для таймеров `advanceTimersAndFlush` / `nextTick`.

## Подпути {#subpaths}

Пакет предоставляет строго следующие точки входа:

| Подпуть | Содержимое |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Корневая точка входа — клиент, провайдер, все хуки (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, классы кэша (`QueryCapacityError`, `QueryLimits`), мультибэкенд, хуки контекста |
| `@omnitron-dev/netron-react/hooks` | Хуки отдельно (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, утилиты для ключей |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, гарды (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) и вспомогательные средства логирования |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, утилиты для тестирования |

`NetronReactClient`, `MultiBackendProvider`, хуки мультибэкенда и `useService` находятся в **корневой** точке входа — подпутей `/core`, `/service`, `/multi-backend` или `/state` не существует.

## Лучшие практики {#best-practices}

- **Предпочитайте `useService` обычному `useQuery`.** Типы выводятся из интерфейса, а рефакторинг остаётся безопасным.
- **Один клиент на бэкенд.** Относитесь к клиентам как к долгоживущим синглтонам — пересоздание при рендере уничтожает кэш и соединение.
- **Инвалидируйте с наиболее широким разумным фильтром.** Мутации, затрагивающие несколько представлений, должны вызывать `invalidateQueries({ queryKey })` по самому широкому общему префиксу.
- **Используйте `select` для извлечения срезов.** Это сокращает количество повторных рендеров, когда меняется только часть `data`.
- **`keepPreviousData`** для пагинации и фильтрации, чтобы интерфейс не мигал пустым состоянием при переключении ключей.
- **Оптимистичные обновления** для быстрого отклика: откатывайте изменения в `onError` и инвалидируйте в `onSettled`.
- **`enabled: false`** для условных запросов — это лучше раннего возврата из компонента (сохраняет кэш и порядок вызова хуков).

## Антипаттерны {#anti-patterns}

- **Вызов `useQuery` внутри циклов или условий.** Это нарушает правила хуков React — используйте `useQueries` для динамического набора запросов.
- **Сохранение результатов запроса в состоянии компонента.** Это сводит на нет совместное использование кэша — вместо этого читайте данные из кэша.
- **Попытка использовать хук `useSuspenseQuery`.** Его не существует — передавайте `suspense: true` в `useQuery`.
- **Передача простого массива ключей в `invalidateQueries`.** Этот метод принимает объект `QueryFilters`: `{ queryKey: [...] }`.
- **Собственные повторные попытки поверх повторов провайдера.** Двойные повторы усиливают нагрузку при сбоях.
- **Монтирование `<MultiBackendProvider>` на каждом маршруте.** Это состояние уровня приложения — монтируйте его один раз в корне.
- **Периодический опрос вместо `useSubscription`**, когда сервер отправляет событие. Подписки экономичнее и отзывчивее.

## Смотрите также {#see-also}

- [netron-browser](./browser.md) — базовый транспорт
- [Кэширование](./caching.md) — внутреннее устройство кэша и инвалидация
- [SSR](./ssr.md) — серверный рендеринг и гидратация
- [Тестирование](./testing.md) — тестовый провайдер и моки
- [Мультибэкенд](./multi-backend.md) — маршрутизация между несколькими серверами
- [Prism](../prism/index.md) — UI-компоненты, работающие в паре с этими хуками
- [Обзор фронтенда](../overview.md) — общая картина трёх пакетов
