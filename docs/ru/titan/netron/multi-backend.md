---
sidebar_position: 6
id: "ru/titan/netron/multi-backend"
slug: "/ru/docs/titan/netron/multi-backend"
title: "Мультибэкенд"
description: "Один клиент, множество серверов — пулы, переключение при сбоях и маршрутизация на уровне методов."
locale: "ru"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# Мультибэкенд {#multi-backend}

`MultiBackendClient` — это клиент Netron, распределяющий запросы между несколькими серверами. Он предоставляет тот же интерфейс, что и клиент для одного бэкенда; выбор конкретного бэкенда происходит внутри. Клиент экспортируется из `@omnitron-dev/titan/netron/multi-backend`, а формат его параметров задаётся интерфейсом `MultiBackendClientOptions` в `packages/titan/src/netron/multi-backend/types.ts`.

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

Используйте его, когда у вас есть:

- **Реплики для чтения.** Циклическое распределение (round-robin) операций чтения между репликами; операции записи направляются на основной сервер.
- **Шардированные бэкенды.** Маршрутизация по ключу запроса (идентификатор пользователя, идентификатор арендатора).
- **Резервные узлы для отказоустойчивости (failover).** Исправные бэкенды обслуживают трафик; неисправные исключаются, а затем возвращаются, когда проверки проходят успешно.

## Минимальный пример {#the-minimal-example}

Каждому бэкенду требуются уникальный `id` и `url`:

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Методы управления жизненным циклом и топологией в `MultiBackendClient` включают `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()` и `getBackendStatuses()`. Клиент генерирует события `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` и `'failover'`.

Если вызов завершается ошибкой, а параметр `failover` включён (по умолчанию), клиент повторяет попытку на другом бэкенде (вплоть до `maxFailoverAttempts`, по умолчанию 2).

## Стратегии {#strategies}

Стратегия балансировки нагрузки имеет тип `LoadBalancingStrategy` (`LoadBalancingStrategy` в `types.ts`); она задаётся для маршрута (`router.routes[].strategy`) или через `router.defaultStrategy` (по умолчанию `round-robin`). Маршрутизатор выбирает бэкенд согласно этой стратегии в `ServiceRouter.selectBackend`:

| Стратегия            | Поведение                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Равномерный циклический перебор бэкендов (по умолчанию) |
| `random`             | Случайный выбор бэкенда                                |
| `least-connections`  | Отправка на бэкенд с наименьшим числом активных соединений |
| `weighted`           | Взвешенный случайный выбор с использованием `BackendConfig.weight` (передаётся в `BackendStatus.weight`; если не задан, по умолчанию равен `1`, явное значение `<= 0` отводит трафик с весом `0`, а откат к равномерному случайному выбору происходит только при суммарном весе `<= 0`) |

Эти четыре значения — единственные, которые допускаются типом и логикой диспетчеризации. Стратегий `sticky`, `least-busy` или `primary`, как и перехватчиков `stickyKey`/`sessionAffinity`, не существует. Семантика «основной/резервный» выражается через списки `backends` и `fallback` у маршрута (обработка `backends`/`fallback` маршрута в `ServiceRouter`), а не через имя стратегии.

## Правила маршрутизации на уровне сервисов {#service-level-routing-rules}

Маршрутизация выполняется по **имени сервиса** (с поддержкой подстановочных знаков `*`), а не по методу. Настраивается она в `router.routes`:

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

Маршрут ссылается на **идентификаторы** бэкендов. Если приоритетные серверы из `backends` недоступны, пробуются идентификаторы из `fallback`. Установите `router.localityAware: true` вместе с `router.clientRegion` и параметром `BackendConfig.region` для каждого бэкенда, чтобы отдавать предпочтение локальным бэкендам перед переходом в другие регионы; передавайте `context.backendId` в конкретном вызове, чтобы принудительно направить его на указанный бэкенд. Чтобы разделить операции чтения и записи по методам, вынесите их в отдельные сервисы (например, `orders` и `orders-read`) и настройте маршрутизацию для каждого сервиса.

## Мониторинг работоспособности {#health-monitoring}

