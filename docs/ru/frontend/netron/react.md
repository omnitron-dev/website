---
sidebar_position: 4
id: "ru/frontend/netron/react"
slug: "/ru/docs/frontend/netron/react"
title: "React-привязки netron-react"
description: "Надёжные React-привязки производственного уровня для Netron RPC: типобезопасные хуки, поддержка нескольких бэкендов и аутентификация."
locale: "ru"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# React-привязки netron-react {#netron-react}

`@omnitron-dev/netron-react` — это **необязательный слой для React** поверх
[netron-browser](./browser.md). Он предоставляет привязки для React 18+ / 19:
типобезопасные хуки для запросов, мутаций, подписок и бесконечных запросов;
кэш запросов и мутаций; поддержку нескольких бэкендов; систему аутентификации
с защитой маршрутов; а также базовую инфраструктуру для инструментов разработчика (devtools).

> **Устанавливайте только в том случае, если ваш фронтенд использует React.**
> Для Vue, Svelte, Solid, Angular, Lit или чистого JS используйте
> [`netron-browser`](./browser.md) напрямую и оборачивайте вызовы в
> примитивы реактивности вашего фреймворка.
>
> **Не путайте с серверным Netron** из
> `@omnitron-dev/titan/netron` — он является частью фреймворка Titan.
> Данный пакет взаимодействует с сервером через `netron-browser`.

В приложениях с React Server Components создавайте клиент Netron внутри
клиентского компонента, который рендерит провайдер. Корневая точка входа, хуки,
модуль аутентификации и тестовые точки входа для React сохраняют клиентскую
директиву в опубликованном пакете. Серверный код может напрямую импортировать
`@omnitron-dev/netron-react/cache`, а потребители CommonJS получают те же
экспорты `@omnitron-dev/netron-protocol` (`TitanError`, `ErrorCode`,
`isRetryableError`), что и потребители ESM.

Проверено по `packages/netron-react/src/` (слой работы с данными унифицирован
во всех трёх хуках запросов; внешние зависимости для загрузки данных отсутствуют).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` является прямой зависимостью `netron-react` (рекомендуется явно установить оба пакета, если вы напрямую импортируете `AuthenticationClient` или вспомогательные функции транспорта).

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
точки с WebSocket-слушателем Netron. Значение по умолчанию `'auto'` (только для
React) инициализирует HTTP на сервере. В браузере перед инициализацией HTTP
должно завершиться WebSocket-рукопожатие. Подробнее см. в разделе
[выбор транспорта](./transports.md#react-transport-selection).

> Имена полей конфигурации точны: используется `cacheTime` (а не `gcTime`),
> а `retry` принимает обычное число **или** объект `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) —
> поля `maxAttempts` не существует. `defaults` представляет собой плоский
> объект, а не `{ queryOptions: … }`.

## Обзор хуков {#hooks-at-a-glance}

| Хук | Форма | Назначение |
| ---- | ---- | ------- |
| `useQuery` | автономная или через прокси | Кэшированное получение данных из метода сервиса |
| `useSensitiveQuery` | автономная | Приватное чтение в рамках визита, которое отзывается при `pagehide`/скрытии окна/потере фокуса, исключается из SSR/дегидратации и дедуплицирует восстановление |
| `useMutation` | автономная или через прокси | Мутирующий вызов с инвалидацией и оптимистичными обновлениями |
| `useInfiniteQuery` | автономная | Запросы с постраничной навигацией или курсором |
| `useQueries` | автономная | Параллельные запросы — множество сразу, опциональный `combine` |
| `useSubscription` | автономная | Подписка на события в реальном времени, синхронизированная с состоянием React |
| `useService` | — | Типизированный прокси сервиса с методами `.call` / `.useQuery` / `.useMutation` для каждого метода |
| `createServiceHook` | — | Каррированный `useService` с фиксированным именем сервиса |

А также хуки контекста:

