---
sidebar_position: 6
id: "uk/frontend/netron/caching"
slug: "/uk/docs/frontend/netron/caching"
title: "Кешування"
description: "LRU-кеш, стратегія stale-while-revalidate, інвалідація за тегами."
locale: "uk"
canonicalId: "frontend/netron/caching"
canonicalSha256: "40adc27c19c96b56"
---

# Кешування {#caching}

netron-browser кешує HTTP-відповіді через свій **fluent HTTP-інтерфейс** (`HttpCacheManager`); netron-react додає поверх нього кеш запитів із підписками, адаптованими під React.

## Два шари кешування {#two-cache-layers}

| Шар | Коли використовувати |
| --- | -------------------- |
| **fluent-кеш netron-browser** (`HttpCacheManager`) | Vanilla JS / web workers / не-React HTTP-клієнти |
| **QueryCache netron-react** | React-застосунки — використовується в `useQuery` |

Обидва шари мають однакову семантику TTL / stale-while-revalidate / інвалідації за тегами. Оберіть один — не кешуйте двічі.

> Fluent-кеш вмикається явно для кожного виклику (`.cache(...)`) на
> сервісі, отриманому через `peer.queryFluentInterface(...)`. Базовий
> шлях `createClient()` / `HttpClient` **не** кешує
> (`NetronClientOptions.http` не має опцій кешування; лише багатобекендний
> `HttpBackendOptions` зберігає неактивні застарілі поля `caching`/`cacheTTL`/`batching`).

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
| `staleTime` | `0` | Дані залишаються свіжими протягом N мс; доки вони свіжі, повторне завантаження під час монтування чи підписки не відбувається |
| `cacheTime` | `5 * 60_000` | Видалити з кешу через N мс після відмонтування останнього підписника |
| `refetchOnWindowFocus` | `true` | Повторно завантажувати дані, коли вкладка повертає фокус |
| `refetchOnReconnect` | `true` | Повторно завантажувати дані після повторного підключення WS / мережі |
| `refetchInterval` | `false` | Періодичне повторне завантаження в мс (ділить один таймер на `(cache, delay, queryKey)` між спостерігачами; пропускає такти під час активних запитів, черги чи backoff, а також невалідні значення та значення `> 2_147_483_647` мс) |
| `refetchIntervalInBackground` | `false` | Продовжувати інтервальне опитування, коли вкладку приховано (`document.hidden`) |
| `enabled` | `true` | Пропускати запит, коли встановлено `false` |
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

Аргументи порівнюються за глибокою рівністю — `{a:1, b:2}` та `{b:2, a:1}`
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

Методи фільтрації в стилі TanStack розташовані на **клієнті**;
низькорівневі методи читання/запису — на **QueryCache**
(`client.getQueryCache()`):

