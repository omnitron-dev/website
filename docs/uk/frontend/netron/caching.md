---
sidebar_position: 6
id: "uk/frontend/netron/caching"
slug: "/uk/docs/frontend/netron/caching"
title: "Кешування"
description: "LRU-кеш, stale-while-revalidate, інвалідація за тегами."
locale: "uk"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# Кешування {#caching}

netron-browser кешує HTTP-відповіді через свій **fluent HTTP-інтерфейс** (`HttpCacheManager`); netron-react додає поверх нього кеш запитів із підписками, що враховують життєвий цикл React.

## Два рівні кешування {#two-cache-layers}

| Рівень | Коли використовувати |
| ------ | -------------------- |
| **fluent-кеш netron-browser** (`HttpCacheManager`) | Vanilla JS / Web Workers / HTTP-клієнти без React |
| **QueryCache у netron-react** | Застосунки React — використовується хуком `useQuery` |

Обидва рівні мають однакову семантику TTL, stale-while-revalidate та інвалідації за тегами. Оберіть один — не дублюйте кешування.

> Fluent-кеш вмикається явно для окремого виклику (`.cache(...)`) на сервісі, отриманому через `peer.queryFluentInterface(...)`. Базовий шлях `createClient()` / `HttpClient` **не** виконує кешування (`NetronClientOptions.http` не має опцій кешування; лише мультибекендний `HttpBackendOptions` зберігає неактивні застарілі поля `caching`/`cacheTTL`/`batching`).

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

| Опція | За замовчуванням | Значення |
| ------ | ------- | ------- |
| `staleTime` | `0` | Дані вважаються свіжими протягом N мс; доки вони свіжі, повторне завантаження при монтуванні чи підписці не виконується |
| `cacheTime` | `5 * 60_000` | Видалити з кешу через N мс після відмонтування останнього підписника |
| `refetchOnWindowFocus` | `true` | Повторно завантажувати дані, коли вкладка знову отримує фокус |
| `refetchOnReconnect` | `true` | Повторно завантажувати дані при відновленні WS-з'єднання або мережі |
| `refetchInterval` | `false` | Періодичне повторне завантаження в мс (спільний таймер на `(cache, delay, queryKey)` між спостерігачами; пропускає активні/чергові запити, тики під час backoff та некоректні значення або значення `> 2_147_483_647` мс) |
| `refetchIntervalInBackground` | `false` | Продовжувати інтервальне опитування, доки вкладка прихована (`document.hidden`) |
| `enabled` | `true` | Пропустити запит, якщо `false` |
| `placeholderData` | — | Початкове значення до першого завантаження |
| `select` | — | Трансформація `data` для конкретної підписки |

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

Аргументи порівнюються глибоким порівнянням — `{a:1, b:2}` та `{b:2, a:1}` збігаються. Низькорівневі допоміжні функції для зіставлення ключів і пакетування (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) також можна імпортувати безпосередньо з `@omnitron-dev/netron-react/cache`.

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

Методи фільтрації в стилі TanStack розміщені на **клієнті**; низькорівневі методи читання та запису — у **QueryCache** (`client.getQueryCache()`):

