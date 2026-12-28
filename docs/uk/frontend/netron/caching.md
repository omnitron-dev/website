---
sidebar_position: 6
id: "uk/frontend/netron/caching"
slug: "/uk/docs/frontend/netron/caching"
title: "Кешування"
description: "LRU-кеш, stale-while-revalidate, інвалідація за тегами."
locale: "uk"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# Кешування {#caching}

netron-browser кешує HTTP-відповіді через свій **fluent HTTP-інтерфейс**
(`HttpCacheManager`); netron-react додає поверх нього кеш запитів із
підписками, адаптованими до React.

## Два рівні кешування {#two-cache-layers}

| Шар | Коли використовувати |
| --- | -------------------- |
| **Fluent-кеш netron-browser** (`HttpCacheManager`) | Чистий JS / вебворкери / не-React HTTP-клієнти |
| **QueryCache у netron-react** | React-застосунки — використовується в `useQuery` |

Обидва рівні мають однакову семантику TTL / stale-while-revalidate / інвалідації
за тегами. Оберіть один із них — не допускайте подвійного кешування.

> Fluent-кеш підключається явно для кожного виклику (`.cache(...)`) на
> сервісі, отриманому через `peer.queryFluentInterface(...)`. Базовий
> шлях `createClient()` / `HttpClient` **не** кешує — його параметри
> `http.caching` / `http.cacheTTL` наразі неактивні.

## QueryCache у netron-react {#netron-react-querycache}

Автоматично використовується кожним викликом `useQuery` / `useService(...).x.useQuery`:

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
| `cacheTime` | `5 * 60_000` | Видалити з кешу через N мс після відписки останнього підписника |
| `refetchOnMount` | `true` | Повторно завантажувати дані під час монтування компонента, що підписується на цей ключ |
| `refetchOnWindowFocus` | `true` | Повторно завантажувати дані, коли вкладка знову отримує фокус |
| `refetchOnReconnect` | `true` | Повторно завантажувати дані після відновлення з'єднання WS / мережі |
| `refetchInterval` | `false` | Періодичне повторне завантаження в мс |
| `enabled` | `true` | Пропускати запит, якщо `false` |
| `placeholderData` | — | Початкове значення до першого завантаження |
| `select` | — | Трансформувати `data` для окремої підписки |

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

