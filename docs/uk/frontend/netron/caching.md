---
sidebar_position: 6
id: "uk/frontend/netron/caching"
slug: "/uk/docs/frontend/netron/caching"
title: "Кешування"
description: "LRU-кеш, stale-while-revalidate, інвалідація за тегами."
locale: "uk"
canonicalId: "frontend/netron/caching"
canonicalSha256: "513a04dacbd1db8d"
---

# Кешування {#caching}

netron-browser кешує HTTP-відповіді через свій **fluent HTTP-інтерфейс** (`HttpCacheManager`); netron-react додає зверху кеш запитів із підписками, що враховують життєвий цикл React.

## Два рівні кешування {#two-cache-layers}

| Рівень | Коли використовувати |
| ------ | -------------------- |
| **Fluent-кеш netron-browser** (`HttpCacheManager`) | Vanilla JS / web workers / не-React HTTP-клієнти |
| **QueryCache у netron-react** | React-застосунки — використовується в `useQuery` |

Обидва рівні мають однакову семантику TTL / stale-while-revalidate / інвалідації за тегами. Оберіть один — не кешуйте двічі.

> Fluent-кеш вмикається явно для кожного виклику (`.cache(...)`) на сервісі,
> отриманому через `peer.queryFluentInterface(...)`. Базовий шлях
> `createClient()` / `HttpClient` **не** кешує — його параметри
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

| Параметр | Значення за замовчуванням | Призначення |
| -------- | ------------------------- | ----------- |
| `staleTime` | `0` | Дані вважаються свіжими протягом N мс; доки вони свіжі, повторний запит при підписці не виконується |
| `cacheTime` | `5 * 60_000` | Видалити з кешу через N мс після розмонтування останнього підписника |
| `refetchOnMount` | `true` | Повторно завантажити дані під час монтування компонента, що підписується на цей ключ |
| `refetchOnWindowFocus` | `true` | Повторно завантажити дані, коли вкладка знову отримує фокус |
| `refetchOnReconnect` | `true` | Повторно завантажити дані після відновлення WS- або мережевого з'єднання |
| `refetchInterval` | `false` | Періодичне повторне завантаження в мс (використовує спільний таймер для `(cache, delay, queryKey)` між усіма спостерігачами; пропускає тіки, коли запит уже виконується / перебуває в черзі / у режимі backoff, а також невалідні значення та значення `> 2_147_483_647` мс) |
| `refetchIntervalInBackground` | `false` | Продовжувати опитування за інтервалом, коли вкладку приховано (`document.hidden`) |
| `enabled` | `true` | Пропустити запит, якщо значення `false` |
| `placeholderData` | — | Початкове значення до першого завантаження |
| `select` | — | Трансформувати `data` для кожної окремої підписки |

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

Аргументи порівнюються глибоким порівнянням на рівність — `{a:1, b:2}` і `{b:2, a:1}`
збігаються. Низькорівневі допоміжні функції для зіставлення ключів і пакетування (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) також можна імпортувати напряму з
`@omnitron-dev/netron-react/cache`.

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

Методи фільтрації у стилі TanStack розміщено на **клієнті**, а низькорівневі
методи читання/запису — на **QueryCache** (`client.getQueryCache()`):