| Хук | Назначение |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Доступ к низкоуровневому клиенту из контекста |
| `useNetronConnection` | Реактивное состояние подключения |
| `useDefaults` | Чтение значений по умолчанию на уровне провайдера |
| `useHydration` | Состояние гидратации SSR |

> **Прокси против автономных хуков.** Прокси `useService` предоставляет
> `.call`, `.useQuery` и `.useMutation` для каждого метода.
> Хуки `useInfiniteQuery`, `useQueries` и `useSubscription` являются
> **автономными хуками** — они не присутствуют как методы в прокси. Вызывайте
> их напрямую и формируйте `queryKey` / `queryFn` (или `event`)
> самостоятельно.

## `useQuery` — основа работы с запросами {#usequery--the-workhorse}

Через типизированный прокси (рекомендуемый способ — передайте массив
позиционных аргументов; в опциях не указываются `queryKey`/`queryFn`, так как
их подставляет сам прокси):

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

Автономная форма — передайте `queryKey` и `queryFn` самостоятельно:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Возвращаемый результат (`QueryResult<T>`):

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

### Наблюдение за принятым чтением (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` и `useSensitiveQuery` расширяют
интерфейс `QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` начинается с `0` и монотонно увеличивается на единицу при
  каждом принятом чтении кэша для всех наблюдателей (даже если полезная нагрузка
  или временные метки совпадают).
- `isReadConfirmed` имеет значение `true` только тогда, когда отображаемое
  значение получено из принятого чтения для текущего ключа: оно остаётся `true`
  во время фонового обновления до первого сбоя и немедленно сбрасывается при
  задержке перед повтором (`onBackoff`), локальной записи в кэш (`set`/`update`),
  вызове `invalidate`, ошибках, ошибках функции выбора, использовании
  `initialData`/`placeholderData`/`keepPreviousData`, гидратированных снимках
  SSR или добавлении страницы к инвалидированному бесконечному запросу.
