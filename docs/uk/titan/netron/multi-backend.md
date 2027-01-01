---
sidebar_position: 6
id: "uk/titan/netron/multi-backend"
slug: "/uk/docs/titan/netron/multi-backend"
title: "Мультибекенд"
description: "Один клієнт, багато серверів — пули, відмовостійке перемикання, маршрутизація на рівні методів."
locale: "uk"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# Мультибекенд {#multi-backend}

`MultiBackendClient` — це клієнт Netron, який розподіляє запити між кількома серверами. Він надає той самий інтерфейс, що й клієнт для одного бекенда; вибір бекенда відбувається всередині. Клас експортується з `@omnitron-dev/titan/netron/multi-backend`, а структура його параметрів визначається інтерфейсом `MultiBackendClientOptions` у файлі `packages/titan/src/netron/multi-backend/types.ts`.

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

Використовуйте його, коли у вас є:

- **Репліки для читання.** Почергове (round-robin) читання з реплік; запис іде на основний сервер.
- **Шардовані бекенди.** Маршрутизація за ключем запиту (ідентифікатор користувача, ідентифікатор орендаря).
- **Резервні вузли (failover targets).** Справні бекенди обслуговують трафік; несправні виводяться з пулу та повертаються, коли перевірки стану проходять успішно.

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

Методи життєвого циклу та топології у `MultiBackendClient` включають `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()` і `getBackendStatuses()` (кожен `BackendStatus` надає поля `draining` та `inFlight`). Клієнт генерує події `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` і `'failover'`.

За замовчуванням кожен виклик (включно з викликами через `client.service<T>()`) виконує **одну спробу**, навіть якщо `failover` має значення `true`. Відмовостійке перемикання спрацьовує лише тоді, коли задано `failover: true` **і** для конкретного виклику явно ввімкнено `hints: { idempotent: true }` (без `hints.noFailover: true`), максимум до `maxFailoverAttempts` спроб (за замовчуванням 2).

## Стратегії {#strategies}

Стратегія балансування навантаження має тип `LoadBalancingStrategy` (`LoadBalancingStrategy` у `types.ts`), задається для маршруту (`router.routes[].strategy`) або як `router.defaultStrategy` (за замовчуванням `round-robin`). Маршрутизатор виконує диспетчеризацію за нею в `ServiceRouter.selectBackend`:

| Стратегія            | Поведінка                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Рівномірний циклічний перебір бекендів (за замовчуванням) |
| `random`             | Випадковий вибір бекенда                               |
| `least-connections`  | Надсилання на бекенд із найменшою кількістю активних з'єднань |
| `weighted`           | Зважений випадковий вибір із використанням `BackendConfig.weight` (передається в `BackendStatus.weight`; якщо не задано, за замовчуванням `1`; явне значення `<= 0` припиняє спрямування трафіку з вагою `0`, повертаючись до рівномірного випадкового вибору лише якщо загальна вага `<= 0`) |

Ці чотири значення — єдині, які допускають тип і диспетчеризація. Стратегій `sticky`, `least-busy` чи `primary`, а також хуків `stickyKey`/`sessionAffinity` не існує. Семантика «основний/резервний» виражається через списки `backends` та `fallback` у маршруті (обробка `backends`/`fallback` маршруту в `ServiceRouter`), а не через назву стратегії.

## Правила маршрутизації на рівні сервісів {#service-level-routing-rules}

Маршрутизація виконує зіставлення за **іменем сервісу** (із підтримуваними шаблонами `*`), а не за методом. Налаштовуйте її в секції `router.routes`:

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

Маршрут вказує на **ідентифікатори** бекендів. Ідентифікатори з `fallback` використовуються, коли основні `backends` недоступні; якщо вичерпано основний і резервний списки явного маршруту, повертається `null`, а не відбувається перехід до `defaultBackends`. Встановіть `router.localityAware: true` разом із `router.clientRegion` та `BackendConfig.region` для кожного бекенда, щоб надавати перевагу локальним бекендам перед зверненням до інших регіонів. Передача лише `context.backendId` виражає **побажання** в межах списку дозволених бекендів маршруту; поєднайте `context.backendId` із `hints: { noFailover: true }`, щоб суворо вимагати саме цей бекенд (із помилкою до диспетчеризації, якщо він недоступний). Щоб розділити читання та запис за методами, оформіть їх як окремі сервіси (наприклад, `orders` і `orders-read`) та налаштуйте маршрутизацію для кожного сервісу.

## Моніторинг стану {#health-monitoring}

Параметри перевірки стану — це **пласкі** поля верхнього рівня (`MultiBackendClientOptions` у `types.ts`), а не вкладений об'єкт `health`:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Окремого поля `timeoutMs` для перевірки немає. Перед вибором маршрутизатор відфільтровує кожен бекенд, чий `health` дорівнює `'unhealthy'` (у `ServiceRouter`, до вибору), тому несправні бекенди вибувають із ротації; пул продовжує їх опитувати, і вони повертаються в роботу, щойно досягається `healthyThreshold` послідовних успішних перевірок.

## Відмовостійке перемикання {#failover}

