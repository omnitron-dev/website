---
sidebar_position: 8
id: "ru/frontend/netron/multi-backend"
slug: "/ru/docs/frontend/netron/multi-backend"
title: "Несколько бэкендов"
description: "Один фронтенд, много серверов Netron — маршрутизация, хуки, компоненты."
locale: "ru"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# Несколько бэкендов {#multi-backend}

Когда приложение взаимодействует сразу с несколькими бэкендами Netron — что типично для веерной архитектуры (fan-out) — создайте единый клиент для всех бэкендов и передайте его в `MultiBackendProvider`.

Из устройства этого клиента следуют две важные особенности, которые стоит знать перед изучением примеров. Все бэкенды находятся за **одним `baseUrl` и разделяются по пути** — это шлюз с путями `/auth`, `/media`, `/streams`, а не отдельный клиент на каждый хост. Кроме того, провайдер не создаёт клиент сам: он принимает уже созданный вами экземпляр, благодаря чему один и тот же клиент можно использовать вне React (в воркере, при SSR-рендеринге или в тестах) без повторной настройки.

## Настройка {#setup}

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

Строковый шаблон сопоставляется по **префиксу**, а не как glob-выражение — подробнее см. в разделе [Шаблоны маршрутизации](#routing-patterns). Вызов, не совпавший ни с одним правилом, направляется в `defaultBackend` и не выбрасывает исключение.

## Бэкенд по умолчанию {#default-backend}

`defaultBackend` — это точка назначения для любых немаршрутизированных вызовов, и на практике этот параметр обязателен: без него используется первый бэкенд из конфигурации, из-за чего резервный выбор начинает зависеть от порядка ключей.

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

Всё, что не совпало с правилами, направляется в `defaultBackend`. Это удобно, когда большинство сервисов находятся на одном бэкенде, а несколько вынесены отдельно.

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

`useBackendService(backend, service)` явно обращается к указанному бэкенду; сопоставление по шаблонам маршрутизатора при этом обходится. Если в `useBackend` или `useBackendService` передано `autoConnect: true`, автоматическое подключение останавливается, если для этого бэкенда уже зафиксирована ошибка отказа в подключении (`backendState?.error`), что предотвращает бесконечные циклы переподключения; чтобы повторить попытку после отказа, вызовите `connect()` явно.

## Маршрутизируемый `useService` {#routed-useservice}

Когда вы используете маршрутизируемую форму, маршрутизатор сам определяет бэкенд по имени сервиса:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Рекомендуется использовать именно форму с маршрутизацией — компонентам не нужно знать, на каком бэкенде расположен сервис; контрактом служит конфигурация маршрутизации.

## Хуки для отдельных бэкендов {#per-backend-hooks}

| Хук | Назначение |
| --- | ---------- |
| `useBackend(name)` | Получить типизированный клиент бэкенда по имени |
| `useBackendConnectionState(name)` | Состояние подключения конкретного бэкенда |
| `useBackendService(backend, service)` | Типизированный сервис с конкретного бэкенда |
| `useBackendQuery(backend, query)` | Запрос (query) к конкретному бэкенду |
| `useBackendMutation(backend, mutation)` | Мутация (mutation) на конкретном бэкенде |
| `useAllBackendsConnected()` | Истина тогда и только тогда, когда подключены все бэкенды |
| `useAnyBackendConnected()` | Истина тогда и только тогда, когда подключён хотя бы один бэкенд |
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

Используйте `RequireAllBackends` или `RequireAnyBackend`, чтобы проверять все бэкенды в провайдере. Для именованного подмножества передайте `backends` и `requireAll` в `MultiBackendConnectionAware`. Дочерние элементы компонента будут отрендерены после выполнения выбранного условия, если вы передали резервный UI для состояния отключения.

## Аутентификация для каждого бэкенда {#per-backend-auth}

Параметр `auth` бэкенда принимает уже созданный вами `AuthenticationClient` либо объект `AuthOptions`, чтобы клиент создал его самостоятельно:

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

Чтобы бэкенд работал без аутентификации, просто не указывайте `auth`; параметра `auth: false` не существует.

Делите один `AuthenticationClient` между бэкендами только в том случае, если они принимают одни и те же учётные данные. Для разных учётных записей назначайте отдельные клиенты. В этом примере токен хранится в памяти. Если приложению требуется сохранение между сеансами в браузере, используйте явный адаптер `LocalTokenStorage`.

## Проверки работоспособности {#health-checks}

`BackendPool` — слой под клиентом — может опрашивать свои бэкенды с помощью параметров `enableHealthChecks` (по умолчанию выключено) и `healthCheckInterval` (30 секунд). Это даёт **наблюдаемость, но не переключение**.

Ничто внутри библиотеки не читает полученный флаг: `invoke(backend, service, method)` получает имя бэкенда от вызывающего кода, поэтому результат проверки работоспособности не влияет ни на какие решения о маршрутизации. Единственные потребители этих данных — публичные методы `getHealthyBackends()` и `getUnhealthyBackends()`, которые полезны для индикатора статуса и для самостоятельной реализации отказоустойчивости (failover).

Соответственно, здесь нет карты `failover`, политики `onUnhealthy` и очереди запросов. Вызов к недоступному бэкенду завершается ошибкой так же, как и любой другой вызов.

:::note{title="На сервере этот же параметр означает другое"}
Реализация мультибэкенда в `@omnitron-dev/titan` действительно маршрутизирует с учётом состояния работоспособности — она пропускает бэкенды, помеченные как неработоспособные, и оснащена автоматическим выключателем (circuit breaker). Одно имя параметра, два пакета в одном монорепозитории, и именно в браузерном пакете оно не принимает никаких решений.
:::

## Общий кэш {#shared-cache}

Движок запросов провайдера владеет единым `QueryCache`, общим для всех бэкендов и ограниченным параметрами `cacheOptions` (`MultiBackendQueryEngineConfig`, расширяющим `QueryLimits` со значениями по умолчанию `maxConcurrent`: `16` и `maxQueued`: `256`). Ключи кэша различают записи — включайте имя бэкенда в ключ (например, `['auth', 'users', 'getUser', 'u_42']`), когда сервис с одним и тем же именем присутствует более чем на одном бэкенде.

`MultiBackendProvider` подписывается на `client.onQueryScopeChange` (отслеживая настроенные экземпляры `AuthenticationClient` и изменения конфигурации бэкендов), а также принимает явный проп `cacheScope?: string | number` для границ уровня приложения (таких как арендатор, организация или ревизия прав доступа — никогда не передавайте сюда токены). При изменении области аутентификации или `cacheScope` провайдер создаёт новый `MultiBackendQueryEngine`, не разрывая и не переоткрывая транспортные соединения (`pendingConnections` и владение транспортом остаются строго привязанными к `client`).

Межбэкендная инвалидация — клиент-мост выполняет инвалидацию поверх общего кэша:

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

Для чистого JS, веб-воркеров и SSR:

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

Чтобы обратиться к бэкенду по имени, а не через маршрутизацию, используйте `client.backend('media')`, который возвращает соответствующий `BackendClient`. Импорт `createMultiBackendClient` / `MultiBackendClient` из `@omnitron-dev/netron-browser/client/multi-backend` (или `BackendClient` из `@omnitron-dev/netron-browser/client/backend`) откладывает загрузку транспорта так, что только настроенный HTTP- или WebSocket-модуль клиента динамически импортируется при первом вызове `connect()` / `invoke()`, разделяя конкурентную инициализацию и отменяя ожидающие импорты (`DOMException('Backend disconnected', 'AbortError')`), если раньше выполнится `disconnect()` или `destroy()`. Идентичность конструкторов сохраняется при импорте из корня пакета, `/client`, `/client/backend` и `/client/multi-backend`. Находящийся ниже слой `BackendPool` представляет собой исключительно реестр: `get(name)`, `connect(name)`, `connectAll()` — без собственной маршрутизации.

`MultiBackendProvider` принимает этот же клиент — логика маршрутизации живёт в клиенте, а провайдер добавляет связующий слой подписок React. Именно благодаря такому разделению описанный выше клиент без изменений работает в воркере или при SSR-рендеринге.

## Шаблоны маршрутизации {#routing-patterns}

Это не glob-выражения. Строковый шаблон сопоставляется по **префиксу** (либо по точному совпадению); для всего более выразительного используется `RegExp`. Шаблоны проверяются в порядке их следования в массиве, и побеждает первое совпадение — длина шаблона роли не играет.

| Шаблон | Совпадает | Не совпадает |
| ------ | --------- | ------------ |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | точное имя и всё, что начинается с него | — |

Строки `'users.*'`, `'*.public'` и `'**'` здесь являются обычными строками: символ `*` не имеет особого значения, поэтому `'users.*'` совпадёт только с сервисом, имя которого буквально начинается с `users.*…`. Для правила «всё остальное» задайте `defaultBackend` — это резервный вариант, который срабатывает всякий раз, когда не подошли ни явное сопоставление, ни один из шаблонов.

Порядок разрешения: `routing.services` (точное совпадение, побеждает безусловно) → `routing.patterns` (по порядку) → `defaultBackend`.

Функциональной формы нет: `routing` принимает `services` и `patterns`, а для любых правил, которые нельзя выразить префиксом, служит шаблон `RegExp`.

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

`@omnitron-dev/prism/netron` реэкспортирует `MultiBackendProvider` напрямую из `@omnitron-dev/netron-react` (вместе с `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` и хуками Netron) как единую точку импорта наряду с UI-компонентами и компонентами защиты аутентификации из Prism:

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

Это сквозной реэкспорт с поведением, полностью идентичным `MultiBackendProvider` из `@omnitron-dev/netron-react` — для тем оформления и настроек Prism монтируйте `<PrismProvider>` отдельно.

## Лучшие практики {#best-practices}

- **Один `MultiBackendProvider` на приложение**, смонтированный в корне.
- **Конфигурация маршрутизации — это контракт.** Компоненты не должны знать, к какому бэкенду они обращаются.
- **Выбирайте границы бэкендов по логическим зонам ответственности.** Не разделяйте их произвольно; разделяйте там, где действительно различаются масштабирование, владение или жизненный цикл.
- **Общий `AuthenticationClient`** между бэкендами в веерных архитектурах.
- **`RequireBackendConnection`** для маршрутов, которым необходим конкретный работающий бэкенд — быстрый отказ (fail-fast) в UX лучше непонятного состояния бесконечной загрузки.
- **Обрабатывайте недоступность бэкенда там, где на это можно повлиять.** Клиент не перенаправляет запросы в обход неработоспособного бэкенда, поэтому компонент, который должен продолжать работу при отказе одного из них, должен иметь собственный резервный сценарий.

## Антипаттерны {#anti-patterns}

- **`MultiBackendProvider` на каждый маршрут.** Теряется совместное использование соединений и кэша; при каждой смене маршрута происходит повторное подключение.
- **Отдельный `AuthenticationClient` на каждый бэкенд** в веерной архитектуре. Несколько экземпляров, рассинхронизированные токены, выход из системы не распространяется на остальные бэкенды.
- **Универсальный «ловящий всё» шаблон.** Здесь нет glob-синтаксиса для его записи, а в качестве резервного варианта уже существует `defaultBackend`.
- **Жёсткое кодирование имён бэкендов в компонентах.** Используйте маршрутизируемый `useService`, чтобы компоненты оставались независимыми от транспорта.

## Смотрите также {#see-also}

- [netron-react](./react.md) — аналоги для одного бэкенда
- [Менеджер аутентификации](./auth.md) — общая аутентификация для нескольких бэкендов
- [Кэширование](./caching.md) — общий кэш между бэкендами
- [Транспорты](./transports.md) — настройка транспорта для каждого бэкенда