Параметры проверки работоспособности (health-check) задаются как **плоские** поля верхнего уровня (`MultiBackendClientOptions` в `types.ts`), а не во вложенном объекте `health`:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Поля `timeoutMs` для отдельной проверки не предусмотрено. Перед выбором маршрутизатор отфильтровывает все бэкенды, у которых статус `health` равен `'unhealthy'` (в `ServiceRouter`, до начала выбора), поэтому неисправные бэкенды выбывают из ротации; пул продолжает их опрашивать, и они возвращаются в работу, как только достигается количество последовательных успешных проверок, заданное в `healthyThreshold`.

## Переключение при сбоях (Failover) {#failover}

`failover` — это **логическое значение** (по умолчанию `true`), а не объект с настройками, а параметр `maxFailoverAttempts` (по умолчанию 2) ограничивает число повторных попыток:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Цикл переключения при сбоях (блок catch в цикле failover класса `MultiBackendClient`) повторяет вызов при **любой** возникшей ошибке — перехватчик классификации `retriableErrors` отсутствует, поэтому блок catch не анализирует ошибку перед повтором. Тем не менее он пропустит кандидата, у которого разомкнут автоматический предохранитель (`isCircuitClosed`). Отдельный вызов может полностью отключить failover с помощью флага уровня запроса `hints.noFailover` (`hints.noFailover`).

Для *изоляции* сбоев настройте **автоматический предохранитель** (circuit breaker, `circuitBreaker` в `types.ts`) — именно он служит настоящим механизмом сброса нагрузки с неисправного бэкенда. Он отслеживает сбои по каждому бэкенду и переходит между состояниями замкнут → разомкнут → полуразомкнут (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

В счёт `threshold` идут только сбои в пределах интервала `window`; более старые истекают. Успешный вызов в полуразомкнутом состоянии замыкает цепь и очищает историю. Таким образом, предохранитель измеряет *частоту* сбоев — три ошибки с интервалом в минуту при окне в 60 секунд никогда не совпадут, и цепь останется замкнутой.

## Модель подключений {#connection-model}

Пул соединений фиксированного размера отсутствует. `BackendPool` хранит по одному `BackendClient` на каждый идентификатор бэкенда (`BackendPool`), а каждый `BackendClient` удерживает не более одного транспорта — один `HttpTransportClient` *или* одно `WebSocketConnection` (`BackendClient`), что определяется полем `transport` у бэкенда. Настройка `pool: { min, max, idleTimeoutMs }` для отдельного бэкенда в действительности не существует.

## Наблюдаемость {#observability}

Отслеживайте задержку каждого вызова и выбранный бэкенд (точная структура метрик зависит от вашего слоя метрик — пример носит иллюстративный характер):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Это полезно для выявления перекоса трафика, медленных бэкендов или незамеченных переключений на резерв.

## Когда не следует использовать MultiBackend {#when-not-to-use-multibackend}

- **Один бэкенд.** Подключение к одному узлу (`netron.connect(url)` → `queryInterface`) проще.
- **Межрегиональная маршрутизация.** Клиент в одном регионе, направляющий запросы в другие регионы, добавляет сетевую задержку, которую региональный балансировщик нагрузки скрывает лучше. Вынесите логику работы с несколькими бэкендами на уровень балансировщика.
- **Сессии с сохранением состояния (stateful).** Соединения WebSocket хранят состояние сессии. Мультибэкенд-клиент может перенаправить запрос в середине сессии, что приведёт к потере состояния. Для сессий с состоянием закрепляйтесь за конкретным бэкендом.

## Антипаттерны {#anti-patterns}

- **Направление всего нагруженного сервиса на один бэкенд.** Маршрут, закрепляющий высоконагруженный сервис за одним идентификатором бэкенда, лишает вас распределения нагрузки. Выделяйте нагруженным сервисам несколько бэкендов со стратегией `round-robin` / `least-connections`.
- **Агрессивное значение `unhealthyThreshold`.** Признание бэкенда неисправным после первого же сбоя делает систему уязвимой к случайным помехам. Тройка (значение по умолчанию) — хорошая отправная точка; для очень нестабильных сетей это значение стоит увеличить.
- **Попытка скрыть ошибки приложения за счёт failover.** Сейчас failover повторяет запрос при любой ошибке, поэтому детерминированная ошибка приложения будет повторно отправлена на каждый бэкенд и всё равно завершится неудачей. Для инфраструктурных сбоев предпочитайте автоматический предохранитель (circuit breaker) и не используйте failover для маскировки ошибок класса 4xx.
