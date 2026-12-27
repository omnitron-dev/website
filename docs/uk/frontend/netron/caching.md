---
sidebar_position: 6
id: "uk/frontend/netron/caching"
slug: "/uk/docs/frontend/netron/caching"
title: "Кешування"
description: "LRU-кеш, stale-while-revalidate, інвалідація за тегами."
locale: "uk"
canonicalId: "frontend/netron/caching"
canonicalSha256: "d8b21813dec01133"
---

# Кешування {#caching}

netron-browser кешує HTTP-відповіді через свій **fluent HTTP-інтерфейс** (`HttpCacheManager`), а netron-react додає поверх нього кеш запитів із підписками, адаптованими до React.

## Два рівні кешування {#two-cache-layers}

| Рівень | Коли використовувати |
| ------ | -------------------- |
| **fluent-кеш netron-browser** (`HttpCacheManager`) | Vanilla JS / web workers / HTTP-клієнти без React |
| **QueryCache у netron-react** | React-застосунки — використовується в `useQuery` |

Обидва рівні мають однакову семантику TTL, stale-while-revalidate та інвалідації за тегами. Оберіть один варіант — не кешуйте двічі.

> Fluent-кеш підключається явно для окремого виклику (`.cache(...)`) на сервісі, отриманому через `peer.queryFluentInterface(...)`. Базовий шлях `createClient()` / `HttpClient` **не** виконує кешування — його параметри `http.caching` та `http.cacheTTL` наразі неактивні.

## QueryCache у netron-react {#netron-react-querycache}

Використовується автоматично кожним `useQuery` / `useService(...).x.useQuery`:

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
| `cacheTime` | `5 * 60_000` | Видалити з кешу через N мс після відмонтування останнього підписника |
| `refetchOnMount` | `true` | Повторно завантажувати дані під час монтування компонента, що підписується на цей ключ |
| `refetchOnWindowFocus` | `false` | Повторно завантажувати дані, коли вкладка знову отримує фокус |
| `refetchOnReconnect` | `true` | Повторно завантажувати дані після відновлення з'єднання WS / мережі |
| `refetchInterval` | `false` | Періодичне повторне завантаження в мс |
| `enabled` | `true` | Пропустити запит, якщо значення `false` |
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

Методи фільтрації у стилі TanStack розміщені на **клієнті**, а низькорівневі методи читання/запису — на **QueryCache** (`client.getQueryCache()`):

| Метод | Де розміщений | Ефект |
| ----- | ------------- | ----- |
| `getQueryCache().get(key)` | кеш | Прочитати кешовані дані без створення підписки |
| `getQueryCache().set(key, data)` | кеш | Записати в кеш напряму та витіснити активні незавершені запити читання для цього ключа |
| `getQueryCache().setError(key, error)` | кеш | Зафіксувати явний стан помилки для запису запиту |
| `invalidateQueries(filters)` | клієнт | Позначити відповідні звичайні та нескінченні запити як застарілі, залишаючи кешовані значення видимими; активні підписники виконують повторне завантаження (нескінченні запити оновлюють збережені сторінки по черзі й фіксують результат разом) |
| `removeQueries(filters)` | клієнт | Видалити з кешу |
| `cancelQueries(filters)` | клієнт | Скасувати активні запити, що відповідають фільтру |
| `prefetchQuery(key, fetcher)` | клієнт | Прогріти кеш без рендерингу |
| `clear()` | клієнт | Очистити весь кеш |

Прямий запис (`set`) та інвалідація витісняють активні запити читання й сигналізують про скасування, щоб запізніла відповідь від попереднього запиту не змогла перезаписати новіший стан. Звичайні запити та нескінченні запити зберігають окремі записи кешу, тоді як методи фільтрації клієнта (`invalidateQueries`, `removeQueries`, `cancelQueries`) знаходять обидва типи за тими самими `QueryFilters`.

### Межі облікового запису та прав доступу {#account-and-permission-boundaries}

Після того як транспорт завершить будь-яке оновлення токена, фінальний статус `401` або `403` очищає як звичайні, так і нескінченні записи для цього точного ключа запиту (включно зі збереженими сторінками й курсорами) та видаляє будь-яку копію, що відображалася через `keepPreviousData`. Тимчасовий збій може залишати останню успішну відповідь видимою, тоді як після відмови в доступі подальший збій залишає результат порожнім.