- **Пассивные отключённые наблюдатели (`QueryObserverOptions`):** `useQuery` и
  `useQueries` допускают передачу `{ queryKey, enabled: false }` **без**
  `queryFn`, чтобы наблюдать за общим ключом без отправки RPC-запросов (вызов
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

`RetryConfig` (когда `retry` передан в виде объекта):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

По умолчанию выполняется 3 попытки повтора с жёстким ограничением
`MAX_RETRIES = 10`. Повторные попытки немедленно прекращаются при неповторяемых
ошибках (`retryable === false`, включая `QueryCapacityError`), ошибках
прерывания или отмены, сбоях аутентификации или неповторяемых HTTP-статусах
(за исключением `ErrorCode.TOO_EARLY` и повторяемых кодов). Если сервер
возвращает окно повтора (`retryAfterMs` или `details.retryAfter`),
`fetchWithRetry` использует `retryDelayFloorMs(err)` из
`@omnitron-dev/netron-protocol`, выбирая большее из значений задержки backoff и
серверного окна, и немедленно отклоняет запрос, если требуемое ожидание
превышает `maxDelay` или лимит таймера (`2_147_483_647` мс). Интервальный опрос
использует один общий `setInterval` на кортеж `(cache, delay, queryKey)` для
всех смонтированных наблюдателей, пропускает тики, пока
`fetchStatus === 'fetching'` (включая чтения в очереди и ожидание backoff перед
повтором), и приостанавливается в скрытых вкладках, если не задано
`refetchIntervalInBackground: true`.

### Ключ кэша {#cache-key}

В прокси-форме ключом служит `[service, method, ...args]`. Два компонента,
вызывающие один и тот же запрос, разделяют общие данные; одна инвалидация
обновляет оба компонента. В автономной форме вы задаёте `queryKey` напрямую.

### Сохранение предыдущих данных (`keepPreviousData`) {#keeppreviousdata}

При изменении `queryKey` (постраничная навигация, фильтрация, переключение
выбранного элемента) продолжайте показывать данные предыдущего ключа, пока
загружаются новые, вместо сброса экрана к состоянию загрузки. Перенесённый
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

Флаг `isPreviousData` возвращается к `false`, как только новый ключ
разрешается, а `previousDataRef` связывает `{ key, data, dataUpdatedAt }`
воедино, чтобы устаревшие данные немедленно отзывались при ошибке ключа, смене
клиента или удалении из кэша. Опция поддерживается в `useQuery`,
`useInfiniteQuery` и для отдельных запросов в `useQueries`. Отключайте
`keepPreviousData` при пересечении границ учётных записей или прав доступа, чтобы
снимок предыдущего субъекта не отображался во время загрузки неавторизованного
представления (см. [Кэширование — границы учётных записей и прав доступа](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — приватное чтение в рамках визита {#usesensitivequery}

Используйте `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(экспортируется из `@omnitron-dev/netron-react` и `@omnitron-dev/netron-react/hooks`,
а также реэкспортируется как `useNetronSensitiveQuery` из `@omnitron-dev/prism/netron`)
при отображении учётных данных, кодов восстановления, балансов кошельков или
других конфиденциальных записей, которые не должны задерживаться в памяти при
скрытии вкладок, переходах по страницам или изменении прав доступа:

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

`SensitiveQueryOptions` принимает поля `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`,
а также `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (по
умолчанию `false`) и `visitKey?: string | number`. Автоматические повторы
(`retry: false`), интервальный опрос, `placeholderData`, `initialData`,
`keepPreviousData`, `refetchOnWindowFocus` и `refetchOnReconnect` намеренно
исключены:

- **Барьеры SSR и видимости:** Возвращает состояние ожидания во время SSR,
  в отключённом состоянии, а также когда вкладка скрыта или окно потеряло фокус
  (автоматически исключается из `QueryCache.dehydrate()`). При событиях
  `pagehide`, скрытии по `visibilitychange` или `blur` (если
  `clearOnWindowBlur: true`, включая проверку пропущенного `blur` через
  `document.hasFocus()`) хук синхронно отзывает данные через `flushSync`,
  удаляет свои приватные записи из кэша и прерывает выполняющиеся чтения.
  Барьер `pagehide` сохраняется между размонтированиями наблюдателей и новыми
  визитами до наступления события `pageshow`.
- **Изоляция визита и кэша:** Хранит записи в приватных пространствах имён
  кэша с ключом по политике, поколению и `visitKey`, изолированных от обычных
  записей `useQuery` с тем же публичным `queryKey`, и никогда не
  инициализируется при монтировании данными от уходящего читателя. Публичные
  вызовы `remove`, `invalidate`, `cancelAll` и отзывы по статусам 401/403
  по-прежнему распространяются на каждый активный конфиденциальный вариант,
  соответствующий этому публичному `queryKey`.
- **Дедуплицированное восстановление и `refetch()`:** Возврат через `pageshow`,
  восстановление видимости или фокуса запускает одно общее свежее чтение на кэш,
  политику, визит и ключ независимо от `staleTime`. Вызов `refetch()` синхронно
  отзывает текущий приватный результат во всех разделяющих его наблюдателях и
  прерывает любое предыдущее чтение перед повторной загрузкой (при неудачном
  обновлении `data` очищается до `undefined`). При размонтировании последнего
  наблюдателя завершённые результаты истекают немедленно, а выполняющиеся в
  данный момент чтения удерживаются на одну микрозадачу для переподключения в
  React StrictMode.

## `useMutation` — для операций записи {#usemutation--for-writes}

Через прокси (`mutationFn` подставляется автоматически; аргумент `mutate`
представляет собой кортеж аргументов метода `TArgs`):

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

| Поле | Назначение |
| ----- | ------- |
| `mutate(variables)` | Мутация в режиме «отправил и забыл» (fire-and-forget) |
| `mutateAsync(variables)` | Возвращает `Promise` с результатом |
| `isLoading` | Выполняется в данный момент (**не** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Флаги состояния |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Результат, ошибка, последние переданные переменные |
| `context` | Значение, возвращённое из `onMutate` |
| `reset()` | Сброс состояния обратно в `idle` |

Опции: `mutationFn` (только для автономного режима), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` и
`invalidateQueries: QueryKey[]` (инвалидируются при успешном выполнении).

### Оптимистичные обновления {#optimistic-updates}

Доступ к кэшу осуществляется через `client.getQueryCache()` для прямого чтения и
записи (`get` / `set`), а сам клиент предоставляет вспомогательные методы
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

## `useSubscription` — данные в реальном времени {#usesubscription--live-data}

`useSubscription` — это **автономный событийно-ориентированный** хук (он не
является методом прокси-сервиса). Он использует нативные сетевые задачи Netron
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, входящие `CORE_TASK_EMIT`) при
первом подключении и переподключении, работает как внутри `<NetronProvider>` (не
передавайте `backend`), так и внутри `<MultiBackendProvider>` (передайте
`backend` с именем WebSocket-бэкенда), а аргументы серверного `emit` доставляет
в виде кортежа:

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

`SubscriptionResult`: `data` (последний элемент), `history` (полученные
элементы, максимум 100), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (монотонный счётчик для каждого подключения), `gap` (счётчик пропущенных событий),
`error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Параметры:
`event` (обязательный), `backend` (обязательный внутри `MultiBackendProvider`, запрещён
внутри `NetronProvider`), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`,
`onError`, `onConnect`, `onDisconnect`.

`isSubscribed` и `onConnect` срабатывают **только после ответа сервера со статусом `accepted`**
(`null`/`undefined` или `{ success: true }`): отрицательный ответ удалённой стороны устанавливает
`status: 'refused'`, тогда как ошибка транспорта, тайм-аут или некорректная полезная нагрузка устанавливают
`'unconfirmed'`. Вызов `resubscribe()` повторно инициирует отклонённую или неподтверждённую
подписку по требованию, а отписка отменяет буферизованные обновления хука.
Перед приостановкой резервного HTTP-опроса выполните авторитативное чтение для текущих значений
бэкенда, события, области доступа, `generation` и `gap`.

## `useInfiniteQuery` — пагинация {#useinfinitequery--pagination}

Автономный хук. Передайте `queryKey`, функцию `queryFn`, принимающую
типизированный `pageParam`, `getNextPageParam` и `initialPageParam`:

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
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Среди параметров также
поддерживаются `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, а также `suspense`,
`useErrorBoundary` и `keepPreviousData` (с той же семантикой, что и в
`useQuery`).

> Типы для бесконечных запросов (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) экспортируются из корня
> пакета.

## `useQueries` — параллельные чтения {#usequeries--parallel-reads}

Автономный хук. Каждый элемент представляет собой **полную конфигурацию запроса** (`queryKey`
+ `queryFn`, а также любые индивидуальные параметры запроса) — а не объект вида
`{ service, method, args }`. Необязательный параметр `combine` сводит
результаты в пользовательское значение:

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

Каждый элемент является объектом `QueryObserverResult<T>` (той же структуры, что и
`QueryResult`, включая `isPreviousData`, `lastReadRevision` и
`isReadConfirmed`, а также поддерживает пассивные записи `{ queryKey, enabled: false }`
без `queryFn`); все запросы выполняются
параллельно. Параметры `suspense`, `useErrorBoundary` и `keepPreviousData`
учитываются **для каждого запроса отдельно**.

## Suspense и границы ошибок {#suspense--error-boundaries}

Отдельного хука `useSuspenseQuery` **не существует**. Suspense — это **параметр**
существующих хуков: `suspense: true` заставляет хук выбрасывать
выполняющийся запрос, чтобы ближайшая граница `<Suspense>` отображала
резервный интерфейс до разрешения данных:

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

`useErrorBoundary` повторно выбрасывает ошибку запроса в ближайшую границу
ошибок React вместо возврата её в `error`. Он принимает
логическое значение или предикат `(error) => boolean` для выборочной
эскалации:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Оба параметра `suspense` и `useErrorBoundary` поддерживаются в `useQuery`,
`useInfiniteQuery` и для отдельных запросов в `useQueries`. (Когда включён `suspense`,
ошибки запроса передаются в границу ошибок автоматически.)

## `useService` — типизированный прокси {#useservice--typed-proxy}

Рекомендуемая точка входа. Возвращает прокси, у каждого метода которого
доступны `.call`, `.useQuery` и `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Типы выводятся из импортированного интерфейса — без синхронизации схем,
без кодогенерации, без расхождения структур. (`useInfiniteQuery`, `useQueries` и
`useSubscription` являются автономными — см. соответствующие разделы.)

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
по имени сервиса; это удобно, когда к одному и тому же сервису обращается
множество компонентов.

## Аутентификация {#authentication}

`@omnitron-dev/netron-react/auth` предоставляет контекст аутентификации и защитники
маршрутов. Создайте **один** общий экземпляр `AuthenticationClient` и передайте его как в
`NetronReactClient({ auth: { client: auth } })`, так и в `<AuthProvider client={auth} ...>`,
чтобы исходящие RPC-вызовы несли токен сессии, а `NetronReactClient` очищал
кэшированные запросы при входе, выходе или смене учётной записи (передача `config={...}`
без общего `client` изолирует `AuthProvider` от `NetronReactClient`):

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

`useAuth()` возвращает `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` и
`useAuthRequired` являются удобными селекторами.) `AuthProvider` прослушивает события
`cross-tab-sync` от `AuthenticationClient` и извлекает `user.roles`
и `user.permissions` непосредственно из `AuthContext.roles` / `permissions`.

### Защитники маршрутов {#guards}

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

Когда приложение взаимодействует с несколькими серверами Netron — например, один отвечает за
идентификацию, второй за медиа, а третий за аналитику — используйте
`createMultiBackendClient` (из **netron-browser**) +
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

`MultiBackendClientOptions` также принимает `defaultBackend` и блок
`shared` (тайм-аут / заголовки / аутентификация, применяемые ко всем бэкендам);
`routing` поддерживает `patterns` и явные карты `services`.

### Хуки для работы с бэкендами {#backend-aware-hooks}

| Хук | Назначение |
| ---- | ------- |
| `useBackend(name)` | Получить типизированный клиент бэкенда по имени |
| `useBackendConnectionState(name)` | Состояние подключения конкретного бэкенда |
| `useBackendService(backend, service)` | Типизированный сервис конкретного бэкенда |
| `useBackendQuery(backend, query)` | Запрос к конкретному бэкенду |
| `useBackendMutation(backend, mutation)` | Мутация для конкретного бэкенда |
| `useAllBackendsConnected()` | Возвращает `true` тогда и только тогда, когда подключены все бэкенды |
| `useAnyBackendConnected()` | Возвращает `true`, если подключён хотя бы один бэкенд |

### Компоненты с учётом состояния бэкендов {#backend-aware-components}

См. [рендеринг с учётом состояния подключения](./multi-backend.md#connection-aware-rendering), где приведён рабочий пример с одним именованным бэкендом, группой обязательных бэкендов и отказоустойчивой парой.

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

**Клиент** предоставляет высокоуровневые операции управления кэшем;
`QueryCache` (через `client.getQueryCache()`) предоставляет операции чтения и записи
по отдельным ключам.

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
| `invalidateQueries(filters?)` | Пометить подходящие запросы как устаревшие; подписанные компоненты выполнят повторную выборку |
| `removeQueries(filters?)` | Удалить подходящие запросы из кэша |
| `cancelQueries(filters?)` | Прервать выполняющиеся подходящие запросы |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Прогреть кэш без рендеринга (дедуплицируется с выполняющимся запросом; пропускается, если очередь чтения заполнена) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Очистить кэши запросов и мутаций и увеличить ревизию области видимости, чтобы `<NetronProvider>` перемонтировал наблюдателей без переподключения |
| `clear()` | Удалить всё |
| `getQueryCache()` / `getMutationCache()` | Базовые кэши (`getQueryCache().getReadStats()` возвращает агрегированные счётчики допуска операций чтения) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Прочитать или функционально обновить кэшированные данные напрямую (с генерацией `'queryUpdated'`) |
| `getQueryState(queryKey)` | Прочитать полное состояние запроса |
| `dehydrate()` / `hydrate(state)` | SSR (см. ниже) |

Методы `QueryCache` (для прямого чтения и записи в `onMutate`):

| Метод | Эффект |
| ------ | ------ |
| `get(queryKey)` | Прочитать кэшированные данные без оформления подписки |
| `set(queryKey, data, staleTime?)` | Записать в кэш |
| `invalidate(queryKey)` | Пометить один ключ как устаревший |
| `remove(queryKey)` | Удалить один ключ |
| `findAll(filters?)` | Вывести список подходящих запросов |
| `cancelAll(filters?)` | Прервать выполняющиеся подходящие запросы |
| `subscribe(queryKey, observer, cacheTime?)` | Низкоуровневая подписка на изменения |

Фильтры задаются объектом `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — а **не** голым массивом
ключей. По умолчанию используется частичное совпадение ключей:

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

`client.dehydrate()` и `client.hydrate(dehydratedState)` работают напрямую без
дополнительных флагов SSR (`ssr.enabled` в настоящее время не используется, а `ssr.dehydrateTimeout`
ещё не реализован). Передайте `dehydratedState` в `<NetronProvider>`, чтобы
`useHydration()` предоставлял флаг гидратации для компонентов, которым необходимо избежать
расхождения при первом рендеринге. `<NetronProvider>` также защищает
гидратацию `dehydratedState` от изменений области запросов, происходящих между
начальным рендерингом и выполнением эффекта, чтобы устаревшие данные SSR не применялись после
сброса аутентификации или области видимости.

## Управление состоянием {#state-management}

`netron-react` **не** поставляет универсальную библиотеку управления состоянием.
(Ранее существовавший неэкспортируемый модуль атомов `state/` был удалён —
подпути `@omnitron-dev/netron-react/state` не существует.) Для локального состояния интерфейса
используйте встроенные примитивы React; для хранилищ уровня приложения отдавайте предпочтение
`createPrismStore` / `createPersistedStore` из
`@omnitron-dev/prism/state` (персистентность с учётом версий). Серверное состояние
должно храниться в кэше запросов, а не в отдельном
хранилище.

## Инструменты разработчика (Devtools) {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Заготовка, пока без отрисовки.** `NetronDevtools` в настоящее время
> является заглушкой, которая рендерит `null` (полная реализация панели
> находится в ожидании). Подпуть `/devtools` также экспортирует вспомогательные
> функции логирования (`setLogger`, `getLogger`, `setLogLevel`, `log`) и тип
> `DevToolsConfig`. Пока не рассчитывайте на наличие визуальной панели
> инструментов разработчика.

## Тестирование {#testing}

`@omnitron-dev/netron-react/test` поставляет провайдер тестирования в памяти
и вспомогательные функции для моков (без реального WebSocket / fetch):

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

`TestNetronProvider` принимает `testConfig` (на основе которого строит
клиент) либо `client`, собранный вами самостоятельно с помощью
`createTestClient` — пропса `services` нет. Моки
сопоставляются по паре `service.method` и отвечают **статическим**
`response` или выброшенным `error`; `delay` задаётся для отдельного мока,
а `defaultDelay` используется в качестве резервного значения. Функциональная форма для каждого вызова отсутствует,
поэтому мок, ответ которого должен зависеть от аргументов, следует реализовать в
собранном вручную клиенте, а не здесь.

`createMockService<T>(implementations)` — это отдельный инструмент, который
принимает **один** аргумент — объект с реализациями методов,
которые могут быть динамическими. Он возвращает обычную заглушку для внедрения
туда, где ожидается экземпляр сервиса; он ничего не регистрирует
в провайдере.

Для хуков `createWrapper(client?, testConfig?)` возвращает обёртку
для `renderHook` на основе того же провайдера.

Также экспортируются: `createTestClient`, вспомогательные функции для запросов
`waitForQuery` / `createQueryKey`, вспомогательные функции проверок
`expectLoading` / `expectSuccess` / `expectError` и утилиты
для таймеров `advanceTimersAndFlush` / `nextTick`.

## Подпути {#subpaths}

Пакет предоставляет ровно следующие точки входа:

| Подпуть | Содержимое |
| ------- | ---------- |
| `@omnitron-dev/netron-react` | Корневая точка входа — клиент, провайдер, все хуки (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, классы кэша (`QueryCapacityError`, `QueryLimits`), работа с несколькими бэкендами, контекстные хуки |
| `@omnitron-dev/netron-react/hooks` | Хуки по отдельности (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, утилиты для работы с ключами |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, гарды (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (заглушка) + вспомогательные средства логирования |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, утилиты для тестирования |

`NetronReactClient`, `MultiBackendProvider`, хуки для работы с несколькими бэкендами
и `useService` находятся в **корневой** точке входа — подпутей
`/core`, `/service`, `/multi-backend` или `/state` не существует.

## Рекомендуемые практики {#best-practices}

- **Отдавайте предпочтение `useService` перед прямым использованием `useQuery`.** Типы
  выводятся из интерфейса, поэтому рефакторинг остаётся безопасным.
- **Один клиент на бэкенд.** Относитесь к клиентам как к долгоживущим синглтонам —
  пересоздание при рендере уничтожает кэш и соединение.
- **Выполняйте инвалидацию с наиболее широким разумным фильтром.** Мутации,
  затрагивающие несколько представлений, должны вызывать `invalidateQueries({ queryKey })`
  по наиболее широкому общему префиксу.
- **Используйте `select` для извлечения фрагментов данных.** Это уменьшает количество
  повторных рендеров, когда меняется лишь часть `data`.
- **`keepPreviousData`** для пагинации и фильтрации, чтобы интерфейс не
  мигал пустым экраном при переключении ключей.
- **Оптимистичные обновления** для мгновенного отклика: выполняйте откат в
  `onError` и инвалидацию в `onSettled`.
- **`enabled: false`** для условных запросов — это лучше, чем
  ранний возврат из компонента (сохраняет кэш и порядок вызова хуков).

## Антипаттерны {#anti-patterns}

- **Вызов `useQuery` внутри циклов или условных конструкций.** Это нарушает правила
  хуков React — для динамического набора запросов используйте `useQueries`.
- **Хранение результатов запроса в состоянии компонента.** Это лишает смысла совместное
  использование кэша; вместо этого читайте данные напрямую из кэша.
- **Попытка использовать хук `useSuspenseQuery`.** Такого хука не существует —
  передайте `suspense: true` в `useQuery`.
- **Передача голого массива ключей в `invalidateQueries`.** Этот метод принимает
  объект `QueryFilters`: `{ queryKey: [...] }`.
- **Собственная логика повторных попыток поверх повторов провайдера.** Двойные
  повторы усиливают нагрузку при сбоях.
- **Монтирование `<MultiBackendProvider>` на каждом маршруте.** Это состояние уровня
  всего приложения — монтируйте его один раз в корне.
- **Опрос (polling) вместо `useSubscription`**, когда сервер отправляет
  событие. Подписки экономичнее и отзывчивее.

## Смотрите также {#see-also}

- [netron-browser](./browser.md) — нижележащий транспорт
- [Кэширование](./caching.md) — внутреннее устройство кэша и инвалидация
- [SSR](./ssr.md) — серверный рендеринг и гидратация
- [Тестирование](./testing.md) — тестовый провайдер и моки
- [Работа с несколькими бэкендами](./multi-backend.md) — маршрутизация между несколькими серверами
- [Prism](../prism/index.md) — UI-компоненты, работающие в паре с этими хуками
- [Обзор фронтенда](../overview.md) — общая картина трёх пакетов
