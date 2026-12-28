---
sidebar_position: 8
id: "ru/frontend/netron/multi-backend"
slug: "/ru/docs/frontend/netron/multi-backend"
title: "Мультибэкенд"
description: "Один фронтенд, множество серверов Netron — маршрутизация, хуки, компоненты."
locale: "ru"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# Мультибэкенд {#multi-backend}

Когда приложение взаимодействует с несколькими бэкендами Netron — что типично для архитектуры fan-out — создайте единый клиент для всех них и передайте его в `MultiBackendProvider`.

Из устройства этого клиента следуют две особенности, о которых стоит знать до разбора примеров. Бэкенды располагаются за **единым `baseUrl` и разделяются по пути** — это шлюз с путями `/auth`, `/media`, `/streams`, а не отдельный клиент для каждого имени хоста. Кроме того, провайдер не создаёт клиент сам: он принимает уже готовый экземпляр, благодаря чему тот же самый клиент можно использовать вне React (в воркере, при SSR-рендеринге, в тестах) без повторной конфигурации.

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

Строковый шаблон сопоставляется по **префиксу**, а не как glob — подробнее см. в разделе [Шаблоны маршрутизации](#routing-patterns). Вызов, не подошедший ни под одно правило, направляется в `defaultBackend` и не выбрасывает исключение.

## Бэкенд по умолчанию {#default-backend}

`defaultBackend` — это точка назначения для всех немаршрутизированных вызовов. На практике этот параметр обязателен: без него используется первый бэкенд из конфигурации, из-за чего резервный маршрут начинает зависеть от порядка ключей.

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

Всё, что не попало под правила, направляется в `defaultBackend`. Это удобно, когда большинство сервисов находятся на одном бэкенде, а несколько вынесены отдельно.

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

`useBackendService(backend, service)` явно обращается к указанному бэкенду, минуя сопоставление шаблонов маршрутизатора. Если в `useBackend` или `useBackendService` передано `autoConnect: true`, автоматическое подключение останавливается, как только для этого бэкенда зафиксирована ошибка отказа в соединении (`backendState?.error`), что предотвращает бесконечные циклы переподключения; для повторной попытки после отказа вызовите `connect()` явно.

## Маршрутизируемый `useService` {#routed-useservice}

При использовании маршрутизируемой формы маршрутизатор определяет нужный бэкенд по имени сервиса:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Рекомендуется использовать именно форму с маршрутизацией — компонентам не нужно знать, на каком бэкенде расположен сервис; контрактом выступает конфигурация маршрутизации.

## Хуки для отдельных бэкендов {#per-backend-hooks}

| Хук | Назначение |
| ---- | ------- |
| `useBackend(name)` | Получить типизированный клиент бэкенда по имени |
| `useBackendConnectionState(name)` | Состояние подключения конкретного бэкенда |
| `useBackendService(backend, service)` | Типизированный сервис с конкретного бэкенда |
| `useBackendQuery(backend, query)` | Запрос (query) к конкретному бэкенду |
| `useBackendMutation(backend, mutation)` | Мутация (mutation) на конкретном бэкенде |
| `useAllBackendsConnected()` | Возвращает `true`, только если подключены все бэкенды |
| `useAnyBackendConnected()` | Возвращает `true`, если подключён хотя бы один бэкенд |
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

Используйте `RequireAllBackends` или `RequireAnyBackend`, чтобы проверять все бэкенды в провайдере. Для проверки конкретного подмножества передайте `backends` и `requireAll` в `MultiBackendConnectionAware`. При передаче резервного компонента для отключённого состояния дочерние элементы будут отрендерены, как только выполнится выбранное условие.

## Аутентификация для отдельных бэкендов {#per-backend-auth}

Поле `auth` бэкенда принимает уже созданный вами экземпляр `AuthenticationClient` либо объект `AuthOptions`, по которому клиент создаст его сам:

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

Чтобы бэкенд работал без аутентификации, достаточно не указывать `auth`; значения `auth: false` не существует.

Используйте общий `AuthenticationClient` для нескольких бэкендов только тогда, когда они принимают одни и те же учётные данные. Для разных учётных записей назначайте отдельные клиенты. В этом примере токен хранится в памяти. Если приложению требуется сохранение токена в браузере, передайте явный адаптер `LocalTokenStorage`.

## Проверки состояния (health checks) {#health-checks}

`BackendPool` — слой под клиентом — может периодически опрашивать свои бэкенды: за это отвечают параметры `enableHealthChecks` (по умолчанию выключен) и `healthCheckInterval` (30 с). Это даёт **наблюдаемость, а не переключение трафика**.

Ничто внутри библиотеки не читает полученный флаг: `invoke(backend, service, method)` принимает имя бэкенда от вызывающего кода, поэтому результаты проверки состояния не влияют на выбор маршрута. Единственные потребители этих данных — публичные методы `getHealthyBackends()` и `getUnhealthyBackends()`, которые полезны для индикатора статуса и служат основой для самостоятельной реализации отказоустойчивости (failover).

Таким образом, здесь нет ни карты `failover`, ни политики `onUnhealthy`, ни очереди запросов. Вызов к недоступному бэкенду завершается ошибкой так же, как и любой другой вызов.

:::note{title="На сервере этот параметр означает совсем другое"}
Мультибэкенд в `@omnitron-dev/titan` действительно маршрутизирует запросы на основе проверок состояния: он пропускает бэкенды, помеченные как неработоспособные, и оснащён механизмом circuit breaker. Название параметра одно, пакета в монорепозитории два, и именно в браузерном пакете этот флаг не принимает никаких решений.
:::

## Общий кэш {#shared-cache}

Движок запросов провайдера владеет единым экземпляром `QueryCache`, общим для всех бэкендов и ограниченным параметром `cacheOptions` (`MultiBackendQueryEngineConfig`, расширяющим `QueryLimits` со значениями по умолчанию `maxConcurrent = 16` и `maxQueued = 256`). Записи в кэше различаются по ключам — включайте имя бэкенда в ключ (например, `['auth', 'users', 'getUser', 'u_42']`), если одно и то же имя сервиса используется более чем на одном бэкенде.

`MultiBackendProvider` подписывается на `client.onQueryScopeChange` (отслеживая настроенные экземпляры `AuthenticationClient` и изменения конфигурации бэкендов), а также принимает явный проп `cacheScope?: string | number` для разграничения на уровне приложения (например, арендатор, организация или ревизия прав доступа — никогда не передавайте сюда токены). При изменении области аутентификации или `cacheScope` провайдер создаёт новый `MultiBackendQueryEngine`, не разрывая и не переоткрывая транспортные соединения (`pendingConnections` и владение транспортом остаются жёстко привязанными к `client`).

Межбэкендная инвалидация — объединённый клиент выполняет инвалидацию по общему кэшу:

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

Чтобы обратиться к бэкенду по имени, а не через маршрутизацию, вызовите `client.backend('media')` — метод вернёт соответствующий `BackendClient`. Находящийся ниже слой `BackendPool` представляет собой исключительно реестр (`get(name)`, `connect(name)`, `connectAll()`) без собственной логики маршрутизации.

`MultiBackendProvider` принимает этот же клиент: вся маршрутизация живёт внутри клиента, а провайдер лишь добавляет связующий слой подписок React. Именно благодаря такому разделению описанный выше клиент без каких-либо изменений работает в воркере или при SSR.

## Шаблоны маршрутизации {#routing-patterns}

Это не glob-выражения. Строковый шаблон срабатывает по **префиксу** (или точному совпадению); для всего более выразительного используется `RegExp`. Шаблоны проверяются в порядке их расположения в массиве, и побеждает первое совпадение — длина шаблона роли не играет.

| Шаблон | Совпадает | Не совпадает |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | точно это имя и всё, что начинается с него | — |

Строки `'users.*'`, `'*.public'` и `'**'` здесь являются обычными строками: символ `*` не имеет особого смысла, поэтому `'users.*'` совпадёт только с сервисом, имя которого буквально начинается с `users.*`. Для «всего остального» задайте `defaultBackend` — это резервный вариант, который срабатывает всякий раз, когда не подошло ни явное сопоставление, ни один из шаблонов.

Порядок разрешения: `routing.services` (точное совпадение, побеждает безусловно) → `routing.patterns` (по порядку) → `defaultBackend`.

Функциональной формы нет: `routing` принимает только `services` и `patterns`, а `RegExp` служит запасным вариантом для случаев, которые нельзя выразить префиксом.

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

`@omnitron-dev/prism/netron` реэкспортирует `MultiBackendProvider` напрямую из `@omnitron-dev/netron-react` (вместе с `createMultiBackendClient`, `QueryCapacityError`, `QueryLimits` и хуками Netron), предоставляя единую точку импорта наряду с UI-компонентами и защитниками аутентификации Prism:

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

Это прямой реэкспорт, поведение которого полностью идентично `MultiBackendProvider` из `@omnitron-dev/netron-react`; для темизации и настроек Prism смонтируйте `<PrismProvider>` отдельно.

## Лучшие практики {#best-practices}

- **Один `MultiBackendProvider` на приложение**, смонтированный в корне.
- **Конфигурация маршрутизации — это контракт.** Компоненты не должны знать, к какому бэкенду они обращаются.
- **Проводите границы бэкендов по логическим областям.** Не разделяйте их произвольно — выносите в отдельный бэкенд только тогда, когда действительно различаются масштабирование, зона ответственности или жизненный цикл.
- **Общий `AuthenticationClient`** для всех бэкендов в архитектурах fan-out.
- **`RequireBackendConnection`** для маршрутов, которым требуется доступность конкретного бэкенда — предсказуемый быстрый отказ (fail-fast UX) лучше, чем загадочное бесконечное состояние загрузки.
- **Обрабатывайте недоступность бэкенда там, где вы можете на неё повлиять.** Клиент не перенаправляет запросы с неработоспособного бэкенда, поэтому компонент, который должен продолжать работу при его отказе, обязан иметь собственный резервный сценарий.

## Антипаттерны {#anti-patterns}

- **Отдельный `MultiBackendProvider` на каждый маршрут.** Теряется совместное использование соединений и кэш; при каждом переходе между маршрутами происходит переподключение.
- **Отдельный `AuthenticationClient` на каждый бэкенд** в архитектуре fan-out. Множество экземпляров, рассинхронизированные токены, выход из системы не распространяется на остальные бэкенды.
- **Универсальный шаблон перехвата (catch-all).** Здесь нет glob-синтаксиса для его записи, а в качестве резервного маршрута уже выступает `defaultBackend`.
- **Жёсткое указание имён бэкендов в компонентах.** Используйте маршрутизируемый `useService`, чтобы компоненты оставались независимыми от транспорта.

## См. также {#see-also}

- [netron-react](./react.md) — аналоги для одного бэкенда
- [Менеджер аутентификации](./auth.md) — общая аутентификация для нескольких бэкендов
- [Кэширование](./caching.md) — общий кэш для нескольких бэкендов
- [Транспорты](./transports.md) — настройка транспорта для каждого бэкенда
