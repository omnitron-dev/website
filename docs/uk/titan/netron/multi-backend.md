---
sidebar_position: 6
id: "uk/titan/netron/multi-backend"
slug: "/uk/docs/titan/netron/multi-backend"
title: "Кілька бекендів"
description: "Один клієнт, багато серверів — пули, перемикання при відмові, маршрутизація на рівні методів."
locale: "uk"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# Кілька бекендів {#multi-backend}

`MultiBackendClient` — це клієнт Netron, який розподіляє запити між кількома
серверами. Він надає той самий інтерфейс, що й клієнт для одного бекенда;
вибір бекенда відбувається всередині. Він експортується з
`@omnitron-dev/titan/netron/multi-backend`, а структуру його параметрів визначає
інтерфейс `MultiBackendClientOptions` у файлі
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

Використовуйте його, коли у вас є:

- **Репліки читання.** Читання розподіляються за алгоритмом round-robin
  між репліками; запис іде на основний сервер.
- **Шардовані бекенди.** Маршрутизація за ключем запиту (ідентифікатор
  користувача, ідентифікатор тенанта).
- **Резервні цілі для перемикання при відмові.** Справні бекенди обслуговують
  трафік; несправні виключаються, а потім повертаються, коли перевірки
  проходять успішно.

## Мінімальний приклад {#the-minimal-example}

Кожен бекенд потребує унікального `id` та `url`:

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

До методів життєвого циклу та топології в `MultiBackendClient` належать `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()` і
`getBackendStatuses()`. Клієнт генерує події `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` та
`'failover'`.

Якщо виклик завершується з помилкою, а `failover` увімкнено (за замовчуванням),
клієнт повторює спробу на іншому бекенді (до `maxFailoverAttempts` разів,
за замовчуванням 2).

## Стратегії {#strategies}

Стратегія балансування навантаження має тип `LoadBalancingStrategy` (`LoadBalancingStrategy` у `types.ts`),
її задають для маршруту (`router.routes[].strategy`) або як
`router.defaultStrategy` (за замовчуванням `round-robin`). Маршрутизатор
виконує диспетчеризацію на її основі в `ServiceRouter.selectBackend`:

| Стратегія            | Поведінка                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Рівномірний циклічний перебір бекендів (за замовчуванням) |
| `random`             | Випадковий вибір бекенда                               |
| `least-connections`  | Надсилання на бекенд із найменшою кількістю активних з'єднань |
| `weighted`           | Зважений випадковий вибір із використанням `BackendConfig.weight` (передається в `BackendStatus.weight`; якщо не задано, за замовчуванням `1`, явне значення `<= 0` відводить трафік із вагою `0`, повертаючись до рівномірного випадкового вибору лише тоді, коли загальна вага `<= 0`) |

Ці чотири значення — єдині, які допускають тип і диспетчер. Немає
стратегій `sticky`, `least-busy` або `primary`, а також перехоплювачів
`stickyKey`/`sessionAffinity`. Семантика «основний/резервний»
виражається через списки `backends` і `fallback` у маршруті
(обробка `backends`/`fallback` маршруту в `ServiceRouter`), а не через назву стратегії.

## Правила маршрутизації на рівні сервісів {#service-level-routing-rules}

Маршрутизація зіставляє запити за **назвою сервісу** (із шаблонами `*`), а не за
методом. Налаштовуйте її в параметрі `router.routes`:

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

Маршрут вказує на **ідентифікатори** бекендів. Ідентифікатори з `fallback`
використовуються, коли основні `backends` недоступні. Установіть
`router.localityAware: true` разом із `router.clientRegion` та
`BackendConfig.region` для кожного бекенда, щоб надавати перевагу локальним
бекендам перед переходом до інших регіонів; передайте `context.backendId`
під час виклику, щоб примусово спрямувати запит до конкретного бекенда.
Щоб розділити читання та запис за методами, надайте їх як окремі сервіси
(наприклад, `orders` і `orders-read`) та налаштуйте маршрутизацію для
кожного сервісу.

## Моніторинг стану {#health-monitoring}

