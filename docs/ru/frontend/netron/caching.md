---
sidebar_position: 6
id: "ru/frontend/netron/caching"
slug: "/ru/docs/frontend/netron/caching"
title: "Кэширование"
description: "LRU-кэш, стратегия stale-while-revalidate и инвалидация по тегам."
locale: "ru"
canonicalId: "frontend/netron/caching"
canonicalSha256: "513a04dacbd1db8d"
---

# Кэширование {#caching}

netron-browser кэширует HTTP-ответы через свой **fluent HTTP-интерфейс** (`HttpCacheManager`); поверх него netron-react добавляет кэш запросов с подписками, учитывающими жизненный цикл React.

## Два уровня кэширования {#two-cache-layers}

| Уровень | Когда использовать |
| ------- | ------------------ |
| **Fluent-кэш netron-browser** (`HttpCacheManager`) | Vanilla JS / веб-воркеры / HTTP-клиенты без React |
| **QueryCache в netron-react** | React-приложения — используется хуком `useQuery` |

Оба уровня разделяют общую семантику TTL, stale-while-revalidate и инвалидации по тегам. Выберите один из них — не включайте двойное кэширование.

> Fluent-кэш включается явно для конкретного вызова (`.cache(...)`) у сервиса, полученного через `peer.queryFluentInterface(...)`. Базовый путь через `createClient()` / `HttpClient` кэширование **не** выполняет — его параметры `http.caching` и `http.cacheTTL` в настоящее время неактивны.

## QueryCache в netron-react {#netron-react-querycache}

Автоматически используется каждым вызовом `useQuery` и `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Параметр | По умолчанию | Назначение |
| -------- | ------------ | ---------- |
| `staleTime` | `0` | Время актуальности данных в мс; пока данные свежие, повторный запрос при подписке не выполняется |
| `cacheTime` | `5 * 60_000` | Удалить запись из кэша через N мс после размонтирования последнего подписчика |
| `refetchOnMount` | `true` | Повторно запрашивать данные при монтировании компонента, подписывающегося на этот ключ |
| `refetchOnWindowFocus` | `true` | Повторно запрашивать данные при возвращении фокуса на вкладку |
| `refetchOnReconnect` | `true` | Повторно запрашивать данные при переподключении WS / сети |
| `refetchInterval` | `false` | Интервал периодического повторного запроса в мс (использует один общий таймер на `(cache, delay, queryKey)` для всех наблюдателей; пропускает тики при активном/поставленном в очередь запросе или в период backoff, а также некорректные значения или значения `> 2_147_483_647` мс) |
| `refetchIntervalInBackground` | `false` | Продолжать интервальный опрос, пока вкладка скрыта (`document.hidden`) |
| `enabled` | `true` | Пропускать выполнение запроса при `false` |
| `placeholderData` | — | Начальное значение до завершения первого запроса |
| `select` | — | Преобразовать `data` индивидуально для каждой подписки |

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

Аргументы сравниваются по глубокому равенству — `{a:1, b:2}` и `{b:2, a:1}` совпадают. Низкоуровневые вспомогательные функции для сопоставления ключей и батчинга (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) также можно импортировать напрямую из `@omnitron-dev/netron-react/cache`.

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
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Методы фильтрации в стиле TanStack находятся на объекте **клиента**, а низкоуровневые методы чтения и записи — на **QueryCache** (`client.getQueryCache()`):

| Метод | Где находится | Действие |
| ----- | ------------- | -------- |
| `getQueryCache().get(key)` | cache | Прочитать закэшированные данные без подписки |
| `getQueryCache().set(key, data)` | cache | Записать данные напрямую в кэш и вытеснить выполняющиеся чтения для этого ключа |
| `getQueryCache().setError(key, error)` | cache | Зафиксировать явное состояние ошибки в записи запроса |
| `getQueryCache().getReadStats()` | cache | Сводные счётчики допуска чтений (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — без ключей, пользователей и полезных нагрузок |
| `invalidateQueries(filters)` | client | Пометить подходящие обычные и бесконечные запросы как устаревшие, оставляя закэшированные значения видимыми; активные подписчики выполняют повторный запрос (бесконечные запросы обновляют сохранённые страницы по порядку и фиксируются вместе) |
| `removeQueries(filters)` | client | Удалить из кэша |
| `cancelQueries(filters)` | client | Прервать выполняющиеся запросы, подходящие под фильтр |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Прогреть кэш без рендеринга; присоединяется к уже ожидающему чтению, даже если очередь переполнена, иначе пропускает операцию без выделения состояния кэша при исчерпании ёмкости |
| `resetQueryScope()` | client | Увеличить ревизию области запросов (`getQueryScopeRevision()`), очистить кэши запросов и мутаций и уведомить провайдеры |
| `clear()` | client | Удалить всё содержимое |

Прямая запись (`set`) и инвалидация вытесняют выполняющиеся чтения и подают сигнал отмены, чтобы запоздавший ответ от более раннего запроса не мог перезаписать более новое состояние. Обычные и бесконечные запросы хранят отдельные записи кэша, тогда как методы фильтрации клиента (`invalidateQueries`, `removeQueries`, `cancelQueries`) выбирают оба типа по одному и тому же `QueryFilters`.

### Границы учётных записей и прав доступа {#account-and-permission-boundaries}

После того как транспорт завершит возможное обновление токена, итоговый статус `401` или `403` очищает как обычную, так и бесконечную запись для этого точного ключа запроса (включая сохранённые страницы и курсоры) и сбрасывает любую копию, отображаемую через `keepPreviousData`. При временном сбое последний успешный ответ может оставаться видимым, однако если в доступе уже было отказано, последующий сбой оставляет результат пустым.

Когда сервер отправляет событие об отзыве доступа до следующего чтения, немедленно пометьте затронутый ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` отменяет ожидающие чтения для этого ключа, чтобы запоздавший ответ не заполнил его заново, а наблюдатели игнорируют `initialData` и `placeholderData`, пока отказ остаётся в кэше — до следующего успешного чтения или явной записи.

