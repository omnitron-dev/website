---
sidebar_position: 6
id: "ru/titan/netron/multi-backend"
slug: "/ru/docs/titan/netron/multi-backend"
title: "Мультибэкенд"
description: "Один клиент, множество серверов — пулы, отказоустойчивое переключение и маршрутизация на уровне методов."
locale: "ru"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# Мультибэкенд {#multi-backend}

`MultiBackendClient` — это клиент Netron, который распределяет запросы между несколькими
серверами. Он предоставляет тот же интерфейс, что и клиент с одним бэкендом; выбор
бэкенда выполняется внутри. Клиент экспортируется из
`@omnitron-dev/titan/netron/multi-backend`, а структура его параметров задаётся
интерфейсом `MultiBackendClientOptions` в файле
`packages/titan/src/netron/multi-backend/types.ts`.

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

- **Реплики для чтения.** Циклический перебор реплик для операций чтения; запись направляется
  на основной сервер.
- **Шардированные бэкенды.** Маршрутизация по ключу запроса (идентификатору пользователя, идентификатору тенанта).
- **Резервные узлы для отказоустойчивости.** Работоспособные бэкенды обслуживают трафик; неработоспособные
  выводятся из работы, а затем возвращаются после успешного прохождения проверок.

## Минимальный пример {#the-minimal-example}

Каждому бэкенду необходимы уникальный `id` и `url`:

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

Методы управления жизненным циклом и топологией в `MultiBackendClient` включают `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`,
`getMetrics()` и `getBackendStatuses()` (каждый объект `BackendStatus` содержит поля `draining`
и `inFlight`). Клиент генерирует события `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` и
`'failover'`.

По умолчанию каждый вызов (включая вызовы через `client.service<T>()`) выполняет
**одну попытку**, даже если для `failover` установлено значение `true`. Переключение при сбое срабатывает только тогда, когда
`failover: true` **и** для конкретного вызова явно передана подсказка `hints: { idempotent: true }`
(без `hints.noFailover: true`), в пределах `maxFailoverAttempts` (по умолчанию 2).

## Стратегии балансировки {#strategies}

Стратегия балансировки нагрузки задаётся типом `LoadBalancingStrategy` (`LoadBalancingStrategy` в `types.ts`)
на уровне маршрута (`router.routes[].strategy`) или через
`router.defaultStrategy` (по умолчанию `round-robin`). Маршрутизатор выбирает её
в `ServiceRouter.selectBackend`:

| Стратегия            | Поведение                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Равномерный циклический перебор бэкендов (по умолчанию) |
| `random`             | Случайный выбор бэкенда                                |
| `least-connections`  | Отправка запроса бэкенду с наименьшим числом активных соединений |
| `weighted`           | Взвешенный случайный выбор с использованием `BackendConfig.weight` (передаётся в `BackendStatus.weight`; если не задано, по умолчанию равно `1`; явное значение `<= 0` отводит трафик с весом `0`, возвращаясь к равномерному случайному выбору только при суммарном весе `<= 0`) |

Эти четыре значения — единственные, которые допускаются типом и логикой диспетчеризации. Здесь
нет стратегий `sticky`, `least-busy` или `primary`, а также перехватчика
`stickyKey`/`sessionAffinity`. Семантика «основной/резервный» выражается
через списки `backends` и `fallback` у маршрута
(обработка `backends`/`fallback` маршрута в `ServiceRouter`), а не через имя стратегии.

## Правила маршрутизации на уровне сервисов {#service-level-routing-rules}

Маршрутизация сопоставляется по **имени сервиса** (с поддержкой подстановочных знаков `*`), а не по
методу. Настройка выполняется в `router.routes`:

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

Маршрут указывает на **идентификаторы** (`id`) бэкендов. Если основные узлы из `backends`
недоступны, задействуется резервный список `fallback`; при исчерпании и основного, и резервного
списков явного маршрута возвращается `null` вместо отката к `defaultBackends`.
Укажите `router.localityAware: true` вместе с `router.clientRegion` и параметром
`BackendConfig.region` для каждого бэкенда, чтобы отдавать приоритет локальным бэкендам до переключения
в другие регионы. Передача одного лишь `context.backendId` задаёт **предпочтение** в рамках
списка разрешённых бэкендов маршрута; чтобы строго потребовать конкретный бэкенд (с ошибкой до отправки
при его недоступности), комбинируйте `context.backendId` с `hints: { noFailover: true }`. Чтобы разделить операции
чтения и записи по методам, вынесите их в отдельные сервисы (например, `orders` и
`orders-read`) и настройте маршрутизацию для каждого сервиса.

## Мониторинг состояния {#health-monitoring}

Параметры проверки состояния — это **плоские** поля верхнего уровня (`MultiBackendClientOptions` в `types.ts`),
а не вложенный объект `health`:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Отдельного поля `timeoutMs` для каждой проверки нет. Перед выбором маршрутизатор отфильтровывает любой
бэкенд, у которого `health` равен `'unhealthy'`
(в `ServiceRouter`, перед выбором), поэтому неработоспособные бэкенды исключаются из
ротации; пул продолжает их опрашивать, и они возвращаются в строй, как только
набирается `healthyThreshold` успешных проверок подряд.

## Отказоустойчивое переключение {#failover}

