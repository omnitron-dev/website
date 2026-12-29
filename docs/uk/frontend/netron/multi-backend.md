---
sidebar_position: 8
id: "uk/frontend/netron/multi-backend"
slug: "/uk/docs/frontend/netron/multi-backend"
title: "Кілька бекендів"
description: "Один фронтенд, багато серверів Netron — маршрутизація, хуки, компоненти."
locale: "uk"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# Кілька бекендів {#multi-backend}

Коли застосунок взаємодіє з кількома бекендами Netron — що типово для розгалуженої (fan-out) архітектури — створіть один клієнт для всіх них і передайте його в `MultiBackendProvider`.

З форми цього клієнта випливають дві особливості, про які варто знати перед переглядом прикладів. Бекенди працюють за **єдиним `baseUrl` і розділяються за шляхом** — як шлюз із `/auth`, `/media`, `/streams`, а не як окремий клієнт для кожного хосту. Крім того, провайдер не створює клієнт самостійно, а приймає вже створений вами екземпляр, тому той самий клієнт можна використовувати поза React (у воркері, під час SSR або в тестах) без повторного налаштування.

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

Рядковий патерн зіставляється за **префіксом**, а не як glob — див. [Патерни маршрутизації](#routing-patterns). Виклик, що не відповідає жодному патерну, спрямовується на `defaultBackend` без викидання помилки.

## Бекенд за замовчуванням {#default-backend}

`defaultBackend` — це бекенд, куди потрапляють усі немаршрутизовані виклики, і на практиці він є обов'язковим: без нього використовується перший бекенд у конфігурації, через що резервний варіант починає залежати від порядку ключів.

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

Усе, що не підпало під жодне правило, спрямовується на `defaultBackend`. Це зручно, коли більшість сервісів розташована на одному бекенді, а кілька винесено окремо.

## Хуки для сервісів конкретного бекенда {#per-backend-service-hooks}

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

`useBackendService(backend, service)` явно звертається до зазначеного бекенда в обхід зіставлення патернів маршрутизатора. Якщо в `useBackend` або `useBackendService` передано `autoConnect: true`, автоматичне підключення зупиняється, щойно цей бекенд зафіксував помилку відмови в підключенні (`backendState?.error`), що запобігає нескінченним циклам повторного підключення; щоб повторити спробу після відмови, викличте `connect()` явно.

## Маршрутизований `useService` {#routed-useservice}

Коли ви використовуєте маршрутизовану форму, маршрутизатор визначає бекенд за назвою сервісу:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Рекомендовано використовувати саме маршрутизовану форму — компонентам не потрібно знати, на якому бекенді розміщений сервіс; контрактом виступає конфігурація маршрутизації.

## Хуки для окремих бекендів {#per-backend-hooks}

| Хук | Призначення |
| ---- | ------- |
| `useBackend(name)` | Отримати типізований клієнт бекенда за назвою |
| `useBackendConnectionState(name)` | Стан підключення конкретного бекенда |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенда |
| `useBackendQuery(backend, query)` | Запит (query) до конкретного бекенда |
| `useBackendMutation(backend, mutation)` | Мутація (mutation) до конкретного бекенда |
| `useAllBackendsConnected()` | `true` тоді й лише тоді, коли підключені всі бекенди |
| `useAnyBackendConnected()` | `true` тоді й лише тоді, коли підключений принаймні один бекенд |
| `useMultiBackendContext()` | Повне значення контексту (для розширених сценаріїв) |
| `useMultiBackendConnectionState()` | Стани підключення всіх бекендів |

## Рендеринг із урахуванням стану підключення {#connection-aware-rendering}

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

Використовуйте `RequireAllBackends` або `RequireAnyBackend`, щоб перевіряти стан усіх бекендів у провайдері. Для іменованої підмножини передайте `backends` та `requireAll` у `MultiBackendConnectionAware`. Якщо ви надаєте резервний компонент для стану без підключення, його дочірні елементи рендеряться, щойно виконується обрана умова.

## Автентифікація для кожного бекенда {#per-backend-auth}

Поле `auth` для бекенда приймає вже створений вами `AuthenticationClient` або об'єкт `AuthOptions`, щоб клієнт створив його самостійно:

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

Щоб бекенд працював без автентифікації, просто не вказуйте `auth` — опції `auth: false` не існує.

Спільно використовуйте один `AuthenticationClient` між бекендами лише тоді, коли вони приймають однакові облікові дані. Для окремих ідентичностей призначайте окремі клієнти. У наведеному прикладі токен зберігається в пам'яті. Якщо застосунку потрібне збереження стану в браузері, передайте явний адаптер `LocalTokenStorage`.

## Перевірки справності {#health-checks}

`BackendPool` — шар під клієнтом — може періодично опитувати свої бекенди за допомогою `enableHealthChecks` (вимкнено за замовчуванням) та `healthCheckInterval` (30 с). Це забезпечує **спостережуваність, а не перемикання**.

Усередині бібліотеки ніщо не читає отриманий прапорець: `invoke(backend, service, method)` бере назву бекенда від викликача, тому результат перевірки справності не впливає на жодне рішення маршрутизації. Єдиними споживачами є публічні методи `getHealthyBackends()` / `getUnhealthyBackends()` — вони корисні для індикатора стану та як основа для самостійної реалізації перемикання при відмові.

Тому тут немає ані мапи `failover`, ані політики `onUnhealthy`, ані черги запитів. Виклик недоступного бекенда завершується помилкою так само, як і будь-який інший виклик.

:::note{title="Та сама опція на сервері означає інше"}
Мультибекенд у `@omnitron-dev/titan` справді маршрутизує на основі стану справності — він пропускає бекенди, позначені як несправні, та має автоматичний вимикач (circuit breaker). Одна назва опції, два пакети в одному монорепозиторії, і саме в браузерному пакеті вона не ухвалює жодних рішень.
:::

## Спільний кеш {#shared-cache}

Рушій запитів провайдера володіє єдиним `QueryCache`, спільним для всіх бекендів і обмеженим через `cacheOptions` (`MultiBackendQueryEngineConfig`, що розширює `QueryLimits` зі значеннями за замовчуванням `maxConcurrent` рівним `16` та `maxQueued` рівним `256`). Ключі кешу розрізняють записи — включайте назву бекенда до ключа (наприклад, `['auth', 'users', 'getUser', 'u_42']`), коли сервіс із такою самою назвою є на кількох бекендах.

`MultiBackendProvider` підписується на `client.onQueryScopeChange` (відстежуючи налаштовані екземпляри `AuthenticationClient` і зміни конфігурації бекендів), а також приймає явний проп `cacheScope?: string | number` для меж на рівні застосунку (наприклад, орендаря, організації або ревізії прав доступу — ніколи не передавайте туди токени). Щойно змінюється область автентифікації або `cacheScope`, провайдер створює новий `MultiBackendQueryEngine`, не розриваючи й не відкриваючи повторно транспортні з'єднання (`pendingConnections` і володіння транспортом залишаються жорстко прив'язаними до `client`).

