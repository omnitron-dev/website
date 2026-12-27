---
sidebar_position: 6
id: "uk/frontend/netron/caching"
slug: "/uk/docs/frontend/netron/caching"
title: "Кешування"
description: "LRU-кеш, stale-while-revalidate, інвалідація за тегами."
locale: "uk"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# Кешування {#caching}

netron-browser кешує HTTP-відповіді через свій **fluent HTTP-інтерфейс** (`HttpCacheManager`); netron-react додає поверх нього кеш запитів із підписками, адаптованими до React.

## Два шари кешу {#two-cache-layers}

| Шар | Коли використовувати |
| --- | -------------------- |
| **Fluent-кеш netron-browser** (`HttpCacheManager`) | Vanilla JS / вебворкери / HTTP-клієнти без React |
| **QueryCache у netron-react** | React-застосунки — використовується в `useQuery` |

Обидва шари мають однакову семантику TTL, stale-while-revalidate та інвалідації за тегами. Оберіть один — не кешуйте двічі.

> Fluent-кеш підключається явно для кожного виклику (`.cache(...)`) у сервісі, отриманому через `peer.queryFluentInterface(...)`. Базовий шлях `createClient()` / `HttpClient` **не** виконує кешування — його опції `http.caching` / `http.cacheTTL` наразі неактивні.

## QueryCache у netron-react {#netron-react-querycache}

Використовується автоматично кожним викликом `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Опція | За замовчуванням | Значення |
| ----- | ---------------- | -------- |
| `staleTime` | `0` | Дані вважаються свіжими протягом N мс; доки вони свіжі, повторне завантаження при підписці не виконується |
| `cacheTime` | `5 * 60_000` | Видалити з кешу через N мс після відписки останнього підписника |
| `refetchOnMount` | `true` | Повторно завантажувати дані під час монтування компонента, що підписується на цей ключ |
| `refetchOnWindowFocus` | `false` | Повторно завантажувати дані, коли вкладка повертає фокус |
| `refetchOnReconnect` | `true` | Повторно завантажувати дані після повторного підключення WS або мережі |
| `refetchInterval` | `false` | Періодичне повторне завантаження в мс |
| `enabled` | `true` | Пропустити запит, якщо `false` |
| `placeholderData` | — | Початкове значення до першого завантаження |
| `select` | — | Трансформувати `data` для конкретної підписки |

### Ключ кешу {#cache-key}

Формується з `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Аргументи порівнюються глибоким порівнянням — `{a:1, b:2}` та `{b:2, a:1}` збігаються.

### Програмний доступ до кешу {#programmatic-cache-access}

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

Методи фільтрації у стилі TanStack розташовані на **клієнті**, а низькорівневі методи читання/запису — на **QueryCache** (`client.getQueryCache()`):

| Метод | Де розташований | Ефект |
| ----- | --------------- | ----- |
| `getQueryCache().get(key)` | кеш | Прочитати кешовані дані без підписки |
| `getQueryCache().set(key, data)` | кеш | Записати дані в кеш напряму |
| `invalidateQueries(filters)` | клієнт | Позначити застарілими → підписники виконують повторне завантаження |
| `removeQueries(filters)` | клієнт | Видалити з кешу |
| `cancelQueries(filters)` | клієнт | Скасувати активні запити, що відповідають фільтру |
| `prefetchQuery(key, fetcher)` | клієнт | Прогріти кеш без рендерингу |
| `clear()` | клієнт | Очистити все |

