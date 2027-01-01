---
sidebar_position: 8
id: "ru/frontend/netron/multi-backend"
slug: "/ru/docs/frontend/netron/multi-backend"
title: "Мультибэкенд"
description: "Один фронтенд, множество серверов Netron — маршрутизация, хуки и компоненты."
locale: "ru"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# Мультибэкенд {#multi-backend}

Когда приложение общается с несколькими бэкендами Netron — типичный случай для веерной архитектуры (fan-out) — создайте клиент для всех из них и передайте его в `MultiBackendProvider`.

Из устройства этого клиента следуют две особенности, о которых стоит знать до рассмотрения примеров. Бэкенды работают за **одним `baseUrl` и разделяются по пути** — это единый шлюз с маршрутами вроде `/auth`, `/media`, `/streams`, а не отдельный клиент на каждое имя хоста. Кроме того, провайдер не создаёт клиент сам: он принимает уже созданный вами экземпляр, благодаря чему тот же клиент можно использовать вне React (в воркере, при серверном рендеринге SSR, в тесте) без отдельной конфигурации.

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

Строковый шаблон сопоставляется по **префиксу**, а не как glob-выражение — подробнее см. в разделе [Шаблоны маршрутизации](#routing-patterns). Вызов, который не подошёл ни под один шаблон, направляется на `defaultBackend`; исключение при этом не выбрасывается.

## Бэкенд по умолчанию {#default-backend}

`defaultBackend` — это место, куда попадают все немаршрутизированные вызовы, и на практике этот параметр обязателен: без него используется первый бэкенд из конфигурации, из-за чего резервный маршрут начинает зависеть от порядка ключей.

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

Всё, что не подошло ни под одно правило, маршрутизируется на `defaultBackend`. Это удобно, когда большинство сервисов находятся на одном бэкенде, а несколько вынесены отдельно.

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

`useBackendService(backend, service)` явно обращается к указанному бэкенду; сопоставление по шаблонам маршрутизатора при этом обходится. Если в `useBackend` или `useBackendService` передан параметр `autoConnect: true`, автоматическое подключение прекращается, если для этого бэкенда уже зафиксирована ошибка отказа в подключении (`backendState?.error`), что предотвращает бесконечные циклы переподключения; для повторной попытки после отказа вызовите `connect()` явно.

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

## Хуки для отдельных бэкендов {#per-backend-hooks}

| Хук | Назначение |
| --- | ---------- |
| `useBackend(name)` | Получить типизированный клиент бэкенда по имени |
| `useBackendConnectionState(name)` | Состояние подключения конкретного бэкенда |
| `useBackendService(backend, service)` | Типизированный сервис с указанного бэкенда |
| `useBackendQuery(backend, query)` | Запрос к указанному бэкенду |
| `useBackendMutation(backend, mutation)` | Мутация к указанному бэкенду |
| `useAllBackendsConnected()` | True тогда и только тогда, когда подключены все бэкенды |
| `useAnyBackendConnected()` | True тогда и только тогда, когда подключён хотя бы один бэкенд |
| `useMultiBackendContext()` / `useMultiBackend()` | Полное значение контекста (для продвинутых сценариев; `useMultiBackend` — это псевдоним; также экспортируются безопасные nullable-варианты `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` и сырые контексты `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Состояния подключения всех бэкендов |

(`@omnitron-dev/netron-react/hooks` также экспортирует псевдонимы хуков контекста по умолчанию:
`useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`,
`useMutationDefault`, `useSubscriptionDefault` и `useServiceDefault`.)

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

Используйте `RequireAllBackends` или `RequireAnyBackend`, чтобы проверять каждый бэкенд в провайдере. Для именованного подмножества бэкендов передайте `backends` и `requireAll` в `MultiBackendConnectionAware`. Его дочерние элементы рендерятся, как только выбранное условие выполнено, когда вы задаёте резервный интерфейс (fallback) для отключённого состояния.

## Аутентификация для каждого бэкенда {#per-backend-auth}

Поле `auth` у бэкенда принимает уже созданный вами `AuthenticationClient` или объект `AuthOptions`, по которому клиент создаст его сам:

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

Чтобы бэкенд работал без аутентификации, просто опустите `auth`; варианта `auth: false` не существует.

Разделяйте один `AuthenticationClient` между бэкендами только в том случае, если они принимают одни и те же учётные данные. Для разных удостоверений назначайте отдельные клиенты. В примере токен хранится в памяти. Если приложению требуется сохранение в браузере, используйте явный адаптер `LocalTokenStorage`.

## Проверки работоспособности {#health-checks}

`BackendPool` — слой под клиентом — может опрашивать свои бэкенды: за это отвечают параметры `enableHealthChecks` (по умолчанию выключено) и `healthCheckInterval` (30 с). Это даёт **наблюдаемость, а не переключение**.

Ничто внутри библиотеки не читает полученный флаг: `invoke(backend, service, method)` получает имя бэкенда от вызывающего кода, поэтому результат проверки не влияет ни на какие решения о маршрутизации. Единственные потребители этого флага — публичные методы `getHealthyBackends()` / `getUnhealthyBackends()`, полезные для индикатора статуса и для самостоятельной реализации отказоустойчивости (failover).

Таким образом, здесь нет ни карты `failover`, ни политики `onUnhealthy`, ни очереди запросов. Вызов к недоступному бэкенду завершается ошибкой, как и любой другой вызов.

### Дренирование именованного бэкенда {#draining-a-named-backend}

Чтобы приостановить новые RPC-вызовы к конкретному бэкенду на время обслуживания или вывода из эксплуатации, позволив выполняющимся в данный момент вызовам завершиться, запустите его с `draining: true` или вызовите `client.setBackendDraining('core', true)` и проверяйте `client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Новые вызовы (включая вызовы через ранее полученные прокси сервисов) немедленно отклоняются с ошибкой `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`), HTTP-повторы для аутентификации и сети прекращаются, а бэкенд исключается из `getHealthyBackends()` и `ServiceRouter.isBackendAvailable()`.
- Именованные сервисы **никогда** не перенаправляются на другой бэкенд.
- `removeBackend` и `updateBackend` немедленно выводят предыдущую запись пула из работы до ожидания `destroy()`, чтобы удерживаемые прокси не могли повторно открыться на заменяющем бэкенде с тем же именем (`updateBackend` сохраняет `draining`, если не передано `config.draining`).

### WebSocket-подписки внутри `MultiBackendProvider` {#multi-backend-subscriptions}

При использовании [`useSubscription`](./react.md#usesubscription--live-data) внутри `MultiBackendProvider` передайте `backend: '<ws-backend-name>'`, указывающий на бэкенд с поддержкой WebSocket (обязательно в `MultiBackendProvider`, запрещено в однобэкендном `NetronProvider`). Если этот бэкенд инициализируется лениво, подписка подключается автоматически при первом вызове `connect`.

:::note{title="Тот же параметр на сервере означает другое"}
Мультибэкенд в `@omnitron-dev/titan` действительно маршрутизирует с учётом состояния работоспособности — он пропускает бэкенды, отмеченные как неработоспособные, и оснащён предохранителем (circuit breaker). Одно и то же имя параметра, два пакета в одном монорепозитории, и в браузерном варианте оно ни на какие решения не влияет.
:::

## Общий кэш {#shared-cache}

Движок запросов провайдера владеет единым экземпляром `QueryCache`, общим для всех бэкендов и ограниченным параметром `cacheOptions` (`MultiBackendQueryEngineConfig`, расширяющим `QueryLimits` значениями по умолчанию `maxConcurrent`: `16` и `maxQueued`: `256`). Ключи кэша различают записи — кодируйте имя бэкенда в ключ (например, `['auth', 'users', 'getUser', 'u_42']`), когда сервис с одинаковым именем присутствует более чем на одном бэкенде.

`MultiBackendProvider` подписывается на `client.onQueryScopeChange` (отслеживая настроенные экземпляры `AuthenticationClient` и изменения конфигурации бэкендов), а также принимает явный проп `cacheScope?: string | number` для границ уровня приложения (таких как тенант, организация или ревизия прав доступа — никогда не передавайте сюда токены). При изменении области аутентификации или `cacheScope` провайдер создаёт новый `MultiBackendQueryEngine`, не разрывая и не переоткрывая транспортные соединения (`pendingConnections` и владение транспортом остаются жёстко привязанными к `client`).

Межбэкендная инвалидация — связанный клиент инвалидирует данные в общем кэше:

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

Для обычного JS / веб-воркеров / SSR:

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

Чтобы обратиться к бэкенду по имени, а не через маршрутизацию, `client.backend('media')` возвращает его `BackendClient`. Импорт `createMultiBackendClient` / `MultiBackendClient` из `@omnitron-dev/netron-browser/client/multi-backend` (или `BackendClient` из `@omnitron-dev/netron-browser/client/backend`) откладывает загрузку транспорта так, чтобы только настроенный модуль HTTP- или WebSocket-клиента динамически импортировался при первом `connect()` / `invoke()`, разделяя параллельную инициализацию и завершая ожидающие импорты (`DOMException('Backend disconnected', 'AbortError')`), если раньше выполнится `disconnect()` или `destroy()`. Идентичность конструкторов сохраняется при импорте из корня, `/client`, `/client/backend` и `/client/multi-backend`. `BackendPool` — лежащий ниже слой — представляет собой только реестр: `get(name)`, `connect(name)`, `connectAll()`, без собственной маршрутизации.

`MultiBackendProvider` принимает этот же клиент — маршрутизация живёт в клиенте, а провайдер добавляет связующий слой подписок React. Именно благодаря этому разделению показанный выше клиент работает без изменений в воркере или при SSR-рендеринге.

## Шаблоны маршрутизации {#routing-patterns}

Это не glob-выражения. Строковый шаблон сопоставляется по **префиксу** (или точному совпадению); всё более выразительное задаётся через `RegExp`. Шаблоны проверяются в порядке массива, и побеждает первое совпадение — длина значения не имеет.

| Шаблон | Совпадает с | Не совпадает с |
| ------ | ----------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | ровно с этим именем и с любым именем, начинающимся с него | — |

`'users.*'`, `'*.public'` и `'**'` здесь обычные строки: символ `*` не имеет особого смысла, поэтому `'users.*'` совпадёт только с сервисом, буквально начинающимся с `users.*…`. Для варианта «всё остальное» задайте `defaultBackend` — это резервный маршрут, который применяется всегда, когда не сработало ни явное сопоставление, ни один из шаблонов.

Порядок разрешения: `routing.services` (точное совпадение, побеждает безусловно) → `routing.patterns` (по порядку) → `defaultBackend`.

Функциональной формы здесь нет: `routing` принимает `services` и `patterns`, а шаблон `RegExp` служит запасным выходом для всего, что нельзя выразить префиксом.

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

`@omnitron-dev/prism/netron` реэкспортирует `MultiBackendProvider` напрямую из `@omnitron-dev/netron-react` (вместе с `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` и хуками Netron) как единую точку импорта наряду с UI-компонентами и компонентами защиты маршрутов (auth-guard) из Prism:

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
- **Согласуйте границы бэкендов с логическими задачами.** Не дробите их произвольно; разделяйте тогда, когда действительно различаются масштабирование, владение данными или жизненный цикл.
- **Общий `AuthenticationClient`** между бэкендами в веерных архитектурах (fan-out).
- **`RequireBackendConnection`** для маршрутов, которым нужен конкретный работающий бэкенд — быстрый отказ (fail-fast UX) лучше загадочного состояния загрузки.
- **Обрабатывайте падение бэкенда там, где на это можно повлиять.** Клиент не перенаправляет запросы с неработоспособного бэкенда, поэтому компонент, который должен пережить его отключение, нуждается в собственном резервном поведении.

## Антипаттерны {#anti-patterns}

- **`MultiBackendProvider` на каждый маршрут.** Теряется совместное использование соединений и кэша; переподключение происходит при каждой смене маршрута.
- **Отдельный `AuthenticationClient` на каждый бэкенд** в веерной архитектуре. Появляется множество экземпляров, рассинхронизированные токены, а выход из системы (sign-out) не распространяется на все бэкенды.
- **Шаблон-ловушка для всего («catch-all»).** Здесь нет glob-синтаксиса для его записи, а в роли резервного маршрута уже выступает `defaultBackend`.
- **Жёсткая привязка имён бэкендов в компонентах.** Используйте `useService` (с маршрутизацией), чтобы компоненты оставались независимыми от транспорта.

## См. также {#see-also}

- [netron-react](./react.md) — аналоги для одного бэкенда
- [Менеджер аутентификации](./auth.md) — общая аутентификация для нескольких бэкендов
- [Кэширование](./caching.md) — общий кэш для нескольких бэкендов
- [Транспорты](./transports.md) — транспорт для каждого бэкенда
