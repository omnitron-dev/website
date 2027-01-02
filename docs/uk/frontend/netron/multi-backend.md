---
sidebar_position: 8
id: "uk/frontend/netron/multi-backend"
slug: "/uk/docs/frontend/netron/multi-backend"
title: "Мультибекенд"
description: "Один фронтенд, багато серверів Netron — маршрутизація, хуки, компоненти."
locale: "uk"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Мультибекенд {#multi-backend}

Коли застосунок взаємодіє з кількома бекендами Netron — що типово для
архітектури з розгалуженням (fan-out) — створіть клієнт для всіх них і передайте
його до `MultiBackendProvider`.

З форми цього клієнта випливають дві особливості, які варто знати перед
прикладами. Бекенди працюють за **одним `baseUrl`, розділені за шляхом** — тобто
це шлюз із `/auth`, `/media`, `/streams` під ним, а не окремий клієнт на кожен
хост. І провайдер не створює клієнт самостійно: він приймає вже створений вами
екземпляр, тому той самий клієнт можна використовувати поза межами React (у
воркері, під час SSR-рендерингу, у тесті) без повторної конфігурації.

## Налаштування {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Рядковий патерн зіставляється за **префіксом**, а не як glob — див. розділ
[Патерни маршрутизації](#routing-patterns). Виклик, що не відповідає жодному
правилу, спрямовується до `defaultBackend`; виняток при цьому не викидається.

## Бекенд за замовчуванням {#default-backend}

`defaultBackend` — це місце, куди потрапляють усі немаршрутизовані запити, і на
практиці це поле є обов'язковим: без нього використовується перший бекенд із
конфігурації, через що резервний маршрут починає залежати від порядку ключів.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Усе, що не підпало під жодне правило, спрямовується до `defaultBackend`. Це
зручно, коли більшість сервісів розміщено на одному бекенді, а кілька винесено
окремо.

## Хуки сервісів для конкретного бекенда {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` явно звертається до конкретного бекенда;
зіставлення за патернами маршрутизатора при цьому не виконується. Якщо до
`useBackend` або `useBackendService` передано `autoConnect: true`,
автопідключення зупиняється, якщо для цього бекенда вже зафіксовано помилку
відхилення з'єднання (`backendState?.error`), що запобігає нескінченним циклам
перепідключення; щоб повторити спробу після відмови, викличте `connect()` явно.

## Маршрутизований `useService` {#routed-useservice}

`useService` призначений для однобекендних контекстів `<NetronProvider>` — його
виклик усередині `<MultiBackendProvider>` завершується помилкою, оскільки
`MultiBackendQueryEngine` не надає метод `invoke()`. Усередині
`<MultiBackendProvider>` використовуйте `useBackendService(backend, service)` (або
`useBackendQuery` / `useBackendMutation`), коли звертаєтеся до конкретного
бекенда, або отримайте проксі сервісу, визначений маршрутизатором, через
`useMultiBackend().client.service<T>(name)` і передайте його виклик до `useQuery` /
`useMutation`:

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

Маршрутизація через `client.service<T>()` відокремлює компоненти від імен
бекендів — контрактом залишається конфігурація маршрутизації.

## Хуки для роботи з бекендами {#per-backend-hooks}

| Хук | Призначення |
| --- | ----------- |
| `useBackend(name)` | Отримати типізований клієнт бекенда за іменем |
| `useBackendConnectionState(name)` | Стан з'єднання конкретного бекенда |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенда |
| `useBackendQuery(backend, query)` | Запит (query) до конкретного бекенда |
| `useBackendMutation(backend, mutation)` | Мутація (mutation) до конкретного бекенда |
| `useAllBackendsConnected()` | `true` тоді й лише тоді, коли підключено всі бекенди |
| `useAnyBackendConnected()` | `true` тоді й лише тоді, коли підключено принаймні один бекенд |
| `useMultiBackendContext()` / `useMultiBackend()` | Повне значення контексту (для просунутих сценаріїв; `useMultiBackend` є псевдонімом; також експортуються безпечні варіанти, що можуть повертати `null`/`undefined` — `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe`, а також сирі контексти `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Стани з'єднання всіх бекендів |

(`@omnitron-dev/netron-react/hooks` також експортує псевдоніми хуків для
контексту за замовчуванням: `useQueryDefault`, `useQueriesDefault`,
`useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` та
`useServiceDefault`.)

## Рендеринг із урахуванням стану з'єднання {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Використовуйте `RequireAllBackends` або `RequireAnyBackend` для перевірки кожного
бекенда в провайдері. Для іменованої підмножини передайте `backends` і
`requireAll` до `MultiBackendConnectionAware`. Якщо ви надаєте fallback для
відключеного стану, дочірні елементи рендеряться, щойно виконується вибрана
умова.

## Автентифікація для кожного бекенда {#per-backend-auth}

Параметр `auth` бекенда приймає вже створений вами `AuthenticationClient` або
`AuthOptions`, щоб клієнт створив його самостійно:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Щоб бекенд працював без автентифікації, просто не вказуйте `auth`; опції
`auth: false` немає.

Використовуйте спільний `AuthenticationClient` для кількох бекендів лише тоді,
коли вони приймають однакові облікові дані. Для окремих ідентичностей призначайте
окремі клієнти. У прикладі токен зберігається в пам'яті. Коли застосунок
потребує збереження даних у браузері, використовуйте явний адаптер
`LocalTokenStorage`.

## Перевірки стану {#health-checks}

`BackendPool` — шар під клієнтом — може опитувати свої бекенди:
`enableHealthChecks` (вимкнено за замовчуванням) і `healthCheckInterval` (30 с).
Це дає **спостережуваність, а не перемикання маршрутів**.

Усередині бібліотеки жоден компонент не читає отриманий прапорець:
`invoke(backend, service, method)` отримує ім'я бекенда від викликача, тому
результат перевірки стану не впливає на жодне рішення маршрутизації. Єдиними
споживачами є публічні методи `getHealthyBackends()` / `getUnhealthyBackends()` —
вони корисні для індикатора статусу та як основа для власної реалізації
відмовостійкого перемикання (failover).

Відповідно, немає мапи `failover`, політики `onUnhealthy` чи черги запитів.
Виклик до бекенда, який не працює, завершується помилкою, як і будь-який інший
виклик.

### Переведення іменованого бекенда в режим draining {#draining-a-named-backend}

Щоб призупинити нові RPC-виклики до конкретного бекенда під час обслуговування
або виведення з експлуатації, дозволивши поточним викликам завершитися, запустіть
його з `draining: true` або викличте `client.setBackendDraining('core', true)` і
перевірте `client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Нові виклики (зокрема через раніше отримані проксі сервісів) миттєво
  відхиляються з `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`,
  `details: { draining: true }`), повторні спроби HTTP-автентифікації/мережі
  зупиняються, а сам бекенд виключається з `getHealthyBackends()` і
  `ServiceRouter.isBackendAvailable()`.
- Іменовані сервіси **ніколи** не перенаправляються на інший бекенд.
- `BackendPool.removeBackend` і `BackendPool.updateBackend` негайно виводять
  попередній запис пулу з обігу ще до очікування `destroy()`, тому утримувані
  проксі не зможуть знову відкритися на новому бекенді з тим самим іменем
  (`updateBackend` зберігає `draining`, якщо не передано `config.draining`).

### WebSocket-підписки всередині `MultiBackendProvider` {#multi-backend-subscriptions}

Під час використання [`useSubscription`](./react.md#usesubscription--live-data)
усередині `MultiBackendProvider` передайте `backend: '<ws-backend-name>'`, що
вказує на бекенд із підтримкою WebSocket (обов'язково для
`MultiBackendProvider`, заборонено для однобекендного `NetronProvider`). Якщо цей
бекенд ініціалізується ліниво, підписка приєднається автоматично під час його
першого `connect`.

:::note{title="На сервері ця сама опція означає інше"}
Мультибекенд у `@omnitron-dev/titan` справді маршрутизує з урахуванням стану
здоров'я — він пропускає бекенди, позначені як нездорові, і має автоматичний
вимикач (circuit breaker). Одна назва опції, два пакети в одному монорепозиторії,
і саме браузерний пакет нічого не вирішує на її основі.
:::

## Спільний кеш {#shared-cache}

Рушій запитів провайдера володіє єдиним `QueryCache`, спільним для всіх бекендів,
обмеженим параметром `cacheOptions` (`MultiBackendQueryEngineConfig`, що
розширює `QueryLimits` із `maxConcurrent` за замовчуванням `16` і `maxQueued` за
замовчуванням `256`). Ключі кешу розрізняють записи — додавайте ім'я бекенда в
ключ (наприклад, `['auth', 'users', 'getUser', 'u_42']`), якщо сервіс із тим
самим іменем існує на кількох бекендах.

`MultiBackendProvider` підписується на `client.onQueryScopeChange` (відстежуючи
налаштовані екземпляри `AuthenticationClient` і зміни конфігурації бекендів), а
також приймає явний проп `cacheScope?: string | number` для меж рівня
застосунку (таких як тенант, організація або версія прав доступу — ніколи не
передавайте сюди токени). Коли змінюється область автентифікації або
`cacheScope`, провайдер створює новий `MultiBackendQueryEngine`, не розриваючи й
не відкриваючи заново транспортні з'єднання (`pendingConnections` і володіння
транспортом залишаються суворо прив'язаними до `client`).

Міжбекендна інвалідація — зв'язаний клієнт виконує інвалідацію у спільному
кеші:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Пул бекендів (без React) {#backend-pool-no-react}

Для чистого JS / вебворкерів / SSR:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

Щоб звернутися до бекенда за іменем, а не через маршрутизацію,
`client.backend('media')` повертає його `BackendClient`. Імпорт
`createMultiBackendClient` / `MultiBackendClient` із
`@omnitron-dev/netron-browser/client/multi-backend` (або `BackendClient` із
`@omnitron-dev/netron-browser/client/backend`) відкладає завантаження
транспорту, тож лише налаштований модуль клієнта HTTP або WebSocket динамічно
імпортується під час першого `connect()` / `invoke()`, розділяючи конкурентну
ініціалізацію та завершуючи очікувані імпорти
(`DOMException('Backend disconnected', 'AbortError')`), якщо раніше виконано
`disconnect()` або `destroy()`. Ідентичність конструктора зберігається між
кореневим експортом, `/client`, `/client/backend` та `/client/multi-backend`.
`BackendPool` — шар нижче — є лише реєстром: `get(name)`, `connect(name)`,
`connectAll()`, без власної маршрутизації.

`MultiBackendProvider` приймає цей самий клієнт — маршрутизація живе у
клієнті, а провайдер додає зв'язку з підписками React. Саме завдяки такому
розділенню наведений вище клієнт працює без змін у воркері або під час SSR.

## Патерни маршрутизації {#routing-patterns}

Не glob. Рядковий патерн зіставляється за **префіксом** (або за точним збігом);
для виразніших правил використовуйте `RegExp`. Патерни перевіряються у порядку
масиву, і спрацьовує перший збіг — довжина значення не має.

| Патерн | Збігається з | Не збігається з |
| ------ | ------------ | --------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | точне ім'я та все, що починається з нього | — |

`'users.*'`, `'*.public'` і `'**'` тут є звичайними рядками: символ `*` не має
спеціального значення, тож `'users.*'` зіставляється лише з сервісом, ім'я якого
буквально починається з `users.*…`. Для правила «усе інше» задайте
`defaultBackend` — це резервний варіант, який застосовується щоразу, коли не
спрацювало жодне явне зіставлення чи патерн.

Порядок визначення маршруту: `routing.services` (точний збіг, перемагає
безумовно) → `routing.patterns` (по черзі) → `defaultBackend`.

Функціональної форми немає: `routing` приймає `services` та `patterns`, а
`RegExp`-патерн слугує виходом для всього, що неможливо виразити префіксом.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Інтеграція з Prism {#prism-integration}

`@omnitron-dev/prism/netron` реекспортує `MultiBackendProvider` напряму з
`@omnitron-dev/netron-react` (разом із `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits` і хуками Netron) як єдину поверхню імпорту поруч із
UI-компонентами та компонентами захисту автентифікації Prism:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Це прозорий реекспорт з ідентичною поведінкою до `MultiBackendProvider` із
`@omnitron-dev/netron-react` — для теми та налаштувань Prism монтуйте
`<PrismProvider>` окремо.

## Найкращі практики {#best-practices}

- **Один `MultiBackendProvider` на застосунок**, змонтований у корені.
- **Конфігурація маршрутизації — це контракт.** Компоненти не повинні знати, до
  якого бекенда вони звертаються.
- **Вирівнюйте межі бекендів за логічними доменами.** Не розділяйте їх довільно;
  діліть там, де масштабування, відповідальність або життєвий цикл справді
  різняться.
- **Спільний `AuthenticationClient`** між бекендами в архітектурах із
  розгалуженням (fan-out).
- **`RequireBackendConnection`** для маршрутів, яким потрібен конкретний живий
  бекенд — UX із швидкою відмовою кращий за незрозумілий стан завантаження.
- **Обробляйте недоступність бекенда там, де можете на неї вплинути.** Клієнт не
  перенаправляє запити з нездорового бекенда, тож компонент, який має пережити
  його зупинку, потребує власного резервного сценарію.

## Антипатерни {#anti-patterns}

- **`MultiBackendProvider` на кожному маршруті.** Втрачається спільне
  використання з'єднання та кешу; відбувається повторне підключення на кожному
  переході.
- **Окремий `AuthenticationClient` на кожен бекенд** в архітектурі з
  розгалуженням. Множинні екземпляри, розбіжність токенів, вихід із системи не
  поширюється на інші бекенди.
- **Універсальний патерн перехоплення всього (catch-all).** Тут немає
  glob-синтаксису для такого запису, а `defaultBackend` уже виконує роль
  резервного маршруту.
- **Виклик `useService` усередині `MultiBackendProvider` або жорстке вшивання імен бекендів у компонентах.** `useService` призначений лише для однобекендного `<NetronProvider>`; усередині `<MultiBackendProvider>` маршрутизуйте виклики через `useMultiBackend().client.service<T>(name)` або централізуйте імена бекендів у доменних хуках-обгортках навколо `useBackendService`.

## Дивіться також {#see-also}

- [netron-react](./react.md) — еквіваленти для одного бекенда
- [Менеджер автентифікації](./auth.md) — спільна автентифікація між бекендами
- [Кешування](./caching.md) — спільний кеш між бекендами
- [Транспорти](./transports.md) — окремий транспорт для кожного бекенда
