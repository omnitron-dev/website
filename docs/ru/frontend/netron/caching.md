---
sidebar_position: 6
id: "ru/frontend/netron/caching"
slug: "/ru/docs/frontend/netron/caching"
title: "Кэширование"
description: "LRU-кэш, stale-while-revalidate, инвалидация по тегам."
locale: "ru"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# Кэширование {#caching}

`netron-browser` кэширует HTTP-ответы через свой **fluent HTTP-интерфейс** (`HttpCacheManager`), а `netron-react` добавляет поверх него кэш запросов с поддержкой подписок для React.

## Два уровня кэширования {#two-cache-layers}

| Уровень | Когда использовать |
| ------- | ------------------ |
| **Fluent-кэш netron-browser** (`HttpCacheManager`) | Vanilla JS / web workers / HTTP-клиенты без React |
| **QueryCache в netron-react** | React-приложения — используется хуком `useQuery` |

Оба уровня разделяют общую семантику TTL / stale-while-revalidate / инвалидации по тегам. Выберите один из них — не допускайте двойного кэширования.

> Fluent-кэш включается явно для каждого вызова (`.cache(...)`) на сервисе, полученном через `peer.queryFluentInterface(...)`. Базовый путь `createClient()` / `HttpClient` кэширование **не** выполняет — его опции `http.caching` / `http.cacheTTL` в настоящее время неактивны.

## QueryCache в netron-react {#netron-react-querycache}

Используется автоматически каждым вызовом `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Опция | По умолчанию | Значение |
| ----- | ------------ | -------- |
| `staleTime` | `0` | Данные считаются свежими N мс; пока они свежие, повторный запрос при подписке не выполняется |
| `cacheTime` | `5 * 60_000` | Удалить из кэша через N мс после отмонтирования последнего подписчика |
| `refetchOnMount` | `true` | Повторно запрашивать данные при монтировании компонента, подписывающегося на этот ключ |
| `refetchOnWindowFocus` | `true` | Повторно запрашивать данные при возвращении фокуса на вкладку |
| `refetchOnReconnect` | `true` | Повторно запрашивать данные при переподключении WS / сети |
| `refetchInterval` | `false` | Периодический повторный запрос в мс (разделяет один таймер на `(cache, delay, queryKey)` между наблюдателями; пропускает тики во время выполнения, ожидания в очереди или backoff, а также некорректные значения и значения `> 2_147_483_647` мс) |
| `refetchIntervalInBackground` | `false` | Продолжать периодический опрос, пока вкладка скрыта (`document.hidden`) |
| `enabled` | `true` | Пропускать запрос при значении `false` |
| `placeholderData` | — | Начальное значение до завершения первой загрузки |
| `select` | — | Преобразование `data` для конкретной подписки |

### Ключ кэша {#cache-key}

Генерируется из `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Аргументы сравниваются методом глубокого равенства (deep-equal) — `{a:1, b:2}` и `{b:2, a:1}` совпадают. Низкоуровневые вспомогательные функции для сопоставления ключей и батчинга (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) также можно импортировать напрямую из `@omnitron-dev/netron-react/cache`.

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

Методы фильтрации в стиле TanStack находятся на **клиенте**, а низкоуровневые методы чтения и записи — на **QueryCache** (`client.getQueryCache()`):

