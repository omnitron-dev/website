---
sidebar_position: 6
id: "uk/titan/netron/multi-backend"
slug: "/uk/docs/titan/netron/multi-backend"
title: "Мультибекенд"
description: "Один клієнт, багато серверів — пули, аварійне перемикання, маршрутизація на рівні методів."
locale: "uk"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# Мультибекенд {#multi-backend}

`MultiBackendClient` — це клієнт Netron, який розподіляє запити між кількома серверами. Він надає такий самий інтерфейс, як і клієнт для одного бекенда; вибір бекенда відбувається всередині. Він експортується з `@omnitron-dev/titan/netron/multi-backend`, а структура його параметрів описується інтерфейсом `MultiBackendClientOptions` у `packages/titan/src/netron/multi-backend/types.ts`.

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

Використовуйте його, коли у вас є:

- **Репліки для читання.** Почергове читання (round-robin) з реплік; операції запису спрямовуються на основний сервер (primary).
- **Шардовані бекенди.** Маршрутизація за ключем запиту (ідентифікатор користувача, ідентифікатор орендаря).
- **Резервні вузли для аварійного перемикання.** Справні бекенди обслуговують трафік; несправні виводяться з ротації та повертаються після успішного проходження перевірок.

## Мінімальний приклад {#the-minimal-example}

Кожному бекенду потрібні унікальний `id` та `url`:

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

Методи життєвого циклу та топології у `MultiBackendClient` включають `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()` та `getBackendStatuses()` (кожен `BackendStatus` містить `draining` та `inFlight`). Клієнт генерує події `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` і `'failover'`.

За замовчуванням кожен виклик (включно з викликами через `client.service<T>()`) виконує **одну спробу**, навіть якщо `failover` має значення `true`. Аварійне перемикання спрацьовує лише тоді, коли `failover: true` **і** конкретний виклик явно увімкнув його через `hints: { idempotent: true }` (без `hints.noFailover: true`), не більше ніж `maxFailoverAttempts` разів (за замовчуванням 2).

## Стратегії {#strategies}

Стратегія балансування навантаження має тип `LoadBalancingStrategy` (`LoadBalancingStrategy` у `types.ts`) і задається для маршруту (`router.routes[].strategy`) або як `router.defaultStrategy` (за замовчуванням `round-robin`). Маршрутизатор використовує її у `ServiceRouter.selectBackend`:

| Стратегія            | Поведінка                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Рівномірний циклічний перебір бекендів (за замовчуванням) |
| `random`             | Випадковий вибір бекенда                               |
| `least-connections`  | Надсилання на бекенд із найменшою кількістю активних з'єднань |
| `weighted`           | Зважений випадковий вибір за допомогою `BackendConfig.weight` (передається в `BackendStatus.weight`; якщо не задано, за замовчуванням `1`, явне `<= 0` припиняє спрямування трафіку з вагою `0`, повертаючись до рівномірного випадкового вибору лише якщо загальна вага `<= 0`) |

Ці чотири значення є єдиними, які допускаються типом та диспетчеризацією. Стратегій `sticky`, `least-busy` або `primary` немає, як і перехоплювачів `stickyKey`/`sessionAffinity`. Семантика «основний/резервний» виражається через списки `backends` та `fallback` маршруту (обробка `backends`/`fallback` у `ServiceRouter`), а не через назву стратегії.

## Правила маршрутизації на рівні сервісів {#service-level-routing-rules}

Маршрутизація зіставляє запити за **назвою сервісу** (із підстановками `*`), а не за методом. Налаштовуйте її в `router.routes`:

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

Маршрут посилається на **ідентифікатори** бекендів. Ідентифікатори з `fallback` використовуються тоді, коли основні `backends` недоступні; якщо списки основних і резервних бекендів явного маршруту вичерпано, повертається `null`, а не відбувається повернення до `defaultBackends`. Установіть `router.localityAware: true` разом із `router.clientRegion` та `BackendConfig.region` для кожного бекенда, щоб надавати перевагу локальним бекендам перед переходом до інших регіонів. Передавання лише `context.backendId` задає **перевагу** в межах дозволеного списку маршруту; поєднайте `context.backendId` із `hints: { noFailover: true }`, щоб суворо вимагати саме цей бекенд (із помилкою до відправлення, якщо він недоступний). Щоб розділити читання та запис за методами, оформіть їх як окремі сервіси (наприклад, `orders` та `orders-read`) і налаштуйте маршрутизацію для кожного сервісу.

## Моніторинг стану {#health-monitoring}

Параметри перевірки стану є **пласкими** полями верхнього рівня (`MultiBackendClientOptions` у `types.ts`), а не вкладеним об'єктом `health`:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Окремого поля `timeoutMs` для кожної перевірки немає. Маршрутизатор відфільтровує будь-який бекенд зі станом `health`, що дорівнює `'unhealthy'`, ще до вибору (у `ServiceRouter` перед вибором), тому несправні бекенди вилучаються з ротації; пул продовжує їх опитувати, і вони повертаються в роботу, щойно кількість послідовних успішних перевірок досягає `healthyThreshold`.

## Аварійне перемикання {#failover}

