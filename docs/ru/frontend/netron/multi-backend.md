---
sidebar_position: 8
id: "ru/frontend/netron/multi-backend"
slug: "/ru/docs/frontend/netron/multi-backend"
title: "Мультибэкенд"
description: "Один фронтенд, множество серверов Netron — маршрутизация, хуки, компоненты."
locale: "ru"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# Мультибэкенд {#multi-backend}

Когда приложение взаимодействует с несколькими бэкендами Netron — что типично для архитектуры fan-out — создайте для них общий клиент и передайте его в `MultiBackendProvider`.

Из устройства этого клиента вытекают две особенности, которые стоит знать до рассмотрения примеров. Бэкенды располагаются за **одним `baseUrl` и разделяются по пути** — это шлюз с маршрутами `/auth`, `/media`, `/streams`, а не отдельный клиент для каждого имени хоста. Кроме того, провайдер не создаёт клиент сам: он принимает созданный вами экземпляр, благодаря чему тот же самый клиент можно использовать вне React (в воркере, при SSR-рендеринге, в тесте) без повторной настройки.

## Настройка {#setup}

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

Строковый шаблон сопоставляется по **префиксу**, а не как glob — подробнее см. в разделе [Шаблоны маршрутизации](#routing-patterns). Вызов, не подошедший ни под один шаблон, направляется в `defaultBackend`, а не выбрасывает ошибку.

## Бэкенд по умолчанию {#default-backend}

В `defaultBackend` попадает всё, для чего не задана маршрутизация, и на практике это поле обязательно — без него используется первый бэкенд из конфигурации, из-за чего резервный выбор начинает зависеть от порядка ключей.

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

Всё, что не совпало с правилами, направляется в `defaultBackend`. Это удобно, когда большинство сервисов находится на одном бэкенде, а несколько вынесены отдельно.

## Хуки сервисов для конкретного бэкенда {#per-backend-service-hooks}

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

`useBackendService(backend, service)` явно обращается к указанному бэкенду; сопоставление по шаблонам маршрутизатора при этом не выполняется.

## Маршрутизируемый `useService` {#routed-useservice}

При использовании маршрутизируемой формы маршрутизатор определяет бэкенд по имени сервиса:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Рекомендуется использовать именно форму с маршрутизатором — компонентам не нужно знать, на каком бэкенде расположен сервис; контрактом выступает конфигурация маршрутизации.

## Хуки для работы с бэкендами {#per-backend-hooks}

| Хук | Назначение |
| ---- | ------- |
| `useBackend(name)` | Получить типизированный клиент бэкенда по имени |
| `useBackendConnectionState(name)` | Состояние подключения конкретного бэкенда |
| `useBackendService(backend, service)` | Типизированный сервис с конкретного бэкенда |
| `useBackendQuery(backend, query)` | Запрос (query) к конкретному бэкенду |
| `useBackendMutation(backend, mutation)` | Мутация (mutation) на конкретном бэкенде |
| `useAllBackendsConnected()` | Возвращает true тогда и только тогда, когда подключены все бэкенды |
| `useAnyBackendConnected()` | Возвращает true тогда и только тогда, когда подключён хотя бы один бэкенд |
| `useMultiBackendContext()` | Полное значение контекста (для продвинутых сценариев) |
| `useMultiBackendConnectionState()` | Состояния подключения всех бэкендов |

## Рендеринг с учётом состояния подключения {#connection-aware-rendering}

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

Используйте `RequireAllBackends` или `RequireAnyBackend`, чтобы проверять все бэкенды в провайдере. Для именованного подмножества передайте `backends` и `requireAll` в `MultiBackendConnectionAware`. Его дочерние элементы отрендерятся после выполнения выбранного условия, если вы передали резервный вариант (fallback) для отключённого состояния.

## Аутентификация для отдельных бэкендов {#per-backend-auth}

Поле `auth` у бэкенда принимает уже созданный вами `AuthenticationClient` либо объект `AuthOptions`, чтобы клиент создал его самостоятельно:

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

Чтобы бэкенд работал без аутентификации, просто не указывайте `auth`; опции `auth: false` не существует.

Разделяйте один `AuthenticationClient` между бэкендами только в том случае, если они принимают одни и те же учётные данные. Для разных учётных записей назначайте отдельные клиенты. В этом примере токен хранится в памяти. Если приложению требуется сохранение в браузере, явно укажите адаптер `LocalTokenStorage`.

## Проверки состояния (health checks) {#health-checks}

`BackendPool` — слой под клиентом — умеет опрашивать свои бэкенды: за это отвечают параметры `enableHealthChecks` (по умолчанию выключен) и `healthCheckInterval` (30 с). Это даёт **наблюдаемость, а не переключение трафика**.

Ничто внутри библиотеки не читает полученный флаг: `invoke(backend, service, method)` получает имя бэкенда от вызывающего кода, поэтому результат проверки состояния не влияет на выбор маршрута. Единственные потребители — публичные методы `getHealthyBackends()` и `getUnhealthyBackends()`, которые полезны для индикатора статуса и как отправная точка для самостоятельной реализации отказоустойчивости.

Поэтому здесь нет карты `failover`, политики `onUnhealthy` и очереди запросов. Вызов недоступного бэкенда завершается ошибкой, как и любой другой вызов.

:::note{title="На сервере этот же параметр означает другое"}
Мультибэкенд в `@omnitron-dev/titan` действительно маршрутизирует с учётом состояния — он пропускает бэкенды, помеченные как нездоровые, и оснащён автоматическим выключателем (circuit breaker). Одно имя параметра, два пакета в одном монорепозитории, и именно в браузерной версии он не принимает никаких решений.
:::

## Общий кэш {#shared-cache}

Движок запросов провайдера владеет единым экземпляром QueryCache, общим для всех бэкендов. Записи различаются по ключам кэша — включайте имя бэкенда в ключ (например, `['auth', 'users', 'getUser', 'u_42']`), если сервис с одним и тем же именем присутствует на нескольких бэкендах.

Кросс-бэкендная инвалидация — связанный клиент выполняет инвалидацию через общий кэш:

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

## Пул бэкендов (без React) {#backend-pool-no-react}

Для обычного JS, веб-воркеров или SSR:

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

Чтобы обратиться к бэкенду по имени, а не через маршрутизацию, используйте `client.backend('media')` — метод вернёт его `BackendClient`. `BackendPool` — нижележащий слой — представляет собой только реестр: `get(name)`, `connect(name)`, `connectAll()`, без собственной маршрутизации.

`MultiBackendProvider` принимает этот же клиент — маршрутизация реализована в самом клиенте, а провайдер лишь добавляет интеграцию с подписками React. Именно благодаря такому разделению приведённый выше клиент без изменений работает в воркере или при SSR-рендеринге.

## Шаблоны маршрутизации {#routing-patterns}

Это не glob. Строковый шаблон сопоставляется по **префиксу** (или точному совпадению); для более сложных условий используется `RegExp`. Шаблоны проверяются в порядке следования в массиве, и срабатывает первое совпадение — длина шаблона роли не играет.

| Шаблон | Совпадает | Не совпадает |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | это имя целиком и всё, что с него начинается | — |

Строки `'users.*'`, `'*.public'` и `'**'` здесь воспринимаются как обычные строки: символ `*` не имеет особого значения, поэтому `'users.*'` совпадёт только с сервисом, чьё имя буквально начинается с `users.*…`. Для «всего остального» задайте `defaultBackend` — это резервный вариант, который срабатывает всякий раз, когда не подошли ни явная привязка, ни один из шаблонов.

Порядок разрешения: `routing.services` (точное совпадение, имеет абсолютный приоритет) → `routing.patterns` (по порядку) → `defaultBackend`.

Функциональной формы нет: `routing` принимает только `services` и `patterns`, а `RegExp` служит запасным вариантом для всего, что нельзя выразить префиксом.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Интеграция с Prism {#prism-integration}

Prism повторно экспортирует `MultiBackendProvider` с дополнительными настройками по умолчанию (темизация, хуки хранилища настроек, хост уведомлений snackbar):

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

В приложениях, уже использующих Prism, отдавайте предпочтение версии из Prism — она подключается к контексту Prism.

## Лучшие практики {#best-practices}

- **Один `MultiBackendProvider` на приложение**, монтируемый в корне.
- **Конфигурация маршрутизации — это контракт.** Компоненты не должны знать, к какому бэкенду они обращаются.
- **Сопоставляйте границы бэкендов с логическими доменами.** Не разделяйте их произвольно; выделяйте отдельный бэкенд, когда действительно различаются требования к масштабированию, зона ответственности или жизненный цикл.
- **Общий `AuthenticationClient`** для всех бэкендов в архитектурах fan-out.
- **`RequireBackendConnection`** для маршрутов, которым необходим конкретный работающий бэкенд — предсказуемый отказ (fail-fast) в интерфейсе лучше, чем непонятное бесконечное состояние загрузки.
- **Обрабатывайте недоступность бэкенда там, где можете на неё повлиять.** Клиент не перенаправляет запросы с нездорового бэкенда, поэтому компонент, который должен продолжать работу при отказе одного из них, должен сам предусматривать резервный сценарий.

## Антипаттерны {#anti-patterns}

- **`MultiBackendProvider` на каждом маршруте.** Теряется совместное использование соединений и кэш; при каждом переходе между маршрутами происходит повторное подключение.
- **Отдельный `AuthenticationClient` для каждого бэкенда** в архитектуре fan-out. Появляется множество экземпляров, рассинхронизированные токены, а выход из системы не распространяется на остальные бэкенды.
- **Универсальный шаблон-ловушка (catch-all).** Здесь нет glob-синтаксиса для такого шаблона, а роль резервного варианта уже выполняет `defaultBackend`.
- **Жёсткая привязка к именам бэкендов в компонентах.** Используйте маршрутизируемый `useService`, чтобы компоненты оставались независимыми от транспорта.

## См. также {#see-also}

- [netron-react](./react.md) — аналоги для работы с одним бэкендом
- [Менеджер аутентификации](./auth.md) — общая аутентификация для нескольких бэкендов
- [Кэширование](./caching.md) — общий кэш для нескольких бэкендов
- [Транспорты](./transports.md) — отдельный транспорт для каждого бэкенда
