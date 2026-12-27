---
sidebar_position: 6
id: "ru/frontend/netron/caching"
slug: "/ru/docs/frontend/netron/caching"
title: "Кэширование"
description: "LRU-кэш, стратегия stale-while-revalidate, инвалидация по тегам."
locale: "ru"
canonicalId: "frontend/netron/caching"
canonicalSha256: "d8b21813dec01133"
---

# Кэширование {#caching}

netron-browser кэширует HTTP-ответы через свой **fluent HTTP-интерфейс** (`HttpCacheManager`); netron-react добавляет поверх него кэш запросов с подписками, адаптированными к React.

## Два уровня кэширования {#two-cache-layers}

| Уровень | Когда использовать |
| ------- | ------------------ |
| **fluent-кэш netron-browser** (`HttpCacheManager`) | Обычный JS / веб-воркеры / HTTP-клиенты без React |
| **QueryCache в netron-react** | React-приложения — используется хуком `useQuery` |

Оба уровня используют одинаковую семантику TTL / stale-while-revalidate / инвалидации по тегам. Выберите один из них — не кэшируйте данные дважды.

> Использование fluent-кэша включается явно для каждого вызова (`.cache(...)`) у сервиса, полученного через `peer.queryFluentInterface(...)`. Базовый путь через `createClient()` / `HttpClient` кэширование **не** выполняет — его опции `http.caching` / `http.cacheTTL` в настоящее время неактивны.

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
| `staleTime` | `0` | Данные считаются свежими в течение N мс; пока они свежие, повторный запрос при подписке не выполняется |
| `cacheTime` | `5 * 60_000` | Удалить из кэша через N мс после отписки последнего подписчика |
| `refetchOnMount` | `true` | Выполнять повторный запрос при монтировании компонента, подписывающегося на этот ключ |
| `refetchOnWindowFocus` | `false` | Выполнять повторный запрос при возвращении фокуса вкладке |
| `refetchOnReconnect` | `true` | Выполнять повторный запрос при восстановлении WS- или сетевого подключения |
| `refetchInterval` | `false` | Периодический повторный запрос в мс |
| `enabled` | `true` | Пропустить запрос, если `false` |
| `placeholderData` | — | Начальное значение до завершения первого запроса |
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

Аргументы сравниваются по глубокому равенству — `{a:1, b:2}` и `{b:2, a:1}` совпадают.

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

Методы фильтрации в стиле TanStack находятся на объекте **клиента**, а низкоуровневые методы чтения и записи — на объекте **QueryCache** (`client.getQueryCache()`):

| Метод | Где находится | Действие |
| ----- | ------------- | -------- |
| `getQueryCache().get(key)` | кэш | Прочитать кэшированные данные без подписки |
| `getQueryCache().set(key, data)` | кэш | Записать данные напрямую в кэш и отменить актуальность выполняющихся чтений для этого ключа |
| `getQueryCache().setError(key, error)` | кэш | Записать явное состояние ошибки для записи запроса |
| `invalidateQueries(filters)` | клиент | Пометить подходящие обычные и бесконечные запросы как устаревшие, сохраняя кэшированные значения видимыми; активные подписчики выполняют повторный запрос (бесконечные запросы обновляют сохранённые страницы по порядку и применяют изменения вместе) |
| `removeQueries(filters)` | клиент | Удалить из кэша |
| `cancelQueries(filters)` | клиент | Прервать выполняющиеся запросы, подходящие под фильтр |
| `prefetchQuery(key, fetcher)` | клиент | Прогреть кэш без рендеринга |
| `clear()` | клиент | Удалить всё |

Прямая запись (`set`) и инвалидация вытесняют выполняющиеся чтения и подают сигнал отмены, чтобы запоздавший ответ от более раннего запроса не мог перезаписать более новое состояние. Обычные запросы и бесконечные запросы хранятся в отдельных записях кэша, при этом методы фильтрации клиента (`invalidateQueries`, `removeQueries`, `cancelQueries`) сопоставляют оба типа по одному и тому же объекту `QueryFilters`.

### Границы учётных записей и прав доступа {#account-and-permission-boundaries}

После того как транспорт завершит любое обновление токена, итоговый ответ `401` или `403` очищает как обычные, так и бесконечные записи для этого точного ключа запроса (включая сохранённые страницы и курсоры) и сбрасывает любую копию, отображаемую через `keepPreviousData`. При временном сбое последний успешный ответ может оставаться видимым, однако после того как в доступе было отказано, последующий сбой оставит результат пустым.