`failover` — це **булеве значення** (за замовчуванням `true`), а не об'єкт параметрів, тоді як `maxFailoverAttempts` (за замовчуванням 2) обмежує кількість додаткових повторних спроб:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Відмовостійке перемикання вмикається для кожного виклику окремо й залежить від класифікації помилки.** Кожен виклик (включно з проксі-об'єктами від `client.service<T>()`) за замовчуванням виконує **одну спробу**. Перемикання відбувається лише тоді, коли:

1. На клієнті задано `failover: true` та `maxFailoverAttempts > 0`.
2. У виклику передано `hints: { idempotent: true }` і **не** встановлено `hints.noFailover: true`.
3. Збій є повторюваною помилкою `TitanError` (`error.isRetryable()`) із `retryDelayFloorMs(error) === 0` — відмови автентифікації HTTP `401`/`403` та відповіді з ненульовою затримкою `Retry-After` ніколи не перемикаються на інший бекенд, а `401`/`403` або скасування виклику клієнтом (`hints.signal`) не спрацьовують для запобіжника (circuit breaker) та не збільшують лічильники збоїв бекенда.

Усі етапи маршрутизації, слухачі подій перемикання та спроби мають спільний наскрізний дедлайн, обмежений батьківським дедлайном виклику (за наявності) та `min(client.timeout, hints.timeout)` (передайте `hints.signal` для скасування з боку клієнта). Прямі HTTP POST-запити `/netron/invoke` примусово використовують `redirect: 'error'`.

### Дренування та інспекція збоїв {#draining-and-failure-inspection}

Установіть `draining: true` у `BackendConfig` або викличте `client.setBackendDraining(backendId, true)`, щоб виключити бекенд із нової маршрутизації (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` та прямий `BackendClient.invoke`), водночас залишаючи перевірки стану активними й даючи змогу поточним викликам завершитися (`BackendStatus.draining` та `BackendStatus.inFlight`). Метод `removeBackend(id)` спершу виконує дренування бекенда, а потім синхронно очищає стан маршрутизатора та запобіжника під час `backendRemoved`.

Щоб перевірити локальні дані диспетчеризації для будь-якого невдалого виклику, передайте помилку у функцію `getBackendCallFailure(error)` з `@omnitron-dev/titan/netron/multi-backend`:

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

Для *ізоляції* збоїв налаштуйте **запобіжник** (`circuitBreaker` у `types.ts`) — це основний механізм відсікання проблемного бекенда. Він відстежує збої для кожного бекенда та переходить між станами closed → open → half-open (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

До `threshold` зараховуються лише збої в межах `window`; старіші поступово втрачають актуальність. Успішний запит у стані half-open замикає ланцюг і очищає історію. Отже, запобіжник вимірює *частоту* збоїв — три збої з інтервалом у хвилину за 60-секундного вікна ніколи не перетнуться, і ланцюг залишиться замкненим.

## Модель з'єднань {#connection-model}

Пулу з'єднань із фіксованим розміром немає. `BackendPool` зберігає по одному `BackendClient` на кожен ідентифікатор бекенда (`BackendPool`), а кожен `BackendClient` утримує щонайбільше один транспорт — один `HttpTransportClient` *або* один `WebSocketConnection` (`BackendClient`), залежно від поля `transport` бекенда. Параметр `pool: { min, max, idleTimeoutMs }` для окремого бекенда насправді не існує.

## Спостережуваність {#observability}

Відстежуйте затримку кожного виклику та обраний бекенд (точна структура метрик залежить від вашого рівня збору метрик — приклад нижче ілюстративний):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Корисно для виявлення нерівномірного розподілу трафіку, повільних бекендів або непомічених подій відмовостійкого перемикання.

## Коли не варто використовувати MultiBackend {#when-not-to-use-multibackend}

- **Один бекенд.** Підключайтеся до одного вузла (`netron.connect(url)` → `queryInterface`) — це простіше.
- **Міжрегіональна маршрутизація.** Клієнт в одному регіоні, що маршрутизує запити між регіонами, додає мережеву затримку, яку регіональний балансувальник навантаження приховує краще. Перенесіть логіку мультибекенда на балансувальник.
- **Сесії зі станом (stateful).** З'єднання WebSocket зберігають стан сесії. Мультибекенд-клієнт може перенаправити запит посеред сесії, що порушить її стан. Для сесій зі станом прив'язуйтесь до конкретного бекенда.

## Антипатерни {#anti-patterns}

- **Маршрутизація всього високонавантаженого сервісу на один бекенд.** Маршрут, що прив'язує сервіс із великим трафіком до одного ідентифікатора бекенда, позбавляє вас розподілу навантаження. Надайте завантаженим сервісам кілька бекендів зі стратегією `round-robin` або `least-connections`.
- **Занадто агресивний `unhealthyThreshold`.** Позначення бекенда як несправного після одного збою робить систему вразливою до випадкових шумів. Значення 3 (за замовчуванням) є хорошою базою; збільште його для дуже нестабільних мереж.
- **Установлення `hints.idempotent: true` для операцій запису з побічними ефектами.** Відмовостійке перемикання повторює лише виклики з позначкою `idempotent: true` і пропускає відповіді `401`/`403` та `Retry-After`; використовуйте `idempotent: true` суворо для читання або записів із ключами ідемпотентності та перевіряйте `getBackendCallFailure(error)`, коли `outcome === 'unknown'`, перед повторним виконанням мутації.
