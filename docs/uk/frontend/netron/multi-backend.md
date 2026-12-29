---
sidebar_position: 8
id: "uk/frontend/netron/multi-backend"
slug: "/uk/docs/frontend/netron/multi-backend"
title: "Мультибекенд"
description: "Один фронтенд, багато серверів Netron — маршрутизація, хуки, компоненти."
locale: "uk"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# Мультибекенд {#multi-backend}

Коли застосунок взаємодіє з кількома бекендами Netron — що є типовим для
архітектури розгалуження (fan-out) — створіть єдиний клієнт для всіх них і
передайте його в `MultiBackendProvider`.

Зі структури цього клієнта випливають дві особливості, про які варто знати
перед переглядом прикладів. Бекенди працюють за **одним `baseUrl` і
розділяються за шляхом** — це шлюз із `/auth`, `/media`, `/streams` під ним, а
не окремий клієнт на кожне ім'я хоста. Крім того, провайдер не створює клієнт:
він приймає вже створений вами екземпляр, тому цей самий клієнт можна
використовувати поза межами React (у воркері, під час SSR або в тесті) без
повторного налаштування.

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

Рядковий шаблон виконує зіставлення за **префіксом**, а не як glob — див.
[Шаблони маршрутизації](#routing-patterns). Виклик, що не збігається з жодним
шаблоном, спрямовується до `defaultBackend` і не викидає помилку.

## Бекенд за замовчуванням {#default-backend}

`defaultBackend` — це місце, куди потрапляють усі немаршрутизовані виклики, і
на практиці він обов'язковий: без нього використовується перший бекенд у
конфігурації, через що резервний варіант залежить від порядку ключів.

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

Усе, що не підпало під жодне правило, маршрутизується до `defaultBackend`. Це
корисно, коли більшість сервісів розміщено на одному бекенді, а кілька з них
винесено окремо.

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

`useBackendService(backend, service)` явно звертається до зазначеного
бекенда, оминаючи зіставлення шаблонів у маршрутизаторі. Якщо в `useBackend`
або `useBackendService` передано `autoConnect: true`, автоматичне підключення
зупиняється, щойно цей бекенд зафіксує помилку відмови у з'єднанні
(`backendState?.error`), що запобігає нескінченним циклам перепідключення; щоб
повторити спробу після відмови, викличте `connect()` явно.

## Маршрутизований `useService` {#routed-useservice}

Коли ви використовуєте маршрутизовану форму, маршрутизатор визначає бекенд за
назвою сервісу:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Рекомендується використовувати саме форму на основі маршрутизатора —
компонентам не потрібно знати, на якому бекенді розташований сервіс; контрактом
виступає конфігурація маршрутизації.

## Хуки для окремих бекендів {#per-backend-hooks}

| Хук | Призначення |
| ---- | ------- |
| `useBackend(name)` | Отримати типізований клієнт бекенда за назвою |
| `useBackendConnectionState(name)` | Стан з'єднання конкретного бекенда |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенда |
| `useBackendQuery(backend, query)` | Запит до конкретного бекенда |
| `useBackendMutation(backend, mutation)` | Мутація на конкретному бекенді |
| `useAllBackendsConnected()` | `true` тоді й лише тоді, коли підключено всі бекенди |
| `useAnyBackendConnected()` | `true` тоді й лише тоді, коли підключено хоча б один бекенд |
| `useMultiBackendContext()` / `useMultiBackend()` | Повне значення контексту (для просунутих сценаріїв; `useMultiBackend` є псевдонімом; також експортуються безпечні nullable-варіанти `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` та сирі контексти `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Стани з'єднання всіх бекендів |

(`@omnitron-dev/netron-react/hooks` також експортує псевдоніми хуків для
контексту за замовчуванням: `useQueryDefault`, `useQueriesDefault`,
`useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` і
`useServiceDefault`.)

## Рендеринг із урахуванням з'єднання {#connection-aware-rendering}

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

Використовуйте `RequireAllBackends` або `RequireAnyBackend`, щоб перевіряти
кожен бекенд у провайдері. Для іменованої підмножини передайте `backends` і
`requireAll` до `MultiBackendConnectionAware`. Його дочірні елементи
рендеряться, щойно вибрана умова виконується, коли ви надаєте резервний UI для
відключеного стану.

## Автентифікація для окремих бекендів {#per-backend-auth}

Властивість `auth` бекенда приймає вже створений вами `AuthenticationClient`
або `AuthOptions`, за якими клієнт створить його самостійно:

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

Щоб бекенд працював без автентифікації, просто не вказуйте `auth`; значення
`auth: false` не існує.

Спільно використовуйте один `AuthenticationClient` між бекендами лише тоді,
коли вони приймають однакові облікові дані. Для окремих ідентичностей
призначайте окремі клієнти. У прикладі токен зберігається в пам'яті. Якщо
застосунок потребує збереження у браузері, використовуйте явний адаптер
`LocalTokenStorage`.

## Перевірки справності {#health-checks}

`BackendPool` — шар під клієнтом — може періодично опитувати свої бекенди:
`enableHealthChecks` (вимкнено за замовчуванням) та `healthCheckInterval`
(30 с). Це дає **спостережуваність, а не перемикання**.

Жоден компонент усередині бібліотеки не читає отриманий прапорець:
`invoke(backend, service, method)` отримує назву бекенда від викликача, тому
результат перевірки справності не впливає на жодне рішення маршрутизації.
Єдиними споживачами є публічні методи `getHealthyBackends()` /
`getUnhealthyBackends()` — вони корисні для індикатора стану та для
самостійної реалізації відмовостійкого перемикання.

Отже, у бібліотеці немає карти `failover`, політики `onUnhealthy` чи черги
запитів. Виклик до недоступного бекенда завершується помилкою так само, як і
будь-який інший виклик.

:::note{title="На сервері ця сама опція означає дещо інше"}
Мультибекенд у `@omnitron-dev/titan` справді маршрутизує з урахуванням
справності — він пропускає бекенди, позначені як несправні, і має запобіжник
(circuit breaker). Одна назва опції, два пакети в одному монорепозиторії, і
саме браузерний пакет нічого на її основі не вирішує.
:::

## Спільний кеш {#shared-cache}

Рушій запитів провайдера володіє єдиним `QueryCache`, спільним для всіх
бекендів, із обмеженнями, заданими через `cacheOptions`
(`MultiBackendQueryEngineConfig`, що розширює `QueryLimits` зі значеннями за
замовчуванням `maxConcurrent` `16` і `maxQueued` `256`). Ключі кешу
розрізняють записи — додавайте назву бекенда до ключа (наприклад,
`['auth', 'users', 'getUser', 'u_42']`), якщо сервіс із такою самою назвою
існує більш ніж на одному бекенді.

`MultiBackendProvider` підписується на `client.onQueryScopeChange` (відстежуючи
налаштовані екземпляри `AuthenticationClient` та зміни конфігурації бекендів),
а також приймає явний проп `cacheScope?: string | number` для меж на рівні
застосунку (таких як тенант, організація чи ревізія прав доступу — ніколи не
передавайте сюди токени). Коли змінюється область автентифікації або
`cacheScope`, провайдер створює новий `MultiBackendQueryEngine`, не розриваючи й
не перевідкриваючи транспортні з'єднання (`pendingConnections` і володіння
транспортом залишаються суворо прив'язаними до `client`).

Крос-бекендна інвалідація — зв'язаний клієнт виконує інвалідацію у спільному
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

Для чистого JS, вебворкерів або SSR:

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

Щоб звернутися до бекенда за назвою, а не через маршрутизацію, викличте
`client.backend('media')`, що повертає його `BackendClient`. Імпорт
`createMultiBackendClient` / `MultiBackendClient` із
`@omnitron-dev/netron-browser/client/multi-backend` (або `BackendClient` із
`@omnitron-dev/netron-browser/client/backend`) відкладає завантаження
транспорту так, що лише налаштований модуль HTTP- або WebSocket-клієнта
динамічно імпортується під час першого `connect()` / `invoke()`, розділяючи
конкурентну ініціалізацію та скасовуючи незавершені імпорти
(`DOMException('Backend disconnected', 'AbortError')`), якщо раніше
викликано `disconnect()` або `destroy()`. Ідентичність конструктора
зберігається між кореневим експортом, `/client`, `/client/backend` і
`/client/multi-backend`. `BackendPool` — нижчий шар — виконує лише роль
реєстру: `get(name)`, `connect(name)`, `connectAll()`, без власної
маршрутизації.

`MultiBackendProvider` приймає цей самий клієнт — маршрутизація живе в
клієнті, а провайдер додає лише зв'язування з підписками React. Саме завдяки
цьому розділенню наведений вище клієнт без жодних змін працює у воркері або
під час SSR.

## Шаблони маршрутизації {#routing-patterns}

Це не glob. Рядковий шаблон виконує зіставлення за **префіксом** (або точний
збіг); усе виразніше описується через `RegExp`. Шаблони перевіряються в
порядку масиву, і перемагає перший збіг — довжина значення не має.

| Шаблон | Збігається | Не збігається |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | саме ця назва та все, що починається з неї | — |

`'users.*'`, `'*.public'` і `'**'` тут є звичайними рядками: символ `*` не має
жодного спеціального значення, тож `'users.*'` збігається лише з сервісом, назва
якого буквально починається з `users.*…`. Для «всього іншого» задайте
`defaultBackend` — це резервний варіант, який спрацьовує щоразу, коли не
знайдено явного зіставлення та не спрацював жоден шаблон.

Порядок визначення маршруту: `routing.services` (точний збіг, перемагає
одразу) → `routing.patterns` (по черзі) → `defaultBackend`.

Функціональної форми немає: `routing` приймає `services` та `patterns`, а
`RegExp`-шаблон слугує виходом для всього, чого не можна виразити префіксом.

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

`@omnitron-dev/prism/netron` безпосередньо реекспортує `MultiBackendProvider`
із `@omnitron-dev/netron-react` (разом із `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits` та хуками Netron) як єдину точку імпорту поруч із UI- та
auth-guard-компонентами Prism:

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

Це наскрізний реекспорт з ідентичною поведінкою до `MultiBackendProvider` із
`@omnitron-dev/netron-react` — для теми та налаштувань Prism монтуйте
`<PrismProvider>` окремо.

## Найкращі практики {#best-practices}

- **Один `MultiBackendProvider` на застосунок**, змонтований у корені.
- **Конфігурація маршрутизації — це контракт.** Компоненти не повинні знати,
  до якого бекенда звертаються.
- **Узгоджуйте межі бекендів із логічними зонами відповідальності.** Не
  розділяйте довільно; виокремлюйте лише тоді, коли справді відрізняються
  масштабування, володіння чи життєвий цикл.
- **Спільний `AuthenticationClient`** між бекендами в архітектурах
  розгалуження (fan-out).
- **`RequireBackendConnection`** для маршрутів, яким потрібен конкретний
  активний бекенд — швидка відмова в UX краща за загадковий стан завантаження.
- **Обробляйте недоступність бекенда там, де можете на неї вплинути.** Клієнт
  не перемаршрутизовує запити від несправного бекенда, тож компонент, який
  має пережити його відключення, потребує власного резервного сценарію.

## Антипатерни {#anti-patterns}

- **Окремий `MultiBackendProvider` на кожен маршрут.** Втрачається спільне
  використання з'єднань і кешу; відбувається повторне підключення при кожній
  зміні маршруту.
- **Окремий `AuthenticationClient` на кожен бекенд** в архітектурі
  розгалуження (fan-out). Множинні екземпляри, неузгоджені токени, вихід із
  системи не поширюється.
- **Шаблон-перехоплювач «усього підряд».** Тут немає glob-синтаксису для його
  написання, а функцію резервного варіанту вже виконує `defaultBackend`.
- **Жорстке кодування назв бекендів у компонентах.** Використовуйте
  маршрутизований `useService`, щоб компоненти залишалися незалежними від
  транспорту.

## Див. також {#see-also}

- [netron-react](./react.md) — аналоги для одного бекенда
- [Менеджер автентифікації](./auth.md) — спільна автентифікація між бекендами
- [Кешування](./caching.md) — спільний кеш між бекендами
- [Транспорти](./transports.md) — окремий транспорт для кожного бекенда
