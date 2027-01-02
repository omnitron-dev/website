---
sidebar_position: 8
id: "ru/frontend/netron/multi-backend"
slug: "/ru/docs/frontend/netron/multi-backend"
title: "Несколько бэкендов"
description: "Один фронтенд, множество серверов Netron — маршрутизация, хуки и компоненты."
locale: "ru"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Несколько бэкендов {#multi-backend}

Когда приложение взаимодействует с несколькими бэкендами Netron — что типично для
веерной (fan-out) архитектуры — создайте клиент для всех этих бэкендов и передайте
его в `MultiBackendProvider`.

Из структуры такого клиента следуют два важных момента, которые стоит
знать перед изучением примеров. Бэкенды находятся за **одним
`baseUrl` и разделяются по пути** — это шлюз с путями `/auth`,
`/media`, `/streams`, а не отдельный клиент для каждого имени хоста. Кроме того,
провайдер не создаёт клиент сам: он принимает уже созданный вами экземпляр,
поэтому один и тот же клиент можно использовать вне React (в воркере, при
SSR или в тестах) без повторной настройки.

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

Строковый шаблон сопоставляется по **префиксу**, а не как glob — подробнее
см. в разделе [Шаблоны маршрутизации](#routing-patterns). Вызов, не подошедший
ни под один шаблон, направляется в `defaultBackend`; ошибка при этом не выбрасывается.

## Бэкенд по умолчанию {#default-backend}

`defaultBackend` — это точка назначения для всех немаршрутизированных вызовов, и на практике
он необходим: без него используется первый бэкенд из конфигурации, из-за чего
резервный маршрут начинает зависеть от порядка ключей.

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

Всё, что не попало под явное сопоставление, направляется в `defaultBackend`. Это удобно, когда
большинство сервисов работает на одном бэкенде, а лишь несколько вынесены отдельно.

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

`useBackendService(backend, service)` явно обращается к указанному
бэкенду в обход сопоставления шаблонов маршрутизатором. Когда в `useBackend` или
`useBackendService` передано `autoConnect: true`, автоматическое подключение
останавливается, если для этого бэкенда уже зафиксирована ошибка отказа в подключении
(`backendState?.error`), что предотвращает бесконечные циклы переподключения;
чтобы повторить попытку после отказа, вызовите `connect()` явно.

## Маршрутизируемый `useService` {#routed-useservice}

`useService` предназначен для однобэкендного контекста `<NetronProvider>` — вызов его
внутри `<MultiBackendProvider>` завершится ошибкой, так как `MultiBackendQueryEngine`
не предоставляет метод `invoke()`. Внутри `<MultiBackendProvider>` используйте
`useBackendService(backend, service)` (или `useBackendQuery` /
`useBackendMutation`), когда обращаетесь к конкретному бэкенду, либо получите
прокси сервиса через маршрутизатор с помощью `useMultiBackend().client.service<T>(name)`
и передайте его вызов в `useQuery` / `useMutation`:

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

Маршрутизация через `client.service<T>()` изолирует компоненты от имён
бэкендов — контрактом остаётся конфигурация маршрутизации.

## Хуки для отдельных бэкендов {#per-backend-hooks}

| Хук | Назначение |
| --- | ---------- |
| `useBackend(name)` | Получить типизированный клиент бэкенда по имени |
| `useBackendConnectionState(name)` | Состояние подключения конкретного бэкенда |
| `useBackendService(backend, service)` | Типизированный сервис с конкретного бэкенда |
| `useBackendQuery(backend, query)` | Запрос (query) к конкретному бэкенду |
| `useBackendMutation(backend, mutation)` | Мутация (mutation) к конкретному бэкенду |
| `useAllBackendsConnected()` | Возвращает `true`, только если подключены все бэкенды |
| `useAnyBackendConnected()` | Возвращает `true`, если подключён хотя бы один бэкенд |
| `useMultiBackendContext()` / `useMultiBackend()` | Полное значение контекста (для продвинутых сценариев; `useMultiBackend` — псевдоним; также экспортируются безопасные nullable-варианты `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` и базовые контексты `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Состояния подключения всех бэкендов |

(`@omnitron-dev/netron-react/hooks` также экспортирует псевдонимы хуков для контекста по умолчанию:
`useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`,
`useMutationDefault`, `useSubscriptionDefault` и `useServiceDefault`.)

## Рендеринг с учётом подключения {#connection-aware-rendering}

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

Используйте `RequireAllBackends` или `RequireAnyBackend`, чтобы проверять все бэкенды провайдера. Для проверки именованного подмножества передайте `backends` и `requireAll` в `MultiBackendConnectionAware`. Дочерние элементы отрендерятся, как только выбранное условие будет выполнено, если вы зададите fallback-компонент для отключённого состояния.

## Аутентификация для каждого бэкенда {#per-backend-auth}

Параметр `auth` бэкенда принимает уже созданный вами `AuthenticationClient`
либо объект `AuthOptions`, по которому клиент создаст его самостоятельно:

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

Чтобы бэкенд работал без аутентификации, просто не указывайте `auth`; опции
`auth: false` не существует.

Используйте общий `AuthenticationClient` между бэкендами только тогда, когда они принимают одни и те же учётные данные. Для разных учётных записей назначайте отдельные клиенты. В этом примере токен хранится в памяти. Если приложению требуется сохранение в браузере, используйте явный адаптер `LocalTokenStorage`.

## Проверки работоспособности {#health-checks}

`BackendPool` — слой под клиентом — может опрашивать свои
бэкенды с помощью `enableHealthChecks` (по умолчанию выключено) и
`healthCheckInterval` (30 с). Это даёт **наблюдаемость,
а не переключение трафика**.

Ни один компонент внутри библиотеки не опирается на полученный флаг:
`invoke(backend, service, method)` получает имя бэкенда от
вызывающей стороны, поэтому результат проверки состояния не влияет на выбор маршрута.
Единственные потребители этого флага — публичные методы
`getHealthyBackends()` / `getUnhealthyBackends()`, полезные для
индикатора статуса и для самостоятельной реализации отказоустойчивости (failover).

Соответственно, здесь нет карты `failover`, политики `onUnhealthy` и
очереди запросов. Вызов к недоступному бэкенду завершается ошибкой, как и любой
другой вызов.

### Перевод именованного бэкенда в режим дренирования {#draining-a-named-backend}

Чтобы приостановить отправку новых RPC-вызовов на конкретный бэкенд во время обслуживания или вывода из эксплуатации, дав текущим вызовам завершиться, запустите его с `draining: true` либо вызовите
`client.setBackendDraining('core', true)` и отслеживайте состояние через
`client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Новые вызовы (включая вызовы через ранее полученные прокси сервисов) немедленно
  отклоняются с ошибкой `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`,
  `details: { draining: true }`), HTTP-повторы при ошибках аутентификации или сети прекращаются,
  а бэкенд исключается из `getHealthyBackends()` и
  `ServiceRouter.isBackendAvailable()`.
- Именованные сервисы **никогда** не перенаправляются на другой бэкенд.
- `BackendPool.removeBackend` и `BackendPool.updateBackend` выводят предыдущую запись пула из
  обращения немедленно, ещё до ожидания `destroy()`, чтобы удерживаемые прокси не смогли
  переоткрыться на новом бэкенде с тем же именем (`updateBackend` сохраняет `draining`,
  если не передан `config.draining`).

### Подписки WebSocket внутри `MultiBackendProvider` {#multi-backend-subscriptions}

При использовании [`useSubscription`](./react.md#usesubscription--live-data) внутри
`MultiBackendProvider` передавайте `backend: '<ws-backend-name>'`, указывающий на
бэкенд с поддержкой WebSocket (это обязательно при `MultiBackendProvider` и запрещено
при однобэкендном `NetronProvider`). Если такой бэкенд инициализируется лениво,
подписка подключится автоматически при его первом `connect`.

:::note{title="На сервере та же опция означает другое"}
Серверный мультибэкенд в `@omnitron-dev/titan` действительно маршрутизирует с учётом состояния — он
пропускает бэкенды, отмеченные как нездоровые, и включает предохранитель (circuit breaker). Одно имя
опции, два пакета в одном монорепозитории, и именно браузерный вариант не принимает никаких решений о маршрутизации.
:::

## Общий кэш {#shared-cache}

Движок запросов провайдера владеет единым экземпляром `QueryCache`, общим
для всех бэкендов и ограниченным параметрами `cacheOptions`
(`MultiBackendQueryEngineConfig`, расширяющим `QueryLimits` значениями по умолчанию `maxConcurrent: 16`
и `maxQueued: 256`). Ключи кэша различают записи —
включайте имя бэкенда в ключ (например, `['auth', 'users', 'getUser', 'u_42']`),
если сервис с одинаковым именем присутствует более чем на одном бэкенде.

`MultiBackendProvider` подписывается на `client.onQueryScopeChange` (отслеживая
настроенные экземпляры `AuthenticationClient` и изменения конфигурации бэкендов), а также
принимает явный проп `cacheScope?: string | number` для границ уровня
приложения (таких как тенант, организация или ревизия прав доступа — никогда не передавайте
сюда токены). При изменении области аутентификации или `cacheScope` провайдер создаёт
новый `MultiBackendQueryEngine`, не разрывая и не переоткрывая транспортные
соединения (`pendingConnections` и владение транспортом остаются жёстко привязанными к
`client`).

Межбэкендная инвалидация — клиент-мост инвалидирует данные поверх
общего кэша:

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

Чтобы обратиться к бэкенду по имени, а не через маршрутизацию, используйте `client.backend('media')`,
который возвращает его `BackendClient`. Импорт `createMultiBackendClient` /
`MultiBackendClient` из `@omnitron-dev/netron-browser/client/multi-backend`
(или `BackendClient` из `@omnitron-dev/netron-browser/client/backend`) откладывает
загрузку транспорта: нужный клиентский модуль HTTP или WebSocket
динамически импортируется только при первом `connect()` / `invoke()`, разделяя конкурентную
инициализацию и отменяя ожидающие импорты (`DOMException('Backend disconnected', 'AbortError')`),
если `disconnect()` или `destroy()` вызываются раньше. Идентичность конструкторов сохраняется
между корневым экспортом, `/client`, `/client/backend` и `/client/multi-backend`.
`BackendPool` — нижележащий слой — представляет собой только реестр: `get(name)`,
`connect(name)`, `connectAll()`, без собственной маршрутизации.

`MultiBackendProvider` принимает этот же клиент — маршрутизация
живёт внутри клиента, а провайдер лишь добавляет связующий слой для подписок React.
Именно благодаря такому разделению показанный выше клиент без изменений работает в
воркере или при SSR.

## Шаблоны маршрутизации {#routing-patterns}

Это не glob. Строковый шаблон сопоставляется по **префиксу** (или точно);
для более сложных правил используйте `RegExp`. Шаблоны проверяются в
порядке следования в массиве, и срабатывает первое совпадение — длина шаблона роли не играет.

| Шаблон | Совпадает | Не совпадает |
| ------ | --------- | ------------ |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | ровно это имя и всё, что с него начинается | — |

`'users.*'`, `'*.public'` и `'**'` здесь обычные строки:
`*` не имеет особого смысла, поэтому `'users.*'` совпадёт только с сервисом,
чьё имя буквально начинается с `users.*…`. Для правила «всё остальное» задайте
`defaultBackend` — это резервный вариант, который срабатывает всегда, когда
не подошли ни явное сопоставление, ни один из шаблонов.

Порядок разрешения маршрута: `routing.services` (точное совпадение, побеждает сразу) →
`routing.patterns` (по порядку) → `defaultBackend`.

Функциональной формы нет: `routing` принимает только `services` и
`patterns`, а `RegExp`-шаблон служит обходным путём для всего,
что нельзя выразить префиксом.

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

`@omnitron-dev/prism/netron` реэкспортирует `MultiBackendProvider` напрямую из
`@omnitron-dev/netron-react` (вместе с `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits` и хуками Netron) как единую точку импорта наряду с
UI-компонентами Prism и компонентами защиты маршрутов по аутентификации:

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

Это прямой реэкспорт с тем же самым поведением, что и у
`MultiBackendProvider` из `@omnitron-dev/netron-react` — для темизации и настроек Prism
смонтируйте `<PrismProvider>` отдельно.

## Рекомендации {#best-practices}

- **Один `MultiBackendProvider` на приложение**, смонтированный в корне.
- **Конфигурация маршрутизации — это контракт.** Компоненты не должны
  знать, к какому именно бэкенду они обращаются.
- **Разделяйте бэкенды по логическим зонам ответственности.** Не дробите их
  произвольно; выделяйте отдельный бэкенд, когда масштабирование, владение или жизненный цикл
  действительно различаются.
- **Общий `AuthenticationClient`** между бэкендами в веерной
  (fan-out) архитектуре.
- **`RequireBackendConnection`** для маршрутов, которым нужен конкретный
  работающий бэкенд — быстрый отказ (fail-fast) в UX лучше непонятного состояния вечной загрузки.
- **Обрабатывайте недоступность бэкенда там, где можете на неё повлиять.** Клиент
  не перенаправляет запросы в обход нерабочего бэкенда, поэтому компонент,
  который должен пережить его отключение, обязан иметь собственный fallback.

## Антипаттерны {#anti-patterns}

- **Отдельный `MultiBackendProvider` на каждый маршрут.** Теряется совместное использование
  соединений и кэша; переподключение происходит при каждом переходе между маршрутами.
- **Отдельный `AuthenticationClient` для каждого бэкенда** в веерной архитектуре.
  Множество экземпляров, рассинхронизированные токены, выход из системы не
  распространяется на все бэкенды.
- **Шаблон-ловушка «для всего остального».** Здесь нет синтаксиса glob для такого шаблона,
  а роль резервного маршрута уже выполняет `defaultBackend`.
- **Вызов `useService` внутри `MultiBackendProvider` или жёсткое прописывание имён бэкендов в компонентах.** `useService` предназначен только для однобэкендного `<NetronProvider>`; внутри `<MultiBackendProvider>` маршрутизируйте вызовы через `useMultiBackend().client.service<T>(name)` либо выносите имена бэкендов в доменные хуки-обёртки вокруг `useBackendService`.

## Смотрите также {#see-also}

- [netron-react](./react.md) — эквиваленты для одного бэкенда
- [Менеджер аутентификации](./auth.md) — общая аутентификация для нескольких бэкендов
- [Кэширование](./caching.md) — общий кэш для нескольких бэкендов
- [Транспорты](./transports.md) — транспорт для каждого бэкенда
