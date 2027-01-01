---
sidebar_position: 8
id: "uk/frontend/netron/multi-backend"
slug: "/uk/docs/frontend/netron/multi-backend"
title: "Мультибекенд"
description: "Один фронтенд, багато серверів Netron — маршрутизація, хуки, компоненти."
locale: "uk"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# Мультибекенд {#multi-backend}

Коли застосунок взаємодіє з кількома бекендами Netron — що є типовим для архітектури розгалуження (fan-out) — створіть один клієнт для всіх них і передайте його в `MultiBackendProvider`.

Із форми такого клієнта випливають дві особливості, про які варто знати перед переглядом прикладів. Бекенди розміщуються за **одним `baseUrl` і розділяються за шляхом** — це єдиний шлюз із маршрутами `/auth`, `/media`, `/streams`, а не окремий клієнт для кожного імені хоста. І провайдер не створює клієнт самостійно: він приймає вже створений вами екземпляр, тому той самий клієнт можна використовувати поза React (у воркері, під час SSR-рендерингу, у тесті) без повторного налаштування.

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

Рядковий шаблон зіставляється за **префіксом**, а не як glob — див. [Шаблони маршрутизації](#routing-patterns). Виклик, що не відповідає жодному шаблону, спрямовується до `defaultBackend` і не викидає помилку.

## Бекенд за замовчуванням {#default-backend}

`defaultBackend` — це адресат для всього, що не підпало під правила маршрутизації, і на практиці він обов'язковий: без нього використовується перший бекенд із конфігурації, через що резервний маршрут залежить від порядку ключів.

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

Усе, що не знайшло збігу, маршрутизується до `defaultBackend`. Це зручно, коли більшість сервісів розташовані на одному бекенді, а кілька винесено окремо.

## Хуки сервісів для окремих бекендів {#per-backend-service-hooks}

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

`useBackendService(backend, service)` явно звертається до конкретного бекенду в обхід зіставлення шаблонів маршрутизатором. Якщо в `useBackend` або `useBackendService` передано `autoConnect: true`, автоматичне підключення зупиняється, щойно для цього бекенду вже зафіксовано помилку відмови в з'єднанні (`backendState?.error`), що запобігає нескінченним циклам повторних підключень; щоб повторити спробу після відмови, викличте `connect()` явно.

## Маршрутизований `useService` {#routed-useservice}

Коли ви використовуєте маршрутизовану форму, маршрутизатор визначає бекенд за іменем сервісу:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Рекомендується використовувати форму на основі маршрутизатора — компонентам не потрібно знати, на якому бекенді розміщено сервіс; контрактом виступає конфігурація маршрутизації.

## Хуки для роботи з окремими бекендами {#per-backend-hooks}

| Хук | Призначення |
| ---- | ------- |
| `useBackend(name)` | Отримання типізованого клієнта бекенду за іменем |
| `useBackendConnectionState(name)` | Стан підключення конкретного бекенду |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенду |
| `useBackendQuery(backend, query)` | Запит (`query`) до конкретного бекенду |
| `useBackendMutation(backend, mutation)` | Мутація (`mutation`) на конкретному бекенді |
| `useAllBackendsConnected()` | Повертає `true` тоді й лише тоді, коли підключені всі бекенди |
| `useAnyBackendConnected()` | Повертає `true` тоді й лише тоді, коли підключений хоча б один бекенд |
| `useMultiBackendContext()` / `useMultiBackend()` | Повне значення контексту (для просунутих сценаріїв; `useMultiBackend` є псевдонімом; також експортуються безпечні варіанти з nullable-результатом `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` і сирі контексти `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Стани підключення всіх бекендів |

(`@omnitron-dev/netron-react/hooks` також експортує псевдоніми хуків для контексту за замовчуванням: `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` та `useServiceDefault`.)

## Рендеринг з урахуванням стану підключення {#connection-aware-rendering}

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

Використовуйте `RequireAllBackends` або `RequireAnyBackend`, щоб перевіряти кожен бекенд у провайдері. Для іменованої підмножини передайте `backends` та `requireAll` у `MultiBackendConnectionAware`. Якщо ви надали резервний компонент для стану відключення, дочірні елементи рендеряться щойно виконано вибрану умову.

## Автентифікація для окремих бекендів {#per-backend-auth}

Поле `auth` бекенду приймає вже створений вами `AuthenticationClient` або `AuthOptions`, щоб клієнт створив його самостійно:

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

Щоб бекенд працював без автентифікації, просто не вказуйте `auth`; опції `auth: false` не існує.

Використовуйте спільний `AuthenticationClient` для кількох бекендів лише тоді, коли вони приймають однакові облікові дані. Для окремих ідентичностей призначайте окремі клієнти. У прикладі токен зберігається в пам'яті. Якщо застосунок потребує збереження стану в браузері, використовуйте явний адаптер `LocalTokenStorage`.

## Перевірки справності {#health-checks}

`BackendPool` — рівень під клієнтом — може опитувати свої бекенди за допомогою `enableHealthChecks` (вимкнено за замовчуванням) і `healthCheckInterval` (30 с). Це дає **спостережуваність, а не перемикання**.

Жоден компонент усередині бібліотеки не читає отриманий прапорець: `invoke(backend, service, method)` отримує ім'я бекенду від того, хто викликає, тому результат перевірки справності не впливає на рішення маршрутизації. Єдиними споживачами є публічні методи `getHealthyBackends()` / `getUnhealthyBackends()` — вони корисні для індикатора статусу і слугують точкою для самостійної реалізації відмовостійкого перемикання (failover).

Тож тут немає карти `failover`, політики `onUnhealthy` чи черги запитів. Виклик недоступного бекенду завершується помилкою, як і будь-який інший виклик.

### Дренування іменованого бекенду {#draining-a-named-backend}

Щоб призупинити нові RPC-виклики до конкретного бекенду на час обслуговування або виведення з експлуатації, дозволивши поточним запитам завершитися, запустіть його з `draining: true` або викличте `client.setBackendDraining('core', true)` і перевіряйте `client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Нові виклики (зокрема через раніше отримані проксі сервісів) негайно відхиляються з помилкою `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`), HTTP-повтори автентифікації та мережі зупиняються, а сам бекенд виключається з `getHealthyBackends()` і `ServiceRouter.isBackendAvailable()`.
- Іменовані сервіси **ніколи** не перенаправляються на інший бекенд.
- `removeBackend` і `updateBackend` виводять попередній запис пулу з обігу негайно перед очікуванням `destroy()`, щоб утримувані проксі не могли повторно відкритися на заміненому бекенді з тим самим іменем (`updateBackend` зберігає `draining`, якщо не передано `config.draining`).

### WebSocket-підписки в `MultiBackendProvider` {#multi-backend-subscriptions}

Під час використання [`useSubscription`](./react.md#usesubscription--live-data) усередині `MultiBackendProvider` передайте `backend: '<ws-backend-name>'`, що вказує на бекенд із підтримкою WebSocket (обов'язково в `MultiBackendProvider` і заборонено в однобекендному `NetronProvider`). Якщо цей бекенд ініціалізується ліниво, підписка приєднується автоматично під час його першого `connect`.

:::note{title="На сервері та сама опція означає дещо інше"}
Мультибекенд у `@omnitron-dev/titan` справді виконує маршрутизацію за станом справності — він пропускає бекенди, позначені як несправні, і має запобіжник (circuit breaker). Одна назва опції, два пакети в одному монорепозиторії, і саме в браузерному пакеті вона нічого не вирішує.
:::

## Спільний кеш {#shared-cache}

Рушій запитів провайдера володіє єдиним `QueryCache`, спільним для всіх бекендів, який обмежується параметром `cacheOptions` (`MultiBackendQueryEngineConfig`, що розширює `QueryLimits` із `maxConcurrent` за замовчуванням `16` та `maxQueued` за замовчуванням `256`). Ключі кешу розрізняють записи — додавайте бекенд до ключа (наприклад, `['auth', 'users', 'getUser', 'u_42']`), коли одне й те саме ім'я сервісу присутнє більш ніж на одному бекенді.

`MultiBackendProvider` підписується на `client.onQueryScopeChange` (відстежуючи налаштовані екземпляри `AuthenticationClient` та зміни конфігурації бекендів), а також приймає явний пропс `cacheScope?: string | number` для меж рівня застосунку (таких як орендар, організація або ревізія дозволів — ніколи не передавайте туди токени). Коли змінюється область автентифікації або `cacheScope`, провайдер створює новий `MultiBackendQueryEngine` без розриву чи повторного відкриття транспортних з'єднань (`pendingConnections` і володіння транспортом залишаються суворо прив'язаними до `client`).

Міжбекендна інвалідація — зв'язаний клієнт виконує інвалідацію через спільний кеш:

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

Щоб звернутися до бекенду за іменем, а не через маршрутизацію, `client.backend('media')` повертає його `BackendClient`. Імпорт `createMultiBackendClient` / `MultiBackendClient` з `@omnitron-dev/netron-browser/client/multi-backend` (або `BackendClient` з `@omnitron-dev/netron-browser/client/backend`) відкладає завантаження транспорту, тож під час першого `connect()` / `invoke()` динамічно імпортується лише налаштований модуль клієнта HTTP або WebSocket, розділяючи паралельну ініціалізацію та скасовуючи незавершені імпорти (`DOMException('Backend disconnected', 'AbortError')`), якщо `disconnect()` або `destroy()` виконуються раніше. Ідентичність конструктора зберігається між кореневим імпортом, `/client`, `/client/backend` та `/client/multi-backend`. `BackendPool` — нижчий рівень — є лише реєстром: `get(name)`, `connect(name)`, `connectAll()`, без власної маршрутизації.

`MultiBackendProvider` приймає той самий клієнт — маршрутизація живе в клієнті, а провайдер додає зв'язування підписок React. Саме завдяки такому розділенню наведений вище клієнт без жодних змін працює у воркері або під час SSR-рендерингу.

## Шаблони маршрутизації {#routing-patterns}

Це не glob. Рядковий шаблон зіставляється за **префіксом** (або за точним збігом); для виразніших умов використовуйте `RegExp`. Шаблони перевіряються в порядку масиву, і перемагає перший збіг — довжина не має значення.

| Шаблон | Збігається | Не збігається |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | точне ім'я та все, що починається з нього | — |

`'users.*'`, `'*.public'` та `'**'` тут є звичайними рядками: символ `*` не має особливого значення, тому `'users.*'` збігається лише із сервісом, ім'я якого буквально починається з `users.*…`. Для «всього іншого» задайте `defaultBackend` — це резервний варіант, який застосовується щоразу, коли не спрацювало жодне явне зіставлення чи шаблон.

Порядок визначення маршруту: `routing.services` (точний збіг, перемагає безумовно) → `routing.patterns` (по черзі) → `defaultBackend`.

Функціональної форми немає: `routing` приймає `services` і `patterns`, а шаблон `RegExp` слугує універсальним виходом для всього, чого не можна виразити префіксом.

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

`@omnitron-dev/prism/netron` напряму реекспортує `MultiBackendProvider` із `@omnitron-dev/netron-react` (разом із `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` і хуками Netron) як єдину точку імпорту поруч із UI-компонентами та компонентами захисту автентифікації Prism:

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

Це наскрізний реекспорт із поведінкою, ідентичною `MultiBackendProvider` з `@omnitron-dev/netron-react` — монтуйте `<PrismProvider>` окремо для теми та налаштувань Prism.

## Найкращі практики {#best-practices}

- **Один `MultiBackendProvider` на застосунок**, змонтований у корені.
- **Конфігурація маршрутизації — це контракт.** Компоненти не повинні знати, до якого бекенду вони звертаються.
- **Прив'язуйте межі бекендів до логічних зон відповідальності.** Не розділяйте довільно; розділяйте тоді, коли справді відрізняються масштабування, володіння або життєвий цикл.
- **Спільний `AuthenticationClient`** для всіх бекендів в архітектурах розгалуження (fan-out).
- **`RequireBackendConnection`** для маршрутів, яким потрібен конкретний активний бекенд — швидка відмова (fail-fast) в UX краща за незрозумілий стан завантаження.
- **Обробляйте недоступність бекенду там, де можете на неї вплинути.** Клієнт не перенаправляє запити в обхід несправного бекенду, тому компонент, який має пережити його вихід із ладу, потребує власного резервного механізму.

## Антипатерни {#anti-patterns}

- **`MultiBackendProvider` для кожного маршруту окремо.** Втрачається спільне використання з'єднань і кешу; відбувається повторне підключення під час кожної зміни маршруту.
- **Окремий `AuthenticationClient` для кожного бекенду** в архітектурі розгалуження (fan-out). Кілька екземплярів, неузгоджені токени, вихід із системи не поширюється на інші бекенди.
- **Шаблон «перехопити все» (catch-all).** Немає glob-синтаксису, щоб його написати, а резервним варіантом уже є `defaultBackend`.
- **Жорстке кодування імен бекендів у компонентах.** Використовуйте `useService` (маршрутизований), щоб компоненти залишалися незалежними від транспорту.

## Див. також {#see-also}

- [netron-react](./react.md) — однобекендні аналоги
- [Менеджер автентифікації](./auth.md) — спільна автентифікація між бекендами
- [Кешування](./caching.md) — спільний кеш між бекендами
- [Транспорти](./transports.md) — транспорт для кожного бекенду
