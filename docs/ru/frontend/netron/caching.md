---
sidebar_position: 6
id: "ru/frontend/netron/caching"
slug: "/ru/docs/frontend/netron/caching"
title: "Кэширование"
description: "LRU-кэш, stale-while-revalidate, инвалидация по тегам."
locale: "ru"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# Кэширование {#caching}

netron-browser кэширует HTTP-ответы через свой **fluent HTTP-интерфейс** (`HttpCacheManager`); netron-react добавляет поверх него кэш запросов с подписками, учитывающими жизненный цикл React.

## Два уровня кэша {#two-cache-layers}

| Уровень | Когда использовать |
| ------- | ------------------ |
| **fluent-кэш netron-browser** (`HttpCacheManager`) | Vanilla JS / веб-воркеры / HTTP-клиенты без React |
| **QueryCache в netron-react** | Приложения React — используется хуком `useQuery` |

Оба уровня используют общую семантику TTL, stale-while-revalidate и инвалидации по тегам. Выберите один из них — не включайте двойное кэширование.

> Fluent-кэш подключается явно для каждого вызова (`.cache(...)`) на сервисе, полученном через `peer.queryFluentInterface(...)`. Базовый путь `createClient()` / `HttpClient` кэширование **не** выполняет — его опции `http.caching` / `http.cacheTTL` в настоящее время не действуют.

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

| Опция | По умолчанию | Назначение |
| ----- | ------------ | ---------- |
| `staleTime` | `0` | Данные считаются свежими N мс; пока они свежие, повторный запрос при подписке не выполняется |
| `cacheTime` | `5 * 60_000` | Удалить из кэша через N мс после размонтирования последнего подписчика |
| `refetchOnMount` | `true` | Повторно запрашивать данные при монтировании компонента с подпиской на этот ключ |
| `refetchOnWindowFocus` | `false` | Повторно запрашивать данные при возвращении фокуса на вкладку |
| `refetchOnReconnect` | `true` | Повторно запрашивать данные при переподключении WS / сети |
| `refetchInterval` | `false` | Периодический повторный запрос в мс |
| `enabled` | `true` | Пропускать запрос при значении `false` |
| `placeholderData` | — | Начальное значение до завершения первого запроса |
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

Аргументы сравниваются по глубокому равенству — `{a:1, b:2}` и `{b:2, a:1}` считаются совпадающими.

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

| Метод | Где находится | Эффект |
| ----- | ------------- | ------ |
| `getQueryCache().get(key)` | кэш | Прочитать кэшированные данные без оформления подписки |
| `getQueryCache().set(key, data)` | кэш | Напрямую записать данные в кэш и отменить приоритет выполняющихся чтений для этого ключа |
| `getQueryCache().setError(key, error)` | кэш | Записать явное состояние ошибки в запись запроса |
| `invalidateQueries(filters)` | клиент | Пометить совпадающие обычные и бесконечные запросы как устаревшие, сохраняя кэшированные значения видимыми; активные подписчики выполняют повторный запрос (бесконечные запросы последовательно обновляют сохранённые страницы и фиксируют их вместе) |
| `removeQueries(filters)` | клиент | Удалить из кэша |
| `cancelQueries(filters)` | клиент | Прервать выполняющиеся запросы, соответствующие фильтру |
| `prefetchQuery(key, fetcher)` | клиент | Прогреть кэш без рендеринга |
| `clear()` | клиент | Удалить все записи |

Прямая запись (`set`) и инвалидация вытесняют выполняющиеся операции чтения и подают сигнал отмены, чтобы запоздалый ответ более раннего запроса не смог перезаписать более новое состояние. Обычные и бесконечные запросы хранятся в отдельных записях кэша, тогда как методы фильтрации клиента (`invalidateQueries`, `removeQueries`, `cancelQueries`) сопоставляют оба типа по одному и тому же объекту `QueryFilters`.

### Границы учётных записей и прав доступа {#account-and-permission-boundaries}

