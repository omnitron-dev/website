---
sidebar_position: 6
id: "ru/frontend/netron/caching"
slug: "/ru/docs/frontend/netron/caching"
title: "Кэширование"
description: "LRU-кэш, стратегия stale-while-revalidate и инвалидация по тегам."
locale: "ru"
canonicalId: "frontend/netron/caching"
canonicalSha256: "40adc27c19c96b56"
---

# Кэширование {#caching}

netron-browser кэширует HTTP-ответы через свой **fluent HTTP-интерфейс** (`HttpCacheManager`); netron-react добавляет поверх него кэш запросов с подписками, учитывающими жизненный цикл React.

## Два уровня кэша {#two-cache-layers}

| Уровень | Когда использовать |
| ------- | ------------------ |
| **Fluent-кэш netron-browser** (`HttpCacheManager`) | Обычный JS / веб-воркеры / HTTP-клиенты без React |
| **QueryCache в netron-react** | Приложения React — используется хуком `useQuery` |

Оба уровня разделяют общую семантику TTL, stale-while-revalidate и инвалидации по тегам. Выберите один из них — не допускайте двойного кэширования.

> Fluent-кэш включается явно для каждого вызова (`.cache(...)`) у сервиса,
> полученного через `peer.queryFluentInterface(...)`. Базовый путь через
> `createClient()` / `HttpClient` **не** выполняет кэширование (в
> `NetronClientOptions.http` нет параметров кэширования; лишь в мультибэкенд-параметрах
> `HttpBackendOptions` сохраняются неактивные устаревшие поля `caching`/`cacheTTL`/`batching`).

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

