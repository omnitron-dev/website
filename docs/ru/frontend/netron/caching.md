---
sidebar_position: 6
id: "ru/frontend/netron/caching"
slug: "/ru/docs/frontend/netron/caching"
title: "Кэширование"
description: "LRU-кэш, стратегия stale-while-revalidate, инвалидация по тегам."
locale: "ru"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# Кэширование {#caching}

netron-browser кэширует HTTP-ответы через свой **текучий (fluent)
HTTP-интерфейс** (`HttpCacheManager`); netron-react добавляет поверх
него кэш запросов с поддержкой подписок React.

## Два уровня кэширования {#two-cache-layers}

| Уровень | Когда использовать |
| ----- | ----------- |
| **Текучий кэш netron-browser** (`HttpCacheManager`) | Vanilla JS / веб-воркеры / HTTP-клиенты без React |
| **QueryCache в netron-react** | React-приложения — используется хуком `useQuery` |

Оба уровня разделяют общую семантику TTL, stale-while-revalidate и
инвалидации по тегам. Выберите один из них — не кэшируйте данные дважды.

> Текучий кэш подключается явно для конкретного вызова (`.cache(...)`) у
> сервиса, полученного через `peer.queryFluentInterface(...)`. Базовый
> путь `createClient()` / `HttpClient` **не** выполняет кэширование
> (у `NetronClientOptions.http` нет параметров кэширования; лишь
> многобэкендный тип `HttpBackendOptions` сохраняет неактивные устаревшие
> поля `caching`/`cacheTTL`/`batching`).

## QueryCache в netron-react {#netron-react-querycache}

Автоматически используется каждым вызовом `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Параметр | По умолчанию | Значение |
| ------ | ------- | ------- |
| `staleTime` | `0` | Данные считаются свежими N мс; пока они свежие, повторный запрос при монтировании/подписке не выполняется |
| `cacheTime` | `5 * 60_000` | Удалить из кэша через N мс после отписки последнего подписчика |
| `refetchOnWindowFocus` | `true` | Повторно запрашивать данные при возврате фокуса на вкладку |
| `refetchOnReconnect` | `true` | Повторно запрашивать данные при переподключении WS / сети |
| `refetchInterval` | `false` | Периодический повторный запрос в мс (разделяет один таймер на `(cache, delay, queryKey)` между наблюдателями; пропускает тики, пока запрос выполняется, стоит в очереди или находится в backoff, а также некорректные значения и значения `> 2_147_483_647` мс) |
| `refetchIntervalInBackground` | `false` | Продолжать интервальный опрос, пока вкладка скрыта (`document.hidden`) |
| `enabled` | `true` | Пропускать выполнение запроса при значении `false` |
| `placeholderData` | — | Начальное значение до завершения первой загрузки |
| `select` | — | Преобразование `data` на уровне отдельной подписки |

### Ключ кэша {#cache-key}

Формируется из `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Аргументы сравниваются по глубокому равенству — `{a:1, b:2}` и `{b:2, a:1}`
совпадают. Низкоуровневые вспомогательные функции для сопоставления ключей и пакетной обработки обновлений (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) также можно импортировать напрямую из
`@omnitron-dev/netron-react/cache`.

### Программный доступ к кэшу {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Методы фильтрации в стиле TanStack находятся на стороне **клиента**, а
низкоуровневые методы чтения и записи — на стороне **QueryCache**
(`client.getQueryCache()`):