Начиная с Omnitron 0.4.42, `NetronReactClient` автоматически отслеживает настроенный `AuthenticationClient` через `watchAuthScope` (используя `WeakRef`, чтобы клиент не удерживался в памяти) и сбрасывает кэши запросов и мутаций при каждом изменении аутентифицированной области (идентификатор пользователя, идентификатор сессии, роли, права, области доступа, тип/издатель/аудитория токена, непрозрачные токены или непустые метаданные контекста). Обычное обновление токена, сохраняющее ту же подтверждённую область, оставляет кэш нетронутым.

Когда ваше приложение переключает границу авторизации вне самого токена аутентификации (например, активное рабочее пространство, тенант или организацию), явно сбросьте область кэша без разрыва транспортных соединений:

- Вызовите `client.resetQueryScope()` на `NetronReactClient` с одним бэкендом (`<NetronProvider>` использует `getQueryScopeRevision()` в качестве ключа для своего поддерева контекста, поэтому наблюдатели чисто перемонтируются, а владение транспортом остаётся за пределами этой границы).
- Передайте непрозрачный проп `cacheScope` (ревизию тенанта, организации или прав, но никогда не токен) в `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Включайте активное рабочее пространство или тенант в ключ запроса и отключайте `keepPreviousData` при пересечении границ авторизации.
- Используйте [`useSensitiveQuery`](./react.md#usesensitivequery) для представлений, которые должны синхронно скрывать данные при событии `pagehide`, скрытии вкладки или потере фокуса окном. Конфиденциальные варианты хранятся в приватных пространствах имён кэша, изолированных от обычных записей `useQuery` (и исключённых из `dehydrate()`), истекают немедленно после размонтирования последнего наблюдателя и по-прежнему отзываются через публичные `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` и отказы доступа 401/403.

### Ограниченные совместные чтения и отмена {#bounded-shared-reads-and-cancellation}

Каждый `QueryCache` применяет собственный `QueryScheduler` после объединения одинаковых ключей запроса и перед отправкой RPC. Настройте ограничения через `QueryLimits` в `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) или в `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Некорректные значения ограничений выбрасывают `RangeError`. Различные чтения, не помещающиеся в FIFO-очередь, отклоняются с ошибкой `QueryCapacityError` (`retryable === false`), тогда как повторные попытки удерживают тот же слот допуска. `QueryCache` также отслеживает активных включённых читателей отдельно от пассивных слушателей: когда последний включённый наблюдатель размонтируется или отключается, неудерживаемое фоновое чтение прерывается после микрозадачи (сохраняя совместимость с React StrictMode и повторной подпиской соседних компонентов). Явные вызовы `refetch()`, `prefetchQuery()` и запросы с `suspense: true` удерживаются и после размонтирования.

Чтобы функционально обновить закэшированное значение, прочитайте его и запишите обратно:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Шаблоны фильтрации {#filter-patterns}

Методы фильтрации клиента принимают объект `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. По умолчанию `queryKey` сравнивается по префиксу; добавьте `exact: true` для точного совпадения.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функциональная форма с `predicate` позволяет выполнять инвалидацию по возрасту, состоянию или любому произвольному условию.

## Стратегия stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Последовательность при монтировании компонента:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` возвращается в результате — компоненты могут показывать ненавязчивый индикатор обновления, пока выполняется фоновая ревалидация stale-while-revalidate.

## Оптимистичные обновления {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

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

Схема работы:
1. **Отмена** — чтобы избежать гонки с уже выполняющимися запросами.
2. **Снимок (snapshot)** — для возможного отката.
3. **Оптимистичная запись** — для мгновенного отклика интерфейса.
4. **Откат при ошибке** — восстановление сохранённого снимка.
5. **Инвалидация после завершения (`settled`)** — повторная синхронизация с актуальным состоянием на сервере.