Когда сервер отправляет событие об отзыве доступа до следующего чтения, немедленно пометьте затронутый ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` отменяет ожидающие чтения для этого ключа, чтобы запоздавший ответ не мог снова заполнить кэш, а наблюдатели игнорируют `initialData` и `placeholderData`, пока отказ кэширован — вплоть до последующего успешного чтения или явной записи.

Изменение учётных данных аутентификации на существующем транспорте по-прежнему не разделяет `QueryCache` автоматически. Чтобы предотвратить отображение кэшированных данных другой учётной записи или роли после переключения пользователя или отзыва доступа:

- Включайте текущую учётную запись или область прав доступа в ключ запроса, если кэшированные представления могут сохраняться при смене пользователя.
- Отключайте `keepPreviousData` при пересечении границ рабочего пространства или авторизации.
- Вызывайте `client.clear()`, создавайте новый экземпляр `NetronReactClient` или перемонтируйте `NetronProvider` / `MultiBackendProvider` с новым React-атрибутом `key` при выходе из системы или смене учётной записи.

Чтобы функционально обновить кэшированное значение, выполните чтение с последующей записью:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Шаблоны фильтров {#filter-patterns}

Методы фильтрации клиента принимают объект `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. По умолчанию `queryKey` сопоставляется по префиксу; добавьте `exact: true` для точного совпадения.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функциональная форма с `predicate` позволяет выполнять инвалидацию по возрасту, состоянию или любому пользовательскому условию.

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

В результате возвращается поле `isStale` — компоненты могут показывать ненавязчивый индикатор «обновляется», пока выполняется фоновая ревалидация (stale-while-revalidate).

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
1. **Отмена** — чтобы избежать состояния гонки с выполняющимися запросами.
2. **Снимок** — для отката.
3. **Оптимистичная запись** — для мгновенного отклика интерфейса.
4. **Откат при ошибке** — восстановление сохранённого снимка.
5. **Инвалидация по завершении (`settled`)** — повторная синхронизация с актуальным состоянием на сервере.

## Инвалидация по тегам {#tag-based-invalidation}

Для HTTP-клиентов без React подключите `HttpCacheManager` к peer-объекту и помечайте вызовы тегами через fluent-метод `.cache({ tags })`:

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

Теги представляют собой произвольные строки — типичные шаблоны:

- `user:<id>` — инвалидация запросов одного пользователя
- `tenant:<id>` — инвалидация запросов одного тенанта
- `entity:<type>` — инвалидация одной коллекции
- `feature:<flag>` — инвалидация при переключении флага

Одна запись кэша может содержать несколько тегов; инвалидация любого из них удаляет запись. Метод `cache.invalidate()` также принимает регулярное выражение `RegExp` для ключа или строку вида `'prefix*'` для инвалидации по шаблону.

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Когда пользователь наводит курсор на ссылку, предварительно загрузите данные целевой страницы, чтобы переход отобразился мгновенно.

## Статистика кэша {#cache-stats}

Fluent-менеджер `HttpCacheManager` предоставляет статистику попаданий и промахов:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Выводите её в инструментах разработчика или на панели метрик.

## Совместимость с React Query {#react-query-parity}

API QueryCache в netron-react на верхнем уровне намеренно совместим с TanStack Query — если вы пользовались React Query, ментальная модель полностью переносится. Отличия:

- Ключ кэша имеет вид `[service, method, args]`, а не произвольную форму.
- В основе лежит netron-browser, а не обычный fetch.
- Подписка осуществляется через хуки `useService` / `useQuery`; формат возвращаемого результата такой же.

## Лучшие практики {#best-practices}

- **`staleTime` ≥ 30 с** для большинства запросов на чтение — избавляет от лишних повторных запросов.
- **`refetchOnWindowFocus: true`** для дашбордов и панелей администрирования — поддерживает актуальность данных после возвращения на вкладку.
- **Оптимистичные обновления** для мутаций, требующих быстрого отклика — но всегда выполняйте инвалидацию по завершении (`settled`), чтобы прийти к согласованности с сервером.
- **Инвалидируйте по максимально широкому разумному ключу** после мутаций — инвалидация `['users']` после создания пользователя затронет вызовы `list`, `count` и `getUser`.
- **Используйте теги для клиентов без React** — с ними проще рассуждать, чем с шаблонами ключей.
- **Не кэшируйте изменяющие вызовы.** Методы `delete` / `update` никогда не должны читать из кэша.

## Антипаттерны {#anti-patterns}

- **`staleTime: 0` везде.** Сводит кэширование на нет; каждое монтирование вызывает повторный запрос.
- **`cacheTime: Infinity`.** Кэш растёт неограниченно; первый вызов после перезагрузки страницы всё равно будет холодным.
- **Ручная запись в кэш из нескольких компонентов.** Используйте инвалидацию; ручные записи расходятся друг с другом.
- **Кэширование списков с пагинацией без учёта страницы в ключе.** `[users, list, {page: 1}]` и `[users, list, {page: 2}]` должны быть разными ключами.
- **Инвалидация после каждого нажатия клавиши.** Используйте debounce или перенесите её в `onBlur`.

## Смотрите также {#see-also}

- [Браузерный клиент](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибэкенд](./multi-backend.md) — общий кэш между бэкендами