| Метод | Где находится | Эффект |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | кэш | Прочитать кэшированные данные без создания подписки |
| `getQueryCache().set(key, data)` | кэш | Записать данные в кэш напрямую и вытеснить выполняющиеся чтения для этого ключа |
| `getQueryCache().setError(key, error)` | кэш | Зафиксировать явное состояние ошибки для записи запроса |
| `getQueryCache().getReadStats()` | кэш | Агрегированные счётчики допуска чтений (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — без ключей, пользователей или полезных нагрузок |
| `invalidateQueries(filters)` | клиент | Пометить подходящие обычные и бесконечные (infinite) запросы как устаревшие, сохранив кэшированные значения видимыми; активные подписчики выполнят повторную загрузку (бесконечные запросы обновляют сохранённые страницы по порядку и фиксируют их вместе) |
| `removeQueries(filters)` | клиент | Удалить из кэша |
| `cancelQueries(filters)` | клиент | Прервать выполняющиеся запросы, соответствующие фильтру |
| `prefetchQuery(key, (signal) => ..., opts?)` | клиент | Прогреть кэш без рендеринга; присоединяется к уже ожидающему чтению, даже если очередь заполнена, иначе при перегрузке пропускается без выделения состояния кэша |
| `resetQueryScope()` | клиент | Увеличить ревизию области запросов (`getQueryScopeRevision()`), очистить кэши запросов и мутаций и уведомить провайдеры |
| `clear()` | клиент | Удалить всё содержимое |

Прямая запись (`set`) и инвалидация вытесняют выполняющиеся чтения и сигнализируют
об отмене, чтобы запоздавший ответ от более раннего запроса не смог перезаписать
более свежее состояние. Каждый снимок запроса отслеживает `QueryRead` (`lastReadRevision: number` и
`isReadConfirmed: boolean`): `lastReadRevision` монотонно увеличивается один раз за
каждое принятое чтение из кэша между наблюдателями, тогда как локальная запись (`set`/`update`),
`invalidate`, `setError`, задержка перед повтором (`onBackoff`) и SSR-гидратация сбрасывают
`isReadConfirmed` в `false` без отката `lastReadRevision`. Повторное монтирование
с сохранёнными данными и зафиксированной ошибкой отображает статус `'error'`, а не
скрывает неудавшееся фоновое чтение. Обычные и бесконечные запросы хранятся в отдельных записях кэша, но
методы фильтрации клиента (`invalidateQueries`, `removeQueries`, `cancelQueries`)
выбирают оба типа по одному и тому же объекту `QueryFilters`.

### Границы учётных записей и прав доступа {#account-and-permission-boundaries}

После того как транспорт завершит возможное обновление токена, итоговый статус `401` или `403` очищает
как обычные, так и бесконечные записи для этого точного ключа запроса (включая сохранённые
страницы и курсоры) и сбрасывает любую копию, отображаемую через `keepPreviousData`. Временный
сбой сети может оставлять видимым последний успешный ответ, тогда как после отказа в доступе
последующий сбой сохранит результат пустым.

Когда сервер отправляет событие об отзыве доступа до следующего чтения, немедленно
пометьте затронутый ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` отменяет ожидающие чтения для этого ключа, чтобы запоздавший ответ не смог
заново заполнить его, а наблюдатели игнорируют `initialData` и `placeholderData`, пока
отказ кэшируется — вплоть до последующего успешного чтения или явной записи.

Начиная с Omnitron 0.4.42, `NetronReactClient` автоматически отслеживает настроенный
`AuthenticationClient` через `watchAuthScope` (используя `WeakRef`, чтобы клиент
не удерживался в памяти) и сбрасывает кэши запросов и мутаций при каждом изменении
аутентифицированной области (идентификатор пользователя, идентификатор сессии, роли, права доступа, области (scopes),
тип/издатель/аудитория токена, непрозрачные токены или непустые метаданные контекста).
Обычные обновления токена, сохраняющие ту же проверенную область, оставляют кэш
нетронутым.

Если ваше приложение переключает границу авторизации вне самого токена аутентификации
(например, активное рабочее пространство, тенанта или организацию), сбросьте
область кэша явно без разрыва транспортных соединений:

- Вызовите `client.resetQueryScope()` на однобэкендном `NetronReactClient`
  (`<NetronProvider>` привязывает своё поддерево контекста по ключу `getQueryScopeRevision()`, поэтому
  наблюдатели чисто перемонтируются, пока владение транспортом остаётся за пределами этой границы).
- Передайте непрозрачный проп `cacheScope` (ревизию тенанта/организации/прав, но ни в коем случае не
  токен) в `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Включайте активное рабочее пространство или тенанта в ключ запроса и отключайте
  `keepPreviousData` при пересечении границ авторизации.
- Используйте [`useSensitiveQuery`](./react.md#usesensitivequery) для представлений, которые должны
  синхронно отзываться при `pagehide`, скрытии вкладки или потере фокуса окном. Чувствительные
  варианты живут в приватных пространствах имён кэша, изолированных от обычных записей `useQuery`
  (и исключены из `dehydrate()`), истекают немедленно после отписки последнего
  наблюдателя и по-прежнему отзываются публичными методами `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` и отказами доступа 401/403.

### Ограниченные совместные чтения и отмена {#bounded-shared-reads-and-cancellation}

Каждый `QueryCache` применяет собственный `QueryScheduler` на уровне кэша после объединения
одинаковых ключей запроса и до отправки RPC. Настройте ограничения через `QueryLimits` в
`NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) или
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

```typescript
import {
  NetronReactClient,
  QueryCapacityError,
  type QueryLimits,
} from '@omnitron-dev/netron-react';

const limits: QueryLimits = {
  maxConcurrent: 16, // default 16 (safe integer >= 1)
  maxQueued: 256,    // default 256 (safe integer >= 0; 0 rejects immediately when busy)
};

const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  cache: limits,
});

