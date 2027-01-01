---
sidebar_position: 6
id: "ru/titan/netron/multi-backend"
slug: "/ru/docs/titan/netron/multi-backend"
title: "Мультибэкенд"
description: "Один клиент, множество серверов — пулы, переключение при отказах и маршрутизация на уровне методов."
locale: "ru"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# Мультибэкенд {#multi-backend}

`MultiBackendClient` — это клиент Netron, который распределяет запросы между несколькими серверами. Он предоставляет тот же интерфейс, что и клиент для одного бэкенда; выбор конкретного бэкенда происходит внутри. Он экспортируется из `@omnitron-dev/titan/netron/multi-backend`, а структура его параметров задаётся интерфейсом `MultiBackendClientOptions` в `packages/titan/src/netron/multi-backend/types.ts`.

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
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

Используйте его, когда у вас есть:

- **Реплики для чтения.** Циклическое распределение (round-robin) операций чтения между репликами; операции записи направляются на основной узел.
- **Шардированные бэкенды.** Маршрутизация по ключу запроса (идентификатор пользователя, идентификатор арендатора).
- **Узлы для переключения при отказах.** Исправные бэкенды обслуживают трафик; неисправные выводятся из ротации и возвращаются обратно после успешного прохождения проверок.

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

Методы управления жизненным циклом и топологией в `MultiBackendClient` включают `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()` и `getBackendStatuses()` (каждый объект `BackendStatus` предоставляет поля `draining` и `inFlight`). Клиент генерирует события `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` и `'failover'`.

По умолчанию каждый вызов (включая вызовы через `client.service<T>()`) выполняет **одну попытку**, даже если `failover` равен `true`. Переключение при отказе срабатывает только тогда, когда `failover: true` **и** конкретный вызов явно включает его с помощью `hints: { idempotent: true }` (без `hints.noFailover: true`), в пределах `maxFailoverAttempts` (по умолчанию 2).

## Стратегии {#strategies}

Стратегия балансировки нагрузки имеет тип `LoadBalancingStrategy` (`LoadBalancingStrategy` в `types.ts`) и задаётся на маршруте (`router.routes[].strategy`) или как `router.defaultStrategy` (по умолчанию `round-robin`). Маршрутизатор выбирает её в методе `ServiceRouter.selectBackend`:

| Стратегия            | Поведение                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Равномерный циклический обход бэкендов (по умолчанию)  |
| `random`             | Случайный выбор бэкенда                                |
| `least-connections`  | Отправка на бэкенд с наименьшим числом активных подключений |
| `weighted`           | Взвешенный случайный выбор с использованием `BackendConfig.weight` (передаётся в `BackendStatus.weight`; если не задано, по умолчанию равно `1`, явное значение `<= 0` прекращает направление трафика с весом `0`, переходя к равномерному случайному выбору только если суммарный вес `<= 0`) |

Эти четыре значения — единственные, которые допускаются типом и диспетчером. Стратегий `sticky`, `least-busy` или `primary`, а также хуков `stickyKey`/`sessionAffinity` не существует. Семантика «основной/резервный» выражается через списки `backends` и `fallback` у маршрута (обработка `backends`/`fallback` маршрута в `ServiceRouter`), а не через имя стратегии.

## Правила маршрутизации на уровне сервисов {#service-level-routing-rules}

Маршрутизация выполняется по **имени сервиса** (с поддержкой подстановочных знаков `*`), а не по методу. Настройка задаётся в `router.routes`:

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

Маршрут указывает на **id** бэкендов. Список `fallback` используется в случае, если бэкенды из `backends` недоступны; если для явно заданного маршрута исчерпаны и основной, и резервный списки, возвращается `null` без перехода к `defaultBackends`. Задайте `router.localityAware: true` вместе с `router.clientRegion` и параметром `BackendConfig.region` для каждого бэкенда, чтобы отдавать предпочтение локальным бэкендам перед переходом между регионами. Передача одного лишь `context.backendId` выражает **предпочтение** в рамках разрешённого списка маршрута; объедините `context.backendId` с `hints: { noFailover: true }`, чтобы строго требовать этот бэкенд (с ошибкой до отправки запроса, если он недоступен). Чтобы разделить операции чтения и записи по методам, предоставьте их как отдельные сервисы (например, `orders` и `orders-read`) и настройте маршрутизацию для каждого сервиса.

## Мониторинг состояния {#health-monitoring}

Параметры проверки состояния — это **плоские** поля верхнего уровня (`MultiBackendClientOptions` в `types.ts`), а не вложенный объект `health`:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Отдельного поля `timeoutMs` для каждой проверки нет. Перед выбором маршрутизатор отфильтровывает любой бэкенд, у которого `health` имеет значение `'unhealthy'` (в `ServiceRouter`, до выбора), поэтому неисправные бэкенды выбывают из ротации; пул продолжает их опрашивать, и они возвращаются в работу, как только достигается порог последовательных успешных проверок `healthyThreshold`.

## Переключение при отказах {#failover}

`failover` — это **логическое значение** (по умолчанию `true`), а не объект настроек, а `maxFailoverAttempts` (по умолчанию 2) ограничивает количество дополнительных попыток:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Переключение при отказах включается индивидуально для каждого вызова и зависит от классификации ошибок.** Любой вызов (включая прокси из `client.service<T>()`) по умолчанию выполняет **одну попытку**. Переключение выполняется только при соблюдении всех условий:

