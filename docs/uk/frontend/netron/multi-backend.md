---
sidebar_position: 8
id: "uk/frontend/netron/multi-backend"
slug: "/uk/docs/frontend/netron/multi-backend"
title: "Кілька бекендів"
description: "Один фронтенд, кілька серверів Netron — маршрутизація, хуки, компоненти."
locale: "uk"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# Кілька бекендів {#multi-backend}

Коли застосунок взаємодіє з кількома бекендами Netron — що є типовим для
архітектури з розгалуженням запитів (fan-out) — створіть спільний клієнт для
них усіх і передайте його в `MultiBackendProvider`.

З такої структури клієнта випливають дві особливості, які варто знати перед
переглядом прикладів. Бекенди розташовані за **одним `baseUrl` і розділяються за
шляхом** — це шлюз із `/auth`, `/media`, `/streams` під ним, а не окремий клієнт
для кожного імені хоста. До того ж провайдер не створює клієнт самостійно: він
приймає вже створений вами екземпляр, завдяки чому той самий клієнт можна
використовувати поза React (у воркері, під час SSR або в тестах) без повторної
конфігурації.

## Налаштування {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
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
[Шаблони маршрутизації](#routing-patterns). Виклик, що не відповідає жодному
шаблону, спрямовується до `defaultBackend`; виняток при цьому не викидається.

## Бекенд за замовчуванням {#default-backend}

`defaultBackend` — це місце, куди потрапляють усі немаршрутизовані запити, і на
практиці цей параметр є обов'язковим: без нього використовується перший бекенд у
конфігурації, що робить резервний варіант залежним від порядку ключів.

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
зручно, коли більшість сервісів працює на одному бекенді, а кілька з них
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

`useBackendService(backend, service)` явно звертається до зазначеного бекенда;
зіставлення шаблонів маршрутизатором при цьому пропускається. Якщо до
`useBackend` або `useBackendService` передано `autoConnect: true`, автоматичне
підключення зупиняється, щойно цей бекенд уже зафіксував помилку відмови в
з'єднанні (`backendState?.error`), що запобігає нескінченним циклам повторного
підключення; щоб повторити спробу після відмови, викличте `connect()` явно.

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

Рекомендовано використовувати саме форму на основі маршрутизатора — компонентам
не потрібно знати, на якому бекенді розміщений сервіс; контрактом виступає
конфігурація маршрутизації.

## Хуки для окремих бекендів {#per-backend-hooks}

| Хук | Призначення |
| --- | ----------- |
| `useBackend(name)` | Отримати типізований клієнт бекенда за назвою |
| `useBackendConnectionState(name)` | Стан з'єднання конкретного бекенда |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенда |
| `useBackendQuery(backend, query)` | Запит до конкретного бекенда |
| `useBackendMutation(backend, mutation)` | Мутація на конкретному бекенді |
| `useAllBackendsConnected()` | Істина (`true`) лише тоді, коли підключені всі бекенди |
| `useAnyBackendConnected()` | Істина (`true`), якщо підключений принаймні один бекенд |
| `useMultiBackendContext()` | Повне значення контексту (для просунутих сценаріїв) |
| `useMultiBackendConnectionState()` | Стани з'єднання всіх бекендів |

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

Використовуйте `RequireAllBackends` або `RequireAnyBackend`, щоб перевіряти кожен
бекенд у провайдері. Для іменованої підмножини передайте `backends` і
`requireAll` у `MultiBackendConnectionAware`. Його дочірні елементи рендеряться,
щойно вибрана умова виконується, якщо ви передали резервний UI для стану без
з'єднання.

## Автентифікація для кожного бекенда {#per-backend-auth}

Параметр `auth` бекенда приймає вже створений вами `AuthenticationClient` або
`AuthOptions`, за якими клієнт створить його самостійно:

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

Щоб бекенд працював без автентифікації, просто не вказуйте `auth`; варіанта
`auth: false` не існує.

Використовуйте спільний `AuthenticationClient` між бекендами лише тоді, коли вони
приймають однакові облікові дані. Для різних ідентичностей призначайте окремі
клієнти. У прикладі токен зберігається в пам'яті. Якщо застосунку потрібне
збереження даних у браузері, використовуйте явний адаптер `LocalTokenStorage`.

## Перевірки стану {#health-checks}

`BackendPool` — рівень під клієнтом — може опитувати свої бекенди:
`enableHealthChecks` (вимкнено за замовчуванням) і `healthCheckInterval`
(30 с). Це дає **спостережуваність, а не перемикання**.

Ніщо всередині бібліотеки не читає отриманий прапорець:
`invoke(backend, service, method)` отримує назву бекенда від того, хто викликає,
тому результат перевірки стану не впливає на жодне рішення маршрутизації.
Єдиними споживачами є публічні методи `getHealthyBackends()` /
`getUnhealthyBackends()` — вони корисні для індикатора статусу та як основа для
власної реалізації відмовостійкості (failover).

Отже, тут немає карти `failover`, політики `onUnhealthy` чи черги запитів.
Виклик бекенда, який не працює, завершується помилкою так само, як і будь-який
інший виклик.

:::note{title="На сервері та сама опція означає інше"}
Мультибекенд у `@omnitron-dev/titan` справді маршрутизує з урахуванням стану —
він пропускає бекенди, позначені як непрацездатні, і має запобіжник
(circuit breaker). Одна назва опції, два пакети в одному монорепозиторії, і саме
браузерний варіант на її основі нічого не вирішує.
:::

## Спільний кеш {#shared-cache}

Рушій запитів провайдера володіє єдиним екземпляром `QueryCache`, спільним для
всіх бекендів і обмеженим параметром `cacheOptions`
(`MultiBackendQueryEngineConfig`, що розширює `QueryLimits` зі значеннями за
замовчуванням `maxConcurrent` `16` та `maxQueued` `256`). Ключі кешу розрізняють
записи — додавайте бекенд до ключа (наприклад,
`['auth', 'users', 'getUser', 'u_42']`), коли сервіс із такою самою назвою існує
більш ніж на одному бекенді.

`MultiBackendProvider` підписується на `client.onQueryScopeChange` (відстежуючи
налаштовані екземпляри `AuthenticationClient` та зміни конфігурації бекендів), а
також приймає явний проп `cacheScope?: string | number` для меж на рівні
застосунку (таких як тенант, організація або версія прав доступу — ніколи не
передавайте туди токени). Коли змінюється область автентифікації або
`cacheScope`, провайдер створює новий `MultiBackendQueryEngine`, не розриваючи й
не відкриваючи повторно транспортні з'єднання (`pendingConnections` і володіння
транспортом залишаються жорстко прив'язаними до `client`).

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

Для ванільного JS / вебворкерів / SSR:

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

Щоб звернутися до бекенда за назвою, а не через маршрутизацію,
`client.backend('media')` повертає його `BackendClient`. `BackendPool` — рівень
під ним — є лише реєстром: `get(name)`, `connect(name)`, `connectAll()`, без
власної маршрутизації.

`MultiBackendProvider` приймає цей самий клієнт — маршрутизація живе в клієнті, а
провайдер додає зв'язувальний шар підписок React. Саме завдяки такому
розділенню наведений вище клієнт без змін працює у воркері або під час SSR.

## Шаблони маршрутизації {#routing-patterns}

Це не glob. Рядковий шаблон виконує зіставлення за **префіксом** (або точним
збігом); для будь-чого виразнішого використовуйте `RegExp`. Шаблони
перевіряються в порядку масиву, і виграє перший збіг — довжина не відіграє
жодної ролі.

| Шаблон | Збігається з | Не збігається з |
| ------ | ------------ | --------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | саме цією назвою та всім, що з неї починається | — |

`'users.*'`, `'*.public'` і `'**'` тут є звичайними рядками: `*` не має
спеціального значення, тому `'users.*'` збігається лише із сервісом, назва якого
буквально починається з `users.*…`. Для варіанта «усе інше» встановіть
`defaultBackend` — це резервний бекенд, який застосовується щоразу, коли не
спрацювало жодне явне зіставлення чи шаблон.

Порядок визначення: `routing.services` (точний збіг, перемагає безумовно) →
`routing.patterns` (за порядком) → `defaultBackend`.

Функціональної форми немає: `routing` приймає `services` і `patterns`, а шаблон
`RegExp` є запасним механізмом для всього, що неможливо виразити префіксом.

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

`@omnitron-dev/prism/netron` напряму реекспортує `MultiBackendProvider` із
`@omnitron-dev/netron-react` (разом із `createMultiBackendClient`,
`QueryCapacityError`, `QueryLimits` і хуками Netron) як єдину точку імпорту
поряд із UI-компонентами та компонентами захисту автентифікації Prism:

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

Це прямий реекспорт із поведінкою, ідентичною `MultiBackendProvider` із
`@omnitron-dev/netron-react` — монтуйте `<PrismProvider>` окремо для темизації
та налаштувань Prism.

## Найкращі практики {#best-practices}

- **Один `MultiBackendProvider` на застосунок**, змонтований у корені.
- **Конфігурація маршрутизації є контрактом.** Компоненти не повинні знати, до
  якого саме бекенда вони звертаються.
- **Узгоджуйте межі бекендів із логічними зонами відповідальності.** Не
  розділяйте довільно; розділяйте тоді, коли справді відрізняються масштабування,
  володіння або життєвий цикл.
- **Спільний `AuthenticationClient`** для бекендів в архітектурах із
  розгалуженням запитів (fan-out).
- **`RequireBackendConnection`** для маршрутів, яким потрібен конкретний активний
  бекенд — UX зі швидкою відмовою (fail-fast) кращий за незрозумілий стан
  завантаження.
- **Обробляйте недоступність бекенда там, де можете на неї вплинути.** Клієнт не
  перенаправляє запити з непрацездатного бекенда, тож компонент, який має
  пережити його зникнення, потребує власного резервного сценарію.

## Антипатерни {#anti-patterns}

- **Окремий `MultiBackendProvider` для кожного маршруту.** Втрачається спільне
  використання з'єднань і кешу; відбувається повторне підключення під час кожної
  зміни маршруту.
- **Окремий `AuthenticationClient` для кожного бекенда** в архітектурі з
  розгалуженням запитів (fan-out). Безліч екземплярів, неузгоджені токени,
  вихід із системи не поширюється на інші бекенди.
- **Універсальний шаблон перехоплення (catch-all).** Тут немає glob-синтаксису,
  щоб його написати, а резервним варіантом уже є `defaultBackend`.
- **Жорстке кодування назв бекендів у компонентах.** Використовуйте `useService`
  (маршрутизований), щоб компоненти залишалися незалежними від транспорту.

## Дивіться також {#see-also}

- [netron-react](./react.md) — еквіваленти для одного бекенда
- [Менеджер автентифікації](./auth.md) — спільна автентифікація між бекендами
- [Кешування](./caching.md) — спільний кеш між бекендами
- [Транспорти](./transports.md) — окремий транспорт для кожного бекенда