| Метод | Де розміщений | Ефект |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | кеш | Прочитати кешовані дані без підписки |
| `getQueryCache().set(key, data)` | кеш | Записати в кеш напряму та витіснити активні читання для цього ключа |
| `getQueryCache().setError(key, error)` | кеш | Зафіксувати явний стан помилки для запису запиту |
| `getQueryCache().getReadStats()` | кеш | Агреговані лічильники допуску читань (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — без ключів, користувачів чи корисних навантажень |
| `invalidateQueries(filters)` | клієнт | Позначити відповідні звичайні та нескінченні запити як застарілі, залишаючи кешовані значення видимими; активні підписники виконують повторне завантаження (нескінченні запити оновлюють збережені сторінки по черзі й фіксують результат разом) |
| `removeQueries(filters)` | клієнт | Видалити з кешу |
| `cancelQueries(filters)` | клієнт | Перервати активні запити, що відповідають фільтру |
| `prefetchQuery(key, (signal) => ..., opts?)` | клієнт | Прогріти кеш без рендерингу; приєднується до читання, яке вже виконується, навіть коли черга заповнена, інакше пропускає запит без виділення стану кешу за перевантаження |
| `resetQueryScope()` | клієнт | Збільшити ревізію області запитів (`getQueryScopeRevision()`), очистити кеші запитів і мутацій та сповістити провайдери |
| `clear()` | клієнт | Очистити все |

Прямий запис (`set`) та інвалідація витісняють активні читання й сигналізують про скасування, щоб запізніла відповідь від попереднього запиту не могла перезаписати новіший стан. Кожен знімок запиту відстежує `QueryRead` (`lastReadRevision: number` та `isReadConfirmed: boolean`): `lastReadRevision` монотонно зростає один раз на прийняте читання кешу між спостерігачами, тоді як локальні записи (`set`/`update`), `invalidate`, `setError`, затримка перед повтором (`onBackoff`) та гідратація SSR скидають `isReadConfirmed` у `false` без відкату `lastReadRevision`. Повторне монтування зі збереженими даними та зафіксованою помилкою відображає статус `'error'`, а не приховує невдале фонове читання. Звичайні запити та нескінченні запити зберігають окремі записи в кеші, тоді як методи фільтрації клієнта (`invalidateQueries`, `removeQueries`, `cancelQueries`) зіставляють обидва типи за тими самими `QueryFilters`.

### Межі облікового запису та прав доступу {#account-and-permission-boundaries}

Після того як транспорт завершить будь-яке оновлення токена, фінальний статус `401` або `403` очищує як звичайні, так і нескінченні записи для цього точного ключа запиту (включно зі збереженими сторінками та курсорами) і видаляє будь-яку копію, показану через `keepPreviousData`. Тимчасовий збій може залишати видимою останню успішну відповідь, натомість після відмови в доступі подальший збій залишає результат порожнім.

Коли сервер надсилає подію відкликання доступу до наступного читання, негайно позначте відповідний ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` скасовує очікувані читання для цього ключа, щоб запізніла відповідь не змогла знову заповнити його, а спостерігачі ігнорують `initialData` та `placeholderData`, доки відмову закешовано, аж до наступного успішного читання або явного запису.

Починаючи з Omnitron 0.4.42, `NetronReactClient` автоматично відстежує налаштований `AuthenticationClient` через `watchAuthScope` (використовуючи `WeakRef`, щоб клієнт не утримувався в пам'яті) і скидає кеші запитів та мутацій щоразу, коли змінюється автентифікована область дії (ідентифікатор користувача, ідентифікатор сесії, ролі, дозволи, області видимості, тип/видавець/аудиторія токена, непрозорі токени або непорожні метадані контексту). Звичайні оновлення токена, які зберігають ту саму перевірену область дії, залишають кеш недоторканим.

Коли ваш застосунок перемикає межу авторизації поза самим токеном автентифікації (наприклад, активний робочий простір, тенант чи організацію), скидайте область кешу явно без розриву транспортних з'єднань:

- Викличте `client.resetQueryScope()` на однобекендному `NetronReactClient`
  (`<NetronProvider>` прив'язує ключ свого піддерева контексту до `getQueryScopeRevision()`, тому спостерігачі чисто перемонтовуються, а володіння транспортом залишається поза межею цього ключа).
- Передайте непрозорий проп `cacheScope` (ревізію тенанта, організації чи прав доступу, але в жодному разі не токен) у `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Додавайте активний робочий простір або тенанта до ключа запиту й вимикайте `keepPreviousData` при перетині меж авторизації.
- Використовуйте [`useSensitiveQuery`](./react.md#usesensitivequery) для представлень, які мають синхронно вилучатися при `pagehide`, приховуванні вкладки або втраті фокусу вікном. Чутливі варіанти розміщуються у приватних просторах імен кешу, ізольованих від звичайних записів `useQuery` (і виключених із `dehydrate()`), миттєво завершують термін дії при відмонтуванні останнього спостерігача та все одно відкликаються публічними методами `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` і відмовами доступу 401/403.

### Обмежені спільні читання та скасування {#bounded-shared-reads-and-cancellation}

Кожен `QueryCache` застосовує окремий `QueryScheduler` на рівні кешу після коалесценції ключів запитів і перед відправленням RPC. Налаштовуйте обмеження через `QueryLimits` у `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) або `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Некоректні обмеження викидають `RangeError`. Окремі читання поза межами черги FIFO відхиляються з `QueryCapacityError` (`retryable === false`), тоді як повторні спроби утримують той самий слот допуску. `QueryCache` також відстежує активних увімкнених читачів окремо від пасивних слухачів: коли останній увімкнений спостерігач відмонтовується або вимикається, фонове читання, що не утримується, переривається після мікрозадачі (зі збереженням сумісності з React StrictMode та повторною підпискою сусідніх компонентів). Явні виклики `refetch()`, `prefetchQuery()` та завантаження із `suspense: true` утримуються після відмонтування.

Щоб безпосередньо прочитати або функціонально оновити кешоване значення, використовуйте `client.getQueryData(queryKey)` та `client.setQueryData(queryKey, updater)` (що надсилає подію `'queryUpdated'` активним спостерігачам):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Шаблони фільтрації {#filter-patterns}

Методи фільтрації клієнта приймають об'єкт `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. За замовчуванням `queryKey` зіставляється за префіксом; додайте `exact: true` для точного збігу.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Функціональна форма `predicate` дає змогу виконувати інвалідацію за віком, станом або будь-якою довільною умовою.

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

`isStale` повертається в результаті — компоненти можуть показувати ненав'язливий індикатор «оновлення», доки виконується stale-while-revalidate.

## Оптимістичні оновлення {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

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
1. **Скасування**, щоб уникнути стану гонитви з активними завантаженнями.
2. **Знімок** для відкату.
3. **Оптимістичний запис** для миттєвого відгуку інтерфейсу.
4. **Відкат у разі помилки** — відновлення знімка.
5. **Інвалідація після завершення** — повторна синхронізація з істинним станом сервера.

## Інвалідація на основі тегів {#tag-based-invalidation}

Для HTTP-клієнтів без React прикріпіть `HttpCacheManager` до вузла (`peer`) та позначайте виклики тегами через fluent-метод `.cache({ tags })`:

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
  .getUser('u_42');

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

Один запис кешу може містити кілька тегів; інвалідація будь-якого з них видаляє запис і від'єднує всі відповідні активні очікувані читання. `cache.invalidate()` також приймає `RegExp` ключа або рядок `'prefix*'` для інвалідації за шаблоном.

`HttpCacheManager` також надає об'єкт `scope`, який оновлюється під час `clear()` (відкликаючи поточні заповнення та скидаючи область дедуплікації), `getShared(key, fetcher, options, onEntry?, signal?)` для об'єднання конкурентних промахів кешу зі спільною політикою кешування й відсортованими тегами, а також комбіноване витіснення у порядку запису `maxEntries` + `maxSizeBytes` (записи надмірного розміру оминають сховище й очищують будь-яке старіше значення за цим ключем без витіснення непов'язаних записів). У `QueryBuilder` метод `.dedupe(intentId)` обмежує дедуплікацію активних запитів кортежем `(transport, cacheManager.scope, service, method, intent, optimistic)` (оптимістичний запис дедуплікується лише з явним `.dedupe(intentId)`), `.optimistic()` та `.background()` не можна поєднувати, а `.invalidateOn(tags)` одноразово інвалідує теги при успіху в межах початкового `cacheManager.scope`.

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

Коли користувач наводить курсор на посилання, виконайте попереднє завантаження даних цільової сторінки, щоб вона відрендерилася миттєво. Функція `fetcher` отримує `AbortSignal`; `prefetchQuery` приєднується до читання, яке вже очікує виконання для того самого ключа, навіть якщо черга читань заповнена, а інакше пропускає операцію без виділення стану кешу (збільшуючи `getReadStats().rejected`), коли пропускна здатність вичерпана.

## Статистика кешу {#cache-stats}

Fluent-інтерфейс `HttpCacheManager` надає статистику влучань і промахів:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Відображайте її в інструментах розробника або на панелі метрик.

## Сумісність із React Query {#react-query-parity}

API QueryCache у netron-react навмисно зроблений сумісним із TanStack Query на високому рівні — якщо ви користувалися React Query, ментальна модель переноситься безпосередньо. Відмінності:

- Ключ кешу має формат `[service, method, args]`, а не довільну форму.
- Працює на базі netron-browser, а не сирого fetch.
- Підписка здійснюється через хуки `useService` / `useQuery` тієї самої форми.

## Найкращі практики {#best-practices}

- **`staleTime` ≥ 30 с** для більшості запитів читання — дає змогу уникнути зайвих повторних завантажень.
- **`refetchOnWindowFocus: true`** для дашбордів та адміністративних інтерфейсів — підтримує актуальність даних після повернення на вкладку.
- **Оптимістичні оновлення** для мутацій зі швидким відгуком — але завжди інвалідуйте кеш після завершення, щоб узгодити стан із сервером.
- **Інвалідуйте за найширшим доцільним ключем** після мутацій — інвалідація `['users']` після створення користувача охоплює виклики `list` + `count` + `getUser`.
- **Використовуйте теги для клієнтів без React** — із ними простіше працювати, ніж із шаблонами ключів.
- **Не кешуйте мутуючі виклики.** `delete` / `update` ніколи не повинні читати з кешу.

## Антипатерни {#anti-patterns}

- **`staleTime: 0` усюди.** Зводить кешування нанівець; кожне монтування
  виконує повторний запит.
- **`cacheTime: Infinity`.** Кеш зростає необмежено; перший виклик
  після перезавантаження сторінки все одно буде «холодним».
- **Ручний запис у кеш із кількох компонентів.** Використовуйте
  інвалідацію; ручні записи призводять до розсинхронізації.
- **Кешування списків із пагінацією без ключів, що враховують сторінку.**
  `[users, list, {page: 1}]` і `[users, list, {page: 2}]`
  мають бути окремими ключами.
- **Інвалідація після кожного натискання клавіші.** Застосовуйте debounce
  або перенесіть її в `onBlur`.

## Дивіться також {#see-also}

- [Браузерний клієнт](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent-інтерфейс `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Кілька бекендів](./multi-backend.md) — спільний кеш між бекендами