Параметри перевірки стану — це **пласкі** поля верхнього рівня (`MultiBackendClientOptions` у `types.ts`),
а не вкладений об'єкт `health`:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Поля `timeoutMs` для окремої перевірки немає. Перед вибором маршрутизатор
відфільтровує будь-який бекенд зі статусом `health`, що дорівнює `'unhealthy'`
(у `ServiceRouter`, до вибору), тому несправні бекенди випадають із
ротації; пул продовжує їх опитувати, і вони повертаються в роботу, щойно
кількість послідовних успішних перевірок досягає `healthyThreshold`.

## Перемикання при відмові {#failover}

`failover` — це **булеве значення** (за замовчуванням `true`), а не об'єкт
параметрів, а `maxFailoverAttempts` (за замовчуванням 2) обмежує кількість
повторних спроб:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Цикл перемикання при відмові (блок catch у циклі failover в `MultiBackendClient`)
повторює спробу при **будь-якій** викинутій помилці — перехоплювача-класифікатора
`retriableErrors` немає, тому блок catch не аналізує помилку перед повтором.
Проте він пропустить кандидата, у якого розімкнено запобіжник (circuit breaker)
(`isCircuitClosed`). Окремий виклик може повністю вимкнути failover
через параметр запиту `hints.noFailover` (`hints.noFailover`).

Для *ізоляції* збоїв налаштуйте **запобіжник (circuit breaker)** (`circuitBreaker` у `types.ts`)
— це реальний механізм відсікання проблемного бекенда. Він відстежує
збої кожного бекенда та переходить між станами closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

До `threshold` враховуються лише збої в межах вікна `window`; старіші
відкидаються. Успішний запит у стані half-open замикає запобіжник та очищує
історію. Отже, запобіжник вимірює *частоту* збоїв — три збої з інтервалом
у хвилину за 60-секундного вікна ніколи не збігаються, і коло залишається
замкненим.

## Модель з'єднань {#connection-model}

Пулу з'єднань фіксованого розміру немає. `BackendPool` утримує один
`BackendClient` на кожен ідентифікатор бекенда (`BackendPool`), і кожен
`BackendClient` утримує щонайбільше один транспорт — один
`HttpTransportClient` *або* одне з'єднання `WebSocketConnection`
(`BackendClient`), який обирається полем `transport` бекенда.
Параметр `pool: { min, max, idleTimeoutMs }` для окремого бекенда не
підтримується.

## Спостережуваність {#observability}

Відстежуйте затримку кожного виклику та обраний бекенд (точна структура метрик
залежить від вашого шару метрик — наведено як ілюстрацію):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Корисно для виявлення незбалансованого трафіку, повільних бекендів або
непомічених подій перемикання при відмові.

## Коли не варто використовувати MultiBackend {#when-not-to-use-multibackend}

- **Один бекенд.** Підключіть один вузол
  (`netron.connect(url)` → `queryInterface`) — це простіше.
- **Міжрегіональна маршрутизація.** Клієнт в одному регіоні, що маршрутизує
  запити між регіонами, додає мережеву затримку туди-назад, яку краще
  приховує регіональний балансувальник навантаження. Перенесіть
  мультибекенд-логіку на рівень балансувальника.
- **Сеанси зі збереженням стану.** З'єднання WebSocket зберігають стан
  сеансу. Клієнт із кількома бекендами може змінити маршрут посеред
  сеансу, що порушить стан. Для сеансів зі збереженням стану закріплюйте
  клієнта за одним бекендом.

## Антипатерни {#anti-patterns}

- **Маршрутизація всього високонавантаженого сервісу на один бекенд.** Маршрут,
  що закріплює сервіс із великим трафіком за одним ідентифікатором бекенда,
  позбавляє можливості розподілу навантаження. Виділіть завантаженим
  сервісам кілька бекендів зі стратегією `round-robin` або
  `least-connections`.
- **Надто низький `unhealthyThreshold`.** Позначення бекенда несправним
  після одного збою робить систему вразливою до випадкових перешкод.
  Значення 3 (за замовчуванням) — хороший базовий рівень; збільште його
  для вкрай нестабільних мереж.
- **Використання failover для маскування помилок застосунку.** Зараз
  failover повторює запит при будь-якій помилці, тож детермінована помилка
  застосунку повторюватиметься на кожному бекенді й усе одно завершиться
  збоєм. Використовуйте запобіжник (circuit breaker) для інфраструктурних
  збоїв і не покладайтеся на failover для приховування помилок класу 4xx.