`failover` — это **логическое значение** (по умолчанию `true`), а не объект настроек,
а `maxFailoverAttempts` (по умолчанию 2) ограничивает количество дополнительных попыток:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Отказоустойчивое переключение включается для каждого вызова отдельно и зависит от классификации ошибок.** Каждый вызов (включая
прокси из `client.service<T>()`) **по умолчанию выполняет одну попытку**. Переключение
происходит только при соблюдении следующих условий:

1. В настройках клиента заданы `failover: true` и `maxFailoverAttempts > 0`.
2. Вызов передаёт `hints: { idempotent: true }` и **не** задаёт `hints.noFailover: true`.
3. Сбой представляет собой повторяемую ошибку `TitanError` (`error.isRetryable()`) с `retryDelayFloorMs(error) === 0` — отказы авторизации HTTP `401`/`403` и ответы с ненулевой задержкой `Retry-After` никогда не вызывают переключение, а `401`/`403` или отмена со стороны вызывающего кода (`hints.signal`) не переводят автоматический выключатель в разомкнутое состояние и не увеличивают счётчики сбоев бэкенда.

Вся маршрутизация, слушатели переключения и попытки ограничены одним сквозным крайним сроком,
определяемым любым родительским сроком вызова и `min(client.timeout, hints.timeout)`
(для отмены со стороны вызывающего кода передайте `hints.signal`). Прямые HTTP POST-запросы `/netron/invoke`
принудительно используют `redirect: 'error'`.

### Дренирование и анализ сбоев {#draining-and-failure-inspection}

Укажите `draining: true` в `BackendConfig` или вызовите
`client.setBackendDraining(backendId, true)`, чтобы исключить бэкенд из новой
маршрутизации (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` и
прямой `BackendClient.invoke`), сохраняя при этом проверки состояния активными и позволяя
текущим запросам завершиться (`BackendStatus.draining` и `BackendStatus.inFlight`).
`removeBackend(id)` сначала дренирует бэкенд, а затем синхронно очищает состояние маршрутизатора и
автоматического выключателя при событии `backendRemoved`.

Чтобы изучить локальные диагностические данные о доставке при любом неудачном вызове, передайте ошибку в
`getBackendCallFailure(error)` из `@omnitron-dev/titan/netron/multi-backend`:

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

Для *изоляции* сбоев настройте **автоматический выключатель** (`circuitBreaker` в `types.ts`) —
это основной механизм отсечения проблемного бэкенда. Он отслеживает
сбои по каждому бэкенду и переключает состояния closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

В расчёте `threshold` учитываются только сбои в пределах интервала `window`; более старые
истекают. Успешный запрос в состоянии half-open замыкает цепь и очищает
историю. Таким образом, выключатель измеряет *частоту* сбоев: три сбоя
с интервалом в минуту при окне 60 с не пересекутся, и цепь останется
замкнутой.

## Модель соединений {#connection-model}

Пул соединений фиксированного размера здесь отсутствует. `BackendPool` хранит по одному
`BackendClient` на каждый идентификатор бэкенда (`BackendPool`), а каждый
`BackendClient` удерживает не более одного транспорта — один
`HttpTransportClient` *или* одно соединение `WebSocketConnection`
(`BackendClient`), выбираемое по полю `transport` бэкенда.
Опции вида `pool: { min, max, idleTimeoutMs }` для отдельных бэкендов не существует.

## Наблюдаемость {#observability}

Отслеживайте задержку каждого вызова и выбранный бэкенд (точная структура метрик
зависит от вашего уровня сбора метрик — пример носит иллюстративный характер):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Это помогает выявлять перекосы трафика, медленные бэкенды или
незамеченные события переключения.

## Когда не стоит использовать MultiBackend {#when-not-to-use-multibackend}

- **Один бэкенд.** Подключите один узел напрямую
  (`netron.connect(url)` → `queryInterface`) — это проще.
- **Межрегиональная маршрутизация.** Клиент в одном регионе, маршрутизирующий запросы между
  регионами, добавляет задержку двойного обхода, которую лучше скрывает региональный балансировщик
  нагрузки. Вынесите логику работы с несколькими бэкендами на уровень балансировщика.
- **Сессии с состоянием.** Соединения WebSocket хранят состояние сессии.
  Клиент с несколькими бэкендами может перенаправить запрос в середине сессии, что нарушит
  её состояние. Для сессий с состоянием закрепляйте соединение за конкретным бэкендом.

## Антипаттерны {#anti-patterns}

- **Направление всего нагруженного сервиса на один бэкенд.** Маршрут, который привязывает
  высоконагруженный сервис к одному идентификатору бэкенда, лишает вас распределения нагрузки. Выделите
  нагруженным сервисам несколько бэкендов со стратегией `round-robin` или
  `least-connections`.
- **Агрессивное значение `unhealthyThreshold`.** Помечать бэкенд неработоспособным
  после первого же сбоя — значит делать систему уязвимой к случайным помехам. Значение 3 (по умолчанию) — хорошая
  отправная точка; для очень нестабильных сетей его стоит увеличить.
- **Установка `hints.idempotent: true` для операций записи с побочными эффектами.** Отказоустойчивое переключение
  повторяет только вызовы с пометкой `idempotent: true` и пропускает ответы `401`/`403` и
  `Retry-After`; используйте `idempotent: true` строго для чтения или
  записи с ключом идемпотентности и проверяйте `getBackendCallFailure(error)` при
  `outcome === 'unknown'` перед повторной попыткой мутации.