## Инвалидация по тегам {#tag-based-invalidation}

Для HTTP-клиентов без React подключите `HttpCacheManager` к пиру и помечайте вызовы тегами через fluent-метод `.cache({ tags })`:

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
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Теги представляют собой произвольные строки; типичные шаблоны:

- `user:<id>` — инвалидация запросов конкретного пользователя
- `tenant:<id>` — инвалидация запросов конкретного тенанта
- `entity:<type>` — инвалидация конкретной коллекции
- `feature:<flag>` — инвалидация при переключении флага

Одна запись кэша может иметь несколько тегов; инвалидация любого из них удаляет запись и отсоединяет все соответствующие выполняющиеся ожидания чтения. Метод `cache.invalidate()` также принимает регулярное выражение `RegExp` для ключа или строку вида `'prefix*'` для инвалидации по шаблону.

`HttpCacheManager` также предоставляет объект `scope`, который сменяется при вызове `clear()` (отзывая выполняющиеся заполнения кэша и сбрасывая область дедупликации), метод `getShared(key, fetcher, options, onEntry?, signal?)` для объединения одновременных промахов кэша с совпадающей политикой кэширования и отсортированными тегами, а также комбинированное вытеснение в порядке записи по `maxEntries` + `maxSizeBytes` (слишком крупные записи обходят хранилище и очищают прежнее значение по этому ключу без вытеснения посторонних записей). В `QueryBuilder` вызов `.dedupe(intentId)` ограничивает дедупликацию выполняющихся запросов кортежем `(transport, cacheManager.scope, service, method, intent, optimistic)` (оптимистичная запись дедуплицируется только при явном указании `.dedupe(intentId)`), методы `.optimistic()` и `.background()` нельзя сочетать, а `.invalidateOn(tags)` однократно инвалидирует теги при успехе в пределах исходного `cacheManager.scope`.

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

Когда пользователь наводит курсор на ссылку, загрузите данные целевой страницы заранее, чтобы при переходе она отобразилась мгновенно. Функция `fetcher` получает `AbortSignal`; `prefetchQuery` присоединяется к уже ожидающему чтению по тому же ключу, даже если очередь чтений заполнена, а в остальных случаях при исчерпании ёмкости пропускает операцию без выделения состояния кэша (увеличивая счётчик `getReadStats().rejected`).

## Статистика кэша {#cache-stats}

Fluent-менеджер `HttpCacheManager` предоставляет статистику попаданий и промахов:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Выводите её в инструментах разработчика или на дашборде метрик.

## Совместимость с React Query {#react-query-parity}

API QueryCache в netron-react намеренно спроектирован совместимым с TanStack Query на верхнем уровне — если вы работали с React Query, знакомая ментальная модель полностью переносится. Отличия:

- Ключ кэша имеет структуру `[service, method, args]`, а не произвольный формат.
- В основе лежит netron-browser, а не прямой вызов fetch.
- Подписка выполняется через хуки `useService` / `useQuery` с тем же форматом результата.

## Лучшие практики {#best-practices}

- **`staleTime` ≥ 30 с** для большинства запросов на чтение — избавляет от лишних повторных загрузок.
- **`refetchOnWindowFocus: true`** для дашбордов и панелей администрирования — поддерживает данные актуальными после возвращения на вкладку.
- **Оптимистичные обновления** для мутаций с быстрым откликом — но обязательно выполняйте инвалидацию после завершения (`settled`), чтобы прийти к согласованному состоянию с сервером.
- **Инвалидируйте по максимально широкому разумному ключу** после мутаций — инвалидация `['users']` после создания пользователя охватывает вызовы `list`, `count` и `getUser`.
- **Используйте теги для клиентов без React** — с ними проще работать, чем с шаблонами ключей.
- **Не кэшируйте изменяющие вызовы.** Операции `delete` и `update` никогда не должны читать из кэша.

## Антипаттерны {#anti-patterns}

- **`staleTime: 0` повсеместно.** Сводит на нет смысл кэширования; при каждом монтировании выполняется повторный запрос.
- **`cacheTime: Infinity`.** Кэш растёт бесконтрольно, а первый вызов после перезагрузки страницы всё равно остаётся холодным.
- **Ручная запись в кэш из нескольких компонентов.** Используйте инвалидацию; ручные записи приводят к расхождению состояния.
- **Кэширование списков с пагинацией без учёта страницы в ключе.** `[users, list, {page: 1}]` и `[users, list, {page: 2}]` должны быть отдельными ключами.
- **Инвалидация после каждого нажатия клавиши.** Используйте debounce или перенесите её на `onBlur`.

## Смотрите также {#see-also}

- [Браузерный клиент](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent-интерфейс `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибэкенд](./multi-backend.md) — общий кэш между бэкендами