Якщо сервер надсилає подію відкликання доступу до наступного читання, негайно позначте відповідний ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` скасовує незавершені читання для цього ключа, щоб запізніла відповідь не могла знову заповнити його, а спостерігачі ігнорують `initialData` і `placeholderData`, доки відмова залишається в кеші — аж до наступного успішного читання або явного запису.

Зміна облікових даних автентифікації на наявному транспорті все ще не розділяє `QueryCache` автоматично. Щоб кешовані дані одного облікового запису чи ролі не з'являлися після перемикання користувачів або відкликання доступу:

- Додавайте активний обліковий запис або область дозволів до ключа запиту, якщо кешовані подання можуть пережити зміну ідентичності.
- Вимикайте `keepPreviousData` на межах робочого простору або авторизації.
- Викликайте `client.clear()`, створюйте новий `NetronReactClient` або повторно монтуйте `NetronProvider` / `MultiBackendProvider` із новим React `key` під час виходу чи перемикання облікового запису.

Щоб оновити кешоване значення функціонально, виконайте читання з подальшим записом:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Шаблони фільтрації {#filter-patterns}

Методи фільтрації клієнта приймають об'єкт `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. За замовчуванням `queryKey` зіставляється за префіксом; додайте `exact: true` для точного збігу.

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

У результаті доступний прапорець `isStale` — компоненти можуть показувати ненав'язливий індикатор «оновлення», поки виконується stale-while-revalidate.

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
1. **Скасування (Cancel)** — щоб уникнути стану гонитви з активними запитами.
2. **Знімок (Snapshot)** — для відкоту.
3. **Оптимістичний запис** — для миттєвого відгуку в інтерфейсі.
4. **Відкат у разі помилки** — відновлення знімка.
5. **Інвалідація після завершення** — повторна синхронізація з актуальними даними сервера.

## Інвалідація за тегами {#tag-based-invalidation}

Для HTTP-клієнтів без React приєднайте `HttpCacheManager` до вузла (peer) і позначайте виклики тегами через fluent-метод `.cache({ tags })`:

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
- `feature:<flag>` — інвалідувати при зміні прапорця

Один запис кешу може мати кілька тегів; інвалідація будь-якого з них видаляє цей запис. `cache.invalidate()` також приймає `RegExp` для ключа або рядок вигляду `'prefix*'` для інвалідації за шаблоном.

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

Коли користувач наводить курсор на посилання, завантажте дані цільової сторінки заздалегідь, щоб перехід відрендерився миттєво.

## Статистика кешу {#cache-stats}

Fluent `HttpCacheManager` надає статистику влучань і промахів:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Виводьте її в devtools або на панель метрик.

## Сумісність із React Query {#react-query-parity}

API QueryCache у netron-react навмисно зроблено сумісним із TanStack Query на високому рівні — якщо ви користувалися React Query, ментальна модель повністю переноситься. Відмінності:

- Ключ кешу має формат `[service, method, args]`, а не довільну форму.
- Працює поверх netron-browser, а не напряму через fetch.
- Підписка відбувається через хуки `useService` / `useQuery` з тією самою структурою.

## Найкращі практики {#best-practices}

- **`staleTime` ≥ 30 с** для більшості запитів читання — дозволяє уникнути зайвих повторних завантажень.
- **`refetchOnWindowFocus: true`** для дашбордів і адміністративних панелей — підтримує актуальність даних після повернення на вкладку.
- **Оптимістичні оновлення** для мутацій, що потребують швидкого відгуку — але завжди виконуйте інвалідацію після завершення, щоб узгодити стан із сервером.
- **Інвалідуйте за найширшим доцільним ключем** після мутацій — інвалідація `['users']` після створення користувача охопить виклики `list`, `count` і `getUser`.
- **Використовуйте теги для клієнтів без React** — ними простіше керувати, ніж шаблонами ключів.
- **Не кешуйте мутувальні виклики.** `delete` / `update` ніколи не повинні читати з кешу.

## Антипатерни {#anti-patterns}

- **`staleTime: 0` усюди.** Нівелює переваги кешування; кожне монтування виконує повторний запит.
- **`cacheTime: Infinity`.** Кеш зростає необмежено, а перший виклик після перезавантаження сторінки все одно холодний.
- **Ручний запис у кеш із кількох компонентів.** Використовуйте інвалідацію; ручні записи призводять до розбіжностей стану.
- **Кешування списків із пагінацією без ключів, що враховують сторінку.** `[users, list, {page: 1}]` і `[users, list, {page: 2}]` мають бути окремими ключами.
- **Інвалідація після кожного натискання клавіші.** Застосовуйте debounce або переносьте її в `onBlur`.

## Дивіться також {#see-also}

- [Браузерний клієнт](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибекенд](./multi-backend.md) — спільний кеш між бекендами