try {
  // Inspect aggregate admission counters without exposing keys or user data:
  const stats = client.getQueryCache().getReadStats();
  console.log(stats.active, stats.queued, stats.joined, stats.rejected);
} catch (error) {
  if (error instanceof QueryCapacityError) {
    // `retryable === false` — distinct reads exceeded maxConcurrent + maxQueued
  }
}
```

Некорректные ограничения выбрасывают `RangeError`. Различные чтения сверх FIFO-очереди отклоняются
с ошибкой `QueryCapacityError` (`retryable === false`), тогда как повторные попытки удерживают тот же
слот допуска. `QueryCache` также отслеживает активных включённых читателей отдельно от
пассивных слушателей: когда последний включённый наблюдатель размонтируется или отключается,
неудерживаемое фоновое чтение прерывается спустя микрозадачу (что сохраняет корректную работу React
StrictMode и повторной подписки соседних компонентов). Явные вызовы `refetch()`,
`prefetchQuery()` и загрузки с `suspense: true` продолжают удерживаться после размонтирования.

Чтобы прочитать или функционально обновить кэшированное значение напрямую, используйте
`client.getQueryData(queryKey)` и `client.setQueryData(queryKey, updater)`
(последний отправляет событие `'queryUpdated'` активным наблюдателям):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Шаблоны фильтрации {#filter-patterns}

Методы фильтрации клиента принимают объект `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
По умолчанию `queryKey` сопоставляется по префиксу; добавьте `exact: true` для
точного совпадения.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функциональная форма `predicate` позволяет инвалидировать записи по возрасту,
состоянию или любому пользовательскому условию.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Поток выполнения при монтировании компонента:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

Свойство `isStale` доступно в результате — компоненты могут показывать
ненавязчивый индикатор «обновляется», пока выполняется
stale-while-revalidate.

## Оптимистичные обновления {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

Шаблон:
1. **Отмените** выполняющиеся загрузки, чтобы избежать гонки состояний.
2. **Сделайте снимок** для последующего отката.
3. **Выполните оптимистичную запись** для мгновенного отклика интерфейса.
4. **Откатите при ошибке** — восстановите снимок.
5. **Инвалидируйте по завершении (`onSettled`)** — синхронизируйтесь с актуальным состоянием сервера.

## Инвалидация по тегам {#tag-based-invalidation}

Для HTTP-клиентов без React подключите `HttpCacheManager` к
пиру и помечайте вызовы тегами через текучий метод `.cache({ tags })`:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Теги представляют собой произвольные строки — типичные шаблоны:

- `user:<id>` — инвалидировать запросы одного пользователя
- `tenant:<id>` — инвалидировать запросы одного тенанта
- `entity:<type>` — инвалидировать одну коллекцию
- `feature:<flag>` — инвалидировать при переключении флага

