---
sidebar_position: 3
id: "uk/titan/decorators/method-traits"
slug: "/uk/docs/titan/decorators/method-traits"
title: "Трейти методів"
description: "Компонування декораторів на одному методі — порядок, семантика, типові стеки."
locale: "uk"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Трейти методів {#method-traits}

«Трейт методу» — це наскрізна функціональність, що застосовується через декоратор.
Більшість методів мають один трейт або не мають жодного; деякі методи поєднують кілька.

## Два способи виразити те саме {#two-ways-to-express-the-same-thing}

`@Public(options)` приймає ті самі метадані, які `@Auth`, `@RateLimit` і
`@Cache` встановлюють окремо (декоратора `@Audit` не існує; `audit` і
`prefetch` існують лише як ключі метаданих усередині `@Public(options)`).

> **Примітка щодо виконання під час роботи:** Netron застосовує `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` і `holds` під час диспетчеризації. `@RateLimit`, `@Cache`,
> `audit` і `prefetch` із `@omnitron-dev/titan/decorators` лише зберігають
> метадані Reflect — Netron **не** застосовує обмеження частоти запитів або кешування
> відповідей на їх основі. Застосовуйте обмеження частоти запитів через `TransportRequestLimiter`,
> HTTP middleware або `@omnitron-dev/titan-ratelimit`, а для спільного кешування
> використовуйте `@omnitron-dev/titan-cache`.

### Вбудований запис (один декоратор): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Компонований запис (стек декораторів): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Оберіть стиль для проєкту. Вбудований запис лаконічніший; компонований читається
згори донизу та легко групується.

## Правило порядку (під час компонування) {#the-order-rule-when-composing}

Декоратори метаданих (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
лише викликають `Reflect.defineMetadata(...)` — зміна їхнього порядку **не** змінює
порядок виконання під час виклику, яким керує фіксований конвеєр запитів Netron
(допуск транспорту → автентифікація/авторизація → валідація вхідних даних на рівні
класу через `@Contract` → виклик методу). Пам'ятайте, що `@Validate` спрацьовує лише за умови обгортання через
`new ValidationMiddleware(new ValidationEngine())`; для автоматичної валідації вхідних даних
Netron RPC додайте `@Contract` на рівні класу над `@Service`.

Перехоплювачі-обгортки (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` та власні декоратори `createMethodInterceptor`)
замінюють `descriptor.value`: TypeScript застосовує декоратори знизу вгору, тож
найзовнішніша обгортка виконується **першою** при вході у виклик і **останньою** при поверненні.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Типові стеки {#common-stacks}

### Публічний ендпоїнт для читання {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Автентифікований ендпоїнт для запису {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Обмежуйте квоти запитів для транспорту або окремих клієнтів за допомогою `TransportRequestLimiter`
  або `@omnitron-dev/titan-ratelimit`.
- Auth перевіряє необхідну область дії (scope) перед запуском обробника.

### Ендпоїнт лише для адміністраторів {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Без обмеження частоти запитів — адміністративні операції виконуються усвідомлено та нечасто.
Без кешування — адміністративні операції мають виконуватися щоразу.

### Внутрішній метод (не RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Внутрішні методи використовують `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (усі
експортуються з `@omnitron-dev/titan/decorators`) — а не `@Public` чи `@Auth`,
які застосовуються на межі RPC.

## Поєднання декораторів життєвого циклу {#combining-lifecycle-decorators}

`@PostConstruct` і `@PreDestroy` позначають методи для фаз життєвого циклу.
Вони **не** поєднуються з трейтами методів — позначений метод
виконується під час життєвого циклу, а не як обгортка для звичайного виклику.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Якщо під час роботи життєвого циклу потрібна мемоізація, винесіть мемоізований
допоміжний метод:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Власні трейти через `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Якщо вам потрібен трейт, якого немає серед вбудованих, напишіть власний:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

Використання:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Власні перехоплювачі компонуються з вбудованими зсередини назовні.

## Рівень класу проти рівня методу {#class-level-vs-method-level}

`@Auth`, `@RateLimit` і `@Cache` є **декораторами лише для методів** — їхнє застосування
до класу призводить до помилки компіляції TypeScript і записує метадані, які зчитувач
методів Netron ніколи не перевіряє. Загальні налаштування сервісу за замовчуванням належать `@Service(...)`
(наприклад, `transports` або `contract`) або middleware Netron, тоді як
авторизація для конкретного методу вказується безпосередньо на кожному методі `@Public()`.

> **Типи опції транспортів різняться:** `@Service({ transports })` приймає
> **екземпляри** `ITransport[]` (передавання рядків спричиняє помилку `BadRequest` під час
> декорування класу), тоді як `@Public({ transports })` приймає назви транспортів
> `string[]`.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Антипатерни {#anti-patterns}

- **Застосування `@Auth` або `@RateLimit` до класу.** Обидва декоратори призначені
  лише для методів; додавайте `@Auth` до кожного захищеного методу `@Public()`.
- **Розрахунок на примусове виконання `@RateLimit` / `@Cache`, які задають лише метадані.**
  Жоден із них не виконується під час роботи в Netron; натомість використовуйте
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` і `@omnitron-dev/titan-cache`.
- **Припущення, що порядок оголошення декораторів змінює порядок конвеєра Netron.**
  Декоратори метаданих (`@Public`, `@Auth`, `@Validate`) не обгортають метод;
  за порядком накладаються лише обгортки `createMethodInterceptor`.
- **Спільне використання `@Memoize` на рівні екземпляра між різними автентифікованими суб'єктами.**
  `@Memoize` формує ключі виключно на основі серіалізованих аргументів — ніколи не використовуйте його
  для методів, результати яких залежать від особи того, хто викликає, без включення суб'єкта до
  ключа.

→ Назад до [Декораторів](./index.md).