Міжбекендна інвалідація — з'єднаний клієнт виконує інвалідацію поверх спільного кешу:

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

Щоб звернутися до бекенда за назвою, а не через маршрутизацію, `client.backend('media')` повертає відповідний `BackendClient`. Імпорт `createMultiBackendClient` / `MultiBackendClient` із `@omnitron-dev/netron-browser/client/multi-backend` (або `BackendClient` із `@omnitron-dev/netron-browser/client/backend`) відкладає завантаження транспорту так, що лише налаштований модуль HTTP- або WebSocket-клієнта динамічно імпортується під час першого `connect()` / `invoke()`, спільно використовуючи одночасну ініціалізацію та скасовуючи незавершені імпорти (`DOMException('Backend disconnected', 'AbortError')`), якщо раніше спрацює `disconnect()` або `destroy()`. Ідентичність конструктора зберігається між коренем пакета, `/client`, `/client/backend` і `/client/multi-backend`. Шар `BackendPool` під ним є лише реєстром: `get(name)`, `connect(name)`, `connectAll()`, без власної маршрутизації.

`MultiBackendProvider` приймає цей самий клієнт — маршрутизація реалізована в клієнті, а провайдер додає лише зв'язування з підписками React. Саме завдяки такому розділенню наведений вище клієнт без змін працює у воркері або під час SSR.

