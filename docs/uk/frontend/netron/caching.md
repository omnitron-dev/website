---
sidebar_position: 6
id: "uk/frontend/netron/caching"
slug: "/uk/docs/frontend/netron/caching"
title: "Кешування"
description: "LRU-кеш, stale-while-revalidate, інвалідація за тегами."
locale: "uk"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# Кешування {#caching}

netron-browser кешує HTTP-відповіді через свій **fluent HTTP-інтерфейс** (`HttpCacheManager`); netron-react додає поверх нього кеш запитів із підписками, орієнтованими на React.

## Два рівні кешування {#two-cache-layers}

| Рівень | Коли використовувати |
| ----- | ----------- |
| **Fluent-кеш netron-browser** (`HttpCacheManager`) | Vanilla JS / вебворкери / HTTP-клієнти без React |
| **QueryCache у netron-react** | Застосунки React — використовується хуком `useQuery` |

Обидва рівні мають однакову семантику TTL / stale-while-revalidate / інвалідації за тегами. Оберіть один — не дублюйте кешування.

> Fluent-кеш вмикається окремо для кожного виклику (`.cache(...)`) у сервісі,
> отриманому через `peer.queryFluentInterface(...)`. Базовий шлях
> `createClient()` / `HttpClient` **не** кешує — його опції
> `http.caching` / `http.cacheTTL` наразі неактивні.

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

| Опція | За замовчуванням | Значення |
| ------ | ------- | ------- |
| `staleTime` | `0` | Дані вважаються свіжими протягом N мс; доки вони свіжі, повторний запит при підписці не виконується |
| `cacheTime` | `5 * 60_000` | Видалити з кешу через N мс після відмонтування останнього підписника |
| `refetchOnMount` | `true` | Повторно запитувати дані під час монтування компонента, що підписується на цей ключ |
| `refetchOnWindowFocus` | `true` | Повторно запитувати дані, коли вкладка повертає фокус |
| `refetchOnReconnect` | `true` | Повторно запитувати дані після відновлення з'єднання WS / мережі |
| `refetchInterval` | `false` | Періодичний повторний запит у мс (пропускає ключі в процесі виконання та некоректні значення або значення `> 2_147_483_647` мс) |
| `refetchIntervalInBackground` | `false` | Продовжувати інтервальне опитування, доки вкладка прихована (`document.hidden`) |
| `enabled` | `true` | Пропускати запит, якщо `false` |
| `placeholderData` | — | Початкове значення до першого завантаження |
| `select` | — | Трансформувати `data` для кожної підписки |

### Ключ кешу {#cache-key}

