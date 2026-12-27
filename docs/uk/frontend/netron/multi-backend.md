---
sidebar_position: 8
id: "uk/frontend/netron/multi-backend"
slug: "/uk/docs/frontend/netron/multi-backend"
title: "Мультибекенд"
description: "Один фронтенд, багато серверів Netron — маршрутизація, хуки, компоненти."
locale: "uk"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# Мультибекенд {#multi-backend}

Коли застосунок взаємодіє з кількома бекендами Netron — що є типовим для архітектури розгалуження (fan-out) — створіть один клієнт для всіх них і передайте його до `MultiBackendProvider`.

Із будови цього клієнта випливають дві особливості, про які варто знати перед переглядом прикладів. Бекенди розміщуються за **одним `baseUrl` і розділяються за шляхом** — це шлюз із `/auth`, `/media`, `/streams` під ним, а не окремий клієнт на кожне ім'я хоста. Крім того, провайдер не створює клієнт самостійно: він приймає вже створений вами клієнт, завдяки чому той самий клієнт можна використовувати поза React (у воркері, під час SSR або в тесті) без повторної конфігурації.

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

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Рядковий шаблон зіставляється за **префіксом**, а не як glob — див. [Шаблони маршрутизації](#routing-patterns). Виклик, що не збігається з жодним шаблоном, спрямовується до `defaultBackend`; виняток при цьому не викидається.

## Бекенд за замовчуванням {#default-backend}

`defaultBackend` — це бекенд, куди потрапляє все, для чого не визначено маршрут, і на практиці його вказання є обов'язковим: без нього використовується перший бекенд у конфігурації, через що резервний варіант починає залежати від порядку ключів.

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

Усе, що не підпало під жодне правило, маршрутизується до `defaultBackend`. Це зручно, коли більшість сервісів розташовано на одному бекенді, а кілька винесено окремо.

## Хуки сервісів для конкретного бекенду {#per-backend-service-hooks}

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

`useBackendService(backend, service)` явно звертається до зазначеного бекенду; зіставлення шаблонів маршрутизатора при цьому не виконується.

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

Рекомендовано використовувати саме форму на основі маршрутизатора — компонентам не потрібно знати, на якому бекенді працює сервіс; контрактом виступає конфігурація маршрутизації.

## Хуки для окремих бекендів {#per-backend-hooks}

| Хук | Призначення |
| ---- | ------- |
| `useBackend(name)` | Отримати типізований клієнт бекенду за назвою |
| `useBackendConnectionState(name)` | Стан підключення конкретного бекенду |
| `useBackendService(backend, service)` | Типізований сервіс із конкретного бекенду |
| `useBackendQuery(backend, query)` | Запит до конкретного бекенду |
| `useBackendMutation(backend, mutation)` | Мутація до конкретного бекенду |
| `useAllBackendsConnected()` | `true` тоді й лише тоді, коли підключені всі бекенди |
| `useAnyBackendConnected()` | `true` тоді й лише тоді, коли підключений хоча б один бекенд |
| `useMultiBackendContext()` | Повне значення контексту (для просунутих сценаріїв) |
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

Використовуйте `RequireAllBackends` або `RequireAnyBackend` для перевірки всіх бекендів у провайдері. Для іменованої підмножини передайте `backends` і `requireAll` до `MultiBackendConnectionAware`. Якщо ви надаєте резервний компонент для відключеного стану, дочірні елементи рендеряться, щойно обрана умова виконається.

## Автентифікація для окремих бекендів {#per-backend-auth}

Властивість `auth` бекенду приймає вже створений вами `AuthenticationClient` або `AuthOptions`, щоб клієнт створив його самостійно:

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

Щоб бекенд працював без автентифікації, просто не вказуйте `auth`; параметра `auth: false` не існує.

Використовуйте спільний `AuthenticationClient` для кількох бекендів лише тоді, коли вони приймають однакові облікові дані. Для різних ідентичностей призначайте окремі клієнти. У прикладі токен зберігається в пам'яті. Якщо застосунку потрібне збереження токенів у браузері, використовуйте явний адаптер `LocalTokenStorage`.

## Перевірки справності {#health-checks}

`BackendPool` — рівень під клієнтом — може опитувати свої бекенди за допомогою параметрів `enableHealthChecks` (вимкнено за замовчуванням) та `healthCheckInterval` (30 с). Це дає **спостережуваність, а не перемикання**.

Ніщо всередині бібліотеки не зчитує отриманий прапорець: `invoke(backend, service, method)` отримує назву бекенду від того, хто викликає метод, тож немає рішення про маршрутизацію, на яке міг би вплинути результат перевірки справності. Єдиними споживачами є публічні методи `getHealthyBackends()` / `getUnhealthyBackends()` — корисні для індикатора стану та як основа для самостійної реалізації відмовостійкості (failover).

Тож тут немає мапи `failover`, політики `onUnhealthy` або черги запитів. Виклик до недоступного бекенду завершується помилкою так само, як і будь-який інший виклик.

:::note{title="На сервері ця сама опція означає дещо інше"}
Мультибекенд у `@omnitron-dev/titan` справді маршрутизує з урахуванням справності — він пропускає бекенди, позначені як несправні, і має запобіжник (circuit breaker). Одна назва опції, два пакети в одному монорепозиторії, але в браузерному пакеті вона не приймає жодних рішень.
:::

## Спільний кеш {#shared-cache}

Рушій запитів провайдера володіє єдиним QueryCache, спільним для всіх бекендів. Ключі кешу розрізняють записи — кодуйте бекенд у ключі (наприклад, `['auth', 'users', 'getUser', 'u_42']`), коли одна й та сама назва сервісу присутня більш ніж на одному бекенді.

Міжбекендна інвалідація — об'єднаний клієнт виконує інвалідацію через спільний кеш:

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

Щоб звернутися до бекенду за назвою, а не через маршрутизацію, метод `client.backend('media')` повертає його `BackendClient`. `BackendPool` — рівень під ним — є виключно реєстром: `get(name)`, `connect(name)`, `connectAll()`, без власної маршрутизації.

`MultiBackendProvider` приймає той самий клієнт — маршрутизація живе в клієнті, а провайдер додає лише зв'язок підписок для React. Саме завдяки такому розділенню наведений вище клієнт працює без змін у воркері або під час SSR.

## Шаблони маршрутизації {#routing-patterns}

Це не glob. Рядковий шаблон зіставляється за **префіксом** (або точно); для всього більш виразного використовується `RegExp`. Шаблони перевіряються в порядку елементів масиву, і перемагає перший збіг — довжина значення не має.

| Шаблон | Збігається з | Не збігається з |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | саме цією назвою та всім, що з неї починається | — |

`'users.*'`, `'*.public'` та `'**'` тут є звичайними рядками: символ `*` не має спеціального значення, тому `'users.*'` збігається лише із сервісом, що буквально називається `users.*…`. Для варіанта «усе інше» задайте `defaultBackend` — це резервний маршрут, який застосовується щоразу, коли не підійшло жодне явне зіставлення і жоден шаблон.

Порядок розв'язання: `routing.services` (точний збіг, перемагає безумовно) → `routing.patterns` (по черзі) → `defaultBackend`.

Функціональної форми немає: `routing` приймає `services` та `patterns`, а шаблон `RegExp` слугує виходом для всього, що неможливо виразити префіксом.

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

Prism повторно експортує `MultiBackendProvider` із додатковими параметрами за замовчуванням (темізація, хуки сховища налаштувань, хост сповіщень snackbar):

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

Для застосунків, які вже використовують Prism, варто віддавати перевагу версії з Prism — вона підключається до контексту Prism.

## Найкращі практики {#best-practices}

- **Один `MultiBackendProvider` на застосунок**, змонтований у корені.
- **Конфігурація маршрутизації — це контракт.** Компоненти не повинні знати, до якого саме бекенду вони звертаються.
- **Узгоджуйте межі бекендів із логічними зонами відповідальності.** Не розділяйте довільно; розділяйте тоді, коли масштабування, володіння або життєвий цикл справді відрізняються.
- **Спільний `AuthenticationClient`** між бекендами в архітектурах розгалуження (fan-out).
- **`RequireBackendConnection`** для маршрутів, яким потрібен конкретний активний бекенд — UX зі швидкою відмовою кращий за загадковий стан завантаження.
- **Обробляйте недоступність бекенду там, де можете на це відреагувати.** Клієнт не перенаправляє запити з несправного бекенду, тому компонент, який має продовжувати роботу після його відключення, потребує власного резервного механізму.

## Антипатерни {#anti-patterns}

- **`MultiBackendProvider` на кожен маршрут.** Втрачається спільне використання підключень та кеш; відбувається повторне підключення при кожній зміні маршруту.
- **Окремий `AuthenticationClient` на кожен бекенд** в архітектурі розгалуження (fan-out). Кілька екземплярів, розбіжність токенів, вихід із системи не поширюється на інші бекенди.
- **Універсальний шаблон перехоплення (catch-all).** Немає синтаксису glob, щоб його записати, а роль резервного варіанта вже виконує `defaultBackend`.
- **Жорстке кодування назв бекендів у компонентах.** Використовуйте `useService` (маршрутизований), щоб компоненти залишалися незалежними від транспорту.

## Дивіться також {#see-also}

- [netron-react](./react.md) — аналоги для одного бекенду
- [Менеджер автентифікації](./auth.md) — спільна автентифікація між бекендами
- [Кешування](./caching.md) — спільний кеш між бекендами
- [Транспорти](./transports.md) — окремий транспорт для кожного бекенду
