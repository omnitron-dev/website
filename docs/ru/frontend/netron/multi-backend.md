---
sidebar_position: 8
id: "ru/frontend/netron/multi-backend"
slug: "/ru/docs/frontend/netron/multi-backend"
title: "Несколько бэкендов"
description: "Один фронтенд, множество серверов Netron — маршрутизация, хуки, компоненты."
locale: "ru"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# Несколько бэкендов {#multi-backend}

Когда приложение общается сразу с несколькими бэкендами Netron — что типично для архитектуры fan-out — создайте единый клиент для всех них и передайте его в `MultiBackendProvider`.

Из структуры этого клиента следуют две особенности, о которых стоит знать перед переходом к примерам. Бэкенды располагаются за **одним `baseUrl` и разделяются по пути** — это шлюз с префиксами `/auth`, `/media`, `/streams`, а не отдельный клиент для каждого имени хоста. Кроме того, провайдер не создаёт клиент сам, а принимает уже созданный вами экземпляр, благодаря чему тот же клиент можно использовать вне React (в воркере, при проходе SSR или в тестах) без повторной настройки.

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

Строковый шаблон сопоставляется по **префиксу**, а не как glob — см. [Шаблоны маршрутизации](#routing-patterns). Вызов, не подошедший ни под одно правило, отправляется в `defaultBackend`; исключение не выбрасывается.

## Бэкенд по умолчанию {#default-backend}

В `defaultBackend` попадает всё, для чего не задан маршрут; на практике этот параметр обязателен — без него используется первый бэкенд в конфигурации, из-за чего резервный выбор начинает зависеть от порядка ключей.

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

`useBackendService(backend, service)` обращается к бэкенду напрямую, в обход сопоставления шаблонов маршрутизатора. Если в `useBackend` или `useBackendService` передано `autoConnect: true`, автоматическое подключение останавливается, когда для этого бэкенда уже зафиксирована ошибка отказа в подключении (`backendState?.error`), что предотвращает бесконечные циклы переподключения; для повторной попытки после отказа вызовите `connect()` явно.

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
| ---- | ------- |
| `useBackend(name)` | Получить типизированный клиент бэкенда по имени |
| `useBackendConnectionState(name)` | Состояние подключения конкретного бэкенда |
| `useBackendService(backend, service)` | Типизированный сервис с конкретного бэкенда |
| `useBackendQuery(backend, query)` | Запрос к конкретному бэкенду |
| `useBackendMutation(backend, mutation)` | Мутация на конкретном бэкенде |
| `useAllBackendsConnected()` | Истинно тогда и только тогда, когда подключены все бэкенды |
| `useAnyBackendConnected()` | Истинно тогда и только тогда, когда подключён хотя бы один бэкенд |
| `useMultiBackendContext()` / `useMultiBackend()` | Полное значение контекста (для продвинутых сценариев; `useMultiBackend` — псевдоним; также экспортируются безопасные nullable-варианты `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` и сырые контексты `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Состояния подключения всех бэкендов |

(`@omnitron-dev/netron-react/hooks` также экспортирует псевдонимы хуков для контекста по умолчанию: `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` и `useServiceDefault`.)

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

Используйте `RequireAllBackends` или `RequireAnyBackend`, чтобы проверять все бэкенды в провайдере. Для проверки именованного подмножества передайте `backends` и `requireAll` в `MultiBackendConnectionAware`. Если вы передали запасной UI для отсутствующего подключения, дочерние элементы отрисуются после выполнения выбранного условия.

## Аутентификация для отдельных бэкендов {#per-backend-auth}

Поле `auth` в конфигурации бэкенда принимает уже созданный вами экземпляр `AuthenticationClient` либо объект `AuthOptions`, по которому клиент создаст его сам:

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

Чтобы бэкенд работал без аутентификации, просто не указывайте `auth`; значения `auth: false` не существует.

Разделяйте один `AuthenticationClient` между бэкендами только в том случае, если они принимают одни и те же учётные данные. Для разных учётных записей назначайте отдельные клиенты. В примере токен хранится в памяти. Если приложению требуется сохранение в браузере, используйте явный адаптер `LocalTokenStorage`.

## Проверки состояния {#health-checks}

`BackendPool` — уровень под клиентом — может опрашивать свои бэкенды с помощью параметров `enableHealthChecks` (по умолчанию выключено) и `healthCheckInterval` (30 с). Это даёт **наблюдаемость, а не переключение**.

Внутри библиотеки никто не считывает полученный флаг: `invoke(backend, service, method)` берёт имя бэкенда у вызывающей стороны, поэтому результат проверки состояния не влияет ни на какие решения маршрутизации. Единственные потребители — публичные методы `getHealthyBackends()` / `getUnhealthyBackends()`, которые полезны для индикатора статуса и как основа, если вы хотите реализовать отказоустойчивость самостоятельно.

Поэтому здесь нет карты `failover`, политики `onUnhealthy` и очереди запросов. Вызов к недоступному бэкенду завершается ошибкой, как и любой другой вызов.

:::note{title="Тот же параметр на сервере означает другое"}
Реализация для нескольких бэкендов в `@omnitron-dev/titan` действительно маршрутизирует запросы с учётом состояния — она пропускает бэкенды, отмеченные как неработоспособные, и оснащена автоматическим выключателем (circuit breaker). Одно имя параметра, два пакета в одном монорепозитории, и именно в браузерном пакете он ничего не решает.
:::

## Общий кэш {#shared-cache}

Движок запросов провайдера владеет единым `QueryCache`, общим для всех бэкендов и ограниченным параметром `cacheOptions` (`MultiBackendQueryEngineConfig`, расширяющим `QueryLimits` со значениями по умолчанию `maxConcurrent` `16` и `maxQueued` `256`). Записи различаются по ключам кэша — включайте имя бэкенда в ключ (например, `['auth', 'users', 'getUser', 'u_42']`), если сервис с одним и тем же именем присутствует более чем на одном бэкенде.

`MultiBackendProvider` подписывается на `client.onQueryScopeChange` (отслеживая настроенные экземпляры `AuthenticationClient` и изменения конфигурации бэкендов), а также принимает явный проп `cacheScope?: string | number` для границ уровня приложения (таких как тенант, организация или ревизия прав доступа — никогда не передавайте сюда токены). При изменении области аутентификации или `cacheScope` провайдер создаёт новый `MultiBackendQueryEngine`, не разрывая и не переоткрывая транспортные соединения (`pendingConnections` и владение транспортом остаются строго привязанными к `client`).

Межбэкендовая инвалидация — связанный клиент выполняет инвалидацию по общему кэшу:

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

Чтобы обратиться к бэкенду по имени, а не через маршрутизацию, вызовите `client.backend('media')` — метод вернёт соответствующий `BackendClient`. Импорт `createMultiBackendClient` / `MultiBackendClient` из `@omnitron-dev/netron-browser/client/multi-backend` (или `BackendClient` из `@omnitron-dev/netron-browser/client/backend`) откладывает загрузку транспорта, поэтому при первом вызове `connect()` / `invoke()` динамически импортируется только настроенный клиентский модуль HTTP или WebSocket; параллельная инициализация разделяется между вызывающими сторонами, а незавершённые импорты отменяются (`DOMException('Backend disconnected', 'AbortError')`), если раньше выполнится `disconnect()` или `destroy()`. Идентичность конструкторов сохраняется при импорте из корня пакета, `/client`, `/client/backend` и `/client/multi-backend`. Нижележащий слой `BackendPool` представляет собой только реестр: `get(name)`, `connect(name)`, `connectAll()`, без собственной маршрутизации.

`MultiBackendProvider` принимает этот же клиент — маршрутизация живёт внутри клиента, а провайдер лишь добавляет связующий слой подписок для React. Именно благодаря такому разделению показанный выше клиент без изменений работает в воркере или при проходе SSR.

## Шаблоны маршрутизации {#routing-patterns}

Это не glob. Строковый шаблон сопоставляется по **префиксу** (или по точному совпадению); для всего более выразительного используется `RegExp`. Шаблоны проверяются в порядке следования в массиве, и срабатывает первое совпадение — длина шаблона роли не играет.

| Шаблон | Совпадает с | Не совпадает с |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | это имя целиком и всё, что начинается с него | — |

Строки `'users.*'`, `'*.public'` и `'**'` здесь обычные литералы: символ `*` не имеет специального смысла, поэтому `'users.*'` совпадёт только с сервисом, имя которого буквально начинается с `users.*…`. Для правила «всё остальное» задайте `defaultBackend` — это резервный вариант, который срабатывает всякий раз, когда не подошло ни явное сопоставление, ни один из шаблонов.

Порядок разрешения: `routing.services` (точное совпадение, побеждает безусловно) → `routing.patterns` (по порядку) → `defaultBackend`.

Функциональной формы нет: `routing` принимает `services` и `patterns`, а для всего, что нельзя выразить префиксом, предусмотрен шаблон `RegExp`.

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

`@omnitron-dev/prism/netron` напрямую реэкспортирует `MultiBackendProvider` из `@omnitron-dev/netron-react` (вместе с `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` и хуками Netron), предоставляя единую точку импорта рядом с компонентами интерфейса и защитниками аутентификации Prism:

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

Это прямой реэкспорт с поведением, полностью идентичным `MultiBackendProvider` из `@omnitron-dev/netron-react` — для тем оформления и настроек Prism отдельно смонтируйте `<PrismProvider>`.

## Рекомендации {#best-practices}

- **Один `MultiBackendProvider` на приложение**, смонтированный в корне.
- **Конфигурация маршрутизации — это контракт.** Компоненты не должны знать, к какому бэкенду они обращаются.
- **Согласуйте границы бэкендов с логическими доменами.** Не разделяйте их произвольно; выделяйте отдельный бэкенд тогда, когда масштабирование, зона ответственности или жизненный цикл действительно отличаются.
- **Общий `AuthenticationClient`** для всех бэкендов в архитектурах fan-out.
- **`RequireBackendConnection`** для маршрутов, которым требуется доступность конкретного бэкенда — быстрый отказ (fail-fast) в интерфейсе лучше непонятного состояния загрузки.
- **Обрабатывайте недоступность бэкенда там, где можете на неё повлиять.** Клиент не перенаправляет запросы с неработоспособного бэкенда, поэтому компонент, который должен продолжать работу при отказе одного из них, обязан иметь собственный запасной сценарий.

## Антипаттерны {#anti-patterns}

- **`MultiBackendProvider` на каждый маршрут.** Теряется совместное использование подключений и кэш; при каждом переходе между маршрутами происходит переподключение.
- **Отдельный `AuthenticationClient` на каждый бэкенд** в архитектуре fan-out. Это приводит к множеству экземпляров, рассинхронизации токенов и тому, что выход из системы не распространяется на остальные бэкенды.
- **Универсальный перехватывающий шаблон.** Здесь нет glob-выражений для его записи, а роль резервного маршрута уже выполняет `defaultBackend`.
- **Жёсткое указание имён бэкендов в компонентах.** Используйте маршрутизируемый `useService`, чтобы компоненты оставались независимыми от транспорта.

## Смотрите также {#see-also}

- [netron-react](./react.md) — аналоги для работы с одним бэкендом
- [Менеджер аутентификации](./auth.md) — общая аутентификация для нескольких бэкендов
- [Кэширование](./caching.md) — общий кэш для нескольких бэкендов
- [Транспорты](./transports.md) — транспорт для каждого бэкенда
