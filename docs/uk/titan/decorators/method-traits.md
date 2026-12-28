---
sidebar_position: 3
id: "uk/titan/decorators/method-traits"
slug: "/uk/docs/titan/decorators/method-traits"
title: "Трейти методів"
description: "Компонування декораторів на одному методі — порядок, семантика, типові стеки."
locale: "uk"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# Трейти методів {#method-traits}

«Трейт методу» — це наскрізна функціональність, що застосовується через декоратор.
Більшість методів мають один трейт або не мають жодного; на деяких методах поєднують кілька.

## Два способи виразити одне й те саме {#two-ways-to-express-the-same-thing}

`@Public(options)` приймає ті самі метадані, які `@Auth`, `@RateLimit` і
`@Cache` задають окремо (декоратора `@Audit` не існує; `audit` і
`prefetch` існують лише як ключі метаданих усередині `@Public(options)`).

> **Примітка щодо виконання під час роботи:** Netron забезпечує дотримання `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` та `holds` під час диспетчеризації. `@RateLimit`, `@Cache`,
> `audit` і `prefetch` із `@omnitron-dev/titan/decorators` лише зберігають
> метадані Reflect — Netron **не** застосовує на їх основі обмеження частоти запитів або кешування відповідей.
> Налаштовуйте обмеження частоти запитів через `TransportRequestLimiter`, HTTP middleware
> або `@omnitron-dev/titan-ratelimit`, а для спільного кешування використовуйте `@omnitron-dev/titan-cache`.

### Вбудовано (один декоратор): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Скомпоновано (декоратори один над одним): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Оберіть стиль для свого проєкту. Вбудований запис лаконічніший; скомпонований читається згори донизу
та легко групується.

## Правило порядку (під час компонування) {#the-order-rule-when-composing}

Декоратори метаданих (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
лише викликають `Reflect.defineMetadata(...)` — зміна їхнього порядку **не** впливає на
порядок виконання під час виклику, яким керує фіксований конвеєр запитів Netron
(допуск транспорту → автентифікація/авторизація → валідація →
виклик методу).

Перехоплювачі-обгортки (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` і власні декоратори `createMethodInterceptor`)
замінюють `descriptor.value`: TypeScript застосовує декоратори знизу вгору, тому
зовнішня обгортка виконується **першою** на вході у виклик і **останньою** під час повернення.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Типові стеки {#common-stacks}

### Публічний ендпоінт для читання {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Автентифікований ендпоінт для запису {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Застосовуйте ліміти частоти запитів на рівні транспорту або окремого клієнта за допомогою `TransportRequestLimiter` чи
  `@omnitron-dev/titan-ratelimit`.
- Auth перевіряє наявність потрібної області видимості (scope) до запуску обробника.

### Ендпоінт лише для адміністраторів {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Без обмеження частоти запитів — адміністративні операції виконуються усвідомлено та нечасто.
Без кешування — адміністративні операції повинні виконуватися завжди.

### Внутрішній метод (не RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Внутрішні методи використовують `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (усі
експортуються з `@omnitron-dev/titan/decorators`) — а не `@Public` чи `@Auth`,
які застосовуються на межі RPC.

## Поєднання з декораторами життєвого циклу {#combining-lifecycle-decorators}

`@PostConstruct` і `@PreDestroy` позначають методи для фаз життєвого циклу.
Вони **не** поєднуються з трейтами методів — позначений метод
виконується під час життєвого циклу, а не як обгортка для звичайного виклику.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Якщо вам потрібна мемоізація під час роботи в методах життєвого циклу, винесіть мемоізований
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

`@Auth`, `@RateLimit` і `@Cache` є **декораторами лише для методів** — застосування
їх до класу призводить до помилки компіляції TypeScript і записує метадані, до яких зчитувач
методів Netron ніколи не звертається. Стандартні параметри рівня сервісу мають задаватися в `@Service(...)`
(наприклад, `transports`) або в middleware Netron, тоді як авторизація для окремих методів
задається безпосередньо на кожному методі `@Public()`:

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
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

- **Застосування `@Auth` або `@RateLimit` до класу.** Обидва є декораторами
  лише для методів; ставте `@Auth` на кожен захищений метод `@Public()`.
- **Покладання на `@RateLimit` / `@Cache` лише як на метадані для примусового виконання.**
  Жоден із них не виконується під час роботи в Netron; натомість використовуйте `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` та `@omnitron-dev/titan-cache`.
- **Припущення, що порядок оголошення декораторів змінює конвеєр Netron.**
  Декоратори метаданих (`@Public`, `@Auth`, `@Validate`) не обгортають метод;
  за порядком стеку складаються лише обгортки `createMethodInterceptor`.
- **Спільне використання `@Memoize` на рівні екземпляра між різними автентифікованими принципалами.**
  `@Memoize` формує ключ виключно із серіалізованих аргументів — ніколи не використовуйте його на методах,
  результат яких залежить від ідентичності викликача, без включення принципала до
  ключа.

→ Назад до розділу [Декоратори](./index.md).