Генерується з `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Аргументи порівнюються глибокою рівністю — `{a:1, b:2}` і `{b:2, a:1}`
збігаються. Низькорівневі допоміжні функції зіставлення ключів і пакетування
(`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`,
`deepEqual`, `calculateRetryDelay`, `createAbortSignal`) також можна
імпортувати безпосередньо з `@omnitron-dev/netron-react/cache`.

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

Методи фільтрації в стилі TanStack містяться на **клієнті**;
низькорівневі методи читання/запису містяться в **QueryCache**
(`client.getQueryCache()`):

| Метод | Розташування | Ефект |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | кеш | Прочитати кешовані дані без підписки |
| `getQueryCache().set(key, data)` | кеш | Записати безпосередньо в кеш і витіснити читання в процесі виконання для цього ключа |
| `getQueryCache().setError(key, error)` | кеш | Зафіксувати явний стан помилки у записі запиту |
| `getQueryCache().getReadStats()` | кеш | Агреговані лічильники допуску читання (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — без ключів, користувачів чи корисних навантажень |
| `invalidateQueries(filters)` | клієнт | Позначити відповідні звичайні та нескінченні запити як застарілі, залишаючи кешовані значення видимими; активні підписники виконують повторний запит (нескінченні запити оновлюють збережені сторінки по порядку та фіксують зміни разом) |
| `removeQueries(filters)` | клієнт | Видалити з кешу |
| `cancelQueries(filters)` | клієнт | Перервати запити в процесі виконання, що відповідають фільтру |
| `prefetchQuery(key, (signal) => ..., opts?)` | клієнт | Прогріти кеш без рендерингу; приєднується до читання, що вже очікує виконання, навіть коли черга заповнена, інакше пропускає виклик без виділення стану кешу при переповненні |
| `resetQueryScope()` | клієнт | Збільшити ревізію області запитів (`getQueryScopeRevision()`), очистити кеші запитів і мутацій та сповістити провайдерів |
| `clear()` | клієнт | Видалити все |

Прямі записи (`set`) та інвалідація витісняють читання в процесі виконання й
сигналізують про скасування, щоб запізніла відповідь від попереднього запиту
не могла перезаписати новіший стан. Звичайні запити та нескінченні запити
зберігають окремі записи в кеші, тоді як методи фільтрації клієнта
(`invalidateQueries`, `removeQueries`, `cancelQueries`) зіставляють обидва типи
за тим самим `QueryFilters`.

### Межі облікового запису та дозволів {#account-and-permission-boundaries}

Після того як транспорт завершить будь-яке оновлення токена, остаточний код
`401` або `403` очищує як звичайні, так і нескінченні записи для цього точного
ключа запиту (включно зі збереженими сторінками та курсорами) і відкидає
будь-яку копію, показану через `keepPreviousData`. Тимчасовий збій може
залишити останню успішну відповідь видимою, тоді як після відмови в доступі
подальший збій залишає результат порожнім.

Коли сервер надсилає подію відкликання доступу до наступного читання,
негайно позначте відповідний ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` скасовує очікувані читання для цього ключа, щоб запізніла відповідь
не могла знову його заповнити, а спостерігачі ігнорують `initialData` та
`placeholderData`, доки відмова закешована — аж до наступного успішного читання
або явного запису.

Починаючи з Omnitron 0.4.42, `NetronReactClient` автоматично відстежує свій
налаштований `AuthenticationClient` через `watchAuthScope` (використовуючи
`WeakRef`, щоб клієнт не утримувався в пам'яті) і скидає кеші запитів та
мутацій щоразу, коли змінюється автентифікована область (ідентифікатор
користувача, ідентифікатор сесії, ролі, дозволи, області видимості, тип/видавець/аудиторія
токена, непрозорі токени або непорожні метадані контексту). Звичайні оновлення
токена, які зберігають ту саму перевірену область, залишають кеш недоторканим.

Коли ваш застосунок перемикає межу авторизації поза самим токеном
автентифікації (наприклад, активний робочий простір, тенант чи організацію),
скидайте область кешу явно без розриву транспортних з'єднань:

- Викличте `client.resetQueryScope()` на `NetronReactClient` з одним бекендом
  (`<NetronProvider>` прив'язує ключ свого піддерева контексту до
  `getQueryScopeRevision()`, тому спостерігачі чисто перемонтовуються, тоді як
  володіння транспортом залишається поза межею з ключем).
- Передайте непрозору властивість `cacheScope` (ревізію тенанта/організації/дозволів,
  ніколи не токен) у `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Включайте активний робочий простір або тенант у ключ запиту та вимикайте
  `keepPreviousData` при перетині меж авторизації.

### Обмежене спільне читання та скасування {#bounded-shared-reads-and-cancellation}

Кожен `QueryCache` застосовує власний `QueryScheduler` після об'єднання за
ключем запиту і перед відправленням RPC. Налаштовуйте ліміти через `QueryLimits`
у `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) або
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

Некоректні ліміти викидають `RangeError`. Окремі читання поза межами черги FIFO
відхиляються з помилкою `QueryCapacityError` (`retryable === false`), тоді як
повторні спроби утримують той самий слот допуску. `QueryCache` також відстежує
активних увімкнених читачів окремо від пасивних слухачів: коли останній
увімкнений спостерігач відмонтовується або вимикається, незбережене фонове
читання переривається після мікрозавдання (зберігаючи роботу React StrictMode
та повторну підписку сусідніх компонентів). Явні виклики `refetch()`,
`prefetchQuery()` та запити з `suspense: true` зберігаються після відмонтування.