1. На клиенте заданы `failover: true` и `maxFailoverAttempts > 0`.
2. Вызов передаёт `hints: { idempotent: true }` и **не** задаёт `hints.noFailover: true`.
3. Ошибка является повторяемой `TitanError` (`error.isRetryable()`) с `retryDelayFloorMs(error) === 0` — отказы авторизации HTTP `401`/`403` и ответы с ненулевой задержкой `Retry-After` никогда не вызывают переключение, а `401`/`403` или отмена со стороны вызывающего кода (`hints.signal`) не переводят автоматический выключатель в разомкнутое состояние и не увеличивают счётчики сбоев бэкенда.

Вся маршрутизация, слушатели переключения при отказах и попытки используют единый сквозной дедлайн, ограниченный любым родительским дедлайном вызова и значением `min(client.timeout, hints.timeout)` (передайте `hints.signal` для отмены со стороны вызывающего кода). Прямые HTTP `POST`-запросы `/netron/invoke` принудительно используют `redirect: 'error'`.

### Дренирование и анализ сбоев {#draining-and-failure-inspection}

Задайте `draining: true` в `BackendConfig` или вызовите `client.setBackendDraining(backendId, true)`, чтобы исключить бэкенд из новой маршрутизации (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` и прямые вызовы `BackendClient.invoke`), сохраняя активность проверок состояния и позволяя текущим выполняющимся вызовам завершиться (`BackendStatus.draining` и `BackendStatus.inFlight`). Метод `removeBackend(id)` сначала дренирует бэкенд и синхронно очищает состояние маршрутизатора и автоматического выключателя по событию `backendRemoved`.

Чтобы изучить локальные данные об отправке для любого завершившегося ошибкой вызова, передайте ошибку в `getBackendCallFailure(error)` из `@omnitron-dev/titan/netron/multi-backend`:

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

Для *изоляции* сбоев настройте **автоматический выключатель** (circuit breaker, `circuitBreaker` в `types.ts`) — это основной механизм отключения проблемного бэкенда. Он отслеживает сбои по каждому бэкенду и переключает состояния: замкнут → разомкнут → полуразомкнут (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

В счёт `threshold` идут только сбои, произошедшие внутри интервала `window`; более старые сбои устаревают и не учитываются. Успешный вызов в полуразомкнутом состоянии замыкает цепь и очищает историю. Таким образом, выключатель измеряет *частоту* сбоев — три сбоя с интервалом в минуту при окне в 60 с никогда не совпадут, и цепь останется замкнутой.

## Модель подключений {#connection-model}

Фиксированного пула подключений заданного размера нет. `BackendPool` хранит по одному `BackendClient` на каждый идентификатор бэкенда (`BackendPool`), а каждый `BackendClient` удерживает не более одного транспорта — один `HttpTransportClient` *или* один `WebSocketConnection` (`BackendClient`), выбираемый по полю `transport` бэкенда. Параметр уровня бэкенда `pool: { min, max, idleTimeoutMs }` на самом деле не поддерживается.

## Наблюдаемость {#observability}

Отслеживайте задержку каждого вызова и выбранный бэкенд (точная структура метрик зависит от вашего слоя метрик — ниже приведён иллюстративный пример):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Это помогает выявлять неравномерное распределение трафика, медленные бэкенды или незамеченные переключения при отказах.

## Когда не стоит использовать MultiBackend {#when-not-to-use-multibackend}

- **Один бэкенд.** Подключите один узел (`netron.connect(url)` → `queryInterface`) — так проще.
- **Межрегиональная маршрутизация.** Клиент в одном регионе, маршрутизирующий запросы в другие регионы, добавляет задержку кругового обхода, которую лучше скрывает региональный балансировщик нагрузки. Размещайте логику мультибэкенда на уровне балансировщика нагрузки.
- **Сессии с сохранением состояния (stateful).** WebSocket-соединения хранят состояние сессии. Мультибэкенд-клиент может перенаправить запрос в середине сессии, что нарушит состояние. Для сессий с состоянием привязывайтесь к конкретному бэкенду.

## Антипаттерны {#anti-patterns}

- **Маршрутизация всего нагруженного сервиса на один бэкенд.** Маршрут, который привязывает сервис с высоким трафиком к одному идентификатору бэкенда, лишает систему распределения нагрузки. Назначайте нагруженным сервисам несколько бэкендов со стратегией `round-robin` или `least-connections`.
- **Агрессивный порог `unhealthyThreshold`.** Признание бэкенда неисправным после одного сбоя слишком чувствительно к случайным помехам. Тройка (значение по умолчанию) — хороший базовый уровень; увеличивайте его для крайне нестабильных сетей.
- **Установка `hints.idempotent: true` для операций записи с побочными эффектами.** Механизм переключения повторяет только вызовы с пометкой `idempotent: true` и пропускает ответы `401`/`403` и `Retry-After`; используйте `idempotent: true` строго для чтения или операций записи с ключами идемпотентности и проверяйте `getBackendCallFailure(error)` при `outcome === 'unknown'` перед повторной попыткой мутации.
