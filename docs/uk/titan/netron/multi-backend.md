---
sidebar_position: 6
id: "uk/titan/netron/multi-backend"
slug: "/uk/docs/titan/netron/multi-backend"
title: "Мультибекенд"
description: "Один клієнт, багато серверів — пули, відмовостійкість, маршрутизація на рівні методів."
locale: "uk"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Мультибекенд {#multi-backend}

`MultiBackendClient` — це клієнт Netron, який розподіляє запити між кількома
серверами. Він надає той самий інтерфейс, що й клієнт для одного бекенда;
вибір бекенда відбувається всередині. Він експортується з
`@omnitron-dev/titan/netron/multi-backend`, а структуру його параметрів визначає
інтерфейс `MultiBackendClientOptions` у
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

- **Репліки для читання.** Послідовне читання за алгоритмом round-robin
  з реплік; запис спрямовується на основний сервер.
- **Шардовані бекенди.** Маршрутизація за ключем запиту (ідентифікатором користувача або орендаря).
- **Резервні цілі для перемикання при відмові.** Справні бекенди обслуговують
  трафік; несправні вилучаються з ротації й повертаються після успішного проходження перевірок.

## Мінімальний приклад {#the-minimal-example}

Кожному бекенду потрібні унікальний `id` і `url`:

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

Якщо виклик завершується помилкою, а `failover` увімкнено (типово), клієнт
повторює спробу на іншому бекенді (до `maxFailoverAttempts`, типово 2).

## Стратегії {#strategies}

Стратегія балансування навантаження задається типом `LoadBalancingStrategy` (`LoadBalancingStrategy` у `types.ts`)
на маршруті (`router.routes[].strategy`) або через
`router.defaultStrategy` (типово `round-robin`). Маршрутизатор виконує диспетчеризацію
за нею в `ServiceRouter.selectBackend`:

| Стратегія            | Поведінка                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Рівномірний циклічний перебір бекендів (типово)        |
| `random`             | Випадковий вибір бекенда                               |
| `least-connections`  | Надсилання на бекенд із найменшою кількістю активних з'єднань |
| `weighted`           | Призначена для зважування за `BackendConfig.weight`, але **наразі відкочується до випадкового вибору** — `selectWeighted` делегує до `selectRandom` (`selectWeighted`), оскільки `weight` не зберігається в статусі бекенда, за яким ведеться вибір |

Ці чотири значення — єдині, які допускають тип і диспетчеризація. Стратегій
`sticky`, `least-busy` або `primary` немає, як і перехоплювача
`stickyKey`/`sessionAffinity`. Семантика «основний/резервний» виражається
через списки `backends` і `fallback` маршруту
(обробка `backends`/`fallback` маршруту в `ServiceRouter`), а не назвою стратегії.

## Правила маршрутизації на рівні сервісів {#service-level-routing-rules}

Маршрутизація виконується за **назвою сервісу** (із шаблонами `*`), а не за
методом. Налаштовуйте її в `router.routes`:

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

Маршрут вказує на **ідентифікатори** (`id`) бекендів. Ідентифікатори з `fallback` перевіряються,
коли основні `backends` недоступні. Щоб розділити операції читання й запису за
методом, надайте їх як окремі сервіси (наприклад, `orders` та
`orders-read`) і налаштуйте маршрутизацію для кожного сервісу.

## Моніторинг стану {#health-monitoring}

Параметри перевірки стану — це **плоскі** поля верхнього рівня (`MultiBackendClientOptions` у `types.ts`),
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
відфільтровує будь-який бекенд, чий стан `health` дорівнює `'unhealthy'`
(у `ServiceRouter` перед вибором), тому несправні бекенди випадають із
ротації; пул продовжує опитувати їх, і вони повертаються до роботи, щойно
кількість послідовних успішних перевірок досягає `healthyThreshold`.

## Перемикання при відмові {#failover}

`failover` — це **булеве значення** (типово `true`), а не об'єкт параметрів,
а `maxFailoverAttempts` (типово 2) обмежує кількість повторних спроб:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Цикл перемикання при відмові (блок catch у циклі failover у `MultiBackendClient`) повторює спробу за **будь-якої**
викинутої помилки — перехоплювача-класифікатора `retriableErrors` немає, тому
блок catch не перевіряє помилку перед повтором. Водночас він пропустить
кандидата, чий автоматичний вимикач (circuit breaker) розімкнутий
(`isCircuitClosed`). Окремий виклик може повністю відмовитися від
перемикання при відмові через параметр запиту `hints.noFailover` (`hints.noFailover`).

Для *ізоляції* збоїв налаштуйте **автоматичний вимикач** (`circuitBreaker` у `types.ts`)
— це реальний механізм відсікання проблемного бекенда. Він відстежує
збої для кожного бекенда та переходить між станами closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

До `threshold` враховуються лише збої в межах `window`; старіші поступово
вибувають. Успішний виклик у стані half-open замикає ланцюг і очищує
історію. Тож вимикач вимірює *частоту* збоїв — три збої з інтервалом у
хвилину за вікна у 60 с ніколи не збігаються, і ланцюг залишається замкнутим.

## Модель з'єднань {#connection-model}

Пулу з'єднань фіксованого розміру немає. `BackendPool` утримує один
`BackendClient` на кожен `id` бекенда (`BackendPool`), і кожен
`BackendClient` утримує щонайбільше один транспорт — один
`HttpTransportClient` *або* одне `WebSocketConnection`
(`BackendClient`), вибраний за полем `transport` бекенда.
Параметр `pool: { min, max, idleTimeoutMs }` для окремого бекенда не існує.

## Спостережуваність {#observability}

Відстежуйте затримку кожного виклику та вибраний бекенд (точна структура метрик
залежить від вашого рівня метрик — наведено для ілюстрації):

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Корисно для виявлення незбалансованого трафіку, повільних бекендів або
непомічених перемикань при відмові.

## Коли не варто використовувати MultiBackend {#when-not-to-use-multibackend}

- **Один бекенд.** Підключіться до одного вузла
  (`netron.connect(url)` → `queryInterface`) — це простіше.
- **Міжрегіональна маршрутизація.** Клієнт в одному регіоні, що маршрутизує запити між
  регіонами, додає мережеву затримку, яку краще приховує регіональний
  балансувальник навантаження. Перенесіть мультибекенд-логіку на рівень LB.
- **Сесії зі збереженням стану.** З'єднання WebSocket зберігають стан сесії.
  Мультибекенд-клієнт може перенаправити запит посеред сесії, що порушить
  стан. Для сесій зі станом закріплюйтеся за конкретним бекендом.

## Антипатерни {#anti-patterns}

- **Маршрутизація всього високонавантаженого сервісу на один бекенд.** Маршрут, що прив'язує
  сервіс із великим трафіком до одного `id` бекенда, позбавляє розподілу навантаження. Виділіть
  завантаженим сервісам кілька бекендів зі стратегією `round-robin` /
  `least-connections`.
- **Агресивний `unhealthyThreshold`.** Позначення бекенда як несправного
  після одного збою робить систему чутливою до випадкових перешкод. Три (типове значення) — добрий
  базовий рівень; збільште його для дуже нестабільних мереж.
- **Використання failover для маскування помилок застосунку.** Механізм failover наразі
  повторює спробу за будь-якої помилки, тож детермінована помилка застосунку
  повторюватиметься на кожному бекенді й усе одно завершиться невдачею. Для інфраструктурних збоїв
  надавайте перевагу автоматичному вимикачу (circuit breaker) і не покладайтеся на failover для приховування помилок класу 4xx.
