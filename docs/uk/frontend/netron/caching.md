---
sidebar_position: 6
id: "uk/frontend/netron/caching"
slug: "/uk/docs/frontend/netron/caching"
title: "Кешування"
description: "LRU-кеш, стратегія stale-while-revalidate, інвалідація за тегами."
locale: "uk"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# Кешування {#caching}

netron-browser кешує HTTP-відповіді через свій **fluent HTTP-інтерфейс** (`HttpCacheManager`); netron-react додає поверх нього кеш запитів із підписками, що враховують життєвий цикл React.

## Два шари кешування {#two-cache-layers}

| Шар | Коли використовувати |
| ----- | ----------- |
| **fluent-кеш netron-browser** (`HttpCacheManager`) | Vanilla JS / вебворкери / не-React HTTP-клієнти |
| **QueryCache у netron-react** | React-застосунки — використовується в `useQuery` |

Обидва шари мають однакову семантику TTL / stale-while-revalidate / інвалідації за тегами. Оберіть один — не дублюйте кешування.

> Fluent-кеш вмикається явно для кожного виклику (`.cache(...)`) на сервісі, отриманому через `peer.queryFluentInterface(...)`. Базовий шлях `createClient()` / `HttpClient` **не** виконує кешування — його параметри `http.caching` / `http.cacheTTL` наразі неактивні.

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
| ------ | ------- | ------- |
| `staleTime` | `0` | Дані вважаються свіжими протягом N мс; поки вони свіжі, повторне завантаження під час підписки не виконується |
| `cacheTime` | `5 * 60_000` | Видалити з кешу через N мс після відмонтування останнього підписника |
| `refetchOnMount` | `true` | Повторно завантажувати дані під час монтування компонента, що підписується на цей ключ |
| `refetchOnWindowFocus` | `true` | Повторно завантажувати дані, коли вкладка знову отримує фокус |
| `refetchOnReconnect` | `true` | Повторно завантажувати дані при відновленні з'єднання WS / мережі |
| `refetchInterval` | `false` | Періодичне повторне завантаження в мс (спільний один таймер на `(cache, delay, queryKey)` між спостерігачами; пропускає такти під час активного виконання, перебування в черзі або backoff, а також невалідні значення чи значення `> 2_147_483_647` мс) |
| `refetchIntervalInBackground` | `false` | Продовжувати періодичне опитування, поки вкладка прихована (`document.hidden`) |
| `enabled` | `true` | Пропускати запит, коли значення `false` |
| `placeholderData` | — | Початкове значення до першого завантаження |
| `select` | — | Перетворити `data` для конкретної підписки |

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

Аргументи порівнюються глибоким порівнянням (`deep-equal`) — `{a:1, b:2}` і `{b:2, a:1}` збігаються. Низькорівневі допоміжні функції для зіставлення ключів і пакетного оновлення (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) також можна імпортувати безпосередньо з `@omnitron-dev/netron-react/cache`.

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

Методи фільтрації в стилі TanStack розташовані на **клієнті**, а низькорівневі методи читання й запису — на **QueryCache** (`client.getQueryCache()`):