Аргументи порівнюються глибокою рівністю (deep equal) — `{a:1, b:2}` і `{b:2, a:1}`
збігаються. Низькорівневі допоміжні функції для зіставлення ключів і пакетного
оновлення (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`,
`deepEqual`, `calculateRetryDelay`, `createAbortSignal`) також можна імпортувати
безпосередньо з `@omnitron-dev/netron-react/cache`.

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

Методи фільтрації у стилі TanStack розташовані на **клієнті**, а
низькорівневі методи читання/запису — у **QueryCache**
(`client.getQueryCache()`):

| Метод | Де розташований | Дія |
| ----- | --------------- | --- |
| `getQueryCache().get(key)` | кеш | Прочитати кешовані дані без підписки |
| `getQueryCache().set(key, data)` | кеш | Записати дані в кеш напряму та замінити активні читання для цього ключа |
| `getQueryCache().setError(key, error)` | кеш | Зафіксувати явний стан помилки для запису запиту |
| `invalidateQueries(filters)` | клієнт | Позначити відповідні звичайні та нескінченні запити як застарілі, залишаючи кешовані значення видимими; активні підписники виконують повторне завантаження (нескінченні запити оновлюють збережені сторінки по черзі й фіксують результат разом) |
| `removeQueries(filters)` | клієнт | Видалити з кешу |
| `cancelQueries(filters)` | клієнт | Скасувати активні запити, що відповідають фільтру |
| `prefetchQuery(key, fetcher)` | клієнт | Прогріти кеш без рендерингу |
| `clear()` | клієнт | Очистити все |

Прямі записи (`set`) та інвалідація витісняють поточні незавершені читання і
сигналізують про скасування, щоб запізніла відповідь від попереднього запиту не
могла перезаписати новіший стан. Звичайні та нескінченні запити зберігають окремі
записи в кеші, проте методи фільтрації клієнта (`invalidateQueries`,
`removeQueries`, `cancelQueries`) зіставляють обидва типи за тими самими `QueryFilters`.

### Межі облікових записів і прав доступу {#account-and-permission-boundaries}

Після того як транспорт завершить будь-яке оновлення токена, остаточна відповідь
`401` або `403` очищує як звичайні, так і нескінченні записи для цього точного
ключа запиту (включно зі збереженими сторінками та курсорами) і скидає будь-яку
копію, показану через `keepPreviousData`. Тимчасовий збій може залишати останню
успішну відповідь видимою, тоді як після відмови в доступі подальший збій
залишає результат порожнім.

Коли сервер надсилає подію відкликання доступу до наступного читання, негайно
позначте відповідний ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` скасовує очікувані читання для цього ключа, щоб запізніла відповідь не
змогла повторно заповнити його, а спостерігачі ігнорують `initialData` та
`placeholderData`, доки відмова кешується, аж до наступного успішного читання або
явного запису.

Зміна облікових даних автентифікації на наявному транспорті досі не розділяє
`QueryCache` автоматично. Щоб кешовані результати одного облікового запису або
ролі не з'являлися після перемикання користувачів чи відкликання доступу:

- Додавайте активний обліковий запис або область прав доступу до ключа запиту,
  якщо кешовані подання можуть пережити зміну ідентичності.
- Вимикайте `keepPreviousData` на межах робочих просторів або авторизації.
- Викликайте `client.clear()`, створюйте новий `NetronReactClient` або
  перемонтовуйте `NetronProvider` / `MultiBackendProvider` із новим React-ключем
  `key` під час виходу з системи чи перемикання облікового запису.

Щоб функціонально оновити кешоване значення, прочитайте та запишіть його:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Шаблони фільтрації {#filter-patterns}

Методи фільтрації клієнта приймають об'єкт `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
За замовчуванням `queryKey` зіставляється за префіксом; додайте
`exact: true` для точного збігу.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функціональна форма `predicate` дозволяє виконувати інвалідацію за віком,
станом або будь-якою власною умовою.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Порядок виконання під час монтування компонента:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` повертається в результаті — компоненти можуть показувати
ненав'язливий індикатор «оновлення», поки триває stale-while-revalidate.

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
1. **Скасування (Cancel)** — щоб уникнути стану гонитви з незавершеними завантаженнями.
2. **Знімок (Snapshot)** — для відкату.
3. **Оптимістичний запис** — для миттєвого відгуку інтерфейсу.
4. **Відкат у разі помилки** — відновлення знімка.
5. **Інвалідація після завершення** — повторна синхронізація з актуальним станом на сервері.

## Інвалідація за тегами {#tag-based-invalidation}

Для не-React HTTP-клієнтів підключіть `HttpCacheManager` до вузла (`peer`) і
позначайте виклики тегами через fluent-метод `.cache({ tags })`:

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
- `tenant:<id>` — інвалідувати запити одного орендаря (tenant)
- `entity:<type>` — інвалідувати одну колекцію
- `feature:<flag>` — інвалідувати при перемиканні прапорця функції

Один запис у кеші може мати кілька тегів; інвалідація будь-якого з них
видаляє запис. `cache.invalidate()` також приймає `RegExp` ключа або рядок
`'prefix*'` для інвалідації за шаблоном.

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

Коли користувач наводить курсор на посилання, завантажте дані цільової
сторінки наперед, щоб вона відобразилася миттєво.

## Статистика кешу {#cache-stats}

Fluent `HttpCacheManager` надає статистику влучань і промахів:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Виводьте її в devtools або на панель метрик.

## Сумісність із React Query {#react-query-parity}

API QueryCache у netron-react навмисно сумісний із TanStack Query на високому
рівні — якщо ви вже працювали з React Query, ментальна модель переноситься
без змін. Відмінності такі:

- Ключ кешу має формат `[service, method, args]`, а не довільну форму.
- Під капотом використовується netron-browser, а не сирий `fetch`.
- Підписка виконується через хуки `useService` / `useQuery` із такою самою структурою.

## Найкращі практики {#best-practices}

- **`staleTime` ≥ 30 с** для більшості запитів читання — дає змогу уникнути
  зайвих повторних завантажень.
- **`refetchOnWindowFocus: true`** для дашбордів і адміністративних
  інтерфейсів — підтримує актуальність даних після повернення на вкладку.
- **Оптимістичні оновлення** для мутацій зі швидким відгуком — але завжди
  виконуйте інвалідацію після завершення, щоб узгодити стан із сервером.
- **Інвалідуйте за найширшим доцільним ключем** після мутацій —
  інвалідація `['users']` після створення користувача охоплює виклики `list`,
  `count` і `getUser`.
- **Використовуйте теги для не-React клієнтів** — це зрозуміліше, ніж
  шаблони ключів.
- **Не кешуйте мутувальні виклики.** `delete` / `update` ніколи не повинні
  читатися з кешу.

## Антипатерни {#anti-patterns}

- **`staleTime: 0` усюди.** Нівелює кешування; кожне монтування виконує
  повторне завантаження.
- **`cacheTime: Infinity`.** Кеш зростає необмежено; перший виклик після
  перезавантаження сторінки все одно холодний.
- **Ручний запис у кеш із кількох компонентів.** Використовуйте
  інвалідацію; ручні записи розсинхронізуються.
- **Кешування списків із пагінацією без урахування сторінки в ключі.**
  `[users, list, {page: 1}]` та `[users, list, {page: 2}]` мають бути
  окремими ключами.
- **Інвалідація після кожного натискання клавіші.** Застосовуйте debounce або
  переносьте її на `onBlur`.

## Див. також {#see-also}

- [Браузерний клієнт](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибекенд](./multi-backend.md) — спільний кеш між бекендами