`failover` — це **булеве значення** (за замовчуванням `true`), а не об'єкт параметрів, тоді як `maxFailoverAttempts` (за замовчуванням 2) обмежує кількість додаткових повторних спроб:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Аварійне перемикання вмикається явно для кожного виклику й залежить від класифікації помилки.** Кожен виклик (включно з проксі від `client.service<T>()`) за замовчуванням виконує **одну спробу**. Аварійне перемикання відбувається лише за таких умов:

1. На клієнті задано `failover: true` і `maxFailoverAttempts > 0`.
2. У виклику передано `hints: { idempotent: true }` і **не** встановлено `hints.noFailover: true`.
3. Помилка є повторюваною `TitanError` (`error.isRetryable()`) із `retryDelayFloorMs(error) === 0` — відмови автентифікації HTTP `401`/`403` та відповіді з ненульовою затримкою `Retry-After` ніколи не призводять до аварійного перемикання, а помилки `401`/`403` або скасування виклику клієнтом (`hints.signal`) не активують запобіжники (circuit breakers) та не збільшують лічильники збоїв бекенда.

Усі етапи маршрутизації, слухачі подій аварійного перемикання та спроби мають спільний наскрізний дедлайн, обмежений будь-яким батьківським дедлайном виклику та значенням `min(client.timeout, hints.timeout)` (передайте `hints.signal`, щоб уможливити скасування з боку викликача). Прямі HTTP POST-запити `/netron/invoke` примусово застосовують `redirect: 'error'`.

### Виведення з обслуговування та інспекція збоїв {#draining-and-failure-inspection}

Задайте `draining: true` у `BackendConfig` або викличте `client.setBackendDraining(backendId, true)`, щоб виключити бекенд із нової маршрутизації (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` та прямого `BackendClient.invoke`), зберігаючи активними перевірки стану й дозволяючи поточним викликам завершитися (`BackendStatus.draining` та `BackendStatus.inFlight`). Метод `removeBackend(id)` спочатку переводить бекенд у режим дренування, а потім синхронно очищає стан маршрутизатора та запобіжника при події `backendRemoved`.

Щоб переглянути локальні дані диспетчеризації для будь-якого невдалого виклику, передайте помилку у `getBackendCallFailure(error)` з `@omnitron-dev/titan/netron/multi-backend`:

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

Для *ізоляції* збоїв налаштуйте **запобіжник (circuit breaker)** (`circuitBreaker` у `types.ts`) — це основний механізм вилучення проблемного бекенда з роботи. Він відстежує збої для кожного бекенда та перемикає стани closed → open → half-open (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

До `threshold` зараховуються лише ті збої, що сталися в межах вікна `window`; старіші збої втрачають чинність. Успішний запит у стані half-open закриває запобіжник і очищає історію. Таким чином, запобіжник вимірює *інтенсивність* збоїв — три збої з інтервалом у хвилину за 60-секундного вікна ніколи не накладуться, і запобіжник залишиться закритим.

## Модель з'єднань {#connection-model}

Фіксованого за розміром пулу з'єднань немає. `BackendPool` зберігає по одному `BackendClient` на кожен ідентифікатор бекенда (`BackendPool`), а кожен `BackendClient` утримує щонайбільше один транспорт — один `HttpTransportClient` *або* одне з'єднання `WebSocketConnection` (`BackendClient`), що визначається полем `transport` бекенда. Параметр `pool: { min, max, idleTimeoutMs }` для окремого бекенда не існує.

## Спостережуваність {#observability}

Відстежуйте затримку кожного виклику та обраний бекенд (точна структура метрик залежить від вашого рівня метрик — наведено ілюстративний приклад):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Це корисно для виявлення незбалансованого трафіку, повільних бекендів або непомічених подій аварійного перемикання.

## Коли не варто використовувати MultiBackend {#when-not-to-use-multibackend}

- **Один бекенд.** Підключіться до одного вузла (`netron.connect(url)` → `queryInterface`) — це простіше.
- **Міжрегіональна маршрутизація.** Клієнт в одному регіоні, що маршрутизує запити між регіонами, додає мережеву затримку обміну (round-trip latency), яку краще приховує регіональний балансувальник навантаження. Винесіть логіку мультибекенда на рівень балансувальника навантаження.
- **Сесії зі збереженням стану.** WebSocket-з'єднання утримують стан сесії. Клієнт із кількома бекендами може перемаршрутизувати запит посеред сесії, що порушить її стан. Для сесій зі збереженням стану закріплюйте клієнта за одним бекендом.

## Антипатерни {#anti-patterns}

- **Маршрутизація всього високонавантаженого сервісу на один бекенд.** Маршрут, який закріплює сервіс із високим трафіком за одним ідентифікатором бекенда, позбавляє вас розподілу навантаження. Виділяйте завантаженим сервісам кілька бекендів зі стратегією `round-robin` або `least-connections`.
- **Агресивний `unhealthyThreshold`.** Позначення бекенда як несправного після одного збою робить систему вразливою до випадкових завад. Три (значення за замовчуванням) — хороший базовий рівень; збільште це значення для дуже нестабільних мереж.
- **Установлення `hints.idempotent: true` для операцій запису з побічними ефектами.** Аварійне перемикання повторює лише виклики, позначені `idempotent: true`, і пропускає відповіді `401`/`403` та `Retry-After`; використовуйте `idempotent: true` виключно для читання або записів із ключем ідемпотентності, а перед повторною спробою мутації за `outcome === 'unknown'` перевіряйте `getBackendCallFailure(error)`.