| Метод | Розташування | Дія |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | кеш | Прочитати кешовані дані без створення підписки |
| `getQueryCache().set(key, data)` | кеш | Записати безпосередньо в кеш і витіснити активні читання для цього ключа |
| `getQueryCache().setError(key, error)` | кеш | Зафіксувати явний стан помилки для запису запиту |
| `getQueryCache().getReadStats()` | кеш | Агреговані лічильники допуску читань (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — без ключів, користувачів чи корисних навантажень |
| `invalidateQueries(filters)` | клієнт | Позначити відповідні звичайні та нескінченні запити як застарілі, залишаючи кешовані значення видимими; активні підписники виконують повторне завантаження (нескінченні запити оновлюють збережені сторінки по черзі й фіксують результат разом) |
| `removeQueries(filters)` | клієнт | Видалити з кешу |
| `cancelQueries(filters)` | клієнт | Скасувати активні запити, що відповідають фільтру |
| `prefetchQuery(key, (signal) => ..., opts?)` | клієнт | Прогріти кеш без рендерингу; приєднується до вже очікуваного читання, навіть якщо черга заповнена, а інакше пропускає виконання без виділення стану кешу при перевантаженні |
| `resetQueryScope()` | клієнт | Збільшити ревізію області запитів (`getQueryScopeRevision()`), очистити кеші запитів і мутацій та сповістити провайдери |
| `clear()` | клієнт | Видалити все |

Прямий запис (`set`) та інвалідація витісняють активні читання й сигналізують про скасування, щоб запізніла відповідь від ранішого запиту не перезаписала новіший стан. Кожен знімок запиту відстежує `QueryRead` (`lastReadRevision: number` і `isReadConfirmed: boolean`): `lastReadRevision` монотонно зростає один раз на кожне прийняте читання з кешу між спостерігачами, тоді як локальні записи (`set`/`update`), `invalidate`, `setError`, затримка повторної спроби (`onBackoff`) та SSR-гідратація скидають `isReadConfirmed` у `false` без відкоту `lastReadRevision`. Повторне монтування зі збереженими даними та зафіксованою помилкою відображає статус `'error'`, а не приховує невдале фонове читання. Звичайні запити та нескінченні запити зберігаються в окремих записах кешу, тоді як методи фільтрації клієнта (`invalidateQueries`, `removeQueries`, `cancelQueries`) зіставляють обидва типи за тими самими `QueryFilters`.

### Межі облікового запису та прав доступу {#account-and-permission-boundaries}

Після того як транспорт завершить будь-яке оновлення токена, фінальний код `401` або `403` очищує як звичайні, так і нескінченні записи для цього точного ключа запиту (включно зі збереженими сторінками та курсорами) і прибирає будь-яку копію, показану через `keepPreviousData`. Тимчасовий збій може залишати останню успішну відповідь видимою, тоді як після відмови в доступі подальший збій залишає результат порожнім.

Коли сервер надсилає подію відкликання доступу до наступного читання, негайно позначте відповідний ключ:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` скасовує незавершені читання для цього ключа, щоб запізніла відповідь не могла повторно заповнити його, а спостерігачі ігнорують `initialData` та `placeholderData`, доки відмова закешована — аж до наступного успішного читання або явного запису.

Починаючи з Omnitron 0.4.42, `NetronReactClient` автоматично відстежує налаштований у ньому `AuthenticationClient` через `watchAuthScope` (використовуючи `WeakRef`, щоб клієнт не утримувався в пам'яті) і скидає кеші запитів та мутацій щоразу, коли змінюється автентифікована область (ID користувача, ID сесії, ролі, права доступу, scopes, тип/емітент/аудиторія токена, непрозорі токени або непорожні метадані контексту). Звичайні оновлення токена, що зберігають ту саму перевірену область, не зачіпають кеш.

Коли ваш застосунок перемикає межу авторизації поза самим токеном автентифікації (наприклад, активний робочий простір, тенант або організацію), скидайте область кешу явно без розриву транспортних з'єднань:

- Викличте `client.resetQueryScope()` на однобекендному `NetronReactClient` (`<NetronProvider>` задає ключ свого піддерева контексту за `getQueryScopeRevision()`, тож спостерігачі чисто перемонтовуються, поки володіння транспортом залишається поза межами цього ключа).
- Передайте непрозорий проп `cacheScope` (ревізію тенанта/організації/прав доступу, але в жодному разі не токен) у `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Включайте активний робочий простір або тенант у ключ запиту й вимикайте `keepPreviousData` при перетині меж авторизації.
- Використовуйте [`useSensitiveQuery`](./react.md#usesensitivequery) для представлень, які мають синхронно приховуватися при `pagehide`, приховуванні вкладки або втраті фокусу вікна. Чутливі варіанти живуть у приватних просторах імен кешу, ізольованих від звичайних записів `useQuery` (і виключених із `dehydrate()`), втрачають чинність негайно після відмонтування останнього спостерігача і все одно відкликаються публічними `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` та відмовами доступу 401/403.

### Обмежені спільні читання та скасування {#bounded-shared-reads-and-cancellation}

Кожен `QueryCache` застосовує окремий для кешу `QueryScheduler` після коалесценції ключів запитів і перед відправленням RPC. Налаштовуйте обмеження через `QueryLimits` у `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) або `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Невалідні обмеження викидають `RangeError`. Окремі читання понад чергу FIFO відхиляються з `QueryCapacityError` (`retryable === false`), тоді як повторні спроби утримують той самий слот допуску. `QueryCache` також відстежує активних увімкнених читачів окремо від пасивних слухачів: коли останній увімкнений спостерігач відмонтовується або вимикається, незбережене фонове читання переривається через мікрозадачу (зберігаючи сумісність із React StrictMode та повторною підпискою сусідніх компонентів). Явні виклики `refetch()`, `prefetchQuery()` та завантаження з `suspense: true` залишаються в роботі навіть після відмонтування.

Щоб функціонально оновити закешоване значення, виконайте читання з подальшим записом:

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

Функціональна форма `predicate` дозволяє інвалідувати записи за віком, станом або будь-якою довільною умовою.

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

Поле `isStale` доступне в результаті — компоненти можуть показувати ненав'язливий індикатор «оновлення», поки виконується stale-while-revalidate.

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

Схема дій:
1. **Скасування (Cancel)** — щоб уникнути стану гонитви з активними завантаженнями.
2. **Знімок (Snapshot)** — для можливого відкоту.
3. **Оптимістичний запис** — для миттєвого відгуку інтерфейсу.
4. **Відкіт у разі помилки** — відновлення збереженого знімка.
5. **Інвалідація після завершення (settled)** — повторна синхронізація з фактичним станом на сервері.

## Інвалідація за тегами {#tag-based-invalidation}

Для не-React HTTP-клієнтів прикріпіть `HttpCacheManager` до peer і позначайте виклики тегами через fluent-метод `.cache({ tags })`:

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
- `feature:<flag>` — інвалідувати при перемиканні фіча-прапора

Один запис кешу може мати кілька тегів; інвалідація будь-якого з них видаляє запис і від'єднує всі відповідні незавершені активні читання. `cache.invalidate()` також приймає `RegExp` ключа або рядок `'prefix*'` для інвалідації за шаблоном.

`HttpCacheManager` також надає об'єкт `scope`, який оновлюється при `clear()` (відкликаючи активні заповнення кешу й скидаючи область дедуплікації), метод `getShared(key, fetcher, options, onEntry?, signal?)` для об'єднання одночасних промахів кешу зі спільною політикою кешування та відсортованими тегами, а також комбіноване витіснення за порядком запису `maxEntries` + `maxSizeBytes` (надто великі записи обходять сховище й очищують будь-яке старіше значення за цим ключем без витіснення непов'язаних записів). У `QueryBuilder` виклик `.dedupe(intentId)` обмежує дедуплікацію активних запитів кортежем `(transport, cacheManager.scope, service, method, intent, optimistic)` (оптимістичний запис дедуплікується лише за наявності явного `.dedupe(intentId)`), `.optimistic()` і `.background()` не можна поєднувати, а `.invalidateOn(tags)` інвалідує теги один раз у разі успіху в межах початкового `cacheManager.scope`.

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

Коли користувач наводить курсор на посилання, завантажте дані цільової сторінки заздалегідь, щоб вона відрендерилася миттєво. Функція `fetcher` отримує `AbortSignal`; `prefetchQuery` приєднується до вже очікуваного читання для того самого ключа, навіть якщо черга читань заповнена, а інакше пропускає виконання без виділення стану кешу (збільшуючи `getReadStats().rejected`), коли пропускна здатність вичерпана.

## Статистика кешу {#cache-stats}

Fluent-інтерфейс `HttpCacheManager` надає статистику влучань і промахів:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Виводьте її в інструменти розробника (devtools) або на панель метрик.

## Паритет із React Query {#react-query-parity}

API `QueryCache` у netron-react навмисно сумісний із TanStack Query на високому рівні — якщо ви користувалися React Query, ментальна модель легко переноситься. Відмінності:

- Ключ кешу має вигляд `[service, method, args]`, а не довільний формат.
- Під капотом працює netron-browser, а не сирий fetch.
- Підписка відбувається через хуки `useService` / `useQuery` з тією самою структурою.

## Найкращі практики {#best-practices}

- **`staleTime` ≥ 30 с** для більшості запитів на читання — дозволяє уникнути зайвих повторних завантажень.
- **`refetchOnWindowFocus: true`** для дашбордів та адміністративних інтерфейсів — підтримує актуальність даних після повернення на вкладку.
- **Оптимістичні оновлення** для мутацій зі швидким відгуком — але завжди виконуйте інвалідацію після завершення (`settled`), щоб узгодити стан із сервером.
- **Інвалідуйте за найширшим доцільним ключем** після мутацій — інвалідація `['users']` після створення користувача охоплює виклики `list` + `count` + `getUser`.
- **Використовуйте теги для не-React клієнтів** — із ними простіше працювати, ніж із шаблонами ключів.
- **Не кешуйте виклики, що змінюють дані.** `delete` / `update` ніколи не повинні читати з кешу.

## Антипатерни {#anti-patterns}

- **`staleTime: 0` усюди.** Зводить кешування нанівець; кожне монтування
  виконує повторне отримання даних.
- **`cacheTime: Infinity`.** Кеш зростає необмежено; перший виклик
  після перезавантаження сторінки все одно є холодним.
- **Ручний запис у кеш із кількох компонентів.** Використовуйте
  інвалідацію; ручні записи розсинхронізуються.
- **Кешування пагінованих списків без ключів з урахуванням сторінки.**
  `[users, list, {page: 1}]` і `[users, list, {page: 2}]`
  мають бути окремими ключами.
- **Інвалідація після кожного натискання клавіші.** Використовуйте дебаунс або перенесіть її в
  `onBlur`.

## Дивіться також {#see-also}

- [Браузерний клієнт](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — плинний `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Мультибекенд](./multi-backend.md) — спільний кеш між бекендами