Изменение учётных данных аутентификации на существующем транспорте не разделяет `QueryCache` автоматически. Чтобы данные, закэшированные для одной учётной записи или роли, не отображались после смены пользователя или отзыва доступа:

- Включайте активную учётную запись или область прав доступа в ключ запроса, если закэшированные представления могут пережить смену личности пользователя.
- Отключайте `keepPreviousData` при переходе через границы рабочих пространств или уровней авторизации.
- При выходе из системы или смене учётной записи вызывайте `client.clear()`, создавайте новый экземпляр `NetronReactClient` либо перемонтируйте `NetronProvider` / `MultiBackendProvider` с новым React-атрибутом `key`.

Чтобы функционально обновить кэшированное значение, сначала прочитайте его, а затем запишите новое:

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

Функциональная форма `predicate` позволяет выполнять инвалидацию по возрасту записи, состоянию или любому пользовательскому условию.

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

В результате возвращается флаг `isStale` — компоненты могут отображать ненавязчивый индикатор «обновляется», пока выполняется stale-while-revalidate.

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
1. **Отмена** — чтобы избежать состояния гонки с уже выполняющимися запросами.
2. **Снимок состояния** — для возможности отката.
3. **Оптимистичная запись** — для мгновенного отклика в UI.
4. **Откат при ошибке** — восстановление снимка состояния.
5. **Инвалидация по завершении** — повторная синхронизация с истинным состоянием на сервере.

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

Теги представляют собой произвольные строки — типичные шаблоны:

- `user:<id>` — инвалидировать запросы одного пользователя
- `tenant:<id>` — инвалидировать запросы одного тенанта
- `entity:<type>` — инвалидировать одну коллекцию
- `feature:<flag>` — инвалидировать при переключении флага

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

Fluent-менеджер `HttpCacheManager` предоставляет статистику попаданий и промахов кэша:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Выводите её в инструментах разработчика или на панели метрик.

## Соответствие React Query {#react-query-parity}

API QueryCache в netron-react намеренно совместимо с TanStack Query на верхнем уровне — если вы пользовались React Query, ментальная модель полностью переносится. Отличия:

- Ключ кэша имеет структуру `[service, method, args]`, а не произвольную форму.
- В качестве основы используется netron-browser, а не сырой `fetch`.
- Подписка выполняется через хуки `useService` / `useQuery` с тем же форматом результата.

## Рекомендации {#best-practices}

- **`staleTime` ≥ 30 с** для большинства запросов на чтение — позволяет избежать лишних повторных запросов.
- **`refetchOnWindowFocus: true`** для дашбордов и административных интерфейсов — поддерживает актуальность данных после возвращения на вкладку.
- **Оптимистичные обновления** для мутаций с быстрым откликом — но обязательно выполняйте инвалидацию по завершении, чтобы сойтись с состоянием сервера.
- **Инвалидируйте по максимально широкому разумному ключу** после мутаций — инвалидация `['users']` после создания пользователя затрагивает подписчиков `list`, `count` и `getUser`.
- **Используйте теги для клиентов без React** — с ними проще работать, чем с шаблонами ключей.
- **Не кэшируйте изменяющие вызовы.** Операции `delete` / `update` никогда не должны читать данные из кэша.

## Антипаттерны {#anti-patterns}

- **`staleTime: 0` повсеместно.** Сводит пользу кэширования на нет: каждое монтирование вызывает повторный запрос.
- **`cacheTime: Infinity`.** Кэш растёт неограниченно; первый вызов после перезагрузки страницы всё равно будет холодным.
- **Ручная запись в кэш из нескольких компонентов.** Используйте инвалидацию; ручные записи приводят к рассогласованию данных.
- **Кэширование списков с пагинацией без учёта страницы в ключе.** `[users, list, {page: 1}]` и `[users, list, {page: 2}]` должны быть разными ключами.
- **Инвалидация после каждого нажатия клавиши.** Используйте debounce или переносите её в `onBlur`.

## Смотрите также {#see-also}

- [Браузерный клиент](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent-интерфейс `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибэкенд](./multi-backend.md) — общий кэш между бэкендами