| Метод | Расположение | Эффект |
| ----- | ------------ | ------ |
| `getQueryCache().get(key)` | кэш | Прочитать закэшированные данные без оформления подписки |
| `getQueryCache().set(key, data)` | кэш | Записать данные в кэш напрямую и вытеснить выполняющиеся чтения для этого ключа |
| `getQueryCache().setError(key, error)` | кэш | Записать явное состояние ошибки в запись запроса |
| `getQueryCache().getReadStats()` | кэш | Сводные счётчики допуска на чтение (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — без ключей, пользователей или полезных нагрузок |
| `invalidateQueries(filters)` | клиент | Пометить подходящие обычные и бесконечные (infinite) запросы как устаревшие, сохраняя закэшированные значения видимыми; активные подписчики выполнят повторный запрос (бесконечные запросы обновляют сохранённые страницы по порядку и фиксируются вместе) |
| `removeQueries(filters)` | клиент | Удалить из кэша |
| `cancelQueries(filters)` | клиент | Прервать выполняющиеся запросы, соответствующие фильтру |
| `prefetchQuery(key, (signal) => ..., opts?)` | клиент | Прогреть кэш без рендеринга; присоединяется к уже ожидающему чтению, даже если очередь переполнена, иначе пропускает операцию без выделения состояния кэша при перегрузке |
| `resetQueryScope()` | клиент | Увеличить ревизию области запросов (`getQueryScopeRevision()`), очистить кэши запросов и мутаций и уведомить провайдеры |
| `clear()` | клиент | Удалить всё |

Прямые записи (`set`) и инвалидация вытесняют выполняющиеся чтения и подают сигнал отмены, чтобы запоздавший ответ от более раннего запроса не смог перезаписать более новое состояние. Каждый снимок запроса отслеживает `QueryRead` (`lastReadRevision: number` и `isReadConfirmed: boolean`): `lastReadRevision` монотонно увеличивается один раз за каждое принятое чтение кэша между наблюдателями, тогда как локальные записи (`set`/`update`), `invalidate`, `setError`, задержка повторной попытки (`onBackoff`) и SSR-гидратация сбрасывают `isReadConfirmed` в `false` без отката `lastReadRevision`. Повторное монтирование с сохранёнными данными и записанной ошибкой отображает статус `'error'`, а не скрывает неудачное фоновое чтение. Обычные и бесконечные запросы хранят раздельные записи кэша, тогда как методы фильтрации клиента (`invalidateQueries`, `removeQueries`, `cancelQueries`) сопоставляют оба типа по одному и тому же `QueryFilters`.

### Границы учётных записей и прав доступа {#account-and-permission-boundaries}

После того как транспорт завершит любое обновление токена, итоговый ответ `401` или `403` очищает как обычные, так и бесконечные записи для этого точного ключа запроса (включая сохранённые страницы и курсоры) и сбрасывает любую копию, отображаемую через `keepPreviousData`. Временный сбой может оставить последний успешный ответ видимым, тогда как после отказа в доступе последующий сбой сохранит результат пустым.

Когда сервер отправляет событие об отзыве доступа до следующего чтения, немедленно пометьте затронутый ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` отменяет ожидающие чтения для этого ключа, чтобы запоздавший ответ не смог заново заполнить его, а наблюдатели игнорируют `initialData` и `placeholderData`, пока отказ закэширован — до следующего успешного чтения или явной записи.

Начиная с Omnitron 0.4.42, `NetronReactClient` автоматически отслеживает настроенный `AuthenticationClient` через `watchAuthScope` (используя `WeakRef`, чтобы клиент не удерживался в памяти) и сбрасывает кэши запросов и мутаций при каждом изменении аутентифицированной области (ID пользователя, ID сессии, роли, разрешения, scope-ы, тип/издатель/аудитория токена, непрозрачные токены или непустые метаданные контекста). Обычные обновления токена, сохраняющие ту же проверенную область, оставляют кэш нетронутым.

Если ваше приложение переключает границу авторизации вне самого токена аутентификации (например, активное рабочее пространство, тенант или организацию), явно сбросьте область кэша, не разрывая транспортные соединения:

- Вызовите `client.resetQueryScope()` на `NetronReactClient` с одним бэкендом (`<NetronProvider>` привязывает ключ своего поддерева контекста к `getQueryScopeRevision()`, поэтому наблюдатели корректно перемонтируются, пока владение транспортом остаётся за пределами этой границы).
- Передайте непрозрачный проп `cacheScope` (ревизию тенанта, организации или прав доступа, но ни в коем случае не токен) в `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Включайте активное рабочее пространство или тенант в ключ запроса и отключайте `keepPreviousData` при пересечении границ авторизации.
- Используйте [`useSensitiveQuery`](./react.md#usesensitivequery) для представлений, которые должны синхронно скрывать данные при `pagehide`, скрытии вкладки или потере фокуса окна. Чувствительные варианты живут в приватных пространствах имён кэша, изолированных от обычных записей `useQuery` (и исключённых из `dehydrate()`), истекают немедленно после отмонтирования последнего наблюдателя и всё так же отзываются публичными методами `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` и отказами доступа `401`/`403`.

### Ограниченное совместное чтение и отмена {#bounded-shared-reads-and-cancellation}

Каждый `QueryCache` применяет собственный `QueryScheduler` после объединения (coalescing) по ключу запроса и перед отправкой RPC. Настройте ограничения через `QueryLimits` в `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) или в `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Некорректные ограничения выбрасывают `RangeError`. Различные чтения, выходящие за пределы FIFO-очереди, отклоняются с `QueryCapacityError` (`retryable === false`), тогда как повторные попытки удерживают тот же слот допуска. `QueryCache` также отслеживает активных включённых читателей отдельно от пассивных слушателей: когда последний включённый наблюдатель отмонтируется или отключается, неудерживаемое фоновое чтение прерывается после микрозадачи (сохраняя совместимость с React StrictMode и повторной подпиской соседних компонентов). Явные вызовы `refetch()`, `prefetchQuery()` и запросы с `suspense: true` остаются удержанными после отмонтирования.

Чтобы функционально обновить закэшированное значение, прочитайте его и запишите обратно:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Шаблоны фильтрации {#filter-patterns}

Методы фильтрации клиента принимают объект `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. По умолчанию `queryKey` сопоставляется по префиксу; добавьте `exact: true` для точного совпадения.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функциональная форма `predicate` позволяет выполнять инвалидацию по возрасту, состоянию или любому пользовательскому условию.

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

Свойство `isStale` доступно в результате — компоненты могут отображать ненавязчивый индикатор «обновления», пока выполняется stale-while-revalidate.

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

Паттерн:
1. **Отмена (Cancel)** — чтобы избежать гонки с выполняющимися запросами.
2. **Снимок (Snapshot)** — для отката.
3. **Оптимистичная запись (Optimistic write)** — для мгновенного отклика интерфейса.
4. **Откат при ошибке (Rollback on error)** — восстановление снимка.
5. **Инвалидация по завершении (Invalidate on settled)** — повторная синхронизация с истинным состоянием на сервере.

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

Теги — это произвольные строки; типичные шаблоны:

- `user:<id>` — инвалидировать запросы одного пользователя
- `tenant:<id>` — инвалидировать запросы одного тенанта
- `entity:<type>` — инвалидировать одну коллекцию
- `feature:<flag>` — инвалидировать при переключении флага

Одна запись кэша может нести несколько тегов; инвалидация любого из них удаляет запись и отсоединяет все соответствующие выполняющиеся ожидающие чтения. `cache.invalidate()` также принимает `RegExp` ключа или строку `'prefix*'` для инвалидации по шаблону.

`HttpCacheManager` также предоставляет объект `scope`, который ротируется при `clear()` (отзывая выполняющиеся заполнения и сбрасывая область дедупликации), метод `getShared(key, fetcher, options, onEntry?, signal?)` для объединения конкурентных промахов с совпадающей политикой кэширования и отсортированными тегами, а также комбинированное вытеснение в порядке записи по `maxEntries` + `maxSizeBytes` (слишком крупные записи обходят хранилище и очищают любое более старое значение по этому ключу без вытеснения несвязанных записей). В `QueryBuilder` метод `.dedupe(intentId)` ограничивает дедупликацию выполняющихся запросов кортежем `(transport, cacheManager.scope, service, method, intent, optimistic)` (оптимистичная запись дедуплицируется только при наличии явного `.dedupe(intentId)`), `.optimistic()` и `.background()` нельзя комбинировать, а `.invalidateOn(tags)` инвалидирует теги один раз при успехе в рамках исходного `cacheManager.scope`.

## Предзагрузка {#prefetching}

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

Когда пользователь наводит курсор на ссылку, предзагрузите данные целевой страницы, чтобы переход отобразился мгновенно. Функция `fetcher` получает `AbortSignal`; `prefetchQuery` присоединяется к уже ожидающему чтению для того же ключа, даже если очередь чтения заполнена, и в противном случае пропускает операцию без выделения состояния кэша (увеличивая `getReadStats().rejected`), когда пропускная способность исчерпана.

## Статистика кэша {#cache-stats}

Fluent-менеджер `HttpCacheManager` предоставляет статистику попаданий и промахов:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Выводите её в инструменты разработчика или на панель метрик.

## Совместимость с React Query {#react-query-parity}

API `QueryCache` в `netron-react` намеренно совместим с TanStack Query на верхнем уровне — если вы пользовались React Query, ментальная модель переносится напрямую. Отличия:

- Ключ кэша имеет вид `[service, method, args]`, а не произвольный формат.
- В основе лежит `netron-browser`, а не обычный `fetch`.
- Подписка выполняется через хуки `useService` / `useQuery`; форма ответа та же.

## Лучшие практики {#best-practices}

- **`staleTime` ≥ 30 с** для большинства запросов на чтение — избавляет от лишних повторных запросов.
- **`refetchOnWindowFocus: true`** для дашбордов и административных панелей — поддерживает актуальность данных после возвращения на вкладку.
- **Оптимистичные обновления** для мутаций с быстрым откликом — но всегда выполняйте инвалидацию по завершении, чтобы сойтись с состоянием сервера.
- **Инвалидируйте по максимально широкому разумному ключу** после мутаций — инвалидация `['users']` после создания пользователя затрагивает вызывающие стороны `list`, `count` и `getUser`.
- **Используйте теги для клиентов без React** — о них проще рассуждать, чем о шаблонах ключей.
- **Не кэшируйте мутирующие вызовы.** `delete` / `update` никогда не должны читать из кэша.

## Антипаттерны {#anti-patterns}

- **`staleTime: 0` повсюду.** Сводит на нет кэширование: каждое монтирование
  вызывает повторный запрос.
- **`cacheTime: Infinity`.** Кэш растёт неограниченно; при этом первый вызов
  после перезагрузки страницы всё равно будет холодным.
- **Ручная запись в кэш из нескольких компонентов.** Используйте
  инвалидацию — ручные записи со временем расходятся.
- **Кэширование списков с пагинацией без учёта страницы в ключе.**
  `[users, list, {page: 1}]` и `[users, list, {page: 2}]`
  должны быть раздельными ключами.
- **Инвалидация после каждого нажатия клавиши.** Используйте debounce или
  перенесите её в `onBlur`.

## Смотрите также {#see-also}

- [Браузерный клиент](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — цепочечный интерфейс `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибэкенд](./multi-backend.md) — общий кэш для нескольких бэкендов