Щоб оновити кешоване значення функціонально, прочитайте його та запишіть нове:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Шаблони фільтрації {#filter-patterns}

Методи фільтрації клієнта приймають об'єкт `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. За замовчуванням `queryKey` виконує пошук за префіксом; додайте `exact: true` для точного збігу.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функціональна форма `predicate` дозволяє інвалідувати записи за віком, станом або будь-якою власною умовою.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Потік виконання під час монтування компонента:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

Властивість `isStale` повертається в результаті — компоненти можуть показувати ненав'язливий індикатор оновлення, доки триває stale-while-revalidate.

## Оптимістичні оновлення {#optimistic-updates}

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

Патерн:
1. **Скасування (Cancel)** — щоб уникнути стану гонитви з активними запитами.
2. **Знімок (Snapshot)** — для відкоту змін.
3. **Оптимістичний запис** — для миттєвого відгуку інтерфейсу.
4. **Відкіт у разі помилки** — відновлення збереженого знімка.
5. **Інвалідація після завершення** — повторна синхронізація з актуальним станом на сервері.

## Інвалідація за тегами {#tag-based-invalidation}

Для HTTP-клієнтів без React підключіть `HttpCacheManager` до peer і позначайте виклики тегами через fluent-метод `.cache({ tags })`:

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

Теги є довільними рядками — типові шаблони:

- `user:<id>` — інвалідувати запити одного користувача
- `tenant:<id>` — інвалідувати запити одного орендаря (tenant)
- `entity:<type>` — інвалідувати одну колекцію
- `feature:<flag>` — інвалідувати при перемиканні прапорця функції

Один запис кешу може мати кілька тегів; інвалідація будь-якого з них видаляє запис. `cache.invalidate()` також приймає `RegExp` для ключа або рядок виду `'prefix*'` для інвалідації за шаблоном.

## Попереднє завантаження (Prefetching) {#prefetching}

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

Коли користувач наводить курсор на посилання, завчасно завантажте дані цільової сторінки, щоб вона відрендерилася миттєво.

## Статистика кешу {#cache-stats}

Fluent-інтерфейс `HttpCacheManager` надає статистику влучань і промахів:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Виводьте ці показники в інструментах розробника або на дашборді метрик.

## Сумісність із React Query {#react-query-parity}

API QueryCache у netron-react навмисно зроблено сумісним із TanStack Query на високому рівні — якщо ви вже працювали з React Query, ментальна модель повністю зберігається. Відмінності:

- Ключ кешу має формат `[service, method, args]`, а не довільну форму.
- Працює на базі netron-browser, а не напряму поверх `fetch`.
- Підписка відбувається через хуки `useService` / `useQuery` з такою самою структурою результату.

## Найкращі практики {#best-practices}

- **`staleTime` ≥ 30 с** для більшості запитів на читання — дозволяє уникнути зайвих повторних завантажень.
- **`refetchOnWindowFocus: true`** для дашбордів та адміністративних інтерфейсів — підтримує актуальність даних після повернення на вкладку.
- **Оптимістичні оновлення** для мутацій зі швидким відгуком — але завжди інвалідуйте кеш після завершення, щоб синхронізуватися з даними сервера.
- **Інвалідуйте за найширшим доцільним ключем** після мутацій — інвалідація `['users']` після створення користувача охоплює виклики `list`, `count` та `getUser`.
- **Використовуйте теги для клієнтів без React** — із ними простіше працювати, ніж із шаблонами ключів.
- **Не кешуйте виклики мутацій.** `delete` / `update` ніколи не повинні читати дані з кешу.

## Антипатерни {#anti-patterns}

- **`staleTime: 0` скрізь.** Нівелює користь кешування; кожне монтування компонента спричиняє повторне завантаження.
- **`cacheTime: Infinity`.** Кеш зростає необмежено; до того ж перший виклик після перезавантаження сторінки все одно холодний.
- **Ручний запис у кеш із кількох компонентів.** Використовуйте інвалідацію; ручні записи призводять до розсинхронізації.
- **Кешування пагінованих списків без урахування сторінки в ключі.** `[users, list, {page: 1}]` і `[users, list, {page: 2}]` мають бути окремими ключами.
- **Інвалідація після кожного натискання клавіші.** Використовуйте debounce або переносьте її в `onBlur`.

## Дивіться також {#see-also}

- [Клієнт для браузера](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибекенд](./multi-backend.md) — спільний кеш між кількома бекендами
