---
sidebar_position: 6
id: "ru/titan/netron/multi-backend"
slug: "/ru/docs/titan/netron/multi-backend"
title: "Мультибэкенд"
description: "Один клиент, множество серверов — пулы, переключение при сбоях, маршрутизация на уровне методов."
locale: "ru"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Мультибэкенд {#multi-backend}

`MultiBackendClient` — это клиент Netron, который распределяет запросы между несколькими серверами. Он предоставляет тот же интерфейс, что и клиент для одного бэкенда; выбор конкретного бэкенда выполняется внутри. Клиент экспортируется из `@omnitron-dev/titan/netron/multi-backend`, а структура его параметров определяется интерфейсом `MultiBackendClientOptions` в `packages/titan/src/netron/multi-backend/types.ts`.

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

- **Реплики для чтения.** Циклически распределяйте запросы на чтение между репликами по алгоритму round-robin; запросы на запись направляйте на основной сервер.
- **Шардированные бэкенды.** Выполняйте маршрутизацию по ключу запроса (идентификатору пользователя или тенанта).
- **Резервные узлы для переключения при сбоях.** Исправные бэкенды обслуживают трафик; неисправные выводятся из ротации и возвращаются в неё, когда проверки снова проходят успешно.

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Если вызов завершается ошибкой и параметр `failover` включён (по умолчанию), клиент повторяет попытку на другом бэкенде (вплоть до `maxFailoverAttempts`, по умолчанию 2).

## Стратегии {#strategies}

Стратегия балансировки нагрузки задаётся типом `LoadBalancingStrategy` (`LoadBalancingStrategy` в `types.ts`) на уровне маршрута (`router.routes[].strategy`) или как `router.defaultStrategy` (по умолчанию `round-robin`). Маршрутизатор выбирает бэкенд по этой стратегии в `ServiceRouter.selectBackend`:

| Стратегия            | Поведение                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Равномерный циклический перебор бэкендов (по умолчанию) |
| `random`             | Выбор случайного бэкенда                               |
| `least-connections`  | Отправка запроса на бэкенд с наименьшим числом активных соединений |
| `weighted`           | Предназначена для взвешенного выбора по `BackendConfig.weight`, но **в настоящее время переключается на случайный выбор** — `selectWeighted` делегирует выполнение `selectRandom` (`selectWeighted`), поскольку поле `weight` не передаётся в статус конкретного бэкенда, из которого выполняется выбор |

Эти четыре значения — единственные, которые допускают тип и логика диспетчеризации. Стратегий `sticky`, `least-busy` и `primary` не существует, как и хуков `stickyKey`/`sessionAffinity`. Семантика «основной/резервный» выражается через списки `backends` и `fallback` маршрута (обработка `backends`/`fallback` в `ServiceRouter`), а не через имя стратегии.

## Правила маршрутизации на уровне сервисов {#service-level-routing-rules}

Маршрутизация выполняется по **имени сервиса** (с поддержкой подстановочного знака `*`), а не по методу. Настройка задаётся в `router.routes`:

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

Маршрут указывает на **идентификаторы** бэкендов. Идентификаторы из `fallback` задействуются, если основные `backends` недоступны. Чтобы разделить операции чтения и записи по методам, вынесите их в отдельные сервисы (например, `orders` и `orders-read`) и настройте маршрутизацию для каждого сервиса.

## Мониторинг состояния {#health-monitoring}

Параметры проверки состояния задаются как **плоские** поля верхнего уровня (`MultiBackendClientOptions` в `types.ts`), а не как вложенный объект `health`:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Отдельного поля `timeoutMs` для каждой проверки не существует. Маршрутизатор отфильтровывает любой бэкенд, у которого `health` имеет значение `'unhealthy'`, до начала выбора (в `ServiceRouter`, перед выбором), поэтому неисправные бэкенды исключаются из ротации; пул продолжает опрашивать их, и они возвращаются в работу, как только будет достигнуто `healthyThreshold` успешных проверок подряд.

## Переключение при сбоях {#failover}

`failover` — это **булев флаг** (по умолчанию `true`), а не объект параметров, а `maxFailoverAttempts` (по умолчанию 2) ограничивает число повторных попыток:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Цикл переключения при сбоях (перехват ошибок в цикле переключения `MultiBackendClient`) повторяет запрос при **любой** выброшенной ошибке — хука-классификатора `retriableErrors` нет, поэтому блок перехвата не анализирует ошибку перед повтором. Тем не менее он пропускает кандидата, чей автоматический выключатель открыт (`isCircuitClosed`). Отдельный вызов может полностью отключить переключение при сбоях с помощью параметра запроса `hints.noFailover` (`hints.noFailover`).

Для *изоляции* сбоев настройте **автоматический выключатель** (`circuitBreaker` в `types.ts`) — именно этот механизм реально отвечает за исключение проблемного бэкенда. Он отслеживает сбои по каждому бэкенду и переходит между состояниями «закрыт» → «открыт» → «полуоткрыт» (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

В счётчик `threshold` попадают только сбои в пределах окна `window`; более старые сбои устаревают и отбрасываются. Успешный запрос в полуоткрытом состоянии закрывает цепь и очищает историю. Таким образом, выключатель измеряет *частоту* сбоев: три ошибки с интервалом в минуту при окне 60 секунд никогда не совпадут в одном окне, и цепь останется закрытой.

## Модель соединений {#connection-model}

Пула соединений фиксированного размера здесь нет. `BackendPool` хранит по одному `BackendClient` на каждый идентификатор бэкенда (`BackendPool`), а каждый `BackendClient` удерживает не более одного транспорта — либо один `HttpTransportClient`, *либо* одно соединение `WebSocketConnection` (`BackendClient`), что определяется полем `transport` бэкенда. Параметра уровня бэкенда `pool: { min, max, idleTimeoutMs }` не существует.

## Наблюдаемость {#observability}

Отслеживайте задержку каждого вызова и выбранный бэкенд (точная схема метрик зависит от вашего слоя метрик — пример носит иллюстративный характер):

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Это помогает выявлять неравномерное распределение трафика, медленные бэкенды и незамеченные переключения при сбоях.

## Когда не стоит использовать MultiBackend {#when-not-to-use-multibackend}

- **Один бэкенд.** Подключайтесь к одному узлу (`netron.connect(url)` → `queryInterface`) — это проще.
- **Межрегиональная маршрутизация.** Клиент в одном регионе, маршрутизирующий запросы в другие регионы, добавляет сетевую задержку на запрос и ответ, которую региональный балансировщик нагрузки скрывает эффективнее. Вынесите логику работы с несколькими бэкендами на уровень балансировщика нагрузки.
- **Сессии с состоянием.** WebSocket-соединения хранят состояние сессии. Мультибэкенд-клиент может перенаправить запрос посреди сессии, что нарушит состояние. Для сессий с состоянием закрепляйтесь за конкретным бэкендом.

## Антипаттерны {#anti-patterns}

- **Направление всего горячего сервиса на один бэкенд.** Маршрут, закрепляющий высоконагруженный сервис за единственным идентификатором бэкенда, лишает вас распределения нагрузки. Назначайте нагруженным сервисам несколько бэкендов со стратегией `round-robin` / `least-connections`.
- **Слишком агрессивный `unhealthyThreshold`.** Помечать бэкенд как неисправный после одного сбоя неустойчиво к случайным помехам. Значение 3 (по умолчанию) — хорошая отправная точка; увеличьте его для очень нестабильных сетей.
- **Попытка скрывать ошибки приложения за переключением при сбоях.** В настоящее время переключение повторяет запрос при любой ошибке, поэтому детерминированная ошибка приложения будет повторяться на каждом бэкенде и всё равно завершится неудачей. Используйте автоматический выключатель для инфраструктурных сбоев и не полагайтесь на переключение при сбоях, чтобы маскировать ошибки класса 4xx.