| Метод | Розташування | Ефект |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | кеш | Прочитати закешовані дані без підписки |
| `getQueryCache().set(key, data)` | кеш | Записати безпосередньо в кеш і витіснити активні читання в процесі виконання для цього ключа |
| `getQueryCache().setError(key, error)` | кеш | Записати явний стан помилки у запис кешу запиту |
| `getQueryCache().getReadStats()` | кеш | Агреговані лічильники допуску читань (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — без ключів, користувачів чи корисних навантажень |
| `invalidateQueries(filters)` | клієнт | Позначити відповідні звичайні та infinite-запити як застарілі, залишаючи закешовані значення видимими; активні підписники виконують повторне завантаження (infinite-запити оновлюють збережені сторінки по порядку і фіксуються разом) |
| `removeQueries(filters)` | клієнт | Видалити з кешу |
| `cancelQueries(filters)` | клієнт | Перервати активні запити в процесі виконання, що відповідають фільтру |
| `prefetchQuery(key, (signal) => ..., opts?)` | клієнт | Прогріти кеш без рендерингу; приєднується до читання, яке вже очікує виконання, навіть якщо черга заповнена, інакше пропускає виклик без виділення стану кешу в разі перенасичення |
| `resetQueryScope()` | клієнт | Збільшити ревізію області запитів (`getQueryScopeRevision()`), очистити кеші запитів і мутацій та сповістити провайдери |
| `clear()` | клієнт | Видалити все |

Прямі записи (`set`) та інвалідація витісняють поточні читання й сигналізують про
скасування, щоб запізніла відповідь від попереднього запиту не могла перезаписати
новіший стан. Кожен знімок запиту відстежує `QueryRead` (`lastReadRevision: number` та
`isReadConfirmed: boolean`): `lastReadRevision` монотонно зростає один раз на кожне
прийняте читання з кешу між спостерігачами, тоді як локальні записи (`set`/`update`),
`invalidate`, `setError`, затримка перед повторною спробою (`onBackoff`) та
SSR-гідратація скидають `isReadConfirmed` у `false` без відкоту `lastReadRevision`.
Повторне монтування зі збереженими даними та зафіксованою помилкою відображає
статус `'error'`, а не приховує невдале фонове читання. Звичайні запити та
infinite-запити зберігають окремі записи в кеші, тоді як методи фільтрації
клієнта (`invalidateQueries`, `removeQueries`, `cancelQueries`) зіставляють обидва
типи за тими самими `QueryFilters`.

### Межі облікових записів і дозволів {#account-and-permission-boundaries}

Після завершення оновлення токена транспортом остаточна відповідь `401` або `403`
очищає як звичайні, так і infinite-записи для цього конкретного ключа запиту
(включно зі збереженими сторінками та курсорами) і видаляє будь-яку копію,
показану через `keepPreviousData`. Тимчасовий збій може залишити видимою
останню успішну відповідь, тоді як після відмови в доступі подальший збій
залишає результат порожнім.

Коли сервер надсилає подію відкликання доступу до наступного читання, негайно
позначте відповідний ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` скасовує незавершені читання для цього ключа, щоб запізніла відповідь
не могла знову заповнити його, а спостерігачі ігнорують `initialData` та
`placeholderData`, доки відмова закешована — аж до наступного успішного читання
або явного запису.

Починаючи з Omnitron 0.4.42, `NetronReactClient` автоматично відстежує
налаштований `AuthenticationClient` через `watchAuthScope` (використовуючи
`WeakRef`, щоб клієнт не утримувався в пам'яті) і скидає кеші запитів та мутацій
щоразу, коли змінюється автентифікована область (ідентифікатор користувача,
ідентифікатор сесії, ролі, дозволи, області видимості (scopes),
тип/видавець/аудиторія токена, непрозорі токени або непорожні метадані
контексту). Звичайні оновлення токена, які зберігають ту саму перевірену
область, залишають кеш недоторканим.

Коли ваш застосунок перемикає межу авторизації поза самим токеном автентифікації
(наприклад, активний робочий простір, тенант або організацію), явно скиньте
область кешу без розриву транспортних з'єднань:

- Викличте `client.resetQueryScope()` на однобекендному `NetronReactClient`
  (`<NetronProvider>` прив'язує ключ свого піддерева контексту до
  `getQueryScopeRevision()`, тож спостерігачі чисто перемонтовуються, поки
  володіння транспортом залишається за межами цієї ключової межі).
- Передайте непрозорий проп `cacheScope` (ревізію тенанта/організації/дозволів,
  у жодному разі не токен) у `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Додайте активний робочий простір або тенант до ключа запиту й вимкніть
  `keepPreviousData` при перетині меж авторизації.
- Використовуйте [`useSensitiveQuery`](./react.md#usesensitivequery) для подань,
  які мають синхронно очищатися на події `pagehide`, приховування вкладки або
  втрати фокусу вікна. Чутливі варіанти живуть у приватних просторах імен кешу,
  ізольованих від звичайних записів `useQuery` (і виключених із `dehydrate()`),
  миттєво протерміновуються при відмонтуванні останнього спостерігача і все одно
  відкликаються публічними `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll`
  та відмовами в доступі 401/403.

### Обмежені спільні читання та скасування {#bounded-shared-reads-and-cancellation}

Кожен `QueryCache` застосовує окремий `QueryScheduler` на кеш після об'єднання за
ключем запиту та перед відправленням RPC. Налаштовуйте ліміти через `QueryLimits`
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

Невалідні ліміти викидають `RangeError`. Окремі читання поза межами черги FIFO
відхиляються з `QueryCapacityError` (`retryable === false`), тоді як повторні
спроби утримують той самий слот допуску. `QueryCache` також відстежує активних
увімкнених читачів окремо від пасивних слухачів: коли останній увімкнений
спостерігач відмонтовується або вимикається, фонове читання без утримання
переривається після мікрозавдання (що зберігає коректну роботу React StrictMode
та повторну підписку сусідніх компонентів). Явні виклики `refetch()`,
`prefetchQuery()` та завантаження із `suspense: true` залишаються утриманими
після відмонтування.

Щоб прочитати або функціонально оновити закешоване значення напряму,
використовуйте `client.getQueryData(queryKey)` і
`client.setQueryData(queryKey, updater)` (що надсилає подію `'queryUpdated'`
активним спостерігачам):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Шаблони фільтрації {#filter-patterns}

Методи фільтрації клієнта приймають об'єкт `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
За замовчуванням `queryKey` виконує пошук за префіксом; додайте `exact: true`
для точного збігу.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функціональна форма `predicate` дає змогу виконувати інвалідацію за віком,
станом або будь-якою довільною умовою.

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

`isStale` надається в результаті — компоненти можуть показувати ненав'язливий
індикатор «оновлення», поки триває фоновий stale-while-revalidate.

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
2. **Знімок (Snapshot)** — для можливості відкоту.
3. **Оптимістичний запис** — для миттєвого відгуку інтерфейсу.
4. **Відкат у разі помилки** — відновлення знімка.
5. **Інвалідація після завершення (settled)** — повторна синхронізація з істинним станом на сервері.

## Інвалідація за тегами {#tag-based-invalidation}

Для не-React HTTP-клієнтів приєднайте `HttpCacheManager` до вузла (`peer`) і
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

Один запис кешу може мати кілька тегів; інвалідація будь-якого з них видаляє
запис і від'єднує всі відповідні незавершені читання в процесі виконання.
`cache.invalidate()` також приймає `RegExp` ключа або рядок `'prefix*'` для
інвалідації за шаблоном.

`HttpCacheManager` також надає об'єкт `scope`, що оновлюється під час `clear()`
(відкликаючи незавершені заповнення та скидаючи область дедуплікації), метод
`getShared(key, fetcher, options, onEntry?, signal?)` для об'єднання конкурентних
промахів кешу зі спільною політикою кешування та відсортованими тегами, а також
комбіноване витіснення в порядку запису за `maxEntries` + `maxSizeBytes` (надто
великі записи обходять сховище й очищають будь-яке старіше значення за цим ключем
без витіснення інших записів). У `QueryBuilder` виклик `.dedupe(intentId)`
обмежує дедуплікацію запитів у процесі виконання областю
`(transport, cacheManager.scope, service, method, intent, optimistic)`
(оптимістичний запис дедуплікується лише з явним `.dedupe(intentId)`),
`.optimistic()` та `.background()` не можна поєднувати, а `.invalidateOn(tags)`
інвалідує теги один раз у разі успіху в межах вихідного `cacheManager.scope`.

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
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Коли користувач наводить курсор на посилання, завантажте дані цільової сторінки
заздалегідь, щоб вона відрендерилася миттєво. Функція `fetcher` отримує
`AbortSignal`; `prefetchQuery` приєднується до читання, яке вже очікує виконання
для того самого ключа, навіть якщо черга читань заповнена, а інакше пропускає
виклик без виділення стану кешу (збільшуючи `getReadStats().rejected`), коли
пропускну здатність вичерпано.

## Статистика кешу {#cache-stats}

Fluent-інтерфейс `HttpCacheManager` надає статистику влучань і промахів:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Виводьте її в інструментах розробника або на панелі метрик.

## Сумісність із React Query {#react-query-parity}

API QueryCache у netron-react навмисно зроблено сумісним із TanStack Query на
високому рівні — якщо ви користувалися React Query, ментальна модель переноситься
безпосередньо. Відмінності:

- Ключ кешу має формат `[service, method, args]`, а не довільну форму.
- Працює поверх netron-browser, а не сирого fetch.
- Підписка відбувається через хуки `useService` / `useQuery`; форма API та сама.

## Найкращі практики {#best-practices}

- **`staleTime` ≥ 30 с** для більшості запитів на читання — дозволяє уникнути
  зайвих повторних завантажень.
- **`refetchOnWindowFocus: true`** для дашбордів і адміністративних панелей —
  підтримує актуальність даних після повернення на вкладку.
- **Оптимістичні оновлення** для мутацій зі швидким відгуком — але завжди
  виконуйте інвалідацію після завершення (`settled`), щоб узгодитися з істинним
  станом на сервері.
- **Виконуйте інвалідацію за найширшим доцільним ключем** після мутацій —
  інвалідація `['users']` після створення користувача охоплює виклики `list`,
  `count` та `getUser`.
- **Використовуйте теги для не-React клієнтів** — з ними простіше працювати,
  ніж із шаблонами ключів.
- **Не кешуйте виклики мутацій.** `delete` / `update` ніколи не повинні читати
  дані з кешу.

## Антипатерни {#anti-patterns}

- **`staleTime: 0` усюди.** Нівелює кешування; кожне монтування
  виконує повторний запит.
- **`cacheTime: Infinity`.** Кеш зростає необмежено; перший виклик
  після перезавантаження сторінки все одно буде «холодним».
- **Ручний запис у кеш із кількох компонентів.** Використовуйте
  інвалідацію; ручні записи з часом розсинхронізуються.
- **Кешування списків із пагінацією без ключів, що враховують сторінку.**
  `[users, list, {page: 1}]` і `[users, list, {page: 2}]`
  мають бути окремими ключами.
- **Інвалідація після кожного натискання клавіші.** Застосовуйте
  debounce або перенесіть її в `onBlur`.

## Дивіться також {#see-also}

- [Браузерний клієнт](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — плинний інтерфейс `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Робота з кількома бекендами](./multi-backend.md) — спільний кеш між бекендами
