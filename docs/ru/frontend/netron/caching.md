---
sidebar_position: 6
id: "ru/frontend/netron/caching"
slug: "/ru/docs/frontend/netron/caching"
title: "Кэширование"
description: "LRU-кэш, stale-while-revalidate, инвалидация по тегам."
locale: "ru"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# Кэширование {#caching}

netron-browser кэширует HTTP-ответы через свой **fluent HTTP-интерфейс** (`HttpCacheManager`); netron-react добавляет поверх него кэш запросов с подписками, учитывающими жизненный цикл React.

## Два уровня кэширования {#two-cache-layers}

| Уровень | Когда использовать |
| ------- | ------------------ |
| **Fluent-кэш netron-browser** (`HttpCacheManager`) | Обычный JS / Web Workers / HTTP-клиенты без React |
| **QueryCache в netron-react** | React-приложения — используется хуком `useQuery` |

Оба уровня используют общую семантику TTL, stale-while-revalidate и инвалидации по тегам. Выберите один из них — не допускайте двойного кэширования.

> Fluent-кэш включается явно для каждого вызова (`.cache(...)`) на сервисе, полученном через `peer.queryFluentInterface(...)`. Базовый вариант через `createClient()` / `HttpClient` **не** кэширует — его параметры `http.caching` / `http.cacheTTL` в настоящее время неактивны.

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

| Параметр | По умолчанию | Описание |
| -------- | ------------ | -------- |
| `staleTime` | `0` | Данные считаются свежими в течение N мс; пока они свежие, повторный запрос при подписке не выполняется |
| `cacheTime` | `5 * 60_000` | Удалить из кэша через N мс после отписки последнего подписчика |
| `refetchOnMount` | `true` | Повторно запрашивать данные при монтировании компонента, подписывающегося на этот ключ |
| `refetchOnWindowFocus` | `false` | Повторно запрашивать данные, когда вкладка снова получает фокус |
| `refetchOnReconnect` | `true` | Повторно запрашивать данные при переподключении WS или восстановлении сети |
| `refetchInterval` | `false` | Периодическое обновление в мс |
| `enabled` | `true` | Пропускать выполнение запроса при значении `false` |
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

Аргументы сравниваются по глубокому равенству — объекты `{a:1, b:2}` и `{b:2, a:1}` считаются совпадающими.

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

Методы фильтрации в стиле TanStack находятся на **клиенте**, а низкоуровневые методы чтения и записи — в **QueryCache** (`client.getQueryCache()`):

| Метод | Где находится | Действие |
| ----- | ------------- | -------- |
| `getQueryCache().get(key)` | кэш | Прочитать кэшированные данные без подписки |
| `getQueryCache().set(key, data)` | кэш | Записать данные в кэш напрямую |
| `invalidateQueries(filters)` | клиент | Пометить устаревшими → подписчики выполнят повторный запрос |
| `removeQueries(filters)` | клиент | Удалить из кэша |
| `cancelQueries(filters)` | клиент | Прервать активные запросы, подходящие под фильтр |
| `prefetchQuery(key, fetcher)` | клиент | Прогреть кэш без рендеринга |
| `clear()` | клиент | Очистить весь кэш |

Чтобы обновить кэшированное значение функционально, прочитайте и запишите его снова:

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

Функциональная форма `predicate` позволяет выполнять инвалидацию по времени жизни, состоянию или любому пользовательскому условию.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Последовательность действий при монтировании компонента:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

Свойство `isStale` возвращается в результате — компоненты могут показывать ненавязчивый индикатор обновления, пока выполняется фоновая ревалидация (stale-while-revalidate).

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

Порядок действий:
1. **Отмена** — чтобы избежать гонки с уже выполняющимися запросами.
2. **Снимок состояния** — для возможного отката.
3. **Оптимистичная запись** — для мгновенного отклика интерфейса.
4. **Откат при ошибке** — восстановление сохранённого снимка.
5. **Инвалидация по завершении** — повторная синхронизация с актуальным состоянием на сервере.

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

- `user:<id>` — инвалидация запросов одного пользователя
- `tenant:<id>` — инвалидация запросов одного арендатора (tenant)
- `entity:<type>` — инвалидация целой коллекции
- `feature:<flag>` — инвалидация при переключении флага

Одна запись в кэше может иметь несколько тегов; инвалидация любого из них удаляет запись. Метод `cache.invalidate()` также принимает регулярное выражение `RegExp` для ключа или строку вида `'prefix*'` для инвалидации по шаблону.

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

Когда пользователь наводит курсор на ссылку, предварительно загрузите данные целевой страницы, чтобы она отобразилась мгновенно.

## Статистика кэша {#cache-stats}

Fluent-менеджер `HttpCacheManager` предоставляет статистику попаданий и промахов:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Эти данные можно выводить в инструментах разработчика или на панели метрик.

## Совместимость с React Query {#react-query-parity}

API QueryCache в netron-react намеренно совместим с TanStack Query на верхнем уровне: если вы уже работали с React Query, ментальная модель остаётся прежней. Отличия следующие:

- Ключ кэша имеет вид `[service, method, args]`, а не произвольную структуру.
- Под капотом используется netron-browser, а не обычный fetch.
- Подписка выполняется через хуки `useService` / `useQuery` с той же структурой.

## Лучшие практики {#best-practices}

- **`staleTime` ≥ 30 с** для большинства запросов на чтение — избавляет от лишних повторных обращений.
- **`refetchOnWindowFocus: true`** для дашбордов и панелей администрирования — поддерживает актуальность данных при возвращении на вкладку.
- **Оптимистичные обновления** для мутаций с быстрым откликом — но всегда выполняйте инвалидацию по завершении, чтобы синхронизироваться с серверными данными.
- **Инвалидируйте по максимально широкому разумному ключу** после мутаций — инвалидация `['users']` после создания пользователя затронет вызовы `list`, `count` и `getUser`.
- **Используйте теги для клиентов без React** — с ними проще работать, чем с шаблонами ключей.
- **Не кэшируйте мутирующие вызовы.** Операции `delete` и `update` никогда не должны читать из кэша.

## Антипаттерны {#anti-patterns}

- **`staleTime: 0` везде.** Сводит пользу кэширования на нет: каждое монтирование вызывает повторный запрос.
- **`cacheTime: Infinity`.** Кэш растёт бесконечно, а первый вызов после перезагрузки страницы всё равно остаётся холодным.
- **Ручная запись в кэш из нескольких компонентов.** Используйте инвалидацию; ручные записи приводят к рассинхронизации.
- **Кэширование списков с пагинацией без учёта страницы в ключе.** `[users, list, {page: 1}]` и `[users, list, {page: 2}]` должны иметь отдельные ключи.
- **Инвалидация после каждого нажатия клавиши.** Используйте debounce или переносите её в `onBlur`.

## Смотрите также {#see-also}

- [Браузерный клиент](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent-интерфейс `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Несколько бэкендов](./multi-backend.md) — общий кэш для нескольких бэкендов