Щоб функціонально оновити кешоване значення, виконайте читання, а потім запис:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Шаблони фільтрації {#filter-patterns}

Методи фільтрації клієнта приймають об'єкт `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
За замовчуванням `queryKey` виконує зіставлення за префіксом; додайте
`exact: true` для точного збігу.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функціональна форма `predicate` дозволяє виконувати інвалідацію за віком,
станом або будь-якою власною умовою.

## Стратегія stale-while-revalidate {#stale-while-revalidate}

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

`isStale` надається в результаті — компоненти можуть показувати
непомітний індикатор «оновлення», доки виконується stale-while-revalidate.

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
1. **Скасувати** (`cancelQueries`), щоб уникнути стану гонитви з активними завантаженнями.
2. **Зробити знімок** для відкату.
3. **Оптимістично записати** для миттєвого відгуку інтерфейсу.
4. **Відкотити у разі помилки** — відновити знімок.
5. **Інвалідувати після завершення** — повторно синхронізуватися з істинним станом сервера.

## Інвалідація на основі тегів {#tag-based-invalidation}

Для HTTP-клієнтів без React приєднайте `HttpCacheManager` до peer і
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
- `tenant:<id>` — інвалідувати запити одного тенанта
- `entity:<type>` — інвалідувати одну колекцію
- `feature:<flag>` — інвалідувати при перемиканні прапорця

Один запис кешу може містити кілька тегів; інвалідація будь-якого з них
видаляє запис. `cache.invalidate()` також приймає `RegExp` ключа або рядок
`'prefix*'` для інвалідації за шаблоном.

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
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Коли користувач наводить курсор на посилання, завантажте дані цільової
сторінки заздалегідь, щоб вона відрендерилася миттєво. `fetcher` отримує
`AbortSignal`; `prefetchQuery` приєднується до читання, що вже очікує
виконання для того самого ключа, навіть якщо черга читання заповнена, а
інакше пропускає виконання без виділення стану кешу (збільшуючи
`getReadStats().rejected`), коли пропускна здатність вичерпана.

## Статистика кешу {#cache-stats}

Fluent `HttpCacheManager` надає статистику влучань і промахів:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Виводьте її в devtools або на дашборді метрик.

## Сумісність із React Query {#react-query-parity}

API `QueryCache` у netron-react на високому рівні навмисно сумісний із
TanStack Query — якщо ви користувалися React Query, ментальна модель повністю
переноситься. Відмінності:

- Ключ кешу має формат `[service, method, args]`, а не довільну форму.
- Під капотом використовується netron-browser, а не сирий `fetch`.
- Підписка відбувається через хуки `useService` / `useQuery`; форма та сама.

## Найкращі практики {#best-practices}

- **`staleTime` ≥ 30 с** для більшості запитів читання — економить зайві
  повторні завантаження.
- **`refetchOnWindowFocus: true`** для дашбордів та адміністративних
  панелей — підтримує актуальність даних після повернення на вкладку.
- **Оптимістичні оновлення** для мутацій зі швидким відгуком — але
  завжди інвалідуйте після завершення, щоб зійтися з істинним станом сервера.
- **Інвалідуйте за найширшим доцільним ключем** після мутацій —
  інвалідація `['users']` після створення користувача охоплює виклики
  `list` + `count` + `getUser`.
- **Використовуйте теги для клієнтів без React** — це простіше
  осмислювати, ніж шаблони ключів.
- **Не кешуйте виклики мутацій.** `delete` / `update` ніколи не повинні
  читати з кешу.

## Антипатерни {#anti-patterns}

- **`staleTime: 0` всюди.** Зводить нанівець кешування; кожне монтування
  виконує повторний запит.
- **`cacheTime: Infinity`.** Кеш зростає необмежено; перший виклик
  після перезавантаження сторінки все одно буде холодним.
- **Ручні записи в кеш із кількох компонентів.** Використовуйте
  інвалідацію; ручні записи розсинхронізуються.
- **Кешування списків із пагінацією без урахування сторінки в ключах.**
  `[users, list, {page: 1}]` та `[users, list, {page: 2}]`
  мають бути окремими ключами.
- **Інвалідація після кожного натискання клавіші.** Застосовуйте debounce
  або переносьте її на `onBlur`.

## Дивіться також {#see-also}

- [Браузерний клієнт](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибекенд](./multi-backend.md) — спільний кеш між бекендами