| Параметр | По умолчанию | Назначение |
| -------- | ------------ | ---------- |
| `staleTime` | `0` | Время актуальности данных в мс; пока данные свежие, повторная загрузка при монтировании/подписке не выполняется |
| `cacheTime` | `5 * 60_000` | Время в мс до удаления из кэша после размонтирования последнего подписчика |
| `refetchOnWindowFocus` | `true` | Повторно запрашивать данные при возвращении фокуса на вкладку |
| `refetchOnReconnect` | `true` | Повторно запрашивать данные при переподключении WS или сети |
| `refetchInterval` | `false` | Интервал периодического обновления в мс (разделяет один таймер на `(cache, delay, queryKey)` между наблюдателями; пропускает тики при активном/поставленном в очередь/отложенном по backoff запросе и при некорректных значениях или значениях `> 2_147_483_647` мс) |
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
считаются одинаковыми. Низкоуровневые вспомогательные функции сопоставления ключей и пакетного обновления (`hashQueryKey`,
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

Методы фильтрации в стиле TanStack находятся на **клиенте**;
низкоуровневые методы чтения и записи находятся в **QueryCache**
(`client.getQueryCache()`):

| Метод | Расположение | Действие |
| ----- | ------------ | -------- |
| `getQueryCache().get(key)` | кэш | Прочитать кэшированные данные без подписки |
| `getQueryCache().set(key, data)` | кэш | Записать данные напрямую в кэш и вытеснить выполняющиеся чтения для этого ключа |
| `getQueryCache().setError(key, error)` | кэш | Зафиксировать явное состояние ошибки в записи запроса |
| `getQueryCache().getReadStats()` | кэш | Агрегированные счётчики допуска чтений (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — без ключей, пользователей и полезных нагрузок |
| `invalidateQueries(filters)` | клиент | Пометить подходящие обычные и бесконечные запросы как устаревшие, сохраняя кэшированные значения видимыми; активные подписчики выполняют повторную загрузку (бесконечные запросы обновляют сохранённые страницы по порядку и фиксируют их вместе) |
| `removeQueries(filters)` | клиент | Удалить из кэша |
| `cancelQueries(filters)` | клиент | Прервать выполняющиеся запросы, соответствующие фильтру |
| `prefetchQuery(key, (signal) => ..., opts?)` | клиент | Прогреть кэш без рендеринга; присоединяется к уже выполняющемуся чтению, даже если очередь заполнена, иначе при переполнении пропускает запрос без выделения состояния кэша |
| `resetQueryScope()` | клиент | Увеличить ревизию области видимости запросов (`getQueryScopeRevision()`), очистить кэши запросов и мутаций и уведомить провайдеры |
| `clear()` | клиент | Очистить всё |

Прямые записи (`set`) и инвалидация вытесняют выполняющиеся чтения и подают сигнал
отмены, чтобы запоздалый ответ от более раннего запроса не смог перезаписать более новое
состояние. Каждый снимок запроса отслеживает `QueryRead` (`lastReadRevision: number` и
`isReadConfirmed: boolean`): `lastReadRevision` монотонно увеличивается один раз при каждом
принятом чтении кэша для всех наблюдателей, тогда как локальные записи (`set`/`update`),
`invalidate`, `setError`, задержка перед повтором (`onBackoff`) и гидратация SSR сбрасывают
`isReadConfirmed` в `false` без отката `lastReadRevision`. Повторное монтирование
с сохранёнными данными и зафиксированной ошибкой отображает статус `'error'`, а не
скрывает неудачное фоновое чтение. Обычные и бесконечные запросы хранятся в отдельных записях кэша, при этом
методы фильтрации клиента (`invalidateQueries`, `removeQueries`, `cancelQueries`)
сопоставляют оба типа по одному и тому же `QueryFilters`.

### Границы учётных записей и прав доступа {#account-and-permission-boundaries}

После того как транспорт завершит любое обновление токена, итоговый ответ `401` или `403` очищает
как обычные, так и бесконечные записи для этого точного ключа запроса (включая сохранённые
страницы и курсоры) и сбрасывает любую копию, отображаемую через `keepPreviousData`. Временный
сбой может оставить видимым последний успешный ответ, тогда как после отказа в доступе
последующий сбой сохранит результат пустым.

Когда сервер отправляет событие об отзыве доступа до следующего чтения, немедленно пометьте
затронутый ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

Вызов `setError` отменяет ожидающие чтения для этого ключа, чтобы запоздалый ответ не смог
снова заполнить его, а наблюдатели игнорируют `initialData` и `placeholderData`, пока
отказ остаётся в кэше, до следующего успешного чтения или явной записи.

Начиная с Omnitron 0.4.42, `NetronReactClient` автоматически отслеживает настроенный
`AuthenticationClient` через `watchAuthScope` (используя `WeakRef`, чтобы клиент
не удерживался в памяти) и сбрасывает кэши запросов и мутаций при каждом изменении
аутентифицированной области видимости (идентификатора пользователя, идентификатора сессии, ролей, разрешений, областей доступа,
типа/издателя/аудитории токена, непрозрачных токенов или непустых метаданных контекста).
Обычные обновления токена, сохраняющие ту же проверенную область видимости, оставляют кэш
нетронутым.

Когда ваше приложение переключает границу авторизации вне самого токена аутентификации
(например, активное рабочее пространство, тенант или организацию), явно сбросьте
область видимости кэша без разрыва транспортных соединений:

- Вызовите `client.resetQueryScope()` на однобэкендном `NetronReactClient`
  (`<NetronProvider>` задаёт ключ своего поддерева контекста через `getQueryScopeRevision()`, поэтому
  наблюдатели чисто перемонтируются, а владение транспортом остаётся за пределами этой
  границы).
- Передайте непрозрачный проп `cacheScope` (ревизию тенанта/организации/прав доступа, ни в коем случае не
  токен) в `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Включите активное рабочее пространство или тенант в ключ запроса и отключайте
  `keepPreviousData` при пересечении границ авторизации.
- Используйте [`useSensitiveQuery`](./react.md#usesensitivequery) для представлений, которые должны
  синхронно скрывать данные при событии `pagehide`, скрытии вкладки или потере фокуса окном. Чувствительные
  варианты хранятся в приватных пространствах имён кэша, изолированных от обычных записей `useQuery`
  (и исключённых из `dehydrate()`), истекают немедленно после размонтирования последнего
  наблюдателя и по-прежнему отзываются публичными методами `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll`, а также при отказах в доступе 401/403.

### Ограниченные общие чтения и отмена {#bounded-shared-reads-and-cancellation}

Каждый `QueryCache` применяет собственный `QueryScheduler` после объединения одинаковых ключей
запросов и перед отправкой RPC. Настройте ограничения через `QueryLimits` в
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

Недопустимые ограничения выбрасывают `RangeError`. Различные чтения, выходящие за пределы очереди FIFO, отклоняются
с ошибкой `QueryCapacityError` (`retryable === false`), в то время как повторные попытки удерживают тот же
слот допуска. `QueryCache` также отслеживает активных включённых читателей отдельно от
пассивных слушателей: когда последний включённый наблюдатель размонтируется или отключается,
неудерживаемое фоновое чтение прерывается после микрозадачи (сохраняя совместимость с React
StrictMode и повторной подпиской соседних компонентов). Явные вызовы `refetch()`,
`prefetchQuery()` и загрузки с `suspense: true` продолжают удерживаться после размонтирования.

Чтобы напрямую прочитать или функционально обновить кэшированное значение, используйте
`client.getQueryData(queryKey)` и `client.setQueryData(queryKey, updater)`
(который отправляет событие `'queryUpdated'` активным наблюдателям):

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

Функциональная форма `predicate` позволяет выполнять инвалидацию по возрасту,
состоянию или любому пользовательскому условию.

## Стратегия stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Порядок действий при монтировании компонента:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

Поле `isStale` возвращается в результате — компоненты могут показывать
ненавязчивый индикатор обновления, пока выполняется фоновая ревалидация.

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
1. **Отмените** выполняющиеся загрузки во избежание состояния гонки.
2. **Сделайте снимок** состояния для отката.
3. **Выполните оптимистичную запись** для мгновенного отклика интерфейса.
4. **Откатите изменения при ошибке** — восстановите снимок.
5. **Инвалидируйте после завершения** — синхронизируйте состояние с актуальными данными сервера.

## Инвалидация по тегам {#tag-based-invalidation}

Для HTTP-клиентов без React подключите `HttpCacheManager` к
пиру и помечайте вызовы тегами через fluent-метод `.cache({ tags })`:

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

- `user:<id>` — инвалидация запросов одного пользователя
- `tenant:<id>` — инвалидация запросов одного тенанта
- `entity:<type>` — инвалидация одной коллекции
- `feature:<flag>` — инвалидация при переключении флага

Одна запись кэша может иметь несколько тегов; инвалидация любого
из них удаляет запись и отсоединяет все соответствующие выполняющиеся чтения.
Метод `cache.invalidate()` также принимает регулярное выражение ключа `RegExp` или строку вида `'prefix*'` для
инвалидации по шаблону.

`HttpCacheManager` также предоставляет объект `scope`, обновляемый при вызове `clear()` (что отзывает
выполняющиеся заполнения кэша и сбрасывает область дедупликации), метод `getShared(key, fetcher, options, onEntry?, signal?)`
для объединения одновременных промахов кэша с одинаковой политикой кэширования и отсортированными тегами,
а также комбинированное вытеснение в порядке записи по `maxEntries` + `maxSizeBytes` (слишком крупные
записи минуют хранилище и очищают более старое значение по этому ключу без вытеснения
несвязанных записей). В `QueryBuilder` вызов `.dedupe(intentId)` ограничивает дедупликацию выполняющихся
запросов кортежем `(transport, cacheManager.scope, service, method, intent, optimistic)`
(оптимистичная запись дедуплицируется только при явном вызове `.dedupe(intentId)`),
`.optimistic()` и `.background()` нельзя сочетать, а `.invalidateOn(tags)`
однократно инвалидирует теги при успехе в рамках исходного `cacheManager.scope`.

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
она отрендерилась мгновенно. Функция `fetcher` получает `AbortSignal`;
`prefetchQuery` присоединяется к уже выполняющемуся чтению по тому же ключу, даже если очередь чтений
заполнена, а в остальных случаях при исчерпании ёмкости пропускает загрузку без выделения состояния кэша (увеличивая
`getReadStats().rejected`).

## Статистика кэша {#cache-stats}

Fluent-менеджер `HttpCacheManager` предоставляет статистику попаданий и промахов:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Выводите её в инструментах разработчика или на панели метрик.

## Совместимость с React Query {#react-query-parity}

API QueryCache в netron-react намеренно совместим с TanStack
Query на верхнем уровне — если вы пользовались React
Query, ментальная модель переносится напрямую. Отличия:

- Ключ кэша имеет вид `[service, method, args]`, а не произвольный формат.
- В основе лежит netron-browser, а не сырой fetch.
- Подписка выполняется через хуки `useService` / `useQuery` с тем же форматом результата.

## Рекомендации {#best-practices}

- **Устанавливайте `staleTime` ≥ 30 с** для большинства запросов на чтение — это избавляет от лишних
  повторных загрузок.
- **Используйте `refetchOnWindowFocus: true`** для дашбордов и панелей
  администрирования — это поддерживает актуальность данных при возврате на вкладку.
- **Применяйте оптимистичные обновления** для мутаций с быстрым откликом — но
  всегда выполняйте инвалидацию после завершения, чтобы состояние сошлось с данными сервера.
- **Инвалидируйте по максимально широкому разумному ключу** после мутаций —
  инвалидация `['users']` после создания пользователя затронет вызовы `list`,
  `count` и `getUser`.
- **Используйте теги для клиентов без React** — с ними проще работать,
  чем с шаблонами ключей.
- **Не кэшируйте изменяющие вызовы.** Операции `delete` и `update` никогда не должны
  читать из кэша.

## Антипаттерны {#anti-patterns}

- **`staleTime: 0` везде.** Сводит кэширование на нет: при каждом монтировании
  выполняется повторный запрос.
- **`cacheTime: Infinity`.** Кэш растёт неограниченно; при этом первый вызов
  после перезагрузки страницы всё равно остаётся холодным.
- **Ручная запись в кэш из нескольких компонентов.** Используйте
  инвалидацию — при ручной записи данные начинают расходиться.
- **Кэширование списков с пагинацией без учёта страницы в ключе.**
  `[users, list, {page: 1}]` и `[users, list, {page: 2}]`
  должны быть отдельными ключами.
- **Инвалидация после каждого нажатия клавиши.** Используйте debounce или
  перенесите её в `onBlur`.

## Смотрите также {#see-also}

- [Браузерный клиент](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent-интерфейс `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Работа с несколькими бэкендами](./multi-backend.md) — общий кэш для нескольких бэкендов