## Патерни маршрутизації {#routing-patterns}

Це не glob. Рядковий патерн зіставляється за **префіксом** (або за точним збігом); для будь-чого виразнішого використовується `RegExp`. Патерни перевіряються в порядку розташування в масиві, і перемагає перший збіг — довжина значення не має.

| Патерн | Збігається | Не збігається |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | ця точна назва та все, що з неї починається | — |

Рядки `'users.*'`, `'*.public'` і `'**'` тут є звичайними рядками: символ `*` не має спеціального значення, тому `'users.*'` збігається лише із сервісом, чия назва буквально починається з `users.*…`. Для правила «усе інше» задайте `defaultBackend` — це резервний варіант, який спрацьовує щоразу, коли не знайдено ані явної прив'язки, ані відповідного патерну.

Порядок визначення маршруту: `routing.services` (точний збіг, перемагає безумовно) → `routing.patterns` (по черзі) → `defaultBackend`.

Функціональної форми немає: `routing` приймає `services` та `patterns`, а патерн `RegExp` слугує запасним механізмом для всього, що неможливо виразити префіксом.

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

`@omnitron-dev/prism/netron` безпосередньо реекспортує `MultiBackendProvider` із `@omnitron-dev/netron-react` (разом із `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` та хуками Netron) як єдину точку імпорту поряд із UI-компонентами та компонентами захисту автентифікації Prism:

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

Це прозорий реекспорт із поведінкою, ідентичною `MultiBackendProvider` з `@omnitron-dev/netron-react` — змонтуйте `<PrismProvider>` окремо для теми та налаштувань Prism.

## Найкращі практики {#best-practices}

- **Один `MultiBackendProvider` на весь застосунок**, змонтований у корені.
- **Контракт — це конфігурація маршрутизації.** Компоненти не повинні знати, до якого саме бекенда вони звертаються.
- **Узгоджуйте межі бекендів із логічними доменами.** Не розділяйте їх довільно; розділяйте лише там, де масштабування, відповідальність або життєвий цикл справді відрізняються.
- **Спільний `AuthenticationClient`** для всіх бекендів у розгалужених (fan-out) архітектурах.
- **`RequireBackendConnection`** для маршрутів, яким потрібен конкретний активний бекенд — миттєва відмова (fail-fast) в UX краща за незрозумілий стан нескінченного завантаження.
- **Обробляйте недоступність бекенда там, де можете на неї відреагувати.** Клієнт не перенаправляє запити в обхід несправного бекенда, тож компонент, який має залишатися працездатним за його відмови, повинен мати власний резервний сценарій.

## Антипатерни {#anti-patterns}

- **Окремий `MultiBackendProvider` на кожен маршрут.** Втрачається спільне використання з'єднань і кешу; підключення відбувається заново при кожному переході між маршрутами.
- **Окремий `AuthenticationClient` на кожен бекенд** у розгалуженій (fan-out) архітектурі. Це створює множинні екземпляри, розсинхронізовані токени, а вихід із системи не поширюється на всі бекенди.
- **Універсальний перехоплювальний патерн.** Тут немає glob-синтаксису для його запису, а `defaultBackend` уже виконує роль резервного варіанта.
- **Жорстке прописування назв бекендів у компонентах.** Використовуйте `useService` (маршрутизований), щоб компоненти залишалися незалежними від транспорту.

## Див. також {#see-also}

- [netron-react](./react.md) — аналоги для одного бекенда
- [Менеджер автентифікації](./auth.md) — спільна автентифікація між бекендами
- [Кешування](./caching.md) — спільний кеш між бекендами
- [Транспорти](./transports.md) — окремий транспорт для кожного бекенда