| Метод | Де розміщений | Ефект |
| ----- | ------------- | ----- |
| `getQueryCache().get(key)` | кеш | Прочитати закешовані дані без підписки |
| `getQueryCache().set(key, data)` | кеш | Записати в кеш напряму та витіснити активні читання для цього ключа |
| `getQueryCache().setError(key, error)` | кеш | Зафіксувати явний стан помилки для запису запиту |
| `getQueryCache().getReadStats()` | кеш | Агреговані лічильники допуску читань (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — без ключів, користувачів чи корисних навантажень |
| `invalidateQueries(filters)` | клієнт | Позначити відповідні звичайні та нескінченні запити як застарілі, залишаючи закешовані значення видимими; активні підписники виконують повторне завантаження (нескінченні запити оновлюють збережені сторінки по порядку та фіксують зміни разом) |
| `removeQueries(filters)` | клієнт | Видалити з кешу |
| `cancelQueries(filters)` | клієнт | Перервати активні запити, що відповідають фільтру |
| `prefetchQuery(key, (signal) => ..., opts?)` | клієнт | Прогріти кеш без рендерингу; приєднується до читання, яке вже очікує виконання, навіть якщо черга заповнена, інакше пропускає виклик без виділення стану кешу при перевантаженні |
| `resetQueryScope()` | клієнт | Збільшити ревізію області запитів (`getQueryScopeRevision()`), очистити кеші запитів і мутацій та сповістити провайдерів |
| `clear()` | клієнт | Очистити все |

Прямі записи (`set`) та інвалідація витісняють активні читання й сигналізують
про скасування, щоб запізніла відповідь від попереднього запиту не могла перезаписати новіший
стан. Звичайні запити та нескінченні запити зберігають окремі записи в кеші, тоді як
методи фільтрації клієнта (`invalidateQueries`, `removeQueries`, `cancelQueries`)
зіставляють обидва типи за тим самим об'єктом `QueryFilters`.

### Межі облікових записів і дозволів {#account-and-permission-boundaries}

Після того як транспорт завершить будь-яке оновлення токена, остаточна відповідь `401` або `403`
очищає як звичайні, так і нескінченні записи для цього точного ключа запиту (включно зі збереженими
сторінками та курсорами) і видаляє будь-яку копію, показану через `keepPreviousData`. Тимчасовий
збій може залишити видимою останню успішну відповідь, тоді як після відмови в доступі
наступний збій залишає результат порожнім.

Коли сервер надсилає подію відкликання доступу до наступного читання, негайно позначте
відповідний ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` скасовує очікувані читання для цього ключа, щоб запізніла відповідь не могла
заповнити його знову, а спостерігачі ігнорують `initialData` і `placeholderData`, доки
відмову закешовано, аж до наступного успішного читання або явного запису.

Починаючи з Omnitron 0.4.42, `NetronReactClient` автоматично відстежує налаштований
`AuthenticationClient` через `watchAuthScope` (використовуючи `WeakRef`, щоб клієнт
не утримувався в пам'яті) і скидає кеші запитів і мутацій щоразу, коли змінюється
автентифікована область дії (ідентифікатор користувача, ідентифікатор сесії, ролі, дозволи, області доступу,
тип/видавець/аудиторія токена, непрозорі токени або непорожні метадані контексту).
Звичайне оновлення токена, що зберігає ту саму перевірену область дії, залишає кеш
недоторканим.

Коли ваш застосунок перемикає межу авторизації поза межами самого токена автентифікації
(наприклад, активний робочий простір, тенант або організацію), скиньте область
кешу явно, не розриваючи транспортних з'єднань:

- Викличте `client.resetQueryScope()` на однобекендовому `NetronReactClient`
  (`<NetronProvider>` прив'язує ключ свого піддерева контексту до `getQueryScopeRevision()`, тож
  спостерігачі чисто перемонтовуються, поки володіння транспортом залишається поза межами
  цієї межі з ключем).
- Передайте непрозорий проп `cacheScope` (ревізію тенанта/організації/дозволів, у жодному разі не
  токен) до `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Включіть активний робочий простір або тенант у ключ запиту та вимкніть
  `keepPreviousData` при перетині меж авторизації.
- Використовуйте [`useSensitiveQuery`](./react.md#usesensitivequery) для представлень, які мають
  синхронно відкликатися при `pagehide`, приховуванні вкладки або втраті фокусу вікном. Чутливі
  варіанти зберігаються у приватних просторах імен кешу, ізольованих від звичайних записів `useQuery`
  (і виключених із `dehydrate()`), миттєво втрачають актуальність після розмонтування останнього
  спостерігача та все одно відкликаються публічними `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` і відмовами доступу 401/403.

### Обмежене спільне читання та скасування {#bounded-shared-reads-and-cancellation}

Кожен `QueryCache` застосовує окремий `QueryScheduler` для кешу після об'єднання однакових
ключів запитів і перед відправленням RPC. Налаштуйте обмеження через `QueryLimits` у
`NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) або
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

Некоректні обмеження викидають `RangeError`. Окремі читання понад чергу FIFO відхиляються
з помилкою `QueryCapacityError` (`retryable === false`), тоді як повторні спроби утримують той самий
слот допуску. `QueryCache` також відстежує активних увімкнених читачів окремо від
пасивних слухачів: коли останній увімкнений спостерігач розмонтовується або вимикається,
неутримуване фонове читання переривається через одну мікрозадачу (зберігаючи роботу React
StrictMode та повторну підписку сусідніх компонентів). Явні виклики `refetch()`,
`prefetchQuery()` та завантаження з `suspense: true` залишаються утриманими після розмонтування.

Щоб функціонально оновити закешоване значення, виконайте читання з подальшим записом:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Шаблони фільтрації {#filter-patterns}

Методи фільтрації клієнта приймають об'єкт `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
За замовчуванням `queryKey` зіставляється за префіксом; додайте `exact: true` для
точного збігу.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функціональна форма `predicate` дає змогу інвалідувати записи за віком,
станом або будь-якою власною умовою.

## Стратегія stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Послідовність дій під час монтування компонента:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

У результаті доступне поле `isStale` — компоненти можуть показувати
ненав'язливий індикатор «оновлення», доки виконується
stale-while-revalidate.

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
1. **Скасування (Cancel)** — щоб уникнути стану гонитви з активними завантаженнями.
2. **Знімок (Snapshot)** — для відкоту змін.
3. **Оптимістичний запис (Optimistic write)** — для миттєвого відгуку інтерфейсу.
4. **Відкіт при помилці (Rollback on error)** — відновлення зі знімка.
5. **Інвалідація після завершення (Invalidate on settled)** — повторна синхронізація з фактичним станом сервера.

## Інвалідація за тегами {#tag-based-invalidation}

Для не-React HTTP-клієнтів підключіть `HttpCacheManager` до
peer і позначайте виклики тегами через fluent-метод `.cache({ tags })`:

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

Один запис кешу може містити кілька тегів; інвалідація будь-якого
з них видаляє запис і від'єднує всі відповідні активні очікувані читання.
`cache.invalidate()` також приймає `RegExp` ключа або рядок `'prefix*'` для
інвалідації за шаблоном.

`HttpCacheManager` також надає об'єкт `scope`, який ротується при виклику `clear()` (відкликаючи
активні заповнення кешу та скидаючи область дедуплікації), метод `getShared(key, fetcher, options, onEntry?, signal?)`
для об'єднання одночасних промахів кешу зі спільною політикою кешування та відсортованими тегами,
а також комбіноване витіснення у порядку запису за `maxEntries` + `maxSizeBytes` (надто великі
записи обходять сховище та очищають будь-яке старіше значення за цим ключем без витіснення
непов'язаних записів). У `QueryBuilder` виклик `.dedupe(intentId)` обмежує дедуплікацію активних запитів
до `(transport, cacheManager.scope, service, method, intent, optimistic)`
(оптимістичний запис дедуплікується лише з явним `.dedupe(intentId)`),
`.optimistic()` і `.background()` не можна поєднувати, а `.invalidateOn(tags)`
інвалідує теги один раз при успіху в межах початкового `cacheManager.scope`.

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

Коли користувач наводить курсор на посилання, завантажте дані цільової сторінки заздалегідь, щоб
вона рендерилася миттєво. Функція `fetcher` отримує `AbortSignal`;
`prefetchQuery` приєднується до читання, яке вже очікує виконання для того самого ключа, навіть якщо черга
читань заповнена, а інакше пропускає запит без виділення стану кешу (збільшуючи
`getReadStats().rejected`), коли пропускну здатність вичерпано.

## Статистика кешу {#cache-stats}

Fluent-менеджер `HttpCacheManager` надає статистику влучань і промахів:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Виводьте її в інструментах розробника або на дашборді метрик.

## Відповідність React Query {#react-query-parity}

API `QueryCache` у netron-react навмисно зроблено сумісним із TanStack
Query на високому рівні — якщо ви працювали з React
Query, ментальна модель переноситься безпосередньо. Відмінності:

- Ключ кешу має вигляд `[service, method, args]`, а не довільну форму.
- Під капотом працює netron-browser, а не сирий `fetch`.
- Підписка відбувається через хуки `useService` / `useQuery`; форма API така сама.

## Найкращі практики {#best-practices}

- **`staleTime` ≥ 30 с** для більшості запитів на читання — зменшує зайві
  повторні завантаження.
- **`refetchOnWindowFocus: true`** для дашбордів і адміністративних
  інтерфейсів — підтримує актуальність даних після повернення на вкладку.
- **Оптимістичні оновлення** для мутацій, що потребують швидкого відгуку — але
  завжди інвалідуйте дані після завершення, щоб узгодити стан із сервером.
- **Інвалідуйте за найширшим доцільним ключем** після мутацій —
  інвалідація `['users']` після створення користувача охоплює підписників `list`,
  `count` і `getUser`.
- **Використовуйте теги для не-React клієнтів** — простіше контролювати,
  ніж шаблони ключів.
- **Не кешуйте виклики мутацій.** `delete` / `update` ніколи не повинні
  читати дані з кешу.

## Антипатерни {#anti-patterns}

- **`staleTime: 0` усюди.** Нівелює сенс кешування; кожне монтування
  виконує повторне завантаження.
- **`cacheTime: Infinity`.** Кеш росте необмежено; перший виклик
  після перезавантаження сторінки все одно буде холодним.
- **Ручні записи в кеш із кількох компонентів.** Використовуйте
  інвалідацію; ручні записи призводять до розсинхронізації.
- **Кешування пагінованих списків без ключів із номером сторінки.**
  `[users, list, {page: 1}]` та `[users, list, {page: 2}]`
  мають бути окремими ключами.
- **Інвалідація після кожного натискання клавіші.** Застосовуйте debounce або переносьте
  на `onBlur`.

## Дивіться також {#see-also}

- [Браузерний клієнт](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — ланцюжковий `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибекенд](./multi-backend.md) — спільний кеш між бекендами
