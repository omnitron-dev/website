---
sidebar_position: 6
id: "uk/frontend/netron/caching"
slug: "/uk/docs/frontend/netron/caching"
title: "Кешування"
description: "Кеш LRU, stale-while-revalidate, інвалідація за тегами."
locale: "uk"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# Кешування {#caching}

netron-browser кешує HTTP-відповіді через свій **плинний HTTP-інтерфейс** (`HttpCacheManager`); netron-react додає поверх нього кеш запитів із підписками, адаптованими до React.

## Два рівні кешу {#two-cache-layers}

| Рівень | Коли використовувати |
| ------ | -------------------- |
| **Плинний кеш netron-browser** (`HttpCacheManager`) | Ванільний JS / вебворкери / не-React HTTP-клієнти |
| **QueryCache netron-react** | Застосунки React — використовується `useQuery` |

Обидва рівні мають спільну семантику TTL, stale-while-revalidate та інвалідації за тегами. Оберіть один — не кешуйте двічі.

> Плинний кеш вмикається явно для окремого виклику (`.cache(...)`) на сервісі, отриманому через `peer.queryFluentInterface(...)`. Базовий шлях `createClient()` / `HttpClient` **не** кешує — його параметри `http.caching` / `http.cacheTTL` наразі неактивні.

## QueryCache у netron-react {#netron-react-querycache}

Автоматично використовується кожним `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Параметр | За замовчуванням | Значення |
| -------- | ---------------- | -------- |
| `staleTime` | `0` | Дані вважаються свіжими протягом N мс; доки вони свіжі, повторне завантаження під час підписки не виконується |
| `cacheTime` | `5 * 60_000` | Видалення з кешу через N мс після відмонтування останнього підписника |
| `refetchOnMount` | `true` | Повторно завантажувати дані під час монтування компонента, що підписується на цей ключ |
| `refetchOnWindowFocus` | `false` | Повторно завантажувати дані, коли вкладка знову отримує фокус |
| `refetchOnReconnect` | `true` | Повторно завантажувати дані під час повторного підключення WS / мережі |
| `refetchInterval` | `false` | Періодичне повторне завантаження в мс |
| `enabled` | `true` | Пропускати запит, якщо `false` |
| `placeholderData` | — | Початкове значення до першого завантаження |
| `select` | — | Перетворення `data` для кожної підписки |

### Ключ кешу {#cache-key}

Генерується на основі `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Аргументи порівнюються за глибокою рівністю — `{a:1, b:2}` і `{b:2, a:1}` збігаються.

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

Методи фільтрації в стилі TanStack розташовані на **клієнті**; низькорівневі методи читання та запису розташовані на **QueryCache** (`client.getQueryCache()`):

| Метод | Розташування | Ефект |
| ----- | ------------ | ----- |
| `getQueryCache().get(key)` | кеш | Прочитати кешовані дані без підписки |
| `getQueryCache().set(key, data)` | кеш | Записати безпосередньо в кеш і замінити поточні незавершені читання для цього ключа |
| `getQueryCache().setError(key, error)` | кеш | Зафіксувати явний стан помилки для запису запиту |
| `invalidateQueries(filters)` | клієнт | Позначити відповідні звичайні та нескінченні запити як застарілі, залишаючи кешовані значення видимими; активні підписники виконують повторне завантаження (нескінченні запити оновлюють збережені сторінки по черзі й фіксуються разом) |
| `removeQueries(filters)` | клієнт | Видалити з кешу |
| `cancelQueries(filters)` | клієнт | Перервати поточні запити, що відповідають фільтру |
| `prefetchQuery(key, fetcher)` | клієнт | Прогріти кеш без рендерингу |
| `clear()` | клієнт | Видалити все |

Прямий запис (`set`) та інвалідація замінюють поточні незавершені читання і сигналізують про скасування, щоб запізніла відповідь від попереднього запиту не могла перезаписати новіший стан. Звичайні та нескінченні запити зберігають окремі записи в кеші, тоді як методи фільтрації клієнта (`invalidateQueries`, `removeQueries`, `cancelQueries`) зіставляють обидва типи за тими самими `QueryFilters`.

### Межі облікових записів і дозволів {#account-and-permission-boundaries}

Зміна облікових даних автентифікації на наявному транспорті не розділяє `QueryCache` автоматично. Щоб запобігти появі кешованих даних одного облікового запису чи ролі після перемикання користувачів або відкликання доступу:

- Додавайте активний обліковий запис або область дозволів до ключа запиту, коли кешовані представлення можуть переживати зміну ідентичності.
- Вимикайте `keepPreviousData` на межах робочих просторів або авторизації.
- Викликайте `client.clear()`, створюйте новий `NetronReactClient` або перемонтовуйте `NetronProvider` / `MultiBackendProvider` із новим React-ключем `key` під час виходу або перемикання облікового запису.

Щоб функціонально оновити кешоване значення, спочатку прочитайте його, а потім запишіть:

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

Функціональна форма `predicate` дає змогу виконувати інвалідацію за віком, станом або будь-якою власною умовою.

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

`isStale` доступний у результаті — компоненти можуть показувати ненав'язливий індикатор «оновлення», доки виконується stale-while-revalidate.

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

Шаблон:
1. **Скасувати** (`cancel`), щоб уникнути стану гонитви з поточними запитами.
2. **Зробити знімок** (`snapshot`) для відкату.
3. **Оптимістичний запис** для миттєвого відгуку інтерфейсу.
4. **Відкат у разі помилки** — відновлення знімка.
5. **Інвалідація після завершення** — повторна синхронізація з актуальним станом на сервері.

## Інвалідація на основі тегів {#tag-based-invalidation}

Для не-React HTTP-клієнтів приєднайте `HttpCacheManager` до вузла (`peer`) і позначайте виклики тегами через плинний метод `.cache({ tags })`:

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

Теги — це довільні рядки; типові шаблони:

- `user:<id>` — інвалідувати запити одного користувача
- `tenant:<id>` — інвалідувати запити одного тенанта
- `entity:<type>` — інвалідувати одну колекцію
- `feature:<flag>` — інвалідувати під час перемикання прапорця

Один запис кешу може містити кілька тегів; інвалідація будь-якого з них видаляє запис. `cache.invalidate()` також приймає `RegExp` для ключа або рядок `'prefix*'` для інвалідації за шаблоном.

## Попереднє завантаження {#prefetching}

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

Коли користувач наводить курсор на посилання, заздалегідь завантажте дані цільової сторінки, щоб вона відрендерилася миттєво.

## Статистика кешу {#cache-stats}

Плинний `HttpCacheManager` надає статистику влучань і промахів:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Виводьте її в інструментах розробника або на панелі метрик.

## Сумісність із React Query {#react-query-parity}

API `QueryCache` у netron-react навмисно сумісний із TanStack Query на високому рівні — якщо ви користувалися React Query, ментальна модель переноситься безпосередньо. Відмінності:

- Ключ кешу має вигляд `[service, method, args]`, а не довільний формат.
- Працює на базі netron-browser, а не звичайного fetch.
- Підписка відбувається через хуки `useService` / `useQuery` з тією самою структурою.

## Найкращі практики {#best-practices}

- **`staleTime` ≥ 30 с** для більшості запитів читання — дає змогу уникнути зайвих повторних завантажень.
- **`refetchOnWindowFocus: true`** для дашбордів та адміністративних панелей — підтримує актуальність даних після повернення до вкладки.
- **Оптимістичні оновлення** для мутацій зі швидким відгуком — але завжди виконуйте інвалідацію після завершення, щоб синхронізуватися з даними сервера.
- **Інвалідуйте за найширшим доцільним ключем** після мутацій — інвалідація `['users']` після створення користувача охопить усіх підписників `list`, `count` і `getUser`.
- **Використовуйте теги для не-React клієнтів** — з ними простіше працювати, ніж із шаблонами ключів.
- **Не кешуйте виклики мутацій.** `delete` / `update` ніколи не повинні читати з кешу.

## Антипатерни {#anti-patterns}

- **`staleTime: 0` усюди.** Нівелює сенс кешування; кожне монтування виконує повторне завантаження.
- **`cacheTime: Infinity`.** Кеш зростає необмежено; перший виклик після перезавантаження сторінки все одно буде холодним.
- **Ручний запис у кеш із кількох компонентів.** Використовуйте інвалідацію; ручні записи призводять до розсинхронізації.
- **Кешування списків із пагінацією без урахування сторінки в ключах.** `[users, list, {page: 1}]` та `[users, list, {page: 2}]` мають бути окремими ключами.
- **Інвалідація після кожного натискання клавіші.** Застосовуйте debounce або переносьте її на `onBlur`.

## Див. також {#see-also}

- [Браузерний клієнт](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — плинний `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибекенд](./multi-backend.md) — спільний кеш між бекендами
