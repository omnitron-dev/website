---
sidebar_position: 6
id: "ru/frontend/netron/caching"
slug: "/ru/docs/frontend/netron/caching"
title: "Кэширование"
description: "LRU-кэш, стратегия stale-while-revalidate, инвалидация по тегам."
locale: "ru"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# Кэширование {#caching}

netron-browser кэширует HTTP-ответы через свой **fluent HTTP-интерфейс** (`HttpCacheManager`); netron-react добавляет поверх него кэш запросов с подписками, учитывающими жизненный цикл React.

## Два уровня кэширования {#two-cache-layers}

| Уровень | Когда использовать |
| ----- | ----------- |
| **Fluent-кэш netron-browser** (`HttpCacheManager`) | Чистый JS / веб-воркеры / HTTP-клиенты без React |
| **QueryCache в netron-react** | React-приложения — используется хуком `useQuery` |

Оба уровня разделяют одну и ту же семантику TTL, stale-while-revalidate и инвалидации по тегам. Выберите один из них — не выполняйте двойное кэширование.

> Fluent-кэш включается явно для каждого вызова (`.cache(...)`) у сервиса, полученного через `peer.queryFluentInterface(...)`. Базовый путь `createClient()` / `HttpClient` кэширование **не** выполняет — его параметры `http.caching` / `http.cacheTTL` в настоящее время неактивны.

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
| `staleTime` | `0` | Данные считаются свежими в течение N мс; пока они свежие, повторный запрос при подписке не выполняется |
| `cacheTime` | `5 * 60_000` | Удалить запись из кэша через N мс после отписки последнего подписчика |
| `refetchOnMount` | `true` | Повторно запрашивать данные при монтировании компонента, подписывающегося на этот ключ |
| `refetchOnWindowFocus` | `true` | Повторно запрашивать данные, когда вкладка снова получает фокус |
| `refetchOnReconnect` | `true` | Повторно запрашивать данные при переподключении WS / сети |
| `refetchInterval` | `false` | Периодический повторный запрос в мс (пропускает выполняющиеся в данный момент ключи и некорректные значения или значения `> 2_147_483_647` мс) |
| `refetchIntervalInBackground` | `false` | Продолжать периодический опрос, пока вкладка скрыта (`document.hidden`) |
| `enabled` | `true` | Пропустить выполнение запроса при значении `false` |
| `placeholderData` | — | Начальное значение до завершения первой загрузки |
| `select` | — | Преобразование `data` для конкретной подписки |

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

Аргументы сравниваются методом глубокого равенства — `{a:1, b:2}` и `{b:2, a:1}` совпадают. Низкоуровневые вспомогательные функции для сопоставления ключей и пакетирования (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) также можно импортировать напрямую из `@omnitron-dev/netron-react/cache`.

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

Методы фильтрации в стиле TanStack находятся в **клиенте**, а низкоуровневые методы чтения и записи — в **QueryCache** (`client.getQueryCache()`):