Одна запись кэша может содержать несколько тегов; инвалидация любого
из них удаляет запись и отсоединяет все подходящие выполняющиеся чтения.
Метод `cache.invalidate()` также принимает регулярное выражение `RegExp` для ключа или строку вида `'prefix*'` для
инвалидации по шаблону.

`HttpCacheManager` также предоставляет объект `scope`, обновляемый при вызове `clear()` (что отзывает
выполняющиеся заполнения кэша и сбрасывает область дедупликации), метод `getShared(key, fetcher, options, onEntry?, signal?)`
для объединения одновременных промахов кэша с совпадающей политикой кэширования и отсортированными тегами,
а также комбинированное вытеснение в порядке записи по `maxEntries` + `maxSizeBytes` (слишком крупные
записи обходят хранилище и очищают предыдущее значение по этому ключу без вытеснения
посторонних записей). В `QueryBuilder` вызов `.dedupe(intentId)` ограничивает дедупликацию выполняющихся запросов
кортежем `(transport, cacheManager.scope, service, method, intent, optimistic)`
(оптимистичная запись дедуплицируется только при явном `.dedupe(intentId)`),
`.optimistic()` и `.background()` нельзя сочетать вместе, а `.invalidateOn(tags)`
однократно инвалидирует теги при успехе в пределах исходной `cacheManager.scope`.

## Предварительная загрузка {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Когда пользователь наводит курсор на ссылку, предварительно загрузите данные целевой страницы, чтобы
она отрисовалась мгновенно. Функция `fetcher` получает `AbortSignal`;
`prefetchQuery` присоединяется к уже ожидающему чтению для того же ключа, даже если очередь чтения
заполнена, а в остальных случаях при исчерпании ёмкости пропускается без выделения состояния кэша (увеличивая
счётчик `getReadStats().rejected`).

## Статистика кэша {#cache-stats}

Текучий `HttpCacheManager` предоставляет статистику попаданий и промахов:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Выводите её в инструменты разработчика или на панель метрик.

## Совместимость с React Query {#react-query-parity}

API QueryCache в netron-react намеренно совместим с TanStack
Query на верхнем уровне — если вы пользовались React
Query, ментальная модель полностью переносится. Отличия:

- Ключ кэша имеет вид `[service, method, args]`, а не произвольный формат.
- Основан на netron-browser, а не на чистом fetch.
- Подписка выполняется через хуки `useService` / `useQuery` с той же формой API.

## Рекомендации {#best-practices}

- **`staleTime` ≥ 30 с** для большинства запросов на чтение — экономит лишние
  повторные загрузки.
- **`refetchOnWindowFocus: true`** для дашбордов и административных
  интерфейсов — поддерживает актуальность данных после возврата на вкладку.
- **Оптимистичные обновления** для мутаций с быстрым откликом — но
  всегда выполняйте инвалидацию при завершении, чтобы прийти к истинному состоянию сервера.
- **Инвалидируйте по максимально широкому разумному ключу** после мутаций —
  инвалидация `['users']` после создания пользователя затронет вызовы `list`,
  `count` и `getUser`.
- **Используйте теги для клиентов без React** — рассуждать о них проще,
  чем о шаблонах ключей.
- **Не кэшируйте изменяющие вызовы.** Операции `delete` / `update`
  никогда не должны читать данные из кэша.

## Антипаттерны {#anti-patterns}

- **`staleTime: 0` повсюду.** Сводит кэширование на нет; при каждом монтировании
  выполняется повторный запрос.
- **`cacheTime: Infinity`.** Кэш растёт неограниченно; первый вызов
  после перезагрузки страницы всё равно будет холодным.
- **Ручная запись в кэш из нескольких компонентов.** Используйте
  инвалидацию; ручные записи со временем расходятся.
- **Кэширование списков с пагинацией без учёта страницы в ключах.**
  `[users, list, {page: 1}]` и `[users, list, {page: 2}]`
  должны быть отдельными ключами.
- **Инвалидация после каждого нажатия клавиши.** Используйте debounce или перенесите
  её в `onBlur`.

## Смотрите также {#see-also}

- [Браузерный клиент](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent-интерфейс `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибэкенд](./multi-backend.md) — общий кэш между бэкендами