| Метод | Где находится | Действие |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | кэш | Прочитать закэшированные данные без оформления подписки |
| `getQueryCache().set(key, data)` | кэш | Записать данные в кэш напрямую и отменить выполняющиеся в данный момент операции чтения для этого ключа |
| `getQueryCache().setError(key, error)` | кэш | Записать явное состояние ошибки в запись запроса |
| `getQueryCache().getReadStats()` | кэш | Агрегированные счётчики допуска операций чтения (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — без ключей, пользователей и полезных данных |
| `invalidateQueries(filters)` | клиент | Пометить совпадающие обычные и бесконечные запросы как устаревшие, сохраняя закэшированные значения видимыми; активные подписчики выполняют повторный запрос (бесконечные запросы обновляют сохранённые страницы по порядку и фиксируют изменения вместе) |
| `removeQueries(filters)` | клиент | Удалить из кэша |
| `cancelQueries(filters)` | клиент | Прервать выполняющиеся запросы, соответствующие фильтру |
| `prefetchQuery(key, (signal) => ..., opts?)` | клиент | Прогреть кэш без рендеринга; присоединяется к уже ожидающему чтению даже при заполненной очереди, в противном случае пропускает выполнение без выделения состояния в кэше при перегрузке |
| `resetQueryScope()` | клиент | Увеличить ревизию области видимости запросов (`getQueryScopeRevision()`), очистить кэши запросов и мутаций и уведомить провайдеры |
| `clear()` | клиент | Удалить всё |

Прямая запись (`set`) и инвалидация вытесняют выполняющиеся операции чтения и сигнализируют об их отмене, чтобы запоздавший ответ от более раннего запроса не смог перезаписать более новое состояние. Обычные и бесконечные запросы хранят отдельные записи в кэше, тогда как методы фильтрации клиента (`invalidateQueries`, `removeQueries`, `cancelQueries`) находят оба типа по одному и тому же `QueryFilters`.

### Границы учётных записей и прав доступа {#account-and-permission-boundaries}

После того как транспорт завершит любое обновление токена, итоговый ответ `401` или `403` очищает как обычные, так и бесконечные записи для этого точного ключа запроса (включая сохранённые страницы и курсоры) и сбрасывает любую копию, отображаемую через `keepPreviousData`. При кратковременном сбое последний успешный ответ может оставаться видимым, однако после отказа в доступе последующий сбой оставляет результат пустым.

Если сервер отправляет событие отзыва доступа до следующего чтения, немедленно пометьте затронутый ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` отменяет ожидающие операции чтения для этого ключа, чтобы запоздавший ответ не смог заново заполнить запись, а наблюдатели игнорируют `initialData` и `placeholderData`, пока отказ остаётся в кэше, вплоть до последующего успешного чтения или явной записи.

Начиная с Omnitron 0.4.42, `NetronReactClient` автоматически отслеживает настроенный для него `AuthenticationClient` через `watchAuthScope` (используя `WeakRef`, чтобы клиент не удерживался в памяти) и сбрасывает кэши запросов и мутаций при каждом изменении аутентифицированной области видимости (идентификатора пользователя, идентификатора сессии, ролей, разрешений, областей доступа, типа/издателя/аудитории токена, непрозрачных токенов или непустых метаданных контекста). Обычные обновления токена, сохраняющие ту же проверенную область видимости, оставляют кэш нетронутым.

Если ваше приложение переключает границу авторизации вне самого токена аутентификации (например, активное рабочее пространство, тенанта или организацию), явно сбросьте область видимости кэша без разрыва транспортных соединений:

- Вызовите `client.resetQueryScope()` у `NetronReactClient` с одним бэкендом (`<NetronProvider>` задаёт ключ своему поддереву контекста через `getQueryScopeRevision()`, благодаря чему наблюдатели чисто перемонтируются, пока владение транспортом остаётся за пределами этой границы).
- Передайте непрозрачный проп `cacheScope` (ревизию тенанта, организации или разрешений, но никогда не токен) в `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Включайте активное рабочее пространство или тенанта в ключ запроса и отключайте `keepPreviousData` при пересечении границ авторизации.

### Ограничение параллельных чтений и отмена {#bounded-shared-reads-and-cancellation}

Каждый экземпляр `QueryCache` применяет собственный `QueryScheduler` после объединения одинаковых ключей запросов и перед отправкой RPC. Настройте ограничения через `QueryLimits` в `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) или `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Некорректные ограничения выбрасывают `RangeError`. Различные операции чтения сверх очереди FIFO отклоняются с ошибкой `QueryCapacityError` (`retryable === false`), тогда как повторные попытки удерживают тот же слот допуска. `QueryCache` также отслеживает активных включённых читателей отдельно от пассивных слушателей: когда последний включённый наблюдатель размонтируется или отключается, неудерживаемое фоновое чтение прерывается спустя микрозадачу (что сохраняет корректную работу React StrictMode и повторной подписки соседних компонентов). Явные вызовы `refetch()`, `prefetchQuery()` и загрузки с `suspense: true` продолжают удерживаться после размонтирования.

Чтобы обновить закэшированное значение функционально, выполните чтение и последующую запись:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Шаблоны фильтрации {#filter-patterns}

Методы фильтрации клиента принимают объект `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. По умолчанию `queryKey` выполняет сопоставление по префиксу; добавьте `exact: true` для точного совпадения.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функциональная форма `predicate` позволяет выполнять инвалидацию по возрасту записи, её состоянию или любому пользовательскому условию.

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

Шаблон:
1. **Отмена (Cancel)** — чтобы избежать состояния гонки с выполняющимися запросами.
2. **Снимок (Snapshot)** — для отката.
3. **Оптимистичная запись** — для мгновенного отклика интерфейса.
4. **Откат при ошибке** — восстановление сохранённого снимка.
5. **Инвалидация после завершения (`onSettled`)** — повторная синхронизация с истинным состоянием сервера.

## Инвалидация по тегам {#tag-based-invalidation}

Для HTTP-клиентов без React подключите `HttpCacheManager` к peer и помечайте вызовы тегами через fluent-метод `.cache({ tags })`:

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

Одна запись кэша может содержать несколько тегов; инвалидация любого из них удаляет запись. `cache.invalidate()` также принимает `RegExp` для ключа или строку `'prefix*'` для инвалидации по шаблону.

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

Когда пользователь наводит курсор на ссылку, заранее загрузите данные целевой страницы, чтобы она отрендерилась мгновенно. Функция `fetcher` получает `AbortSignal`; `prefetchQuery` присоединяется к уже ожидающему чтению для того же ключа, даже если очередь чтения заполнена, а в противном случае пропускает выполнение без выделения состояния в кэше (увеличивая `getReadStats().rejected`), когда пропускная способность исчерпана.

## Статистика кэша {#cache-stats}

Fluent-менеджер `HttpCacheManager` предоставляет статистику попаданий и промахов (hit/miss):

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Выводите её в devtools или на дашборд метрик.

## Совместимость с React Query {#react-query-parity}

API `QueryCache` в netron-react намеренно совместим с TanStack Query на верхнем уровне — если вы пользовались React Query, ментальная модель переносится напрямую. Отличия:

- Ключ кэша имеет вид `[service, method, args]`, а не произвольную форму.
- В основе лежит netron-browser, а не обычный fetch.
- Подписка выполняется через хуки `useService` / `useQuery`; структура ответа такая же.

## Лучшие практики {#best-practices}

- **`staleTime` ≥ 30 с** для большинства запросов на чтение — избавляет от лишних повторных загрузок.
- **`refetchOnWindowFocus: true`** для дашбордов и административных панелей — поддерживает актуальность данных после возвращения на вкладку.
- **Оптимистичные обновления** для мутаций с быстрым откликом — но всегда выполняйте инвалидацию после завершения, чтобы данные сошлись с состоянием сервера.
- **Инвалидируйте по самому широкому разумному ключу** после мутаций — инвалидация `['users']` после создания пользователя затрагивает вызывающие стороны `list`, `count` и `getUser`.
- **Используйте теги для клиентов без React** — о них проще рассуждать, чем о шаблонах ключей.
- **Не кэшируйте мутирующие вызовы.** `delete` / `update` никогда не должны читать данные из кэша.

## Антипаттерны {#anti-patterns}

- **`staleTime: 0` повсюду.** Сводит на нет смысл кэширования; каждое монтирование вызывает повторный запрос.
- **`cacheTime: Infinity`.** Кэш растёт неограниченно; первый вызов после перезагрузки страницы всё равно будет холодным.
- **Ручная запись в кэш из нескольких компонентов.** Используйте инвалидацию; ручные записи приводят к расхождению данных.
- **Кэширование списков с пагинацией без учёта страницы в ключе.** `[users, list, {page: 1}]` и `[users, list, {page: 2}]` должны быть разными ключами.
- **Инвалидация после каждого нажатия клавиши.** Используйте debounce или перенесите её в `onBlur`.

## См. также {#see-also}

- [Браузерный клиент](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибэкенд](./multi-backend.md) — общий кэш для нескольких бэкендов
